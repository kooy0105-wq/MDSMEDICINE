package com.example.data

import android.content.Context
import com.example.domain.BlockGenderOption
import com.example.domain.MdsBlockRegistry
import org.json.JSONObject

const val DEFAULT_EDGE_TTS_WORKER_URL = "https://cloudflare-edge-tts.kooy0105.workers.dev/tts"

data class MdsAudioSettings(
    val preferredBlockId: String = "B3",
    val enabledBlockIds: Set<String> = MdsBlockRegistry.allBlocks.map { it.blockId }.toSet(),
    val blockGenderMap: Map<String, BlockGenderOption> = emptyMap(),
    val interBlockSilenceMs: Int = 1000,
    val edgeTtsEnabled: Boolean = true,
    val wifiOnlyEdgeTts: Boolean = false,
    val spbClassicShchEnabled: Boolean = false,
    val edgeWorkerEndpointUrl: String = DEFAULT_EDGE_TTS_WORKER_URL,
    val speechRateOffsetPercent: Int = 0,
    val isDarkTheme: Boolean = true
) {
    fun genderFor(blockId: String): BlockGenderOption =
        blockGenderMap[blockId] ?: BlockGenderOption.PRIMARY

    fun isBatchSecondaryGender(): Boolean =
        MdsBlockRegistry.allBlocks.count { genderFor(it.blockId) == BlockGenderOption.SECONDARY } >= 5
}

/**
 * Local settings repository strictly implementing Section 6.3 SharedPreferences schema:
 * preference name: "mdsmedicine_v1_audio_settings"
 */
class MdsAudioSettingsRepository(context: Context) {

    companion object {
        private const val PREF_NAME = "mdsmedicine_v1_audio_settings"
        private const val KEY_PREFERRED_BLOCK_ID = "preferred_block_id"
        private const val KEY_ENABLED_BLOCKS_CSV = "enabled_blocks_csv"
        private const val KEY_BLOCK_GENDER_MAP_JSON = "block_gender_map_json"
        private const val KEY_INTER_BLOCK_SILENCE_MS = "inter_block_silence_ms"
        private const val KEY_EDGE_TTS_ENABLED = "edge_tts_enabled"
        private const val KEY_WIFI_ONLY_EDGE_TTS = "wifi_only_edge_tts"
        private const val KEY_SPB_CLASSIC_SHCH_ENABLED = "spb_classic_shch_enabled"
        private const val KEY_EDGE_WORKER_ENDPOINT_URL = "edge_worker_endpoint_url"
        private const val KEY_SPEECH_RATE_OFFSET = "speech_rate_offset_percent"
        private const val KEY_IS_DARK_THEME = "is_dark_theme"
        private const val DEFAULT_ENABLED_CSV = "B1,B2,B3,B4,B5,B6,B7,B8,B9"

        fun migrateWorkerUrl(savedUrl: String?): String {
            val trimmed = savedUrl?.trim().orEmpty()
            val isLegacyWorkerHost = trimmed.contains("kooy0105.workers.dev", ignoreCase = true) &&
                !trimmed.startsWith(DEFAULT_EDGE_TTS_WORKER_URL, ignoreCase = true)
            val isInvalid = trimmed.isEmpty() ||
                isLegacyWorkerHost ||
                (!trimmed.startsWith("https://") && !trimmed.startsWith("http://"))
            return if (isInvalid) DEFAULT_EDGE_TTS_WORKER_URL else trimmed
        }
    }

    private val prefs = context.applicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    fun load(): MdsAudioSettings {
        val preferred = prefs.getString(KEY_PREFERRED_BLOCK_ID, "B3") ?: "B3"
        val enabledCsv = prefs.getString(KEY_ENABLED_BLOCKS_CSV, DEFAULT_ENABLED_CSV) ?: DEFAULT_ENABLED_CSV
        val enabledSet = enabledCsv.split(",").map { it.trim() }.filter { it.isNotEmpty() }.toSet()
            .ifEmpty { MdsBlockRegistry.allBlocks.map { it.blockId }.toSet() }

        val genderJsonStr = prefs.getString(KEY_BLOCK_GENDER_MAP_JSON, "{}") ?: "{}"
        val genderMap = parseGenderMap(genderJsonStr)

        val rawSavedUrl = prefs.getString(KEY_EDGE_WORKER_ENDPOINT_URL, null)
        val migratedUrl = migrateWorkerUrl(rawSavedUrl)
        if (rawSavedUrl != migratedUrl) {
            prefs.edit().putString(KEY_EDGE_WORKER_ENDPOINT_URL, migratedUrl).apply()
        }

        return MdsAudioSettings(
            preferredBlockId = preferred,
            enabledBlockIds = enabledSet,
            blockGenderMap = genderMap,
            interBlockSilenceMs = prefs.getInt(KEY_INTER_BLOCK_SILENCE_MS, 1000).coerceIn(200, 3000),
            edgeTtsEnabled = prefs.getBoolean(KEY_EDGE_TTS_ENABLED, true),
            wifiOnlyEdgeTts = prefs.getBoolean(KEY_WIFI_ONLY_EDGE_TTS, false),
            spbClassicShchEnabled = prefs.getBoolean(KEY_SPB_CLASSIC_SHCH_ENABLED, false),
            edgeWorkerEndpointUrl = migratedUrl,
            speechRateOffsetPercent = prefs.getInt(KEY_SPEECH_RATE_OFFSET, 0).coerceIn(-30, 30),
            isDarkTheme = prefs.getBoolean(KEY_IS_DARK_THEME, true)
        )
    }

    fun save(settings: MdsAudioSettings) {
        val genderJson = JSONObject().apply {
            settings.blockGenderMap.forEach { (k, v) -> put(k, v.name) }
        }
        prefs.edit()
            .putString(KEY_PREFERRED_BLOCK_ID, settings.preferredBlockId)
            .putString(KEY_ENABLED_BLOCKS_CSV, settings.enabledBlockIds.sorted().joinToString(","))
            .putString(KEY_BLOCK_GENDER_MAP_JSON, genderJson.toString())
            .putInt(KEY_INTER_BLOCK_SILENCE_MS, settings.interBlockSilenceMs.coerceIn(200, 3000))
            .putBoolean(KEY_EDGE_TTS_ENABLED, settings.edgeTtsEnabled)
            .putBoolean(KEY_WIFI_ONLY_EDGE_TTS, settings.wifiOnlyEdgeTts)
            .putBoolean(KEY_SPB_CLASSIC_SHCH_ENABLED, settings.spbClassicShchEnabled)
            .putString(KEY_EDGE_WORKER_ENDPOINT_URL, settings.edgeWorkerEndpointUrl.trim())
            .putInt(KEY_SPEECH_RATE_OFFSET, settings.speechRateOffsetPercent.coerceIn(-30, 30))
            .putBoolean(KEY_IS_DARK_THEME, settings.isDarkTheme)
            .apply()
    }

    private fun parseGenderMap(raw: String): Map<String, BlockGenderOption> {
        return try {
            val obj = JSONObject(raw)
            val result = mutableMapOf<String, BlockGenderOption>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                val value = obj.optString(key)
                if (value == BlockGenderOption.SECONDARY.name) {
                    result[key] = BlockGenderOption.SECONDARY
                } else {
                    result[key] = BlockGenderOption.PRIMARY
                }
            }
            result
        } catch (_: Exception) {
            emptyMap()
        }
    }
}
