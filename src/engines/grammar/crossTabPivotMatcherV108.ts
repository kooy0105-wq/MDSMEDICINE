// MDSMEDICINE · 쥐룡기어 V1.05
// 15종 공통 품사(SemanticRoleId) + 색상 위계(18% / 35% / 100%)
// + ConceptKeyBinderV107 + CrossTabPivotMatcherV108 (영어 허브 3단 전이 브릿지)
// + 6단계 정규화 · 숫자/시각 통합 · 유의어 클러스터 · MorphSnapCluster · 인접 구문 보조 점등

import type { CanonicalPosId } from './grammarPosColorNormalizer';

export type SemanticRoleId =
  | 'SUBJ'
  | 'VERB'
  | 'OBJ'
  | 'NOUN2'
  | 'ADJ'
  | 'ADV'
  | 'PREP'
  | 'DET'
  | 'CONJ'
  | 'FILLER'
  | 'PART_SUBJ'
  | 'PART_OBJ'
  | 'PART_LOC'
  | 'END_TENSE'
  | 'END_CONN';

export type CrossRowSyncMode = 'NONE' | 'ROLE' | 'CONCEPT';

export interface SemanticRoleSpec {
  id: SemanticRoleId;
  label: string;
  baseColor: string;
  row1Bg: string; // baseColor mixed with 18% white
  row2Bg: string; // baseColor mixed with 35% white
  row3Bg: string; // baseColor 100%
  borderColor: string;
  textColor: string;
}

export interface PuzzleTokenV105 {
  id: string;
  tab: 'KO' | 'EN' | 'BLOCK';
  index: number;
  role: SemanticRoleId;
  row1Pos: string;
  row2Meaning: string;     // BLOCK: 영어 뜻, EN: 한국어 뜻, KO: 간체중국어 뜻
  row3Raw: string;         // 해당 탭 원문
  slotKey?: string;        // SLOT_* (ConceptKeyBinderV107)
  phraseGroupId?: string;  // can+catch, wake+up 등 구문 묶음
  morphClusterId?: string; // MorphSnapCluster (어근+조사/어미 스냅)
  isPureAffix?: boolean;   // 독립 의미 없는 순수 어미(-ㄴ다, -sta 등)
}

/** Mix a hex color with pure white (#FFFFFF) by whitePercent (0..100). */
export function mixHexWithWhite(hex: string, whitePercent: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const w = Math.max(0, Math.min(100, whitePercent)) / 100;
  const mr = Math.round(r * (1 - w) + 255 * w);
  const mg = Math.round(g * (1 - w) + 255 * w);
  const mb = Math.round(b * (1 - w) + 255 * w);
  return `#${mr.toString(16).padStart(2, '0')}${mg.toString(16).padStart(2, '0')}${mb.toString(16).padStart(2, '0')}`.toUpperCase();
}

/** Darken a hex color slightly for crisp jigsaw border definition. */
function darkenHex(hex: string, darkPercent: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return '#334155';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const d = 1 - Math.max(0, Math.min(100, darkPercent)) / 100;
  const dr = Math.round(r * d);
  const dg = Math.round(g * d);
  const db = Math.round(b * d);
  return `#${dr.toString(16).padStart(2, '0')}${dg.toString(16).padStart(2, '0')}${db.toString(16).padStart(2, '0')}`.toUpperCase();
}

export const COLOR_HIERARCHY_CONFIG = {
  row1_pos_mix_white_percent: 18,
  row2_meaning_mix_white_percent: 35,
  row3_raw_base_percent: 100,
} as const;

const RAW_SEMANTIC_ROLES_15: Array<{ id: SemanticRoleId; label: string; baseColor: string }> = [
  { id: 'SUBJ', label: '주어·주체', baseColor: '#60A5FA' },
  { id: 'VERB', label: '동사·서술어', baseColor: '#34D399' },
  { id: 'OBJ', label: '목적어·대상', baseColor: '#818CF8' },
  { id: 'NOUN2', label: '명사·보어', baseColor: '#38BDF8' },
  { id: 'ADJ', label: '형용사·관형', baseColor: '#A78BFA' },
  { id: 'ADV', label: '부사·수식', baseColor: '#FBBF24' },
  { id: 'PREP', label: '전치사·후치사', baseColor: '#FB7185' },
  { id: 'DET', label: '관사·지시사', baseColor: '#94A3B8' },
  { id: 'CONJ', label: '접속사', baseColor: '#FB923C' },
  { id: 'FILLER', label: '추임새·도입어', baseColor: '#CBD5E1' },
  { id: 'PART_SUBJ', label: '주격조사', baseColor: '#93C5FD' },
  { id: 'PART_OBJ', label: '목적격조사', baseColor: '#A5B4FC' },
  { id: 'PART_LOC', label: '처소·부사격조사', baseColor: '#FDA4AF' },
  { id: 'END_TENSE', label: '시제·종결어미', baseColor: '#6EE7B7' },
  { id: 'END_CONN', label: '연결·전성어미', baseColor: '#FDE68A' },
];

