package com.example.audio

import com.example.domain.MdsVoiceGuard

/**
 * Builds Edge TTS compatible SSML.
 * Strictly forbids <phoneme> tags (unsupported by free Edge TTS) and MultilingualNeural voices.
 */
object EdgeTtsSsmlBuilder {

    fun escapeXml(raw: String): String {
        val sb = StringBuilder(raw.length + 16)
        for (ch in raw) {
            when (ch) {
                '&' -> sb.append("&amp;")
                '<' -> sb.append("&lt;")
                '>' -> sb.append("&gt;")
                '"' -> sb.append("&quot;")
                '\'' -> sb.append("&apos;")
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    fun build(
        voiceId: String,
        text: String,
        rate: String = "+0%",
        pitch: String = "+0%"
    ): String {
        MdsVoiceGuard.assertMonolingualEdgeVoice(voiceId)
        val escaped = escapeXml(text.trim())
        val safeRate = normalizeProsodyRate(rate)
        val safePitch = normalizeProsodyPitch(pitch)
        val locale = extractLocaleFromVoiceId(voiceId)
        val ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='$locale'>" +
            "<voice name='$voiceId'>" +
            "<prosody rate='$safeRate' pitch='$safePitch'>$escaped</prosody>" +
            "</voice>" +
            "</speak>"
        require(!ssml.contains("<phoneme", ignoreCase = true)) {
            "Edge TTS SSML must never contain <phoneme> tags."
        }
        return ssml
    }

    private fun extractLocaleFromVoiceId(voiceId: String): String {
        val parts = voiceId.split("-")
        return if (parts.size >= 2) "${parts[0]}-${parts[1]}" else "en-US"
    }

    private fun normalizeProsodyRate(rate: String): String {
        val trimmed = rate.trim()
        return if (Regex("^[+-]?\\d+%$").matches(trimmed)) trimmed else "+0%"
    }

    private fun normalizeProsodyPitch(pitch: String): String {
        val trimmed = pitch.trim()
        return if (Regex("^[+-]?\\d+(%|Hz)$").matches(trimmed)) trimmed else "+0%"
    }
}
