import {
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
  getBlockSpec,
} from './mdsSpecs';
import { isolateRtlCapsule, sanitizeSlovakFromDisplay } from './p2gEngines';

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

const POLISH_CASE_HINTS: Record<string, [string, string]> = {
  piekarni: ['LOC(전치격)', 'in bakery'],
  górach: ['LOC(전치격)', 'in mountains'],
  górak: ['LOC(구랄 -k)', 'in mountains'],
  aptece: ['LOC(전치격)', 'at pharmacy'],
  windą: ['INS(조격)', 'by elevator'],
  windom: ['INS(구랄 -om)', 'by elevator'],
  kurczaka: ['GEN(생격)', 'of chicken'],
  zmartwień: ['GEN(생격)', 'of worries'],
  krawężniku: ['LOC(전치격)', 'by curb'],
  wejściem: ['INS(조격)', 'before entrance'],
  domu: ['GEN(생격)', 'to home'],
  mieszkania: ['GEN(생격)', 'to apartment'],
};

const RUSSIAN_CASE_HINTS: Record<string, [string, string]> = {
  булочной: ['PREP(전치격)', 'at bakery'],
  аптеке: ['PREP(전치격)', 'at pharmacy'],
  лифте: ['PREP(전치격)', 'by elevator'],
  квартиру: ['ACC(대격)', 'to apartment'],
  горах: ['PREP(전치격)', 'in mountains'],
  курицей: ['INS(조격)', 'with chicken'],
  курой: ['INS(SPb 조격)', 'with chicken'],
  бордюра: ['GEN(생격)', 'by curb'],
  поребрика: ['GEN(SPb 생격)', 'by curb'],
  подъезда: ['GEN(생격)', 'of entrance'],
  парадной: ['GEN(SPb 생격)', 'of entrance'],
  парадная: ['NOM(SPb 주격)', 'entrance hall'],
};