export const SEMANTIC_ROLES_15: SemanticRoleSpec[] = RAW_SEMANTIC_ROLES_15.map((r) => ({
  id: r.id,
  label: r.label,
  baseColor: r.baseColor,
  row1Bg: mixHexWithWhite(r.baseColor, COLOR_HIERARCHY_CONFIG.row1_pos_mix_white_percent),
  row2Bg: mixHexWithWhite(r.baseColor, COLOR_HIERARCHY_CONFIG.row2_meaning_mix_white_percent),
  row3Bg: r.baseColor,
  borderColor: darkenHex(r.baseColor, 26),
  textColor: '#0F172A',
}));

export const SEMANTIC_ROLE_BY_ID: Record<SemanticRoleId, SemanticRoleSpec> = Object.fromEntries(
  SEMANTIC_ROLES_15.map((spec) => [spec.id, spec]),
) as Record<SemanticRoleId, SemanticRoleSpec>;

export function getSemanticRoleSpec(role: SemanticRoleId): SemanticRoleSpec {
  return SEMANTIC_ROLE_BY_ID[role] ?? SEMANTIC_ROLE_BY_ID.NOUN2;
}

/**
 * Generic POS-only slot names that MUST NEVER trigger individual word cross-tab sync
 * (only Legend chip CrossRowSyncMode === 'ROLE' may highlight by role).
 */
export const FORBIDDEN_GENERIC_SYNC_SLOTS = new Set([
  'noun',
  'verb',
  'adj',
  'adv',
  'prep',
  'det',
  'conj',
  'subj',
  'obj',
  'noun2',
  'filler',
  'part_subj',
  'part_obj',
  'part_loc',
  'end_tense',
  'end_conn',
  'slot_generic',
  'slot_noun',
  'slot_verb',
  'slot_adj',
  'slot_adv',
  'slot_prep',
  'slot_det',
  'slot_conj',
  'concept_det',
  'concept_be',
  'concept_at',
  'concept_on',
  'concept_in',
  'concept_of',
  'concept_to',
  'concept_for',
  'concept_with',
]);

export const DIALECT_FILLER_BLACKLIST = new Set([
  'tej',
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
  'no',
  'well',
]);

/** Polish & Russian MUST preserve full inflected word as 1 single piece (no morph split). */
export const FULL_WORD_NO_SPLIT_LANGS = new Set(['pl', 'ru']);

export const FULL_WORD_NO_SPLIT_BLOCK_IDS = new Set([
  'B03', 'B04', 'B05', 'N01', // Polish standard & dialects
  'B06', 'B07',               // Moscow & St. Petersburg Russian
]);

const FUNCTION_STOPWORDS = new Set([
  'of', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'by', 'with', 'from', 'and', 'or',
  'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'that', 'this',
  '은', '는', '이', '가', '을', '를', '에', '에서', '에는', '으로', '로', '의', '와', '과', '도',
]);

const ADJACENT_AUX_DETERMINERS = new Set([
  'a', 'an', 'the', 'this', 'that', 'my', 'your', 'our', 'their', 'his', 'her', 'its',
  'right', 'very', 'in', 'at', 'on', 'to', 'up', 'out', 'off',
]);

/**
 * Map CanonicalPosId + context (subject/object/introducer/affix) to the unified 15 SemanticRoleId.
 */
