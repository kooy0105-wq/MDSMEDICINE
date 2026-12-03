package com.example.viewmodel

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.audio.EdgeCacheStats
import com.example.audio.EdgeTtsClientManager
import com.example.audio.EdgeTtsDiskCacheManager
import com.example.audio.LiveAudioRecorder
import com.example.audio.MasterExportFormat
import com.example.audio.MasterExportOutcome
import com.example.audio.MasterMp3Exporter
import com.example.audio.PlaybackStatus
import com.example.audio.VoiceAudioSingletonV106
import com.example.audio.WorkerPingResult
import com.example.data.AudioTranscriptionEntry
import com.example.data.AudioTranscriptionHistoryRepository
import com.example.data.FastParallelTranslatorV106
import com.example.data.FavoriteWordEntry
import com.example.data.FavoriteWordRepository
import com.example.data.JiryongBannerRepository
import com.example.data.MdsAudioSettings
import com.example.data.MdsAudioSettingsRepository
import com.example.data.ReviewHistoryEntry
import com.example.data.ReviewHistoryRepository
import com.example.domain.BlockFilterMode
import com.example.domain.BlockGenderOption
import com.example.domain.DialectCatchphraseEngine
import com.example.domain.GrammarTokenCapsule
import com.example.domain.GrammarViz9RowEnhancerV107
import com.example.domain.GrammarVizResult
import com.example.domain.LanguageRenderPacket
import com.example.domain.MdsBlockRegistry
import com.example.domain.MdsLanguageEngine
import com.example.domain.MultilingualSentenceBundle
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

enum class MdsAppTab(
    val routeId: String,
    val labelKo: String,
    val shortLabelKo: String,
    val activePastelHex: Long
) {
    LANGUAGE_ENGINE("language_engine", "언어·사투리 엔진", "엔진", 0xFFFFE4C4),
    LIVE_VOICE("live_voice", "실시간 음성", "음성", 0xFFC1F0F6),
    GRAMMAR_VIZ("grammar_viz", "문법 시각화", "문법", 0xFFF9D5E5),
    GRAMMAR_COMPARE("grammar_compare", "문법·대조", "대조", 0xFFD5E8D4),
    REVIEW_HISTORY("review_history", "복습 기록", "복습", 0xFFE3D5F9),
    EDGE_EXPORT("edge_export", "Edge·내보내기", "내보내기", 0xFFD6E6F2)
}

data class MdsUiState(
    val currentTab: MdsAppTab = MdsAppTab.LANGUAGE_ENGINE,
    val settings: MdsAudioSettings = MdsAudioSettings(),
    val inputText: String = DialectCatchphraseEngine.defaultBundle().sourceInput,
    val currentBundle: MultilingualSentenceBundle = DialectCatchphraseEngine.defaultBundle(),
    val packets: Map<String, LanguageRenderPacket> = emptyMap(),
    val filterMode: BlockFilterMode = BlockFilterMode.ALL,
    val showP2gDebugPreview: Boolean = true,
    val isTranslating: Boolean = false,
    val translationError: String? = null,
    val grammarViz: GrammarVizResult? = null,
    val highlightedConceptKey: String? = null,
    val playback: PlaybackStatus = PlaybackStatus(),
    val cachedBlockIds: Set<String> = emptySet(),
    val cacheStats: EdgeCacheStats = EdgeCacheStats(0, 0, 50L * 1024L * 1024L),
    // Live Voice tab
    val isRecordingVoice: Boolean = false,
    val isTranscribingAudio: Boolean = false,
    val liveMicLevel: Float = 0f,
    val liveTranscript: String = "",
    val liveCoachReply: String = "",
    val liveVoiceError: String? = null,
    val transcriptionHistory: List<AudioTranscriptionEntry> = emptyList(),
    // Review & Favorites
    val reviewHistory: List<ReviewHistoryEntry> = emptyList(),
    val favoriteWords: List<FavoriteWordEntry> = emptyList(),
    // Edge Export & Worker Diagnostics
    val workerPingResult: WorkerPingResult? = null,
    val isPingingWorker: Boolean = false,
    val selectedExportFormat: MasterExportFormat = MasterExportFormat.MP3,
    val isExportingMaster: Boolean = false,
    val lastExportOutcome: MasterExportOutcome? = null,
    // Hero WEBP Banner override (app-private persistent storage)
    val customBannerPath: String? = null,
    val bannerRevision: Long = 0L,
    // Global controls sheet & transient snackbar notice
    val showSpeedGapSheet: Boolean = false,
    val snackbarMessage: String? = null
)

