export const APP_VERSION = 'V1.01';
export const APP_VERSION_CODE = 101;

export const DEFAULT_EDGE_TTS_WORKER_URL =
  'https://cloudflare-edge-tts.kooy0105.workers.dev/tts';

export type MdsTabId =
  | 'language_engine'
  | 'live_voice'
  | 'grammar_viz'
  | 'grammar_compare'
  | 'review_history'
  | 'edge_export';

export type BlockId =
  | 'B1' | 'B2' | 'B3' | 'B4'
  | 'B5' | 'B6' | 'B7' | 'B8'
  | 'B9' | 'B10' | 'B11' | 'B12'
  | 'B13' | 'B14' | 'B15' | 'B16';

export type GenderSlot = 'primary' | 'secondary';
export type BlockFilterMode = 'all' | 'standard' | 'dialect_regional' | 'classical_p2g';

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
  id: BlockId;
  order: number;
  nameKo: string;
  nativeSubtitle: string;
  deckTitle: string;
  deckSubtitle: string;
  scriptLabel: string;
  group: Exclude<BlockFilterMode, 'all'>;
  regionFamily: 'uralic' | 'slavic' | 'germanic' | 'semitic' | 'indic' | 'romance' | 'turkic';
  pastelHex: string;
  primaryVoice: string;
  secondaryVoice: string;
  primarySymbol: string;
  secondarySymbol: string;
  fallbackLang: string;
  defaultRate: number;
  isDialect: boolean;
  isRtl: boolean;
  fullWordInflection: boolean;
  usesP2gEngine: boolean;
  p2gBadgeText?: string;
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
    throw new Error(`Forbidden Multilingual voice rejected: ${clean}`);
  }
  return clean;
}

