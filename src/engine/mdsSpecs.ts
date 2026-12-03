export const APP_VERSION = 'V1.00';

export const DEFAULT_EDGE_TTS_WORKER_URL =
  'https://cloudflare-edge-tts.kooy0105.workers.dev/tts';

export type MdsTabId =
  | 'language_engine'
  | 'live_voice'
  | 'grammar_viz'
  | 'grammar_compare'
  | 'review_history'
  | 'edge_export';

export type GenderSlot = 'primary' | 'secondary';
export type BlockFilterMode = 'all' | 'standard' | 'dialect';

export interface MdsTabSpec {
  id: MdsTabId;
  labelKo: string;
  shortLabelKo: string;
  icon: string;
  activePastelHex: string;
}

export const MDS_TABS: MdsTabSpec[] = [
  { id: 'language_engine', labelKo: '언어·사투리 엔진', shortLabelKo: '엔진', icon: '🎛️', activePastelHex: '#FFE4C4' },
  { id: 'live_voice', labelKo: '실시간 음성', shortLabelKo: '음성', icon: '🎙️', activePastelHex: '#C1F0F6' },
  { id: 'grammar_viz', labelKo: '문법 시각화', shortLabelKo: '문법', icon: '🧩', activePastelHex: '#F9D5E5' },
  { id: 'grammar_compare', labelKo: '문법·대조', shortLabelKo: '대조', icon: '⚖️', activePastelHex: '#D5E8D4' },
  { id: 'review_history', labelKo: '복습 기록', shortLabelKo: '복습', icon: '🗂️', activePastelHex: '#E3D5F9' },
  { id: 'edge_export', labelKo: 'Edge·내보내기', shortLabelKo: '내보내기', icon: '📤', activePastelHex: '#D6E6F2' },
];

export interface LanguageBlockSpec {
  id: string;
  nameKo: string;
  nativeSubtitle: string;
  scriptLabel: string;
  pastelHex: string;
  primaryVoice: string;
  secondaryVoice: string;
  primarySymbol: string;
  secondarySymbol: string;
  fallbackLang: string;
  defaultRate: number;
  isDialect: boolean;
  isRtl: boolean;
}

export const AUX_VOICES = {
  koPrimary: 'ko-KR-SunHiNeural',
  koSecondary: 'ko-KR-InJoonNeural',
  zhPrimary: 'zh-CN-XiaoxiaoNeural',
  zhSecondary: 'zh-CN-YunxiNeural',
} as const;

export function assertMonolingualEdgeVoice(voiceId: string): string {
  const clean = voiceId.trim();
  if (!clean) {
    throw new Error('Edge TTS voiceId must not be blank.');
  }
  if (/multilingual/i.test(clean)) {
    throw new Error(`Forbidden MultilingualNeural voice rejected: ${clean}`);
  }
  return clean;
}

