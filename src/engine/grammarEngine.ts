import {
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
  getBlockSpec,
} from './mdsSpecs';
import { isolateRtlCapsule, sanitizeSlovakFromDisplay } from './p2gEngines';
import { sanitizeKannadaFromSanskritDisplay } from './sanskritKannadaP2gEngine';

export interface PosSpec {
  code: string;
  labelKo: string;
  pastelHex: string;
}

export const POS_CATEGORIES: Record<string, PosSpec> = {
  SUBJ: { code: 'SUBJ', labelKo: '주어', pastelHex: '#FFCCB6' },
  VERB: { code: 'VERB', labelKo: '동사', pastelHex: '#CDEAC0' },
  OBJ: { code: 'OBJ', labelKo: '목적어', pastelHex: '#C5E4FF' },
  IOBJ: { code: 'IOBJ', labelKo: '간접목적어', pastelHex: '#E3D0FF' },
  ADJ: { code: 'ADJ', labelKo: '형용사', pastelHex: '#FFE5B8' },
  ADV: { code: 'ADV', labelKo: '부사', pastelHex: '#B8F2E6' },
  PREP: { code: 'PREP', labelKo: '전치사/격', pastelHex: '#FFD6E0' },
  CONJ: { code: 'CONJ', labelKo: '접속사', pastelHex: '#D9ED92' },
  PRON: { code: 'PRON', labelKo: '대명사', pastelHex: '#FFCFA8' },
  NUM: { code: 'NUM', labelKo: '수사/시각', pastelHex: '#BEE3F8' },
  DET: { code: 'DET', labelKo: '관사/지시', pastelHex: '#EDE0D4' },
  NEG: { code: 'NEG', labelKo: '부정어', pastelHex: '#FFC2C7' },
  AUX: { code: 'AUX', labelKo: '조동사', pastelHex: '#CAF0F8' },
  JOSA: { code: 'JOSA', labelKo: '조사/소사', pastelHex: '#F3D5F9' },
  EOMI: { code: 'EOMI', labelKo: '어미/연결', pastelHex: '#D8F3DC' },
};

export interface GrammarTokenCapsule {
  id: string;
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET';
  pos: PosSpec;
  row1Label: string;
  row2Gloss: string;
  row3Surface: string;
  conceptKey: string;
  isRtl: boolean;
}

export interface GrammarCardTier {
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET';
  title: string;
  subtitle: string;
  cardPastelHex: string;
  tokens: GrammarTokenCapsule[];
  isRtl: boolean;
}

export interface GrammarVizResult {
  selectedBlockId: string;
  topEnglishTier: GrammarCardTier;
  middleKoreanTier: GrammarCardTier;
  chineseTtsBarText: string;
  bottomTargetTier: GrammarCardTier;
}

export interface GrammarCompareCard {
  id: string;
  familyTitle: string;
  blocksLabel: string;
  pastelHex: string;
  structuralHighlights: string[];
  contrastExampleA: string;
  contrastExampleALabel: string;
  contrastBlockA: string;
  contrastExampleB: string;
  contrastExampleBLabel: string;
  contrastBlockB: string;
}

// --- Full-Word Inflection Pivot Hints (B2/B3 Polish 7-case, B4/B5 Russian 6-case, B10 Sanskrit 8-case, B11 Latin 6-case) ---

const POLISH_CASE_HINTS: Record<string, [string, string]> = {
  piekarni: ['LOC(전치격)', 'at bakery'],
  górach: ['LOC(전치격)', 'in mountains'],
  górak: ['LOC(구랄 -k)', 'in mountains'],
  aptece: ['LOC(전치격)', 'at pharmacy'],
  windą: ['INS(조격)', 'by elevator'],
  windom: ['INS(구랄 -om)', 'by elevator'],
  poranek: ['ACC(대격)', 'morning'],
  umysł: ['ACC(대격)', 'the mind'],
  światło: ['NOM(주격)', 'light'],
  domu: ['GEN(생격)', 'to home'],
  mieszkania: ['GEN(생격)', 'to apartment'],
};

const RUSSIAN_CASE_HINTS: Record<string, [string, string]> = {
  булочной: ['PREP(전치격)', 'at bakery'],
  аптеке: ['PREP(전치격)', 'at pharmacy'],
  лифте: ['PREP(전치격)', 'by elevator'],
  квартиру: ['ACC(대격)', 'to apartment'],
  утром: ['INS(조격)', 'in morning'],
  разум: ['ACC(대격)', 'the mind'],
  подъезда: ['GEN(생격)', 'of entrance'],
  парадной: ['GEN(SPb 생격)', 'of entrance'],
  парадная: ['NOM(SPb 주격)', 'entrance hall'],
};

