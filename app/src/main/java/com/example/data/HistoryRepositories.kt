package com.example.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class ReviewHistoryEntry(
    val id: String,
    val timestampMs: Long,
    val sourceInput: String,
    val koreanText: String,
    val englishUsText: String,
    val selectedBlockId: String,
    val blockDisplayText: String,
    val edgeTtsInputText: String,
    val edgeVoiceId: String
)

data class FavoriteWordEntry(
    val id: String,
    val blockId: String,
    val surfaceWord: String,
    val glossMeaning: String,
    val posLabel: String,
    val ttsInputText: String,
    val voiceId: String,
    val createdAtMs: Long
)

data class AudioTranscriptionEntry(
    val id: String,
    val timestampMs: Long,
    val transcriptText: String,
    val detectedMode: String,
    val targetBlockId: String,
    val translatedDisplayText: String,
    val aiReplyText: String? = null
)

class ReviewHistoryRepository(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("mds_review_history", Context.MODE_PRIVATE)

    fun loadAll(): List<ReviewHistoryEntry> {
        val raw = prefs.getString("items", "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                ReviewHistoryEntry(
                    id = o.getString("id"),
                    timestampMs = o.optLong("ts", System.currentTimeMillis()),
                    sourceInput = o.optString("src"),
                    koreanText = o.optString("ko"),
                    englishUsText = o.optString("en"),
                    selectedBlockId = o.optString("blockId", "B3"),
                    blockDisplayText = o.optString("display"),
                    edgeTtsInputText = o.optString("tts"),
                    edgeVoiceId = o.optString("voice", "sk-SK-LukasNeural")
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun add(entry: ReviewHistoryEntry): List<ReviewHistoryEntry> {
        val current = loadAll().filterNot {
            it.sourceInput == entry.sourceInput && it.selectedBlockId == entry.selectedBlockId
        }
        val updated = (listOf(entry) + current).take(60)
        persist(updated)
        return updated
    }

    fun delete(id: String): List<ReviewHistoryEntry> {
        val updated = loadAll().filterNot { it.id == id }
        persist(updated)
        return updated
    }

    private fun persist(items: List<ReviewHistoryEntry>) {
        val arr = JSONArray()
        items.forEach { item ->
            arr.put(JSONObject().apply {
                put("id", item.id)
                put("ts", item.timestampMs)
                put("src", item.sourceInput)
                put("ko", item.koreanText)
                put("en", item.englishUsText)
                put("blockId", item.selectedBlockId)
                put("display", item.blockDisplayText)
                put("tts", item.edgeTtsInputText)
                put("voice", item.edgeVoiceId)
            })
        }
        prefs.edit().putString("items", arr.toString()).apply()
    }
}

class FavoriteWordRepository(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("mds_favorite_words", Context.MODE_PRIVATE)

    fun loadAll(): List<FavoriteWordEntry> {
        val raw = prefs.getString("items", "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                FavoriteWordEntry(
                    id = o.getString("id"),
                    blockId = o.optString("blockId", "B3"),
                    surfaceWord = o.optString("word"),
                    glossMeaning = o.optString("gloss"),
                    posLabel = o.optString("pos"),
                    ttsInputText = o.optString("tts"),
                    voiceId = o.optString("voice", "sk-SK-LukasNeural"),
                    createdAtMs = o.optLong("ts", System.currentTimeMillis())
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun toggle(entry: FavoriteWordEntry): Pair<List<FavoriteWordEntry>, Boolean> {
        val current = loadAll()
        val existing = current.firstOrNull {
            it.blockId == entry.blockId && it.surfaceWord.equals(entry.surfaceWord, ignoreCase = true)
        }
        val (updated, added) = if (existing != null) {
            current.filterNot { it.id == existing.id } to false
        } else {
            (listOf(entry) + current).take(120) to true
        }
        persist(updated)
        return updated to added
    }

    fun delete(id: String): List<FavoriteWordEntry> {
        val updated = loadAll().filterNot { it.id == id }
        persist(updated)
        return updated
    }

    private fun persist(items: List<FavoriteWordEntry>) {
        val arr = JSONArray()
        items.forEach { item ->
            arr.put(JSONObject().apply {
                put("id", item.id)
                put("blockId", item.blockId)
                put("word", item.surfaceWord)
                put("gloss", item.glossMeaning)
                put("pos", item.posLabel)
                put("tts", item.ttsInputText)
                put("voice", item.voiceId)
                put("ts", item.createdAtMs)
            })
        }
        prefs.edit().putString("items", arr.toString()).apply()
    }
}

class AudioTranscriptionHistoryRepository(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("mds_transcription_history", Context.MODE_PRIVATE)

    fun loadAll(): List<AudioTranscriptionEntry> {
        val raw = prefs.getString("items", "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                AudioTranscriptionEntry(
                    id = o.getString("id"),
                    timestampMs = o.optLong("ts", System.currentTimeMillis()),
                    transcriptText = o.optString("transcript"),
                    detectedMode = o.optString("mode", "STT"),
                    targetBlockId = o.optString("blockId", "B3"),
                    translatedDisplayText = o.optString("translated"),
                    aiReplyText = o.optString("reply").takeIf { it.isNotBlank() }
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun add(entry: AudioTranscriptionEntry): List<AudioTranscriptionEntry> {
        val updated = (listOf(entry) + loadAll()).take(40)
        persist(updated)
        return updated
    }

    fun delete(id: String): List<AudioTranscriptionEntry> {
        val updated = loadAll().filterNot { it.id == id }
        persist(updated)
        return updated
    }

    private fun persist(items: List<AudioTranscriptionEntry>) {
        val arr = JSONArray()
        items.forEach { item ->
            arr.put(JSONObject().apply {
                put("id", item.id)
                put("ts", item.timestampMs)
                put("transcript", item.transcriptText)
                put("mode", item.detectedMode)
                put("blockId", item.targetBlockId)
                put("translated", item.translatedDisplayText)
                put("reply", item.aiReplyText.orEmpty())
            })
        }
        prefs.edit().putString("items", arr.toString()).apply()
    }
}
