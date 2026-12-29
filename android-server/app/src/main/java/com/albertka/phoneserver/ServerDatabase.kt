package com.albertka.phoneserver

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.io.File
import java.util.UUID

/**
 * Persistent local catalogue for ALBERT-KA phone-server data.
 * Media bytes remain in app-private storage; SQLite stores metadata and an audit trail.
 */
class ServerDatabase(context: Context) :
    SQLiteOpenHelper(context, "albertka_server.db", null, 1) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("""
            CREATE TABLE videos (
                id TEXT PRIMARY KEY,
                file_name TEXT NOT NULL UNIQUE,
                byte_size INTEGER NOT NULL,
                mime_type TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                state TEXT NOT NULL DEFAULT 'stored'
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE server_events (
                id TEXT PRIMARY KEY,
                event_type TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                severity TEXT NOT NULL DEFAULT 'info'
            )
        """.trimIndent())
        db.execSQL("CREATE INDEX idx_videos_created_at ON videos(created_at DESC)")
        db.execSQL("CREATE INDEX idx_server_events_created_at ON server_events(created_at DESC)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Schema migrations must be additive; never drop user media or records.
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