export function mapCanonicalPosToSemanticRole(params: {
  canonicalPos?: CanonicalPosId | string;
  isIntroducer?: boolean;
  isPureAffix?: boolean;
  explicitRole?: SemanticRoleId;
  tokenIdx?: number;
  totalTokens?: number;
  conceptKey?: string;
  surface?: string;
  hasSeenVerb?: boolean;
}): SemanticRoleId {
  if (params.explicitRole) return params.explicitRole;
  if (params.isIntroducer) return 'FILLER';

  const pos = (params.canonicalPos || '').toUpperCase();
  const concept = (params.conceptKey || '').toUpperCase();
  const cleanSurface = (params.surface || '').replace(/[\u2066-\u2069]/g, '').trim();

  if (pos === 'INTJ' || pos === 'FILLER') return 'FILLER';
  if (pos === 'VERB' || pos === 'AUX') return 'VERB';
  if (pos === 'ADJ') return 'ADJ';
  if (pos === 'ADV') return 'ADV';
  if (pos === 'PREP') return 'PREP';
  if (pos === 'DET_DEM' || pos === 'ART' || pos === 'DET') return 'DET';
  if (pos === 'CONJ') return 'CONJ';

  // Pronouns & Nouns: differentiate SUBJ / OBJ / NOUN2 consistently across all 3 tiers
  if (pos === 'PRON' || pos === 'SUBJ') {
    const low = cleanSurface.toLowerCase();
    if (/^(me|him|her|us|them|나를|저를|너를|그를|그녀를)$/.test(low)) return 'OBJ';
    return 'SUBJ';
  }
  if (pos === 'OBJ') return 'OBJ';
  if (pos === 'PART_SUBJ' || pos === 'PART_OBJ' || pos === 'PART_LOC' || pos === 'END_TENSE' || pos === 'END_CONN') {
    return pos as SemanticRoleId;
  }

  // Semantic concept-driven SUBJ / OBJ / NOUN2 consistency across EN, KO, and all 49 blocks!
  if (
    concept === 'CONCEPT_BREAD' ||
    concept === 'CONCEPT_DONUTS' ||
    concept === 'CONCEPT_DONUT' ||
    concept === 'CONCEPT_RAIN' ||
    concept === 'CONCEPT_CHAGATAI' ||
    concept === 'CONCEPT_UZBEK' ||
    concept === 'CONCEPT_COFFEE' ||
    concept === 'CONCEPT_WISDOM'
  ) {
    if (concept === 'CONCEPT_DONUTS' || concept === 'CONCEPT_DONUT' || concept === 'CONCEPT_UZBEK') {
      return 'OBJ';
    }
    return 'SUBJ';
  }
  if (
    concept === 'CONCEPT_BAKERY' ||
    concept === 'CONCEPT_CURB' ||
    concept === 'CONCEPT_ENTRANCE' ||
    concept === 'CONCEPT_FORM' ||
    concept === 'CONCEPT_CENTURY'
  ) {
    return 'NOUN2';
  }

  if (pos === 'NOUN' || pos === 'NUM') {
    if (/[가-힣]/.test(cleanSurface)) {
      if (/(은|는|이|가)$/.test(cleanSurface) && !/(에는|에서는)$/.test(cleanSurface)) return 'SUBJ';
      if (/(을|를)$/.test(cleanSurface)) return 'OBJ';
      if (/(에는|에서|에|로|으로)$/.test(cleanSurface)) return 'NOUN2';
    }
    if (params.hasSeenVerb) return 'OBJ';
    if (typeof params.tokenIdx === 'number' && params.tokenIdx <= 2) return 'SUBJ';
    return 'NOUN2';
  }

  return 'NOUN2';
}

/**
 * ConceptKeyBinderV107: bind conceptKey / gloss / surface to a canonical SLOT_* key
 * while excluding generic POS slots and isolating dialect fillers.
 */
export function bindConceptSlotKeyV107(params: {
  conceptKey?: string;
  isIntroducer?: boolean;
  isPureAffix?: boolean;
  role?: SemanticRoleId;
}): string | undefined {
  if (params.isIntroducer || params.role === 'FILLER') {
    return 'SLOT_DIALECT_FILLER';
  }
  if (params.isPureAffix) {
    return undefined;
  }
  const raw = (params.conceptKey || '').trim();
  if (!raw) return undefined;
  const upper = raw.toUpperCase();
  const lower = raw.toLowerCase();
  if (FORBIDDEN_GENERIC_SYNC_SLOTS.has(lower)) return undefined;
  if (upper === 'INTRODUCER_DIALECT' || upper === 'SLOT_DIALECT_FILLER') {
    return 'SLOT_DIALECT_FILLER';
  }
  if (upper.startsWith('SLOT_')) {
    return FORBIDDEN_GENERIC_SYNC_SLOTS.has(lower) ? undefined : upper;
  }
  if (upper.startsWith('CONCEPT_')) {
    // Normalize CONCEPT_DONUT -> SLOT_CONCEPT_DONUTS, CONCEPT_VERY -> SLOT_CONCEPT_REALLY
    if (upper === 'CONCEPT_DONUT') return 'SLOT_CONCEPT_DONUTS';
    if (upper === 'CONCEPT_VERY') return 'SLOT_CONCEPT_REALLY';
    return `SLOT_${upper}`;
  }
  return undefined;
}

/**
 * Detect multi-word English / Target phrasal groups (can + catch, wake + up, right + now, a + little, is + falling)
 * and assign shared phraseGroupId on participating tokens.
 */
