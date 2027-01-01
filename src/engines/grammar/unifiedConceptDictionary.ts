// MDSMEDICINE · 쥐룡기어 V1.05
// UNIFIED_CONCEPT_DICT — Single Source of Truth (SSOT) for English Pivot, Korean Pivot & All 49 Target Blocks
// Eliminates +1/+2 index shift bugs and EN↔KO dual-meaning collisions across all 49 languages.

import type { CanonicalPosId } from './grammarPosColorNormalizer';

export interface UnifiedConceptEntry {
  id: string;
  pos: CanonicalPosId;
  posKo: string;
  ko: string;
  en: string;
  /** Exact token stems (matched only when cleaned surface === stem) */
  exactStems: string[];
  /** Agglutinative/inflected substring stems (matched via exact or substring/prefix) */
  stems: string[];
}

export interface ResolvedUnifiedConcept {
  id: string;
  pos: CanonicalPosId;
  posKo: string;
  ko: string;
  en: string;
}

/**
 * Dialect introducers / emphatic sentence-initial markers isolated from word-alignment indexing
 * so subsequent words NEVER shift by +1/+2!
 */
const ALWAYS_DIALECT_INTRODUCERS = new Set([
  'hej',
  'słuchej',
  'sluchej',
  'łoj',
  'loj',
  'vea',
  'che',
  'дәл',
  'айнан',
  'moin',
  'servus',
  'eh',
]);

/** Introducers that are only isolated when sentence-initial (idx === 0) or explicitly comma-punctuated */
const POSITIONAL_DIALECT_INTRODUCERS = new Set([
  'tej', // Poznań "Tej," = dialect introducer, whereas mid-sentence "w tej piekarni" = "this" (CONCEPT_THIS)
  'no',
  'well',
]);