class MdsLanguageViewModel(application: Application) : AndroidViewModel(application) {

    private val settingsRepo = MdsAudioSettingsRepository(application)
    private val reviewRepo = ReviewHistoryRepository(application)
    private val favoriteRepo = FavoriteWordRepository(application)
    private val transcriptionRepo = AudioTranscriptionHistoryRepository(application)
    private val bannerRepo = JiryongBannerRepository(application)

    private val diskCache = EdgeTtsDiskCacheManager(application)
    private val edgeClient = EdgeTtsClientManager(application, diskCache)
    private val audioSingleton = VoiceAudioSingletonV106(application, edgeClient)
    private val masterExporter = MasterMp3Exporter(application, edgeClient)
    private val translator = FastParallelTranslatorV106()
    private val liveRecorder = LiveAudioRecorder()

    private val _uiState = MutableStateFlow(MdsUiState())
    val uiState: StateFlow<MdsUiState> = _uiState.asStateFlow()

    private var playbackJob: Job? = null
    private var recordingJob: Job? = null
    private var catchphraseCursor = 0

    init {
        val loadedSettings = settingsRepo.load()
        val initialBundle = DialectCatchphraseEngine.defaultBundle()
        val initialPackets = buildAllPackets(initialBundle, loadedSettings)
        val initialViz = buildGrammarViz(loadedSettings.preferredBlockId, initialBundle, initialPackets)

        _uiState.value = MdsUiState(
            settings = loadedSettings,
            inputText = initialBundle.sourceInput,
            currentBundle = initialBundle,
            packets = initialPackets,
            grammarViz = initialViz,
            reviewHistory = reviewRepo.loadAll(),
            favoriteWords = favoriteRepo.loadAll(),
            transcriptionHistory = transcriptionRepo.loadAll(),
            cacheStats = diskCache.getStats(),
            cachedBlockIds = computeCachedBlocks(initialPackets),
            customBannerPath = bannerRepo.getSavedCustomBannerFile()?.absolutePath,
            bannerRevision = 1L
        )

        viewModelScope.launch {
            audioSingleton.status.collect { status ->
                _uiState.update { state ->
                    state.copy(
                        playback = status,
                        snackbarMessage = status.statusNotice ?: state.snackbarMessage
                    )
                }
            }
        }
    }

    fun selectTab(tab: MdsAppTab) {
        _uiState.update { it.copy(currentTab = tab) }
    }

    fun updateInputText(text: String) {
        _uiState.update { it.copy(inputText = text, translationError = null) }
    }

    fun setFilterMode(mode: BlockFilterMode) {
        _uiState.update { it.copy(filterMode = mode) }
    }

    fun toggleP2gDebugPreview() {
        _uiState.update { it.copy(showP2gDebugPreview = !it.showP2gDebugPreview) }
    }

    fun selectPreferredBlock(blockId: String) {
        updateSettings { it.copy(preferredBlockId = blockId) }
    }

    fun toggleBlockEnabledForExport(blockId: String) {
        updateSettings { s ->
            val next = s.enabledBlockIds.toMutableSet()
            if (blockId in next) {
                if (next.size > 1) next.remove(blockId)
            } else {
                next.add(blockId)
            }
            s.copy(enabledBlockIds = next)
        }
    }

