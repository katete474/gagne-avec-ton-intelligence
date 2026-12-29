package com.albertka.phoneserver

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import java.security.MessageDigest
import java.security.SecureRandom
import android.util.Base64

class MainActivity : Activity() {
    private lateinit var auth: OwnerAuth
    private lateinit var root: LinearLayout
    private lateinit var status: TextView
    private val notificationRequestCode = 4103

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        auth = OwnerAuth(this)
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 40, 32, 32)
            gravity = Gravity.CENTER_HORIZONTAL
        }
        setContentView(root)
        showAccessScreen()
    }

    private fun showAccessScreen() {
        root.removeAllViews()
        addText("ALBERT-KA — SERVEUR PRIVÉ", 23f)
        addText(if (auth.isConfigured) "Connexion réservée au propriétaire" else "Première configuration du compte propriétaire", 16f)
        val email = EditText(this).apply {
            setSingleLine(true)
            hint = "Adresse e-mail"
            setText(OwnerAuth.OWNER_EMAIL)
            inputType = InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
            isEnabled = false
        }
        root.addView(email, fieldParams())
        val password = EditText(this).apply {
            setSingleLine(true)
            hint = if (auth.isConfigured) "Mot de passe ALBERT-KA" else "Créer un mot de passe (12 caractères minimum)"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        root.addView(password, fieldParams())
        var confirmation: EditText? = null
        if (!auth.isConfigured) {
            confirmation = EditText(this).apply {
                setSingleLine(true)
                hint = "Confirmer le mot de passe"
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            }
            root.addView(confirmation, fieldParams())
            addText("Crée ce mot de passe uniquement sur ton téléphone. Ne l'envoie à personne et ne réutilise pas celui de Gmail.", 14f)
        }
        val message = TextView(this).apply { textSize = 14f }
        root.addView(message, fieldParams())
        val submit = Button(this).apply {
            text = if (auth.isConfigured) "Accéder au serveur" else "Créer mon accès propriétaire"
            setOnClickListener {
                isEnabled = false
                val secret = password.text.toString().toCharArray()
                val error = if (auth.isConfigured) auth.verify(email.text.toString(), secret)
                else auth.setup(email.text.toString(), secret, confirmation?.text?.toString()?.toCharArray() ?: charArrayOf())
                if (error == null) showDashboard() else {
                    message.text = error
                    password.text?.clear()
                    confirmation?.text?.clear()
                    isEnabled = true
                }
            }
        }
        root.addView(submit, fieldParams())
    }

    private fun showDashboard() {
        root.removeAllViews()
        addText("ALBERT-KA — SERVEUR", 23f)
        addText("Propriétaire connecté :\n${OwnerAuth.OWNER_EMAIL}", 15f)
        status = TextView(this).apply { textSize = 17f; text = "Serveur local : état non vérifié" }
        root.addView(status, fieldParams())
        val pairingDisplay = TextView(this).apply {
            textSize = 18f
            text = "Code de jumelage : aucun"
            setPadding(0, 12, 0, 12)
        }
        root.addView(pairingDisplay, fieldParams())
        root.addView(Button(this).apply {
            text = "Générer un code de jumelage (2 minutes)"
            setOnClickListener {
                val randomValue = SecureRandom().nextInt(100_000_000)
                val code = randomValue.toString().padStart(8, '0')
                val hash = MessageDigest.getInstance("SHA-256").digest(code.toByteArray(Charsets.UTF_8))
                val prefs = getSharedPreferences("server_security", MODE_PRIVATE)
                val saved = prefs.edit()
                    .putString("pair_code_hash", Base64.encodeToString(hash, Base64.NO_WRAP))
                    .putLong("pair_code_expiry", System.currentTimeMillis() + 120_000L)
                    .commit()
                val port = prefs.getInt("active_port", -1)
                pairingDisplay.text = if (saved && port > 0) {
                    "CODE : $code\\nPort : $port\\nValable 2 minutes, utilisable une seule fois."
                } else if (saved) {
                    "CODE : $code\\nServeur non actif : démarre-le avant le test."
                } else {
                    "Impossible de créer le code. Réessaie."
                }
            }
        }, fieldParams())
        root.addView(Button(this).apply {
            text = "Démarrer le serveur local"
            setOnClickListener { requestNotificationPermissionAndStart() }
        }, fieldParams())
        root.addView(Button(this).apply {
            text = "Arrêter le serveur"
            setOnClickListener {
                startService(Intent(this@MainActivity, ServerService::class.java).apply { action = "com.albertka.phoneserver.STOP" })
                status.text = "Arrêt du serveur demandé."
            }
        }, fieldParams())
        root.addView(Button(this).apply {
            text = "Déconnexion"
            setOnClickListener { showAccessScreen() }
        }, fieldParams())
    }

    private fun addText(value: String, size: Float) {
        root.addView(TextView(this).apply { text = value; textSize = size; setPadding(0, 12, 0, 12) }, fieldParams())
    }

    private fun fieldParams() = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = 12 }

    private fun requestNotificationPermissionAndStart() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), notificationRequestCode)
            status.text = "Autorise les notifications pour recevoir les alertes ALBERT-KA."
            return
        }
        startLocalServer()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == notificationRequestCode) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) startLocalServer()
            else status.text = "Notifications refusées. Autorise-les dans les paramètres."
        }
    }

    private fun startLocalServer() {
        startForegroundService(Intent(this, ServerService::class.java))
        status.text = "Démarrage demandé. Une alerte doit confirmer le démarrage."
    }
}