function normalizeForConcept(raw: string): string {
  const base = raw
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Strip Arabic harakat/tatweel
    .replace(/[\u0591-\u05C7]/g, '')             // Strip Hebrew niqqud
    .replace(/^[\s.,!?;:()"'«»„“”’‘،؟।॥—–\-·•]+|[\s.,!?;:()"'«»„“”’‘،؟।॥—–\-·•]+$/g, '')
    .toLowerCase()
    .trim();
  return base;
}

/** Strip Greek polytonic & combining accents without decomposing Korean Hangul */
function stripGreekPolytonic(s: string): string {
  if (!/[\u0370-\u03FF\u1F00-\u1FFF]/.test(s)) return s;
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}

export function isDialectIntroducerToken(rawWord: string, tokenIdx: number, blockId?: string): boolean {
  const trimmed = rawWord.replace(/[\u2066-\u2069]/g, '').trim();
  const clean = normalizeForConcept(trimmed);
  if (!clean) return false;

  if (ALWAYS_DIALECT_INTRODUCERS.has(clean)) {
    // Guard: Russian/Polish/Kazakh "дәл" / "айнан" / "vea" / "che" / "tej"
    return true;
  }

  if (POSITIONAL_DIALECT_INTRODUCERS.has(clean)) {
    // "Tej," at start or with comma/exclamation in Polish blocks -> dialect introducer!
    // Mid-sentence "w tej piekarni" (no comma, idx > 0) -> CONCEPT_THIS ("this / 이")
    const hasIntroducerPunct = /[,!]$/.test(trimmed);
    if (clean === 'tej') {
      return tokenIdx === 0 || hasIntroducerPunct;
    }
    if (clean === 'no' && (blockId === 'B19' || blockId === 'B20' || blockId === 'B21' || blockId === 'B22' || blockId === 'B23' || blockId === 'N41')) {
      return false; // "no" is negation/preposition in Romance/Norwegian
    }
    return tokenIdx === 0 && hasIntroducerPunct;
  }

  return false;
}

/**
 * Single Source of Truth Concept Dictionary (V1.05)
 * Order matters: more specific concepts (CONCEPT_BAKERY) come BEFORE broader ones (CONCEPT_BREAD).
 */
export const UNIFIED_CONCEPT_DICT: UnifiedConceptEntry[] = [
  {
    id: 'CONCEPT_NOW',
    pos: 'ADV',
    posKo: '부사',
    ko: '지금',
    en: 'now',
    exactStems: [
      'right', 'now', '지금', '바로', 'қазір', 'hozir', 'ҳозир', 'сейчас', 'teraz', 'tera',
      'teroz', 'terozki', 'terŏzki', 'jetzt', 'iatz', 'jetzetle', 'nu', 'no', 'nyt', 'ny',
      'nüüd', 'dabar', 'tagad', 'الآن', 'دلوقتي', 'الحين', 'ახლა', 'şimdi', 'nunc', 'ahora',
      'ahorita', 'mismo', 'maintenant', 'agora', 'تώρα', 'τώρα', 'עכשיו', 'अधुना', 'এখন',
      'ད་ལྟ', 'ตอนนี้', 'ឥឡូវ', 'juuri', 'ایمدی', 'jüst', 'daba',
    ],
    stems: [
      '지금', 'қазір', 'hozir', 'ҳозир', 'сейчас', 'teraz', 'teroz', 'jetzt', 'jetzetle',
      'nüüd', 'dabar', 'tagad', 'الآن', 'دلوقتي', 'الحين', 'ახლა', 'şimdi', 'ahora', 'ahorita',
      'maintenant', 'agora', 'τώρα', 'עכשיו', 'अधुना', 'ایمدی',
    ],
  },
  {
    id: 'CONCEPT_BAKERY',
    pos: 'NOUN',
    posKo: '명사',
    ko: '빵집',
    en: 'bakery',
    exactStems: ['bakery', '빵집', '빵집에는', '빵집에서', '빵집에', 'مخبز', 'المخبز', 'فورن', 'بیکری'],
    stems: [
      'bakery', '빵집', 'наубайхана', 'novvoyxona', 'новвойхона', 'булочн', 'пекарн',
      'piekarni', 'bekeraj', 'bäckerei', 'bäckerej', 'bäck', 'bakkerij', 'bakker',
      'leipomo', 'pagari', 'kepykloj', 'kepykl', 'maiznīc', 'مخبز', 'الفرن', 'საცხობ',
      'panadería', 'panaderia', 'boulangerie', 'padaria', 'pistorio', 'pistrin', 'fırın',
      'تنورخانه', 'فطير', 'αρτοποιε', 'αρτοπωλει', 'מאפי', 'आपणे', 'বেকারি', 'बेकर', 'ร้านขนมปัง', 'ហាងនំប៉័ង',
      'བག་ལེབ་ཚོང་', 'bageri', 'bakeri',
    ],
  },
  {
    id: 'CONCEPT_THIS',
    pos: 'DET_DEM',
    posKo: '지시사',
    ko: '이',
    en: 'this',
    exactStems: [
      'this', '이', 'осы', 'bu', 'бу', 'shu', 'шу', 'это', 'этой', 'этом', 'tej', 'tyj',
      'dieser', 'diesem', 'diese', 'deze', 'dit', 'tämä', 'tässä', 'täsä', 'see', 'selles',
      'šioje', 'šajā', 'هذا', 'هذه', 'ده', 'دي', 'ეს', 'ამ', 'esta', 'este', 'cette', 'ce',
      'hoc', 'haec', 'اوشبو', 'αυτό', 'αυτή', 'הזה', 'הזאת', 'अस्मिन्', 'এই', 'འདི', 'นี้', 'នេះ',
      'denna', 'detta', 'denne', 'disse', 'dêze', 'dizze',
    ],
    stems: ['осы', 'dieser', 'diesem', 'šioje', 'šajā', 'اوشبو', 'tässä', 'täsä', 'selles', 'dizze'],
  },
  {
    id: 'CONCEPT_WARM',
    pos: 'ADJ',
    posKo: '형용사',
    ko: '따뜻한',
    en: 'warm',
    exactStems: ['warm', '따뜻한', '따뜻', 'жылы', 'iliq', 'иссиқ', 'issiq', 'soe', 'sooja', 'دافئ', 'سخن', 'حار', 'ایستیغ'],
    stems: [
      'warm', '따뜻', 'жылы', 'iliq', 'иссиқ', 'issiq', 'тёпл', 'тепл', 'ciepł', 'cieplutk',
      'lämmin', 'lämmint', 'šilt', 'silt', 'دافئ', 'دافي', 'سخن', 'თბილ', 'calent', 'calient',
      'chaud', 'quent', 'sıcak', 'ایستیغ', 'ζεστό', 'חם', 'उष्ण', 'গরম', 'དྲོན་པོ', 'อุ่น', 'ក្តៅ',
      'varm', 'waarm', 'werm',
    ],
  },
  {
    id: 'CONCEPT_BREAD',
    pos: 'NOUN',
    posKo: '명사',
    ko: '빵',
    en: 'bread',
    exactStems: [
      'bread', '빵', '빵과', '빵은', '빵이', '빵을', 'нан', 'non', 'нон', 'хлеб', 'chleb',
      'chlyb', 'brot', 'broot', 'broud', 'brötle', 'brood', 'brea', 'leipä', 'leipää', 'leib', 'duona',
      'maize', 'خبز', 'الخبز', 'عيش', 'العيش', 'პური', 'პურ', 'pan', 'pain', 'pão', 'panis',
      'ekmek', 'نان', 'ψωμί', 'αρτος', 'αρτον', 'לחם', 'रोटिका', 'রুটি', 'བག་ལེབ', 'ขนมปัง', 'នំប៉័ង', 'bröd', 'brød',
    ],
    stems: [
      'bread', '빵과', 'хлеб', 'булк', 'chleb', 'chlyb', 'broot', 'brood', 'broud', 'brötle', 'leipä',
      'duona', 'maize', 'خبز', 'العيش', 'პურ', 'ekmek', 'ψωμί', 'αρτος', 'αρτον', 'לחם', 'ขนมปัง', 'នំប៉័ង', 'བག་ལེབ',
    ],
  },
  {
    id: 'CONCEPT_AND',
    pos: 'CONJ',
    posKo: '접속사',
    ko: '그리고/와',
    en: 'and',
    exactStems: [
      'and', '그리고', '및', 'мен', 'бен', 'пен', 'va', 'ва', 'и', 'i', 'und', 'un', 'unn',
      'en', 'och', 'og', 'ja', 'ir', 'و', 'და', 'এবং', 'ও', 've', 'και', 'et', 'y', 'e',
      'ning', 'च', 'དང', 'และ', 'និង', 'ו',
    ],
    stems: ['그리고', 'এবং', 'และ', 'និង', 'ning'],
  },
  {
    id: 'CONCEPT_FRESH',
    pos: 'ADJ',
    posKo: '형용사',
    ko: '갓/신선한',
    en: 'fresh',
    exactStems: [
      'fresh', 'freshly', '갓', '신선한', '신선', 'жаңа', 'yangi', 'янги', 'vers', 'verse',
      'farsk', 'färsk', 'tuore', 'tuoreet', 'tuareet', 'تازه', 'طازج', 'טרי',
    ],
    stems: [
      'fresh', '신선', 'жаңа', 'yangi', 'янги', 'свеж', 'śwież', 'świyż', 'świez', 'świyz',
      'frisch', 'farsk', 'färsk', 'tuore', 'tuareet', 'värske', 'šviež', 'svaig', 'طازج',
      'طازة', 'ახალ', 'recién', 'recien', 'frais', 'fresc', 'taze', 'تازه', 'φρέσκ', 'নব',
      'তাজা', 'གསར་པ', 'สด', 'ស្រស់', 'fersk', 'farsk',
    ],
  },
  {
    id: 'CONCEPT_BAKED',
    pos: 'VERB',
    posKo: '동사',
    ko: '구운',
    en: 'baked',
    exactStems: ['baked', '구운', '구워진', 'піскен', 'pishgan', 'пишган', 'پیشمیش', 'hechos', 'salidas'],
    stems: [
      'baked', '구운', 'піскен', 'pishgan', 'пишган', 'выпеч', 'pieczon', 'gebacken', 'gebakken',
      'paistettu', 'küpsetatud', 'kepti', 'cepti', 'გამომცხვარ', 'پیشمیش', 'pişmiş', 'ψημέν',
      'אפוי', 'पक्व', 'ভাজা', 'བསྲེགས', 'อบ', 'ដុត', 'bakat', 'bakt',
    ],
  },
  {
    id: 'CONCEPT_DONUTS',
    pos: 'NOUN',
    posKo: '명사',
    ko: '도넛',
    en: 'donuts',
    exactStems: ['donut', 'donuts', 'doughnut', 'doughnuts', '도넛', '도넛이', '도넛을', '도넛은', 'munkit', 'kreple'],
    stems: [
      'donut', 'doughnut', '도넛', 'бауырсақ', 'ponchik', 'пончик', 'пышк', 'pączk', 'ponck',
      'krepl', 'krapfen', 'berliner', 'spurgos', 'virtuļ', 'munkit', 'munkki', 'buñuel',
      'factur', 'beignet', 'sonho', 'ಫუნთუშ', 'ფუნთუშ', 'قولچه', 'دونات', 'كعك', 'λουκουμ', 'πλακουντ', 'πεμμα',
      'סופגנ', 'ডোনাট', 'โดนัท', 'ដូណាត់', 'munkar', 'smultring', 'oaljekoek', 'oliebol',
      'sõõrik',
    ],
  },
  {
    id: 'CONCEPT_REALLY',
    pos: 'ADV',
    posKo: '부사',
    ko: '정말',
    en: 'really',
    exactStems: [
      'really', 'very', 'super', '정말', '매우', '아주', '너무', 'өте', 'juda', 'жуда', 'очень',
      'bardzo', 'barz', 'fest', 'sehr', 'bannig', 'sakrisch', 'saumäßig', 'echt', 'erg', 'heel', 'tige',
      'todella', 'toella', 'väga', 'labai', 'ļoti', 'جداً', 'جدا', 'قوي', 'وايد', 'ძალიან',
      'მართლაც', 'çok', 'بغایت', 'très', 'muy', 'muito', 'valde', 're', 'πολύ', 'πολυ', 'λιαν', 'מאוד',
      'अतीव', 'খুব', 'খুবই', 'ཧ་ཅང', 'มาก', 'ណាស់', 'mycket', 'veldig',
    ],
    stems: [
      'really', '정말', '매우', 'juda', 'жуда', 'очень', 'bardzo', 'bannig', 'sakrisch', 'saumäßig',
      'todella', 'toella', 'väga', 'labai', 'ļoti', 'ძალიან', 'მართლაც', 'بغایت', 'अतीव', 'mycket', 'veldig',
    ],
  },
  {
    id: 'CONCEPT_GOOD',
    pos: 'ADJ',
    posKo: '형용사',
    ko: '맛있는/좋은',
    en: 'good',
    exactStems: [
      'good', 'delicious', 'tasty', 'lovely', '맛있', '맛있어요', '맛있습니다', '맛있다', '좋은',
      'дәмді', 'mazali', 'мазали', 'good', 'guad', 'guat', 'goed', 'lekker', 'lecker', 'hyvältä',
      'hyvää', 'زين', 'لذيذ', 'ricas', 'bárbaras', 'bon', 'bom', 'gott', 'godt',
    ],
    stems: [
      'delicious', 'tasty', '맛있', 'дәмді', 'mazali', 'мазали', 'вкусн', 'smaczn', 'szmakowit',
      'lecker', 'lekker', 'herkull', 'maitsev', 'gardž', 'garšīg', 'لذيذ', 'გემრიელ',
      'delicios', 'lezzet', 'لذت', 'νόστιμ', 'טעים', 'स्वादिष्ट', 'সুস্বাদু', 'ཞིམ་པོ', 'อร่อย', 'ឆ្ងាញ់',
      'hyvält', 'goed',
    ],
  },
  {
    id: 'CONCEPT_TASTE',
    pos: 'VERB',
    posKo: '동사',
    ko: '맛이나다',
    en: 'taste',
    exactStems: ['taste', 'tastes', 'maistuu', 'maistuvat', 'schmecken', 'smaken', 'smakar', 'smaker'],
    stems: ['maistu', 'schmeck', 'smaken', 'smakar'],
  },
  {
    id: 'CONCEPT_COPULA_BE',
    pos: 'VERB',
    posKo: '동사',
    ko: '~이다',
    en: 'is',
    exactStems: ['is', 'are', 'was', 'were', 'jest', 'je', 'są', 'ist', 'sind', 'est', 'sont', 'es', 'son', 'están', 'sunt', 'é', 'são', 'è', 'είναι', 'ایرور', 'erur', 'есть', 'было', 'било'],
    stems: ['ایرور'],
  },
  {
    id: 'CONCEPT_COLD',
    pos: 'ADJ',
    posKo: '형용사',
    ko: '추운',
    en: 'cold',
    exactStems: ['cold', '추운', '춥다', 'холодно', 'студёно', 'zimno', 'kalt', 'koud', 'kâld', 'kallt', 'kaldt', 'frío', 'frio', 'froid', 'freddo', 'κρύο', 'بارد', 'קר', 'совуқ', 'суық', 'ცივა', 'soğuk', 'kylmä', 'auksti', 'šalta'],
    stems: ['холодн', 'студён', 'zimn', 'совуқ', 'суық', 'kylm'],
  },
  {
    id: 'CONCEPT_SKY',
    pos: 'NOUN',
    posKo: '명사',
    ko: '하늘',
    en: 'sky',
    exactStems: ['sky', '하늘', '하늘은', 'небо', 'niebo', 'himmel', 'hemel', 'himel', 'cielo', 'céu', 'ciel', 'ουρανός', 'السماء', 'שמיים', 'осмон', 'аспан', 'ცა', 'gökyüzü', 'taivas', 'debesis', 'dangus'],
    stems: ['небо', 'niebo', 'himmel', 'hemel', 'осмон', 'аспан', 'taiva'],
  },
  {
    id: 'CONCEPT_WINDOW',
    pos: 'NOUN',
    posKo: '명사',
    ko: '창가',
    en: 'window',
    exactStems: ['window', '창가', '창가에', 'окна', 'окно', 'okna', 'okno', 'fenster', 'raam', 'finster', 'fönster', 'vindu', 'ventana', 'janela', 'fenêtre', 'finestra', 'παράθυρο', 'النافذة', 'חלון', 'дераза', 'терезе', 'ფანჯარა', 'pencere', 'ikkuna', 'logs', 'langas'],
    stems: ['окна', 'окно', 'fenster', 'ventana', 'fenêtre', 'дераза', 'терезе', 'ფანჯარ', 'ikkun'],
  },
  {
    id: 'CONCEPT_MILK',
    pos: 'NOUN',
    posKo: '명사',
    ko: '우유',
    en: 'milk',
    exactStems: ['milk', '우유', 'молоком', 'молоко', 'молоком-то', 'mlekiem', 'mleko', 'milch', 'melk', 'molke', 'mjölk', 'leche', 'leite', 'lait', 'latte', 'γάλα', 'الحليب', 'חלב', 'сут', 'сүт', 'რძე', 'süt', 'maito', 'pienu', 'pienas'],
    stems: ['молок', 'mlek', 'milch', 'melk', 'leche', 'leite', 'сүт', 'маит', 'maito'],
  },
  {
    id: 'CONCEPT_ROAD',
    pos: 'NOUN',
    posKo: '명사',
    ko: '길',
    en: 'road',
    exactStems: ['road', '길', '길을', 'дорогу', 'дорогу-ту', 'дорога', 'drogę', 'droga', 'straße', 'weg', 'wei', 'vägen', 'veien', 'camino', 'carretera', 'estrada', 'route', 'strada', 'δρόμο', 'الطريق', 'דרך', 'йўл', 'жол', 'გზა', 'yol', 'tie', 'ceļu', 'kelią'],
    stems: ['дорог', 'drog', 'straße', 'estrada', 'йўл', 'жол', 'გზა'],
  },
  {
    id: 'CONCEPT_SEA',
    pos: 'NOUN',
    posKo: '명사',
    ko: '바다',
    en: 'sea',
    exactStems: ['sea', '바다', 'моря', 'море', 'море-то', 'morze', 'morza', 'morzu', 'meer', 'zee', 'see', 'havet', 'mar', 'mer', 'mare', 'θάλασσα', 'البحر', 'ים', 'денгиз', 'теңіз', 'ზღვა', 'deniz', 'meri', 'jūra', 'jūras'],
    stems: ['моря', 'море', 'morz', 'денгиз', 'теңіз', 'ზღვ', 'deniz'],
  },
  {
    id: 'CONCEPT_BOAT',
    pos: 'NOUN',
    posKo: '명사',
    ko: '배',
    en: 'boat',
    exactStems: ['boat', '배', '배가', 'лодка', 'лодка-та', 'łódka', 'boot', 'boat', 'båt', 'barca', 'barco', 'bateau', 'βάρκα', 'قارب', 'סירה', 'қайиқ', 'қайиғи', 'қайық', 'қайығы', 'ნავი', 'tekne', 'vene', 'laiva', 'valtis'],
    stems: ['лодк', 'łódk', 'қайи', 'қайы', 'ნავ', 'vene'],
  },
  {
    id: 'CONCEPT_SOUL',
    pos: 'NOUN',
    posKo: '명사',
    ko: '마음/영혼',
    en: 'soul',
    exactStems: ['soul', '마음', '영혼', 'душе', 'душа', 'duszy', 'seele', 'ziel', 'siel', 'själ', 'sjel', 'alma', 'âme', 'anima', 'ψυχή', 'الروح', 'נשמה', 'қалб', 'жан', 'სული', 'ruh', 'sielu', 'dvēselē', 'sieloje'],
    stems: ['душ', 'dusz', 'seele', 'қалб', 'სულ', 'sielu'],
  },
  {
    id: 'CONCEPT_AROUND',
    pos: 'ADV',
    posKo: '부사',
    ko: '주변/사방',
    en: 'around',
    exactStems: ['around', '주변', '주위가', 'вокруг', 'вокрук', 'wokół', 'herum', 'rondom', 'omkring', 'rundt', 'alrededor', 'redor', 'autour', 'intorno', 'γύρω', 'حول', 'סביב', 'атроф', 'айнала', 'ირგვლივ', 'etraf', 'ympärillä', 'apkārt', 'aplink'],
    stems: ['вокруг', 'вокрук', 'wokół', 'alrededor', 'атроф', 'айнала', 'ირგვლივ', 'ympär'],
  },
  {
    id: 'CONCEPT_CHAGATAI',
    pos: 'NOUN',
    posKo: '명사',
    ko: '차가타이어',
    en: 'Chagatai',
    exactStems: ['chagatai', '차가타이어', '차가타이어와', '차가타이어는'],
    stems: [
      'chaga', 'chigʻat', 'chigat', 'tjagat', 'tsjagat', 'tsagat', 'čagat', 'czagat',
      '차가타이', 'чагат', 'чәғәт', 'چاغات', 'چاغه', 'ჩაგათ', 'ჩაგა', 'تشاجا', 'جغت',
      'צ\'אגה', 'צגט', 'चागा', 'চাগা', 'τσάγκ', 'τσαγκ', 'ชากา', 'ཆ་ག་ཏ',
    ],
  },
  {
    id: 'CONCEPT_UZBEK',
    pos: 'NOUN',
    posKo: '명사',
    ko: '우즈벡어',
    en: 'Uzbek',
    exactStems: ['uzbek', '우즈벡어', '우즈벡어는', '우즈벡어를'],
    stems: [
      'uzbek', 'oʻzbek', "o'zbek", 'oezbek', 'usbek', 'üzbek', '우즈벡', 'өзбек', 'ўзбек',
      'узбек', 'اوزبیک', 'ئۆزبېك', 'اوزبك', 'أوزبك', 'უზბეკ', 'אוזבק', 'उज्बेक', 'উজবেক',
      'ουζμπεκ', 'ουζβεκ', 'อุซเบก', 'ཨུ་ཟ་བེག',
    ],
  },
  {
    id: 'CONCEPT_SAME',
    pos: 'ADJ',
    posKo: '형용사',
    ko: '똑같은',
    en: 'same',
    exactStems: [
      'same', 'identical', '똑같은데', '똑같은', '똑같다', '같은', 'бірдей', 'одно', 'samo',
      'dasselbe', 'hetzelfde', 'itselde', 'samma', 'samme', 'sama', 'samad', 'pats',
      'متماثل', 'متشابهان', 'متشابه', 'იგივე', 'ერთნაირია', 'ერთნაირი', 'aynı', 'ίδια',
      'একই', 'بىردەك', 'xilmi', 'бірдей', 'gleich', 'même', 'mismo', 'mesmo',
    ],
    stems: [
      'same', '똑같', 'бірдей', 'одинаков', 'dasselbe', 'hetzelfde', 'itselde', 'samma',
      'samme', 'samad', 'متماثل', 'متشابه', 'იგივე', 'ერთნაირ', 'aynı', 'সমান', 'เหมือนกัน',
      'གཅིག་པ', 'بىردەك', 'vienād', 'vienod',
    ],
  },
  {
    id: 'CONCEPT_MODERN',
    pos: 'ADJ',
    posKo: '형용사',
    ko: '현대의',
    en: 'modern',
    exactStems: ['modern', '현대식으로', '현대식', '현대', '현대의', 'حديث', 'الحديث', 'الحديثة'],
    stems: [
      'modern', '현대', 'қазіргі', 'zamonaviy', 'замонавий', 'современ', 'współczes',
      'nowoczes', 'hjoeddeisk', 'nyky', 'tänapäev', 'kaasaeg', 'šiuolaikin', 'mūsdien',
      'حديث', 'الحديث', 'თანამედროვე', 'σύγχρον', 'আধুনিক', 'สมัยใหม่', 'དེང་རབས', 'زامانەۋى',
    ],
  },
  {
    id: 'CONCEPT_LEAVE',
    pos: 'VERB',
    posKo: '동사',
    ko: '냅두고/남기다',
    en: 'leave',
    exactStems: [
      'leave', '냅두고', '냅두', '남겨두다', 'laat', 'lit', 'lämna', 'la', 'jätä', 'ترك',
      'اترك', 'أترك', 'раখুন', 'রাখুন', 'قوينگ', 'คง',
    ],
    stems: [
      'leave', '냅두', 'қалдыр', 'qoldir', 'қолдир', 'оставь', 'pozostaw', 'zostaw', 'belass',
      'lass', 'lämna', 'jätä', 'jätke', 'palik', 'atstāj', 'اترك', 'დატოვ', 'bırak', 'αφήστ',
      'রাখুন', 'བཞག', 'قوينگ', 'قویونگ', 'laissez', 'deja', 'deixe',
    ],
  },
  {
    id: 'CONCEPT_FIX',
    pos: 'VERB',
    posKo: '동사',
    ko: '정비하다/고치다',
    en: 'fix',
    exactStems: ['fix', '정비해주세요', '정비', 'fixa', 'fiks', 'أصلح', 'وأصلح', 'توزەنگ', 'توزنگ'],
    stems: [
      '정비', 'түзет', 'tuzat', 'тузат', 'исправ', 'popraw', 'napraw', 'korrigier', 'herstel',
      'reparear', 'fixa', 'korjaa', 'parand', 'patais', 'izlaboj', 'أصلح', 'დაარედაქტირ',
      'მოაწესრიგ', 'შეასწორ', 'düzelt', 'διορθώστ', 'সংশোধন', 'แก้ไข', 'བཅོས', 'توزەنگ',
      'corrige', 'arregla',
    ],
  },
  {
    id: 'CONCEPT_16TH',
    pos: 'ADJ',
    posKo: '형용사',
    ko: '16세기',
    en: '16th',
    exactStems: ['16th', '16세기', 'xvi', 'хви', '١٦', '16', '16e', '16de', '16ème', '16eme', '16te', '16ten', '16ο', '16ου', '16ος', '16ης', '16-asr', '16-ئەسر', '16-го', 'მე-16', '১৬শ', 'ที่16', '1500-talet'],
    stems: ['16세기', '16th', '16ου', '16-asr', '16-ئەسر', '1500-talet', 'მე-16', 'السادس', 'བཅུ་དྲུག', '১৬শ', 'שש', 'षोडश'],
  },
  {
    id: 'CONCEPT_CENTURY',
    pos: 'NOUN',
    posKo: '명사',
    ko: '세기',
    en: 'century',
    exactStems: ['century', '세기', 'eeuw', 'αιώνα', 'للقرن', 'القرن', 'века', 'wieku', 'jahrhundert'],
    stems: ['century', 'eeuw', 'αιών', 'للقرن', 'القرن', 'საუკუნ', 'শতাব্দ', 'ศตวรรษ', 'དུས་རབས', 'jahrhundert'],
  },
  {
    id: 'CONCEPT_FORM',
    pos: 'NOUN',
    posKo: '명사',
    ko: '형태/방식',
    en: 'form',
    exactStems: ['form', '형태', 'vorm', 'μορφή', 'بشكلها', 'بشكل', 'shaklda', 'شەكىلدە', 'রূপে', 'ფორმით'],
    stems: ['vorm', 'μορφή', 'بشكل', 'ფორმ', 'shakld', 'شەكىل', 'รูปแบบ'],
  },
  {
    id: 'CONCEPT_PLEASE',
    pos: 'ADV',
    posKo: '부사',
    ko: '제발/부탁해요',
    en: 'please',
    exactStems: ['please', '제발', '부탁', 'يرجى', 'alstublieft', 'alsjeblieft', 'bitte', 'proszę', 'пожалуйста', 'iltimos', 'ილტიმოს', 'გთხოვთ', 'παρακαλώ', 'กรุณา', 'দয়া', 'lütfen'],
    stems: ['please', 'alstublieft', 'alsjeblieft', 'пожалуйста', 'iltimos', 'გთხოვთ', 'παρακαλώ', 'กรุณา', 'يرجى'],
  },
  {
    id: 'CONCEPT_MUTUAL',
    pos: 'ADV',
    posKo: '부사',
    ko: '서로간',
    en: 'each other',
    exactStems: ['서로간', '서로', 'mutually', 'onderling', 'взаимно', 'wzajemnie', 'o‘zaro', 'ўзаро', 'परस्परम्'],
    stems: ['서로', 'onderling', 'взаимн', 'wzajemn', 'ერთმანეთ', 'परस्पर'],
  },
  // Built-in sentence 2 (spb_rain_1920) & 3 (wisdom) & 4 (cp_clinic_schedule) core anchors
  {
    id: 'CONCEPT_RAIN',
    pos: 'NOUN',
    posKo: '명사',
    ko: '비',
    en: 'rain',
    exactStems: ['rain', '비가', '비', 'дождь', 'deszcz', 'dyszcz', 'regen', 'pluie', 'lluvia', 'chuva', 'жаңбыр', 'ёмғир', 'یاغمور', 'წვიმა', 'مطر', 'yağmur'],
    stems: ['дожд', 'deszcz', 'dyszcz', 'жаңбыр', 'ёмғир', 'یاغمور', 'წვიმა', 'llov', 'yağmur'],
  },
  {
    id: 'CONCEPT_BORSCHT',
    pos: 'NOUN',
    posKo: '명사',
    ko: '보르시치',
    en: 'borscht',
    exactStems: ['borscht', 'borsch', '보르시치가', '보르시치', 'борщ', 'barszcz', 'borssia', 'شوربه'],
    stems: ['borsch', '보르시', 'борщ', 'barszcz', 'borssi', 'ბორშჩ', 'شوربه'],
  },
  {
    id: 'CONCEPT_MORNING',
    pos: 'NOUN',
    posKo: '명사',
    ko: '아침',
    en: 'morning',
    exactStems: ['morning', '아침에', '아침', 'утро', 'утром', 'poranek', 'morgen', 'matin', 'mañana', 'aamuna', 'sabah', 'დილა'],
    stems: ['morning', '아침', 'poranek', 'aamuna', 'დილა'],
  },
  {
    id: 'CONCEPT_TRUTH',
    pos: 'NOUN',
    posKo: '명사',
    ko: '진실',
    en: 'truth',
    exactStems: ['truth', '진실은', '진실', 'правда', 'истина', 'prawda', 'wahrheit', 'waarheid', 'totuus', 'vérité', 'verdad', 'ჭეშმარიტება', 'haqiqat'],
    stems: ['truth', '진실', 'правд', 'prawd', 'wahrheit', 'waarheid', 'totuus', 'ჭეშმარიტ'],
  },
  {
    id: 'CONCEPT_LIGHT',
    pos: 'NOUN',
    posKo: '명사',
    ko: '빛',
    en: 'light',
    exactStems: ['light', '빛처럼', '빛', 'свет', 'światło', 'licht', 'valo', 'lumière', 'luz', 'نور', 'სინათლე'],
    stems: ['light', '빛처럼', 'światł', 'licht', 'lumière', 'სინათლ'],
  },
  {
    id: 'CONCEPT_PHARMACY',
    pos: 'NOUN',
    posKo: '명사',
    ko: '약국',
    en: 'pharmacy',
    exactStems: ['pharmacy', '약국에서', '약국', 'аптека', 'аптеке', 'apteka', 'aptece', 'apotheke', 'apotheek', 'apteekki', 'farmacia', 'pharmacie', 'აფთიაქ'],
    stems: ['pharmacy', '약국', 'аптек', 'aptek', 'apothek', 'apotheek', 'apteek', 'farmaci', 'pharmaci', 'აფთიაქ'],
  },
  {
    id: 'CONCEPT_ELEVATOR',
    pos: 'NOUN',
    posKo: '명사',
    ko: '엘리베이터',
    en: 'elevator',
    exactStems: ['elevator', 'lift', '엘리베이터로', '엘리베이터', 'лифт', 'winda', 'aufzug', 'ascenseur', 'ascensor', 'hissi'],
    stems: ['elevator', '엘리베이터', 'лифт', 'aufzug', 'ascenseur', 'ascensor', 'hissi'],
  },
  {
    id: 'CONCEPT_APARTMENT',
    pos: 'NOUN',
    posKo: '명사',
    ko: '아파트',
    en: 'apartment',
    exactStems: ['apartment', 'flat', '아파트에', '아파트', 'квартира', 'квартиру', 'mieszkanie', 'wohnung', 'appartement', 'apartamento', 'asunto'],
    stems: ['apartment', '아파트', 'квартир', 'mieszkan', 'wohnung', 'appartement', 'apartament'],
  },
];

const CONCEPT_BY_ID: Record<string, UnifiedConceptEntry> = Object.fromEntries(
  UNIFIED_CONCEPT_DICT.map((entry) => [entry.id, entry]),
);

export function getUnifiedConceptById(conceptId?: string | null): UnifiedConceptEntry | null {
  if (!conceptId) return null;
  return CONCEPT_BY_ID[conceptId] ?? null;
}

/**
 * [V1.05] 1단계: 단어에서 단일 진실 공급원(UNIFIED_CONCEPT_DICT) 개념 ID 추출
 * - exactStems 우선 매칭 (짧은 기능어 오탐 0%)
 * - stems(어간/교착어 접미사 포함) 매칭
 */
export function resolveUnifiedConcept(
  rawWord: string,
  blockId?: string,
  tokenIdx?: number,
): ResolvedUnifiedConcept | null {
  // Dialect introducer is isolated first (never misclassified as CONCEPT_THIS when sentence-initial!)
  if (typeof tokenIdx === 'number' && isDialectIntroducerToken(rawWord, tokenIdx, blockId)) {
    return null;
  }

  const clean = normalizeForConcept(rawWord);
  if (!clean) return null;
  const cleanPlain = stripGreekPolytonic(clean);

  // Pass 1: Exact match across all entries
  for (const entry of UNIFIED_CONCEPT_DICT) {
    if (entry.exactStems.includes(clean) || (cleanPlain !== clean && entry.exactStems.includes(cleanPlain))) {
      return {
        id: entry.id,
        pos: entry.pos,
        posKo: entry.posKo,
        ko: entry.ko,
        en: entry.en,
      };
    }
  }

  // Pass 2: Substring/agglutinative stem match (ordered so CONCEPT_BAKERY beats CONCEPT_BREAD)
  for (const entry of UNIFIED_CONCEPT_DICT) {
    for (const stem of entry.stems) {
      if (
        clean === stem ||
        cleanPlain === stem ||
        (stem.length >= 3 && (clean.includes(stem) || (cleanPlain !== clean && cleanPlain.includes(stem))))
      ) {
        return {
          id: entry.id,
          pos: entry.pos,
          posKo: entry.posKo,
          ko: entry.ko,
          en: entry.en,
        };
      }
    }
  }

  return null;
}

/**
 * Format Row 2 consistently as unified "ko · en" (e.g., "빵집 · bakery")
 * so English & Korean meanings NEVER contradict each other on any of the 49 blocks!
 */
export function formatUnifiedRow2Pair(ko: string, en: string): string {
  const k = (ko || '').trim();
  const e = (en || '').trim();
  if (k && e && k.toLowerCase() !== e.toLowerCase()) {
    return `${k} · ${e}`;
  }
  return k || e;
}