export const MDS_BLOCKS: LanguageBlockSpec[] = [
  // ── ROW 1 (B1 ~ B4) ──
  {
    id: 'B1',
    order: 1,
    nameKo: '표준 핀란드어',
    nativeSubtitle: 'Yleiskieli',
    deckTitle: '핀란드어',
    deckSubtitle: 'Yleiskieli',
    scriptLabel: '핀란드어 라틴',
    group: 'standard',
    regionFamily: 'uralic',
    pastelHex: '#A8E6CF',
    primaryVoice: 'fi-FI-HarriNeural',
    secondaryVoice: 'fi-FI-NooraNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'fi-FI',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
  },
  {
    id: 'B2',
    order: 2,
    nameKo: '표준 폴란드어',
    nativeSubtitle: 'Polszczyzna',
    deckTitle: '폴란드어',
    deckSubtitle: 'Polszczyzna',
    scriptLabel: '폴란드어 라틴',
    group: 'standard',
    regionFamily: 'slavic',
    pastelHex: '#FFD1DC',
    primaryVoice: 'pl-PL-ZofiaNeural',
    secondaryVoice: 'pl-PL-MarekNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'pl-PL',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
    fullWordInflection: true,
    usesP2gEngine: false,
  },
  {
    id: 'B3',
    order: 3,
    nameKo: '구랄 사투리 ★',
    nativeSubtitle: 'Góralska',
    deckTitle: '구랄사투리★',
    deckSubtitle: 'Góralska',
    scriptLabel: '폴란드 문자 유지 / sk-SK P2G',
    group: 'dialect_regional',
    regionFamily: 'slavic',
    pastelHex: '#FFC3A0',
    primaryVoice: 'sk-SK-LukasNeural',
    secondaryVoice: 'sk-SK-ViktoriaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'pl-PL',
    defaultRate: 0.97,
    isDialect: true,
    isRtl: false,
    fullWordInflection: true,
    usesP2gEngine: true,
    p2gBadgeText: '폴란드 표기 → sk-SK P2G',
  },
  {
    id: 'B4',
    order: 4,
    nameKo: '표준 러시아어 (모스크바)',
    nativeSubtitle: 'Московская · Иканье [ʂn]',
    deckTitle: '러시아어',
    deckSubtitle: 'Московская',
    scriptLabel: '러시아어 키릴 (모스크바 [ʂn] P2G)',
    group: 'standard',
    regionFamily: 'slavic',
    pastelHex: '#D0C4FF',
    primaryVoice: 'ru-RU-SvetlanaNeural',
    secondaryVoice: 'ru-RU-DmitryNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'ru-RU',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
    fullWordInflection: true,
    usesP2gEngine: true,
    p2gBadgeText: '모스크바 이까니예 + [ʂn] P2G',
  },

  // ── ROW 2 (B5 ~ B8) ──
  {
    id: 'B5',
    order: 5,
    nameKo: '상트페테르부르크 ★ (정통 에까니예)',
    nativeSubtitle: 'Петербургская · Эканье [tɕn]',
    deckTitle: 'SPb 에까니예★',
    deckSubtitle: 'Эканье · 23세♀',
    scriptLabel: 'SPb 정통 에까니예 (23세 ♀ 원음)',
    group: 'dialect_regional',
    regionFamily: 'slavic',
    pastelHex: '#A2D2FF',
    primaryVoice: 'ru-RU-SvetlanaNeural',
    secondaryVoice: 'ru-RU-DmitryNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'ru-RU',
    defaultRate: 0.98,
    isDialect: true,
    isRtl: false,
    fullWordInflection: true,
    usesP2gEngine: true,
    p2gBadgeText: '정통 에까니예(ьэ/йэ) · ч-н · шч · 23세 ♀ 원음',
  },
  {
    id: 'B6',
    order: 6,
    nameKo: '표준 독일어',
    nativeSubtitle: 'Hochdeutsch',
    deckTitle: '독일어',
    deckSubtitle: 'Hochdeutsch',
    scriptLabel: '독일어 라틴',
    group: 'standard',
    regionFamily: 'germanic',
    pastelHex: '#D4F0C7',
    primaryVoice: 'de-DE-ConradNeural',
    secondaryVoice: 'de-DE-KatjaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'de-DE',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
  },
  {
    id: 'B7',
    order: 7,
    nameKo: '표준 아랍어',
    nativeSubtitle: 'MSA · فصحى',
    deckTitle: '표준아랍어',
    deckSubtitle: 'MSA · فصحى',
    scriptLabel: '아랍 문자 + 모음부호(Tashkeel)',
    group: 'standard',
    regionFamily: 'semitic',
    pastelHex: '#FFE5B4',
    primaryVoice: 'ar-SA-HamedNeural',
    secondaryVoice: 'ar-SA-ZariyahNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'ar-SA',
    defaultRate: 0.96,
    isDialect: false,
    isRtl: true,
    fullWordInflection: false,
    usesP2gEngine: true,
    p2gBadgeText: 'Tashkeel · جِدَّنْ 문말 P2G',
  },
  {
    id: 'B8',
    order: 8,
    nameKo: '미국식 영어',
    nativeSubtitle: 'US (GA)',
    deckTitle: '미국영어',
    deckSubtitle: 'US (GA)',
    scriptLabel: '영어 라틴 (US)',
    group: 'standard',
    regionFamily: 'germanic',
    pastelHex: '#B8E0F6',
    primaryVoice: 'en-US-AndrewNeural',
    secondaryVoice: 'en-US-AvaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'en-US',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
  },

  // ── ROW 3 (B9 ~ B12) ──
  {
    id: 'B9',
    order: 9,
    nameKo: '영국식 영어',
    nativeSubtitle: 'UK (RP)',
    deckTitle: '영국영어',
    deckSubtitle: 'UK (RP)',
    scriptLabel: '영어 라틴 (UK)',
    group: 'standard',
    regionFamily: 'germanic',
    pastelHex: '#E0BBE4',
    primaryVoice: 'en-GB-RyanNeural',
    secondaryVoice: 'en-GB-SoniaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'en-GB',
    defaultRate: 0.98,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
  },
  {
    id: 'B10',
    order: 10,
    nameKo: '산스크리트어 ★',
    nativeSubtitle: 'संस्कृतम्',
    deckTitle: '산스크리트★',
    deckSubtitle: 'संस्कृतम्',
    scriptLabel: '데바나가리 유지 / kn-IN P2G',
    group: 'classical_p2g',
    regionFamily: 'indic',
    pastelHex: '#FFDCA8',
    primaryVoice: 'kn-IN-GaganNeural',
    secondaryVoice: 'kn-IN-SapnaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'hi-IN',
    defaultRate: 0.93,
    isDialect: false,
    isRtl: false,
    fullWordInflection: true,
    usesP2gEngine: true,
    p2gBadgeText: '데바나가리 → 칸나다(+0x0380) 슈와보존',
  },
  {
    id: 'B11',
    order: 11,
    nameKo: '라틴어 ★',
    nativeSubtitle: 'Latina',
    deckTitle: '라틴어★',
    deckSubtitle: 'Latina',
    scriptLabel: '라틴 문자 유지 / it-IT P2G',
    group: 'classical_p2g',
    regionFamily: 'romance',
    pastelHex: '#F4C2C2',
    primaryVoice: 'it-IT-DiegoNeural',
    secondaryVoice: 'it-IT-ElsaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'it-IT',
    defaultRate: 0.95,
    isDialect: false,
    isRtl: false,
    fullWordInflection: true,
    usesP2gEngine: true,
    p2gBadgeText: '고전/교회 토글 · sùnt 보호 it-IT P2G',
  },
  {
    id: 'B12',
    order: 12,
    nameKo: '표준 프랑스어',
    nativeSubtitle: 'Français',
    deckTitle: '프랑스어',
    deckSubtitle: 'Français',
    scriptLabel: '프랑스어 라틴',
    group: 'standard',
    regionFamily: 'romance',
    pastelHex: '#C7CEEA',
    primaryVoice: 'fr-FR-HenriNeural',
    secondaryVoice: 'fr-FR-DeniseNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'fr-FR',
    defaultRate: 0.98,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
  },

  // ── ROW 4 (B13 ~ B16) ──
  {
    id: 'B13',
    order: 13,
    nameKo: '카스티야 스페인어',
    nativeSubtitle: 'ES Castilla',
    deckTitle: '카스티야어',
    deckSubtitle: 'ES (Castilla)',
    scriptLabel: '스페인어 라틴 (ES)',
    group: 'standard',
    regionFamily: 'romance',
    pastelHex: '#FFDFBA',
    primaryVoice: 'es-ES-AlvaroNeural',
    secondaryVoice: 'es-ES-ElviraNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'es-ES',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
  },
  {
    id: 'B14',
    order: 14,
    nameKo: '아르헨티나어',
    nativeSubtitle: 'AR Voseo',
    deckTitle: '아르헨티나',
    deckSubtitle: 'AR (Voseo)',
    scriptLabel: '리오플라텐세 스페인어',
    group: 'dialect_regional',
    regionFamily: 'romance',
    pastelHex: '#BEE9E8',
    primaryVoice: 'es-AR-TomasNeural',
    secondaryVoice: 'es-AR-ElenaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'es-AR',
    defaultRate: 1.0,
    isDialect: true,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: true,
    p2gBadgeText: '리오플라텐세 Voseo · 어휘 보정',
  },
  {
    id: 'B15',
    order: 15,
    nameKo: '브라질 포르투갈어',
    nativeSubtitle: 'PT-BR',
    deckTitle: '브라질어',
    deckSubtitle: 'PT-BR',
    scriptLabel: '포르투갈어 라틴 (BR)',
    group: 'standard',
    regionFamily: 'romance',
    pastelHex: '#CAFFBF',
    primaryVoice: 'pt-BR-AntonioNeural',
    secondaryVoice: 'pt-BR-FranciscaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'pt-BR',
    defaultRate: 1.0,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
  },
  {
    id: 'B16',
    order: 16,
    nameKo: '카자흐스탄어',
    nativeSubtitle: 'Қазақ тілі',
    deckTitle: '카자흐어',
    deckSubtitle: 'Қазақ тілі',
    scriptLabel: '카자흐어 키릴',
    group: 'standard',
    regionFamily: 'turkic',
    pastelHex: '#B5E2FA',
    primaryVoice: 'kk-KZ-DauletNeural',
    secondaryVoice: 'kk-KZ-AigulNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'kk-KZ',
    defaultRate: 0.98,
    isDialect: false,
    isRtl: false,
    fullWordInflection: false,
    usesP2gEngine: false,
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
    id: 'bakery',
    titleKo: '대표 예문 1: 따뜻한 빵집과 도넛',
    categoryTag: '16블록 핵심',
    sourceInput: '지금 이 빵집에는 따뜻한 빵과 갓 구운 도넛이 정말 맛있습니다.',
    koreanText: '지금 이 빵집에는 따뜻한 빵과 갓 구운 도넛이 정말 맛있습니다.',
    chineseSimplifiedText: '现在这家面包店里温热的面包和新鲜的甜甜圈真的非常好吃。',
    englishUsText: 'Right now the warm bread and fresh donuts at this bakery taste really good.',
    englishUkText: 'Right now the warm bread and fresh doughnuts at this bakery taste really lovely.',
    rawBlockTexts: {
      B1: 'Juuri nyt lämmin leipä ja tuoreet munkit tässä leipomossa maistuvat todella hyviltä.',
      B2: 'Teraz w tej piekarni wszystko jest bardzo smaczne, ciepły chleb i świeże pączki.',
      B3: 'Teraz w tej piekarni wszystko jest bardzo smaczne, ciepły chleb i świeże pączki.',
      B4: 'Сейчас в этой булочной тёплый батон и свежие пончики очень вкусные.',
      B5: 'Сейчас в этой булочной тёплый батон и свежие пончики очень вкусные.',
      B6: 'Gerade jetzt schmecken das warme Brot und die frischen Berliner in dieser Bäckerei sehr gut.',
      B7: 'الآنَ الخُبْزُ الدّافِئُ والكَعْكُ الطّازَجُ في هذا المَخْبَزِ لَذيذٌ جِدًّا.',
      B8: 'Right now the warm bread and fresh donuts at this bakery taste really good.',
      B9: 'Right now the warm bread and fresh doughnuts at this bakery taste really lovely.',
      B10: 'अधुना अस्मिन् आपणे उष्णा रोटिका नवं मोदकं च अतीव स्वादु अस्ति।',
      B11: 'Nunc in hoc pistorio panis calidus et crustula recentia valde dulcia sunt.',
      B12: 'En ce moment, le pain chaud et les beignets frais de cette boulangerie sont vraiment délicieux.',
      B13: 'Ahora mismo el pan caliente y las rosquillas recién hechas de esta panadería están buenísimas.',
      B14: 'Ahora mismo el pan calentito y las facturas recién salidas de esta panadería están riquísimas.',
      B15: 'Agora mesmo o pão quentinho e os sonhos fresquinhos desta padaria estão deliciosos.',
      B16: 'Дәл қазір осы наубайханадағы жылы нан мен жаңа піскен бауырсақтар өте дәмді.',
    },
    ipaOverrides: {
      B1: '/ˈjuːri nyt ˈlæmmin ˈleipæ jɑ ˈtuoreːt ˈmuŋkit ˈtæssæ ˈleipomosːɑ ˈmɑistuvɑt ˈtodellɑ ˈhyviltæ/',
      B2: '/ˈtɛras f tɛj pjɛˈkarɲi ˈfʂɨstkɔ jɛst ˈbardzɔ ˈsmatʂnɛ ˈtɕɛpwɨ xlɛp i ˈɕfjɛʐɛ ˈpɔntʂkʲi/',
      B3: '/ˈtɛrɔs v tɛj ˈpjɛkarɲi ˈsɨtɕkɔ jɛst barz ˈsmatsnɛ ˈtɕɛpwɨ xlɨp i ˈɕfjɛzɛ ˈpɔntskʲi/',
      B4: '/sʲɪjˈtɕas v ˈɛtəj ˈbuɫəʂnəj ˈtʲɵpɫɨj bɐˈton i ˈsvʲeʐɨjə ˈpontɕɪkʲɪ ˈotɕɪnʲ ˈfkusnɨjə/',
      B5: '/ˈnɨnʲtɕe | v ˈɛtəj ˈbuɫətɕnəj ˈtʲɵpɫəjə ˈbuɫkə i ˈsvʲeʐɨje ˈpɨʂkʲi | vʲesʲˈma ˈfkusnɨje ↘/ [SPb 정통 에까니예 · 23세 ♀ 원음 · 0.98x]',
      B6: '/ɡəˈʁaːdə jɛt͡st ˈʃmɛkn̩ das ˈvaʁmə bʁoːt ʊnt diː ˈfʁɪʃn̩ bɛʁˈliːnɐ ɪn ˈdiːzɐ bɛkəˈʁaɪ̯ zeːɐ̯ ɡuːt/',
      B7: '/ʔalˈʔaːna lˈxubzu dˈdaːfiʔu walˈkaʕku tˤˈtˤaːzadʒu fiː ˈhaːðaː lˈmaxbazi laˈðiːðun ˈdʒiddan/',
      B8: '/ɹaɪt naʊ ðə wɔɹm bɹɛd ænd fɹɛʃ ˈdoʊnʌts æt ðɪs ˈbeɪkəɹi teɪst ˈɹɪli ɡʊd/',
      B9: '/ɹaɪt naʊ ðə wɔːm bɹɛd ənd fɹɛʃ ˈdəʊnʌts ət ðɪs ˈbeɪkəɹi teɪst ˈɹɪəli ˈlʌvli/',
      B10: '/ɐdʱʊˈnɑː ɐsˈmɪn ɑːpɐˈɳeː ˈʊʂɳɑː roːʈɪˈkɑː ˈnɐʋɐm moːdɐˈkɐm tɕɐ ɐˈtiːʋɐ sʋɑːˈdʊ ˈɐstɪ/',
      B11: '/nʊŋk ɪn hoːk pɪsˈtoːrioː ˈpaːnɪs ˈkalɪdʊs ɛt ˈkrʊstʊla rɛˈkɛntia ˈwaldɛ ˈdʊlkia sʊnt/',
      B12: '/ɑ̃ sə mɔ.mɑ̃ lə pɛ̃ ʃo e le bɛ.ɲɛ fʁɛ də sɛt bu.lɑ̃ʒ.ʁi sɔ̃ vʁɛ.mɑ̃ de.li.sjø/',
      B13: '/aˈoɾa ˈmizmo el paŋ kaˈljente i laz rosˈkiʎaz reˈθjen ˈetʃaz ðe ˈesta panaðeˈɾia esˈtam bweˈnisimas/',
      B14: '/aˈoɾa ˈmizmo el paŋ kalenˈtito i las fakˈtuɾas reˈsjen saˈliðaz ðe ˈesta panaðeˈɾia esˈtan riˈkisimas/',
      B15: '/aˈɡɔɾɐ ˈmezmu u pɐ̃w̃ kẽˈtʃĩɲu i us ˈsõɲus fɾesˈkĩɲus ˈdɛstɐ padaˈɾiɐ isˈtɐ̃w̃ delisiˈɔzus/',
      B16: '/dæl qɑˈzɪr woˈsə nɑwbɑjxɑnɑdɑˈʁə ʒəˈlə nɑn mʲen ʒɑˈŋɑ pɪsˈkʲen bɑwərsɑqˈtɑr wøˈtʲe dæmˈdɪ/',
    },
  },
  {
    id: 'spb_rain_1920',
    titleKo: '대표 예문 2: 1920 SPb 빗속 현관·연석',
    categoryTag: '1920 SPb 검증',
    sourceInput: '현관 앞 연석에 비가 내리고 있지만, 아직 따뜻한 빵과 보르시치가 남아 있습니다.',
    koreanText: '현관 앞 연석에 비가 내리고 있지만, 아직 따뜻한 빵과 보르시치가 남아 있습니다.',
    chineseSimplifiedText: '门厅前的路缘正下着雨，但依然还有温热的面包和罗宋汤。',
    englishUsText: 'Rain is falling on the curb outside the entrance, yet warm bread and borscht still remain.',
    englishUkText: 'Rain is falling on the kerb outside the entrance, yet warm bread and borscht still remain.',
    rawBlockTexts: {
      B1: 'Sisäänkäynnin edessä reunakivelle sataa vettä, mutta lämmintä leipää ja borssia on vielä jäljellä.',
      B2: 'Przed wejściem na krawężnik pada deszcz, ale wciąż został ciepły chleb i barszcz.',
      B3: 'Przed wejściem na krawężnik pada deszcz, ale jeszcze został ciepły chleb i barszcz.',
      B4: 'У подъезда на бордюр идёт дождь, но ещё остались тёплый батон и борщ.',
      B5: 'У подъезда на бордюр идёт дождь, но ещё остались тёплый батон и борщ.',
      B6: 'Am Eingang fällt Regen auf den Bordstein, aber es gibt noch warmes Brot und Borschtsch.',
      B7: 'يَنْزِلُ المَطَرُ على الرَّصيفِ أَمامَ المَدْخَلِ، وَلَكِنْ لا يَزالُ هُناكَ خُبْزٌ دافِئٌ جِدًّا.',
      B8: 'Rain is falling on the curb outside the entrance, yet warm bread and borscht still remain.',
      B9: 'Rain is falling on the kerb outside the entrance, yet warm bread and borscht still remain.',
      B10: 'द्वारस्य पुरतः वृष्टिः पतति तथापि उष्णा रोटिका अद्यापि अवशिष्टा अस्ति।',
      B11: 'Pluvia ante ianuam cadit, sed adhuc panis calidus et ius calidum manent.',
      B12: 'La pluie tombe sur le trottoir devant l’entrée, mais il reste encore du pain chaud et du bortsch.',
      B13: 'Está lloviendo sobre el bordillo frente a la entrada, pero aún quedan pan caliente y borsch.',
      B14: 'Está lloviendo sobre el cordón frente a la entrada, pero todavía quedan pan calentito y borsch.',
      B15: 'Está chovendo na calçada em frente à entrada, mas ainda há pão quentinho e borscht.',
      B16: 'Кіреберіс алдындағы жиектасқа жаңбыр жауып тұр, бірақ жылы нан мен борщ әлі бар.',
    },
    ipaOverrides: {
      B1: '/ˈsisæːnˌkæynːin ˈedesːæ ˈreunɑˌkivelːe ˈsɑtɑː ˈvetːæ ˈmutːɑ ˈlæmːintæ ˈleipæː jɑ ˈborsːiɑ on ˈvielæ ˈjæljelːæ/',
      B2: '/pʂɛt ˈvɛjɕtɕɛm na kraˈvɛ̃ʐɲik ˈpada dɛʂtʂ ˈalɛ ftɕɔ̃ʂ ˈzɔstaw ˈtɕɛpwɨ xlɛp i barʂtʂ/',
      B3: '/pʂɛt ˈvɛjɕtɕɛm na ˈkravɛnʐɲik ˈpadɔ dɛsts ˈalɛ ˈjɛstsɛ ˈzɔstɔw ˈtɕɛpwɨ xlɨp i barsts/',
      B4: '/ʊ pɐdˈjezdə nə bɐrˈdʲur ɪˈdʲɵt doɕː | no jɪˈɕːɵ ɐsˈtalʲɪsʲ ˈtʲɵpɫɨj bɐˈton i borɕː/',
      B5: '/ʊ pɐˈradnəj | nə pɐˈrʲebrʲɪk ɪˈdʲɵt doʂtʲ | no jeˈɕtɕɵ ɐsˈtalʲɪsʲ ˈtʲɵpɫəjə ˈbuɫkə i borɕtɕ ↘/ [SPb 정통 에까니예 · 23세 ♀ 원음 · 0.98x]',
      B6: '/am ˈaɪ̯nɡaŋ fɛlt ˈʁeːɡn̩ aʊ̯f deːn ˈbɔʁtʃtaɪ̯n ˈaːbɐ ɛs ɡiːpt nɔx ˈvaʁməs bʁoːt ʊnt bɔʁʃtʃ/',
      B7: '/ˈjanzilu lˈmatˤaru ˈʕalaː rraˈsˤiːfi ʔaˈmaːma lˈmadxali waˈlaːkin laː jaˈzaːlu huˈnaːka ˈxubzun ˈdaːfiʔun ˈdʒiddan/',
      B8: '/ɹeɪn ɪz ˈfɔlɪŋ ɑn ðə kɝb ˈaʊtsaɪd ði ˈɛntɹəns jɛt wɔɹm bɹɛd ænd bɔɹʃt stɪl ɹɪˈmeɪn/',
      B9: '/ɹeɪn ɪz ˈfɔːlɪŋ ɒn ðə kɜːb aʊtˈsaɪd ði ˈɛntɹəns jɛt wɔːm bɹɛd ənd bɔːʃt stɪl ɹɪˈmeɪn/',
      B10: '/dʋɑːˈrɐsjɐ ˈpʊrɐtɐh ˈʋr̩ʂʈɪh ˈpɐtɐtɪ tɐˈtʰɑːpɪ ˈʊʂɳɑː roːʈɪˈkɑː ɐdˈjɑːpɪ ɐʋɐˈɕɪʂʈɑː ˈɐstɪ/',
      B11: '/ˈplʊwia ˈantɛ ˈjaːnʊam ˈkadɪt sɛd ˈadhʊk ˈpaːnɪs ˈkalɪdʊs ɛt juːs ˈkalɪdʊm ˈmanɛnt/',
      B12: '/la plɥi tɔ̃b syʁ lə tʁɔ.twaʁ də.vɑ̃ lɑ̃.tʁe mɛ il ʁɛst ɑ̃.kɔʁ dy pɛ̃ ʃo e dy bɔʁtʃ/',
      B13: '/esˈta ʎoˈβjendo ˈsoβɾe el boɾˈðiʎo ˈfɾente a la enˈtɾaða ˈpeɾo aˈuŋ ˈkeðam paŋ kaˈljente i boɾʃ/',
      B14: '/esˈta ʃoˈβjendo ˈsoβɾe el koɾˈðon ˈfɾente a la enˈtɾaða ˈpeɾo toðaˈβia ˈkeðam paŋ kalenˈtito i boɾʃ/',
      B15: '/isˈta ʃoˈvẽdu na kawˈsadɐ ẽj̃ ˈfɾẽtʃi a ẽˈtɾadɐ mas aˈĩdɐ a pɐ̃w̃ kẽˈtʃĩɲu i bɔʁʃtʃ/',
      B16: '/kɪrʲebʲerʲɪs ɑɫdəndɑˈʁə ʒijektɑsˈqɑ ʒɑŋˈbər ʒɑwəp tʊr | bɪrɑq ʒəˈlə nɑn mʲen borɕtɕ æˈlɪ bɑr/',
    },
  },
  {
    id: 'wisdom',
    titleKo: '대표 예문 3: 진리와 고전 명상',
    categoryTag: '고전·명상',
    sourceInput: '고요한 아침에 진실은 언제나 맑은 빛처럼 마음을 깨웁니다.',
    koreanText: '고요한 아침에 진실은 언제나 맑은 빛처럼 마음을 깨웁니다.',
    chineseSimplifiedText: '在宁静的早晨，真理总是像清澈的光芒一样唤醒心灵。',
    englishUsText: 'In the quiet morning, truth always awakens the mind like clear light.',
    englishUkText: 'In the quiet morning, truth always awakens the mind like clear light.',
    rawBlockTexts: {
      B1: 'Hiljaisena aamuna totuus herättää mielen aina kuin kirkas valo.',
      B2: 'W cichy poranek prawda zawsze budzi umysł jak czyste światło.',
      B3: 'W cichy poranek prowda zawse budzi umysł jak cyste światło.',
      B4: 'Тихим утром истина всегда пробуждает разум, словно чистый свет.',
      B5: 'Тихим утром истина всегда пробуждает разум, точно чистый свет.',
      B6: 'An einem stillen Morgen weckt die Wahrheit den Geist immer wie klares Licht.',
      B7: 'في الصَّباحِ الهادِئِ تُوقِظُ الحَقيقَةُ العَقْلَ دائِمًا كالنُّورِ الصّافي.',
      B8: 'In the quiet morning, truth always awakens the mind like clear light.',
      B9: 'In the quiet morning, truth always awakens the mind like clear light.',
      B10: 'शान्ते प्रभाते सत्यं सदैव निर्मलप्रकाशः इव मनः प्रबोधयति।',
      B11: 'Mane tranquillo veritas semper mentem sicut lux clara excitat.',
      B12: 'Par un matin calme, la vérité éveille toujours l’esprit comme une lumière claire.',
      B13: 'En una mañana tranquila, la verdad siempre despierta la mente como una luz clara.',
      B14: 'En una mañana tranquila, la verdad siempre despierta la mente como una luz clara.',
      B15: 'Em uma manhã tranquila, a verdade sempre desperta a mente como uma luz clara.',
      B16: 'Тыныш таңда шындық әрқашан мөлдір нұрдай сананы оятады.',
    },
    ipaOverrides: {
      B1: '/ˈhiljɑisenɑ ˈɑːmunɑ ˈtotuːs ˈherætːæː ˈmielen ˈɑinɑ kuin ˈkirkɑs ˈvɑlo/',
      B2: '/f ˈtɕixɨ pɔˈranɛk ˈpravda ˈzafʂɛ ˈbudʑi ˈumɨsw jak ˈtʂɨstɛ ˈɕfjatwɔ/',
      B3: '/v ˈtɕixɨ ˈpɔranɛk ˈprɔvda ˈzavsɛ ˈbudʑi ˈumɨsw jak ˈtsɨstɛ ˈɕfjatwɔ/',
      B4: '/ˈtʲixʲɪm ˈutrəm ˈisʲtʲɪnə fsʲɪɡˈda prəbʊʐˈdajɪt ˈrazʊm ˈsɫovnə ˈtɕistɨj svʲet/',
      B5: '/ˈtʲixʲɪm ˈutrəm ˈisʲtʲɪnə fsʲɪɡˈda prəbʊʐˈdajɪt ˈrazʊm ˈtotɕnə ˈtɕistɨj svʲet/',
      B6: '/an ˈaɪ̯nəm ˈʃtɪlən ˈmɔʁɡn̩ vɛkt diː ˈvaːɐ̯haɪ̯t deːn ɡaɪ̯st ˈɪmɐ viː ˈklaːʁəs lɪçt/',
      B7: '/fiː sˤsˤaˈbaːħi lˈhaːdiʔi ˈtuːqiðˤu lħaˈqiːqatu lˈʕaqla ˈdaːʔiman kanˈnuːri sˤˈsˤaːfiː/',
      B8: '/ɪn ðə ˈkwaɪət ˈmɔɹnɪŋ tɹuθ ˈɔlweɪz əˈweɪkənz ðə maɪnd laɪk klɪɹ laɪt/',
      B9: '/ɪn ðə ˈkwaɪət ˈmɔːnɪŋ tɹuːθ ˈɔːlweɪz əˈweɪkənz ðə maɪnd laɪk klɪə laɪt/',
      B10: '/ɕɑːnˈteː prɐbʱɑːˈteː ˈsɐtjɐm sɐˈdɐɪʋɐ nɪrmɐlɐprɐkɑːˈɕɐh ˈɪʋɐ ˈmɐnɐh prɐboːdʱɐˈjɐtɪ/',
      B11: '/ˈmaːnɛ traŋˈkwɪlloː ˈweːrɪtaːs ˈsɛmpɛr ˈmɛntɛm ˈsiːkʊt luːks ˈklaːra ˈɛkskɪtat/',
      B12: '/paʁ œ̃ ma.tɛ̃ kalm la ve.ʁi.te e.vɛj tu.ʒuʁ lɛs.pʁi kɔm yn ly.mjɛʁ klɛʁ/',
      B13: '/en ˈuna maˈɲana tɾaŋˈkila la βeɾˈðað ˈsjempɾe ðesˈpjeɾta la ˈmente ˈkomo ˈuna luθ ˈklaɾa/',
      B14: '/en ˈuna maˈɲana tɾaŋˈkila la βeɾˈðað ˈsjempɾe ðesˈpjeɾta la ˈmente ˈkomo ˈuna lus ˈklaɾa/',
      B15: '/ẽj̃ ˈumɐ mɐˈɲɐ̃ tɾɐ̃ˈkwilɐ a veʁˈdadʒi ˈsẽpɾi dʒisˈpɛʁtɐ a ˈmẽtʃi ˈkomu ˈumɐ lus ˈklaɾɐ/',
      B16: '/təˈnəʃ tɑŋˈdɑ ʃənˈdəq ærqɑˈʃɑn mølˈdɪr nʊrˈdɑj sɑnɑˈnə wojɑtɑˈdə/',
    },
  },
  {
    id: 'cp_clinic_schedule',
    titleKo: '예문 3: 약국 · 진료 일정 (미·영·로망스 대조)',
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
      B10: 'श्वः प्रभाते औषधालये समयपत्रं पश्यामि ततः गृहमन्दिरे आरोहामि।',
      B11: 'Cras mane in apotheca rationem meam inspicio et ad domum meam ascendo.',
      B12: 'Demain matin, je vérifie mon emploi du temps à la pharmacie et je prends l’ascenseur jusqu’à mon appartement.',
      B13: 'Mañana por la mañana reviso mi horario en la farmacia y subo en ascensor a mi piso.',
      B14: 'Mañana a la mañana reviso mi horario en la farmacia y subo en ascensor a mi departamento.',
      B15: 'Amanhã de manhã verifico meu horário na farmácia e subo de elevador até o meu apartamento.',
      B16: 'Ертең таңертең дәріханада кестемді тексеріп, лифтпен пәтеріме көтерілемін.',
    },
    ipaOverrides: {
      B8: '/ˈskedʒuːl/ · /ˈfɑːrməsi/ · /ˈelɪveɪtər/ · /əˈpɑːrtmənt/ (US)',
      B9: '/ˈʃedjuːl/ · /ˈkemɪst/ · /lɪft/ · /flæt/ (UK)',
    },
  },
];

export interface RenderedBlockPacket {
  spec: LanguageBlockSpec;
  displayText: string;
  edgeTtsInputText: string;
  safeFallbackP2gText?: string;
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
