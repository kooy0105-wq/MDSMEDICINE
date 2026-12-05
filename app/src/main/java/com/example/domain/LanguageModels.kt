package com.example.domain

enum class BlockGenderOption {
    PRIMARY,
    SECONDARY
}

enum class BlockFilterMode(val labelKo: String) {
    ALL("전체 9블록"),
    STANDARD_7("표준 7종"),
    DIALECT_2("사투리 2종")
}

data class LanguageBlockSpec(
    val blockId: String,
    val nameKo: String,
    val nativeSubtitle: String,
    val scriptLabel: String,
    val primaryVoiceId: String,
    val primaryGenderSymbol: String,
    val secondaryVoiceId: String,
    val secondaryGenderSymbol: String,
    val defaultRatePercent: Int,
    val defaultPitchPercent: Int,
    val pastelHex: Long,
    val isDialect: Boolean = false,
    val isRtl: Boolean = false,
    val systemTtsLocaleTag: String
) {
    fun resolveVoiceId(gender: BlockGenderOption): String {
        val selected = if (gender == BlockGenderOption.PRIMARY) primaryVoiceId else secondaryVoiceId
        MdsVoiceGuard.assertMonolingualEdgeVoice(selected)
        return selected
    }

    fun formatProsodyRate(userRateOffsetPercent: Int = 0): String {
        val total = (defaultRatePercent + userRateOffsetPercent).coerceIn(-50, 50)
        return if (total >= 0) "+$total%" else "$total%"
    }

    fun formatProsodyPitch(): String {
        return if (defaultPitchPercent >= 0) "+${defaultPitchPercent}%" else "${defaultPitchPercent}%"
    }
}

/**
 * Core Architectural Principle: Strict separation of UI DisplayText and Edge TTS P2G InputText.
 */
data class LanguageRenderPacket(
    val blockId: String,
    val displayText: String,
    val ipaText: String,
    val edgeVoiceId: String,
    val edgeTtsInputText: String,
    val prosodyRate: String,
    val prosodyPitch: String,
    val isRtl: Boolean = false
)

object MdsVoiceGuard {
    /**
     * Runtime architectural guard: forbids MultilingualNeural voices which collapse dialect/P2G prosody.
     */
    fun assertMonolingualEdgeVoice(voiceId: String) {
        require(voiceId.isNotBlank()) { "Edge TTS voiceId must not be blank." }
        require(!voiceId.contains("Multilingual", ignoreCase = true)) {
            "Forbidden Multilingual Edge TTS voice rejected by MDSMEDICINE guard: $voiceId"
        }
    }
}

object AuxiliaryEdgeVoices {
    const val KO_PRIMARY = "ko-KR-SunHiNeural"
    const val KO_SECONDARY = "ko-KR-InJoonNeural"
    const val ZH_PRIMARY = "zh-CN-XiaoxiaoNeural"
    const val ZH_SECONDARY = "zh-CN-YunxiNeural"
    const val EN_US_PRIMARY = "en-US-AndrewNeural"
    const val EN_GB_PRIMARY = "en-GB-RyanNeural"

    fun korean(secondary: Boolean): String = (if (secondary) KO_SECONDARY else KO_PRIMARY).also {
        MdsVoiceGuard.assertMonolingualEdgeVoice(it)
    }

    fun chinese(secondary: Boolean): String = (if (secondary) ZH_SECONDARY else ZH_PRIMARY).also {
        MdsVoiceGuard.assertMonolingualEdgeVoice(it)
    }
}

