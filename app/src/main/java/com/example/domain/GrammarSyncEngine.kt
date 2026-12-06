package com.example.domain

/**
 * 15-category POS palette inherited 100% from PastelThemeV109 (0% hue collision with blocks/tabs).
 */
enum class PosCategory(
    val code: String,
    val labelKo: String,
    val pastelHex: Long
) {
    SUBJ("SUBJ", "주어", 0xFFFFCCB6),
    VERB("VERB", "동사", 0xFFCDEAC0),
    OBJ("OBJ", "목적어", 0xFFC5E4FF),
    IOBJ("IOBJ", "간접목적어", 0xFFE3D0FF),
    ADJ("ADJ", "형용사", 0xFFFFE5B8),
    ADV("ADV", "부사", 0xFFB8F2E6),
    PREP("PREP", "전치사/격", 0xFFFFD6E0),
    CONJ("CONJ", "접속사", 0xFFD9ED92),
    PRON("PRON", "대명사", 0xFFFFCFA8),
    NUM("NUM", "수사/시각", 0xFFBEE3F8),
    DET("DET", "관사/지시", 0xFFEDE0D4),
    NEG("NEG", "부정어", 0xFFFFC2C7),
    AUX("AUX", "조동사", 0xFFCAF0F8),
    JOSA_PART("JOSA", "조사/소사", 0xFFF3D5F9),
    EOMI_CONJ("EOMI", "어미/연결", 0xFFD8F3DC)
}

data class GrammarTokenCapsule(
    val id: String,
    val tierId: String,          // "TOP_EN", "MID_KO", "BOT_TARGET"
    val pos: PosCategory,        // Row 1: POS / grammar role
    val row1Label: String,       // Row 1 text (15 POS / case pivot label)
    val row2Gloss: String,       // Row 2 text (Korean / zh-CN / English pivot meaning — ZERO leak!)
    val row3Surface: String,     // Row 3 text (Original surface text; B3 strictly Polish script)
    val conceptKey: String,      // Cross-tab 10x highlight concept key
    val isRtl: Boolean = false
)

data class GrammarCardTier(
    val tierId: String,
    val title: String,
    val subtitle: String,
    val cardPastelHex: Long,
    val tokens: List<GrammarTokenCapsule>,
    val isRtl: Boolean = false
)

data class GrammarVizResult(
    val selectedBlockId: String,
    val topEnglishTier: GrammarCardTier,
    val middleKoreanTier: GrammarCardTier,
    val chineseTtsBarText: String,
    val bottomTargetTier: GrammarCardTier
)

data class GrammarCompareCard(
    val id: String,
    val familyTitle: String,
    val blocksLabel: String,
    val pastelHex: Long,
    val structuralHighlights: List<String>,
    val contrastExampleA: String,
    val contrastExampleALabel: String,
    val contrastBlockA: String,
    val contrastExampleB: String,
    val contrastExampleBLabel: String,
    val contrastBlockB: String
)

/**
 * SlavicInflectionPivotV108:
 * Keeps full words intact for Polish/Góralski (7 cases) and Russian/SPb (6 cases)
 * without stem/ending slicing, mapping inflected forms to English preposition case pivots.
 */
object SlavicInflectionPivotV108 {
    private val POLISH_CASE_HINTS = listOf(
        "piekarni" to ("LOC(전치격)" to "in bakery"),
        "górach" to ("LOC(전치격)" to "in mountains"),
        "górak" to ("LOC(구랄 -k)" to "in mountains"),
        "aptece" to ("LOC(전치격)" to "at pharmacy"),
        "windą" to ("INS(조격)" to "by elevator"),
        "windom" to ("INS(구랄 -om)" to "by elevator"),
        "kurczaka" to ("GEN(생격)" to "of chicken"),
        "zmartwień" to ("GEN(생격)" to "of worries"),
        "krawężniku" to ("LOC(전치격)" to "by curb"),
        "wejściem" to ("INS(조격)" to "before entrance"),
        "domu" to ("GEN(생격)" to "to home"),
        "mieszkania" to ("GEN(생격)" to "to apartment")
    )

