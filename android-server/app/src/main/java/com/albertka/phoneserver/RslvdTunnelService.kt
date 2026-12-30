package com.albertka.phoneserver

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/** Public relay connection for the ALBERT-KA phone API. */
class RslvdTunnelService : Service() {
    companion object {
        const val ACTION_START = "com.albertka.phoneserver.RSLVD_START"
        const val ACTION_STOP = "com.albertka.phoneserver.RSLVD_STOP"
        const val EXTRA_TOKEN = "rslvd_token"
        const val EXTRA_PORT = "local_port"
        private const val CHANNEL = "albertka_rslvd"
        private const val NOTIFICATION_ID = 4301
        fun start(context: Context, token: String, port: Int) {
            val intent = Intent(context, RslvdTunnelService::class.java).setAction(ACTION_START)
                .putExtra(EXTRA_TOKEN, token).putExtra(EXTRA_PORT, port)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
        }
        fun stop(context: Context) {
            val intent = Intent(context, RslvdTunnelService::class.java).setAction(ACTION_STOP)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
        }
    }
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    override fun onBind(intent: Intent?): IBinder? = null
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            getSharedPreferences("server_security", MODE_PRIVATE).edit().putString("rslvd_tunnel_status", "arrêté").apply()
            scope.cancel()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        val token = intent?.getStringExtra(EXTRA_TOKEN)?.trim().orEmpty()
        val port = intent?.getIntExtra(EXTRA_PORT, 0) ?: 0
        if (token.isBlank() || port !in 1..65535) { stopSelf(); return START_NOT_STICKY }
        createChannel()
        startForeground(NOTIFICATION_ID, notification("Connexion au relais public…"))
        scope.launch {
            val client = TunnelClient(token, "127.0.0.1", port, "tcp",
                DeviceIdentity.id(this@RslvdTunnelService), DeviceIdentity.name()) { status ->
                getSharedPreferences("server_security", MODE_PRIVATE).edit().putString("rslvd_tunnel_status", status).apply()
                getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification("Relais rslvd : $status"))
            }
            try { client.run(this) } finally {
                getSharedPreferences("server_security", MODE_PRIVATE).edit().putString("rslvd_tunnel_status", "arrêté").apply()
                stopForeground(STOP_FOREGROUND_REMOVE); stopSelf()
            }
        }
        return START_NOT_STICKY
    }
    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(CHANNEL, "Relais Internet ALBERT-KA", NotificationManager.IMPORTANCE_LOW))
    }
    private fun notification(message: String): Notification {
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL) else Notification.Builder(this)
        return builder.setContentTitle("ALBERT-KA — Relais Internet").setContentText(message)
            .setSmallIcon(android.R.drawable.stat_sys_upload).setOngoing(true).build()
    }
    override fun onDestroy() { scope.cancel(); super.onDestroy() }
}