export const MDS_BLOCKS: LanguageBlockSpec[] = [
  {
    id: 'B1',
    nameKo: '표준 핀란드어',
    nativeSubtitle: 'Yleiskieli',
    scriptLabel: '핀란드어 라틴',
    pastelHex: '#A8E6CF',
    primaryVoice: 'fi-FI-HarriNeural',
    secondaryVoice: 'fi-FI-NooraNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'fi-FI',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
  },
  {
    id: 'B2',
    nameKo: '표준 폴란드어',
    nativeSubtitle: 'Polszczyzna',
    scriptLabel: '폴란드어 라틴',
    pastelHex: '#FFD1DC',
    primaryVoice: 'pl-PL-ZofiaNeural',
    secondaryVoice: 'pl-PL-MarekNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'pl-PL',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
  },
  {
    id: 'B3',
    nameKo: '구랄 사투리 ★',
    nativeSubtitle: 'Góralska',
    scriptLabel: '폴란드 문자 유지 / sk-SK P2G',
    pastelHex: '#FFC3A0',
    primaryVoice: 'sk-SK-LukasNeural',
    secondaryVoice: 'sk-SK-ViktoriaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'pl-PL',
    defaultRate: 0.97,
    isDialect: true,
    isRtl: false,
  },
  {
    id: 'B4',
    nameKo: '표준 러시아어',
    nativeSubtitle: 'Московская',
    scriptLabel: '러시아어 키릴',
    pastelHex: '#D0C4FF',
    primaryVoice: 'ru-RU-SvetlanaNeural',
    secondaryVoice: 'ru-RU-DmitryNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'ru-RU',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
  },
  {
    id: 'B5',
    nameKo: '상트페테르부르크',
    nativeSubtitle: 'SPb 노르마',
    scriptLabel: '러시아어 키릴 (SPb 어휘)',
    pastelHex: '#A2D2FF',
    primaryVoice: 'ru-RU-DmitryNeural',
    secondaryVoice: 'ru-RU-SvetlanaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'ru-RU',
    defaultRate: 1.07,
    isDialect: true,
    isRtl: false,
  },
  {
    id: 'B6',
    nameKo: '표준 독일어',
    nativeSubtitle: 'Hochdeutsch',
    scriptLabel: '독일어 라틴',
    pastelHex: '#D4F0C7',
    primaryVoice: 'de-DE-ConradNeural',
    secondaryVoice: 'de-DE-KatjaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'de-DE',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
  },
  {
    id: 'B7',
    nameKo: '표준 아랍어',
    nativeSubtitle: 'MSA · فصحى',
    scriptLabel: '아랍 문자 + 모음부호(Tashkeel)',
    pastelHex: '#FFE5B4',
    primaryVoice: 'ar-SA-HamedNeural',
    secondaryVoice: 'ar-SA-ZariyahNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'ar-SA',
    defaultRate: 0.96,
    isDialect: false,
    isRtl: true,
  },
  {
    id: 'B8',
    nameKo: '미국식 영어',
    nativeSubtitle: 'US · GA',
    scriptLabel: '영어 라틴 (US)',
    pastelHex: '#B8E0F6',
    primaryVoice: 'en-US-AndrewNeural',
    secondaryVoice: 'en-US-AvaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'en-US',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
  },
  {
    id: 'B9',
    nameKo: '영국식 영어',
    nativeSubtitle: 'UK · RP',
    scriptLabel: '영어 라틴 (UK)',
    pastelHex: '#E0BBE4',
    primaryVoice: 'en-GB-RyanNeural',
    secondaryVoice: 'en-GB-SoniaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'en-GB',
    defaultRate: 0.98,
    isDialect: false,
    isRtl: false,
  },
];

export function getBlockSpec(blockId: string): LanguageBlockSpec {
  return MDS_BLOCKS.find((b) => b.id === blockId) ?? MDS_BLOCKS[0];
}

export interface MultilingualSentenceBundle {
  id: string;
  titleKo: string;
  categoryTag: string;
  sourceInput: string;
  koreanText: string;
  chineseSimplifiedText: string;
  englishUsText: string;
  englishUkText: string;
  rawBlockTexts: Record<string, string>;
  ipaOverrides: Record<string, string>;
}