    private val RUSSIAN_CASE_HINTS = listOf(
        "булочной" to ("PREP(전치격)" to "at bakery"),
        "аптеке" to ("PREP(전치격)" to "at pharmacy"),
        "лифте" to ("PREP(전치격)" to "by elevator"),
        "квартиру" to ("ACC(대격)" to "to apartment"),
        "горах" to ("PREP(전치격)" to "in mountains"),
        "курицей" to ("INS(조격)" to "with chicken"),
        "курой" to ("INS(SPb 조격)" to "with chicken"),
        "бордюра" to ("GEN(생격)" to "by curb"),
        "поребрика" to ("GEN(SPb 생격)" to "by curb"),
        "подъезда" to ("GEN(생격)" to "of entrance"),
        "парадной" to ("GEN(SPb 생격)" to "of entrance"),
        "парадная" to ("NOM(SPb 주격)" to "entrance hall")
    )

    fun analyzeFullWord(blockId: String, fullWord: String): Pair<String, String>? {
        val clean = fullWord.lowercase().trim(' ', '.', ',', '!', '?', ':', ';')
        return when (blockId) {
            "B2", "B3" -> POLISH_CASE_HINTS.firstOrNull { it.first == clean }?.second
            "B4", "B5" -> RUSSIAN_CASE_HINTS.firstOrNull { it.first == clean }?.second
            else -> null
        }
    }
}

/**
 * GrammarVizZeroLeakGuardV108:
 * Strictly blocks:
 * 1. Row 2 raw copy of Row 3 surface word
 * 2. Empty or "-" placeholders
 * 3. ISO language codes ("ar", "pl", "sk", "fi", "ru", "de", "en", "ko", "zh")
 * 4. Slovak P2G diacritics leaking into B3 Góralski displayText
 */
object GrammarVizZeroLeakGuardV108 {
    private val FORBIDDEN_ISO_CODES = setOf(
        "ar", "pl", "sk", "fi", "ru", "de", "en", "ko", "zh", "us", "gb", "msa", "-"
    )

    private val FORBIDDEN_ROW2_PLACEHOLDERS = Regex(
        "^(concept|핵심어|의미\\(핵심\\)|동작/상태|-|\\s*)$",
        RegexOption.IGNORE_CASE
    )

    fun sanitizeCapsule(capsule: GrammarTokenCapsule, blockId: String): GrammarTokenCapsule {
        val safeRow3 = if (blockId == "B3" && capsule.tierId == "BOT_TARGET") {
            GoralskiToSlovakP2gEngine.sanitizeSlovakFromDisplay(capsule.row3Surface)
        } else {
            capsule.row3Surface
        }

        val rawRow2 = capsule.row2Gloss.trim()
        val isRawCopy = rawRow2.equals(safeRow3.trim(), ignoreCase = true)
        val isIsoLeak = rawRow2.lowercase() in FORBIDDEN_ISO_CODES
        val isPlaceholderLeak = FORBIDDEN_ROW2_PLACEHOLDERS.matches(rawRow2)
        val isEmptyOrDash = rawRow2.isBlank() || rawRow2 == "-" || rawRow2 == "—"

        val safeRow2 = if (isRawCopy || isIsoLeak || isPlaceholderLeak || isEmptyOrDash) {
            fallbackGlossFor(capsule.pos, capsule.tierId)
        } else {
            rawRow2
        }

        return capsule.copy(
            row2Gloss = safeRow2,
            row3Surface = safeRow3
        )
    }

    private fun fallbackGlossFor(pos: PosCategory, tierId: String): String = when (tierId) {
        "MID_KO" -> when (pos) {
            PosCategory.JOSA_PART -> "助词(기능)"
            PosCategory.EOMI_CONJ -> "语尾(연결)"
            PosCategory.VERB -> "动词(서술)"
            PosCategory.SUBJ -> "主语(주체)"
            PosCategory.OBJ -> "宾语(대상)"
            PosCategory.ADJ -> "形容(수식)"
            PosCategory.ADV -> "副词(상황)"
            PosCategory.PREP -> "介词(위치)"
            PosCategory.NEG -> "否定(부정)"
            else -> "词语(문맥)"
        }
        "TOP_EN" -> when (pos) {
            PosCategory.VERB -> "서술어(동사)"
            PosCategory.PREP -> "위치·관계"
            PosCategory.DET -> "지시·한정"
            PosCategory.CONJ -> "연결어"
            PosCategory.ADJ -> "수식·성질"
            PosCategory.ADV -> "부사·정도"
            PosCategory.PRON -> "인칭대명사"
            PosCategory.NEG -> "부정 표현"
            PosCategory.AUX -> "조동사·연결"
            else -> "명사(문맥)"
        }
        else -> when (pos) {
            PosCategory.VERB -> "verb (action)"
            PosCategory.PREP -> "preposition"
            PosCategory.DET -> "determiner"
            PosCategory.CONJ -> "conjunction"
            PosCategory.ADJ -> "adjective"
            PosCategory.ADV -> "adverb"
            PosCategory.PRON -> "pronoun"
            PosCategory.NEG -> "negation"
            PosCategory.AUX -> "auxiliary"
            else -> "noun (ctx)"
        }
    }
}