export function detectPhraseGroupIds(
  tokens: Array<{ row3Raw: string; row2Meaning: string; tab: 'KO' | 'EN' | 'BLOCK' }>,
): Array<string | undefined> {
  const result: Array<string | undefined> = tokens.map(() => undefined);
  const cleanTokens = tokens.map((t) =>
    t.row3Raw
      .replace(/[\u2066-\u2069]/g, '')
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
      .toLowerCase(),
  );

  const PHRASE_PAIRS: Array<[string, string, string]> = [
    ['right', 'now', 'PHRASE_RIGHT_NOW'],
    ['wake', 'up', 'PHRASE_WAKE_UP'],
    ['wakes', 'up', 'PHRASE_WAKE_UP'],
    ['woke', 'up', 'PHRASE_WAKE_UP'],
    ['waking', 'up', 'PHRASE_WAKE_UP'],
    ['can', 'catch', 'PHRASE_CAN_CATCH'],
    ['could', 'catch', 'PHRASE_CAN_CATCH'],
    ['a', 'little', 'PHRASE_A_LITTLE'],
    ['is', 'falling', 'PHRASE_IS_FALLING'],
    ['are', 'falling', 'PHRASE_IS_FALLING'],
    ['get', 'up', 'PHRASE_WAKE_UP'],
    ['got', 'up', 'PHRASE_WAKE_UP'],
    ['ahora', 'mismo', 'PHRASE_RIGHT_NOW'],
    ['ahorita', 'mismo', 'PHRASE_RIGHT_NOW'],
    ['juuri', 'nyt', 'PHRASE_RIGHT_NOW'],
    ['gerade', 'jetzt', 'PHRASE_RIGHT_NOW'],
    ['jüst', 'nu', 'PHRASE_RIGHT_NOW'],
    ['recién', 'hechas', 'PHRASE_FRESH_BAKED'],
    ['recién', 'hechos', 'PHRASE_FRESH_BAKED'],
    ['recién', 'salidas', 'PHRASE_FRESH_BAKED'],
    ['갓', '구운', 'PHRASE_FRESH_BAKED'],
    ['жаңа', 'піскен', 'PHRASE_FRESH_BAKED'],
  ];

  for (let i = 0; i < cleanTokens.length - 1; i++) {
    const a = cleanTokens[i];
    const b = cleanTokens[i + 1];
    for (const [first, second, groupId] of PHRASE_PAIRS) {
      if (a === first && b === second) {
        result[i] = groupId;
        result[i + 1] = groupId;
        break;
      }
    }
  }

  // Also tag single-token BLOCK/KO translations whose gloss explicitly names a phrase ("right now", "wake up", "a little", "can catch")
  for (let i = 0; i < tokens.length; i++) {
    if (result[i]) continue;
    const glossLow = (tokens[i].row2Meaning || '').toLowerCase();
    if (/\b(wake\s+up|waking\s+up|woke\s+up)\b/.test(glossLow)) result[i] = 'PHRASE_WAKE_UP';
    else if (/\bcan\s+catch\b/.test(glossLow)) result[i] = 'PHRASE_CAN_CATCH';
    else if (/\ba\s+little\b/.test(glossLow)) result[i] = 'PHRASE_A_LITTLE';
    else if (/\bright\s+now\b/.test(glossLow)) result[i] = 'PHRASE_RIGHT_NOW';
  }

  return result;
}

/**
 * [3순위] 6단계 정규화 + 숫자/시각 통합(__NUM_N__) + 어간 정규화 + 영/한 유의어 클러스터(__SYN_*__)
 */
export function normalizeMeaningKeys(text: string): string[] {
  if (!text) return [];
  // Stage 1: Strip bidi marks, parenthetical annotations (GEN), (1SG), (Platt), and punctuation 100%
  const cleaned = text
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.,!?;:"'()\[\]~·•—–\-،؟।॥«»„“”’‘]/g, ' ')
    .toLowerCase()
    .trim();

  if (!cleaned) return [];

  // Stage 2: Split multi-word phrases ("I wake up", "by/across", "빵집 · bakery")
  const rawParts = cleaned.split(/[\s/|]+/).filter(Boolean);
  // Stage 3: Filter out pure function stopwords when content words exist
  const contentWords = rawParts.filter((w) => !FUNCTION_STOPWORDS.has(w));
  const targetParts = contentWords.length > 0 ? contentWords : rawParts;

  const keys = new Set<string>();
  for (const w of targetParts) {
    // Stage 4: Number & Time unification ("5", "5:00", "five", "5th", "5시", "다섯" -> __NUM_5__)
    const numKey = toUnifiedNumberKey(w);
    if (numKey) {
      keys.add(numKey);
      continue;
    }

    // Stage 5: Lightweight EN/KO stem extraction for inflected/agglutinative matching
    const stem = extractCrossMatchStem(w);

    // Stage 6: EN/KO Synonym cluster unification
    const synKey = toSynonymClusterKey(w) || (stem !== w ? toSynonymClusterKey(stem) : null);
    if (synKey) keys.add(synKey);

    keys.add(w);
    if (stem && stem.length >= 2 && stem !== w) {
      keys.add(stem);
    }
  }
  return Array.from(keys);
}

