package com.example.domain

/**
 * Standard rules for B1 Finnish, B2 Polish, B4 Russian, B6 German,
 * B7 Arabic MSA (with Tashkeel reinforcement + BiDi isolation),
 * B8 US English and B9 UK English spelling/lexical contrast.
 */
object StandardLanguageRules {

    const val UNICODE_RLI = "\u2067"
    const val UNICODE_PDI = "\u2069"

    private val US_TO_UK_MAP = listOf(
        Regex("\\bcolor\\b", RegexOption.IGNORE_CASE) to "colour",
        Regex("\\bfavor\\b", RegexOption.IGNORE_CASE) to "favour",
        Regex("\\bflavor\\b", RegexOption.IGNORE_CASE) to "flavour",
        Regex("\\belevator\\b", RegexOption.IGNORE_CASE) to "lift",
        Regex("\\bapartment\\b", RegexOption.IGNORE_CASE) to "flat",
        Regex("\\bsidewalk\\b", RegexOption.IGNORE_CASE) to "pavement",
        Regex("\\bsubway\\b", RegexOption.IGNORE_CASE) to "underground",
        Regex("\\bvacation\\b", RegexOption.IGNORE_CASE) to "holiday",
        Regex("\\bpharmacy\\b", RegexOption.IGNORE_CASE) to "chemist",
        Regex("\\bcenter\\b", RegexOption.IGNORE_CASE) to "centre",
        Regex("\\btheater\\b", RegexOption.IGNORE_CASE) to "theatre",
        Regex("\\borganize\\b", RegexOption.IGNORE_CASE) to "organise",
        Regex("\\brealize\\b", RegexOption.IGNORE_CASE) to "realise",
        Regex("\\bcheck\\b", RegexOption.IGNORE_CASE) to "cheque"
    )

    private val UK_TO_US_MAP = listOf(
        Regex("\\bcolour\\b", RegexOption.IGNORE_CASE) to "color",
        Regex("\\bfavour\\b", RegexOption.IGNORE_CASE) to "favor",
        Regex("\\bflavour\\b", RegexOption.IGNORE_CASE) to "flavor",
        Regex("\\blift\\b", RegexOption.IGNORE_CASE) to "elevator",
        Regex("\\bflat\\b", RegexOption.IGNORE_CASE) to "apartment",
        Regex("\\bpavement\\b", RegexOption.IGNORE_CASE) to "sidewalk",
        Regex("\\bunderground\\b", RegexOption.IGNORE_CASE) to "subway",
        Regex("\\bholiday\\b", RegexOption.IGNORE_CASE) to "vacation",
        Regex("\\bchemist\\b", RegexOption.IGNORE_CASE) to "pharmacy",
        Regex("\\bcentre\\b", RegexOption.IGNORE_CASE) to "center",
        Regex("\\btheatre\\b", RegexOption.IGNORE_CASE) to "theater",
        Regex("\\borganise\\b", RegexOption.IGNORE_CASE) to "organize",
        Regex("\\brealise\\b", RegexOption.IGNORE_CASE) to "realize"
    )

    // Common Arabic MSA Tashkeel reinforcement so ar-SA voices stay strictly in Fus'ha
    private val ARABIC_TASHKEEL_REINFORCEMENT = mapOf(
        "مرحبا" to "مَرْحَبًا",
        "شكرا" to "شُكْرًا",
        "اليوم" to "الْيَوْمَ",
        "الطقس" to "الطَّقْسُ",
        "جميل" to "جَمِيلٌ",
        "جدا" to "جِدًّا",
        "الدواء" to "الدَّوَاءُ",
        "المستشفى" to "الْمُسْتَشْفَى",
        "الطبيب" to "الطَّبِيبُ",
        "ماء" to "مَاءٌ",
        "أين" to "أَيْنَ",
        "كيف" to "كَيْفَ",
        "حالك" to "حَالُكَ",
        "صباح" to "صَبَاحُ",
        "الخير" to "الْخَيْرِ",
        "أريد" to "أُرِيدُ",
        "قهوة" to "قَهْوَةً",
        "ساخنة" to "سَاخِنَةً",
        "الجبال" to "الْجِبَالُ",
        "الخبز" to "الْخُبْزُ",
        "طازج" to "طَازَجٌ",
        "في" to "فِي",
        "هذا" to "هٰذَا",
        "المخبز" to "الْمَخْبَزِ"
    )

    fun toUkEnglish(usText: String): String {
        var out = usText
        for ((regex, uk) in US_TO_UK_MAP) {
            out = regex.replace(out) { m -> preserveCase(m.value, uk) }
        }
        return out
    }

    fun toUsEnglish(ukText: String): String {
        var out = ukText
        for ((regex, us) in UK_TO_US_MAP) {
            out = regex.replace(out) { m -> preserveCase(m.value, us) }
        }
        return out
    }

    // B6 Standard German (Hochdeutsch): replace southern/Austrian regionalisms with standard terms
    private val GERMAN_HOCHDEUTSCH_MAP = listOf(
        Regex("\\bKrapfen\\b") to "Berliner",
        Regex("\\bSemmel\\b") to "Brötchen",
        Regex("\\bSemmeln\\b") to "Brötchen",
        Regex("\\bServus\\b") to "Hallo"
    )

