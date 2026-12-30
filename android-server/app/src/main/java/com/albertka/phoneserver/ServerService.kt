package com.albertka.phoneserver

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.Environment
import fi.iki.elonen.NanoHTTPD
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.security.SecureRandom
import android.util.Base64
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import java.util.concurrent.ConcurrentHashMap

private const val STATUS_CHANNEL_ID = "albertka_server_status"
private const val EVENTS_CHANNEL_ID = "albertka_server_events_v2"
private const val NOTIFICATION_ID = 4102
private const val MAX_VIDEO_BYTES = 50L * 1024L * 1024L
private const val ACTION_STOP = "com.albertka.phoneserver.STOP"

class ServerService : Service() {
    private var server: LocalApi? = null
    private lateinit var database: ServerDatabase
    private lateinit var notifications: NotificationManager

    override fun onCreate() {
        super.onCreate()
        notifications = getSystemService(NotificationManager::class.java)
        database = ServerDatabase(this)
        createNotificationChannels()
        startForeground(NOTIFICATION_ID, statusNotification("Serveur local en préparation"))
        try {
            val mediaDir = File(getExternalFilesDir(Environment.DIRECTORY_MOVIES), "ALBERT-KA")
            if (!mediaDir.exists() && !mediaDir.mkdirs()) throw IOException("Dossier vidéo inaccessible")
            val token = loadOrCreateApiToken()
            var startedServer: LocalApi? = null
            var lastPortError: IOException? = null
            for (port in 8080..8090) {
                val candidate = LocalApi(mediaDir, database, token, getSharedPreferences("server_security", MODE_PRIVATE), port) { message, type, severity ->
                    notifyEvent(message, type, severity)
                }
                try {
                    candidate.start(NanoHTTPD.SOCKET_READ_TIMEOUT, false)
                    startedServer = candidate
                    break
                } catch (e: IOException) {
                    candidate.stop()
                    val message = e.message.orEmpty()
                    if (message.contains("EADDRINUSE", ignoreCase = true) ||
                        message.contains("Address already in use", ignoreCase = true)) {
                        lastPortError = e
                        continue
                    }
                    throw e
                }
            }
            server = startedServer ?: throw IOException(
                "Ports 8080 à 8090 déjà utilisés. Ferme l'application qui occupe ces ports puis réessaie.",
                lastPortError
            )
            val activePort = server?.listeningPort ?: 8080
            getSharedPreferences("server_security", MODE_PRIVATE).edit()
                .putInt("active_port", activePort)
                .putLong("active_since", System.currentTimeMillis())
                .putLong("request_count", 0L)
                .apply()
            updateStatusNotification("Serveur actif — accès privé — port $activePort")
            notifyEvent("Le serveur ALBERT-KA a démarré en mode privé local sur le port $activePort. Aucun accès réseau externe.", "server_started")
        } catch (e: Exception) {
            val reason = e.message ?: "erreur inconnue"
            notifyEvent("Échec du démarrage du serveur : $reason", "server_start_failed", "error")
            updateStatusNotification("Échec du démarrage : $reason")
            stopSelf()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            notifyEvent("Arrêt demandé : le serveur ALBERT-KA s'arrête.", "server_stop_requested")
            stopSelf()
            return START_NOT_STICKY
        }
        return START_STICKY
    }