export function toUnifiedNumberKey(w: string): string | null {
  const numMap: Record<string, string> = {
    '0': '0', zero: '0', 영: '0', 공: '0',
    '1': '1', one: '1', '1st': '1', '1:00': '1', '1시': '1', 하나: '1', 한: '1', 일: '1', 첫: '1',
    '2': '2', two: '2', '2nd': '2', '2:00': '2', '2시': '2', 둘: '2', 두: '2', 이시: '2',
    '3': '3', three: '3', '3rd': '3', '3:00': '3', '3시': '3', 셋: '3', 세: '3', 삼: '3',
    '4': '4', four: '4', '4th': '4', '4:00': '4', '4시': '4', 넷: '4', 네: '4', 사: '4',
    '5': '5', '5:00': '5', five: '5', '5th': '5', '5시': '5', 다섯: '5', 오시: '5',
    '6': '6', '6:00': '6', six: '6', '6th': '6', '6시': '6', 여섯: '6',
    '7': '7', '7:00': '7', seven: '7', '7th': '7', '7시': '7', 일곱: '7',
    '8': '8', '8:00': '8', eight: '8', '8th': '8', '8시': '8', 여덟: '8',
    '9': '9', '9:00': '9', nine: '9', '9th': '9', '9시': '9', 아홉: '9',
    '10': '10', '10:00': '10', ten: '10', '10th': '10', '10시': '10', 열: '10',
    '11': '11', '11:00': '11', eleven: '11', '11th': '11', '11시': '11', 열한: '11',
    '12': '12', '12:00': '12', twelve: '12', '12th': '12', '12시': '12', 열두: '12',
    '16': '16', '16th': '16', xvi: '16', '16세기': '16', '16ου': '16', '16e': '16', '16-го': '16',
    '1920': '1920', '1920년': '1920',
  };
  if (numMap[w]) return `__NUM_${numMap[w]}__`;
  const m = w.match(/^(\d+)(?:st|nd|rd|th|시|분|세기|년|ου|ος|e|ème|te|ten|:00)?$/);
  return m ? `__NUM_${m[1]}__` : null;
}

function extractCrossMatchStem(w: string): string {
  // Korean particle stripping for agglutinative eojeols ("빵집에는" -> "빵집", "도넛이" -> "도넛")
  if (/^[가-힣]{2,}$/.test(w)) {
    const stripped = w.replace(/(에서는|에는|에서|으로|에게|까지|부터|보다|처럼|만큼|은|는|이|가|을|를|과|와|도|의|로|에)$/, '');
    if (stripped.length >= 1) return stripped;
  }
  // English lightweight inflection stemming ("donuts" -> "donut", "waking" -> "wake")
  if (/^[a-z]{4,}$/.test(w)) {
    if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
    if (w.endsWith('ing') && w.length > 5) return w.slice(0, -3);
    if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2);
    if (w.endsWith('es') && w.length > 4) return w.slice(0, -2);
    if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) return w.slice(0, -1);
  }
  return w;
}

export function toSynonymClusterKey(w: string): string | null {
  if (/^(wake|waking|woke|awake|일어난다|일어나|기상|깨)/.test(w)) return '__SYN_WAKE__';
  if (/^(bakery|제과점|빵집)/.test(w)) return '__SYN_BAKERY__';
  if (/^(warm|따뜻)/.test(w)) return '__SYN_WARM__';
  if (/^(bread|빵$|빵과|빵은|빵이|빵을)/.test(w)) return '__SYN_BREAD__';
  if (/^(fresh|freshly|신선|갓$)/.test(w)) return '__SYN_FRESH__';
  if (/^(baked|bake|구운|구워)/.test(w)) return '__SYN_BAKED__';
  if (/^(donut|donuts|doughnut|doughnuts|도넛)/.test(w)) return '__SYN_DONUT__';
  if (/^(good|tasty|delicious|lovely|맛있|좋은)/.test(w)) return '__SYN_GOOD__';
  if (/^(really|very|super|정말|매우|아주)/.test(w)) return '__SYN_REALLY__';
  if (/^(now|right|지금|바로)/.test(w)) return '__SYN_NOW__';
  if (/^(this|이$)/.test(w)) return '__SYN_THIS__';
  if (/^(taste|tastes|맛이|맛나)/.test(w)) return '__SYN_TASTE__';
  if (/^(same|똑같|같|동일)/.test(w)) return '__SYN_SAME__';
  if (/^(modern|현대)/.test(w)) return '__SYN_MODERN__';
  if (/^(leave|냅두|남기|놔두)/.test(w)) return '__SYN_LEAVE__';
  if (/^(fix|정비|고치|수정)/.test(w)) return '__SYN_FIX__';
  if (/^(chagatai|차가타이)/.test(w)) return '__SYN_CHAGATAI__';
  if (/^(uzbek|우즈벡)/.test(w)) return '__SYN_UZBEK__';
  if (/^(coffee|커피)/.test(w)) return '__SYN_COFFEE__';
  if (/^(catch|caught|catching|잡|타)/.test(w)) return '__SYN_CATCH__';
  if (/^(little|조금|약간|작은)/.test(w)) return '__SYN_LITTLE__';
  if (/^(rain|비$|비가|비는)/.test(w)) return '__SYN_RAIN__';
  if (/^(fall|falling|내리|떨어)/.test(w)) return '__SYN_FALL__';
  if (/^(curb|kerb|연석)/.test(w)) return '__SYN_CURB__';
  if (/^(entrance|현관|입구)/.test(w)) return '__SYN_ENTRANCE__';
  if (/^(borscht|보르시치)/.test(w)) return '__SYN_BORSCHT__';
  if (/^(still|아직|여전히)/.test(w)) return '__SYN_STILL__';
  if (/^(remain|remains|남아)/.test(w)) return '__SYN_REMAIN__';
  if (/^(century|세기)/.test(w)) return '__SYN_CENTURY__';
  if (/^(form|형태|방식)/.test(w)) return '__SYN_FORM__';
  if (/^(word|words|단어|문장)/.test(w)) return '__SYN_WORD__';
  return null;
}

