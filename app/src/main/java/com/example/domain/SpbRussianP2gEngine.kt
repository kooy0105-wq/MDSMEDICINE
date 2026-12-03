package com.example.domain

/**
 * Pure Kotlin B5 Saint Petersburg Russian P2G engine (zero Android API dependencies).
 *
 * Implements Section 3.2:
 * - Stage 1 (Display + TTS): Petersburg regional lexicon (парадная, поребрик, шаверма, бадлон, пышка, греча, кура, булка, стёрка, сосуля).
 * - Stage 2 (TTS-only P2G): Moscow exception dictionary bypass (чн->чьн, жж/зж hard geminate, дождь->дошть, optional classic щ->шчь).
 * - Strictly forbids northern dialect okan'ye (оканье).
 * - Stage 3: Prosody rate="+7%", pitch="-2%" with ru-RU-DmitryNeural primary.
 */
object SpbRussianP2gEngine {

    private fun cyrillicWord(word: String): Regex =
        Regex("(?<!\\p{L})$word(?!\\p{L})", RegexOption.IGNORE_CASE)

    private val GENDER_AWARE_MASC_TO_FEM_BATON =
        Regex("(?<!\\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\\s+батон(?!\\p{L})", RegexOption.IGNORE_CASE)
    private val GENDER_AWARE_MASC_TO_FEM_PONCHIK =
        Regex("(?<!\\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\\s+пончик(?!\\p{L})", RegexOption.IGNORE_CASE)
    private val GENDER_AWARE_FEM_TO_MASC_VODOLAZKA =
        Regex("(?<!\\p{L})([А-ЯЁа-яё]+(?:ая|яя))\\s+водолазка(?!\\p{L})", RegexOption.IGNORE_CASE)

    private fun convertMascAdjToFemNom(adj: String): String {
        val lower = adj.lowercase()
        val fem = when {
            lower.endsWith("ний") -> adj.dropLast(3) + "няя"
            lower.endsWith("жий") || lower.endsWith("чий") || lower.endsWith("ший") ||
                lower.endsWith("щий") || lower.endsWith("гий") || lower.endsWith("кий") ||
                lower.endsWith("хий") -> adj.dropLast(2) + "ая"
            lower.endsWith("ый") || lower.endsWith("ой") -> adj.dropLast(2) + "ая"
            else -> adj
        }
        return preserveCase(adj, fem)
    }

    private fun convertFemAdjToMascNom(adj: String): String {
        val lower = adj.lowercase()
        val masc = when {
            lower.endsWith("няя") -> adj.dropLast(3) + "ний"
            lower.endsWith("жая") || lower.endsWith("чая") || lower.endsWith("шая") ||
                lower.endsWith("щая") || lower.endsWith("гая") || lower.endsWith("кая") ||
                lower.endsWith("хая") -> adj.dropLast(2) + "ий"
            lower.endsWith("ая") -> adj.dropLast(2) + "ый"
            else -> adj
        }
        return preserveCase(adj, masc)
    }

    private val SPB_LEXICON_PAIRS: List<Pair<Regex, String>> = listOf(
        cyrillicWord("в\\s+подъезде") to "в парадной",
        cyrillicWord("подъезда") to "парадной",
        cyrillicWord("подъезде") to "парадной",
        cyrillicWord("подъезду") to "парадной",
        cyrillicWord("подъезд") to "парадная",
        cyrillicWord("бордюр") to "поребрик",
        cyrillicWord("бордюра") to "поребрика",
        cyrillicWord("бордюру") to "поребрику",
        cyrillicWord("бордюре") to "поребрике",
        cyrillicWord("бордюры") to "поребрики",
        cyrillicWord("шаурма") to "шаверма",
        cyrillicWord("шаурму") to "шаверму",
        cyrillicWord("шаурмы") to "шавермы",
        cyrillicWord("шаурмой") to "шавермой",
        cyrillicWord("водолазка") to "бадлон",
        cyrillicWord("водолазку") to "бадлон",
        cyrillicWord("пончик") to "пышка",
        cyrillicWord("пончики") to "пышки",
        cyrillicWord("пончиков") to "пышек",
        cyrillicWord("гречка") to "греча",
        cyrillicWord("гречку") to "гречу",
        cyrillicWord("гречки") to "гречи",
        cyrillicWord("гречкой") to "гречой",
        cyrillicWord("курица") to "кура",
        cyrillicWord("курицу") to "куру",
        cyrillicWord("курицы") to "куры",
        cyrillicWord("курицей") to "курой",
        cyrillicWord("батон") to "булка",
        cyrillicWord("батона") to "булки",
        cyrillicWord("батоны") to "булки",
        cyrillicWord("ластик") to "стёрка",
        cyrillicWord("ластика") to "стёрки",
        cyrillicWord("сосулька") to "сосуля",
        cyrillicWord("сосульки") to "сосули"
    )