    override fun onDestroy() {
        server?.stop()
        server = null
        if (::database.isInitialized) getSharedPreferences("server_security", MODE_PRIVATE).edit()
            .remove("active_port").remove("active_since").apply()
        if (::notifications.isInitialized) {
            notifications.cancel(NOTIFICATION_ID)
        }
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun loadOrCreateApiToken(): String {
        val prefs = getSharedPreferences("server_security", MODE_PRIVATE)
        val encrypted = prefs.getString("api_token_encrypted", null)
        if (!encrypted.isNullOrBlank()) {
            try {
                val packed = Base64.decode(encrypted, Base64.NO_WRAP)
                require(packed.size > 12) { "Clé chiffrée invalide" }
                val iv = packed.copyOfRange(0, 12)
                val ciphertext = packed.copyOfRange(12, packed.size)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, getOrCreateKeystoreKey(), GCMParameterSpec(128, iv))
                return String(cipher.doFinal(ciphertext), Charsets.UTF_8)
            } catch (_: Exception) {
                // Corrupted or invalidated local key: discard it and create a fresh secret.
                prefs.edit().remove("api_token_encrypted").remove("api_token").commit()
                deleteKeystoreKey()
            }
        } else {
            // Discard the legacy plaintext preference from version 0.1.6.
            prefs.edit().remove("api_token").commit()
        }

        val bytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val generated = Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKeystoreKey())
        val encryptedBytes = cipher.iv + cipher.doFinal(generated.toByteArray(Charsets.UTF_8))
        val stored = Base64.encodeToString(encryptedBytes, Base64.NO_WRAP)
        check(prefs.edit().putString("api_token_encrypted", stored).commit()) {
            "Impossible de sauvegarder la clé privée chiffrée du serveur"
        }
        return generated
    }

    private fun getOrCreateKeystoreKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }

    private fun deleteKeystoreKey() {
        try {
            KeyStore.getInstance("AndroidKeyStore").apply {
                load(null)
                if (containsAlias(KEY_ALIAS)) deleteEntry(KEY_ALIAS)
            }
        } catch (_: Exception) { }
    }

    companion object {
        private const val KEY_ALIAS = "albertka_server_api_key_v1"
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val statusChannel = NotificationChannel(
                STATUS_CHANNEL_ID, "État du serveur ALBERT-KA", NotificationManager.IMPORTANCE_LOW
            ).apply { description = "Affiche si le serveur local est actif." }
            val eventsChannel = NotificationChannel(
                EVENTS_CHANNEL_ID, "Événements ALBERT-KA", NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Alertes de démarrage, arrêt, réception de vidéos et erreurs."
                setShowBadge(true)
            }
            notifications.createNotificationChannel(statusChannel)
            notifications.createNotificationChannel(eventsChannel)
        }
    }

    private fun statusNotification(message: String): Notification {
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            Notification.Builder(this, STATUS_CHANNEL_ID) else Notification.Builder(this)
        return builder.setContentTitle("ALBERT-KA — Serveur")
            .setContentText(message)
            .setSmallIcon(android.R.drawable.stat_sys_upload_done)
            .setOngoing(true)
            .build()
    }

    private fun updateStatusNotification(message: String) {
        notifications.notify(NOTIFICATION_ID, statusNotification(message))
    }

    private fun notifyEvent(message: String, type: String = "server_event", severity: String = "info") {
        try { database.recordEvent(type, message, severity) } catch (_: Exception) { }
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            Notification.Builder(this, EVENTS_CHANNEL_ID) else Notification.Builder(this)
        val id = (System.currentTimeMillis() and 0x7fffffff).toInt()
        val notification = builder.setContentTitle("ALBERT-KA")
            .setContentText(message)
            .setStyle(Notification.BigTextStyle().bigText(message))
            .setSmallIcon(android.R.drawable.stat_sys_upload_done)
            .setAutoCancel(true)
            .build()
        notifications.notify(id, notification)
    }
}