const SANSKRIT_8CASE_HINTS: Record<string, [string, string]> = {
  'अस्मिन्': ['LOC(처격·지시)', 'in this'],
  'आपणे': ['LOC(처격 7격)', 'at bakery/shop'],
  'उष्णं': ['NOM(주격·중성)', 'warm'],
  'रोटिका': ['NOM(주격·여성)', 'bread'],
  'नवं': ['NOM(주격·중성)', 'fresh'],
  'मोदकं': ['NOM(주격·중성)', 'sweet/donut'],
  'स्वादु': ['NOM(서술형용)', 'delicious'],
  'अस्ति': ['VERB(3인칭단수)', 'is / tastes'],
  'शान्ते': ['LOC(처격 7격)', 'in quiet'],
  'प्रभाते': ['LOC(처격 7격)', 'in morning'],
  'सत्यं': ['NOM(주격 1격)', 'truth'],
  'निर्मलप्रकाशः': ['NOM(주격·비사르가)', 'clear light'],
  'मनः': ['ACC(대격 2격)', 'the mind'],
  'प्रबोधयति': ['VERB(사역현재)', 'awakens'],
  'औषधालये': ['LOC(처격 7격)', 'at pharmacy'],
  'समयपत्रं': ['ACC(대격 2격)', 'schedule'],
  'गृहमन्दिरे': ['LOC(처격 7격)', 'to apartment'],
};

const LATIN_6CASE_HINTS: Record<string, [string, string]> = {
  pistorio: ['ABL(탈격 6격)', 'in bakery'],
  hoc: ['ABL(지시탈격)', 'in this'],
  panis: ['NOM(주격 1격)', 'bread'],
  calidus: ['NOM(주격·남성)', 'warm'],
  crustula: ['NOM(복수중성)', 'donuts/pastries'],
  recentia: ['NOM(복수중성)', 'fresh'],
  dulcia: ['NOM(서술복수)', 'delicious/sweet'],
  sunt: ['VERB(3인칭복수)', 'are'],
  mane: ['ABL(시간탈격)', 'in morning'],
  tranquillo: ['ABL(탈격 6격)', 'quiet'],
  veritas: ['NOM(주격 1격)', 'truth'],
  mentem: ['ACC(대격 4격)', 'the mind'],
  lux: ['NOM(주격 1격)', 'light'],
  clara: ['NOM(주격·여성)', 'clear'],
  excitat: ['VERB(3인칭단수)', 'awakens'],
  apotheca: ['ABL(탈격 6격)', 'at pharmacy'],
  rationem: ['ACC(대격 4격)', 'schedule'],
  domum: ['ACC(대격 4격)', 'home/flat'],
};

