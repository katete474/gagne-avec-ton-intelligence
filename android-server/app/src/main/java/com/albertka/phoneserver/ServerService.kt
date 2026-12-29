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
            server = LocalApi(mediaDir, database, loadOrCreateApiToken()) { message, type, severity -> notifyEvent(message, type, severity) }
                .also { it.start(NanoHTTPD.SOCKET_READ_TIMEOUT, false) }
            val ip = NetworkAddress.find(this)
            val address = if (ip == null) "Wi-Fi requis" else "http://$ip:8080"
            updateStatusNotification("Serveur local actif — $address")
            notifyEvent("Le serveur ALBERT-KA a démarré. $address", "server_started")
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
        if (::notifications.isInitialized) {
            notifications.cancel(NOTIFICATION_ID)
        }
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun loadOrCreateApiToken(): String {
        val prefs = getSharedPreferences("server_security", MODE_PRIVATE)
        val existing = prefs.getString("api_token", null)
        if (!existing.isNullOrBlank()) return existing
        val bytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val generated = Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
        check(prefs.edit().putString("api_token", generated).commit()) { "Impossible de sauvegarder la clé privée du serveur" }
        return generated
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
    private val onEvent: (String, String, String) -> Unit
) : NanoHTTPD("127.0.0.1", 8080) {
    override fun serve(session: IHTTPSession): Response {
        val supplied = session.headers["authorization"]?.removePrefix("Bearer ") ?: ""
        val valid = MessageDigest.isEqual(supplied.toByteArray(Charsets.UTF_8), apiToken.toByteArray(Charsets.UTF_8))
        if (!valid) return newFixedLengthResponse(Response.Status.UNAUTHORIZED, "application/json", """{"error":"unauthorized"}""")
        if (session.method == Method.GET && session.uri == "/health") {
            return newFixedLengthResponse(Response.Status.OK, "application/json",
                JSONObject().put("service", "ALBERT-KA").put("status", "local-server").put("maxVideoBytes", MAX_VIDEO_BYTES)
                    .put("videoCount", database.snapshot().videoCount)
                    .put("storedBytes", database.snapshot().storedBytes).toString())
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
                val tempPath = files["postData"]
                    ?: return newFixedLengthResponse(Response.Status.BAD_REQUEST, "text/plain", "Contenu manquant")
                val temporaryFile = File(tempPath)
                val actualBytes = temporaryFile.length()
                if (actualBytes <= 0L) {
                    temporaryFile.delete()
                    onEvent("Réception refusée : contenu vide.", "upload_rejected_empty", "warning")
                    return newFixedLengthResponse(Response.Status.BAD_REQUEST, "text/plain", "Fichier vide")
                }
                if (actualBytes > MAX_VIDEO_BYTES) {
                    temporaryFile.delete()
                    onEvent("Vidéo refusée : le contenu réel dépasse 50 Mo.", "upload_rejected_actual_size", "warning")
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
                    newFixedLengthResponse(Response.Status.CREATED, "application/json",
                        JSONObject().put("accepted", true).put("bytes", savedBytes).toString())
                } catch (e: Exception) {
                    destination.delete()
                    throw e
                } finally {
                    temporaryFile.delete()
                }
            } catch (e: Exception) {
                onEvent("Erreur pendant la réception d'une vidéo.", "upload_failed", "error")
                newFixedLengthResponse(Response.Status.INTERNAL_ERROR, "text/plain", "Échec de réception")
            }
        }
        return newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain", "Route inconnue")
    }
}

private object NetworkAddress {
    fun find(context: android.content.Context): String? {
        return try {
            val wifi = context.applicationContext.getSystemService(android.content.Context.WIFI_SERVICE) as android.net.wifi.WifiManager
            @Suppress("DEPRECATION")
            val address = wifi.connectionInfo.ipAddress
            if (address == 0) null else listOf(0, 8, 16, 24).joinToString(".") { ((address shr it) and 0xff).toString() }
        } catch (_: Exception) { null }
    }
}