    fun toggleBlockGender(blockId: String) {
        updateSettings { s ->
            val current = s.genderFor(blockId)
            val next = if (current == BlockGenderOption.PRIMARY) {
                BlockGenderOption.SECONDARY
            } else {
                BlockGenderOption.PRIMARY
            }
            val map = s.blockGenderMap.toMutableMap()
            map[blockId] = next
            s.copy(blockGenderMap = map)
        }
    }

    fun toggleGlobalBatchGender() {
        updateSettings { s ->
            val target = if (s.isBatchSecondaryGender()) {
                BlockGenderOption.PRIMARY
            } else {
                BlockGenderOption.SECONDARY
            }
            val map = MdsBlockRegistry.allBlocks.associate { it.blockId to target }
            s.copy(blockGenderMap = map)
        }
        val isSec = _uiState.value.settings.isBatchSecondaryGender()
        postNotice(if (isSec) "전체 9블록 2순위 반대 성별 화자 적용" else "전체 9블록 1순위 기본 화자 적용")
    }

    fun toggleEdgeTtsOnlineMode() {
        updateSettings { it.copy(edgeTtsEnabled = !it.edgeTtsEnabled) }
        val enabled = _uiState.value.settings.edgeTtsEnabled
        postNotice(if (enabled) "Edge TTS 온라인 합성 활성 (캐시 우선)" else "오프라인 절약 모드 (캐시 + 시스템 TTS)")
    }

    fun toggleWifiOnlyGuard() {
        updateSettings { it.copy(wifiOnlyEdgeTts = !it.wifiOnlyEdgeTts) }
    }

    fun toggleSpbClassicShch() {
        updateSettings { it.copy(spbClassicShchEnabled = !it.spbClassicShchEnabled) }
    }

    fun toggleDarkTheme() {
        updateSettings { it.copy(isDarkTheme = !it.isDarkTheme) }
    }

    fun setInterBlockSilenceMs(ms: Int) {
        updateSettings { it.copy(interBlockSilenceMs = ms.coerceIn(200, 3000)) }
    }

    fun setSpeechRateOffset(offset: Int) {
        updateSettings { it.copy(speechRateOffsetPercent = offset.coerceIn(-30, 30)) }
    }

    fun setWorkerEndpointUrl(url: String) {
        updateSettings { it.copy(edgeWorkerEndpointUrl = url) }
    }

    fun setShowSpeedGapSheet(show: Boolean) {
        _uiState.update { it.copy(showSpeedGapSheet = show) }
    }

    fun setExportFormat(format: MasterExportFormat) {
        _uiState.update { it.copy(selectedExportFormat = format) }
    }

    fun consumeSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    fun replaceHeroBannerFromUri(uri: Uri) {
        viewModelScope.launch {
            val result = bannerRepo.saveCustomBannerFromUri(uri)
            result.onSuccess { savedFile ->
                _uiState.update {
                    it.copy(
                        customBannerPath = savedFile.absolutePath,
                        bannerRevision = it.bannerRevision + 1L,
                        snackbarMessage = "쥐룡 WEBP 영구 저장 완료"
                    )
                }
            }.onFailure { err ->
                postNotice(err.localizedMessage ?: "이미지 저장에 실패했습니다.")
            }
        }
    }

    fun resetHeroBannerToDefault() {
        bannerRepo.clearCustomBanner()
        _uiState.update {
            it.copy(
                customBannerPath = null,
                bannerRevision = it.bannerRevision + 1L,
                snackbarMessage = "기본 쥐룡기어 아트워크로 복원됨"
            )
        }
    }

    fun loadNextCatchphrase() {
        val bank = DialectCatchphraseEngine.bank
        catchphraseCursor = (catchphraseCursor + 1) % bank.size
        applyBundle(bank[catchphraseCursor], recordInHistory = true)
    }

    fun applyCatchphraseById(id: String) {
        val found = DialectCatchphraseEngine.bank.firstOrNull { it.id == id } ?: return
        applyBundle(found, recordInHistory = true)
    }