export const CATCHPHRASE_BANK: MultilingualSentenceBundle[] = [
  {
    id: 'cp_tatra_bakery',
    titleKo: '구랄 산악 · 페테르부르크 빵집 대조',
    categoryTag: '사투리 핵심',
    sourceInput: '이 빵집의 따뜻한 빵과 신선한 도넛은 정말 맛있습니다.',
    koreanText: '이 빵집의 따뜻한 빵과 신선한 도넛은 정말 맛있습니다.',
    chineseSimplifiedText: '这家面包店的温热面包和新鲜甜甜圈非常美味。',
    englishUsText: 'The warm bread and fresh donuts at this bakery are really delicious.',
    englishUkText: 'The warm bread and fresh doughnuts at this bakery are really lovely.',
    rawBlockTexts: {
      B1: 'Tämän leipomon lämmin leipä ja tuoreet munkit maistuvat todella hyviltä.',
      B2: 'Ciepły chleb i świeże pączki w tej piekarni są bardzo pyszne.',
      B3: 'Ciepły chleb i świeże pączki w tej piekarni są bardzo pyszne.',
      B4: 'Тёплый батон и свежие пончики в этой булочной очень вкусные.',
      B5: 'Тёплый батон и свежие пончики в этой булочной очень вкусные.',
      B6: 'Das warme Brot und die frischen Berliner in dieser Bäckerei sind wirklich lecker.',
      B7: 'الخُبْزُ الدّافِئُ والكَعْكُ الطّازَجُ في هذا المَخْبَزِ لَذيذٌ جِدًّا.',
      B8: 'The warm bread and fresh donuts at this bakery are really delicious.',
      B9: 'The warm bread and fresh doughnuts at this bakery are really lovely.',
    },
    ipaOverrides: {
      B1: '/ˈtæmæn ˈleipomon ˈlæmːin ˈleipæ jɑ ˈtuoreːt ˈmuŋkit ˈmɑistuvɑt ˈtodelːɑ ˈhyviltæ/',
      B2: '/ˈtɕɛpwɨ xlɛp i ˈɕfjɛʐɛ ˈpɔntʂki f tɛj pjɛˈkarɲi sɔw̃ ˈbardzɔ ˈpɨʂnɛ/',
      B3: '/ˈtɕɛpwi xlɨp i ˈsvjɛzɛ ˈpɔntski v tɛj ˈpjɛkarɲi sɔm barz ˈpɨsnɛ/',
      B4: '/ˈtʲɵpɫɨj bɐˈton i ˈsvʲeʐɨjə ˈpontɕɪkʲɪ v ˈɛtəj ˈbuɫəʂnəj ˈotɕɪnʲ ˈfkusnɨjə/',
      B5: '/ˈtʲɵpɫəjə ˈbuɫkə i ˈsvʲeʐɨjə ˈpɨʂkʲi v ˈɛtəj ˈbuɫətɕnəj ˈotɕɪnʲ ˈfkusnɨjə/',
      B6: '/das ˈvaʁmə bʁoːt ʊnt diː ˈfʁɪʃn̩ bɛʁˈliːnɐ ɪn ˈdiːzɐ bɛkəˈʁaɪ̯ zɪnt ˈvɪʁklɪç ˈlɛkɐ/',
      B7: '/alˈxubzu dˈdaːfiʔu walˈkaʕku tˤˈtˤaːzadʒu fiː ˈhaːðaː lˈmaxbazi laˈðiːðun ˈdʒiddan/',
      B8: '/ðə wɔɹm bɹɛd ænd fɹɛʃ ˈdoʊnʌts æt ðɪs ˈbeɪkəɹi ɑɹ ˈɹɪli dɪˈlɪʃəs/',
      B9: '/ðə wɔːm bɹɛd ənd fɹɛʃ ˈdəʊnʌts ət ðɪs ˈbeɪkəɹi ɑː ˈɹɪəli ˈlʌvli/',
    },
  },
  {
    id: 'cp_spb_rain',
    titleKo: '상트페테르부르크 비 · 현관 · 연석',
    categoryTag: 'SPb 정서법',
    sourceInput: '비 오는 날 현관 앞 연석에서 따뜻한 닭고기 샤와르마를 먹습니다.',
    koreanText: '비 오는 날 현관 앞 연석에서 따뜻한 닭고기 샤와르마를 먹습니다.',
    chineseSimplifiedText: '在下雨天，我们在门厅前的路缘石旁吃热腾腾的鸡肉卷。',
    englishUsText: 'On a rainy day we eat warm chicken shawarma by the curb outside the entrance.',
    englishUkText: 'On a rainy day we eat warm chicken shawarma by the kerb outside the entrance.',
    rawBlockTexts: {
      B1: 'Sateisena päivänä syömme lämmintä kanashawarmaa sisäänkäynnin reunakiveyksellä.',
      B2: 'W deszczowy dzień jemy ciepłą shoarmę z kurczaka przy krawężniku przed wejściem.',
      B3: 'W deszczowy dzień jemy ciepłą shoarmę z kurczaka przy krawężniku przed wejściem.',
      B4: 'В дождь мы едим тёплую шаурму с курицей у бордюра возле подъезда.',
      B5: 'В дождь мы едим тёплую шаурму с курицей у бордюра возле подъезда.',
      B6: 'An einem Regentag essen wir warmes Hähnchen-Schawarma am Bordstein vor dem Eingang.',
      B7: 'فِي يَوْمٍ مُمْطِرٍ نَأْكُلُ شَاوَرْمَا الدَّجَاجِ السَّاخِنَةَ عِنْدَ الرَّصِيفِ أَمَامَ الْمَدْخَلِ.',
      B8: 'On a rainy day we eat warm chicken shawarma by the curb outside the entrance.',
      B9: 'On a rainy day we eat warm chicken shawarma by the kerb outside the entrance.',
    },
    ipaOverrides: {
      B4: '/v doɕtʲ mɨ jɪˈdʲim ˈtʲɵpluju ʂəurˈmu s ˈkurʲɪtsəj u bɐrˈdʲurə pɐdˈjezdə/',
      B5: '/v doʂtʲ mɨ jɪˈdʲim ˈtʲɵpluju ʂɐˈvʲermu s ˈkurəj u pɐˈrʲebrʲɪkə pɐˈradnəj/',
      B8: '/ɒn ə ˈɹeɪni deɪ wi iːt wɔɹm ˈtʃɪkɪn ʃəˈwɑɹmə baɪ ðə kɜɹb/',
      B9: '/ɒn ə ˈɹeɪni deɪ wiː iːt wɔːm ˈtʃɪkɪn ʃəˈwɑːmə baɪ ðə kɜːb/',
    },
  },
  {
    id: 'cp_clinic_schedule',
    titleKo: '약국 · 진료 일정 (미·영 대조)',
    categoryTag: '의료·일정',
    sourceInput: '내일 아침 약국에서 처방 약을 받고 엘리베이터로 아파트에 올라갑니다.',
    koreanText: '내일 아침 약국에서 처방 약을 받고 엘리베이터로 아파트에 올라갑니다.',
    chineseSimplifiedText: '明天早上我去药店拿处方药，然后乘电梯回公寓。',
    englishUsText: 'Tomorrow morning I check my schedule at the pharmacy and take the elevator to my apartment.',
    englishUkText: 'Tomorrow morning I check my schedule at the chemist and take the lift to my flat.',
    rawBlockTexts: {
      B1: 'Huomenaamulla tarkistan aikatauluni apteekissa ja nousen hissillä asuntooni.',
      B2: 'Jutro rano sprawdzę harmonogram w aptece i pojadę windą do mieszkania.',
      B3: 'Jutro rano sprawdzę harmonogram w aptece i pojadę windą do mojego domu.',
      B4: 'Завтра утром я проверю расписание в аптеке и поднимусь на лифте в квартиру.',
      B5: 'Завтра утром я проверю расписание в аптеке и поднимусь на лифте через подъезд в квартиру.',
      B6: 'Morgen früh prüfe ich meinen Zeitplan in der Apotheke und fahre mit dem Aufzug in meine Wohnung.',
      B7: 'غَدًا صَبَاحًا أَتَحَقَّقُ مِنْ جَدْوَلِي فِي الصَّيْدَلِيَّةِ وَأَصْعَدُ بِالْمِصْعَدِ إِلَى شَقَّتِي.',
      B8: 'Tomorrow morning I check my schedule at the pharmacy and take the elevator to my apartment.',
      B9: 'Tomorrow morning I check my schedule at the chemist and take the lift to my flat.',
    },
    ipaOverrides: {
      B8: '/ˈskedʒuːl/ · /ˈfɑːrməsi/ · /ˈelɪveɪtər/ · /əˈpɑːrtmənt/ (Rhotic US)',
      B9: '/ˈʃedjuːl/ · /ˈkemɪst/ · /lɪft/ · /flæt/ (Non-rhotic RP)',
    },
  },
  {
    id: 'cp_tatra_mountain',
    titleKo: '타트라 산맥 · 구랄 인사',
    categoryTag: '구랄 방언',
    sourceInput: '지금 여기 산에는 걱정이 없고 따뜻한 물과 맑은 공기가 있습니다.',
    koreanText: '지금 여기 산에는 걱정이 없고 따뜻한 물과 맑은 공기가 있습니다.',
    chineseSimplifiedText: '现在这里山里没有烦恼，只有温水和清新的空气。',
    englishUsText: 'Right here in the mountains there is no worry, only warm water and fresh air.',
    englishUkText: 'Right here in the mountains there is no worry, only warm water and fresh air.',
    rawBlockTexts: {
      B1: 'Täällä vuorilla ei ole huolta, vain lämmintä vettä ja raikasta ilmaa.',
      B2: 'Teraz tutaj w górach nie ma zmartwień, mam tylko ciepłą wodę i świeże powietrze.',
      B3: 'Teraz tutaj w górach nie ma zmartwień, mam tylko ciepłą wodę i świeże powietrze.',
      B4: 'Сейчас здесь в горах нет тревог, только тёплая вода и чистый воздух.',
      B5: 'Сейчас здесь в горах нет тревог, только тёплая вода, гречка и чистый воздух.',
      B6: 'Jetzt hier in den Bergen gibt es keine Sorgen, nur warmes Wasser und frische Luft.',
      B7: 'الْآنَ هُنَا فِي الْجِبَالِ لَا يُوجَدُ قَلَقٌ، فَقَطْ مَاءٌ دَافِئٌ وَهَوَاءٌ نَقِيٌّ.',
      B8: 'Right here in the mountains there is no worry, only warm water and fresh air.',
      B9: 'Right here in the mountains there is no worry, only warm water and fresh air.',
    },
    ipaOverrides: {
      B3: '/ˈtɛrɔs ˈtukɛj v ˈɡurak ˈɲima ˈzmartfjɛɲ mɔm ˈtɨlkɔ ˈtɕɛpwɔm ˈvɔdɛ/',
      B8: '/ˈwɔːtər/ · /ɛr/ (Rhotic GenAm)',
      B9: '/ˈwɔːtə/ · /eə/ (Non-rhotic RP)',
    },
  },
  {
    id: 'cp_medical_checkup',
    titleKo: '병원 진료 · 증상 설명',
    categoryTag: '임상 회화',
    sourceInput: '의사 선생님, 오늘 아침부터 목이 아프고 열이 조금 있습니다.',
    koreanText: '의사 선생님, 오늘 아침부터 목이 아프고 열이 조금 있습니다.',
    chineseSimplifiedText: '医生，从今天早上开始我喉咙痛，还有一点发烧。',
    englishUsText: 'Doctor, my throat has hurt since this morning and I have a mild fever.',
    englishUkText: 'Doctor, my throat has been sore since this morning and I have a slight temperature.',
    rawBlockTexts: {
      B1: 'Lääkäri, kurkkuni on ollut kipeä tästä aamusta asti ja minulla on lievä kuume.',
      B2: 'Panie doktorze, od dzisiaj rana boli mnie gardło i mam lekką gorączkę.',
      B3: 'Panie doktorze, od dzisiaj rana boli mnie gardło i mam lekką gorączkę.',
      B4: 'Доктор, с сегодняшнего утра у меня болит горло и небольшая температура.',
      B5: 'Доктор, с сегодняшнего утра у меня болит горло, очень скучно и небольшая температура.',
      B6: 'Herr Doktor, seit heute Morgen tut mein Hals weh und ich habe leichtes Fieber.',
      B7: 'يَا طَبِيبُ، يُؤْلِمُنِي حَلْقِي مُنْذُ هٰذَا الصَّبَاحِ وَلَدَيَّ حُمَّى خَفِيفَةٌ.',
      B8: 'Doctor, my throat has hurt since this morning and I have a mild fever.',
      B9: 'Doctor, my throat has been sore since this morning and I have a slight temperature.',
    },
    ipaOverrides: {},
  },
];

export interface RenderedBlockPacket {
  spec: LanguageBlockSpec;
  displayText: string;
  edgeTtsInputText: string;
  ipaText: string;
  voice: string;
  playbackRate: number;
}

export interface ReviewHistoryEntry {
  id: string;
  timestampMs: number;
  bundle: MultilingualSentenceBundle;
  selectedBlockId: string;
  previewText: string;
}

export interface FavoriteWordEntry {
  id: string;
  createdAtMs: number;
  blockId: string;
  word: string;
  meaning: string;
  posLabel: string;
  posPastelHex: string;
  edgeTtsText: string;
  voice: string;
  playbackRate: number;
}

export interface LiveTranscriptEntry {
  id: string;
  timestampMs: number;
  transcript: string;
  targetBlockId: string;
  translatedDisplay: string;
}