/**
 * MorphSnapCluster splitter for agglutinative languages (Korean & Finnish ONLY).
 * NEVER splits Polish or Russian (FULL_WORD_NO_SPLIT_LANGS: ['pl', 'ru']).
 */
export interface MorphSplitPiece {
  surface: string;
  roleOverride?: SemanticRoleId;
  row1LabelOverride?: string;
  row2GlossOverride?: string;
  isPureAffix: boolean;
}

const KO_AFFIX_PATTERNS: Array<{
  re: RegExp;
  role: SemanticRoleId;
  label: string;
  zhGloss: string;
}> = [
  // Complex locative / adverbial particles
  { re: /^([가-힣]{2,})(에서는|에는|에서|에게서|에게|까지|부터|으로|로)$/, role: 'PART_LOC', label: '처소·부사격조사', zhGloss: '在/向' },
  // Objective particles
  { re: /^([가-힣]{2,})(을|를)$/, role: 'PART_OBJ', label: '목적격조사', zhGloss: '把' },
  // Subject / topic particles (exclude single-char stems or adjectives ending in -이 like 맛있다)
  { re: /^([가-힣]{2,})(은|는|이|가)$/, role: 'PART_SUBJ', label: '주격조사', zhGloss: '主语' },
  // Comitative conjunction particle ("빵과", "차가타이어와")
  { re: /^([가-힣]{1,})(과|와)$/, role: 'CONJ', label: '접속사', zhGloss: '和' },
  // Tense / polite final endings ("맛있습니다" -> "맛있" + "습니다", "정비해주세요" -> "정비해" + "주세요")
  { re: /^([가-힣]{2,})(습니다|ㅂ니다|었어요|았어요|해요|에요|예요|ㄴ다|는다|한다)$/, role: 'END_TENSE', label: '시제·종결어미', zhGloss: '终结' },
  // Connective endings ("냅두고" -> "냅두" + "고", "똑같은데" -> "똑같" + "은데")
  { re: /^([가-힣]{2,})(은데|는데|고서|면서|지만|고)$/, role: 'END_CONN', label: '연결·전성어미', zhGloss: '连接' },
];

const KO_NO_SPLIT_WORDS = new Set([
  '지금', '정말', '따뜻한', '신선한', '서로간', '현대식', '단어문장', '16세기', '구운', '어머니',
  '현관', '바깥', '연석', '보르시치', '여전히', '아직', '그러나', '그리고', '하지만', '모든',
]);

const FI_AFFIX_PATTERNS: Array<{
  re: RegExp;
  role: SemanticRoleId;
  label: string;
  enGloss: string;
}> = [
  // Inessive / Elative / Ablative / Adessive / Allative ("leipomossa" -> "leipomo"+"-ssa", "leipomosa" -> "leipomo"+"-sa", "hyviltä" -> "hyvil"+"-tä")
  { re: /^([a-zäöå]{4,}?)(ssa|ssä|sta|stä|lla|llä|lta|ltä|lle|sa|sä)$/i, role: 'PART_LOC', label: '처소·부사격조사', enGloss: '(loc)' },
];

const FI_NO_SPLIT_WORDS = new Set(['tässä', 'täsä', 'todella', 'toella', 'maistuvat', 'maistuu', 'juuri']);

export function splitAgglutinativeMorphPieces(params: {
  rawSurface: string;
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET';
  blockId: string;
}): MorphSplitPiece[] | null {
  const { rawSurface, tierId, blockId } = params;

  // Hard guard: NEVER split English, Polish, Russian, or non-agglutinative blocks
  if (tierId === 'TOP_EN') return null;
  if (FULL_WORD_NO_SPLIT_BLOCK_IDS.has(blockId)) return null;

  const trimmed = rawSurface.replace(/[\u2066-\u2069]/g, '').trim();
  const punctMatch = trimmed.match(/^(.*?)([.,!?;:؟،。！？]*)$/);
  const core = punctMatch ? punctMatch[1] : trimmed;
  const trailingPunct = punctMatch ? punctMatch[2] : '';

  if (!core) return null;

  // 1) Korean Tier (MID_KO) stem + josa/eomi snap split
  if (tierId === 'MID_KO') {
    if (KO_NO_SPLIT_WORDS.has(core) || core.length < 2) return null;
    for (const pat of KO_AFFIX_PATTERNS) {
      const m = core.match(pat.re);
      if (m) {
        const stem = m[1];
        const affix = m[2];
        // Guard against splitting lexical nouns like "우즈벡어" or "차가타이어" when ending is "어" (not in regex)
        // Guard against splitting "빵집" -> not matching; "빵과" -> stem="빵", affix="과"
        if (stem === '그리고' || stem === '지금' || stem === '정말') return null;
        return [
          {
            surface: stem,
            isPureAffix: false,
          },
          {
            surface: `-${affix}${trailingPunct}`,
            roleOverride: pat.role,
            row1LabelOverride: pat.label,
            row2GlossOverride: pat.zhGloss,
            isPureAffix: pat.role !== 'CONJ', // -과/와 has conjunction meaning; case particles & tense/conn endings are pure affixes
          },
        ];
      }
    }
    return null;
  }

  // 2) Finnish blocks (B01, B02) stem + locative case suffix snap split
  if (tierId === 'BOT_TARGET' && (blockId === 'B01' || blockId === 'B02')) {
    if (FI_NO_SPLIT_WORDS.has(core.toLowerCase())) return null;
    for (const pat of FI_AFFIX_PATTERNS) {
      const m = core.match(pat.re);
      if (m) {
        return [
          {
            surface: m[1],
            isPureAffix: false,
          },
          {
            surface: `-${m[2]}${trailingPunct}`,
            roleOverride: pat.role,
            row1LabelOverride: pat.label,
            row2GlossOverride: pat.enGloss,
            isPureAffix: true,
          },
        ];
      }
    }
  }

  return null;
}