private class LocalApi(
    private val mediaDir: File,
    private val database: ServerDatabase,
    private val apiToken: String,
    private val securityPrefs: android.content.SharedPreferences,
    private val listenPort: Int,
    private val onEvent: (String, String, String) -> Unit
) : NanoHTTPD("0.0.0.0", listenPort) {
    private val sessions = ConcurrentHashMap<String, Long>()
    private val sessionLifetimeMs = 15L * 60L * 1000L

    private fun json(status: Response.IStatus, body: JSONObject, origin: String? = null): Response {
        val response = newFixedLengthResponse(status, "application/json", body.toString())
        addCors(response, origin)
        return response
    }

    private fun isAllowedLocalOrigin(origin: String?): Boolean {
        if (origin.isNullOrBlank()) return false
        return try {
            val uri = java.net.URI(origin)
            if (uri.scheme != "http" || uri.port != listenPort) return false
            val host = uri.host ?: return false
            if (host.equals("localhost", true) || host == "127.0.0.1") return true
            val address = java.net.InetAddress.getByName(host)
            address.isSiteLocalAddress && address.hostAddress == host
        } catch (_: Exception) { false }
    }

    private fun addCors(response: Response, origin: String?) {
        if (isAllowedLocalOrigin(origin)) {
            response.addHeader("Access-Control-Allow-Origin", origin!!)
            response.addHeader("Vary", "Origin")
            response.addHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            response.addHeader("Access-Control-Allow-Headers", "Authorization, Content-Type")
            response.addHeader("Access-Control-Allow-Private-Network", "true")
            response.addHeader("Access-Control-Max-Age", "300")
        }
    }

    private fun isSessionValid(token: String): Boolean {
        val expiry = sessions[token] ?: return false
        if (System.currentTimeMillis() >= expiry) { sessions.remove(token); return false }
        return true
    }

    override fun serve(session: IHTTPSession): Response {
        securityPrefs.edit().putLong("request_count", securityPrefs.getLong("request_count", 0L) + 1L).apply()
        if (session.method == Method.GET && session.uri == "/") {
            val page = """<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ALBERT-KA — Jumelage local</title>
<style>
body{font-family:system-ui,sans-serif;max-width:520px;margin:36px auto;padding:0 18px;color:#18202a}
h1{font-size:1.45rem}input,button{box-sizing:border-box;width:100%;padding:14px;font-size:1rem;border:1px solid #9aa4b2;border-radius:9px;margin:8px 0}
button{background:#172b4d;color:white;border:0;font-weight:600}#result{white-space:pre-wrap;background:#f1f4f7;padding:14px;border-radius:9px;margin-top:16px;overflow-wrap:anywhere}
</style></head><body>
<h1>ALBERT-KA — Serveur du téléphone</h1>
<p>Entre le code à 8 chiffres affiché dans l’application ALBERT-KA Serveur.</p>
<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="Code à 8 chiffres">
<button id="connect">Jumeler et vérifier</button><div id="result">Serveur local prêt. En attente du code.</div>
<script>
const result=document.getElementById('result'),button=document.getElementById('connect');
button.addEventListener('click',async()=>{
 const code=document.getElementById('code').value.trim();
  if(!/^\d{8}$/.test(code)){result.textContent='Entre le code à 8 chiffres.';return;}
 button.disabled=true;result.textContent='Vérification du code…';
 try{
  const pair=await fetch('/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
  const data=await pair.json().catch(()=>({}));
  if(!pair.ok||!data.token)throw new Error(data.error||('Jumelage refusé : HTTP '+pair.status));
  const response=await fetch('/health',{headers:{'Authorization':'Bearer '+data.token}});
  const state=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(state.error||('Lecture refusée : HTTP '+response.status));
  result.textContent='JUMELAGE RÉUSSI\nServeur : '+state.service+'\nÉtat : '+state.status+'\nVidéos enregistrées : '+state.videoCount+'\nEspace utilisé : '+state.storedBytes+' octets\nLimite par vidéo : '+Math.round(state.maxVideoBytes/1048576)+' Mo\nSession temporaire : 15 minutes.';
  document.getElementById('code').value='';
 }catch(error){result.textContent='ÉCHEC : '+error.message+'\nVérifie que le serveur est actif et que le code est encore valide.';}
 finally{button.disabled=false;}
});
</script></body></html>"""
            return newFixedLengthResponse(Response.Status.OK, "text/html; charset=utf-8", page).apply {
                addHeader("Cache-Control", "no-store")
                addHeader("X-Content-Type-Options", "nosniff")
            }
        }
        val origin = session.headers["origin"]
        val corsRoute = session.uri == "/pair" || session.uri == "/health"
        if (session.method == Method.OPTIONS && corsRoute) {
            val response = newFixedLengthResponse(Response.Status.NO_CONTENT, "text/plain", "")
            addCors(response, origin)
            return response
        }
        if (session.uri == "/pair") {
            if (!isAllowedLocalOrigin(origin)) return newFixedLengthResponse(Response.Status.FORBIDDEN, "application/json", """{"error":"origin_forbidden"}""")
            if (session.method != Method.POST) return json(Response.Status.METHOD_NOT_ALLOWED, JSONObject().put("error", "method_not_allowed"), origin)
            val files = HashMap<String, String>()
            return try {
                session.parseBody(files)
                val raw = files["postData"]?.let { File(it).readText(Charsets.UTF_8) } ?: "{}"
                val submitted = JSONObject(raw).optString("code", "")
                if (!submitted.matches(Regex("[0-9]{8}"))) return json(Response.Status.BAD_REQUEST, JSONObject().put("error", "invalid_code"), origin)
                val expectedHash = MessageDigest.getInstance("SHA-256").digest(submitted.toByteArray(Charsets.UTF_8))
                val now = System.currentTimeMillis()
                val paired = synchronized(securityPrefs) {
                    val stored = securityPrefs.getString("pair_code_hash", null) ?: return@synchronized false
                    val expiry = securityPrefs.getLong("pair_code_expiry", 0L)
                    val storedBytes = try { Base64.decode(stored, Base64.NO_WRAP) } catch (_: Exception) { byteArrayOf() }
                    val match = expiry > now && MessageDigest.isEqual(storedBytes, expectedHash)
                    if (match) securityPrefs.edit().remove("pair_code_hash").remove("pair_code_expiry").commit()
                    match
                }
                if (!paired) return json(Response.Status.UNAUTHORIZED, JSONObject().put("error", "code_invalid_or_expired"), origin)
                val tokenBytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
                val token = Base64.encodeToString(tokenBytes, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
                sessions[token] = now + sessionLifetimeMs
                json(Response.Status.OK, JSONObject().put("paired", true).put("token", token).put("expiresInSeconds", 900), origin)
            } catch (_: Exception) {
                json(Response.Status.BAD_REQUEST, JSONObject().put("error", "invalid_request"), origin)
            }
        }

        val supplied = session.headers["authorization"]?.removePrefix("Bearer ") ?: ""
        val masterValid = MessageDigest.isEqual(supplied.toByteArray(Charsets.UTF_8), apiToken.toByteArray(Charsets.UTF_8))
        val sessionValid = session.uri == "/health" && isSessionValid(supplied)
        if (!masterValid && !sessionValid) return newFixedLengthResponse(Response.Status.UNAUTHORIZED, "application/json", """{"error":"unauthorized"}""")
        if (session.uri == "/health" && origin != null && !isAllowedLocalOrigin(origin)) return newFixedLengthResponse(Response.Status.FORBIDDEN, "application/json", """{"error":"origin_forbidden"}""")
        if (session.method == Method.GET && session.uri == "/health") {
            val snapshot = database.snapshot()
            val response = newFixedLengthResponse(Response.Status.OK, "application/json",
                JSONObject().put("service", "ALBERT-KA").put("status", "local-server").put("maxVideoBytes", MAX_VIDEO_BYTES)
                    .put("videoCount", snapshot.videoCount).put("storedBytes", snapshot.storedBytes).toString())
            addCors(response, origin)
            return response
        }
        if (session.method == Method.POST && session.uri == "/upload") {
            val length = session.headers["content-length"]?.toLongOrNull()
                ?: return newFixedLengthResponse(Response.Status.LENGTH_REQUIRED, "text/plain", "Content-Length requis")
            if (length <= 0L) {
                onEvent("Réception refusée : fichier vide.", "upload_rejected_empty", "warning")
                return newFixedLengthResponse(Response.Status.BAD_REQUEST, "text/plain", "Fichier vide")
            }
            if (length > MAX_VIDEO_BYTES) {
                onEvent("Vidéo refusée : elle dépasse la limite de 50 Mo.", "upload_rejected_size", "warning")
                return newFixedLengthResponse(Response.Status.PAYLOAD_TOO_LARGE, "text/plain", "Vidéo refusée : maximum 50 Mo")
            }
            val files = HashMap<String, String>()
            return try {
                session.parseBody(files)
                val tempPath = files["postData"] ?: return newFixedLengthResponse(Response.Status.BAD_REQUEST, "text/plain", "Contenu manquant")
                val temporaryFile = File(tempPath)
                val actualBytes = temporaryFile.length()
                if (actualBytes <= 0L) {
                    temporaryFile.delete()
                    onEvent("Réception refusée : fichier vide.", "upload_rejected_empty", "warning")
                    return newFixedLengthResponse(Response.Status.BAD_REQUEST, "text/plain", "Fichier vide")
                }
                if (actualBytes > MAX_VIDEO_BYTES) {
                    temporaryFile.delete()
                    onEvent("Vidéo refusée : contenu supérieur à 50 Mo.", "upload_rejected_actual_size", "warning")
                    return newFixedLengthResponse(Response.Status.PAYLOAD_TOO_LARGE, "text/plain", "Vidéo refusée : maximum 50 Mo")
                }
                val destination = File(mediaDir, "video_${java.util.UUID.randomUUID()}.mp4")
                try {
                    temporaryFile.copyTo(destination, overwrite = false)
                    val savedBytes = destination.length()
                    if (savedBytes != actualBytes || savedBytes > MAX_VIDEO_BYTES) {
                        destination.delete()
                        throw IOException("Taille du fichier incohérente")
                    }
                    database.recordVideo(destination)
                    onEvent("Vidéo reçue avec succès (${savedBytes / 1024L / 1024L} Mo).", "video_received", "info")
                    newFixedLengthResponse(Response.Status.CREATED, "application/json", JSONObject().put("accepted", true).put("bytes", savedBytes).toString())
                } catch (e: Exception) {
                    destination.delete()
                    throw e
                } finally { temporaryFile.delete() }
            } catch (e: Exception) {
                onEvent("Erreur pendant la réception d'une vidéo.", "upload_failed", "error")
                newFixedLengthResponse(Response.Status.INTERNAL_ERROR, "text/plain", "Échec de réception")
            }
        }
        return newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain", "Route inconnue")
    }
}