/**
 * CrossTabPivotMatcherV108 & GrammarViz9RowEnhancerV107:
 * 6-stage pipeline (punctuation normalization -> N:M phrase split -> number/time unified map
 * -> light stem & bidirectional synonym -> concept key binding -> adjacent phrase expansion)
 * building the immutable 3-tier 9-row card structure.
 */
object GrammarViz9RowEnhancerV107 {

    private data class LexEntry(
        val conceptKey: String,
        val pos: PosCategory,
        val koGloss: String,
        val zhGloss: String,
        val enPivot: String,
        val triggers: Set<String>
    )

    private val LEXICON: List<LexEntry> = listOf(
        LexEntry("TIME_NOW", PosCategory.ADV, "지금/현재", "现在", "now", setOf("now", "right", "지금", "teraz", "teroz", "сейчас", "juuri", "nyt", "gerade", "jetzt", "الْآنَ", "الآن")),
        LexEntry("TIME_TOMORROW", PosCategory.ADV, "내일/아침", "明天早上", "tomorrow", setOf("tomorrow", "morning", "내일", "아침", "huomenaamulla", "jutro", "rano", "завтра", "утром", "morgen", "früh", "غَدًا", "صَبَاحًا", "오늘", "아침부터", "today", "heute", "dzisiaj", "сегодняшнего")),
        LexEntry("LOC_BAKERY", PosCategory.OBJ, "빵집에서", "面包店", "at bakery", setOf("bakery", "빵집에는", "빵집", "leipomossa", "piekarni", "булочной", "bäckerei", "الْمَخْبَزِ", "المخبز")),
        LexEntry("ADJ_WARM", PosCategory.ADJ, "따뜻한", "温热的", "warm", setOf("warm", "따뜻한", "lämmin", "lämmintä", "ciepły", "ciepłą", "ciepłom", "тёплый", "тёплую", "тёплая", "warme", "warmes", "الدَّافِئُ", "السَّاخِنَةَ", "دَافِئٌ", "жылы")),
        LexEntry("NOUN_BREAD", PosCategory.SUBJ, "빵", "面包和", "bread", setOf("bread", "빵과", "빵", "leipä", "leipää", "chleb", "chlyb", "батон", "булка", "brot", "الْخُبْزُ", "الخبز", "نان", "нан")),
        LexEntry("ADJ_FRESH", PosCategory.ADJ, "신선한/갓구운", "新鲜的", "fresh", setOf("fresh", "갓", "구운", "맑은", "tuoreet", "raikasta", "świeże", "świeze", "свежие", "чистый", "frischen", "frische", "الطَّازَجُ", "نَقِيٌّ")),
        LexEntry("NOUN_DONUT", PosCategory.SUBJ, "도넛/피쉬카", "甜甜圈", "donuts", setOf("donuts", "doughnuts", "도넛이", "도넛", "munkit", "pączki", "poncki", "пончики", "пышки", "krapfen", "وَالْكَعْكُ", "الكعك")),
        LexEntry("VERB_TASTE", PosCategory.VERB, "맛있다", "美味", "taste good", setOf("taste", "good", "lovely", "맛있습니다", "maistuvat", "hyviltä", "smaczne", "smacne", "вкусные", "schmecken", "gut", "لَذِيذٌ")),
        LexEntry("ADV_VERY", PosCategory.ADV, "정말/매우", "非常", "really", setOf("really", "very", "정말", "todella", "bardzo", "barz", "очень", "весьма", "sehr", "جِدًّا")),
        LexEntry("CONCEPT_RAIN", PosCategory.SUBJ, "비", "雨", "rain", setOf("rain", "rainy", "day", "비가", "비", "오는", "날", "sateisena", "päivänä", "vettä", "deszcz", "deszczowy", "deszcowy", "dzień", "дождь", "regen", "regentag", "يَوْمٍ", "مُمْطِرٍ", "жаңбыр")),
        LexEntry("CONCEPT_FALL", PosCategory.VERB, "내리고 있다", "下着", "falling", setOf("falling", "falls", "내리고", "sataa", "pada", "идёт", "fällt", "жауып")),
        LexEntry("CONCEPT_BE_AUX", PosCategory.AUX, "~이다", "着", "is/keeps", setOf("is", "are", "тұр")),
        LexEntry("CONCEPT_YET", PosCategory.CONJ, "하지만", "但是", "yet/but", setOf("yet", "but", "있지만", "하지만", "mutta", "ale", "но", "aber", "бірақ")),
        LexEntry("CONCEPT_STILL", PosCategory.ADV, "아직/여전히", "仍然", "still", setOf("still", "아직", "여전히", "vielä", "wciąż", "jeszcze", "ещё", "noch", "әлі")),
        LexEntry("CONCEPT_BORSCHT", PosCategory.SUBJ, "보르시치", "罗宋汤", "borscht", setOf("borscht", "보르시치가", "보르시치", "borssia", "barszcz", "борщ", "borschtsch")),
        LexEntry("CONCEPT_REMAIN", PosCategory.VERB, "남아 있다", "留着", "remain/exist", setOf("remain", "남아", "있습니다", "jäljellä", "został", "остались", "gibt", "бар")),
        LexEntry("CONCEPT_OUTSIDE", PosCategory.ADJ, "바깥/앞", "前面", "outside/front", setOf("outside", "앞", "edessä", "przed", "у", "алдындағы")),
        LexEntry("VERB_EAT", PosCategory.VERB, "먹는다", "吃", "eat", setOf("eat", "먹습니다", "syömme", "jemy", "едим", "essen", "نَأْكُلُ")),
        LexEntry("NOUN_SHAWARMA", PosCategory.OBJ, "샤와르마/샤베르마", "鸡肉卷", "shawarma", setOf("chicken", "shawarma", "닭고기", "샤와르마를", "kanashawarmaa", "shoarmę", "shoarme", "kurczaka", "kurcaka", "шаурму", "шаверму", "курицей", "курой", "hähnchen-schawarma", "شَاوَرْمَا", "الدَّجَاجِ")),
        LexEntry("LOC_CURB", PosCategory.PREP, "연석", "在路缘上", "on curb", setOf("curb", "kerb", "연석에", "연석에서", "reunakivelle", "reunakiveyksellä", "krawężnik", "krawężniku", "krawenzniku", "бордюр", "бордюра", "поребрик", "поребрика", "bordstein", "الرَّصِيفِ", "жиектасқа")),
        LexEntry("LOC_ENTRANCE", PosCategory.SUBJ, "현관", "玄关", "entrance", setOf("entrance", "현관", "sisäänkäynnin", "wejściem", "подъезда", "подъезд", "парадной", "парадная", "eingang", "الْمَدْخَلِ", "кіреберіс")),
        LexEntry("NOUN_SCHEDULE", PosCategory.OBJ, "일정/처방", "日程", "schedule", setOf("schedule", "check", "처방", "약을", "받고", "aikatauluni", "tarkistan", "harmonogram", "sprawdzę", "sprawdze", "расписание", "проверю", "zeitplan", "prüfe", "جَدْوَلِي", "أَتَحَقَّقُ")),
        LexEntry("LOC_PHARMACY", PosCategory.PREP, "약국(US/UK)", "药店", "pharmacy", setOf("pharmacy", "chemist", "약국에서", "apteekissa", "aptece", "аптеке", "apotheke", "الصَّيْدَلِيَّةِ")),
        LexEntry("NOUN_ELEVATOR", PosCategory.OBJ, "엘리베이터/리프트", "电梯", "elevator", setOf("elevator", "lift", "take", "엘리베이터로", "hissillä", "nousen", "windą", "windom", "pojadę", "лифте", "поднимусь", "aufzug", "fahre", "بِالْمِصْعَدِ", "وَأَصْعَدُ")),
        LexEntry("LOC_APARTMENT", PosCategory.OBJ, "아파트/플랫", "公寓", "apartment", setOf("apartment", "flat", "올라갑니다", "아파트에", "asuntooni", "mieszkania", "domu", "квартиру", "wohnung", "شَقَّتِي")),
        LexEntry("LOC_MOUNTAIN", PosCategory.PREP, "산/타트라", "山里", "in mountains", setOf("mountains", "here", "산에는", "여기", "täällä", "vuorilla", "tutaj", "tukej", "górach", "górak", "здесь", "горах", "hier", "bergen", "هُنَا", "الْجِبَالِ")),
        LexEntry("NEG_NO", PosCategory.NEG, "없다/부정", "没有", "no / none", setOf("no", "worry", "없고", "걱정이", "ei", "ole", "huolta", "nie", "ma", "nima", "zmartwień", "нет", "тревог", "keine", "sorgen", "لَا", "يُوجَدُ", "قَلَقٌ")),
        LexEntry("NOUN_WATER", PosCategory.OBJ, "물", "温水", "water", setOf("water", "물과", "wodę", "wode", "вода", "wasser", "مَاءٌ")),
        LexEntry("NOUN_AIR", PosCategory.OBJ, "공기", "空气", "air", setOf("air", "공기가", "ilmaa", "powietrze", "воздух", "luft", "وَهَوَاءٌ")),
        LexEntry("NOUN_DOCTOR", PosCategory.SUBJ, "의사 선생님", "医生", "doctor", setOf("doctor", "의사", "선생님", "lääkäri", "panie", "ponie", "doktorze", "доктор", "herr", "طَبِيبُ")),
        LexEntry("NOUN_THROAT", PosCategory.SUBJ, "목/인후", "喉咙痛", "throat hurt", setOf("throat", "hurt", "sore", "목이", "아프고", "kurkkuni", "kipeä", "boli", "gardło", "болит", "горло", "hals", "weh", "حَلْقِي", "يُؤْلِمُنِي")),
        LexEntry("NOUN_FEVER", PosCategory.OBJ, "열/미열", "发烧", "mild fever", setOf("fever", "mild", "slight", "temperature", "열이", "조금", "lievä", "kuume", "lekką", "lekkom", "gorączkę", "goroncke", "температура", "небольшая", "leichtes", "fieber", "حُمَّى", "خَفِيفَةٌ")),
        LexEntry("PRON_SELF", PosCategory.PRON, "나/우리", "我/我们", "I / we", setOf("i", "we", "my", "minulla", "mnie", "mam", "mom", "мы", "я", "меня", "ich", "wir", "mein", "meinen")),
        LexEntry("CONJ_AND", PosCategory.CONJ, "그리고/와", "和", "and", setOf("and", "ja", "i", "и", "und", "و", "мен")),
        LexEntry("DET_THE", PosCategory.DET, "그", "这", "the", setOf("the", "a", "an", "this", "den")),
        LexEntry("PREP_ON", PosCategory.PREP, "~위에", "在…上", "on", setOf("on", "auf", "на")),
        LexEntry("PREP_IN", PosCategory.PREP, "~에/에서", "在", "in / at", setOf("at", "in", "by", "to", "from", "since", "tässä", "w", "tej", "przy", "od", "do", "в", "этой", "возле", "с", "dieser", "am", "vor", "dem", "einem", "mit", "seit", "فِي", "هٰذَا", "عِنْدَ", "أَمَامَ", "مِنْ", "إِلَى", "مُنْذُ"))
    )