/**
 * Helper: Extract leading auxiliary determiner if a multi-word gloss is like "a little" / "an apple" / "the bakery".
 */
function extractLeadingAuxDeterminer(gloss: string): string | null {
  const cleaned = gloss
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.,!?;:"'()\[\]~·]/g, ' ')
    .toLowerCase()
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && ADJACENT_AUX_DETERMINERS.has(parts[0]) && !FUNCTION_STOPWORDS.has(parts[1])) {
    return parts[0];
  }
  return null;
}

/**
 * [CrossTabPivotMatcherV108]
 * 3-Priority Cross-Tab Highlight Engine:
 *  - Mode 'ROLE': Legend chip batch filter highlights ALL tokens across KO/EN/BLOCK sharing the clicked SemanticRoleId.
 *  - Mode 'CONCEPT':
 *      Guard: Dialect fillers (FILLER / SLOT_DIALECT_FILLER) & pure affixes (isPureAffix) return self-only.
 *      Priority 1: phraseGroupId & ConceptKeyBinderV107 SLOT_* (blocking FORBIDDEN_GENERIC_SYNC_SLOTS).
 *      Priority 2: English-Hub 3-Tier Transitive Bridge (BLOCK Row2 <-> EN Row3 <-> EN Row2 <-> KO Row3).
 *      Priority 3: 6-Stage Normalization + N:M + Unified Numbers + Synonym Clusters + Adjacent Phrase Aux + MorphSnapCluster.
 */
