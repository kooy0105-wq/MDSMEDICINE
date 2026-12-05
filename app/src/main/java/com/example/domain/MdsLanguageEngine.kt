package com.example.domain

/**
 * Unified 9-block router generating LanguageRenderPacket with strict
 * DisplayText vs. EdgeP2gText separation and monolingual Neural voice enforcement.
 */
object MdsLanguageEngine {

    fun buildPacket(
        blockId: String,
        rawText: String,
        ipaOverride: String? = null,
        genderOption: BlockGenderOption = BlockGenderOption.PRIMARY,
        userRateOffsetPercent: Int = 0,
        spbClassicShchEnabled: Boolean = false
    ): LanguageRenderPacket {
        val spec = MdsBlockRegistry.get(blockId)
        val voiceId = spec.resolveVoiceId(genderOption)
        MdsVoiceGuard.assertMonolingualEdgeVoice(voiceId)

        val rate = spec.formatProsodyRate(userRateOffsetPercent)
        val pitch = spec.formatProsodyPitch()

        return when (spec.blockId) {
            "B3" -> {
                val display = GoralskiToSlovakP2gEngine.polishToGoralskiDisplay(rawText)
                GoralskiToSlovakP2gEngine.assertNoSlovakDiacriticsInDisplay(display)
                val p2g = GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g(display)
                val ipa = ipaOverride?.takeIf { it.isNotBlank() }
                    ?: GoralskiToSlovakP2gEngine.generateApproximateIpa(display)
                LanguageRenderPacket(
                    blockId = "B3",
                    displayText = display,
                    ipaText = ipa,
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = p2g,
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = false
                )
            }

            "B4" -> {
                val display = rawText.trim()
                val p2g = StandardLanguageRules.toMoscowStandardEdgeTtsInput(display)
                val ipa = ipaOverride?.takeIf { it.isNotBlank() } ?: "[${spec.nativeSubtitle}]"
                LanguageRenderPacket(
                    blockId = "B4",
                    displayText = display,
                    ipaText = ipa,
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = p2g,
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = false
                )
            }

            "B5" -> {
                val display = SpbRussianP2gEngine.applySpbLexiconDisplay(rawText)
                val p2g = SpbRussianP2gEngine.toSpbEdgeTtsInput(
                    spbDisplayText = display,
                    classicLeningradShchEnabled = spbClassicShchEnabled
                )
                val ipa = ipaOverride?.takeIf { it.isNotBlank() }
                    ?: SpbRussianP2gEngine.generateApproximateIpa(display, spbClassicShchEnabled)
                LanguageRenderPacket(
                    blockId = "B5",
                    displayText = display,
                    ipaText = ipa,
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = p2g,
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = false
                )
            }

            "B6" -> {
                val refined = StandardLanguageRules.refineStandardGermanHochdeutsch(rawText)
                val ipa = ipaOverride?.takeIf { it.isNotBlank() } ?: "[${spec.nativeSubtitle}]"
                LanguageRenderPacket(
                    blockId = "B6",
                    displayText = refined,
                    ipaText = ipa,
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = refined,
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = false
                )
            }

            "B7" -> {
                val vocalized = StandardLanguageRules.reinforceArabicMsaTashkeel(rawText)
                val ipa = ipaOverride?.takeIf { it.isNotBlank() } ?: "/fusˤħaː MSA/"
                val ttsInput = StandardLanguageRules.toArabicEdgeTtsInput(vocalized)
                LanguageRenderPacket(
                    blockId = "B7",
                    displayText = vocalized,
                    ipaText = ipa,
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = ttsInput,
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = true
                )
            }

            "B8" -> {
                val usText = StandardLanguageRules.toUsEnglish(rawText)
                val ipa = ipaOverride?.takeIf { it.isNotBlank() }
                    ?: StandardLanguageRules.buildEnglishContrastIpa(usText, isUk = false)
                LanguageRenderPacket(
                    blockId = "B8",
                    displayText = usText,
                    ipaText = ipa,
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = usText,
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = false
                )
            }

            "B9" -> {
                val ukText = StandardLanguageRules.toUkEnglish(rawText)
                val ipa = ipaOverride?.takeIf { it.isNotBlank() }
                    ?: StandardLanguageRules.buildEnglishContrastIpa(ukText, isUk = true)
                LanguageRenderPacket(
                    blockId = "B9",
                    displayText = ukText,
                    ipaText = ipa,
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = ukText,
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = false
                )
            }

            else -> {
                LanguageRenderPacket(
                    blockId = spec.blockId,
                    displayText = rawText.trim(),
                    ipaText = ipaOverride?.takeIf { it.isNotBlank() } ?: "[${spec.nativeSubtitle}]",
                    edgeVoiceId = voiceId,
                    edgeTtsInputText = rawText.trim(),
                    prosodyRate = rate,
                    prosodyPitch = pitch,
                    isRtl = spec.isRtl
                )
            }
        }
    }

    /**
     * Converts a single tapped word/capsule in a given block to its proper Edge TTS input text.
     */
    fun buildSingleTokenTtsInput(
        blockId: String,
        displayToken: String,
        spbClassicShchEnabled: Boolean = false
    ): String {
        val cleaned = displayToken
            .replace(StandardLanguageRules.UNICODE_RLI, "")
            .replace(StandardLanguageRules.UNICODE_PDI, "")
            .trim()
        return when (blockId) {
            "B3" -> GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g(cleaned)
            "B4" -> StandardLanguageRules.toMoscowStandardEdgeTtsInput(cleaned)
            "B5" -> SpbRussianP2gEngine.toSpbEdgeTtsInput(cleaned, spbClassicShchEnabled)
            "B7" -> StandardLanguageRules.toArabicEdgeTtsInput(StandardLanguageRules.reinforceArabicMsaTashkeel(cleaned))
            else -> cleaned
        }
    }
}