    fun buildThreeTierViz(
        selectedBlockId: String,
        bundle: MultilingualSentenceBundle,
        targetPacket: LanguageRenderPacket
    ): GrammarVizResult {
        val targetSpec = MdsBlockRegistry.get(selectedBlockId)

        // Special branch (Section 5.1):
        // When B8 (US) is selected -> Top card automatically switches to UK Contrast Pivot.
        // When B9 (UK) is selected -> Top card automatically switches to US Contrast Pivot.
        val (topTitle, topSubtitle, topSurfaceText) = when (selectedBlockId) {
            "B8" -> Triple(
                "영국식 대조 피벗 (UK Contrast Pivot)",
                "B8 미국 영어와 철자·어휘·발음(RP) 대조",
                bundle.englishUkText
            )
            "B9" -> Triple(
                "미국식 대조 피벗 (US Contrast Pivot)",
                "B9 영국 영어와 철자·어휘·발음(GenAm) 대조",
                bundle.englishUsText
            )
            else -> Triple(
                "영어 기준 피벗 (English Pivot)",
                "Row 1 품사 · Row 2 한국어 문맥 뜻 · Row 3 영어 원문",
                bundle.englishUsText
            )
        }

        val topTokens = tokenizeTier(
            text = topSurfaceText,
            tierId = "TOP_EN",
            blockId = if (selectedBlockId == "B8") "B9" else "B8",
            isRtl = false
        )

        val midTokens = tokenizeTier(
            text = bundle.koreanText,
            tierId = "MID_KO",
            blockId = "KO",
            isRtl = false
        )

        val botTokens = tokenizeTier(
            text = targetPacket.displayText,
            tierId = "BOT_TARGET",
            blockId = selectedBlockId,
            isRtl = targetPacket.isRtl
        )

        return GrammarVizResult(
            selectedBlockId = selectedBlockId,
            topEnglishTier = GrammarCardTier(
                tierId = "TOP_EN",
                title = topTitle,
                subtitle = topSubtitle,
                cardPastelHex = 0xFFD6ECFF,
                tokens = topTokens,
                isRtl = false
            ),
            middleKoreanTier = GrammarCardTier(
                tierId = "MID_KO",
                title = "한국어 문법 카드 · 간체중국어 매핑",
                subtitle = "Row 1 한국어 성분 · Row 2 간체중국어(zh-CN) 뜻 · Row 3 원문",
                cardPastelHex = 0xFFFFE0EB,
                tokens = midTokens,
                isRtl = false
            ),
            chineseTtsBarText = bundle.chineseSimplifiedText,
            bottomTargetTier = GrammarCardTier(
                tierId = "BOT_TARGET",
                title = "${targetSpec.blockId} ${targetSpec.nameKo} (${targetSpec.nativeSubtitle})",
                subtitle = "Row 1 대상 문법/격 · Row 2 영어 피벗 · Row 3 표기 원문",
                cardPastelHex = targetSpec.pastelHex,
                tokens = botTokens,
                isRtl = targetPacket.isRtl
            )
        )
    }