export function resolveCrossTabHighlightsV108(params: {
  syncMode: CrossRowSyncMode;
  activeRoleFilter: SemanticRoleId | null;
  clicked: PuzzleTokenV105 | null;
  allTokens: { KO: PuzzleTokenV105[]; EN: PuzzleTokenV105[]; BLOCK: PuzzleTokenV105[] };
}): Set<string> {
  const { syncMode, activeRoleFilter, clicked, allTokens } = params;
  const flatAll = [...allTokens.KO, ...allTokens.EN, ...allTokens.BLOCK];

  // Mode A: Legend chip batch highlight (CrossRowSyncMode === 'ROLE')
  if (syncMode === 'ROLE' && activeRoleFilter) {
    const roleMatched = new Set<string>();
    for (const tok of flatAll) {
      if (tok.role === activeRoleFilter) {
        roleMatched.add(tok.id);
      }
    }
    return roleMatched;
  }

  if (syncMode !== 'CONCEPT' || !clicked) {
    return new Set<string>();
  }

  const matched = new Set<string>([clicked.id]);

  // Guard: Dialect filler (SLOT_DIALECT_FILLER / FILLER) & pure affixes are excluded from semantic cross-matching!
  if (
    clicked.role === 'FILLER' ||
    clicked.slotKey === 'SLOT_DIALECT_FILLER' ||
    clicked.isPureAffix
  ) {
    return matched;
  }

  // Priority 1: phraseGroupId & valid non-generic concept slot (ConceptKeyBinderV107 SLOT_*)
  if (clicked.phraseGroupId) {
    for (const t of flatAll) {
      if (t.phraseGroupId === clicked.phraseGroupId) {
        matched.add(t.id);
      }
    }
  }

  const slotLower = (clicked.slotKey || '').toLowerCase();
  const hasValidSlot =
    Boolean(clicked.slotKey) &&
    clicked.slotKey !== 'SLOT_DIALECT_FILLER' &&
    !FORBIDDEN_GENERIC_SYNC_SLOTS.has(slotLower);

  if (hasValidSlot) {
    for (const t of flatAll) {
      if (t.slotKey === clicked.slotKey && t.role !== 'FILLER' && !t.isPureAffix) {
        matched.add(t.id);
      }
    }
  }

  // Priority 2 + 3: English Hub 3-Tier Transitive Bridge (6-stage normalized N:M + numbers + synonyms)
  const hasOverlap = (a: string[], b: string[]) => a.length > 0 && b.length > 0 && a.some((k) => b.includes(k));
  const isDistinctConfirmedSlot = (cand: PuzzleTokenV105) =>
    hasValidSlot &&
    Boolean(cand.slotKey) &&
    cand.slotKey !== 'SLOT_DIALECT_FILLER' &&
    !FORBIDDEN_GENERIC_SYNC_SLOTS.has((cand.slotKey || '').toLowerCase()) &&
    cand.slotKey !== clicked.slotKey;

  if (clicked.tab === 'BLOCK') {
    const blockEnKeys = normalizeMeaningKeys(clicked.row2Meaning);
    const matchedEn = allTokens.EN.filter(
      (e) =>
        e.role !== 'FILLER' &&
        !isDistinctConfirmedSlot(e) &&
        hasOverlap(blockEnKeys, normalizeMeaningKeys(e.row3Raw)),
    );
    const leadingAux = extractLeadingAuxDeterminer(clicked.row2Meaning);

    for (const e of matchedEn) {
      matched.add(e.id);
      // Adjacent Phrase Auxiliary Highlight: e.g. BLOCK gloss "a little" -> EN "little" matched -> light immediately preceding "a" ONLY!
      if (leadingAux && e.index > 0) {
        const prevEn = allTokens.EN[e.index - 1];
        if (prevEn && prevEn.row3Raw.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase() === leadingAux) {
          matched.add(prevEn.id);
        }
      }
      const enKoKeys = normalizeMeaningKeys(e.row2Meaning);
      for (const k of allTokens.KO) {
        if (
          !k.isPureAffix &&
          k.role !== 'FILLER' &&
          !isDistinctConfirmedSlot(k) &&
          hasOverlap(enKoKeys, normalizeMeaningKeys(k.row3Raw))
        ) {
          matched.add(k.id);
        }
      }
    }
  } else if (clicked.tab === 'KO') {
    const koKeys = normalizeMeaningKeys(clicked.row3Raw);
    const matchedEn = allTokens.EN.filter(
      (e) =>
        e.role !== 'FILLER' &&
        !isDistinctConfirmedSlot(e) &&
        hasOverlap(koKeys, normalizeMeaningKeys(e.row2Meaning)),
    );
    for (const e of matchedEn) {
      matched.add(e.id);
      const enRawKeys = normalizeMeaningKeys(e.row3Raw);
      for (const b of allTokens.BLOCK) {
        if (
          b.role !== 'FILLER' &&
          !b.isPureAffix &&
          !isDistinctConfirmedSlot(b) &&
          hasOverlap(enRawKeys, normalizeMeaningKeys(b.row2Meaning))
        ) {
          matched.add(b.id);
          const leadingAux = extractLeadingAuxDeterminer(b.row2Meaning);
          if (leadingAux && e.index > 0) {
            const prevEn = allTokens.EN[e.index - 1];
            if (prevEn && prevEn.row3Raw.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase() === leadingAux) {
              matched.add(prevEn.id);
            }
          }
        }
      }
    }
  } else if (clicked.tab === 'EN') {
    const enRawKeys = normalizeMeaningKeys(clicked.row3Raw);
    const enKoKeys = normalizeMeaningKeys(clicked.row2Meaning);
    for (const b of allTokens.BLOCK) {
      if (
        b.role !== 'FILLER' &&
        !b.isPureAffix &&
        !isDistinctConfirmedSlot(b) &&
        hasOverlap(enRawKeys, normalizeMeaningKeys(b.row2Meaning))
      ) {
        matched.add(b.id);
        const leadingAux = extractLeadingAuxDeterminer(b.row2Meaning);
        if (leadingAux && clicked.index > 0) {
          const prevEn = allTokens.EN[clicked.index - 1];
          if (prevEn && prevEn.row3Raw.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase() === leadingAux) {
            matched.add(prevEn.id);
          }
        }
      }
    }
    for (const k of allTokens.KO) {
      if (
        !k.isPureAffix &&
        k.role !== 'FILLER' &&
        !isDistinctConfirmedSlot(k) &&
        hasOverlap(enKoKeys, normalizeMeaningKeys(k.row3Raw))
      ) {
        matched.add(k.id);
      }
    }
  }

  // MorphSnapCluster: whenever a stem token is highlighted, snap-highlight all affixes sharing its morphClusterId
  const matchedClusters = new Set<string>();
  for (const t of flatAll) {
    if (matched.has(t.id) && t.morphClusterId) {
      matchedClusters.add(t.morphClusterId);
    }
  }
  if (matchedClusters.size > 0) {
    for (const t of flatAll) {
      if (t.morphClusterId && matchedClusters.has(t.morphClusterId)) {
        matched.add(t.id);
      }
    }
  }

  return matched;
}
