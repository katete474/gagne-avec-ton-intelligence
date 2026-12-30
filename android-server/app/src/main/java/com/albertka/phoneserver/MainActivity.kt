package com.albertka.phoneserver

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import java.net.NetworkInterface
import java.net.HttpURLConnection
import java.net.URL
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
    private lateinit var networkDiagnostic: TextView
    private val notificationRequestCode = 4103
    private val dashboardHandler = Handler(Looper.getMainLooper())
    private val dashboardRefresh = object : Runnable {
        override fun run() {
            if (::status.isInitialized && auth.isConfigured) {
                refreshDashboardStatus()
                dashboardHandler.postDelayed(this, 1000L)
            }
        }
    }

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
        networkDiagnostic = TextView(this).apply {
            textSize = 14f
            text = "DIAGNOSTIC RÉSEAU ORANGE\nNon effectué"
            setPadding(0, 8, 0, 12)
        }
        root.addView(networkDiagnostic, fieldParams())
        root.addView(Button(this).apply {
            text = "Diagnostiquer la connexion Internet"
            setOnClickListener { runNetworkDiagnostic() }
        }, fieldParams())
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
        val relayTitle = TextView(this).apply { text = "RELAIS INTERNET GRATUIT (rslvd)"; textSize = 16f; setPadding(0, 18, 0, 6) }
        root.addView(relayTitle, fieldParams())
        val relayToken = EditText(this).apply {
            setSingleLine(true)
            hint = "Jeton du tunnel rslvd"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        root.addView(relayToken, fieldParams())
        val relayStatus = TextView(this).apply { textSize = 14f; text = "Relais Internet : non démarré" }
        root.addView(relayStatus, fieldParams())
        root.addView(Button(this).apply {
            text = "Activer l'accès Internet public"
            setOnClickListener {
                val token = relayToken.text.toString().trim()
                val activePort = getSharedPreferences("server_security", MODE_PRIVATE).getInt("active_port", -1)
                if (activePort !in 1..65535) relayStatus.text = "Démarre d'abord le serveur local."
                else if (token.isBlank()) relayStatus.text = "Ajoute d'abord le jeton du tunnel rslvd."
                else {
                    RslvdTunnelService.start(this@MainActivity, token, activePort)
                    relayStatus.text = "Connexion au relais demandée…"
                }
            }
        }, fieldParams())
        root.addView(Button(this).apply {
            text = "Arrêter le relais Internet"
            setOnClickListener { RslvdTunnelService.stop(this@MainActivity); relayStatus.text = "Arrêt demandé." }
        }, fieldParams())
        val relayRefresh = object : Runnable {
            override fun run() {
                if (::status.isInitialized && auth.isConfigured) {
                    relayStatus.text = "Relais Internet : " + getSharedPreferences("server_security", MODE_PRIVATE)
                        .getString("rslvd_tunnel_status", "non démarré")
                    dashboardHandler.postDelayed(this, 2000L)
                }
            }
        }
        dashboardHandler.post(relayRefresh)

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
        refreshDashboardStatus()
        dashboardHandler.removeCallbacks(dashboardRefresh)
        dashboardHandler.post(dashboardRefresh)
    }

    private fun refreshDashboardStatus() {
        val prefs = getSharedPreferences("server_security", MODE_PRIVATE)
        val port = prefs.getInt("active_port", -1)
        val startedAt = prefs.getLong("active_since", 0L)
        val requests = prefs.getLong("request_count", 0L)
        if (port > 0 && startedAt > 0L) {
            val elapsed = ((System.currentTimeMillis() - startedAt).coerceAtLeast(0L)) / 1000L
            val duration = String.format("%02d h %02d min %02d s", elapsed / 3600L, (elapsed % 3600L) / 60L, elapsed % 60L)
            val ip = localIpv4Address()
            status.text = "ÉTAT : SERVEUR ACTIF\nDurée : $duration\nAdresse Wi-Fi : ${if (ip == null) "non disponible" else "http://$ip:$port/"}\nPort : $port\nRequêtes reçues : $requests"
        } else {
            status.text = "ÉTAT : SERVEUR ARRÊTÉ\nDurée : 00 h 00 min 00 s\nAdresse Wi-Fi : —\nPort : —\nRequêtes reçues : $requests"
        }
    }

    private fun runNetworkDiagnostic() {
        networkDiagnostic.text = "DIAGNOSTIC RÉSEAU ORANGE\nVérification de l'adresse Internet…"
        Thread {
            val localIp = localIpv4Address() ?: "non détectée"
            var publicIp: String? = null
            var failure: String? = null
            try {
                val connection = (URL("https://api.ipify.org").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 7000
                    readTimeout = 7000
                    requestMethod = "GET"
                    setRequestProperty("Accept", "text/plain")
                }
                try {
                    if (connection.responseCode == 200) {
                        publicIp = connection.inputStream.bufferedReader().use { it.readText().trim() }
                    } else failure = "Service IP indisponible (HTTP ${connection.responseCode})"
                } finally { connection.disconnect() }
            } catch (e: Exception) {
                failure = e.message ?: "Connexion Internet impossible"
            }
            val ip = publicIp
            val result = if (ip == null) {
                "DIAGNOSTIC RÉSEAU ORANGE\nAdresse locale : $localIp\nAdresse publique : non obtenue\nErreur : $failure\nRéessaie avec les données mobiles Orange activées."
            } else {
                val parts = ip.split(".").mapNotNull { it.toIntOrNull() }
                val validIpv4 = parts.size == 4 && parts.all { it in 0..255 }
                val first = if (validIpv4) parts[0] else -1
                val second = if (validIpv4) parts[1] else -1
                val carrierNat = validIpv4 && first == 100 && second in 64..127
                val privateAddress = validIpv4 && (first == 10 || first == 192 && second == 168 || first == 172 && second in 16..31)
                val classification = when {
                    !validIpv4 -> "Adresse retournée non reconnue comme IPv4"
                    carrierNat || privateAddress -> "Adresse non publique détectée : NAT opérateur ou réseau privé probable"
                    else -> "Adresse IPv4 publique apparente"
                }
                "DIAGNOSTIC RÉSEAU ORANGE\nAdresse locale du téléphone : $localIp\nAdresse vue sur Internet : $ip\nRésultat : $classification\nImportant : cela ne confirme pas que le port 8080 accepte les connexions entrantes. Un test externe reste nécessaire."
            }
            runOnUiThread { if (::networkDiagnostic.isInitialized) networkDiagnostic.text = result }
        }.start()
    }

    private fun localIpv4Address(): String? {
        return try {
            val interfaces = NetworkInterface.getNetworkInterfaces()
            while (interfaces.hasMoreElements()) {
                val network = interfaces.nextElement()
                if (!network.isUp || network.isLoopback) continue
                val addresses = network.inetAddresses
                while (addresses.hasMoreElements()) {
                    val address = addresses.nextElement()
                    if (address is java.net.Inet4Address && address.isSiteLocalAddress) return address.hostAddress
                }
            }
            null
        } catch (_: Exception) { null }
    }

    override fun onDestroy() {
        dashboardHandler.removeCallbacks(dashboardRefresh)
        super.onDestroy()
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
