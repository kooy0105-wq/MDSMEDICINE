package com.example.domain

/**
 * Pure Kotlin B5 1920s Classical Saint Petersburg Russian P2G engine (zero Android API dependencies).
 *
 * - Stage 1 (Display): 1920s Petersburg regional lexicon + gender agreement + classic register (нынче, весьма, точно).
 * - Stage 2 (TTS-only P2G): Safe hyphen bypass (ч-н, never illegal Cyrillic soft-sign clusters), hardened geminates (жж/зж),
 *   дождь->дошть, classical 2-stage щ->шч, and crisp phrasing pauses.
 * - Strictly forbids northern dialect okan'ye (оканье).
 * - Stage 3: Pure young female native voice ru-RU-SvetlanaNeural (0.98x, pitch 1.0f, zero voice aging).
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

    // Stage 2: Edge-TTS-safe hyphen bypass (zero forbidden soft-sign clusters, covers all 6 cases, never shown in UI)
    private val SPB_TTS_ORTHOEPY_PATCHES: List<Pair<Regex, String>> = listOf(
        Regex("булочн", RegexOption.IGNORE_CASE) to "булоч-н",
        Regex("прачечн", RegexOption.IGNORE_CASE) to "прачеч-н",
        Regex("пышечн", RegexOption.IGNORE_CASE) to "пышеч-н",
        Regex("коричнев", RegexOption.IGNORE_CASE) to "корич-нев",
        Regex("яичниц", RegexOption.IGNORE_CASE) to "яич-ниц",
        Regex("скворечн", RegexOption.IGNORE_CASE) to "сквореч-н",
        Regex("горчичн", RegexOption.IGNORE_CASE) to "горчич-н",
        Regex("сливочн", RegexOption.IGNORE_CASE) to "сливоч-н",
        Regex("молочн", RegexOption.IGNORE_CASE) to "молоч-н",
        Regex("скучн", RegexOption.IGNORE_CASE) to "скуч-н",
        Regex("порядочн", RegexOption.IGNORE_CASE) to "порядоч-н",
        Regex("копеечн", RegexOption.IGNORE_CASE) to "копееч-н",
        Regex("точн", RegexOption.IGNORE_CASE) to "точ-н",
        Regex("конечн", RegexOption.IGNORE_CASE) to "конеч-н",
        // жж / зж hard geminate [ʐː]
        Regex("дрожжи", RegexOption.IGNORE_CASE) to "дрож-жы",
        Regex("позже", RegexOption.IGNORE_CASE) to "пож-жэ",
        Regex("вожжи", RegexOption.IGNORE_CASE) to "вож-жы",
        Regex("приезжать", RegexOption.IGNORE_CASE) to "приез-жать",
        Regex("визжать", RegexOption.IGNORE_CASE) to "виз-жать",
        // дождь / дожди hardening
        cyrillicWord("дождь") to "дошть",
        cyrillicWord("дожди") to "дож-ди",
        cyrillicWord("дождя") to "дож-дя",
        cyrillicWord("дождём") to "дож-дём"
    )

    private val CLASSIC_1920_LEXICAL_PAIRS: List<Pair<Regex, String>> = listOf(
        cyrillicWord("сейчас") to "нынче",
        cyrillicWord("очень") to "весьма",
        cyrillicWord("словно") to "точно",
        cyrillicWord("обязательно") to "непременно"
    )

    // Authentic Saint Petersburg Ekan'ye (Эканье) P2G lexicon (TTS-only, never exposed in UI)
    private val AUTHENTIC_EKANYE_PAIRS: List<Pair<Regex, String>> = listOf(
        cyrillicWord("весьма") to "вьэсьма",
        cyrillicWord("сейчас") to "сьэйчас",
        cyrillicWord("всегда") to "фсьэгда",
        cyrillicWord("теперь") to "тьэперь",
        cyrillicWord("весна") to "вьэсна",
        cyrillicWord("весной") to "вьэсной",
        cyrillicWord("леса") to "льэса",
        cyrillicWord("река") to "рьэка",
        cyrillicWord("земля") to "зьэмля",
        cyrillicWord("тепло") to "тьэпло",
        cyrillicWord("сегодня") to "сьэгодня",
        cyrillicWord("вчера") to "фчьэра",
        cyrillicWord("сестра") to "сьэстра",
        cyrillicWord("бежать") to "бьэжать",
        cyrillicWord("непременно") to "ньэпрьэмьэнно",
        cyrillicWord("Петербург") to "Пьэтьэрбург",
        cyrillicWord("Петербурге") to "Пьэтьэрбурге",
        cyrillicWord("переулок") to "пьэрьэулок",
        cyrillicWord("свежие") to "свежые",
        cyrillicWord("пятно") to "пьэтно",
        cyrillicWord("часы") to "чьэсы",
        cyrillicWord("тяжёлый") to "тьэжёлый",
        cyrillicWord("ряды") to "рьэды",
        cyrillicWord("жена") to "жэна",
        cyrillicWord("желать") to "жэлать",
        cyrillicWord("шестой") to "шэстой",
        cyrillicWord("цена") to "цэна",
        cyrillicWord("ценить") to "цэнить",
        cyrillicWord("ешчё") to "йэшчё",
        cyrillicWord("ещё") to "йэщё",
        cyrillicWord("его") to "йэво",
        cyrillicWord("её") to "йэё",
        cyrillicWord("единый") to "йэдиный"
    )

    /**
     * Stage 1: Applies 1920s Petersburg lexicon with automatic grammatical gender agreement
     * (e.g., тёплый батон -> тёплая булка, чёрная водолазка -> чёрный бадлон).
     */
    fun applySpbLexiconDisplay(standardRussian: String, classic1920: Boolean = true): String {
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
        if (classic1920) {
            for ((regex, replacement) in CLASSIC_1920_LEXICAL_PAIRS) {
                out = regex.replace(out) { match ->
                    preserveCase(match.value, replacement)
                }
            }
        }
        return out
    }

    /**
     * Stage 2: Converts SPb displayText into Edge TTS safe hyphen-patched input text.
     * Never expose to UI display cards. Never applies northern okan'ye.
     */
    fun toSpbEdgeTtsInput(
        spbDisplayText: String,
        classicLeningradShchEnabled: Boolean = true,
        classic1920Cadence: Boolean = true,
        authenticEkanyeEnabled: Boolean = true
    ): String {
        if (spbDisplayText.isBlank()) return ""
        var tts = spbDisplayText
        for ((regex, replacement) in SPB_TTS_ORTHOEPY_PATCHES) {
            tts = regex.replace(tts) { match ->
                preserveCase(match.value, replacement)
            }
        }
        if (classicLeningradShchEnabled) {
            tts = tts.replace("Щ", "Шч").replace("щ", "шч")
        }
        if (classic1920Cadence) {
            tts = Regex("^(Нынче|Сейчас|Тихим\\s+утром|У\\s+парадной)\\s+(?![,.:;!?—])", RegexOption.IGNORE_CASE).replace(tts, "$1, ")
            tts = Regex("(?<!,)\\s+(весьма\\s+[А-ЯЁа-яё]+)", RegexOption.IGNORE_CASE).replace(tts, ", $1")
            tts = Regex(",\\s+(но\\s+)", RegexOption.IGNORE_CASE).replace(tts, " — $1")
        } else {
            tts = Regex("(булоч-ной|парадной)\\s+(?=[А-ЯЁа-яё])").replace(tts, "$1 — ")
        }
        if (authenticEkanyeEnabled) {
            for ((regex, replacement) in AUTHENTIC_EKANYE_PAIRS) {
                tts = regex.replace(tts) { match ->
                    preserveCase(match.value, replacement)
                }
            }
        }
        return tts.replace(Regex("\u0447\u044c\u043d", RegexOption.IGNORE_CASE), "ч-н")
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
