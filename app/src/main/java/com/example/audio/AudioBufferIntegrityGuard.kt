package com.example.audio

import java.io.File
import kotlin.math.abs

/**
 * Validates MP3 buffers (size >= 512 bytes, valid ID3 or MPEG sync frame)
 * and decoded PCM samples (silence, NaN, and clipping > 25%).
 */
object AudioBufferIntegrityGuard {

    const val MIN_VALID_MP3_BYTES = 512
    private const val SILENCE_PEAK_THRESHOLD = 0.0005f
    private const val CLIPPING_THRESHOLD = 0.999f
    private const val MAX_CLIPPING_RATIO = 0.25f

    fun isValidMp3File(file: File): Boolean {
        if (!file.exists() || file.length() < MIN_VALID_MP3_BYTES) return false
        return try {
            val header = ByteArray(minOf(file.length().toInt(), 4096))
            file.inputStream().use { it.read(header) }
            hasValidMp3Header(header)
        } catch (_: Exception) {
            false
        }
    }

    fun isValidMp3Bytes(bytes: ByteArray): Boolean {
        if (bytes.size < MIN_VALID_MP3_BYTES) return false
        return hasValidMp3Header(bytes)
    }

    fun hasValidMp3Header(bytes: ByteArray): Boolean {
        if (bytes.size < 4) return false
        // Check ID3v2 header ("ID3" = [0x49, 0x44, 0x33])
        if (bytes[0] == 0x49.toByte() && bytes[1] == 0x44.toByte() && bytes[2] == 0x33.toByte()) {
            return true
        }
        // Fast check at offset 0 for MPEG-1 / MPEG-2 sync (0xFF 0xFB, 0xFF 0xF3, 0xFF 0xF2, 0xFF 0xFA, etc.)
        val head0 = bytes[0].toInt() and 0xFF
        val head1 = bytes[1].toInt() and 0xFF
        if (head0 == 0xFF && (head1 and 0xE0) == 0xE0) {
            return true
        }
        // Scan initial 2048 bytes for embedded MPEG Audio Frame Sync
        val scanLimit = minOf(bytes.size - 1, 2048)
        for (i in 1 until scanLimit) {
            val b0 = bytes[i].toInt() and 0xFF
            val b1 = bytes[i + 1].toInt() and 0xFF
            if (b0 == 0xFF && (b1 and 0xE0) == 0xE0) {
                return true
            }
        }
        return false
    }

    fun isValidPcm(samples: FloatArray): Boolean {
        if (samples.isEmpty()) return false
        var peak = 0f
        var clippedCount = 0
        for (s in samples) {
            if (s.isNaN() || s.isInfinite()) return false
            val mag = abs(s)
            if (mag > peak) peak = mag
            if (mag >= CLIPPING_THRESHOLD) clippedCount++
        }
        if (peak < SILENCE_PEAK_THRESHOLD) return false
        val clipRatio = clippedCount.toFloat() / samples.size.toFloat()
        return clipRatio <= MAX_CLIPPING_RATIO
    }
}
