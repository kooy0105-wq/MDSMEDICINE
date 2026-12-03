package com.example.audio

import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.util.Log
import com.example.domain.LanguageRenderPacket
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.pow
import kotlin.math.sqrt

/**
 * Lightweight Post-Audio Processor replacing heavy legacy 7-stage ONNX DSP:
 * 1. Leading/trailing silence trimming
 * 2. Active RMS normalization to -16.0 dBFS
 * 3. 4ms linear edge fade-in/out
 */
object LightPostAudioProcessor {

    private const val TARGET_RMS_DBFS = -16.0
    private const val SILENCE_TRIM_THRESHOLD = 0.008f
    private const val FADE_DURATION_MS = 4

    fun processPcm(samples: FloatArray, sampleRate: Int = 24_000): FloatArray {
        if (samples.isEmpty()) return samples

        // 1. Trim excessive leading/trailing silence (keep 20ms margin)
        val marginSamples = (sampleRate * 0.02f).toInt()
        var firstIdx = 0
        while (firstIdx < samples.size && abs(samples[firstIdx]) < SILENCE_TRIM_THRESHOLD) {
            firstIdx++
        }
        var lastIdx = samples.lastIndex
        while (lastIdx > firstIdx && abs(samples[lastIdx]) < SILENCE_TRIM_THRESHOLD) {
            lastIdx--
        }
        val start = (firstIdx - marginSamples).coerceAtLeast(0)
        val end = (lastIdx + marginSamples).coerceAtMost(samples.lastIndex)
        val trimmed = if (end > start) samples.copyOfRange(start, end + 1) else samples.copyOf()

        // 2. Active RMS -16.0 dBFS normalization
        var sumSq = 0.0
        var activeCount = 0
        for (s in trimmed) {
            if (abs(s) >= SILENCE_TRIM_THRESHOLD) {
                sumSq += (s * s).toDouble()
                activeCount++
            }
        }
        if (activeCount > 0) {
            val currentRms = sqrt(sumSq / activeCount)
            if (currentRms > 1e-6) {
                val targetRms = 10.0.pow(TARGET_RMS_DBFS / 20.0)
                val gain = (targetRms / currentRms).toFloat().coerceIn(0.25f, 4.5f)
                for (i in trimmed.indices) {
                    trimmed[i] = (trimmed[i] * gain).coerceIn(-0.98f, 0.98f)
                }
            }
        }

        // 3. 4ms Edge Fade-In / Fade-Out
        val fadeSamples = ((sampleRate * FADE_DURATION_MS) / 1000).coerceAtMost(trimmed.size / 2)
        for (i in 0 until fadeSamples) {
            val factor = i.toFloat() / fadeSamples.coerceAtLeast(1)
            trimmed[i] *= factor
            trimmed[trimmed.lastIndex - i] *= factor
        }

        return trimmed
    }
}

enum class MasterExportFormat(val mimeType: String, val extension: String, val label: String) {
    MP3("audio/mpeg", "mp3", "Master MP3 (24kHz Mono)"),
    WAV("audio/wav", "wav", "Master WAV (RMS -16dBFS)")
}

data class MasterExportOutcome(
    val success: Boolean,
    val exportedBlockCount: Int,
    val totalBytes: Long,
    val message: String
)

/**
 * Exports multi-block audio sequences with configurable inter-block silence (200~3000ms, default 1000ms)
 * directly to a SAF CreateDocument URI.
 */
