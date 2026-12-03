package com.example.data

import android.util.Log
import com.example.domain.DialectCatchphraseEngine
import com.example.domain.MultilingualSentenceBundle
import com.example.domain.StandardLanguageRules
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import org.json.JSONObject
import java.util.UUID

/**
 * FastParallelTranslatorV106 powered by:
 * 1. OfflineBaseDictionary / DialectCatchphraseEngine (zero-latency curated hits)
 * 2. Firebase AI Logic (gemini-4-hydrogen LOW -> gemini-3.5-flash-lite MINIMAL failover)
 *    with strict Schema.obj JSON output for arbitrary Korean/English 9-block translation,
 *    multimodal WAV audio transcription, and interactive voice conversation coaching.
 */
class FastParallelTranslatorV106 {

    companion object {
        private const val TAG = "FastParallelTranslator"
        private const val PRIMARY_TIMEOUT_MS = 25_000L
        private const val FALLBACK_TIMEOUT_MS = 35_000L

        private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
        private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
        private val TRANSIENT_PHRASES = listOf(
            "unavailable", "overloaded", "high demand",
            "resource exhausted", "resource_exhausted",
            "quota", "rate limit", "too many requests", "deadline exceeded"
        )
    }

    private val translationSchema = Schema.obj(
        properties = mapOf(
            "korean" to Schema.string(description = "Natural Korean sentence"),
            "chineseSimplified" to Schema.string(description = "Natural Simplified Chinese (zh-CN) translation"),
            "englishUs" to Schema.string(description = "Natural American English (US spelling/lexicon)"),
            "englishUk" to Schema.string(description = "Natural British English (UK spelling/lexicon, e.g. colour/lift/flat/chemist)"),
            "finnish" to Schema.string(description = "Standard Finnish (Yleiskieli)"),
            "polish" to Schema.string(description = "Standard Polish (used for B2 and as source for B3 Góralski P2G)"),
            "russian" to Schema.string(description = "Standard Moscow Russian (used for B4 and as source for B5 SPb lexicon/P2G)"),
            "german" to Schema.string(description = "Standard German (Hochdeutsch)"),
            "arabicMsa" to Schema.string(description = "Modern Standard Arabic (Fus'ha) WITH full Tashkeel vowel diacritics"),
            "arabicIpa" to Schema.string(description = "Approximate IPA for the Arabic MSA translation")
        ),
        optionalProperties = listOf("arabicIpa")
    )

