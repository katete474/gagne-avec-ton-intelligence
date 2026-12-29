package com.albertka.phoneserver

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.Environment
import android.provider.Settings
import fi.iki.elonen.NanoHTTPD
import org.json.JSONObject
import java.io.File
import java.io.IOException

private const val CHANNEL_ID = "albertka_server"
private const val NOTIFICATION_ID = 4102
private const val MAX_VIDEO_BYTES = 50L * 1024L * 1024L

class ServerService : Service() {
    private var server: LocalApi? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        startForeground(NOTIFICATION_ID, notification("Serveur local en préparation"))
        try {
            val mediaDir = File(getExternalFilesDir(Environment.DIRECTORY_MOVIES), "ALBERT-KA")
            if (!mediaDir.exists() && !mediaDir.mkdirs()) throw IOException("Dossier vidéo inaccessible")
            server = LocalApi(mediaDir).also { it.start(NanoHTTPD.SOCKET_READ_TIMEOUT, false) }
            val ip = NetworkAddress.find(this)
            val address = if (ip == null) "Wi-Fi requis" else "http://$ip:8080"
            updateNotification("Serveur local actif — $address")
        } catch (e: Exception) {
            updateNotification("Échec du démarrage : ${e.message ?: "erreur"}")
            stopSelf()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_STICKY

    override fun onDestroy() {
        server?.stop()
        server = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL_ID, "Serveur ALBERT-KA", NotificationManager.IMPORTANCE_LOW)
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun notification(message: String): Notification {
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            Notification.Builder(this, CHANNEL_ID) else Notification.Builder(this)
        return builder.setContentTitle("ALBERT-KA").setContentText(message)
            .setSmallIcon(android.R.drawable.stat_sys_upload_done).build()
    }

    private fun updateNotification(message: String) {
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification(message))
    }
}

private class LocalApi(private val mediaDir: File) : NanoHTTPD("0.0.0.0", 8080) {
    override fun serve(session: IHTTPSession): Response {
        if (session.method == Method.GET && session.uri == "/health") {
            return newFixedLengthResponse(Response.Status.OK, "application/json",
                JSONObject().put("service", "ALBERT-KA").put("status", "local-prototype").put("maxVideoBytes", MAX_VIDEO_BYTES).toString())
        }
        if (session.method == Method.POST && session.uri == "/upload") {
            val length = session.headers["content-length"]?.toLongOrNull()
                ?: return newFixedLengthResponse(Response.Status.LENGTH_REQUIRED, "text/plain", "Content-Length requis")
            if (length <= 0L) return newFixedLengthResponse(Response.Status.BAD_REQUEST, "text/plain", "Fichier vide")
            if (length > MAX_VIDEO_BYTES) return newFixedLengthResponse(Response.Status.PAYLOAD_TOO_LARGE, "text/plain", "Vidéo refusée : maximum 50 Mo")
            val files = HashMap<String, String>()
            return try {
                session.parseBody(files)
                val tempPath = files["postData"] ?: files.values.firstOrNull()
                    ?: return newFixedLengthResponse(Response.Status.BAD_REQUEST, "text/plain", "Contenu manquant")
                val destination = File(mediaDir, "video_${System.currentTimeMillis()}.upload")
                File(tempPath).copyTo(destination, overwrite = false)
                newFixedLengthResponse(Response.Status.CREATED, "application/json",
                    JSONObject().put("accepted", true).put("bytes", destination.length()).toString())
            } catch (e: Exception) {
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
