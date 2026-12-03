package com.example.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import com.example.domain.AuxiliaryEdgeVoices
import com.example.domain.LanguageRenderPacket
import com.example.domain.MdsBlockRegistry
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File
import java.util.Locale
import java.util.UUID

data class PlaybackStatus(
    val isPlaying: Boolean = false,
    val activeBlockId: String? = null,
    val activeLabel: String? = null,
    val lastSource: EdgeAudioSource? = null,
    val statusNotice: String? = null
)

/**
 * Global single-playback audio singleton (VoiceAudioSingletonV106 + KoZhEnEdgeTtsBridge).
 * Prevents overlapping voices via strict playback cancellation + mutex, plays Edge TTS 24kHz MP3
 * directly via MediaPlayer, and falls back seamlessly to Android System TextToSpeech.
 */
class VoiceAudioSingletonV106(
    context: Context,
    private val edgeClient: EdgeTtsClientManager
) {
    companion object {
        private const val TAG = "VoiceAudioSingleton"
    }

    private val appContext = context.applicationContext
    private val playbackMutex = Mutex()
    private var activeMediaPlayer: MediaPlayer? = null
    private var activeJob: Job? = null

    private var systemTts: TextToSpeech? = null
    @Volatile
    private var systemTtsReady = false
    private var pendingTtsDeferred: CompletableDeferred<Unit>? = null

    private val _status = MutableStateFlow(PlaybackStatus())
    val status: StateFlow<PlaybackStatus> = _status.asStateFlow()

    init {
        initSystemTts()
    }

    private fun initSystemTts() {
        try {
            systemTts = TextToSpeech(appContext) { initStatus ->
                systemTtsReady = initStatus == TextToSpeech.SUCCESS
                if (systemTtsReady) {
                    systemTts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                        override fun onStart(utteranceId: String?) = Unit
                        override fun onDone(utteranceId: String?) {
                            pendingTtsDeferred?.complete(Unit)
                        }

                        @Deprecated("Deprecated in Java")
                        override fun onError(utteranceId: String?) {
                            pendingTtsDeferred?.complete(Unit)
                        }

                        override fun onError(utteranceId: String?, errorCode: Int) {
                            pendingTtsDeferred?.complete(Unit)
                        }
                    })
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "System TTS init unavailable", e)
        }
    }

    fun stopImmediately() {
        activeJob?.cancel()
        activeJob = null
        releaseMediaPlayer()
        try {
            systemTts?.stop()
        } catch (_: Exception) {
        }
        pendingTtsDeferred?.complete(Unit)
        pendingTtsDeferred = null
        _status.value = _status.value.copy(
            isPlaying = false,
            activeBlockId = null,
            activeLabel = null
        )
    }

    suspend fun playPacket(
        packet: LanguageRenderPacket,
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean,
        workerEndpointUrl: String,
        labelOverride: String? = null
    ): EdgeSynthesisResult = playbackMutex.withLock {
        val spec = MdsBlockRegistry.get(packet.blockId)
        _status.value = PlaybackStatus(
            isPlaying = true,
            activeBlockId = packet.blockId,
            activeLabel = labelOverride ?: "${packet.blockId} ${spec.nameKo}"
        )

        val result = edgeClient.synthesizeOrCache(
            voiceId = packet.edgeVoiceId,
            edgeTtsInputText = packet.edgeTtsInputText,
            rate = packet.prosodyRate,
            pitch = packet.prosodyPitch,
            edgeTtsEnabled = edgeTtsEnabled,
            wifiOnlyEdgeTts = wifiOnlyEdgeTts,
            workerEndpointUrl = workerEndpointUrl
        )

        _status.value = _status.value.copy(
            lastSource = result.source,
            statusNotice = result.fallbackReason
        )

        if (result.mp3File != null) {
            playMp3FileSuspend(
                file = result.mp3File,
                playbackSpeed = parseProsodyRateToSpeed(packet.prosodyRate)
            )
        } else {
            // System TTS fallback ALWAYS reads natural displayText (never P2G edgeTtsInputText)
            speakWithSystemTtsSuspend(
                text = packet.displayText,
                localeTag = spec.systemTtsLocaleTag,
                speechRate = parseProsodyRateToSpeed(packet.prosodyRate)
            )
        }

        _status.value = _status.value.copy(
            isPlaying = false,
            activeBlockId = null,
            activeLabel = null
        )
        result
    }

    /**
     * KoZhEnEdgeTtsBridge: unified playback for Korean, Simplified Chinese, and English cards.
     */
    suspend fun playAuxiliaryLanguage(
        tagId: String,
        voiceId: String,
        localeTag: String,
        text: String,
        rate: String = "+0%",
        pitch: String = "+0%",
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean,
        workerEndpointUrl: String
    ): EdgeSynthesisResult = playbackMutex.withLock {
        _status.value = PlaybackStatus(
            isPlaying = true,
            activeBlockId = tagId,
            activeLabel = tagId
        )

        val result = edgeClient.synthesizeOrCache(
            voiceId = voiceId,
            edgeTtsInputText = text,
            rate = rate,
            pitch = pitch,
            edgeTtsEnabled = edgeTtsEnabled,
            wifiOnlyEdgeTts = wifiOnlyEdgeTts,
            workerEndpointUrl = workerEndpointUrl
        )

        _status.value = _status.value.copy(
            lastSource = result.source,
            statusNotice = result.fallbackReason
        )

        val speed = parseProsodyRateToSpeed(rate)
        if (result.mp3File != null) {
            playMp3FileSuspend(result.mp3File, playbackSpeed = speed)
        } else {
            speakWithSystemTtsSuspend(text = text, localeTag = localeTag, speechRate = speed)
        }

        _status.value = _status.value.copy(
            isPlaying = false,
            activeBlockId = null,
            activeLabel = null
        )
        result
    }

    suspend fun playKorean(
        text: String,
        useSecondaryVoice: Boolean,
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean,
        workerEndpointUrl: String
    ) = playAuxiliaryLanguage(
        tagId = "KO",
        voiceId = AuxiliaryEdgeVoices.korean(useSecondaryVoice),
        localeTag = "ko-KR",
        text = text,
        edgeTtsEnabled = edgeTtsEnabled,
        wifiOnlyEdgeTts = wifiOnlyEdgeTts,
        workerEndpointUrl = workerEndpointUrl
    )

    suspend fun playChinese(
        text: String,
        useSecondaryVoice: Boolean,
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean,
        workerEndpointUrl: String
    ) = playAuxiliaryLanguage(
        tagId = "ZH",
        voiceId = AuxiliaryEdgeVoices.chinese(useSecondaryVoice),
        localeTag = "zh-CN",
        text = text,
        edgeTtsEnabled = edgeTtsEnabled,
        wifiOnlyEdgeTts = wifiOnlyEdgeTts,
        workerEndpointUrl = workerEndpointUrl
    )

    suspend fun playSequence(
        packets: List<LanguageRenderPacket>,
        interBlockSilenceMs: Long,
        edgeTtsEnabled: Boolean,
        wifiOnlyEdgeTts: Boolean,
        workerEndpointUrl: String
    ) {
        for ((idx, packet) in packets.withIndex()) {
            playPacket(
                packet = packet,
                edgeTtsEnabled = edgeTtsEnabled,
                wifiOnlyEdgeTts = wifiOnlyEdgeTts,
                workerEndpointUrl = workerEndpointUrl
            )
            if (idx < packets.lastIndex) {
                delay(interBlockSilenceMs.coerceIn(200L, 3000L))
            }
        }
    }

    internal fun parseProsodyRateToSpeed(prosodyRate: String): Float {
        val percent = prosodyRate.trim().removeSuffix("%").toIntOrNull() ?: 0
        return (1.0f + percent / 100f).coerceIn(0.75f, 1.35f)
    }

    private suspend fun playMp3FileSuspend(
        file: File,
        playbackSpeed: Float = 1.0f
    ) = withContext(Dispatchers.Main) {
        releaseMediaPlayer()
        val done = CompletableDeferred<Unit>()
        try {
            val mp = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                setDataSource(file.absolutePath)
                setOnCompletionListener {
                    if (!done.isCompleted) done.complete(Unit)
                }
                setOnErrorListener { _, _, _ ->
                    if (!done.isCompleted) done.complete(Unit)
                    true
                }
                prepare()
                start()
                // Apply client-side playbackRate with pitch preserved (B5 +7% -> 1.07, B3 -3% -> 0.97, B7 -4% -> 0.96)
                val targetSpeed = playbackSpeed.coerceIn(0.75f, 1.35f)
                if (targetSpeed != 1.0f) {
                    try {
                        playbackParams = playbackParams
                            .setSpeed(targetSpeed)
                            .setPitch(1.0f)
                    } catch (e: Exception) {
                        Log.w(TAG, "Client-side playbackRate=$targetSpeed not supported on device", e)
                    }
                }
            }
            activeMediaPlayer = mp
            done.await()
        } catch (e: Exception) {
            Log.w(TAG, "MediaPlayer playback failed", e)
        } finally {
            releaseMediaPlayer()
        }
    }

    private suspend fun speakWithSystemTtsSuspend(
        text: String,
        localeTag: String,
        speechRate: Float = 1.0f
    ) {
        val tts = systemTts
        if (!systemTtsReady || tts == null || text.isBlank()) {
            delay(350L)
            return
        }
        val done = CompletableDeferred<Unit>()
        pendingTtsDeferred = done
        try {
            val locale = Locale.forLanguageTag(localeTag)
            val availability = tts.isLanguageAvailable(locale)
            if (availability >= TextToSpeech.LANG_AVAILABLE) {
                tts.language = locale
            } else {
                tts.language = Locale.US
            }
            tts.setSpeechRate(speechRate)
            val utteranceId = UUID.randomUUID().toString()
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
            done.await()
        } catch (e: Exception) {
            Log.w(TAG, "System TTS fallback error", e)
        } finally {
            pendingTtsDeferred = null
        }
    }

    private fun releaseMediaPlayer() {
        try {
            activeMediaPlayer?.let { mp ->
                if (mp.isPlaying) mp.stop()
                mp.release()
            }
        } catch (_: Exception) {
        }
        activeMediaPlayer = null
    }

    fun release() {
        stopImmediately()
        try {
            systemTts?.shutdown()
        } catch (_: Exception) {
        }
        systemTts = null
    }
}
