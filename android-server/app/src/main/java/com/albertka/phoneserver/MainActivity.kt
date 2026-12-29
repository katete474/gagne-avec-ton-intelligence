package com.albertka.phoneserver

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    private lateinit var status: TextView
    private val notificationRequestCode = 4103

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 48, 32, 32)
        }
        status = TextView(this).apply {
            textSize = 18f
            text = "ALBERT-KA — serveur local\nArrêté"
        }
        val start = Button(this).apply {
            text = "Démarrer le serveur local"
            setOnClickListener { requestNotificationPermissionAndStart() }
        }
        val stop = Button(this).apply {
            text = "Arrêter le serveur"
            setOnClickListener {
                stopService(Intent(this@MainActivity, ServerService::class.java))
                status.text = "Serveur arrêté"
            }
        }
        layout.addView(status)
        layout.addView(start)
        layout.addView(stop)
        setContentView(layout)
    }

    private fun requestNotificationPermissionAndStart() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), notificationRequestCode)
            status.text = "Autorise les notifications pour afficher l'état du serveur."
            return
        }
        startLocalServer()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == notificationRequestCode) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                startLocalServer()
            } else {
                status.text = "Notifications refusées. Autorise-les dans les paramètres pour continuer."
            }
        }
    }

    private fun startLocalServer() {
        startForegroundService(Intent(this, ServerService::class.java))
        status.text = "Démarrage demandé. Vérifie la notification ALBERT-KA."
    }
}