function analyzeSlavicFullWord(blockId: string, fullWord: string): [string, string] | null {
  const clean = fullWord.toLowerCase().replace(/^[\s.,!?;:()]+|[\s.,!?;:()]+$/g, '');
  if (blockId === 'B2' || blockId === 'B3') return POLISH_CASE_HINTS[clean] ?? null;
  if (blockId === 'B4' || blockId === 'B5') return RUSSIAN_CASE_HINTS[clean] ?? null;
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
  { conceptKey: 'TIME_NOW', pos: POS_CATEGORIES.ADV, koGloss: '지금/현재', zhGloss: '现在', enPivot: 'now', triggers: ['now', 'right', '지금', 'teraz', 'teroz', 'сейчас', 'juuri', 'nyt', 'gerade', 'jetzt', 'الْآنَ', 'الآنَ', 'الآن'] },
  { conceptKey: 'TIME_TOMORROW', pos: POS_CATEGORIES.ADV, koGloss: '내일/아침', zhGloss: '明天早上', enPivot: 'tomorrow', triggers: ['tomorrow', 'morning', '내일', '아침', 'huomenaamulla', 'jutro', 'rano', 'завтра', 'утром', 'morgen', 'früh', 'غَدًا', 'صَبَاحًا', '오늘', '아침부터', 'today', 'heute', 'dzisiaj', 'сегодняшнего'] },
  { conceptKey: 'LOC_BAKERY', pos: POS_CATEGORIES.OBJ, koGloss: '빵집에서', zhGloss: '面包店', enPivot: 'at bakery', triggers: ['bakery', '빵집의', '빵집에는', '빵집', 'leipomon', 'leipomossa', 'piekarni', 'булочной', 'bäckerei', 'الْمَخْبَزِ', 'المَخْبَزِ', 'المخبز'] },
  { conceptKey: 'ADJ_WARM', pos: POS_CATEGORIES.ADJ, koGloss: '따뜻한', zhGloss: '温热的', enPivot: 'warm', triggers: ['warm', '따뜻한', 'lämmin', 'lämmintä', 'ciepły', 'ciepłą', 'ciepłom', 'тёплый', 'тёплую', 'тёплая', 'warme', 'warmes', 'الدَّافِئُ', 'الدّافِئُ', 'السَّاخِنَةَ', 'دَافِئٌ'] },
  { conceptKey: 'NOUN_BREAD', pos: POS_CATEGORIES.SUBJ, koGloss: '빵/바톤', zhGloss: '面包', enPivot: 'bread', triggers: ['bread', '빵과', '빵', 'leipä', 'chleb', 'chlyb', 'батон', 'булка', 'brot', 'الْخُبْزُ', 'الخُبْزُ', 'الخبز'] },
  { conceptKey: 'ADJ_FRESH', pos: POS_CATEGORIES.ADJ, koGloss: '신선한', zhGloss: '新鲜的', enPivot: 'fresh', triggers: ['fresh', '신선한', '갓', '구운', '맑은', 'tuoreet', 'raikasta', 'świeże', 'świeze', 'свежие', 'чистый', 'frischen', 'frische', 'الطَّازَجُ', 'الطّازَجُ', 'نَقِيٌّ'] },
  { conceptKey: 'NOUN_DONUT', pos: POS_CATEGORIES.SUBJ, koGloss: '도넛/피쉬카', zhGloss: '甜甜圈', enPivot: 'donuts', triggers: ['donuts', 'doughnuts', '도넛은', '도넛이', '도넛', 'munkit', 'pączki', 'poncki', 'пончики', 'пышки', 'berliner', 'وَالْكَعْكُ', 'والكَعْكُ', 'الكعك'] },
  { conceptKey: 'VERB_TASTE', pos: POS_CATEGORIES.VERB, koGloss: '맛있다', zhGloss: '美味', enPivot: 'delicious', triggers: ['taste', 'good', 'delicious', 'lovely', '맛있습니다', 'maistuvat', 'hyviltä', 'pyszne', 'pysne', 'smaczne', 'smacne', 'вкусные', 'schmecken', 'lecker', 'gut', 'لَذيذٌ', 'لَذِيذٌ'] },
  { conceptKey: 'ADV_VERY', pos: POS_CATEGORIES.ADV, koGloss: '정말/매우', zhGloss: '非常', enPivot: 'really', triggers: ['really', 'very', '정말', 'todella', 'bardzo', 'barz', 'очень', 'wirklich', 'sehr', 'جِدًّا'] },
  { conceptKey: 'VERB_BE', pos: POS_CATEGORIES.AUX, koGloss: '~이다', zhGloss: '是', enPivot: 'are / is', triggers: ['are', 'is', 'są', 'som', 'jest', 'sind'] },
  { conceptKey: 'NOUN_RAIN', pos: POS_CATEGORIES.OBJ, koGloss: '비/우천', zhGloss: '下雨天', enPivot: 'rainy day', triggers: ['rainy', 'day', '비', '오는', '날', 'sateisena', 'päivänä', 'deszczowy', 'deszcowy', 'dzień', 'дождь', 'regentag', 'يَوْمٍ', 'مُمْطِرٍ'] },
  { conceptKey: 'VERB_EAT', pos: POS_CATEGORIES.VERB, koGloss: '먹는다', zhGloss: '吃', enPivot: 'eat', triggers: ['eat', '먹습니다', 'syömme', 'jemy', 'едим', 'essen', 'نَأْكُلُ'] },
  { conceptKey: 'NOUN_SHAWARMA', pos: POS_CATEGORIES.OBJ, koGloss: '샤와르마', zhGloss: '鸡肉卷', enPivot: 'shawarma', triggers: ['chicken', 'shawarma', '닭고기', '샤와르마를', 'kanashawarmaa', 'shoarmę', 'shoarme', 'kurczaka', 'kurcaka', 'шаурму', 'шаверму', 'курицей', 'курой', 'hähnchen-schawarma', 'شَاوَرْمَا', 'الدَّجَاجِ'] },
  { conceptKey: 'LOC_CURB', pos: POS_CATEGORIES.PREP, koGloss: '연석/포레브리크', zhGloss: '路缘石', enPivot: 'by curb', triggers: ['curb', 'kerb', '연석에서', 'reunakiveyksellä', 'krawężniku', 'krawenzniku', 'бордюра', 'поребрика', 'bordstein', 'الرَّصِيفِ'] },
  { conceptKey: 'LOC_ENTRANCE', pos: POS_CATEGORIES.PREP, koGloss: '현관/파라드나야', zhGloss: '门厅前', enPivot: 'entrance', triggers: ['entrance', '현관', '앞', 'sisäänkäynnin', 'wejściem', 'подъезда', 'подъезд', 'парадной', 'парадная', 'eingang', 'الْمَدْخَلِ'] },
  { conceptKey: 'NOUN_SCHEDULE', pos: POS_CATEGORIES.OBJ, koGloss: '일정/처방', zhGloss: '日程', enPivot: 'schedule', triggers: ['schedule', 'check', '처방', '약을', '받고', 'aikatauluni', 'tarkistan', 'harmonogram', 'sprawdzę', 'sprawdze', 'расписание', 'проверю', 'zeitplan', 'prüfe', 'جَدْوَلِي', 'أَتَحَقَّقُ'] },
  { conceptKey: 'LOC_PHARMACY', pos: POS_CATEGORIES.PREP, koGloss: '약국(US/UK)', zhGloss: '药店', enPivot: 'pharmacy', triggers: ['pharmacy', 'chemist', '약국에서', 'apteekissa', 'aptece', 'аптеке', 'apotheke', 'الصَّيْدَلِيَّةِ'] },
  { conceptKey: 'NOUN_ELEVATOR', pos: POS_CATEGORIES.OBJ, koGloss: '엘리베이터', zhGloss: '电梯', enPivot: 'elevator', triggers: ['elevator', 'lift', 'take', '엘리베이터로', 'hissillä', 'nousen', 'windą', 'windom', 'pojadę', 'лифте', 'поднимусь', 'aufzug', 'fahre', 'بِالْمِصْعَدِ', 'وَأَصْعَدُ'] },
  { conceptKey: 'LOC_APARTMENT', pos: POS_CATEGORIES.OBJ, koGloss: '아파트/플랫', zhGloss: '公寓', enPivot: 'apartment', triggers: ['apartment', 'flat', '올라갑니다', '아파트에', 'asuntooni', 'mieszkania', 'domu', 'квартиру', 'wohnung', 'شَقَّتِي'] },
  { conceptKey: 'LOC_MOUNTAIN', pos: POS_CATEGORIES.PREP, koGloss: '산/타트라', zhGloss: '山里', enPivot: 'in mountains', triggers: ['mountains', 'here', '산에는', '여기', 'täällä', 'vuorilla', 'tutaj', 'tukej', 'górach', 'górak', 'здесь', 'горах', 'hier', 'bergen', 'هُنَا', 'الْجِبَالِ'] },
  { conceptKey: 'NEG_NO', pos: POS_CATEGORIES.NEG, koGloss: '없다/부정', zhGloss: '没有', enPivot: 'no / none', triggers: ['no', 'worry', '없고', '걱정이', 'ei', 'ole', 'huolta', 'nie', 'ma', 'nima', 'zmartwień', 'нет', 'тревог', 'keine', 'sorgen', 'لَا', 'يُوجَدُ', 'قَلَقٌ'] },
  { conceptKey: 'NOUN_WATER', pos: POS_CATEGORIES.OBJ, koGloss: '물', zhGloss: '温水', enPivot: 'water', triggers: ['water', '물과', 'vettä', 'wodę', 'wode', 'вода', 'wasser', 'مَاءٌ'] },
  { conceptKey: 'NOUN_AIR', pos: POS_CATEGORIES.OBJ, koGloss: '공기', zhGloss: '空气', enPivot: 'air', triggers: ['air', '공기가', '있습니다', 'ilmaa', 'powietrze', 'воздух', 'luft', 'وَهَوَاءٌ'] },
  { conceptKey: 'NOUN_DOCTOR', pos: POS_CATEGORIES.SUBJ, koGloss: '의사 선생님', zhGloss: '医生', enPivot: 'doctor', triggers: ['doctor', '의사', '선생님', 'lääkäri', 'panie', 'ponie', 'doktorze', 'доктор', 'herr', 'طَبِيبُ'] },
  { conceptKey: 'NOUN_THROAT', pos: POS_CATEGORIES.SUBJ, koGloss: '목/인후', zhGloss: '喉咙痛', enPivot: 'throat hurt', triggers: ['throat', 'hurt', 'sore', '목이', '아프고', 'kurkkuni', 'kipeä', 'boli', 'gardło', 'болит', 'горло', 'hals', 'weh', 'حَلْقِي', 'يُؤْلِمُنِي'] },
  { conceptKey: 'NOUN_FEVER', pos: POS_CATEGORIES.OBJ, koGloss: '열/미열', zhGloss: '发烧', enPivot: 'mild fever', triggers: ['fever', 'mild', 'slight', 'temperature', '열이', '조금', 'lievä', 'kuume', 'lekką', 'lekkom', 'gorączkę', 'goroncke', 'температура', 'небольшая', 'leichtes', 'fieber', 'حُمَّى', 'خَفِيفَةٌ'] },
  { conceptKey: 'PRON_SELF', pos: POS_CATEGORIES.PRON, koGloss: '나/우리', zhGloss: '我/我们', enPivot: 'I / we', triggers: ['i', 'we', 'my', 'minulla', 'mnie', 'mam', 'mom', 'мы', 'я', 'меня', 'ich', 'wir', 'mein', 'meinen'] },
  { conceptKey: 'CONJ_AND', pos: POS_CATEGORIES.CONJ, koGloss: '그리고/와', zhGloss: '和', enPivot: 'and', triggers: ['and', 'ja', 'i', 'и', 'und', 'و'] },
  { conceptKey: 'DET_THIS', pos: POS_CATEGORIES.DET, koGloss: '이/그', zhGloss: '这/那', enPivot: 'this / the', triggers: ['the', 'this', 'a', '이', 'tämän', 'tässä', 'tej', 'этой', 'das', 'die', 'dieser', 'هذا', 'هٰذَا'] },
  { conceptKey: 'PREP_IN', pos: POS_CATEGORIES.PREP, koGloss: '~에/에서', zhGloss: '在', enPivot: 'in / at', triggers: ['at', 'in', 'on', 'by', 'to', 'from', 'since', 'outside', 'w', 'przy', 'przed', 'od', 'do', 'в', 'у', 'возле', 'на', 'с', 'am', 'vor', 'dem', 'an', 'einem', 'mit', 'seit', 'في', 'فِي', 'عِنْدَ', 'أَمَامَ', 'مِنْ', 'إِلَى', 'مُنْذُ'] },
];

