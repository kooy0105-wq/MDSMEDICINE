package com.example.audio

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import com.example.data.DEFAULT_EDGE_TTS_WORKER_URL
import com.example.data.MdsAudioSettingsRepository
import com.example.domain.MdsVoiceGuard
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import okhttp3.CacheControl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

enum class EdgeAudioSource {
    DISK_CACHE,
    WORKER_PROXY,
    DIRECT_WSS,
    SYSTEM_TTS_FALLBACK
}

data class EdgeSynthesisResult(
    val mp3File: File?,
    val source: EdgeAudioSource,
    val fallbackReason: String? = null
)

data class WorkerPingResult(
    val reachable: Boolean,
    val statusCode: Int,
    val latencyMs: Long,
    val message: String
)

enum class EdgeNetworkDecision {
    ALLOW_EDGE,
    BLOCK_USER_OFFLINE,
    BLOCK_NO_NETWORK,
    BLOCK_CELLULAR_ONLY_GUARD
}

/**
 * Network policy guard implementing V1.08/V1.00 rule:
 * - Only blocks cellular when wifiOnlyEdgeTts == true AND TRANSPORT_CELLULAR is explicitly detected.
 * - Never falsely blocks unknown/undefined transport networks (VPN/Ethernet/Emulator).
 */
class EdgeNetworkFallbackGuard(private val context: Context) {

    fun evaluateNetworkPolicy(
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean
    ): EdgeNetworkDecision {
        if (!edgeTtsEnabled) return EdgeNetworkDecision.BLOCK_USER_OFFLINE

        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return EdgeNetworkDecision.ALLOW_EDGE

        val activeNetwork = cm.activeNetwork ?: return EdgeNetworkDecision.BLOCK_NO_NETWORK
        val caps = cm.getNetworkCapabilities(activeNetwork) ?: return EdgeNetworkDecision.ALLOW_EDGE

        val hasInternet = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        if (!hasInternet) return EdgeNetworkDecision.BLOCK_NO_NETWORK

        if (wifiOnlyEdgeTts) {
            val hasWifiOrEthernet = caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
            val isExplicitCellular = caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
            if (isExplicitCellular && !hasWifiOrEthernet) {
                return EdgeNetworkDecision.BLOCK_CELLULAR_ONLY_GUARD
            }
        }
        return EdgeNetworkDecision.ALLOW_EDGE
    }
}

private data class WorkerFetchOutcome(
    val audioBytes: ByteArray? = null,
    val errorDetail: String? = null
)

/**
 * Edge TTS Client supporting:
 * 1. Cache-First SHA-256 disk lookup (0KB mobile data on repeat playback)
 * 2. Cloudflare Worker proxy mode (strict POST /tts with JSON { text, voice }, no-store)
 * 3. Direct Edge WSS WebSocket mode fallback (audio-24khz-48kbitrate-mono-mp3)
 * 4. InFlightRequestDeduplicator joining concurrent identical requests
 * 5. 6,000ms timeout + 1 retry before graceful System TTS fallback
 */
