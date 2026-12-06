package com.example.domain

/**
 * Pure Kotlin B3 Góralski dialect P2G engine (zero Android API dependencies).
 *
 * Strictly enforces:
 * - displayText: Polish orthography only (ZERO Slovak diacritics: ľ, ô, ä, ŕ, ť, ď, ž, š, ň)
 * - edgeTtsInputText: Slovak P2G phonetic remapping for sk-SK-LukasNeural / sk-SK-ViktoriaNeural
 *   to achieve authentic first-syllable Tatra highland stress automatically.
 */
object GoralskiToSlovakP2gEngine {

    private val FORBIDDEN_SLOVAK_DISPLAY_CHARS = setOf(
        'ľ', 'Ľ', 'ô', 'Ô', 'ä', 'Ä', 'ŕ', 'Ŕ', 'ť', 'Ť', 'ď', 'Ď', 'ž', 'Ž', 'š', 'Š', 'ň', 'Ň'
    )

    private fun unicodeWord(word: String): Regex =
        Regex("(?<!\\p{L})$word(?!\\p{L})", RegexOption.IGNORE_CASE)

    private val GORALSKI_LEXICON: List<Pair<Regex, String>> = listOf(
        unicodeWord("nie ma") to "nima",
        unicodeWord("wszystko") to "syćko",
        unicodeWord("wszyscy") to "syćcy",
        unicodeWord("bardzo") to "barz",
        unicodeWord("teraz") to "teroz",
        unicodeWord("kiedy") to "kie",
        unicodeWord("tutaj") to "tukej",
        unicodeWord("tu") to "tukej",
        unicodeWord("jestem") to "jestech",
        unicodeWord("pan") to "pon",
        unicodeWord("pani") to "poni",
        unicodeWord("mam") to "mom",
        unicodeWord("są") to "som",
        unicodeWord("trawa") to "trowa",
        unicodeWord("oko") to "łoko",
        unicodeWord("ojciec") to "łojciec",
        unicodeWord("chleb") to "chlyb",
        unicodeWord("chleba") to "chlyba",
        unicodeWord("świeże") to "świeze",
        unicodeWord("świeży") to "świezy",
        unicodeWord("pączki") to "poncki",
        unicodeWord("pączek") to "poncek",
        unicodeWord("pyszne") to "pysne",
        unicodeWord("pyszny") to "pysny",
        unicodeWord("smaczne") to "smacne",
        unicodeWord("smaczny") to "smacny",
        unicodeWord("dom") to "dóm",
        unicodeWord("dobrze") to "dobrze",
        unicodeWord("dziękuję") to "dziękujem",
        unicodeWord("proszę") to "prosem",
        unicodeWord("góry") to "góry",
        unicodeWord("tych") to "tyk",
        unicodeWord("nogach") to "nogak"
    )

    /**
     * Converts standard Polish (or pre-styled Góralski) into Polish-script Góralski displayText.
     * Preserves rz (not mazurized), applies mazurzenie (sz->s, cz->c, ż->z, dż->dz),
     * a pochylone, labializacja (word-initial o->ło), final -ch->-k, nasal decomposition.
     */
    fun polishToGoralskiDisplay(polishInput: String): String {
        if (polishInput.isBlank()) return ""
        var text = sanitizeSlovakFromDisplay(polishInput)

        // 1. Lexical & morphophonemic Góralski replacements
        for ((pattern, replacement) in GORALSKI_LEXICON) {
            text = pattern.replace(text) { match ->
                preserveCase(match.value, replacement)
            }
        }

        // 2. Word-by-word phonological rules
        val wordRegex = Regex("[\\p{L}]+")
        text = wordRegex.replace(text) { match ->
            applyWordGoralskiPhonology(match.value)
        }

        return sanitizeSlovakFromDisplay(text)
    }

