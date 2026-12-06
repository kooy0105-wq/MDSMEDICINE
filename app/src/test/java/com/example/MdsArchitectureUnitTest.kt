package com.example

import com.example.audio.AudioBufferIntegrityGuard
import com.example.audio.EdgeTtsClientManager
import com.example.audio.EdgeTtsSsmlBuilder
import com.example.data.DEFAULT_EDGE_TTS_WORKER_URL
import com.example.data.MdsAudioSettingsRepository
import com.example.domain.AuxiliaryEdgeVoices
import com.example.domain.BlockGenderOption
import com.example.domain.DialectCatchphraseEngine
import com.example.domain.GoralskiToSlovakP2gEngine
import com.example.domain.GrammarTokenCapsule
import com.example.domain.GrammarViz9RowEnhancerV107
import com.example.domain.GrammarVizZeroLeakGuardV108
import com.example.domain.MdsBlockRegistry
import com.example.domain.MdsLanguageEngine
import com.example.domain.MdsVoiceGuard
import com.example.domain.PosCategory
import com.example.domain.SpbRussianP2gEngine
import com.example.domain.StandardLanguageRules
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MdsArchitectureUnitTest {

    @Test
    fun b3Goralski_exactBakeryTestCase_fixesSvjezeAndSeparatesDisplayFromP2g() {
        val input = "Teraz w tej piekarni wszystko jest bardzo smaczne, ciepły chleb i świeże pączki."
        val packet = MdsLanguageEngine.buildPacket("B3", input)

        // 1. UI displayText MUST NEVER contain Slovak diacritics (ľ, ô, ä, ŕ, ť, ď, ž, š, ň)
        GoralskiToSlovakP2gEngine.assertNoSlovakDiacriticsInDisplay(packet.displayText)
        assertFalse(GoralskiToSlovakP2gEngine.containsForbiddenSlovakDiacritics(packet.displayText))

        // 2. Exact V1.00 B3 displayText & edgeTtsInputText verification
        assertEquals(
            "Teroz w tej piekarni syćko jest barz smacne, ciepły chlyb i świeze poncki.",
            packet.displayText
        )
        assertEquals(
            "Teroz v tej pjekarni syťko jest barz smacne, ťeply chlyb i svjeze poncki.",
            packet.edgeTtsInputText
        )
        val masterB3 = MdsLanguageEngine.buildPacket(
            "B3",
            "Ciepły chleb i świeże pączki w tej piekarni są bardzo pyszne."
        )
        assertEquals(
            "Ciepły chlyb i świeze poncki w tej piekarni som barz pysne.",
            masterB3.displayText
        )
        assertEquals(
            "Ťeply chlyb i svjeze poncki v tej pjekarni som barz pysne.",
            masterB3.edgeTtsInputText
        )
        assertFalse("Must never emit broken sjvjeze cluster", packet.edgeTtsInputText.contains("sjvjeze"))
        assertFalse("Standalone w must never become f", packet.edgeTtsInputText.contains(" f "))

        // 3. Monolingual Slovak voice + prosody + Polish System TTS fallback locale
        assertEquals("sk-SK-LukasNeural", packet.edgeVoiceId)
        assertEquals("-3%", packet.prosodyRate)
        assertEquals("-2%", packet.prosodyPitch)
        assertEquals("pl-PL", MdsBlockRegistry.allBlocks.first { it.blockId == "B3" }.systemTtsLocaleTag)
    }

    @Test
    fun goralskiP2g_handlesStandaloneW_palatalsPreConsonantSAndLy() {
        assertEquals("v", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("w"))
        assertEquals("V", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("W"))
        assertEquals("syťko", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("syćko"))
        assertEquals("ťeply", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("ciepły"))
        assertEquals("svjeze", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("świeze"))
        assertEquals("spi", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("śpi"))
        assertEquals("koň", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("koń"))
        assertEquals("ďeň", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("dzień"))
        assertEquals("ď", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("dź"))
        assertEquals("gura", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("góra"))
        assertEquals("uoko", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("łoko"))
        assertEquals("vejsťem", GoralskiToSlovakP2gEngine.goralskiDisplayToSlovakP2g("wejściem"))
        assertEquals("vejsťem", GoralskiToSlovakP2gEngine.patchGoralskiResidualSibilant("vejśťem"))
    }

    @Test
    fun b5SpbRussian_exactBakeryTestCase_fixesGenderAgreementAndSafeHyphenChn() {
        val moscowBakery = "Сейчас в этой булочной тёплый батон и свежие пончики очень вкусные."
        val b4Packet = MdsLanguageEngine.buildPacket("B4", moscowBakery)
        assertEquals(moscowBakery, b4Packet.displayText)
        assertEquals(
            "Сейчас в этой булошной тёплый батон и свежие пончики очень вкусные.",
            b4Packet.edgeTtsInputText
        )

        val packet = MdsLanguageEngine.buildPacket("B5", moscowBakery, spbClassicShchEnabled = true)

        // Exact 1920 SPb B5 displayText (тёплый батон -> тёплая булка, сейчас -> нынче, очень -> весьма)
        assertEquals(
            "Нынче в этой булочной тёплая булка и свежие пышки весьма вкусные.",
            packet.displayText
        )
        assertFalse("Must never produce ungrammatical тёплый булка", packet.displayText.contains("тёплый булка"))
        assertFalse("Safe hyphen P2G must not leak into UI", packet.displayText.contains("булоч-ной"))

        // Exact B5 Authentic Ekan'ye edgeTtsInputText (safe hyphen булоч-ной + свежые + вьэсьма + cadence)
        assertEquals(
            "Нынче, в этой булоч-ной тёплая булка и свежые пышки, вьэсьма вкусные.",
            packet.edgeTtsInputText
        )
        assertEquals("ru-RU-SvetlanaNeural", packet.edgeVoiceId)
        assertEquals("-2%", packet.prosodyRate)
        assertEquals("+0%", packet.prosodyPitch)

        // Additional gender agreement checks + all 6 cases of булочн- -> булоч-н
        assertEquals("чёрный бадлон", SpbRussianP2gEngine.applySpbLexiconDisplay("чёрная водолазка"))
        assertEquals("свежая булка", SpbRussianP2gEngine.applySpbLexiconDisplay("свежий батон"))
        assertTrue(SpbRussianP2gEngine.toSpbEdgeTtsInput("в булочных и прачечной").contains("булоч-ных"))
        assertTrue(SpbRussianP2gEngine.toSpbEdgeTtsInput("в булочных и прачечной").contains("прачеч-ной"))

        // Authentic Ekan'ye + Classical Leningrad 2-stage щ -> шч
        val classicTts = SpbRussianP2gEngine.toSpbEdgeTtsInput("ещё борщ", classicLeningradShchEnabled = true)
        assertEquals("йэшчё боршч", classicTts)
        val wisdomTts = SpbRussianP2gEngine.toSpbEdgeTtsInput(
            "Тихим утром истина всегда пробуждает разум, точно чистый свет.",
            classicLeningradShchEnabled = true
        )
        assertEquals("Тихим утром, истина фсьэгда пробуждает разум, точ-но чистый свет.", wisdomTts)

        // Preset 2 contrast: B4 Moscow дождь->дощь vs B5 SPb Preset 2 cadence + дошть + йэшчё
        val rainMoscow = "У подъезда на бордюр идёт дождь, но ещё остались тёплый батон и борщ."
        val b4Rain = MdsLanguageEngine.buildPacket("B4", rainMoscow)
        assertEquals(rainMoscow, b4Rain.displayText)
        assertEquals(
            "У подъезда на бордюр идёт дощь, но ещё остались тёплый батон и борщ.",
            b4Rain.edgeTtsInputText
        )
        val b5Rain = MdsLanguageEngine.buildPacket("B5", rainMoscow, spbClassicShchEnabled = true)
        assertEquals(
            "У парадной, на поребрик идёт дошть — но йэшчё остались тёплая булка и боршч.",
            b5Rain.edgeTtsInputText
        )
    }

    @Test
    fun b6GermanB7ArabicAndB1Ipa_refinementsPassStrictChecks() {
        // B6 Hochdeutsch: Krapfen -> Berliner, Semmeln -> Brötchen
        val b6 = MdsLanguageEngine.buildPacket(
            "B6",
            "Gerade jetzt schmecken die frischen Krapfen und Semmeln gut."
        )
        assertTrue(b6.displayText.contains("Berliner"))
        assertTrue(b6.displayText.contains("Brötchen"))
        assertFalse(b6.displayText.contains("Krapfen"))

        // B7 Arabic MSA: UI keeps authentic جِدًّا, edgeTtsInputText converts final tanwin-fatha to جِدَّنْ
        val malformedArabic = "لَذيذٌ \u062C\u0650\u062F\u0651\u0627\u064B."
        val expectedDisplay = "لَذيذٌ \u062C\u0650\u062F\u0651\u064B\u0627."
        val expectedTts = "لَذيذٌ جِدَّنْ."
        val b7 = MdsLanguageEngine.buildPacket("B7", malformedArabic)
        assertEquals(expectedDisplay, b7.displayText)
        assertEquals(expectedTts, b7.edgeTtsInputText)
        assertTrue(b7.isRtl)
        assertEquals("-4%", b7.prosodyRate)

        // B1 default bakery preset IPA includes geminates & full sentence ending
        val defaultBundle = DialectCatchphraseEngine.defaultBundle()
        val b1Ipa = defaultBundle.ipaOverrides["B1"].orEmpty()
        assertTrue(b1Ipa.contains("læmmin"))
        assertTrue(b1Ipa.contains("tæssæ"))
        assertTrue(b1Ipa.contains("hyviltæ"))
        assertTrue(defaultBundle.rawBlockTexts["B6"].orEmpty().contains("Berliner"))
    }

    @Test
    fun workerUrlDefaultAndMigration_enforcesStrictPayloadWithoutRatePitchFormat() {
        assertEquals(
            "https://cloudflare-edge-tts.kooy0105.workers.dev/tts",
            DEFAULT_EDGE_TTS_WORKER_URL
        )
        assertEquals(
            DEFAULT_EDGE_TTS_WORKER_URL,
            MdsAudioSettingsRepository.migrateWorkerUrl("https://old-legacy-worker.kooy0105.workers.dev/tts")
        )
        assertEquals(
            DEFAULT_EDGE_TTS_WORKER_URL,
            MdsAudioSettingsRepository.migrateWorkerUrl("")
        )
        assertEquals(
            DEFAULT_EDGE_TTS_WORKER_URL,
            MdsAudioSettingsRepository.migrateWorkerUrl(null)
        )

        val payload = EdgeTtsClientManager.buildStrictWorkerRequestBody("Hello world", "en-US-AndrewNeural")
        assertTrue(payload.contains("\"text\":\"Hello world\""))
        assertTrue(payload.contains("\"voice\":\"en-US-AndrewNeural\""))
        assertFalse("Worker payload must never include rate", payload.contains("rate"))
        assertFalse("Worker payload must never include pitch", payload.contains("pitch"))
        assertFalse("Worker payload must never include format", payload.contains("format"))
    }

    @Test
    fun assertMonolingualEdgeVoice_rejectsMultilingualAndValidatesAll9Blocks() {
        // Every registered primary and secondary voice across B1..B9 must be strictly monolingual
        MdsBlockRegistry.allBlocks.forEach { spec ->
            MdsVoiceGuard.assertMonolingualEdgeVoice(spec.resolveVoiceId(BlockGenderOption.PRIMARY))
            MdsVoiceGuard.assertMonolingualEdgeVoice(spec.resolveVoiceId(BlockGenderOption.SECONDARY))
        }
        MdsVoiceGuard.assertMonolingualEdgeVoice(AuxiliaryEdgeVoices.korean(false))
        MdsVoiceGuard.assertMonolingualEdgeVoice(AuxiliaryEdgeVoices.korean(true))
        MdsVoiceGuard.assertMonolingualEdgeVoice(AuxiliaryEdgeVoices.chinese(false))
        MdsVoiceGuard.assertMonolingualEdgeVoice(AuxiliaryEdgeVoices.chinese(true))

        // Multilingual voices MUST throw IllegalArgumentException
        var rejected = false
        try {
            MdsVoiceGuard.assertMonolingualEdgeVoice("en-US-AndrewMultilingualNeural")
        } catch (_: IllegalArgumentException) {
            rejected = true
        }
        assertTrue("Multilingual voice must be rejected", rejected)
    }

    @Test
    fun edgeTtsSsmlBuilder_escapesXmlAndNeverEmitsPhonemeTag() {
        val ssml = EdgeTtsSsmlBuilder.build(
            voiceId = "sk-SK-LukasNeural",
            text = "A & B <test> \"quote\" 'apos'",
            rate = "-3%",
            pitch = "-2%"
        )
        assertTrue(ssml.contains("&amp;"))
        assertTrue(ssml.contains("&lt;test&gt;"))
        assertTrue(ssml.contains("&quot;quote&quot;"))
        assertTrue(ssml.contains("&apos;apos&apos;"))
        assertFalse(ssml.contains("<phoneme", ignoreCase = true))
    }

    @Test
    fun grammarVizZeroLeakGuard_blocksIsoCodesDashesRawCopyAndSlovakLeaks() {
        val leaked = GrammarTokenCapsule(
            id = "test_1",
            tierId = "BOT_TARGET",
            pos = PosCategory.OBJ,
            row1Label = "목적어",
            row2Gloss = "sk",
            row3Surface = "syťko",
            conceptKey = "TEST"
        )
        val sanitized = GrammarVizZeroLeakGuardV108.sanitizeCapsule(leaked, blockId = "B3")
        assertFalse(GoralskiToSlovakP2gEngine.containsForbiddenSlovakDiacritics(sanitized.row3Surface))
        assertFalse(sanitized.row2Gloss.equals("sk", ignoreCase = true))
        assertFalse(sanitized.row2Gloss == "-")

        // Block literal placeholders ("concept", "핵심어", "의미(핵심)", "동작/상태")
        listOf("concept", "핵심어", "의미(핵심)", "동작/상태").forEach { forbidden ->
            val bad = leaked.copy(row2Gloss = forbidden)
            val fixed = GrammarVizZeroLeakGuardV108.sanitizeCapsule(bad, blockId = "B5")
            assertFalse("Placeholder '$forbidden' must never survive", fixed.row2Gloss.equals(forbidden, ignoreCase = true))
        }

        // B8 selection switches Top Pivot automatically to UK Contrast & zero CONCEPT_IDX_ fallback
        val bundle = DialectCatchphraseEngine.defaultBundle()
        val b8Packet = MdsLanguageEngine.buildPacket("B8", bundle.englishUsText)
        val vizB8 = GrammarViz9RowEnhancerV107.buildThreeTierViz("B8", bundle, b8Packet)
        assertTrue(vizB8.topEnglishTier.title.contains("UK Contrast"))
        val allCapsules = vizB8.topEnglishTier.tokens + vizB8.middleKoreanTier.tokens + vizB8.bottomTargetTier.tokens
        assertTrue(allCapsules.none { it.conceptKey.startsWith("CONCEPT_IDX_") })
    }

    @Test
    fun audioBufferIntegrityGuard_acceptsId3AndMpeg1AndMpeg224khzHeaders() {
        assertFalse(AudioBufferIntegrityGuard.isValidMp3Bytes(ByteArray(128)))
        assertFalse(AudioBufferIntegrityGuard.isValidMp3Bytes("{\"error\":\"fail\"}".repeat(40).toByteArray()))

        // MPEG-2 24kHz Edge TTS frames (0xFF 0xF3 and 0xFF 0xF2) + MPEG-1 (0xFF 0xFB)
        listOf(0xF3, 0xF2, 0xFB, 0xE0).forEach { secondByte ->
            val validMp3 = ByteArray(512).apply {
                this[0] = 0xFF.toByte()
                this[1] = secondByte.toByte()
                this[2] = 0x60.toByte()
                this[3] = 0xC4.toByte()
            }
            assertTrue("Header 0xFF 0x${secondByte.toString(16)} must pass", AudioBufferIntegrityGuard.isValidMp3Bytes(validMp3))
        }

        // ID3 tag header
        val id3Mp3 = ByteArray(512).apply {
            this[0] = 0x49.toByte()
            this[1] = 0x44.toByte()
            this[2] = 0x33.toByte()
        }
        assertTrue("ID3 header must pass", AudioBufferIntegrityGuard.isValidMp3Bytes(id3Mp3))
    }
}