class EdgeTtsClientManager(
    private val context: Context,
    val diskCache: EdgeTtsDiskCacheManager
) {
    companion object {
        private const val TAG = "EdgeTtsClient"
        private const val REQUEST_TIMEOUT_MS = 6_000L
        private const val TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4"
        private const val EDGE_WSS_URL =
            "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=$TRUSTED_CLIENT_TOKEN"
        private const val OUTPUT_FORMAT_STANDARD = "audio-24khz-48kbitrate-mono-mp3"
        private const val OUTPUT_FORMAT_HIGH = "audio-24khz-96kbitrate-mono-mp3"
        private const val WORKER_CACHE_RATE_KEY = "worker"
        private const val WORKER_CACHE_PITCH_KEY = "worker"

        /**
         * Strictly builds Worker JSON payload containing ONLY { text, voice } — never rate/pitch/format.
         */
        fun buildStrictWorkerRequestBody(cleanText: String, voiceId: String): String {
            MdsVoiceGuard.assertMonolingualEdgeVoice(voiceId)
            return "{\"text\":${jsonQuote(cleanText.trim())},\"voice\":${jsonQuote(voiceId)}}"
        }

        private fun jsonQuote(raw: String): String {
            val sb = StringBuilder(raw.length + 2)
            sb.append('"')
            for (ch in raw) {
                when (ch) {
                    '"' -> sb.append("\\\"")
                    '\\' -> sb.append("\\\\")
                    '\b' -> sb.append("\\b")
                    '\u000C' -> sb.append("\\f")
                    '\n' -> sb.append("\\n")
                    '\r' -> sb.append("\\r")
                    '\t' -> sb.append("\\t")
                    else -> if (ch.code < 0x20) {
                        sb.append(String.format(Locale.US, "\\u%04x", ch.code))
                    } else {
                        sb.append(ch)
                    }
                }
            }
            sb.append('"')
            return sb.toString()
        }

        fun resolveWorkerTtsUrl(configuredUrl: String?): String {
            val migrated = MdsAudioSettingsRepository.migrateWorkerUrl(configuredUrl)
            return if (migrated.endsWith("/tts")) migrated else "${migrated.trimEnd('/')}/tts"
        }
    }

    private val networkGuard = EdgeNetworkFallbackGuard(context)
    private val inFlightRequests = ConcurrentHashMap<String, Deferred<EdgeSynthesisResult>>()

    private val okHttpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.SECONDS)
        .build()

    suspend fun synthesizeOrCache(
        voiceId: String,
        edgeTtsInputText: String,
        rate: String,
        pitch: String,
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean,
        workerEndpointUrl: String = DEFAULT_EDGE_TTS_WORKER_URL,
        highQualityForExport: Boolean = false
    ): EdgeSynthesisResult {
        MdsVoiceGuard.assertMonolingualEdgeVoice(voiceId)
        val cleanText = edgeTtsInputText.trim()
        if (cleanText.isEmpty()) {
            return EdgeSynthesisResult(null, EdgeAudioSource.SYSTEM_TTS_FALLBACK, "빈 텍스트")
        }

        // Speed is applied client-side via MediaPlayer playbackParams, so cache key is voice + cleanText
        diskCache.getCachedFile(voiceId, WORKER_CACHE_RATE_KEY, WORKER_CACHE_PITCH_KEY, cleanText)?.let { cached ->
            return EdgeSynthesisResult(cached, EdgeAudioSource.DISK_CACHE)
        }

        // Priority 2: Network & Offline Policy Guard
        when (networkGuard.evaluateNetworkPolicy(edgeTtsEnabled, wifiOnlyEdgeTts)) {
            EdgeNetworkDecision.BLOCK_USER_OFFLINE -> {
                return EdgeSynthesisResult(
                    mp3File = null,
                    source = EdgeAudioSource.SYSTEM_TTS_FALLBACK,
                    fallbackReason = "오프라인 TTS 모드 활성 (시스템 TTS 폴백)"
                )
            }
            EdgeNetworkDecision.BLOCK_NO_NETWORK -> {
                return EdgeSynthesisResult(
                    mp3File = null,
                    source = EdgeAudioSource.SYSTEM_TTS_FALLBACK,
                    fallbackReason = "네트워크 미연결 — 시스템 TTS 폴백"
                )
            }
            EdgeNetworkDecision.BLOCK_CELLULAR_ONLY_GUARD -> {
                return EdgeSynthesisResult(
                    mp3File = null,
                    source = EdgeAudioSource.SYSTEM_TTS_FALLBACK,
                    fallbackReason = "Wi-Fi 전용 가드 작동 — 시스템 TTS 폴백"
                )
            }
            EdgeNetworkDecision.ALLOW_EDGE -> Unit
        }

        // InFlightRequestDeduplicator
        val dedupKey = diskCache.computeCacheKey(voiceId, WORKER_CACHE_RATE_KEY, WORKER_CACHE_PITCH_KEY, cleanText)
        inFlightRequests[dedupKey]?.let { existing ->
            if (existing.isActive) return existing.await()
        }

        val resolvedUrl = resolveWorkerTtsUrl(workerEndpointUrl)

        return coroutineScope {
            val deferred = async(Dispatchers.IO) {
                executeWithRetry(
                    voiceId = voiceId,
                    text = cleanText,
                    rate = rate,
                    pitch = pitch,
                    workerTtsUrl = resolvedUrl,
                    outputFormat = if (highQualityForExport) OUTPUT_FORMAT_HIGH else OUTPUT_FORMAT_STANDARD
                )
            }
            inFlightRequests[dedupKey] = deferred
            try {
                deferred.await()
            } finally {
                inFlightRequests.remove(dedupKey, deferred)
            }
        }
    }

    private suspend fun executeWithRetry(
        voiceId: String,
        text: String,
        rate: String,
        pitch: String,
        workerTtsUrl: String,
        outputFormat: String
    ): EdgeSynthesisResult {
        var lastError = "Edge TTS 연결 시간 초과"
        repeat(2) { attempt ->
            try {
                val (bytes, source, workerErr) = withTimeout(REQUEST_TIMEOUT_MS) {
                    val workerOutcome = fetchViaCloudflareWorker(workerTtsUrl, voiceId, text)
                    if (workerOutcome.audioBytes != null && AudioBufferIntegrityGuard.isValidMp3Bytes(workerOutcome.audioBytes)) {
                        Triple(workerOutcome.audioBytes, EdgeAudioSource.WORKER_PROXY, null)
                    } else {
                        if (workerOutcome.errorDetail != null) {
                            Log.w(TAG, "Worker attempt ${attempt + 1} failed: ${workerOutcome.errorDetail}")
                        }
                        val wssBytes = fetchViaDirectWss(voiceId, text, rate, pitch, outputFormat)
                        Triple(wssBytes, EdgeAudioSource.DIRECT_WSS, workerOutcome.errorDetail)
                    }
                }

                if (bytes != null && AudioBufferIntegrityGuard.isValidMp3Bytes(bytes)) {
                    val saved = diskCache.put(voiceId, WORKER_CACHE_RATE_KEY, WORKER_CACHE_PITCH_KEY, text, bytes)
                    if (saved != null) {
                        return EdgeSynthesisResult(saved, source)
                    }
                } else {
                    diskCache.deleteEntry(voiceId, WORKER_CACHE_RATE_KEY, WORKER_CACHE_PITCH_KEY, text)
                    lastError = workerErr ?: "수신 오디오 무결성 검사 실패 (512B 미만 또는 MP3 프레임 오류)"
                    Log.e(TAG, "Audio integrity rejected on attempt ${attempt + 1}: $lastError (size=${bytes?.size ?: 0})")
                }
            } catch (_: TimeoutCancellationException) {
                lastError = "Edge TTS 6초 타임아웃 (시도 ${attempt + 1}/2)"
                Log.w(TAG, lastError)
            } catch (e: Exception) {
                lastError = e.localizedMessage ?: "Edge TTS 네트워크 오류"
                Log.w(TAG, "Edge TTS attempt ${attempt + 1} failed: $lastError")
            }
        }
        return EdgeSynthesisResult(
            mp3File = null,
            source = EdgeAudioSource.SYSTEM_TTS_FALLBACK,
            fallbackReason = "$lastError → 시스템 TTS 폴백"
        )
    }

    private fun fetchViaCloudflareWorker(
        ttsUrl: String,
        voiceId: String,
        cleanText: String
    ): WorkerFetchOutcome {
        val payload = buildStrictWorkerRequestBody(cleanText, voiceId)
        val body = payload.toRequestBody("application/json".toMediaType())
        val request = Request.Builder()
            .url(ttsUrl)
            .post(body)
            .cacheControl(CacheControl.Builder().noStore().build())
            .header("Cache-Control", "no-store")
            .header("Content-Type", "application/json")
            .build()

        return try {
            okHttpClient.newCall(request).execute().use { response ->
                val contentType = response.header("Content-Type").orEmpty().lowercase(Locale.US)
                val rawBytes = response.body?.bytes() ?: ByteArray(0)

                if (!response.isSuccessful) {
                    val errBody = rawBytes.decodeToString().take(300)
                    val msg = "Worker HTTP ${response.code} ($contentType): $errBody"
                    Log.e(TAG, msg)
                    return WorkerFetchOutcome(null, msg)
                }

                val isTextOrJsonError = contentType.contains("application/json") ||
                    contentType.startsWith("text/")
                if (isTextOrJsonError) {
                    val errBody = rawBytes.decodeToString().take(300)
                    val msg = "Worker 반환 오류 Content-Type=$contentType: $errBody"
                    Log.e(TAG, msg)
                    return WorkerFetchOutcome(null, msg)
                }

                if (!AudioBufferIntegrityGuard.isValidMp3Bytes(rawBytes)) {
                    val msg = "Worker MP3 무결성 실패 (bytes=${rawBytes.size}, contentType=$contentType)"
                    Log.e(TAG, msg)
                    return WorkerFetchOutcome(null, msg)
                }

                WorkerFetchOutcome(audioBytes = rawBytes, errorDetail = null)
            }
        } catch (e: Exception) {
            val msg = "Worker 네트워크 예외: ${e.localizedMessage ?: e.javaClass.simpleName}"
            Log.e(TAG, msg, e)
            WorkerFetchOutcome(null, msg)
        }
    }

    private suspend fun fetchViaDirectWss(
        voiceId: String,
        text: String,
        rate: String,
        pitch: String,
        outputFormat: String
    ): ByteArray? {
        val deferred = CompletableDeferred<ByteArray?>()
        val requestId = UUID.randomUUID().toString().replace("-", "")
        val audioBuffer = ByteArrayOutputStream()
        val ssml = EdgeTtsSsmlBuilder.build(voiceId, text, rate, pitch)
        val timestamp = formatRfc1123Timestamp()

        val wsRequest = Request.Builder()
            .url("$EDGE_WSS_URL&ConnectionId=$requestId")
            .header("Origin", "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold")
            .header("Pragma", "no-cache")
            .header("Cache-Control", "no-cache")
            .header(
                "User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
            )
            .build()

        val webSocket = okHttpClient.newWebSocket(wsRequest, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                val configMsg =
                    "X-Timestamp:$timestamp\r\n" +
                        "Content-Type:application/json; charset=utf-8\r\n" +
                        "Path:speech.config\r\n\r\n" +
                        "{\"context\":{\"synthesis\":{\"audio\":{\"metadataoptions\":{\"sentenceBoundaryEnabled\":\"false\",\"wordBoundaryEnabled\":\"false\"},\"outputFormat\":\"$outputFormat\"}}}}"
                ws.send(configMsg)

                val ssmlMsg =
                    "X-RequestId:$requestId\r\n" +
                        "Content-Type:application/ssml+xml\r\n" +
                        "X-Timestamp:$timestamp\r\n" +
                        "Path:ssml\r\n\r\n" +
                        ssml
                ws.send(ssmlMsg)
            }

            override fun onMessage(ws: WebSocket, textMsg: String) {
                if (textMsg.contains("Path:turn.end")) {
                    deferred.complete(audioBuffer.toByteArray())
                    ws.close(1000, "Done")
                }
            }

            override fun onMessage(ws: WebSocket, bytes: ByteString) {
                val raw = bytes.toByteArray()
                if (raw.size < 2) return
                val headerLen = ((raw[0].toInt() and 0xFF) shl 8) or (raw[1].toInt() and 0xFF)
                val audioStart = 2 + headerLen
                if (audioStart < raw.size) {
                    val headerText = String(raw, 2, headerLen.coerceAtMost(raw.size - 2), Charsets.UTF_8)
                    if (headerText.contains("Path:audio")) {
                        audioBuffer.write(raw, audioStart, raw.size - audioStart)
                    }
                }
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                if (!deferred.isCompleted) {
                    deferred.complete(null)
                }
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                if (!deferred.isCompleted) {
                    val result = audioBuffer.toByteArray()
                    deferred.complete(if (result.isNotEmpty()) result else null)
                }
            }
        })

        return try {
            deferred.await()
        } finally {
            webSocket.cancel()
        }
    }

    suspend fun pingWorker(workerUrl: String): WorkerPingResult = withContext(Dispatchers.IO) {
        val resolvedUrl = resolveWorkerTtsUrl(workerUrl)
        val start = System.currentTimeMillis()
        try {
            val payload = buildStrictWorkerRequestBody("OK", "en-US-AndrewNeural")
            val body = payload.toRequestBody("application/json".toMediaType())
            val req = Request.Builder()
                .url(resolvedUrl)
                .post(body)
                .cacheControl(CacheControl.Builder().noStore().build())
                .header("Cache-Control", "no-store")
                .header("Content-Type", "application/json")
                .build()
            okHttpClient.newCall(req).execute().use { resp ->
                val elapsed = System.currentTimeMillis() - start
                val contentType = resp.header("Content-Type").orEmpty()
                val rawBytes = resp.body?.bytes() ?: ByteArray(0)
                val validAudio = resp.isSuccessful && AudioBufferIntegrityGuard.isValidMp3Bytes(rawBytes)
                WorkerPingResult(
                    reachable = validAudio,
                    statusCode = resp.code,
                    latencyMs = elapsed,
                    message = if (validAudio) {
                        "Worker /tts 정상 (HTTP ${resp.code}, ${rawBytes.size}B MP3, ${elapsed}ms)"
                    } else {
                        "Worker 응답 이상 (HTTP ${resp.code}, $contentType, ${rawBytes.size}B)"
                    }
                )
            }
        } catch (e: Exception) {
            val elapsed = System.currentTimeMillis() - start
            WorkerPingResult(
                reachable = false,
                statusCode = -1,
                latencyMs = elapsed,
                message = "연결 실패: ${e.localizedMessage ?: "알 수 없는 오류"}"
            )
        }
    }

    private fun formatRfc1123Timestamp(): String {
        val sdf = SimpleDateFormat("EEE MMM dd yyyy HH:mm:ss 'GMT+0000 (Coordinated Universal Time)'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }
}
