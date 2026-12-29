package com.albertka.phoneserver

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.io.File
import java.util.UUID

/**
 * Persistent ALBERT-KA data store.
 * Media bytes remain in app-private storage. Schema upgrades are additive.
 */
class ServerDatabase(context: Context) :
    SQLiteOpenHelper(context, "albertka_server.db", null, 2) {

    override fun onCreate(db: SQLiteDatabase) {
        createCoreTables(db)
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Never drop existing media or user data. New tables are additive.
        if (oldVersion < 2) createSocialTables(db)
    }

    private fun createCoreTables(db: SQLiteDatabase) {
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS videos (
                id TEXT PRIMARY KEY,
                file_name TEXT NOT NULL UNIQUE,
                byte_size INTEGER NOT NULL,
                mime_type TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                state TEXT NOT NULL DEFAULT 'stored'
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS server_events (
                id TEXT PRIMARY KEY,
                event_type TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                severity TEXT NOT NULL DEFAULT 'info'
            )
        """.trimIndent())
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_videos_created_at ON videos(created_at DESC)")
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_server_events_created_at ON server_events(created_at DESC)")
        createSocialTables(db)
    }

    private fun createSocialTables(db: SQLiteDatabase) {
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS profiles (
                id TEXT PRIMARY KEY,
                display_name TEXT NOT NULL,
                photo_file TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'active'
            )
        """.trimIndent())
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_profiles_name ON profiles(display_name COLLATE NOCASE)")
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS posts (
                id TEXT PRIMARY KEY,
                profile_id TEXT NOT NULL,
                video_id TEXT,
                caption TEXT NOT NULL DEFAULT '',
                media_type TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'published',
                FOREIGN KEY(profile_id) REFERENCES profiles(id),
                FOREIGN KEY(video_id) REFERENCES videos(id)
            )
        """.trimIndent())
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_posts_feed ON posts(status, created_at DESC)")
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS comments (
                id TEXT PRIMARY KEY,
                post_id TEXT NOT NULL,
                profile_id TEXT NOT NULL,
                body TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'visible',
                FOREIGN KEY(post_id) REFERENCES posts(id),
                FOREIGN KEY(profile_id) REFERENCES profiles(id)
            )
        """.trimIndent())
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, created_at ASC)")
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS reactions (
                id TEXT PRIMARY KEY,
                post_id TEXT NOT NULL,
                profile_id TEXT NOT NULL,
                reaction_type TEXT NOT NULL DEFAULT 'like',
                created_at INTEGER NOT NULL,
                UNIQUE(post_id, profile_id, reaction_type),
                FOREIGN KEY(post_id) REFERENCES posts(id),
                FOREIGN KEY(profile_id) REFERENCES profiles(id)
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS private_messages (
                id TEXT PRIMARY KEY,
                sender_profile_id TEXT NOT NULL,
                recipient_profile_id TEXT NOT NULL,
                body TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                read_at INTEGER,
                deleted_at INTEGER,
                FOREIGN KEY(sender_profile_id) REFERENCES profiles(id),
                FOREIGN KEY(recipient_profile_id) REFERENCES profiles(id)
            )
        """.trimIndent())
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_messages_inbox ON private_messages(recipient_profile_id, created_at DESC)")
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS moderation_actions (
                id TEXT PRIMARY KEY,
                target_type TEXT NOT NULL,
                target_id TEXT NOT NULL,
                action TEXT NOT NULL,
                reason TEXT NOT NULL DEFAULT '',
                admin_id TEXT NOT NULL,
                created_at INTEGER NOT NULL
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS auth_sessions (
                id TEXT PRIMARY KEY,
                profile_id TEXT NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                created_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL,
                revoked_at INTEGER,
                FOREIGN KEY(profile_id) REFERENCES profiles(id)
            )
        """.trimIndent())
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON auth_sessions(expires_at)")
    }

    @Synchronized
    fun recordEvent(type: String, message: String, severity: String = "info") {
        val values = ContentValues().apply {
            put("id", UUID.randomUUID().toString())
            put("event_type", type)
            put("message", message)
            put("created_at", System.currentTimeMillis())
            put("severity", severity)
        }
        writableDatabase.insertOrThrow("server_events", null, values)
    }

    @Synchronized
    fun recordVideo(file: File, mimeType: String = "video/mp4") {
        val values = ContentValues().apply {
            put("id", UUID.randomUUID().toString())
            put("file_name", file.name)
            put("byte_size", file.length())
            put("mime_type", mimeType)
            put("created_at", System.currentTimeMillis())
            put("state", "stored")
        }
        writableDatabase.insertOrThrow("videos", null, values)
    }


    /**
     * Hide or restore a moderation target without deleting its data.
     * Supported types: profile, video, post, comment.
     */
    @Synchronized
    fun setModerationVisibility(type: String, id: String, visible: Boolean): Boolean {
        require(id.isNotBlank()) { "Identifiant manquant" }
        val (table, statusColumn, active, hidden) = when (type) {
            "profile" -> listOf("profiles", "status", "active", "hidden")
            "video" -> listOf("videos", "state", "stored", "hidden")
            "post" -> listOf("posts", "status", "published", "hidden")
            "comment" -> listOf("comments", "status", "visible", "hidden")
            else -> throw IllegalArgumentException("Type de contenu non pris en charge")
        }
        val values = ContentValues().apply { put(statusColumn, if (visible) active else hidden) }
        return writableDatabase.update(table, values, "id = ?", arrayOf(id)) == 1
    }

    /**
     * Permanently removes a target and its dependent records. Returns media paths
     * that could not be deleted; callers must expose this only behind owner auth,
     * an explicit confirmation step and a verified backup policy.
     */
    @Synchronized
    fun permanentlyDelete(type: String, id: String, mediaDir: File): List<String> {
        require(id.isNotBlank()) { "Identifiant manquant" }
        val db = writableDatabase
        val filesToDelete = linkedSetOf<String>()
        db.beginTransaction()
        try {
            when (type) {
                "comment" -> {
                    db.delete("comments", "id = ?", arrayOf(id))
                }
                "video" -> {
                    val fileName = db.rawQuery("SELECT file_name FROM videos WHERE id = ?", arrayOf(id)).use { c ->
                        if (c.moveToFirst()) c.getString(0) else null
                    }
                    if (fileName != null) filesToDelete.add(fileName)
                    val linkedPosts = mutableListOf<String>()
                    db.rawQuery("SELECT id FROM posts WHERE video_id = ?", arrayOf(id)).use { c ->
                        while (c.moveToNext()) linkedPosts.add(c.getString(0))
                    }
                    linkedPosts.forEach { postId ->
                        db.delete("comments", "post_id = ?", arrayOf(postId))
                        db.delete("reactions", "post_id = ?", arrayOf(postId))
                    }
                    db.delete("posts", "video_id = ?", arrayOf(id))
                    db.delete("videos", "id = ?", arrayOf(id))
                }
                "post" -> {
                    val videoId = db.rawQuery("SELECT video_id FROM posts WHERE id = ?", arrayOf(id)).use { c ->
                        if (c.moveToFirst() && !c.isNull(0)) c.getString(0) else null
                    }
                    db.delete("comments", "post_id = ?", arrayOf(id))
                    db.delete("reactions", "post_id = ?", arrayOf(id))
                    db.delete("posts", "id = ?", arrayOf(id))
                    if (videoId != null) {
                        val stillUsed = db.rawQuery("SELECT COUNT(*) FROM posts WHERE video_id = ?", arrayOf(videoId)).use { c ->
                            c.moveToFirst() && c.getInt(0) > 0
                        }
                        if (!stillUsed) {
                            val name = db.rawQuery("SELECT file_name FROM videos WHERE id = ?", arrayOf(videoId)).use { c ->
                                if (c.moveToFirst()) c.getString(0) else null
                            }
                            if (name != null) filesToDelete.add(name)
                            db.delete("videos", "id = ?", arrayOf(videoId))
                        }
                    }
                }
                "profile" -> {
                    val photo = db.rawQuery("SELECT photo_file FROM profiles WHERE id = ?", arrayOf(id)).use { c ->
                        if (c.moveToFirst()) c.getString(0) else null
                    }
                    if (!photo.isNullOrBlank()) filesToDelete.add(photo)
                    val postIds = mutableListOf<String>()
                    val videoIds = mutableListOf<String>()
                    db.rawQuery("SELECT id, video_id FROM posts WHERE profile_id = ?", arrayOf(id)).use { c ->
                        while (c.moveToNext()) {
                            postIds.add(c.getString(0))
                            if (!c.isNull(1)) videoIds.add(c.getString(1))
                        }
                    }
                    postIds.forEach { postId ->
                        db.delete("comments", "post_id = ?", arrayOf(postId))
                        db.delete("reactions", "post_id = ?", arrayOf(postId))
                    }
                    db.delete("comments", "profile_id = ?", arrayOf(id))
                    db.delete("reactions", "profile_id = ?", arrayOf(id))
                    db.delete("private_messages", "sender_profile_id = ? OR recipient_profile_id = ?", arrayOf(id, id))
                    db.delete("auth_sessions", "profile_id = ?", arrayOf(id))
                    db.delete("posts", "profile_id = ?", arrayOf(id))
                    db.delete("profiles", "id = ?", arrayOf(id))
                    videoIds.distinct().forEach { videoId ->
                        val stillUsed = db.rawQuery("SELECT COUNT(*) FROM posts WHERE video_id = ?", arrayOf(videoId)).use { c ->
                            c.moveToFirst() && c.getInt(0) > 0
                        }
                        if (!stillUsed) {
                            val name = db.rawQuery("SELECT file_name FROM videos WHERE id = ?", arrayOf(videoId)).use { c ->
                                if (c.moveToFirst()) c.getString(0) else null
                            }
                            if (name != null) filesToDelete.add(name)
                            db.delete("videos", "id = ?", arrayOf(videoId))
                        }
                    }
                }
                else -> throw IllegalArgumentException("Type de suppression non pris en charge")
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }

        val root = mediaDir.canonicalFile
        val failures = mutableListOf<String>()
        filesToDelete.forEach { storedPath ->
            try {
                val candidate = File(root, storedPath).canonicalFile
                val rootPath = root.path + File.separator
                if (!candidate.path.startsWith(rootPath)) {
                    failures.add(storedPath)
                } else if (candidate.exists() && !candidate.delete()) {
                    failures.add(storedPath)
                }
            } catch (_: Exception) {
                failures.add(storedPath)
            }
        }
        return failures
    }

    @Synchronized
    fun snapshot(): ServerSnapshot {
        val db = readableDatabase
        var videoCount = 0
        var storedBytes = 0L
        db.rawQuery("SELECT COUNT(*), COALESCE(SUM(byte_size), 0) FROM videos WHERE state = 'stored'", null).use { c ->
            if (c.moveToFirst()) {
                videoCount = c.getInt(0)
                storedBytes = c.getLong(1)
            }
        }
        var eventCount = 0
        db.rawQuery("SELECT COUNT(*) FROM server_events", null).use { c ->
            if (c.moveToFirst()) eventCount = c.getInt(0)
        }
        return ServerSnapshot(videoCount, storedBytes, eventCount)
    }
}

data class ServerSnapshot(
    val videoCount: Int,
    val storedBytes: Long,
    val eventCount: Int
)