object MdsBlockRegistry {
    val allBlocks: List<LanguageBlockSpec> = listOf(
        LanguageBlockSpec(
            blockId = "B1",
            nameKo = "표준 핀란드어",
            nativeSubtitle = "Yleiskieli",
            scriptLabel = "핀란드어 라틴",
            primaryVoiceId = "fi-FI-HarriNeural",
            primaryGenderSymbol = "♂",
            secondaryVoiceId = "fi-FI-NooraNeural",
            secondaryGenderSymbol = "♀",
            defaultRatePercent = 0,
            defaultPitchPercent = 0,
            pastelHex = 0xFFA8E6CF,
            isDialect = false,
            isRtl = false,
            systemTtsLocaleTag = "fi-FI"
        ),
        LanguageBlockSpec(
            blockId = "B2",
            nameKo = "표준 폴란드어",
            nativeSubtitle = "Polszczyzna",
            scriptLabel = "폴란드어 라틴",
            primaryVoiceId = "pl-PL-ZofiaNeural",
            primaryGenderSymbol = "♀",
            secondaryVoiceId = "pl-PL-MarekNeural",
            secondaryGenderSymbol = "♂",
            defaultRatePercent = 0,
            defaultPitchPercent = 0,
            pastelHex = 0xFFFFD1DC,
            isDialect = false,
            isRtl = false,
            systemTtsLocaleTag = "pl-PL"
        ),
        LanguageBlockSpec(
            blockId = "B3",
            nameKo = "구랄 사투리 ★",
            nativeSubtitle = "Góralska",
            scriptLabel = "폴란드 문자 유지 / sk-SK P2G",
            primaryVoiceId = "sk-SK-LukasNeural",
            primaryGenderSymbol = "♂",
            secondaryVoiceId = "sk-SK-ViktoriaNeural",
            secondaryGenderSymbol = "♀",
            defaultRatePercent = -3,
            defaultPitchPercent = -2,
            pastelHex = 0xFFFFC3A0,
            isDialect = true,
            isRtl = false,
            systemTtsLocaleTag = "pl-PL"
        ),
        LanguageBlockSpec(
            blockId = "B4",
            nameKo = "표준 러시아어",
            nativeSubtitle = "Московская",
            scriptLabel = "러시아어 키릴",
            primaryVoiceId = "ru-RU-SvetlanaNeural",
            primaryGenderSymbol = "♀",
            secondaryVoiceId = "ru-RU-DmitryNeural",
            secondaryGenderSymbol = "♂",
            defaultRatePercent = 0,
            defaultPitchPercent = 0,
            pastelHex = 0xFFD0C4FF,
            isDialect = false,
            isRtl = false,
            systemTtsLocaleTag = "ru-RU"
        ),
        LanguageBlockSpec(
            blockId = "B5",
            nameKo = "상트페테르부르크 (1920 고전)",
            nativeSubtitle = "Старопетербургская · 1920-е",
            scriptLabel = "러시아어 키릴 (1920 SPb 사투리)",
            primaryVoiceId = "ru-RU-SvetlanaNeural",
            primaryGenderSymbol = "♀",
            secondaryVoiceId = "ru-RU-DmitryNeural",
            secondaryGenderSymbol = "♂",
            defaultRatePercent = -2,
            defaultPitchPercent = 0,
            pastelHex = 0xFFA2D2FF,
            isDialect = true,
            isRtl = false,
            systemTtsLocaleTag = "ru-RU"
        ),
        LanguageBlockSpec(
            blockId = "B6",
            nameKo = "표준 독일어",
            nativeSubtitle = "Hochdeutsch",
            scriptLabel = "독일어 라틴",
            primaryVoiceId = "de-DE-ConradNeural",
            primaryGenderSymbol = "♂",
            secondaryVoiceId = "de-DE-KatjaNeural",
            secondaryGenderSymbol = "♀",
            defaultRatePercent = 0,
            defaultPitchPercent = 0,
            pastelHex = 0xFFD4F0C7,
            isDialect = false,
            isRtl = false,
            systemTtsLocaleTag = "de-DE"
        ),
        LanguageBlockSpec(
            blockId = "B7",
            nameKo = "표준 아랍어",
            nativeSubtitle = "MSA · فصحى",
            scriptLabel = "아랍 문자 + 모음부호(Tashkeel)",
            primaryVoiceId = "ar-SA-HamedNeural",
            primaryGenderSymbol = "♂",
            secondaryVoiceId = "ar-SA-ZariyahNeural",
            secondaryGenderSymbol = "♀",
            defaultRatePercent = -4,
            defaultPitchPercent = 0,
            pastelHex = 0xFFFFE5B4,
            isDialect = false,
            isRtl = true,
            systemTtsLocaleTag = "ar-SA"
        ),
        LanguageBlockSpec(
            blockId = "B8",
            nameKo = "미국식 영어",
            nativeSubtitle = "US (GA)",
            scriptLabel = "영어 라틴 (US)",
            primaryVoiceId = "en-US-AndrewNeural",
            primaryGenderSymbol = "♂",
            secondaryVoiceId = "en-US-AvaNeural",
            secondaryGenderSymbol = "♀",
            defaultRatePercent = 0,
            defaultPitchPercent = 0,
            pastelHex = 0xFFB8E0F6,
            isDialect = false,
            isRtl = false,
            systemTtsLocaleTag = "en-US"
        ),
        LanguageBlockSpec(
            blockId = "B9",
            nameKo = "영국식 영어",
            nativeSubtitle = "UK (RP)",
            scriptLabel = "영어 라틴 (UK)",
            primaryVoiceId = "en-GB-RyanNeural",
            primaryGenderSymbol = "♂",
            secondaryVoiceId = "en-GB-SoniaNeural",
            secondaryGenderSymbol = "♀",
            defaultRatePercent = -2,
            defaultPitchPercent = 0,
            pastelHex = 0xFFE0BBE4,
            isDialect = false,
            isRtl = false,
            systemTtsLocaleTag = "en-GB"
        )
    )

    private val byId: Map<String, LanguageBlockSpec> = allBlocks.associateBy { it.blockId }

    fun get(blockId: String): LanguageBlockSpec = byId[blockId] ?: allBlocks.first()

    fun filtered(mode: BlockFilterMode): List<LanguageBlockSpec> = when (mode) {
        BlockFilterMode.ALL -> allBlocks
        BlockFilterMode.STANDARD_7 -> allBlocks.filter { !it.isDialect }
        BlockFilterMode.DIALECT_2 -> allBlocks.filter { it.isDialect }
    }
}