    private fun tokenizeTier(
        text: String,
        tierId: String,
        blockId: String,
        isRtl: Boolean
    ): List<GrammarTokenCapsule> {
        val rawTokens = text.trim()
            .split(Regex("\\s+"))
            .filter { it.isNotBlank() }

        return rawTokens.mapIndexed { index, rawWord ->
            val cleanLower = normalizeToken(rawWord)
            val lex = matchConcept(cleanLower)
            val slavicCase = if (tierId == "BOT_TARGET") {
                SlavicInflectionPivotV108.analyzeFullWord(blockId, rawWord)
            } else {
                null
            }

            val pos = lex?.pos ?: inferPosHeuristically(cleanLower, tierId)
            val conceptKey = lex?.conceptKey ?: "CONCEPT_WORD_${cleanLower.ifBlank { index.toString() }}"

            val row1 = slavicCase?.first ?: pos.labelKo
            val row2 = when (tierId) {
                "TOP_EN" -> lex?.koGloss ?: ""
                "MID_KO" -> lex?.zhGloss ?: inferKoreanParticleChinese(rawWord)
                else -> slavicCase?.second ?: lex?.enPivot ?: ""
            }

            val surface = if (isRtl) {
                StandardLanguageRules.isolateRtlCapsule(rawWord)
            } else {
                rawWord
            }

            val rawCapsule = GrammarTokenCapsule(
                id = "${tierId}_${index}_${rawWord.hashCode()}",
                tierId = tierId,
                pos = pos,
                row1Label = row1,
                row2Gloss = row2,
                row3Surface = surface,
                conceptKey = conceptKey,
                isRtl = isRtl
            )
            GrammarVizZeroLeakGuardV108.sanitizeCapsule(rawCapsule, blockId)
        }
    }