function analyzeInflectedFullWord(blockId: string, fullWord: string): [string, string] | null {
  const clean = fullWord
    .replace(/^[\s.,!?;:()"'،؟।॥]+|[\s.,!?;:()"'،؟।॥]+$/g, '');
  const lower = clean.toLowerCase();
  if (blockId === 'B2' || blockId === 'B3') return POLISH_CASE_HINTS[lower] ?? null;
  if (blockId === 'B4' || blockId === 'B5') return RUSSIAN_CASE_HINTS[lower] ?? null;
  if (blockId === 'B10') return SANSKRIT_8CASE_HINTS[clean] ?? null;
  if (blockId === 'B11') return LATIN_6CASE_HINTS[lower] ?? null;
  return null;
}

interface LexEntry {
  conceptKey: string;
  pos: PosSpec;
  koGloss: string;
  zhGloss: string;
  enPivot: string;
  triggers: string[];
}

const LEXICON: LexEntry[] = [
  {
    conceptKey: 'TIME_NOW',
    pos: POS_CATEGORIES.ADV,
    koGloss: '지금/현재',
    zhGloss: '现在',
    enPivot: 'right now',
    triggers: [
      'now', 'right', '지금', 'juuri', 'nyt', 'teraz', 'teroz', 'сейчас', 'gerade', 'jetzt',
      'الآنَ', 'الْآنَ', 'الآن', 'अधुना', 'nunc', 'moment', 'ahora', 'mismo', 'agora', 'mesmo', 'дәл', 'қазір',
    ],
  },
  {
    conceptKey: 'LOC_BAKERY',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '빵집에서',
    zhGloss: '面包店',
    enPivot: 'at bakery',
    triggers: [
      'bakery', '빵집에는', '빵집의', '빵집', 'leipomossa', 'leipomon', 'piekarni', 'булочной',
      'bäckerei', 'المَخْبَزِ', 'الْمَخْبَزِ', 'आपणे', 'pistorio', 'boulangerie', 'panadería', 'padaria', 'наубайханадағы',
    ],
  },
  {
    conceptKey: 'ADJ_WARM',
    pos: POS_CATEGORIES.ADJ,
    koGloss: '따뜻한',
    zhGloss: '温热的',
    enPivot: 'warm',
    triggers: [
      'warm', '따뜻한', 'lämmin', 'ciepły', 'тёплый', 'тёплая', 'warme', 'الدّافِئُ', 'الدَّافِئُ',
      'उष्णं', 'calidus', 'chaud', 'caliente', 'calentito', 'quentinho', 'жылы',
    ],
  },
  {
    conceptKey: 'NOUN_BREAD',
    pos: POS_CATEGORIES.SUBJ,
    koGloss: '빵',
    zhGloss: '面包',
    enPivot: 'bread',
    triggers: [
      'bread', '빵과', '빵', 'leipä', 'chleb', 'chlyb', 'батон', 'булка', 'brot', 'الخُبْزُ', 'الْخُبْزُ',
      'रोटिका', 'panis', 'pain', 'pan', 'pão', 'нан',
    ],
  },
  {
    conceptKey: 'ADJ_FRESH',
    pos: POS_CATEGORIES.ADJ,
    koGloss: '신선한/갓 구운',
    zhGloss: '新鲜的',
    enPivot: 'fresh',
    triggers: [
      'fresh', '갓', '구운', '신선한', 'tuoreet', 'świeże', 'świeze', 'свежие', 'frischen',
      'الطّازَجُ', 'الطَّازَجُ', 'नवं', 'recentia', 'frais', 'recién', 'hechas', 'salidas', 'fresquinhos', 'жаңа', 'піскен',
    ],
  },
  {
    conceptKey: 'NOUN_DONUT',
    pos: POS_CATEGORIES.SUBJ,
    koGloss: '도넛/페이스트리',
    zhGloss: '甜甜圈',
    enPivot: 'donuts',
    triggers: [
      'donuts', 'doughnuts', '도넛이', '도넛은', '도넛', 'munkit', 'pączki', 'poncki', 'пончики', 'пышки',
      'berliner', 'والكَعْكُ', 'وَالْكَعْكُ', 'मोदकं', 'crustula', 'beignets', 'rosquillas', 'facturas', 'sonhos', 'бауырсақтар',
    ],
  },
  {
    conceptKey: 'VERB_TASTE',
    pos: POS_CATEGORIES.VERB,
    koGloss: '맛있다',
    zhGloss: '美味',
    enPivot: 'taste good',
    triggers: [
      'taste', 'good', 'lovely', 'delicious', '맛있습니다', 'maistuvat', 'hyviltä', 'smaczne', 'smacne',
      'pyszne', 'pysne', 'вкусные', 'schmecken', 'gut', 'lecker', 'لَذيذٌ', 'لَذِيذٌ', 'स्वादु', 'dulcia',
      'délicieux', 'buenísimas', 'riquísimas', 'deliciosos', 'дәмді',
    ],
  },
  {
    conceptKey: 'ADV_VERY',
    pos: POS_CATEGORIES.ADV,
    koGloss: '정말/매우',
    zhGloss: '非常',
    enPivot: 'really / very',
    triggers: [
      'really', 'very', '정말', 'todella', 'bardzo', 'barz', 'очень', 'sehr', 'wirklich', 'جِدًّا',
      'अतीव', 'valde', 'vraiment', 'өте',
    ],
  },
  {
    conceptKey: 'ADJ_QUIET',
    pos: POS_CATEGORIES.ADJ,
    koGloss: '고요한',
    zhGloss: '宁静的',
    enPivot: 'quiet',
    triggers: [
      'quiet', '고요한', 'hiljaisena', 'cichy', 'тихим', 'stillen', 'الهادِئِ', 'शान्ते', 'tranquillo',
      'calme', 'tranquila', 'тыныш',
    ],
  },
  {
    conceptKey: 'TIME_MORNING',
    pos: POS_CATEGORIES.ADV,
    koGloss: '아침에',
    zhGloss: '早晨',
    enPivot: 'morning',
    triggers: [
      'morning', 'tomorrow', '아침에', '아침', '내일', 'aamuna', 'poranek', 'утром', 'morgen',
      'الصَّباحِ', 'صَبَاحًا', 'प्रभाते', 'mane', 'matin', 'mañana', 'manhã', 'таңда', 'таңертең',
    ],
  },
  {
    conceptKey: 'NOUN_TRUTH',
    pos: POS_CATEGORIES.SUBJ,
    koGloss: '진실은',
    zhGloss: '真理',
    enPivot: 'truth',
    triggers: [
      'truth', '진실은', 'totuus', 'prawda', 'prowda', 'истина', 'wahrheit', 'الحَقيقَةُ',
      'सत्यं', 'veritas', 'vérité', 'verdad', 'verdade', 'шындық',
    ],
  },
  {
    conceptKey: 'ADV_ALWAYS',
    pos: POS_CATEGORIES.ADV,
    koGloss: '언제나',
    zhGloss: '总是',
    enPivot: 'always',
    triggers: [
      'always', '언제나', 'aina', 'zawsze', 'zawse', 'всегда', 'immer', 'دائِمًا', 'دائِماً',
      'सदैव', 'semper', 'toujours', 'siempre', 'sempre', 'әрқашан',
    ],
  },
  {
    conceptKey: 'VERB_AWAKEN',
    pos: POS_CATEGORIES.VERB,
    koGloss: '깨웁니다',
    zhGloss: '唤醒',
    enPivot: 'awakens',
    triggers: [
      'awakens', '깨웁니다', 'herättää', 'budzi', 'пробуждает', 'weckt', 'تُوقِظُ',
      'प्रबोधयति', 'excitat', 'éveille', 'despierta', 'desperta', 'оятады',
    ],
  },
  {
    conceptKey: 'NOUN_MIND',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '마음을',
    zhGloss: '心灵',
    enPivot: 'the mind',
    triggers: [
      'mind', '마음을', 'mielen', 'umysł', 'разум', 'geist', 'العَقْلَ',
      'मनः', 'mentem', 'l’esprit', 'esprit', 'mente', 'сананы',
    ],
  },
  {
    conceptKey: 'NOUN_LIGHT',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '맑은 빛',
    zhGloss: '清澈的光芒',
    enPivot: 'clear light',
    triggers: [
      'clear', 'light', '맑은', '빛처럼', 'kirkas', 'valo', 'czyste', 'cyste', 'światło',
      'чистый', 'свет', 'klares', 'licht', 'كالنُّورِ', 'الصّافي', 'निर्मलप्रकाशः', 'lux', 'clara',
      'lumière', 'claire', 'luz', 'мөлдір', 'нұрдай',
    ],
  },
  {
    conceptKey: 'PREP_LIKE',
    pos: POS_CATEGORIES.PREP,
    koGloss: '~처럼',
    zhGloss: '像…一样',
    enPivot: 'like / as',
    triggers: ['like', 'kuin', 'jak', 'словно', 'точно', 'wie', 'इव', 'sicut', 'comme', 'como'],
  },
  {
    conceptKey: 'VERB_BE',
    pos: POS_CATEGORIES.AUX,
    koGloss: '~이다',
    zhGloss: '是',
    enPivot: 'is / are',
    triggers: ['is', 'are', 'jest', 'są', 'som', 'sind', 'अस्ति', 'sunt', 'sont', 'están', 'estão'],
  },
  {
    conceptKey: 'CONJ_AND',
    pos: POS_CATEGORIES.CONJ,
    koGloss: '그리고/와',
    zhGloss: '和',
    enPivot: 'and',
    triggers: ['and', 'ja', 'i', 'и', 'und', 'و', 'च', 'et', 'y', 'e', 'мен'],
  },
  {
    conceptKey: 'DET_THIS',
    pos: POS_CATEGORIES.DET,
    koGloss: '이/그',
    zhGloss: '这/那',
    enPivot: 'this / the',
    triggers: [
      'the', 'this', 'a', '이', 'tässä', 'tej', 'этой', 'das', 'die', 'dieser', 'هذا',
      'अस्मिन्', 'hoc', 'ce', 'le', 'les', 'cette', 'la', 'une', 'el', 'las', 'esta', 'una', 'o', 'os', 'desta', 'uma', 'осы',
    ],
  },
  {
    conceptKey: 'PREP_IN',
    pos: POS_CATEGORIES.PREP,
    koGloss: '~에/에서',
    zhGloss: '在',
    enPivot: 'in / at',
    triggers: ['in', 'at', 'on', 'to', 'w', 'в', 'an', 'einem', 'في', 'فِي', 'en', 'de', 'par', 'em'],
  },
  {
    conceptKey: 'LOC_PHARMACY',
    pos: POS_CATEGORIES.PREP,
    koGloss: '약국에서',
    zhGloss: '药店',
    enPivot: 'at pharmacy',
    triggers: ['pharmacy', 'chemist', '약국에서', 'apteekissa', 'aptece', 'аптеке', 'apotheke', 'الصَّيْدَلِيَّةِ', 'औषधालये', 'apotheca', 'pharmacie', 'farmacia', 'farmácia', 'дәріханада'],
  },
  {
    conceptKey: 'NOUN_ELEVATOR',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '엘리베이터',
    zhGloss: '电梯',
    enPivot: 'elevator / lift',
    triggers: ['elevator', 'lift', '엘리베이터로', 'hissillä', 'windą', 'windom', 'лифте', 'aufzug', 'بِالْمِصْعَدِ', 'l’ascenseur', 'ascensor', 'elevador', 'лифтпен'],
  },
  {
    conceptKey: 'LOC_APARTMENT',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '아파트/집',
    zhGloss: '公寓',
    enPivot: 'apartment / flat',
    triggers: ['apartment', 'flat', '아파트에', '올라갑니다', 'asuntooni', 'mieszkania', 'domu', 'квартиру', 'wohnung', 'شَقَّتِي', 'गृहमन्दिरे', 'domum', 'appartement', 'piso', 'departamento', 'apartamento', 'пәтеріме'],
  },
];

const FORBIDDEN_ISO_CODES = new Set([
  'ar', 'pl', 'sk', 'fi', 'ru', 'de', 'en', 'ko', 'zh', 'us', 'gb', 'msa',
  'sa', 'kn', 'la', 'it', 'fr', 'es', 'pt', 'kk', '-', '—',
]);

function fallbackGloss(pos: PosSpec, tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET'): string {
  if (tierId === 'MID_KO') {
    switch (pos.code) {
      case 'JOSA': return '助词(조사)';
      case 'EOMI': return '语尾(어미)';
      case 'VERB': return '动词(서술)';
      case 'SUBJ': return '主语(주어)';
      case 'OBJ': return '宾语(대상)';
      case 'ADJ': return '形容(수식)';
      case 'ADV': return '副词(부사)';
      case 'PREP': return '介词(위치)';
      case 'NEG': return '否定(부정)';
      default: return '实词(핵심)';
    }
  }
  if (tierId === 'TOP_EN') {
    switch (pos.code) {
      case 'VERB': return '동작/상태';
      case 'PREP': return '위치/관계';
      case 'DET': return '지시/한정';
      case 'CONJ': return '연결';
      case 'ADJ': return '수식/성질';
      case 'ADV': return '시간/정도';
      case 'PRON': return '인칭';
      case 'NEG': return '부정';
      default: return '핵심어';
    }
  }
  switch (pos.code) {
    case 'VERB': return 'action';
    case 'PREP': return 'relation';
    case 'DET': return 'determiner';
    case 'CONJ': return 'connector';
    case 'ADJ': return 'modifier';
    case 'ADV': return 'context';
    case 'PRON': return 'pronoun';
    case 'NEG': return 'negation';
    default: return 'concept';
  }
}

function normalizeToken(token: string): string {
  return token.replace(/^[\s.,!?;:()"'،؟।॥]+|[\s.,!?;:()"'،؟।॥]+$/g, '').toLowerCase();
}

function matchConcept(cleanLower: string): LexEntry | null {
  const exact = LEXICON.find((e) => e.triggers.includes(cleanLower));
  if (exact) return exact;
  if (cleanLower.length >= 4) {
    const prefix = cleanLower.slice(0, 4);
    const stem = LEXICON.find((e) =>
      e.triggers.some((t) => t.length >= 4 && (cleanLower.startsWith(t) || t.startsWith(prefix))),
    );
    if (stem) return stem;
  }
  return null;
}

function inferPos(token: string, tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET'): PosSpec {
  if (/\d/.test(token)) return POS_CATEGORIES.NUM;
  if (tierId === 'MID_KO') {
    if (/(?:습니다|합니다|갑니다|웁니다)$/.test(token)) return POS_CATEGORIES.VERB;
    if (/(?:에서|에는|으로|로|처럼)$/.test(token)) return POS_CATEGORIES.PREP;
    if (/[이가은는]$/.test(token)) return POS_CATEGORIES.SUBJ;
    if (/[을를]$/.test(token)) return POS_CATEGORIES.OBJ;
    if (token.endsWith('한')) return POS_CATEGORIES.ADJ;
    return POS_CATEGORIES.OBJ;
  }
  if (token.length <= 2) return POS_CATEGORIES.PREP;
  if (/(?:ing|ed)$/.test(token)) return POS_CATEGORIES.VERB;
  if (token.endsWith('ly')) return POS_CATEGORIES.ADV;
  return POS_CATEGORIES.OBJ;
}

function inferKoreanChinese(word: string): string {
  if (/(?:에서|에는)$/.test(word)) return '在(처소)';
  if (/(?:으로|로)$/.test(word)) return '用/往(수단)';
  if (word.endsWith('처럼')) return '像(비유)';
  if (/[와과]$/.test(word)) return '和(병렬)';
  if (/(?:습니다|갑니다|웁니다)$/.test(word)) return '动词(서술)';
  if (/[을를]$/.test(word)) return '宾语(목적)';
  if (/[이가은는]$/.test(word)) return '主语(주격)';
  return '实词(핵심)';
}

function tokenizeTier(
  text: string,
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET',
  blockId: string,
  isRtl: boolean,
): GrammarTokenCapsule[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.map((rawWord, idx) => {
    const cleanLower = normalizeToken(rawWord);
    const lex = matchConcept(cleanLower);
    const inflected = tierId === 'BOT_TARGET' ? analyzeInflectedFullWord(blockId, rawWord) : null;
    const pos = lex?.pos ?? inferPos(cleanLower, tierId);
    const conceptKey = lex?.conceptKey ?? `CONCEPT_IDX_${idx % 6}`;

    const row1Label = inflected ? inflected[0] : pos.labelKo;
    let rawRow2 = '';
    if (tierId === 'TOP_EN') rawRow2 = lex?.koGloss ?? '';
    else if (tierId === 'MID_KO') rawRow2 = lex?.zhGloss ?? inferKoreanChinese(rawWord);
    else rawRow2 = inflected ? inflected[1] : (lex?.enPivot ?? '');

    let safeRow3 = rawWord;
    if (tierId === 'BOT_TARGET' && blockId === 'B3') {
      safeRow3 = sanitizeSlovakFromDisplay(safeRow3);
    } else if (tierId === 'BOT_TARGET' && blockId === 'B10') {
      safeRow3 = sanitizeKannadaFromSanskritDisplay(safeRow3);
    }
    if (isRtl) safeRow3 = isolateRtlCapsule(safeRow3);

    const trimmedR2 = rawRow2.trim();
    const leak =
      !trimmedR2 ||
      trimmedR2.toLowerCase() === rawWord.trim().toLowerCase() ||
      FORBIDDEN_ISO_CODES.has(trimmedR2.toLowerCase());

    return {
      id: `${tierId}_${idx}_${rawWord}`,
      tierId,
      pos,
      row1Label,
      row2Gloss: leak ? fallbackGloss(pos, tierId) : trimmedR2,
      row3Surface: safeRow3,
      conceptKey,
      isRtl,
    };
  });
}

export function buildThreeTierGrammarViz(
  selectedBlockId: string,
  bundle: MultilingualSentenceBundle,
  targetPacket: RenderedBlockPacket,
): GrammarVizResult {
  const spec = getBlockSpec(selectedBlockId);

  let topTitle = '영어 기준 피벗 (English Pivot)';
  let topSubtitle = 'Row 1 품사 · Row 2 한국어 뜻 · Row 3 영어 원문';
  let topText = bundle.englishUsText;

  if (selectedBlockId === 'B8') {
    topTitle = '영국식 대조 피벗 (UK Contrast Pivot)';
    topSubtitle = 'B8 미국 영어와 철자·어휘·발음(RP) 자동 대조';
    topText = bundle.englishUkText;
  } else if (selectedBlockId === 'B9') {
    topTitle = '미국식 대조 피벗 (US Contrast Pivot)';
    topSubtitle = 'B9 영국 영어와 철자·어휘·발음(GenAm) 자동 대조';
    topText = bundle.englishUsText;
  }

  const inflectionNote = spec.fullWordInflection
    ? ' · 굴절어 완전 단어(Full Word) 보존'
    : '';

  return {
    selectedBlockId,
    topEnglishTier: {
      tierId: 'TOP_EN',
      title: topTitle,
      subtitle: topSubtitle,
      cardPastelHex: '#D6ECFF',
      tokens: tokenizeTier(topText, 'TOP_EN', selectedBlockId === 'B8' ? 'B9' : 'B8', false),
      isRtl: false,
    },
    middleKoreanTier: {
      tierId: 'MID_KO',
      title: '한국어 문법 카드 · 간체중국어 매핑',
      subtitle: 'Row 1 한국어 성분 · Row 2 간체중국어 뜻 · Row 3 원문',
      cardPastelHex: '#FFE0EB',
      tokens: tokenizeTier(bundle.koreanText, 'MID_KO', 'KO', false),
      isRtl: false,
    },
    chineseTtsBarText: bundle.chineseSimplifiedText,
    bottomTargetTier: {
      tierId: 'BOT_TARGET',
      title: `${spec.id} ${spec.nameKo} (${spec.nativeSubtitle})`,
      subtitle: `Row 1 대상 문법/격 · Row 2 영어 피벗 · Row 3 원문${inflectionNote}`,
      cardPastelHex: spec.pastelHex,
      tokens: tokenizeTier(targetPacket.displayText, 'BOT_TARGET', spec.id, spec.isRtl),
      isRtl: spec.isRtl,
    },
  };
}

export const GRAMMAR_COMPARE_CARDS: GrammarCompareCard[] = [
  {
    id: 'cmp_uralic',
    familyTitle: '1. 우랄어군 — 핀란드어 교착 15격 · 모음조화',
    blocksLabel: 'B1 Yleiskieli',
    pastelHex: '#A8E6CF',
    structuralHighlights: [
      '전치사 대신 명사 어미에 15종 격 접미사(-ssa 내부, -lla 표면, -sta 출처) 직접 결합',
      '모음 조화(a/o/u ↔ ä/ö/y) 및 자음 계교체(k-p-t gradation: leipomo → leipomossa)',
      '항상 첫 음절 고정 강세 + 장모음·장자음 변별(lämmin, tässä)',
    ],
    contrastExampleA: 'Juuri nyt lämmin leipä ja tuoreet munkit tässä leipomossa maistuvat todella hyviltä.',
    contrastExampleALabel: 'B1 표준 핀란드어',
    contrastBlockA: 'B1',
    contrastExampleB: 'Right now the warm bread and fresh donuts at this bakery taste really good.',
    contrastExampleBLabel: 'B8 미국식 영어 대조',
    contrastBlockB: 'B8',
  },
  {
    id: 'cmp_west_slavic',
    familyTitle: '2. 서슬라브 — 표준 폴란드 7격 vs 구랄 사투리 ★',
    blocksLabel: 'B2 Polszczyzna · B3 Góralska',
    pastelHex: '#FFC3A0',
    structuralHighlights: [
      '표준 폴란드어는 뒤에서 2음절 강세 ↔ 구랄 사투리는 타트라 산악 첫 음절 고정 강세',
      '구랄 마주르화(sz→s, cz→c, ż→z) + 비모음 분해(są→som, pączki→poncki) + rz 고어 보존',
      'UI는 폴란드 문자 100% 유지, 음성 합성만 sk-SK P2G(świeze→svjeze, pie→pje, w→v)',
    ],
    contrastExampleA: 'Teraz w tej piekarni wszystko jest bardzo smaczne, ciepły chleb i świeże pączki.',
    contrastExampleALabel: 'B2 표준 폴란드어',
    contrastBlockA: 'B2',
    contrastExampleB: 'Teroz w tej piekarni syćko jest barz smacne, ciepły chlyb i świeze poncki.',
    contrastExampleBLabel: 'B3 구랄 사투리 ★',
    contrastBlockB: 'B3',
  },
  {
    id: 'cmp_east_slavic',
    familyTitle: '3. 동슬라브 — 모스크바 표준 6격 vs 1920 고전 SPb ★',
    blocksLabel: 'B4 Московская · B5 1920 SPb',
    pastelHex: '#A2D2FF',
    structuralHighlights: [
      '1920 고전 SPb 어휘 + 성 일치: тёплый батон→тёплая булка, пончики→пышки, сейчас→нынче, очень→весьма',
      'Edge 안전 하이픈 P2G: 모스크바 [ʂn] 대신 페테르부르크 [tɕn](булоч-ной, точ-но) + 2단계 щ→шч [ɕtɕ] + дождь→дошть',
      'ru-RU-SvetlanaNeural 0.98x 순수 23세 ♀ 원음(preservesPitch=true) 고정 · 오카니예 절대 금지',
    ],
    contrastExampleA: 'Сейчас в этой булочной тёплый батон и свежие пончики очень вкусные.',
    contrastExampleALabel: 'B4 모스크바 표준',
    contrastBlockA: 'B4',
    contrastExampleB: 'Нынче в этой булочной тёплая булка и свежие пышки весьма вкусные.',
    contrastExampleBLabel: 'B5 1920 고전 SPb ★',
    contrastBlockB: 'B5',
  },
  {
    id: 'cmp_germanic',
    familyTitle: '4. 게르만어군 — 독일어 4격·V2 / 미·영 Rhoticity 대조',
    blocksLabel: 'B6 Hochdeutsch · B8 US · B9 UK',
    pastelHex: '#D4F0C7',
    structuralHighlights: [
      '독일어 평서문 정동사 2번째 위치(V2) + 4격 관사(in dieser Bäckerei) + 표준어 Berliner',
      '미국 영어(B8 AndrewNeural 1.00x) 권설 Rhotic ↔ 영국 영어(B9 RyanNeural 0.98x) 비권설 RP',
      '어휘 대조: donuts/doughnuts, pharmacy/chemist, elevator/lift, apartment/flat',
    ],
    contrastExampleA: 'Gerade jetzt schmecken das warme Brot und die frischen Berliner in dieser Bäckerei sehr gut.',
    contrastExampleALabel: 'B6 표준 독일어',
    contrastBlockA: 'B6',
    contrastExampleB: 'Right now the warm bread and fresh doughnuts at this bakery taste really lovely.',
    contrastExampleBLabel: 'B9 영국식 영어 (RP)',
    contrastBlockB: 'B9',
  },
  {
    id: 'cmp_semitic',
    familyTitle: '5. 셈어군 — 표준 아랍어 푸스하 (VSO · RTL · Tashkeel)',
    blocksLabel: 'B7 MSA · فصحى',
    pastelHex: '#FFE5B4',
    structuralHighlights: [
      '핵심 모음부호(Tashkeel) 보강으로 ar-SA 화자의 푸스하(MSA) 규범 발음 유지 (0.96x)',
      '우→좌(RTL) 렌더링 + 캡슐 단위 Unicode BiDi 격리(RLI/PDI) + 문말 جِدًّا 정규화',
      '3자음 어근 파생(خ-ب-ز → خُبْز 빵 / مَخْبَز 빵집) 및 VSO 어순',
    ],
    contrastExampleA: 'الآنَ الخُبْزُ الدّافِئُ والكَعْكُ الطّازَجُ في هذا المَخْبَزِ لَذيذٌ جِدًّا.',
    contrastExampleALabel: 'B7 표준 아랍어 (빵집)',
    contrastBlockA: 'B7',
    contrastExampleB: 'في الصَّباحِ الهادِئِ تُوقِظُ الحَقيقَةُ العَقْلَ دائِمًا كالنُّورِ الصّافي.',
    contrastExampleBLabel: 'B7 표준 아랍어 (VSO 명상)',
    contrastBlockB: 'B7',
  },
  {
    id: 'cmp_indic_sanskrit',
    familyTitle: '6. 인도아리아 고전 — 산스크리트어 8격 · 슈와 0% 탈락 ★',
    blocksLabel: 'B10 संस्कृतम् (kn-IN P2G)',
    pastelHex: '#FFDCA8',
    structuralHighlights: [
      '8격 굴절(주·대·구·여·탈·속·처·호격) 완전 단어 보존 + 산디(Sandhi) 연음 구조',
      '힌디어식 슈와 탈락을 0%로 막기 위해 데바나가리 → 칸나다(+0x0380) 1:1 무손실 P2G 적용',
      'UI는 100% 데바나가리 원문 유지, 음성만 kn-IN-GaganNeural(0.93x)로 장단모음·비사르가 정밀 발화',
    ],
    contrastExampleA: 'अधुना अस्मिन् आपणे उष्णं रोटिका नवं मोदकं च अतीव स्वादु अस्ति।',
    contrastExampleALabel: 'B10 산스크리트 (빵집)',
    contrastBlockA: 'B10',
    contrastExampleB: 'शान्ते प्रभाते सत्यं सदैव निर्मलप्रकाशः इव मनः प्रबोधयति।',
    contrastExampleBLabel: 'B10 산스크리트 (진리 명상)',
    contrastBlockB: 'B10',
  },
  {
    id: 'cmp_romance_5',
    familyTitle: '7. 로망스어군 5종 — 라틴 6격 → 불·서·아르헨·포르투갈',
    blocksLabel: 'B11 Latina · B12 FR · B13 ES · B14 AR · B15 PT-BR',
    pastelHex: '#F4C2C2',
    structuralHighlights: [
      'B11 라틴어: 6격·SOV 고전 어순 + 고전(ce/ci→che/chi, v→u, gn→ngn)/교회 이중 it-IT P2G 토글',
      'B12 프랑스어(비모음·연음) · B13 카스티야(θ 치간음) vs B14 아르헨티나(Voseo·facturas·riquísimas)',
      'B15 브라질 포르투갈어(비모음 ão/ões, 개방 구개음화 dʒ/tʃ: quentinho, deliciosos)',
    ],
    contrastExampleA: 'Nunc in hoc pistorio panis calidus et crustula recentia valde dulcia sunt.',
    contrastExampleALabel: 'B11 고전 라틴어 ★',
    contrastBlockA: 'B11',
    contrastExampleB: 'Ahora mismo el pan calentito y las facturas recién salidas de esta panadería están riquísimas.',
    contrastExampleBLabel: 'B14 아르헨티나 (Voseo)',
    contrastBlockB: 'B14',
  },
  {
    id: 'cmp_turkic_kazakh',
    familyTitle: '8. 튀르크어군 — 카자흐어 교착 7격 · 모음조화 · SOV',
    blocksLabel: 'B16 Қазақ тілі',
    pastelHex: '#B5E2FA',
    structuralHighlights: [
      '한국어와 동일한 교착어·SOV 어순 + 7격 접미사 및 소유·복수 접사 순차 결합(наубайханадағы)',
      '전설(ә, ө, ү, і, е) ↔ 후설(а, о, ұ, ы) 엄격한 모음조화 + 구개수음 қ/ғ 및 비음 ң 변별',
      'kk-KZ-DauletNeural / AigulNeural(0.98x) 단일언어 화자로 카자흐 키릴 원문 정밀 발화',
    ],
    contrastExampleA: 'Дәл қазір осы наубайханадағы жылы нан мен жаңа піскен бауырсақтар өте дәмді.',
    contrastExampleALabel: 'B16 카자흐어 (빵집)',
    contrastBlockA: 'B16',
    contrastExampleB: 'Тыныш таңда шындық әрқашан мөлдір нұрдай сананы оятады.',
    contrastExampleBLabel: 'B16 카자흐어 (명상)',
    contrastBlockB: 'B16',
  },
];
