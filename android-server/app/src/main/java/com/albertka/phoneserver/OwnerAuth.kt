package com.albertka.phoneserver

import android.content.Context
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

class OwnerAuth(context: Context) {
    private val prefs = context.getSharedPreferences("owner_auth", Context.MODE_PRIVATE)
    val isConfigured: Boolean
        get() = !prefs.getString(KEY_HASH, null).isNullOrBlank() && !prefs.getString(KEY_SALT, null).isNullOrBlank()

    fun setup(email: String, password: CharArray, confirmation: CharArray): String? {
        if (isConfigured) return "Le compte propriétaire est déjà configuré."
        if (!email.trim().equals(OWNER_EMAIL, ignoreCase = true)) return "Adresse e-mail propriétaire incorrecte."
        if (password.size < 12) return "Choisis un mot de passe d'au moins 12 caractères."
        if (!password.contentEquals(confirmation)) return "Les deux mots de passe ne correspondent pas."
        if (String(password).equals(OWNER_EMAIL, ignoreCase = true)) return "Le mot de passe doit être différent de l'adresse e-mail."
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val hash = derive(password, salt)
        password.fill('\u0000')
        confirmation.fill('\u0000')
        val saved = prefs.edit()
            .putString(KEY_SALT, android.util.Base64.encodeToString(salt, android.util.Base64.NO_WRAP))
            .putString(KEY_HASH, android.util.Base64.encodeToString(hash, android.util.Base64.NO_WRAP))
            .putInt(KEY_ITERATIONS, ITERATIONS).putInt(KEY_FAILURES, 0).putLong(KEY_LOCK_UNTIL, 0L).commit()
        return if (saved) null else "Impossible d'enregistrer la sécurité sur ce téléphone."
    }

    fun verify(email: String, password: CharArray): String? {
        if (!isConfigured) { password.fill('\u0000'); return "La configuration initiale du propriétaire est nécessaire." }
        val now = System.currentTimeMillis()
        val lockUntil = prefs.getLong(KEY_LOCK_UNTIL, 0L)
        if (now < lockUntil) {
            password.fill('\u0000')
            val minutes = ((lockUntil - now + 59_999L) / 60_000L).coerceAtLeast(1L)
            return "Accès temporairement bloqué. Réessaie dans environ $minutes minute(s)."
        }
        if (!email.trim().equals(OWNER_EMAIL, ignoreCase = true)) {
            password.fill('\u0000')
            return recordFailure()
        }
        return try {
            val salt = android.util.Base64.decode(prefs.getString(KEY_SALT, "") ?: "", android.util.Base64.NO_WRAP)
            val expected = android.util.Base64.decode(prefs.getString(KEY_HASH, "") ?: "", android.util.Base64.NO_WRAP)
            val actual = derive(password, salt, prefs.getInt(KEY_ITERATIONS, ITERATIONS))
            password.fill('\u0000')
            if (MessageDigest.isEqual(expected, actual)) {
                prefs.edit().putInt(KEY_FAILURES, 0).putLong(KEY_LOCK_UNTIL, 0L).commit()
                null
            } else recordFailure()
        } catch (_: Exception) {
            password.fill('\u0000')
            "Vérification impossible. Contacte l'administrateur de l'appareil."
        }
    }

    private fun recordFailure(): String {
        val failures = prefs.getInt(KEY_FAILURES, 0) + 1
        return if (failures >= MAX_FAILURES) {
            prefs.edit().putInt(KEY_FAILURES, 0).putLong(KEY_LOCK_UNTIL, System.currentTimeMillis() + LOCK_DURATION_MS).commit()
            "Trop de tentatives incorrectes. Accès bloqué pendant 15 minutes."
        } else {
            prefs.edit().putInt(KEY_FAILURES, failures).commit()
            "Identifiants incorrects. Tentative $failures sur $MAX_FAILURES."
        }
    }

    private fun derive(password: CharArray, salt: ByteArray, iterations: Int = ITERATIONS): ByteArray {
        val spec = PBEKeySpec(password, salt, iterations, KEY_BITS)
        return try { SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded }
        finally { spec.clearPassword() }
    }

    companion object {
        const val OWNER_EMAIL = "adralbakatetekabango@gmail.com"
        private const val KEY_HASH = "owner_password_hash"
        private const val KEY_SALT = "owner_password_salt"
        private const val KEY_ITERATIONS = "owner_password_iterations"
        private const val KEY_FAILURES = "owner_failed_attempts"
        private const val KEY_LOCK_UNTIL = "owner_lock_until"
        private const val ITERATIONS = 310_000
        private const val KEY_BITS = 256
        private const val MAX_FAILURES = 5
        private const val LOCK_DURATION_MS = 15L * 60L * 1000L
    }
}