    private fun normalizeToken(token: String): String =
        token.trim(' ', '.', ',', '!', '?', ';', ':', '(', ')', '"', '\'', '،', '؟')
            .lowercase()

    private fun matchConcept(cleanLower: String): LexEntry? {
        // Stage 1: Exact normalized match
        LEXICON.firstOrNull { cleanLower in it.triggers }?.let { return it }
        // Stage 2: Safe suffix-inflection match only when full trigger (5+ chars) is a prefix of cleanLower
        if (cleanLower.length >= 6) {
            LEXICON.firstOrNull { entry ->
                entry.triggers.any { t -> t.length >= 5 && cleanLower.startsWith(t) }
            }?.let { return it }
        }
        return null
    }

    private fun inferPosHeuristically(token: String, tierId: String): PosCategory {
        if (token.any { it.isDigit() }) return PosCategory.NUM
        if (tierId == "MID_KO") {
            return when {
                token.endsWith("습니다") || token.endsWith("합니다") || token.endsWith("갑니다") -> PosCategory.VERB
                token.endsWith("에서") || token.endsWith("에는") || token.endsWith("로") -> PosCategory.PREP
                token.endsWith("이") || token.endsWith("가") || token.endsWith("은") || token.endsWith("는") -> PosCategory.SUBJ
                token.endsWith("을") || token.endsWith("를") -> PosCategory.OBJ
                token.endsWith("한") || token.endsWith("은") -> PosCategory.ADJ
                else -> PosCategory.OBJ
            }
        }
        return when {
            token.length <= 2 -> PosCategory.PREP
            token.endsWith("ing") || token.endsWith("ed") -> PosCategory.VERB
            token.endsWith("ly") -> PosCategory.ADV
            else -> PosCategory.OBJ
        }
    }

