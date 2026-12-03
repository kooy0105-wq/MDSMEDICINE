package com.example.audio

import android.content.Context
import java.io.File
import java.security.MessageDigest

data class EdgeCacheStats(
    val fileCount: Int,
    val totalBytes: Long,
    val maxBytes: Long
) {
    val usedMb: Float get() = totalBytes / (1024f * 1024f)
    val maxMb: Float get() = maxBytes / (1024f * 1024f)
    val usageFraction: Float get() = (totalBytes.toFloat() / maxBytes.coerceAtLeast(1L)).coerceIn(0f, 1f)
}

/**
 * Permanent SHA-256 keyed MP3 disk cache in context.filesDir/edge_tts_cache/
 * with 50MB default LRU eviction so replayed sentences consume 0KB mobile data.
 */
class EdgeTtsDiskCacheManager(
    context: Context,
    private val maxCacheBytes: Long = 50L * 1024L * 1024L
) {
    private val cacheDir: File = File(context.filesDir, "edge_tts_cache").apply {
        if (!exists()) mkdirs()
    }

    fun computeCacheKey(
        voiceId: String,
        rate: String,
        pitch: String,
        edgeTtsInputText: String
    ): String {
        val raw = "$voiceId|$rate|$pitch|$edgeTtsInputText"
        val digest = MessageDigest.getInstance("SHA-256").digest(raw.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun getCachedFile(
        voiceId: String,
        rate: String,
        pitch: String,
        edgeTtsInputText: String
    ): File? {
        val file = File(cacheDir, "${computeCacheKey(voiceId, rate, pitch, edgeTtsInputText)}.mp3")
        if (!file.exists()) return null
        if (!AudioBufferIntegrityGuard.isValidMp3File(file)) {
            file.delete()
            return null
        }
        // Touch lastModified for LRU tracking
        file.setLastModified(System.currentTimeMillis())
        return file
    }

    fun isCached(
        voiceId: String,
        rate: String,
        pitch: String,
        edgeTtsInputText: String
    ): Boolean = getCachedFile(voiceId, rate, pitch, edgeTtsInputText) != null

    @Synchronized
    fun put(
        voiceId: String,
        rate: String,
        pitch: String,
        edgeTtsInputText: String,
        mp3Bytes: ByteArray
    ): File? {
        if (!AudioBufferIntegrityGuard.isValidMp3Bytes(mp3Bytes)) return null
        val key = computeCacheKey(voiceId, rate, pitch, edgeTtsInputText)
        val target = File(cacheDir, "$key.mp3")
        val temp = File(cacheDir, "$key.tmp")
        temp.writeBytes(mp3Bytes)
        if (!temp.renameTo(target)) {
            target.writeBytes(mp3Bytes)
            temp.delete()
        }
        enforceLruLimit()
        return target
    }

    @Synchronized
    fun deleteEntry(
        voiceId: String,
        rate: String,
        pitch: String,
        edgeTtsInputText: String
    ) {
        val file = File(cacheDir, "${computeCacheKey(voiceId, rate, pitch, edgeTtsInputText)}.mp3")
        if (file.exists()) file.delete()
    }

    @Synchronized
    fun clearAll(): Int {
        val files = cacheDir.listFiles()?.filter { it.isFile } ?: emptyList()
        var deleted = 0
        for (file in files) {
            if (file.delete()) deleted++
        }
        return deleted
    }

    @Synchronized
    fun trimOldestHalf(): Int {
        val files = cacheDir.listFiles()
            ?.filter { it.isFile && it.extension == "mp3" }
            ?.sortedBy { it.lastModified() }
            ?: emptyList()
        val countToRemove = (files.size / 2).coerceAtLeast(if (files.isNotEmpty()) 1 else 0)
        var deleted = 0
        for (file in files.take(countToRemove)) {
            if (file.delete()) deleted++
        }
        return deleted
    }

    fun getStats(): EdgeCacheStats {
        val files = cacheDir.listFiles()?.filter { it.isFile && it.extension == "mp3" } ?: emptyList()
        val total = files.sumOf { it.length() }
        return EdgeCacheStats(
            fileCount = files.size,
            totalBytes = total,
            maxBytes = maxCacheBytes
        )
    }

    private fun enforceLruLimit() {
        val files = cacheDir.listFiles()
            ?.filter { it.isFile && it.extension == "mp3" }
            ?.sortedBy { it.lastModified() }
            ?: return
        var total = files.sumOf { it.length() }
        for (file in files) {
            if (total <= maxCacheBytes) break
            val len = file.length()
            if (file.delete()) {
                total -= len
            }
        }
    }
}