class MasterMp3Exporter(
    private val context: Context,
    private val edgeClient: EdgeTtsClientManager
) {
    companion object {
        private const val TAG = "MasterMp3Exporter"
        private const val SAMPLE_RATE = 24_000

        /**
         * Valid MPEG-2 Layer III silent frame (24kHz, 48kbps, Mono, no CRC, no padding):
         * Frame size = floor(72 * 48000 / 24000) = 144 bytes, duration = 576 / 24000 = 24ms.
         * Header: 0xFF 0xF3 0x60 0xC4
         */
        private fun createSilentMp3Frame24k48kMono(): ByteArray {
            val frame = ByteArray(144)
            frame[0] = 0xFF.toByte()
            frame[1] = 0xF3.toByte()
            frame[2] = 0x60.toByte()
            frame[3] = 0xC4.toByte()
            return frame
        }
    }

    suspend fun exportToUri(
        uri: Uri,
        packets: List<LanguageRenderPacket>,
        interBlockSilenceMs: Int,
        format: MasterExportFormat,
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean,
        workerEndpointUrl: String
    ): MasterExportOutcome = withContext(Dispatchers.IO) {
        if (packets.isEmpty()) {
            return@withContext MasterExportOutcome(false, 0, 0, "내보낼 언어 블록을 최소 1개 선택하세요.")
        }

        val resolvedFiles = mutableListOf<File>()
        for (packet in packets) {
            val res = edgeClient.synthesizeOrCache(
                voiceId = packet.edgeVoiceId,
                edgeTtsInputText = packet.edgeTtsInputText,
                rate = packet.prosodyRate,
                pitch = packet.prosodyPitch,
                edgeTtsEnabled = edgeTtsEnabled,
                wifiOnlyEdgeTts = wifiOnlyEdgeTts,
                workerEndpointUrl = workerEndpointUrl,
                highQualityForExport = (format == MasterExportFormat.WAV)
            )
            if (res.mp3File != null && res.mp3File.exists()) {
                resolvedFiles.add(res.mp3File)
            }
        }

        if (resolvedFiles.isEmpty()) {
            return@withContext MasterExportOutcome(
                success = false,
                exportedBlockCount = 0,
                totalBytes = 0,
                message = "캐시 또는 Edge TTS에서 내보낼 MP3 오디오를 가져오지 못했습니다. 먼저 블록을 재생하거나 온라인 모드를 켜세요."
            )
        }

        val clampedSilenceMs = interBlockSilenceMs.coerceIn(200, 3000)

        return@withContext try {
            val outputBytes = when (format) {
                MasterExportFormat.MP3 -> mergeMp3Streams(resolvedFiles, clampedSilenceMs)
                MasterExportFormat.WAV -> mergeDecodedWav(resolvedFiles, clampedSilenceMs)
            }

            context.contentResolver.openOutputStream(uri)?.use { os ->
                os.write(outputBytes)
                os.flush()
            } ?: return@withContext MasterExportOutcome(false, 0, 0, "저장 경로를 열 수 없습니다.")

            MasterExportOutcome(
                success = true,
                exportedBlockCount = resolvedFiles.size,
                totalBytes = outputBytes.size.toLong(),
                message = "${resolvedFiles.size}개 블록 ${format.label} 내보내기 완료 (${outputBytes.size / 1024}KB, 간격 ${clampedSilenceMs}ms)"
            )
        } catch (e: Exception) {
            Log.e(TAG, "Master export failed", e)
            MasterExportOutcome(
                success = false,
                exportedBlockCount = 0,
                totalBytes = 0,
                message = "내보내기 오류: ${e.localizedMessage ?: "알 수 없는 오류"}"
            )
        }
    }

    private fun mergeMp3Streams(files: List<File>, silenceMs: Int): ByteArray {
        val out = ByteArrayOutputStream()
        val silentFrame = createSilentMp3Frame24k48kMono()
        val silentFrameCount = (silenceMs / 24).coerceAtLeast(1)

        files.forEachIndexed { index, file ->
            val raw = file.readBytes()
            val stripped = stripId3Tag(raw)
            out.write(stripped)
            if (index < files.lastIndex) {
                repeat(silentFrameCount) {
                    out.write(silentFrame)
                }
            }
        }
        return out.toByteArray()
    }

    private fun stripId3Tag(bytes: ByteArray): ByteArray {
        if (bytes.size > 10 &&
            bytes[0] == 0x49.toByte() &&
            bytes[1] == 0x44.toByte() &&
            bytes[2] == 0x33.toByte()
        ) {
            val tagSize = ((bytes[6].toInt() and 0x7F) shl 21) or
                ((bytes[7].toInt() and 0x7F) shl 14) or
                ((bytes[8].toInt() and 0x7F) shl 7) or
                (bytes[9].toInt() and 0x7F)
            val startOffset = (10 + tagSize).coerceAtMost(bytes.size)
            return bytes.copyOfRange(startOffset, bytes.size)
        }
        return bytes
    }

    private fun mergeDecodedWav(files: List<File>, silenceMs: Int): ByteArray {
        val pcmAccumulator = ByteArrayOutputStream()
        val silenceSamples = (SAMPLE_RATE * silenceMs) / 1000
        val silenceBytes = ByteArray(silenceSamples * 2)

        files.forEachIndexed { idx, file ->
            val floats = decodeMp3ToMonoFloats(file)
            val processed = LightPostAudioProcessor.processPcm(floats, SAMPLE_RATE)
            val pcm16 = floatToPcm16Bytes(processed)
            pcmAccumulator.write(pcm16)
            if (idx < files.lastIndex) {
                pcmAccumulator.write(silenceBytes)
            }
        }

        val rawPcm = pcmAccumulator.toByteArray()
        return wrapWithWavHeader(rawPcm, SAMPLE_RATE, channels = 1, bitsPerSample = 16)
    }

    private fun decodeMp3ToMonoFloats(file: File): FloatArray {
        val extractor = MediaExtractor()
        val pcmShorts = mutableListOf<Short>()
        try {
            extractor.setDataSource(file.absolutePath)
            var trackIndex = -1
            var format: MediaFormat? = null
            for (i in 0 until extractor.trackCount) {
                val f = extractor.getTrackFormat(i)
                val mime = f.getString(MediaFormat.KEY_MIME) ?: ""
                if (mime.startsWith("audio/")) {
                    trackIndex = i
                    format = f
                    break
                }
            }
            if (trackIndex < 0 || format == null) return FloatArray(0)
            extractor.selectTrack(trackIndex)
            val mime = format.getString(MediaFormat.KEY_MIME) ?: return FloatArray(0)
            val codec = MediaCodec.createDecoderByType(mime)
            codec.configure(format, null, null, 0)
            codec.start()

            val bufferInfo = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            while (!outputDone) {
                if (!inputDone) {
                    val inIdx = codec.dequeueInputBuffer(10_000L)
                    if (inIdx >= 0) {
                        val inBuf = codec.getInputBuffer(inIdx)
                        if (inBuf != null) {
                            val sampleSize = extractor.readSampleData(inBuf, 0)
                            if (sampleSize < 0) {
                                codec.queueInputBuffer(inIdx, 0, 0, 0L, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                inputDone = true
                            } else {
                                codec.queueInputBuffer(inIdx, 0, sampleSize, extractor.sampleTime, 0)
                                extractor.advance()
                            }
                        }
                    }
                }
                val outIdx = codec.dequeueOutputBuffer(bufferInfo, 10_000L)
                if (outIdx >= 0) {
                    val outBuf = codec.getOutputBuffer(outIdx)
                    if (outBuf != null && bufferInfo.size > 0) {
                        outBuf.position(bufferInfo.offset)
                        outBuf.limit(bufferInfo.offset + bufferInfo.size)
                        val shortBuf = outBuf.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
                        val chunk = ShortArray(shortBuf.remaining())
                        shortBuf.get(chunk)
                        for (s in chunk) pcmShorts.add(s)
                    }
                    codec.releaseOutputBuffer(outIdx, false)
                    if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                        outputDone = true
                    }
                }
            }
            codec.stop()
            codec.release()
        } catch (e: Exception) {
            Log.w(TAG, "MediaCodec decode fallback for ${file.name}", e)
        } finally {
            extractor.release()
        }

        return FloatArray(pcmShorts.size) { i -> pcmShorts[i] / 32768f }
    }

    private fun floatToPcm16Bytes(samples: FloatArray): ByteArray {
        val buf = ByteBuffer.allocate(samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
        for (s in samples) {
            val clamped = (s * 32767f).toInt().coerceIn(-32768, 32767).toShort()
            buf.putShort(clamped)
        }
        return buf.array()
    }

    private fun wrapWithWavHeader(
        pcmData: ByteArray,
        sampleRate: Int,
        channels: Int,
        bitsPerSample: Int
    ): ByteArray {
        val byteRate = sampleRate * channels * bitsPerSample / 8
        val blockAlign = channels * bitsPerSample / 8
        val totalDataLen = pcmData.size + 36
        val header = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
            put("RIFF".toByteArray(Charsets.US_ASCII))
            putInt(totalDataLen)
            put("WAVE".toByteArray(Charsets.US_ASCII))
            put("fmt ".toByteArray(Charsets.US_ASCII))
            putInt(16)
            putShort(1) // PCM
            putShort(channels.toShort())
            putInt(sampleRate)
            putInt(byteRate)
            putShort(blockAlign.toShort())
            putShort(bitsPerSample.toShort())
            put("data".toByteArray(Charsets.US_ASCII))
            putInt(pcmData.size)
        }.array()
        return header + pcmData
    }
}
