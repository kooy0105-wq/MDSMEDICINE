package com.example.domain

data class MultilingualSentenceBundle(
    val id: String,
    val titleKo: String,
    val categoryTag: String,
    val sourceInput: String,
    val koreanText: String,
    val chineseSimplifiedText: String,
    val englishUsText: String,
    val englishUkText: String,
    val rawBlockTexts: Map<String, String>,
    val ipaOverrides: Map<String, String> = emptyMap(),
    val conceptGlossMap: Map<String, ConceptGlossEntry> = emptyMap()
)

data class ConceptGlossEntry(
    val conceptKey: String,
    val pos: PosCategory,
    val koMeaning: String,
    val zhMeaning: String,
    val enPivot: String
)

/**
 * Curated 9-block Catchphrase & Offline Base Dictionary Bank.
 * Covers Góralski Tatra dialect, Saint Petersburg lexicon/orthoepy, Arabic MSA with Tashkeel,
 * US vs UK English contrast, Finnish 15-case, Polish 7-case, Russian 6-case, and German V2.
 */
object DialectCatchphraseEngine {

    val bank: List<MultilingualSentenceBundle> = listOf(
        MultilingualSentenceBundle(
            id = "cp_tatra_bakery",
            titleKo = "구랄 산악 · 페테르부르크 빵집 대조",
            categoryTag = "사투리 핵심",
            sourceInput = "지금 이 빵집에는 따뜻한 빵과 갓 구운 도넛이 정말 맛있습니다.",
            koreanText = "지금 이 빵집에는 따뜻한 빵과 갓 구운 도넛이 정말 맛있습니다.",
            chineseSimplifiedText = "现在这家面包店的温热面包和刚烤好的甜甜圈非常美味。",
            englishUsText = "Right now the warm bread and fresh donuts at this bakery taste really good.",
            englishUkText = "Right now the warm bread and fresh doughnuts at this bakery taste really lovely.",
            rawBlockTexts = mapOf(
                "B1" to "Juuri nyt lämmin leipä ja tuoreet munkit tässä leipomossa maistuvat todella hyviltä.",
                "B2" to "Teraz w tej piekarni wszystko jest bardzo smaczne, ciepły chleb i świeże pączki.",
                "B3" to "Teraz w tej piekarni wszystko jest bardzo smaczne, ciepły chleb i świeże pączki.",
                "B4" to "Сейчас в этой булочной тёплый батон и свежие пончики очень вкусные.",
                "B5" to "Сейчас в этой булочной тёплый батон и свежие пончики очень вкусные.",
                "B6" to "Gerade jetzt schmecken das warme Brot und die frischen Berliner in dieser Bäckerei sehr gut.",
                "B7" to "الآنَ الخُبْزُ الدّافِئُ والكَعْكُ الطّازَجُ في هذا المَخْبَزِ لَذيذٌ جِدًّا.",
                "B8" to "Right now the warm bread and fresh donuts at this bakery taste really good.",
                "B9" to "Right now the warm bread and fresh doughnuts at this bakery taste really lovely."
            ),
            ipaOverrides = mapOf(
                "B1" to "/ˈjuːri nyt ˈlæmmin ˈleipæ jɑ ˈtuoreːt ˈmuŋkit ˈtæssæ ˈleipomosːɑ ˈmɑistuvɑt ˈtodellɑ ˈhyviltæ/",
                "B2" to "/ˈtɛras f tɛj pjɛˈkarɲi ˈfʂɨstkɔ jɛst ˈbardzɔ ˈsmatʂnɛ ˈtɕɛpwɨ xlɛp i ˈɕfjɛʐɛ ˈpɔntʂkʲi/",
                "B3" to "/ˈtɛrɔs v tɛj ˈpjɛkarɲi ˈsɨtɕkɔ jɛst barz ˈsmatsnɛ ˈtɕɛpwɨ xlɨp i ˈɕfjɛzɛ ˈpɔntskʲi/",
                "B4" to "/sʲɪjˈtɕas v ˈɛtəj ˈbuɫəʂnəj ˈtʲɵpɫɨj bɐˈton i ˈsvʲeʐɨjə ˈpontɕɪkʲɪ ˈotɕɪnʲ ˈfkusnɨjə/",
                "B5" to "/sʲɪjˈtɕas v ˈɛtəj ˈbuɫətɕnəj ˈtʲɵpɫəjə ˈbuɫkə i ˈsvʲeʐɨjə ˈpɨʂkʲi ˈotɕɪnʲ ˈfkusnɨjə/",
                "B6" to "/ɡəˈʁaːdə jɛt͡st ˈʃmɛkn̩ das ˈvaʁmə bʁoːt ʊnt diː ˈfʁɪʃn̩ bɛʁˈliːnɐ ɪn ˈdiːzɐ bɛkəˈʁaɪ̯ zeːɐ̯ ɡuːt/",
                "B7" to "/ʔalˈʔaːna lˈxubzu dˈdaːfiʔu walˈkaʕku tˤˈtˤaːzadʒu fiː ˈhaːðaː lˈmaxbazi laˈðiːðun ˈdʒiddan/",
                "B8" to "/ɹaɪt naʊ ðə wɔɹm bɹɛd ænd fɹɛʃ ˈdoʊnʌts æt ðɪs ˈbeɪkəɹi teɪst ˈɹɪli ɡʊd/",
                "B9" to "/ɹaɪt naʊ ðə wɔːm bɹɛd ənd fɹɛʃ ˈdəʊnʌts ət ðɪs ˈbeɪkəɹi teɪst ˈɹɪəli ˈlʌvli/"
            )
        ),
        MultilingualSentenceBundle(
            id = "cp_spb_rain",
            titleKo = "상트페테르부르크 비 · 현관 · 연석",
            categoryTag = "SPb 정서법",
            sourceInput = "비 오는 날 현관 앞 연석에서 따뜻한 닭고기 샤와르마를 먹습니다.",
            koreanText = "비 오는 날 현관 앞 연석에서 따뜻한 닭고기 샤와르마를 먹습니다.",
            chineseSimplifiedText = "在下雨天，我们在门厅前的路缘石旁吃热腾腾的鸡肉卷。",
            englishUsText = "On a rainy day we eat warm chicken shawarma by the curb outside the entrance.",
            englishUkText = "On a rainy day we eat warm chicken shawarma by the kerb outside the entrance.",
            rawBlockTexts = mapOf(
                "B1" to "Sateisena päivänä syömme lämmintä kanashawarmaa sisäänkäynnin reunakiveyksellä.",
                "B2" to "W deszczowy dzień jemy ciepłą shoarmę z kurczaka przy krawężniku przed wejściem.",
                "B3" to "W deszczowy dzień jemy ciepłą shoarmę z kurczaka przy krawężniku przed wejściem.",
                "B4" to "В дождь мы едим тёплую шаурму с курицей у бордюра возле подъезда.",
                "B5" to "В дождь мы едим тёплую шаурму с курицей у бордюра возле подъезда.",
                "B6" to "An einem Regentag essen wir warmes Hähnchen-Schawarma am Bordstein vor dem Eingang.",
                "B7" to "فِي يَوْمٍ مُمْطِرٍ نَأْكُلُ شَاوَرْمَا الدَّجَاجِ السَّاخِنَةَ عِنْدَ الرَّصِيفِ أَمَامَ الْمَدْخَلِ.",
                "B8" to "On a rainy day we eat warm chicken shawarma by the curb outside the entrance.",
                "B9" to "On a rainy day we eat warm chicken shawarma by the kerb outside the entrance."
            ),
            ipaOverrides = mapOf(
                "B4" to "/v doɕtʲ mɨ jɪˈdʲim ˈtʲɵpluju ʂəurˈmu s ˈkurʲɪtsəj u bɐrˈdʲurə pɐdˈjezdə/",
                "B5" to "/v doʂtʲ mɨ jɪˈdʲim ˈtʲɵpluju ʂɐˈvʲermu s ˈkurəj u pɐˈrʲebrʲɪkə pɐˈradnəj/",
                "B8" to "/ɒn ə ˈreɪni deɪ wi iːt wɔːrm ˈtʃɪkɪn ʃəˈwɑːrmə baɪ ðə kɜːrb/",
                "B9" to "/ɒn ə ˈreɪni deɪ wiː iːt wɔːm ˈtʃɪkɪn ʃəˈwɑːmə baɪ ðə kɜːb/"
            )
        ),
        MultilingualSentenceBundle(
            id = "cp_clinic_schedule",
            titleKo = "약국 · 진료 일정 (미·영 대조)",
            categoryTag = "의료·일정",
            sourceInput = "내일 아침 약국에서 처방 약을 받고 엘리베이터로 아파트에 올라갑니다.",
            koreanText = "내일 아침 약국에서 처방 약을 받고 엘리베이터로 아파트에 올라갑니다.",
            chineseSimplifiedText = "明天早上我去药店拿处方药，然后乘电梯回公寓。",
            englishUsText = "Tomorrow morning I check my schedule at the pharmacy and take the elevator to my apartment.",
            englishUkText = "Tomorrow morning I check my schedule at the chemist and take the lift to my flat.",
            rawBlockTexts = mapOf(
                "B1" to "Huomenaamulla tarkistan aikatauluni apteekissa ja nousen hissillä asuntooni.",
                "B2" to "Jutro rano sprawdzę harmonogram w aptece i pojadę windą do mieszkania.",
                "B3" to "Jutro rano sprawdzę harmonogram w aptece i pojadę windą do mojego domu.",
                "B4" to "Завтра утром я проверю расписание в аптеке и поднимусь на лифте в квартиру.",
                "B5" to "Завтра утром я проверю расписание в аптеке и поднимусь на лифте через подъезд в квартиру.",
                "B6" to "Morgen früh prüfe ich meinen Zeitplan in der Apotheke und fahre mit dem Aufzug in meine Wohnung.",
                "B7" to "غَدًا صَبَاحًا أَتَحَقَّقُ مِنْ جَدْوَلِي فِي الصَّيْدَلِيَّةِ وَأَصْعَدُ بِالْمِصْعَدِ إِلَى شَقَّتِي.",
                "B8" to "Tomorrow morning I check my schedule at the pharmacy and take the elevator to my apartment.",
                "B9" to "Tomorrow morning I check my schedule at the chemist and take the lift to my flat."
            ),
            ipaOverrides = mapOf(
                "B8" to "/ˈskedʒuːl/ · /ˈfɑːrməsi/ · /ˈelɪveɪtər/ · /əˈpɑːrtmənt/ (Rhotic US)",
                "B9" to "/ˈʃedjuːl/ · /ˈkemɪst/ · /lɪft/ · /flæt/ (Non-rhotic RP)"
            )
        ),
        MultilingualSentenceBundle(
            id = "cp_tatra_mountain",
            titleKo = "타트라 산맥 · 구랄 인사",
            categoryTag = "구랄 방언",
            sourceInput = "지금 여기 산에는 걱정이 없고 따뜻한 물과 맑은 공기가 있습니다.",
            koreanText = "지금 여기 산에는 걱정이 없고 따뜻한 물과 맑은 공기가 있습니다.",
            chineseSimplifiedText = "现在这里山里没有烦恼，只有温水和清新的空气。",
            englishUsText = "Right here in the mountains there is no worry, only warm water and fresh air.",
            englishUkText = "Right here in the mountains there is no worry, only warm water and fresh air.",
            rawBlockTexts = mapOf(
                "B1" to "Täällä vuorilla ei ole huolta, vain lämmintä vettä ja raikasta ilmaa.",
                "B2" to "Teraz tutaj w górach nie ma zmartwień, mam tylko ciepłą wodę i świeże powietrze.",
                "B3" to "Teraz tutaj w górach nie ma zmartwień, mam tylko ciepłą wodę i świeże powietrze.",
                "B4" to "Сейчас здесь в горах нет тревог, только тёплая вода и чистый воздух.",
                "B5" to "Сейчас здесь в горах нет тревог, только тёплая вода, гречка и чистый воздух.",
                "B6" to "Jetzt hier in den Bergen gibt es keine Sorgen, nur warmes Wasser und frische Luft.",
                "B7" to "الْآنَ هُنَا فِي الْجِبَالِ لَا يُوجَدُ قَلَقٌ، فَقَطْ مَاءٌ دَافِئٌ وَهَوَاءٌ نَقِيٌّ.",
                "B8" to "Right here in the mountains there is no worry, only warm water and fresh air.",
                "B9" to "Right here in the mountains there is no worry, only warm water and fresh air."
            ),
            ipaOverrides = mapOf(
                "B3" to "/ˈtɛrɔs ˈtukɛj v ˈɡurak ˈɲima ˈzmartfjɛɲ mɔm ˈtɨlkɔ ˈt͡ɕɛpwɔm ˈvɔdɛ/",
                "B8" to "/ˈwɔːtər/ · /ɛr/ (Rhotic GenAm)",
                "B9" to "/ˈwɔːtə/ · /eə/ (Non-rhotic RP)"
            )
        ),
        MultilingualSentenceBundle(
            id = "cp_medical_checkup",
            titleKo = "병원 진료 · 증상 설명",
            categoryTag = "임상 회화",
            sourceInput = "의사 선생님, 오늘 아침부터 목이 아프고 열이 조금 있습니다.",
            koreanText = "의사 선생님, 오늘 아침부터 목이 아프고 열이 조금 있습니다.",
            chineseSimplifiedText = "医生，从今天早上开始我喉咙痛，还有一点发烧。",
            englishUsText = "Doctor, my throat has hurt since this morning and I have a mild fever.",
            englishUkText = "Doctor, my throat has been sore since this morning and I have a slight temperature.",
            rawBlockTexts = mapOf(
                "B1" to "Lääkäri, kurkkuni on ollut kipeä tästä aamusta asti ja minulla on lievä kuume.",
                "B2" to "Panie doktorze, od dzisiaj rana boli mnie gardło i mam lekką gorączkę.",
                "B3" to "Panie doktorze, od dzisiaj rana boli mnie gardło i mam lekką gorączkę.",
                "B4" to "Доктор, с сегодняшнего утра у меня болит горло и небольшая температура.",
                "B5" to "Доктор, с сегодняшнего утра у меня болит горло, очень скучно и небольшая температура.",
                "B6" to "Herr Doktor, seit heute Morgen tut mein Hals weh und ich habe leichtes Fieber.",
                "B7" to "يَا طَبِيبُ، يُؤْلِمُنِي حَلْقِي مُنْذُ هٰذَا الصَّبَاحِ وَلَدَيَّ حُمَّى خَفِيفَةٌ.",
                "B8" to "Doctor, my throat has hurt since this morning and I have a mild fever.",
                "B9" to "Doctor, my throat has been sore since this morning and I have a slight temperature."
            )
        )
    )

    fun defaultBundle(): MultilingualSentenceBundle = bank.first()

    fun findBestOfflineMatch(query: String): MultilingualSentenceBundle? {
        val norm = query.trim().lowercase()
        if (norm.isEmpty()) return bank.first()
        return bank.firstOrNull { bundle ->
            bundle.sourceInput.lowercase() == norm ||
                bundle.koreanText.lowercase() == norm ||
                bundle.englishUsText.lowercase() == norm ||
                bundle.englishUkText.lowercase() == norm ||
                bundle.titleKo.lowercase().contains(norm)
        }
    }
}