const FORBIDDEN_ISO_CODES = new Set([
  'ar', 'pl', 'sk', 'fi', 'ru', 'de', 'en', 'ko', 'zh', 'us', 'gb', 'msa', '-', '—',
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
  return token.replace(/^[\s.,!?;:()"'،؟]+|[\s.,!?;:()"'،؟]+$/g, '').toLowerCase();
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
    if (/(?:습니다|합니다|갑니다)$/.test(token)) return POS_CATEGORIES.VERB;
    if (/(?:에서|에는|으로|로)$/.test(token)) return POS_CATEGORIES.PREP;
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
  if (word.endsWith('부터')) return '从(기점)';
  if (/[와과]$/.test(word)) return '和(병렬)';
  if (/(?:습니다|갑니다)$/.test(word)) return '动词(서술)';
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
    const slavic = tierId === 'BOT_TARGET' ? analyzeSlavicFullWord(blockId, rawWord) : null;
    const pos = lex?.pos ?? inferPos(cleanLower, tierId);
    const conceptKey = lex?.conceptKey ?? `CONCEPT_IDX_${idx % 6}`;

    const row1Label = slavic ? slavic[0] : pos.labelKo;
    let rawRow2 = '';
    if (tierId === 'TOP_EN') rawRow2 = lex?.koGloss ?? '';
    else if (tierId === 'MID_KO') rawRow2 = lex?.zhGloss ?? inferKoreanChinese(rawWord);
    else rawRow2 = slavic ? slavic[1] : (lex?.enPivot ?? '');

    let safeRow3 = blockId === 'B3' && tierId === 'BOT_TARGET'
      ? sanitizeSlovakFromDisplay(rawWord)
      : rawWord;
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
      subtitle: 'Row 1 대상 문법/격 · Row 2 영어 피벗 · Row 3 완전 단어 원문',
      cardPastelHex: spec.pastelHex,
      tokens: tokenizeTier(targetPacket.displayText, 'BOT_TARGET', spec.id, spec.isRtl),
      isRtl: spec.isRtl,
    },
  };
}

export const GRAMMAR_COMPARE_CARDS: GrammarCompareCard[] = [
  {
    id: 'cmp_finnish',
    familyTitle: '1. 핀란드어 교착어 15격 구조',
    blocksLabel: 'B1 Yleiskieli',
    pastelHex: '#A8E6CF',
    structuralHighlights: [
      '전치사 대신 명사 어미에 15종 격 접미사(-ssa 내부, -lla 표면, -sta 출처) 직접 결합',
      '모음 조화(a/o/u ↔ ä/ö/y) 및 자음 계교체(k-p-t gradation: apteekki → apteekissa)',
      '항상 첫 음절 고정 강세 + 장모음/장자음 변별(tuli 불 vs tuuli 바람)',
    ],
    contrastExampleA: 'Tämän leipomon lämmin leipä ja tuoreet munkit maistuvat todella hyviltä.',
    contrastExampleALabel: 'B1 핀란드어 교착',
    contrastBlockA: 'B1',
    contrastExampleB: 'The warm bread and fresh donuts at this bakery are really delicious.',
    contrastExampleBLabel: 'B8 영어 대조',
    contrastBlockB: 'B8',
  },
  {
    id: 'cmp_polish_goralski',
    familyTitle: '2. 폴란드어 vs 구랄 사투리 (7격 + 첫음절 강세)',
    blocksLabel: 'B2 표준 폴란드 · B3 구랄 ★',
    pastelHex: '#FFC3A0',
    structuralHighlights: [
      '표준 폴란드어는 뒤에서 2음절 강세 ↔ 구랄 사투리는 타트라 산악 첫 음절 고정 강세',
      '구랄 마주르화(sz→s, cz→c, ż→z) 적용 및 비모음 분해(są→som, pączki→poncki), rz 고어 보존',
      'UI는 100% 폴란드 문자 유지(Ciepły chlyb i świeze poncki), 발화만 sk-SK P2G(Ťeply chlyb i svjeze poncki)',
    ],
    contrastExampleA: 'Ciepły chleb i świeże pączki w tej piekarni są bardzo pyszne.',
    contrastExampleALabel: 'B2 표준 폴란드어',
    contrastBlockA: 'B2',
    contrastExampleB: 'Ciepły chlyb i świeze poncki w tej piekarni som barz pysne.',
    contrastExampleBLabel: 'B3 구랄 사투리 ★',
    contrastBlockB: 'B3',
  },
  {
    id: 'cmp_russian_spb',
    familyTitle: '3. 모스크바 표준 vs 상트페테르부르크 규범 (6격)',
    blocksLabel: 'B4 표준 러시아 · B5 SPb ★',
    pastelHex: '#A2D2FF',
    structuralHighlights: [
      'SPb 고유 어휘 + 성 일치: тёплый батон→тёплая булка, пончики→пышки, подъезд→парадная, бордюр→поребрик',
      '정서법 우회: 모스크바 [ʂn] 대신 페테르부르크 [tɕn](булочн → булочьн), дождь→дошть, 옵션 щ→шчь',
      '건조·절제 톤(ru-RU-DmitryNeural, 1.07x) · 북부 방언 오카니예 절대 미적용',
    ],
    contrastExampleA: 'Тёплый батон и свежие пончики в этой булочной очень вкусные.',
    contrastExampleALabel: 'B4 모스크바 표준',
    contrastBlockA: 'B4',
    contrastExampleB: 'Тёплая булка и свежие пышки в этой булочной очень вкусные.',
    contrastExampleBLabel: 'B5 상트페테르부르크 ★',
    contrastBlockB: 'B5',
  },
  {
    id: 'cmp_german',
    familyTitle: '4. 독일어 4격 · V2 어순 및 괄호 구문',
    blocksLabel: 'B6 Hochdeutsch',
    pastelHex: '#D4F0C7',
    structuralHighlights: [
      '평서문에서 정동사는 항상 2번째 위치(V2): "Gerade jetzt schmecken..."',
      '관사 4격 변화(Nom/Gen/Dat/Akk)로 문장 성분 명시: in dieser Bäckerei (여격)',
      '표준 Hochdeutsch 어휘(Berliner) 및 명사 첫 글자 대문자 표기',
    ],
    contrastExampleA: 'Das warme Brot und die frischen Berliner in dieser Bäckerei sind wirklich lecker.',
    contrastExampleALabel: 'B6 표준 독일어',
    contrastBlockA: 'B6',
    contrastExampleB: 'The warm bread and fresh donuts at this bakery are really delicious.',
    contrastExampleBLabel: 'B8 영어 SVO 어순',
    contrastBlockB: 'B8',
  },
  {
    id: 'cmp_arabic',
    familyTitle: '5. 표준 아랍어 푸스하 (VSO · RTL · Tashkeel)',
    blocksLabel: 'B7 MSA · فصحى',
    pastelHex: '#FFE5B4',
    structuralHighlights: [
      '핵심 모음부호(Tashkeel: َ ُ ِ ْ ّ) 보강으로 ar-SA 화자의 푸스하(MSA) 억양 유지',
      '우→좌(RTL) 렌더링 + 캡슐 단위 Unicode BiDi 격리(RLI/PDI) + 문말 جِدًّا 정규화',
      '동사-주어-목적어(VSO) 기본 어순 및 정관사 الـ 태양문자 동화',
    ],
    contrastExampleA: 'الخُبْزُ الدّافِئُ والكَعْكُ الطّازَجُ في هذا المَخْبَزِ لَذيذٌ جِدًّا.',
    contrastExampleALabel: 'B7 표준 아랍어 (Tashkeel)',
    contrastBlockA: 'B7',
    contrastExampleB: 'يَا طَبِيبُ، يُؤْلِمُنِي حَلْقِي مُنْذُ هٰذَا الصَّبَاحِ وَلَدَيَّ حُمَّى خَفِيفَةٌ.',
    contrastExampleBLabel: 'B7 VSO 임상 문장',
    contrastBlockB: 'B7',
  },
  {
    id: 'cmp_en_us_uk',
    familyTitle: '6. 미국식 영어(GenAm) vs 영국식 영어(RP)',
    blocksLabel: 'B8 US English · B9 UK English',
    pastelHex: '#E0BBE4',
    structuralHighlights: [
      'Rhoticity 대조: US는 음절말 /r/ 발음(water /ˈwɔːtər/) ↔ UK RP는 비권설(/ˈwɔːtə/)',
      '어휘·철자 대조: donuts/doughnuts, pharmacy/chemist, elevator/lift, apartment/flat, curb/kerb',
      '1순위 남성 화자 고정: B8 en-US-AndrewNeural (1.00x) vs B9 en-GB-RyanNeural (0.98x)',
    ],
    contrastExampleA: 'Tomorrow morning I check my schedule at the pharmacy and take the elevator to my apartment.',
    contrastExampleALabel: 'B8 미국식 영어 (US)',
    contrastBlockA: 'B8',
    contrastExampleB: 'Tomorrow morning I check my schedule at the chemist and take the lift to my flat.',
    contrastExampleBLabel: 'B9 영국식 영어 (UK)',
    contrastBlockB: 'B9',
  },
];