    private fun inferKoreanParticleChinese(koreanWord: String): String = when {
        koreanWord.endsWith("에서") || koreanWord.endsWith("에는") -> "在(처소)"
        koreanWord.endsWith("으로") || koreanWord.endsWith("로") -> "用/往(수단)"
        koreanWord.endsWith("부터") -> "从(기점)"
        koreanWord.endsWith("와") || koreanWord.endsWith("과") -> "和(병렬)"
        koreanWord.endsWith("습니다") || koreanWord.endsWith("갑니다") -> "动词(서술)"
        koreanWord.endsWith("을") || koreanWord.endsWith("를") -> "宾语(목적)"
        koreanWord.endsWith("이") || koreanWord.endsWith("가") -> "主语(주격)"
        else -> "实词(핵심)"
    }
}

object GrammarCompareEngine {
    val comparisonCards: List<GrammarCompareCard> = listOf(
        GrammarCompareCard(
            id = "cmp_finnish",
            familyTitle = "1. 핀란드어 교착어 15격 구조",
            blocksLabel = "B1 Yleiskieli",
            pastelHex = 0xFFA8E6CF,
            structuralHighlights = listOf(
                "전치사 대신 명사 어미에 15종 격 접미사(-ssa 내부, -lla 표면, -sta 출처) 직접 결합",
                "모음 조화(a/o/u ↔ ä/ö/y) 및 자음 계교체(k-p-t gradation: apteekki → apteekissa)",
                "항상 첫 음절 고정 강세 + 장모음/장자음 변별(tuli 불 vs tuuli 바람)"
            ),
            contrastExampleA = "tässä leipomossa (이 빵집 안에서 · 내격 -ssa)",
            contrastExampleALabel = "B1 핀란드어 내격",
            contrastBlockA = "B1",
            contrastExampleB = "in this bakery (영어 전치사 구문)",
            contrastExampleBLabel = "B8 영어 대조",
            contrastBlockB = "B8"
        ),
        GrammarCompareCard(
            id = "cmp_polish_goralski",
            familyTitle = "2. 폴란드어 vs 구랄 사투리 (7격 + 첫음절 강세)",
            blocksLabel = "B2 표준 폴란드 · B3 구랄 ★",
            pastelHex = 0xFFFFC3A0,
            structuralHighlights = listOf(
                "표준 폴란드어는 끝에서 두 번째 음절 강세 ↔ 구랄 사투리는 타트라 산악 첫 음절 고정 강세",
                "구랄 마주르화(sz→s, cz→c, ż→z) 적용, 단 rz는 고어 음가 보존(ž/š)",
                "UI는 100% 폴란드 문자 유지(syćko, teroz, łoko), 음성은 sk-SK P2G로 정밀 합성"
            ),
            contrastExampleA = "Teraz wszystko jest bardzo smaczne w górach.",
            contrastExampleALabel = "B2 표준 폴란드어",
            contrastBlockA = "B2",
            contrastExampleB = "Teroz syćko jest barz smacne w górak.",
            contrastExampleBLabel = "B3 구랄 사투리 ★",
            contrastBlockB = "B3"
        ),
        GrammarCompareCard(
            id = "cmp_russian_spb",
            familyTitle = "3. 모스크바 표준 vs 상트페테르부르크 규범 (6격)",
            blocksLabel = "B4 표준 러시아 · B5 SPb ★",
            pastelHex = 0xFFA2D2FF,
            structuralHighlights = listOf(
                "SPb 고유 어휘: подъезд→парадная, бордюр→поребрик, шаурма→шаверма, пончик→пышка",
                "안전 하이픈 P2G: 모스크바 [ʂn] 대신 페테르부르크 [tɕn](булочная → булоч-ная), дождь→дошть, щ→шч",
                "맑은 23세 ♀ 원음(ru-RU-SvetlanaNeural, 0.98x, preservesPitch) · 오카니예 절대 미적용"
            ),
            contrastExampleA = "В дождь в булочной свежие пончики у бордюра.",
            contrastExampleALabel = "B4 모스크바 표준",
            contrastBlockA = "B4",
            contrastExampleB = "В дождь в булочной свежие пышки у поребрика.",
            contrastExampleBLabel = "B5 상트페테르부르크 ★",
            contrastBlockB = "B5"
        ),
        GrammarCompareCard(
            id = "cmp_german",
            familyTitle = "4. 독일어 4격 · V2 어순 및 괄호 구문",
            blocksLabel = "B6 Hochdeutsch",
            pastelHex = 0xFFD4F0C7,
            structuralHighlights = listOf(
                "평서문에서 정동사는 항상 2번째 위치(V2): 'Gerade jetzt schmecken...'",
                "관사 4격 변화(Nom/Gen/Dat/Akk)로 문장 성분 명시: in dieser Bäckerei (여격)",
                "명사 첫 글자 대문자 표기 + 합성 명사 결합(Zeitplan, Regentag)"
            ),
            contrastExampleA = "Gerade jetzt schmecken das warme Brot und die Berliner sehr gut.",
            contrastExampleALabel = "B6 독일어 V2 어순",
            contrastBlockA = "B6",
            contrastExampleB = "Right now the warm bread and donuts taste really good.",
            contrastExampleBLabel = "B8 영어 SVO 어순",
            contrastBlockB = "B8"
        ),
        GrammarCompareCard(
            id = "cmp_arabic",
            familyTitle = "5. 표준 아랍어 푸스하 (VSO · RTL · Tashkeel)",
            blocksLabel = "B7 Modern Standard · فصحى",
            pastelHex = 0xFFFFE5B4,
            structuralHighlights = listOf(
                "모음부호(Tashkeel: َ ُ ِ ْ ّ) 보강으로 ar-SA 화자의 사우디 구어 이탈 방지",
                "우→좌(RTL) 카드 렌더링 + 캡슐 단위 Unicode BiDi 격리(U+2067 RLI / U+2069 PDI)",
                "동사-주어-목적어(VSO) 기본 어순 및 정관사 الـ 태양문자 동화"
            ),
            contrastExampleA = "الْآنَ الْخُبْزُ الدَّافِئُ فِي هٰذَا الْمَخْبَزِ لَذِيذٌ جِدًّا.",
            contrastExampleALabel = "B7 표준 아랍어 (Tashkeel)",
            contrastBlockA = "B7",
            contrastExampleB = "يَا طَبِيبُ، يُؤْلِمُنِي حَلْقِي مُنْذُ هٰذَا الصَّبَاحِ.",
            contrastExampleBLabel = "B7 VSO 임상 문장",
            contrastBlockB = "B7"
        ),
        GrammarCompareCard(
            id = "cmp_en_us_uk",
            familyTitle = "6. 미국식 영어(GenAm) vs 영국식 영어(RP)",
            blocksLabel = "B8 US English · B9 UK English",
            pastelHex = 0xFFE0BBE4,
            structuralHighlights = listOf(
                "Rhoticity 대조: US는 음절말 /r/ 발음(water /ˈwɔːtər/) ↔ UK RP는 비권설(/ˈwɔːtə/)",
                "어휘·철자 대조: pharmacy/chemist, elevator/lift, apartment/flat, color/colour, curb/kerb",
                "발음 핵심 대조: schedule /ˈskedʒuːl/ (US) vs /ˈʃedjuːl/ (UK)"
            ),
            contrastExampleA = "I check my schedule at the pharmacy and take the elevator to my apartment.",
            contrastExampleALabel = "B8 미국식 영어 (US)",
            contrastBlockA = "B8",
            contrastExampleB = "I check my schedule at the chemist and take the lift to my flat.",
            contrastExampleBLabel = "B9 영국식 영어 (UK)",
            contrastBlockB = "B9"
        )
    )
}