    private fun translationConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = translationSchema
        maxOutputTokens = 4096
        thinkingConfig = thinkingConfig {
            thinkingLevel = level
        }
    }

    private fun generalConfig(level: ThinkingLevel) = generationConfig {
        maxOutputTokens = 2048
        thinkingConfig = thinkingConfig {
            thinkingLevel = level
        }
    }

    private val primaryTranslationModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-4-hydrogen",
            generationConfig = translationConfig(ThinkingLevel.LOW)
        )
    }

    private val fallbackTranslationModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-3.5-flash-lite",
            generationConfig = translationConfig(ThinkingLevel.MINIMAL)
        )
    }

    private val primaryGeneralModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-4-hydrogen",
            generationConfig = generalConfig(ThinkingLevel.LOW)
        )
    }

    private val fallbackGeneralModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-3.5-flash-lite",
            generationConfig = generalConfig(ThinkingLevel.MINIMAL)
        )
    }

    private fun isTransientFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) return true
        if (e is ServerException) {
            val msg = e.message.orEmpty().lowercase()
            if ("app check" in msg || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(msg)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(msg) ||
                TRANSIENT_PHRASES.any { it in msg }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        primary: GenerativeModel,
        fallback: GenerativeModel,
        block: suspend (GenerativeModel) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primary) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out; failing over to flash-lite", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientFailure(e)) throw e
            Log.w(TAG, "Primary model hit transient error; failing over", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallback) }
    }

    suspend fun translateToNineBlocks(input: String): Result<MultilingualSentenceBundle> {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) {
            return Result.success(DialectCatchphraseEngine.defaultBundle())
        }

        // Instant hit in Offline Base Dictionary
        DialectCatchphraseEngine.findBestOfflineMatch(trimmed)?.let { cached ->
            return Result.success(cached)
        }

        val prompt = """
            Translate the following sentence accurately into all requested target languages for MDSMEDICINE linguistic study.
            Rules:
            - Keep Polish strictly in standard Polish orthography (no Slovak letters).
            - Keep Russian in standard Moscow Russian (B5 Petersburg lexicon & orthoepy will be applied deterministically afterward).
            - Arabic MUST be Modern Standard Arabic (Fus'ha) with full Tashkeel vowel marks (fatha, damma, kasra, sukun, shadda).
            - Differentiate English US and English UK vocabulary/spelling naturally when applicable.

            Input sentence: "$trimmed"
        """.trimIndent()

        return try {
            val jsonString = runWithFallback(
                primary = primaryTranslationModel,
                fallback = fallbackTranslationModel
            ) { model ->
                val sb = StringBuilder()
                model.generateContentStream(prompt).collect { chunk ->
                    sb.append(chunk.text.orEmpty())
                }
                sb.toString()
            }

            if (jsonString.isBlank()) {
                return Result.failure(IllegalStateException("번역 모델이 빈 응답을 반환했습니다."))
            }

            val obj = JSONObject(jsonString)
            val ko = obj.optString("korean", trimmed).ifBlank { trimmed }
            val zh = obj.optString("chineseSimplified", ko)
            val enUs = StandardLanguageRules.toUsEnglish(obj.optString("englishUs", trimmed))
            val enUk = StandardLanguageRules.toUkEnglish(obj.optString("englishUk", enUs))
            val fi = obj.optString("finnish", enUs)
            val pl = obj.optString("polish", enUs)
            val ru = obj.optString("russian", enUs)
            val de = obj.optString("german", enUs)
            val ar = StandardLanguageRules.reinforceArabicMsaTashkeel(obj.optString("arabicMsa", enUs))
            val arIpa = obj.optString("arabicIpa", "")

            val bundle = MultilingualSentenceBundle(
                id = "ai_${UUID.randomUUID().toString().take(8)}",
                titleKo = trimmed.take(22),
                categoryTag = "실시간 번역",
                sourceInput = trimmed,
                koreanText = ko,
                chineseSimplifiedText = zh,
                englishUsText = enUs,
                englishUkText = enUk,
                rawBlockTexts = mapOf(
                    "B1" to fi,
                    "B2" to pl,
                    "B3" to pl, // Routed through GoralskiToSlovakP2gEngine in MdsLanguageEngine
                    "B4" to ru,
                    "B5" to ru, // Routed through SpbRussianP2gEngine in MdsLanguageEngine
                    "B6" to de,
                    "B7" to ar,
                    "B8" to enUs,
                    "B9" to enUk
                ),
                ipaOverrides = buildMap {
                    if (arIpa.isNotBlank()) put("B7", arIpa)
                }
            )
            Result.success(bundle)
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Translation timed out after fallback", e)
            Result.failure(IllegalStateException("번역 요청 시간이 초과되었습니다. 네트워크를 확인하고 다시 시도해 주세요."))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Translation failed", e)
            Result.failure(e)
        }
    }

    /**
     * Multimodal audio transcription via Firebase AI Logic (WAV bytes < 20MB).
     */
    suspend fun transcribeWavAudio(wavBytes: ByteArray): Result<String> {
        if (wavBytes.size < 100) {
            return Result.failure(IllegalArgumentException("녹음된 오디오가 너무 짧습니다."))
        }
        return try {
            val prompt = content {
                inlineData(wavBytes, "audio/wav")
                text(
                    "Transcribe the spoken audio accurately in its original spoken language (Korean, English, Polish, Russian, Finnish, German, or Arabic). " +
                        "Return ONLY the clean transcript text with proper punctuation, no explanations."
                )
            }
            val transcript = runWithFallback(
                primary = primaryGeneralModel,
                fallback = fallbackGeneralModel
            ) { model ->
                val sb = StringBuilder()
                model.generateContentStream(prompt).collect { chunk ->
                    sb.append(chunk.text.orEmpty())
                }
                sb.toString().trim()
            }
            if (transcript.isBlank()) {
                Result.failure(IllegalStateException("음성에서 텍스트를 인식하지 못했습니다. 조금 더 크게 말씀해 주세요."))
            } else {
                Result.success(transcript)
            }
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Audio transcription timed out", e)
            Result.failure(IllegalStateException("음성 전사 시간이 초과되었습니다."))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Audio transcription failed", e)
            Result.failure(e)
        }
    }

    /**
     * Interactive language & dialect tutor response for Live Voice conversation mode.
     */
    suspend fun generateVoiceCoachReply(
        userTranscript: String,
        selectedBlockId: String,
        translatedTarget: String
    ): Result<String> {
        val prompt = """
            You are a concise multilingual pronunciation & dialect coach in MDSMEDICINE.
            The user just said: "$userTranscript"
            Target block ($selectedBlockId) translation: "$translatedTarget"
            Reply in 2 short Korean sentences:
            1) Acknowledge naturally in a warm conversational tone.
            2) Give 1 crisp phonetic tip for pronouncing "$translatedTarget" in block $selectedBlockId.
        """.trimIndent()

        return try {
            val reply = runWithFallback(
                primary = primaryGeneralModel,
                fallback = fallbackGeneralModel
            ) { model ->
                val sb = StringBuilder()
                model.generateContentStream(prompt).collect { chunk ->
                    sb.append(chunk.text.orEmpty())
                }
                sb.toString().trim()
            }
            Result.success(reply)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Voice coach reply failed", e)
            Result.failure(e)
        }
    }
}