    private fun applyWordGoralskiPhonology(word: String): String {
        var w = word

        // Protect rz with temporary sentinel so mazurzenie never touches rz
        val rzLowerSentinel = "\uE001"
        val rzUpperSentinel = "\uE002"
        w = w.replace("Rz", rzUpperSentinel).replace("RZ", rzUpperSentinel).replace("rz", rzLowerSentinel)

        // Mazurzenie: dż->dz, sz->s, cz->c, ż->z
        w = w.replace("Dż", "Dz").replace("DŻ", "DZ").replace("dż", "dz")
        w = w.replace("Sz", "S").replace("SZ", "S").replace("sz", "s")
        w = w.replace("Cz", "C").replace("CZ", "C").replace("cz", "c")
        w = w.replace("Ż", "Z").replace("ż", "z")

        // Restore rz intact (Góralski archaism keeps rz distinct from ż)
        w = w.replace(rzUpperSentinel, "Rz").replace(rzLowerSentinel, "rz")

        // Word-initial labializacja: o -> ło for content words (>= 4 chars, excluding "od"/"o")
        if (w.length >= 4 && (w.startsWith("o") || w.startsWith("O")) && !w.lowercase().startsWith("od")) {
            w = if (w[0].isUpperCase()) "Ło" + w.substring(1) else "ło" + w.substring(1)
        }

        // Word-final -ch -> -k (except "jestech" & short particles)
        if (w.length >= 4 && w.lowercase().endsWith("ch") && !w.equals("jestech", ignoreCase = true)) {
            w = w.dropLast(2) + "k"
        }

        // Nasal vowel decomposition: word-final ą->om, ę->e; word-medial ą->om/on, ę->em/en
        if (w.endsWith("ą")) {
            w = w.dropLast(1) + "om"
        } else if (w.endsWith("ę")) {
            w = w.dropLast(1) + "e"
        }
        w = w.replace(Regex("ą([bpBP])"), "om$1")
            .replace("ą", "on")
            .replace(Regex("ę([bpBP])"), "em$1")
            .replace("ę", "en")

        return w
    }

    /**
     * Converts Polish-script Góralski displayText into Slovak P2G text exclusively for sk-SK Edge TTS.
     * NEVER expose the output of this function to UI display cards or grammar visualization.
     */
    fun patchGoralskiResidualSibilant(p2gText: String): String = p2gText
        .replace(Regex("ś(?=[bcdfghklmnprstwzłćńťďňšž])"), "s")
        .replace(Regex("Ś(?=[bcdfghklmnprstwzłćńťďňšž])"), "S")
        .replace(Regex("ź(?=[bcdfghklmnprstwzłćńťďňšž])"), "z")
        .replace(Regex("Ź(?=[bcdfghklmnprstwzłćńťďňšž])"), "Z")
        .replace("ś", "s")
        .replace("Ś", "S")
        .replace("ź", "z")
        .replace("Ź", "Z")

    fun goralskiDisplayToSlovakP2g(displayText: String): String {
        if (displayText.isBlank()) return ""
        val wordRegex = Regex("[\\p{L}]+")
        val converted = wordRegex.replace(displayText) { match ->
            transliterateWordToSlovakP2g(match.value)
        }
        return patchGoralskiResidualSibilant(converted)
    }

