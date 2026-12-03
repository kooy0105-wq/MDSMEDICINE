package com.example.audio

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sqrt

/**
 * Real hardware microphone AudioRecord PCM recorder (16kHz 16-bit Mono)
 * with live normalized amplitude callback for animated waveform feedback
 * and clean WAV packaging for Gemini multimodal audio transcription.
 */
class LiveAudioRecorder {
    companion object {
        private const val TAG = "LiveAudioRecorder"
        private const val SAMPLE_RATE = 16_000
    }

    @Volatile
    private var recording = false
    private val pcmStream = ByteArrayOutputStream()

    @SuppressLint("MissingPermission")
    suspend fun recordUntilStopped(
        onAmplitudeChanged: (Float) -> Unit
    ): ByteArray = withContext(Dispatchers.IO) {
        pcmStream.reset()
        val minBuf = AudioRecord.getMinBufferSize(
            SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(3200)

        val recorder = try {
            AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                minBuf * 2
            )
        } catch (e: Exception) {
            Log.e(TAG, "AudioRecord creation failed", e)
            return@withContext ByteArray(0)
        }

        if (recorder.state != AudioRecord.STATE_INITIALIZED) {
            recorder.release()
            return@withContext ByteArray(0)
        }

        recording = true
        val shortBuf = ShortArray(minBuf / 2)
        try {
            recorder.startRecording()
            while (recording && currentCoroutineContext().isActive) {
                val read = recorder.read(shortBuf, 0, shortBuf.size)
                if (read > 0) {
                    var sumSq = 0.0
                    val bytes = ByteArray(read * 2)
                    for (i in 0 until read) {
                        val s = shortBuf[i]
                        sumSq += (s.toDouble() * s.toDouble())
                        bytes[i * 2] = (s.toInt() and 0xFF).toByte()
                        bytes[i * 2 + 1] = ((s.toInt() shr 8) and 0xFF).toByte()
                    }
                    pcmStream.write(bytes)
                    val rms = sqrt(sumSq / read) / 32768.0
                    onAmplitudeChanged((rms * 4.2).toFloat().coerceIn(0.05f, 1f))
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "AudioRecord read error", e)
        } finally {
            recording = false
            onAmplitudeChanged(0f)
            try {
                recorder.stop()
            } catch (_: Exception) {
            }
            recorder.release()
        }

        val rawPcm = pcmStream.toByteArray()
        if (rawPcm.isEmpty()) ByteArray(0) else wrapWav(rawPcm)
    }

    fun stop() {
        recording = false
    }

    private fun wrapWav(pcmData: ByteArray): ByteArray {
        val byteRate = SAMPLE_RATE * 2
        val header = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
            put("RIFF".toByteArray(Charsets.US_ASCII))
            putInt(pcmData.size + 36)
            put("WAVE".toByteArray(Charsets.US_ASCII))
            put("fmt ".toByteArray(Charsets.US_ASCII))
            putInt(16)
            putShort(1)
            putShort(1)
            putInt(SAMPLE_RATE)
            putInt(byteRate)
            putShort(2)
            putShort(16)
            put("data".toByteArray(Charsets.US_ASCII))
            putInt(pcmData.size)
        }.array()
        return header + pcmData
    }
}
