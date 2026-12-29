package com.albertka.phoneserver

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    private lateinit var status: TextView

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
            setOnClickListener {
                startForegroundService(Intent(this@MainActivity, ServerService::class.java))
                status.text = "Demande de démarrage envoyée. Vérifiez la notification."
            }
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
}