    private fun transliterateWordToSlovakP2g(word: String): String {
        val sb = StringBuilder()
        val lower = word.lowercase()

        // Rule 1: Standalone Polish preposition "w" MUST stay "v" (never "f" read as "ef")
        if (lower == "w") {
            return if (word[0].isUpperCase()) "V" else "v"
        }

        // Rule 2: Góralski "barz" (< bardzo) has consonant cluster r+z (NOT Polish rz digraph /ʐ/)
        if (lower == "barz") {
            return preserveCase(word, "barz")
        }

        var i = 0
        while (i < lower.length) {
            // Check 4-letter cluster first: świe -> svje (prevents "sjvjeze" 3-syllable collapse!)
            if (i + 3 < lower.length && lower.substring(i, i + 4) == "świe") {
                sb.append("svje")
                i += 4
                continue
            }

            // Check 3-letter clusters: pie -> pje, dzi -> ď/ďi
            if (i + 2 < lower.length && lower.substring(i, i + 3) == "pie") {
                sb.append("pje")
                i += 3
                continue
            }
            if (i + 2 < lower.length && lower.substring(i, i + 3) == "dzi") {
                val followedByVowel = i + 3 < lower.length && lower[i + 3] in "aąeęiouyóáéíú"
                sb.append(if (followedByVowel) "ď" else "ďi")
                i += 3
                continue
            }

            // Check 2-letter clusters in strict priority order
            if (i + 1 < lower.length) {
                val pair = lower.substring(i, i + 2)
                when (pair) {
                    "ch" -> {
                        sb.append("ch")
                        i += 2
                        continue
                    }
                    "rz" -> {
                        val prevChar = if (i > 0) lower[i - 1] else ' '
                        val prevTwo = if (i >= 2) lower.substring(i - 2, i) else ""
                        val voiceless = prevChar in setOf('p', 't', 'k') || prevTwo == "ch"
                        sb.append(if (voiceless) "š" else "ž")
                        i += 2
                        continue
                    }
                    // Pre-consonantal ś/ź MUST NOT emit 'j' (blocks epenthetic "se-je-ve-ze" collapse)
                    "św" -> {
                        sb.append("sv")
                        i += 2
                        continue
                    }
                    "źw" -> {
                        sb.append("zv")
                        i += 2
                        continue
                    }
                    "dź" -> {
                        sb.append("ď")
                        i += 2
                        continue
                    }
                    // Prevent broken "uy" diphthong when ł precedes y (e.g. ciepły -> ťeply)
                    "ły" -> {
                        sb.append("ly")
                        i += 2
                        continue
                    }
                    // Word-initial labialized ło -> uo (e.g. łoko -> uoko)
                    "ło" -> if (i == 0) {
                        sb.append("uo")
                        i += 2
                        continue
                    }
                    "ci" -> {
                        val followedByVowel = i + 2 < lower.length && lower[i + 2] in "aąeęiouyóáéíú"
                        sb.append(if (followedByVowel) "ť" else "ti")
                        i += 2
                        continue
                    }
                    "si" -> {
                        val followedByVowel = i + 2 < lower.length && lower[i + 2] in "aąeęiouyóáéíú"
                        sb.append(if (followedByVowel) "sj" else "si")
                        i += 2
                        continue
                    }
                    "zi" -> {
                        val followedByVowel = i + 2 < lower.length && lower[i + 2] in "aąeęiouyóáéíú"
                        sb.append(if (followedByVowel) "zj" else "zi")
                        i += 2
                        continue
                    }
                    "ni" -> {
                        val followedByVowel = i + 2 < lower.length && lower[i + 2] in "aąeęiouyóáéíú"
                        sb.append(if (followedByVowel) "ň" else "ni")
                        i += 2
                        continue
                    }
                }
            }

            // Single character mapping: ć->ť, ń->ň, ó->u consistently; ś/ź -> s/z (never sj/zj before consonants)
            val ch = lower[i]
            when (ch) {
                'w' -> sb.append("v")
                'ł' -> sb.append(if (i == lower.lastIndex) "u" else "l")
                'ó' -> sb.append("u")
                'ć' -> sb.append("ť")
                'ś' -> sb.append("s")
                'ź' -> sb.append("z")
                'ż' -> sb.append("z")
                'ń' -> sb.append("ň")
                'h' -> sb.append("ch")
                'y' -> sb.append("y")
                'ą' -> {
                    val beforeLabial = i + 1 < lower.length && lower[i + 1] in setOf('b', 'p')
                    sb.append(if (beforeLabial) "om" else "on")
                }
                'ę' -> {
                    val beforeLabial = i + 1 < lower.length && lower[i + 1] in setOf('b', 'p')
                    sb.append(if (beforeLabial) "em" else "en")
                }
                else -> sb.append(ch)
            }
            i++
        }

        val result = sb.toString().replace(Regex("jj+"), "j")
        return if (word.isNotEmpty() && word[0].isUpperCase() && result.isNotEmpty()) {
            result.replaceFirstChar { it.uppercase() }
        } else {
            result
        }
    }

    fun sanitizeSlovakFromDisplay(text: String): String {
        if (text.none { it in FORBIDDEN_SLOVAK_DISPLAY_CHARS }) return text
        return text
            .replace("ľ", "l").replace("Ľ", "L")
            .replace("ô", "ó").replace("Ô", "Ó")
            .replace("ä", "a").replace("Ä", "A")
            .replace("ŕ", "r").replace("Ŕ", "R")
            .replace("ť", "ć").replace("Ť", "Ć")
            .replace("ď", "dź").replace("Ď", "Dź")
            .replace("ž", "rz").replace("Ž", "Rz")
            .replace("š", "s").replace("Š", "S")
            .replace("ň", "ń").replace("Ň", "Ń")
    }

    fun containsForbiddenSlovakDiacritics(text: String): Boolean =
        text.any { it in FORBIDDEN_SLOVAK_DISPLAY_CHARS }

    fun assertNoSlovakDiacriticsInDisplay(displayText: String) {
        val leaked = displayText.filter { it in FORBIDDEN_SLOVAK_DISPLAY_CHARS }
        require(leaked.isEmpty()) {
            "Slovak P2G diacritics leaked into B3 Góralski displayText: '$leaked' in '$displayText'"
        }
    }

    fun generateApproximateIpa(displayText: String): String {
        val cleaned = displayText.trim()
        if (cleaned.isEmpty()) return ""
        val ipa = cleaned.lowercase()
            .replace("rz", "ʐ")
            .replace("ch", "x")
            .replace("ł", "w")
            .replace("ó", "u")
            .replace("ć", "tɕ")
            .replace("ś", "ɕ")
            .replace("ź", "ʑ")
            .replace("ń", "ɲ")
            .replace("w", "v")
            .replace("y", "ɨ")
        return "/ˈ$ipa/"
    }

    private fun preserveCase(source: String, target: String): String {
        if (source.isEmpty() || target.isEmpty()) return target
        return when {
            source.all { it.isUpperCase() } -> target.uppercase()
            source[0].isUpperCase() -> target.replaceFirstChar { it.uppercase() }
            else -> target
        }
    }
}