    // Stage 2: TTS-only stem-based Moscow orthoepy bypass (covers all 6 case inflections, never shown in UI)
    private val SPB_TTS_ORTHOEPY_PATCHES: List<Pair<Regex, String>> = listOf(
        // чн -> [tɕn] forced preservation across all inflections (булочная, булочной, булочную, булочных...)
        Regex("булочн", RegexOption.IGNORE_CASE) to "булочьн",
        Regex("прачечн", RegexOption.IGNORE_CASE) to "прачечьн",
        Regex("пышечн", RegexOption.IGNORE_CASE) to "пышечьн",
        Regex("коричнев", RegexOption.IGNORE_CASE) to "коричьнев",
        Regex("яичниц", RegexOption.IGNORE_CASE) to "яичьниц",
        Regex("скворечн", RegexOption.IGNORE_CASE) to "скворечьн",
        Regex("горчичн", RegexOption.IGNORE_CASE) to "горчичьн",
        Regex("сливочн", RegexOption.IGNORE_CASE) to "сливочьн",
        Regex("молочн", RegexOption.IGNORE_CASE) to "молочьн",
        Regex("скучн", RegexOption.IGNORE_CASE) to "скучьн",
        Regex("порядочн", RegexOption.IGNORE_CASE) to "порядочьн",
        Regex("копеечн", RegexOption.IGNORE_CASE) to "копеечьн",
        Regex("конечн", RegexOption.IGNORE_CASE) to "конечьн",
        // жж / зж hard geminate [ʐː]
        Regex("дрожжи", RegexOption.IGNORE_CASE) to "дрожжы",
        Regex("позже", RegexOption.IGNORE_CASE) to "пожжэ",
        Regex("вожжи", RegexOption.IGNORE_CASE) to "вожжы",
        Regex("визжать", RegexOption.IGNORE_CASE) to "вижжать",
        // дождь / дожди hardening
        cyrillicWord("дождь") to "дошть",
        cyrillicWord("дожди") to "дож-ди",
        cyrillicWord("дождя") to "дож-дя",
        cyrillicWord("дождём") to "дож-дём"
    )

    /**
     * Stage 1: Applies Petersburg lexicon with automatic grammatical gender agreement
     * (e.g., тёплый батон -> тёплая булка, чёрная водолазка -> чёрный бадлон).
     */
    fun applySpbLexiconDisplay(standardRussian: String): String {
        if (standardRussian.isBlank()) return ""
        var out = standardRussian

        // 1. Gender-aware adjective + noun replacements first (eliminates "тёплый булка" bug)
        out = GENDER_AWARE_MASC_TO_FEM_BATON.replace(out) { m ->
            "${convertMascAdjToFemNom(m.groupValues[1])} булка"
        }
        out = GENDER_AWARE_MASC_TO_FEM_PONCHIK.replace(out) { m ->
            "${convertMascAdjToFemNom(m.groupValues[1])} пышка"
        }
        out = GENDER_AWARE_FEM_TO_MASC_VODOLAZKA.replace(out) { m ->
            "${convertFemAdjToMascNom(m.groupValues[1])} бадлон"
        }

        // 2. Remaining SPb regional lexical replacements
        for ((regex, replacement) in SPB_LEXICON_PAIRS) {
            out = regex.replace(out) { match ->
                preserveCase(match.value, replacement)
            }
        }
        return out
    }

    /**
     * Stage 2: Converts SPb displayText into Edge TTS orthoepy-patched input text.
     * Never expose to UI display cards. Never applies northern okan'ye.
     */
    fun toSpbEdgeTtsInput(
        spbDisplayText: String,
        classicLeningradShchEnabled: Boolean = false
    ): String {
        if (spbDisplayText.isBlank()) return ""
        var tts = spbDisplayText
        for ((regex, replacement) in SPB_TTS_ORTHOEPY_PATCHES) {
            tts = regex.replace(tts) { match ->
                preserveCase(match.value, replacement)
            }
        }
        if (classicLeningradShchEnabled) {
            tts = tts.replace("Щ", "Шчь").replace("щ", "шчь")
        }
        return tts
    }

    fun generateApproximateIpa(spbDisplayText: String, classicShch: Boolean = false): String {
        if (spbDisplayText.isBlank()) return ""
        var ipa = spbDisplayText.lowercase()
            .replace("чн", "tɕn")
            .replace("дождь", "doʂtʲ")
            .replace("жж", "ʐː")
            .replace("ш", "ʂ")
            .replace("ж", "ʐ")
            .replace("ч", "tɕ")
        if (classicShch) {
            ipa = ipa.replace("щ", "ɕtɕ")
        } else {
            ipa = ipa.replace("щ", "ɕː")
        }
        return "[$ipa]"
    }

    private fun preserveCase(source: String, target: String): String {
        if (source.isEmpty() || target.isEmpty()) return target
        return when {
            source.all { !it.isLetter() || it.isUpperCase() } && source.any { it.isLetter() } -> target.uppercase()
            source[0].isUpperCase() -> target.replaceFirstChar { it.uppercase() }
            else -> target
        }
    }
}