    fun translateCurrentInput() {
        val query = _uiState.value.inputText.trim()
        if (query.isEmpty()) {
            postNotice("번역할 한국어 또는 영어 문장을 입력해 주세요.")
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isTranslating = true, translationError = null) }
            val result = translator.translateToNineBlocks(query)
            result.onSuccess { bundle ->
                applyBundle(bundle, recordInHistory = true)
                _uiState.update { it.copy(isTranslating = false) }
            }.onFailure { err ->
                val msg = err.localizedMessage ?: "번역에 실패했습니다."
                _uiState.update {
                    it.copy(
                        isTranslating = false,
                        translationError = msg,
                        snackbarMessage = msg
                    )
                }
            }
        }
    }

    fun playBlock(blockId: String) {
        val packet = _uiState.value.packets[blockId] ?: return
        selectPreferredBlock(blockId)
        startPlaybackJob {
            val s = _uiState.value.settings
            audioSingleton.playPacket(
                packet = packet,
                edgeTtsEnabled = s.edgeTtsEnabled,
                wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                workerEndpointUrl = s.edgeWorkerEndpointUrl
            )
            refreshCacheIndicators()
        }
    }

    fun playAllFilteredBlocks() {
        val s = _uiState.value.settings
        val visibleIds = MdsBlockRegistry.filtered(_uiState.value.filterMode).map { it.blockId }
        val packetsToPlay = visibleIds.mapNotNull { _uiState.value.packets[it] }
        if (packetsToPlay.isEmpty()) return

        startPlaybackJob {
            audioSingleton.playSequence(
                packets = packetsToPlay,
                interBlockSilenceMs = s.interBlockSilenceMs.toLong(),
                edgeTtsEnabled = s.edgeTtsEnabled,
                wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                workerEndpointUrl = s.edgeWorkerEndpointUrl
            )
            refreshCacheIndicators()
        }
    }

    fun playKoreanCard() {
        val text = _uiState.value.currentBundle.koreanText
        val s = _uiState.value.settings
        startPlaybackJob {
            audioSingleton.playKorean(
                text = text,
                useSecondaryVoice = s.isBatchSecondaryGender(),
                edgeTtsEnabled = s.edgeTtsEnabled,
                wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                workerEndpointUrl = s.edgeWorkerEndpointUrl
            )
            refreshCacheIndicators()
        }
    }

    fun playChineseTtsBar() {
        val text = _uiState.value.currentBundle.chineseSimplifiedText
        val s = _uiState.value.settings
        startPlaybackJob {
            audioSingleton.playChinese(
                text = text,
                useSecondaryVoice = s.isBatchSecondaryGender(),
                edgeTtsEnabled = s.edgeTtsEnabled,
                wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                workerEndpointUrl = s.edgeWorkerEndpointUrl
            )
            refreshCacheIndicators()
        }
    }

    fun playCustomExample(blockId: String, rawText: String) {
        val s = _uiState.value.settings
        val packet = MdsLanguageEngine.buildPacket(
            blockId = blockId,
            rawText = rawText,
            genderOption = s.genderFor(blockId),
            userRateOffsetPercent = s.speechRateOffsetPercent,
            spbClassicShchEnabled = s.spbClassicShchEnabled
        )
        startPlaybackJob {
            audioSingleton.playPacket(
                packet = packet,
                edgeTtsEnabled = s.edgeTtsEnabled,
                wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                workerEndpointUrl = s.edgeWorkerEndpointUrl
            )
            refreshCacheIndicators()
        }
    }

    fun onGrammarCapsuleTapped(capsule: GrammarTokenCapsule) {
        _uiState.update { state ->
            val nextKey = if (state.highlightedConceptKey == capsule.conceptKey) {
                capsule.conceptKey
            } else {
                capsule.conceptKey
            }
            state.copy(highlightedConceptKey = nextKey)
        }

        val s = _uiState.value.settings
        val cleanWord = capsule.row3Surface.trim()
        when (capsule.tierId) {
            "TOP_EN" -> {
                val enBlockId = if (s.preferredBlockId == "B8") "B9" else "B8"
                playCustomExample(enBlockId, cleanWord)
            }
            "MID_KO" -> {
                startPlaybackJob {
                    audioSingleton.playKorean(
                        text = cleanWord,
                        useSecondaryVoice = s.isBatchSecondaryGender(),
                        edgeTtsEnabled = s.edgeTtsEnabled,
                        wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                        workerEndpointUrl = s.edgeWorkerEndpointUrl
                    )
                }
            }
            else -> {
                val blockId = s.preferredBlockId
                val spec = MdsBlockRegistry.get(blockId)
                val ttsInput = MdsLanguageEngine.buildSingleTokenTtsInput(
                    blockId = blockId,
                    displayToken = cleanWord,
                    spbClassicShchEnabled = s.spbClassicShchEnabled
                )
                val packet = LanguageRenderPacket(
                    blockId = blockId,
                    displayText = cleanWord,
                    ipaText = "",
                    edgeVoiceId = spec.resolveVoiceId(s.genderFor(blockId)),
                    edgeTtsInputText = ttsInput,
                    prosodyRate = spec.formatProsodyRate(s.speechRateOffsetPercent),
                    prosodyPitch = spec.formatProsodyPitch(),
                    isRtl = spec.isRtl
                )
                startPlaybackJob {
                    audioSingleton.playPacket(
                        packet = packet,
                        edgeTtsEnabled = s.edgeTtsEnabled,
                        wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                        workerEndpointUrl = s.edgeWorkerEndpointUrl,
                        labelOverride = "$blockId 단어 발음"
                    )
                    refreshCacheIndicators()
                }
            }
        }
    }

    fun toggleFavoriteCapsule(capsule: GrammarTokenCapsule) {
        val s = _uiState.value.settings
        val blockId = when (capsule.tierId) {
            "TOP_EN" -> if (s.preferredBlockId == "B8") "B9" else "B8"
            "MID_KO" -> "KO"
            else -> s.preferredBlockId
        }
        val cleanWord = capsule.row3Surface.trim()
        val ttsInput = if (blockId == "KO") cleanWord else {
            MdsLanguageEngine.buildSingleTokenTtsInput(blockId, cleanWord, s.spbClassicShchEnabled)
        }
        val voiceId = if (blockId == "KO") "ko-KR-SunHiNeural" else {
            MdsBlockRegistry.get(blockId).resolveVoiceId(s.genderFor(blockId))
        }
        val entry = FavoriteWordEntry(
            id = "fav_${UUID.randomUUID().toString().take(8)}",
            blockId = blockId,
            surfaceWord = cleanWord,
            glossMeaning = capsule.row2Gloss,
            posLabel = capsule.row1Label,
            ttsInputText = ttsInput,
            voiceId = voiceId,
            createdAtMs = System.currentTimeMillis()
        )
        val (updated, added) = favoriteRepo.toggle(entry)
        _uiState.update {
            it.copy(
                favoriteWords = updated,
                snackbarMessage = if (added) "단어장에 저장됨: $cleanWord" else "단어장에서 제거됨: $cleanWord"
            )
        }
    }

    fun playFavoriteEntry(entry: FavoriteWordEntry) {
        val s = _uiState.value.settings
        if (entry.blockId == "KO") {
            startPlaybackJob {
                audioSingleton.playKorean(
                    text = entry.ttsInputText,
                    useSecondaryVoice = s.isBatchSecondaryGender(),
                    edgeTtsEnabled = s.edgeTtsEnabled,
                    wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                    workerEndpointUrl = s.edgeWorkerEndpointUrl
                )
            }
        } else {
            val spec = MdsBlockRegistry.get(entry.blockId)
            val packet = LanguageRenderPacket(
                blockId = entry.blockId,
                displayText = entry.surfaceWord,
                ipaText = "",
                edgeVoiceId = entry.voiceId,
                edgeTtsInputText = entry.ttsInputText,
                prosodyRate = spec.formatProsodyRate(s.speechRateOffsetPercent),
                prosodyPitch = spec.formatProsodyPitch(),
                isRtl = spec.isRtl
            )
            startPlaybackJob {
                audioSingleton.playPacket(
                    packet = packet,
                    edgeTtsEnabled = s.edgeTtsEnabled,
                    wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                    workerEndpointUrl = s.edgeWorkerEndpointUrl
                )
            }
        }
    }

    fun deleteFavorite(id: String) {
        val updated = favoriteRepo.delete(id)
        _uiState.update { it.copy(favoriteWords = updated) }
    }

    fun deleteReviewHistory(id: String) {
        val updated = reviewRepo.delete(id)
        _uiState.update { it.copy(reviewHistory = updated) }
    }

    fun restoreFromHistory(entry: ReviewHistoryEntry) {
        _uiState.update {
            it.copy(
                inputText = entry.sourceInput,
                currentTab = MdsAppTab.LANGUAGE_ENGINE
            )
        }
        selectPreferredBlock(entry.selectedBlockId)
        translateCurrentInput()
    }

    fun replayHistoryEntry(entry: ReviewHistoryEntry) {
        val s = _uiState.value.settings
        val spec = MdsBlockRegistry.get(entry.selectedBlockId)
        val packet = LanguageRenderPacket(
            blockId = entry.selectedBlockId,
            displayText = entry.blockDisplayText,
            ipaText = "",
            edgeVoiceId = entry.edgeVoiceId,
            edgeTtsInputText = entry.edgeTtsInputText,
            prosodyRate = spec.formatProsodyRate(s.speechRateOffsetPercent),
            prosodyPitch = spec.formatProsodyPitch(),
            isRtl = spec.isRtl
        )
        startPlaybackJob {
            audioSingleton.playPacket(
                packet = packet,
                edgeTtsEnabled = s.edgeTtsEnabled,
                wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                workerEndpointUrl = s.edgeWorkerEndpointUrl
            )
        }
    }

    // --- Live Voice Tab (Real Microphone AudioRecord + Gemini Multimodal Transcription + SpeechRecognizer) ---

    fun startMicrophoneCapture() {
        if (_uiState.value.isRecordingVoice) return
        stopPlayback()
        _uiState.update {
            it.copy(
                isRecordingVoice = true,
                liveVoiceError = null,
                liveCoachReply = ""
            )
        }
        recordingJob = viewModelScope.launch {
            val wavBytes = liveRecorder.recordUntilStopped { level ->
                _uiState.update { it.copy(liveMicLevel = level) }
            }
            _uiState.update { it.copy(isRecordingVoice = false, liveMicLevel = 0f) }
            if (wavBytes.size > 1000) {
                transcribeCapturedWav(wavBytes)
            } else {
                _uiState.update { it.copy(liveVoiceError = "녹음 시간이 너무 짧습니다. 버튼을 누른 뒤 말씀해 주세요.") }
            }
        }
    }

    fun stopMicrophoneCapture() {
        liveRecorder.stop()
    }

    fun onLiveSpeechRecognized(transcript: String, modeLabel: String = "Android STT") {
        val clean = transcript.trim()
        if (clean.isEmpty()) return
        _uiState.update {
            it.copy(
                liveTranscript = clean,
                inputText = clean,
                liveVoiceError = null
            )
        }
        processLiveTranscriptAndSpeak(clean, modeLabel)
    }

    private fun transcribeCapturedWav(wavBytes: ByteArray) {
        viewModelScope.launch {
            _uiState.update { it.copy(isTranscribingAudio = true, liveVoiceError = null) }
            val result = translator.transcribeWavAudio(wavBytes)
            result.onSuccess { text ->
                _uiState.update {
                    it.copy(
                        isTranscribingAudio = false,
                        liveTranscript = text,
                        inputText = text
                    )
                }
                processLiveTranscriptAndSpeak(text, "Gemini Audio STT")
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        isTranscribingAudio = false,
                        liveVoiceError = err.localizedMessage ?: "음성 전사에 실패했습니다."
                    )
                }
            }
        }
    }

    private fun processLiveTranscriptAndSpeak(transcript: String, modeLabel: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isTranslating = true) }
            val blockId = _uiState.value.settings.preferredBlockId
            val translated = translator.translateToNineBlocks(transcript)
            translated.onSuccess { bundle ->
                applyBundle(bundle, recordInHistory = true)
                _uiState.update { it.copy(isTranslating = false) }
                val targetPacket = _uiState.value.packets[blockId]
                if (targetPacket != null) {
                    playBlock(blockId)
                    val coachResult = translator.generateVoiceCoachReply(
                        userTranscript = transcript,
                        selectedBlockId = blockId,
                        translatedTarget = targetPacket.displayText
                    )
                    val coachText = coachResult.getOrNull()
                    if (!coachText.isNullOrBlank()) {
                        _uiState.update { it.copy(liveCoachReply = coachText) }
                    }
                    val updatedLog = transcriptionRepo.add(
                        AudioTranscriptionEntry(
                            id = "tr_${UUID.randomUUID().toString().take(8)}",
                            timestampMs = System.currentTimeMillis(),
                            transcriptText = transcript,
                            detectedMode = modeLabel,
                            targetBlockId = blockId,
                            translatedDisplayText = targetPacket.displayText,
                            aiReplyText = coachText
                        )
                    )
                    _uiState.update { it.copy(transcriptionHistory = updatedLog) }
                }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        isTranslating = false,
                        liveVoiceError = err.localizedMessage ?: "실시간 번역 실패"
                    )
                }
            }
        }
    }

    // --- Edge Diagnostics, Cache Management & Master SAF Export ---

    fun pingWorkerEndpoint() {
        val url = _uiState.value.settings.edgeWorkerEndpointUrl
        viewModelScope.launch {
            _uiState.update { it.copy(isPingingWorker = true) }
            val res = edgeClient.pingWorker(url)
            _uiState.update {
                it.copy(
                    isPingingWorker = false,
                    workerPingResult = res,
                    snackbarMessage = res.message
                )
            }
        }
    }

    fun clearAllEdgeCache() {
        val count = diskCache.clearAll()
        refreshCacheIndicators()
        postNotice("로컬 MP3 캐시 ${count}개 정리 완료")
    }

    fun trimOldestEdgeCache() {
        val count = diskCache.trimOldestHalf()
        refreshCacheIndicators()
        postNotice("오래된 MP3 캐시 ${count}개 선택 정리 완료")
    }

    fun exportMasterAudio(uri: Uri) {
        val state = _uiState.value
        val s = state.settings
        val selectedPackets = MdsBlockRegistry.allBlocks
            .filter { it.blockId in s.enabledBlockIds }
            .mapNotNull { state.packets[it.blockId] }

        viewModelScope.launch {
            _uiState.update { it.copy(isExportingMaster = true, lastExportOutcome = null) }
            val outcome = masterExporter.exportToUri(
                uri = uri,
                packets = selectedPackets,
                interBlockSilenceMs = s.interBlockSilenceMs,
                format = state.selectedExportFormat,
                edgeTtsEnabled = s.edgeTtsEnabled,
                wifiOnlyEdgeTts = s.wifiOnlyEdgeTts,
                workerEndpointUrl = s.edgeWorkerEndpointUrl
            )
            refreshCacheIndicators()
            _uiState.update {
                it.copy(
                    isExportingMaster = false,
                    lastExportOutcome = outcome,
                    snackbarMessage = outcome.message
                )
            }
        }
    }

    fun stopPlayback() {
        playbackJob?.cancel()
        playbackJob = null
        audioSingleton.stopImmediately()
    }

    private fun startPlaybackJob(block: suspend () -> Unit) {
        stopPlayback()
        playbackJob = viewModelScope.launch {
            block()
        }
    }

    private fun applyBundle(bundle: MultilingualSentenceBundle, recordInHistory: Boolean) {
        val s = _uiState.value.settings
        val packets = buildAllPackets(bundle, s)
        val viz = buildGrammarViz(s.preferredBlockId, bundle, packets)

        val updatedHistory = if (recordInHistory) {
            val pkt = packets[s.preferredBlockId] ?: packets.values.first()
            reviewRepo.add(
                ReviewHistoryEntry(
                    id = "rev_${UUID.randomUUID().toString().take(8)}",
                    timestampMs = System.currentTimeMillis(),
                    sourceInput = bundle.sourceInput,
                    koreanText = bundle.koreanText,
                    englishUsText = bundle.englishUsText,
                    selectedBlockId = pkt.blockId,
                    blockDisplayText = pkt.displayText,
                    edgeTtsInputText = pkt.edgeTtsInputText,
                    edgeVoiceId = pkt.edgeVoiceId
                )
            )
        } else {
            _uiState.value.reviewHistory
        }

        _uiState.update {
            it.copy(
                inputText = bundle.sourceInput,
                currentBundle = bundle,
                packets = packets,
                grammarViz = viz,
                highlightedConceptKey = null,
                reviewHistory = updatedHistory,
                cachedBlockIds = computeCachedBlocks(packets),
                cacheStats = diskCache.getStats()
            )
        }
    }

    private fun updateSettings(transform: (MdsAudioSettings) -> MdsAudioSettings) {
        val next = transform(_uiState.value.settings)
        settingsRepo.save(next)
        val bundle = _uiState.value.currentBundle
        val packets = buildAllPackets(bundle, next)
        val viz = buildGrammarViz(next.preferredBlockId, bundle, packets)
        _uiState.update {
            it.copy(
                settings = next,
                packets = packets,
                grammarViz = viz,
                cachedBlockIds = computeCachedBlocks(packets)
            )
        }
    }

    private fun buildAllPackets(
        bundle: MultilingualSentenceBundle,
        settings: MdsAudioSettings
    ): Map<String, LanguageRenderPacket> {
        return MdsBlockRegistry.allBlocks.associate { spec ->
            val raw = bundle.rawBlockTexts[spec.blockId] ?: bundle.englishUsText
            val packet = MdsLanguageEngine.buildPacket(
                blockId = spec.blockId,
                rawText = raw,
                ipaOverride = bundle.ipaOverrides[spec.blockId],
                genderOption = settings.genderFor(spec.blockId),
                userRateOffsetPercent = settings.speechRateOffsetPercent,
                spbClassicShchEnabled = settings.spbClassicShchEnabled
            )
            spec.blockId to packet
        }
    }

    private fun buildGrammarViz(
        selectedBlockId: String,
        bundle: MultilingualSentenceBundle,
        packets: Map<String, LanguageRenderPacket>
    ): GrammarVizResult {
        val targetPacket = packets[selectedBlockId] ?: packets.values.first()
        return GrammarViz9RowEnhancerV107.buildThreeTierViz(
            selectedBlockId = selectedBlockId,
            bundle = bundle,
            targetPacket = targetPacket
        )
    }

    private fun refreshCacheIndicators() {
        val packets = _uiState.value.packets
        _uiState.update {
            it.copy(
                cacheStats = diskCache.getStats(),
                cachedBlockIds = computeCachedBlocks(packets)
            )
        }
    }

    private fun computeCachedBlocks(packets: Map<String, LanguageRenderPacket>): Set<String> {
        return packets.values.filter { p ->
            diskCache.isCached(p.edgeVoiceId, "worker", "worker", p.edgeTtsInputText)
        }.map { it.blockId }.toSet()
    }

    private fun postNotice(msg: String) {
        _uiState.update { it.copy(snackbarMessage = msg) }
    }

    override fun onCleared() {
        super.onCleared()
        liveRecorder.stop()
        audioSingleton.release()
    }
}