    // B7 Arabic MSA: fix Alif + Fathatan (\u0627\u064B) -> Fathatan + Alif (\u064B\u0627)
    // Eliminates ar-SA-HamedNeural trailing "jiddan-na" syllable bug on جِدّاً
    private val ARABIC_ALIF_FATHATAN_REGEX = Regex("([\\u0621-\\u064A]\\u0651?)\\u0627\\u064B")

    // B4 Standard Moscow Russian [ʂn] orthoepy contrast P2G (TTS-only, UI preserves булочной)
    private val MOSCOW_SHN_P2G_RULES = listOf(
        Regex("булочн", RegexOption.IGNORE_CASE) to "булошн",
        Regex("прачечн", RegexOption.IGNORE_CASE) to "прачешн",
        Regex("скучн", RegexOption.IGNORE_CASE) to "скушн",
        Regex("конечн", RegexOption.IGNORE_CASE) to "конешн",
        Regex("яичниц", RegexOption.IGNORE_CASE) to "яишниц",
        Regex("скворечн", RegexOption.IGNORE_CASE) to "скворешн",
        Regex("горчичн", RegexOption.IGNORE_CASE) to "горчишн",
        Regex("пустячн", RegexOption.IGNORE_CASE) to "пустяшн",
        Regex("нарочн", RegexOption.IGNORE_CASE) to "нарошн",
        Regex("(?<!\\p{L})дождь(?!\\p{L})", RegexOption.IGNORE_CASE) to "дощь"
    )

    fun toMoscowStandardEdgeTtsInput(standardRussian: String): String {
        if (standardRussian.isBlank()) return ""
        var out = standardRussian.trim()
        for ((regex, rep) in MOSCOW_SHN_P2G_RULES) {
            out = regex.replace(out) { m -> preserveCase(m.value, rep) }
        }
        return out
    }

    fun refineStandardGermanHochdeutsch(germanText: String): String {
        if (germanText.isBlank()) return ""
        var out = germanText.trim()
        for ((regex, standard) in GERMAN_HOCHDEUTSCH_MAP) {
            out = regex.replace(out, standard)
        }
        return out
    }

    fun normalizeArabicTashkeelOrder(arabicText: String): String {
        if (arabicText.isBlank()) return ""
        return ARABIC_ALIF_FATHATAN_REGEX.replace(arabicText.trim(), "$1\u064B\u0627")
    }

    fun reinforceArabicMsaTashkeel(arabicText: String): String {
        if (arabicText.isBlank()) return ""
        val normalized = normalizeArabicTashkeelOrder(arabicText)
        val hasTashkeel = normalized.any { it in '\u064B'..'\u0652' }
        if (hasTashkeel) return normalized
        return normalized.split(" ").joinToString(" ") { token ->
            val punct = token.takeLastWhile { it in ".,!?؟،" }
            val core = token.dropLast(punct.length)
            val vocalized = ARABIC_TASHKEEL_REINFORCEMENT[core] ?: core
            vocalized + punct
        }
    }

    fun toArabicEdgeTtsInput(vocalizedArabic: String): String {
        if (vocalizedArabic.isBlank()) return ""
        return vocalizedArabic
            .replace(Regex("\u062C\u0650?\u062F(?:\u0651\u064B|\u064B\u0651|\u0651|\u064B)?\u0627\u064B?"), "جِدَّنْ")
            .replace(Regex("دائِمًا|دائِماً|دائمًا|دائماً"), "دائِمَنْ")
            .replace(Regex("شُكْرًا|شُكْراً|شكرًا|شكراً"), "شُكْرَنْ")
            .replace(Regex("أَيْضًا|أَيْضاً|أيضًا|أيضاً"), "أَيْضَنْ")
            .replace(Regex("\u062D\u064E?\u0642(?:\u0651\u064B|\u064B\u0651|\u0651|\u064B)?\u0627\u064B?"), "حَقَّنْ")
            .replace(Regex("كَثِيرًا|كَثِيراً|كثيرًا|كثيراً"), "كَثِيرَنْ")
            .replace(Regex("([\\u0621-\\u064A])(?:\\u0651\\u064B|\\u064B\\u0651)\\u0627(?=\\s*[.!?؟،]?(\\s|$))"), "$1\u064E\u0651\u0646\u0652")
            .replace(Regex("([\\u0621-\\u064A])\\u064B\\u0627(?=\\s*[.!?؟،]?(\\s|$))"), "$1\u064E\u0646\u0652")
    }

    fun isolateRtlCapsule(text: String): String = "$UNICODE_RLI$text$UNICODE_PDI"

    fun buildEnglishContrastIpa(text: String, isUk: Boolean): String {
        val lower = text.lowercase()
        val notes = mutableListOf<String>()
        if ("schedule" in lower) {
            notes.add(if (isUk) "/ˈʃedjuːl/" else "/ˈskedʒuːl/")
        }
        if ("water" in lower) {
            notes.add(if (isUk) "/ˈwɔːtə/" else "/ˈwɔːtər/")
        }
        if ("better" in lower) {
            notes.add(if (isUk) "/ˈbetə/" else "/ˈbeɾər/")
        }
        if ("pharmacy" in lower || "chemist" in lower) {
            notes.add(if (isUk) "/ˈkemɪst/" else "/ˈfɑːrməsi/")
        }
        val rhoticity = if (isUk) "Non-rhotic RP" else "Rhotic GenAm /r/"
        return if (notes.isNotEmpty()) "${notes.joinToString(" · ")} ($rhoticity)" else "[$rhoticity]"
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
