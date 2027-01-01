import {
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
  getBlockSpec,
} from './mdsSpecs';
import { isolateRtlCapsule, sanitizeSlovakFromDisplay } from './p2gEngines';
import { sanitizeKannadaFromSanskritDisplay } from './sanskritKannadaP2gEngine';
import {
  STRICT_FORBIDDEN_ROW2_REGEX,
  lookupV102BlockLexicon,
} from '../engines/v102GrammarLexiconPatch';
import {
  classifyEnglishTokenHeuristic,
  classifyKoreanTokenHeuristic,
  classifyTargetBlockTokenDynamic,
} from '../engines/dynamicSentenceGrammarAnalyzer';
import {
  getSourceLangCodeForBlock,
  lookupInstantWordGloss,
} from '../engines/batchTokenGlossEngine';
import {
  applyDualLayerCapsuleGuard,
  type GuardPosRoleId,
} from '../engines/dualLayerProtectionGuard';
import {
  lookupEnKoDictionaryCore,
  lookupReversoContextGloss,
} from '../engines/multiSourceGlossEngine';
import { findCrossTab10xMatchedIds } from '../engines/crossTab10xSimilarityMatcher';
import {
  getCanonicalPosSpec,
  type CanonicalPosId,
} from '../engines/grammar/grammarPosColorNormalizer';
import {
  analyzeEnglishPOS,
  analyzeKoreanPOS,
  forceMatchTargetToPivot,
  getBlockPivotGroup,
  segmentTextForGrammar,
  stripSurfacePunctuation,
  type PivotGroup,
} from '../engines/grammar/dualPivotPuzzleAligner';
import { formatUnifiedRow2Pair } from '../engines/grammar/unifiedConceptDictionary';
import {
  bindConceptSlotKeyV107,
  detectPhraseGroupIds,
  getSemanticRoleSpec,
  mapCanonicalPosToSemanticRole,
  resolveCrossTabHighlightsV108,
  splitAgglutinativeMorphPieces,
  type CrossRowSyncMode,
  type PuzzleTokenV105,
  type SemanticRoleId,
} from '../engines/grammar/crossTabPivotMatcherV108';
import {
  chunkEnglishUniversalWithHints,
  chunkTargetUniversalWithHints,
  ensurePureKoreanGlossForKoSov,
  sanitizeKnownMistranslation,
  type UniversalPhraseHint,
} from '../engines/grammar/universalPhraseChunker';

export interface PosSpec {
  code: string;
  labelKo: string;
  pastelHex: string;
}

export const POS_CATEGORIES: Record<string, PosSpec> = {
  SUBJ: { code: 'SUBJ', labelKo: '주어', pastelHex: '#FFCCB6' },
  VERB: { code: 'VERB', labelKo: '동사', pastelHex: '#CDEAC0' },
  OBJ: { code: 'OBJ', labelKo: '명사', pastelHex: '#C5E4FF' },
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
  JOSA: { code: 'JOSA', labelKo: '부사격', pastelHex: '#F3D5F9' },
  EOMI: { code: 'EOMI', labelKo: '연결어미', pastelHex: '#D8F3DC' },
  FILLER: { code: 'FILLER', labelKo: '감탄사', pastelHex: '#FFF3B0' },
};

export interface GrammarTokenCapsule {
  id: string;
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET';
  pos: PosSpec;
  row1Label: string;
  row2Gloss: string;
  row3Surface: string;
  conceptKey: string;
  extraConceptKeys?: string[];
  poshTag?: string;
  isRtl: boolean;
  /** 1-based dual-pivot force-alignment link index (#1, #2, ...) */
  pivotIndex?: number;
  /** Active dual-pivot routing group for this block */
  pivotGroup?: PivotGroup;
  /** Confirmed canonical POS from dual-pivot dynamic analyzer */
  canonicalPos?: CanonicalPosId;
  /** True when token is an isolated dialect introducer (Tej, Hej, Vea, Che, Дәл, etc.) */
  isIntroducer?: boolean;
  /** Unified Korean meaning from UNIFIED_CONCEPT_DICT SSOT */
  koMeaning?: string;
  /** Unified English meaning from UNIFIED_CONCEPT_DICT SSOT */
  enMeaning?: string;
  /** Unified 15-role SemanticRoleId shared across KO / EN / 49 Blocks */
  semanticRole?: SemanticRoleId;
  /** ConceptKeyBinderV107 canonical slot key (SLOT_* / SLOT_DIALECT_FILLER) */
  slotKey?: string;
  /** Multi-word phrase binding ID (e.g. PHRASE_RIGHT_NOW, PHRASE_WAKE_UP, PHRASE_CAN_CATCH) */
  phraseGroupId?: string;
  /** MorphSnapCluster ID tying agglutinative stem + particle/ending pieces together */
  morphClusterId?: string;
  /** True when token is a pure inflectional affix/ending excluded from independent cross-matching */
  isPureAffix?: boolean;
  /** True when token is a snapped suffix piece visually attached to its preceding stem */
  isMorphTail?: boolean;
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
  pivotGroup: PivotGroup;
  topEnglishTier: GrammarCardTier;
  middleKoreanTier: GrammarCardTier;
  chineseTtsBarText: string;
  bottomTargetTier: GrammarCardTier;
}

export interface CompareFamilyGroup {
  id: string;
  familyTitle: string;
  shortTitle: string;
  blocksLabel: string;
  pastelHex: string;
  blockIds: string[];
  structuralHighlights: string[];
}

// ── GrammarVizZeroLeakGuard: blocks literal placeholders, English POS literals (noun/preposition/etc.), ISO codes, and raw echoes ──
export const FORBIDDEN_ROW2_PLACEHOLDERS = STRICT_FORBIDDEN_ROW2_REGEX;

export function isLeakedRow2Gloss(gloss: string, surface: string): boolean {
  const g = (gloss || '').trim();
  const s = (surface || '').replace(/[\u2066-\u2069]/g, '').trim();
  if (!g) return true;
  if (FORBIDDEN_ROW2_PLACEHOLDERS.test(g)) return true;
  if (g.toLowerCase() === s.toLowerCase() && !/^\d+$/.test(s)) return true;
  return false;
}

// ── Tier-Specific Precision Dictionaries (Preset 1, 2, 3, 4 complete 1:1 semantic concept binding) ──
interface TierLexEntry {
  pos: PosSpec;
  roleLabel?: string;
  gloss: string;
  conceptKey: string;
}

// (A) English Pivot -> Korean Gloss + Explicit Semantic Concept Key
// Fixes "still" -> "아직/여전히" (ADV), never mis-matched to "고요한"
export const EN_TO_KO_LEXICON: Record<string, TierLexEntry> = {
  // Preset 2: Rain outside entrance
  rain:      { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',   gloss: '비',          conceptKey: 'CONCEPT_RAIN' },
  is:        { pos: POS_CATEGORIES.AUX,  roleLabel: '조동사', gloss: '~이다',       conceptKey: 'CONCEPT_BE' },
  falling:   { pos: POS_CATEGORIES.VERB, roleLabel: '동사',   gloss: '내리고 있다', conceptKey: 'CONCEPT_FALL' },
  on:        { pos: POS_CATEGORIES.PREP, roleLabel: '전치사', gloss: '~위에',       conceptKey: 'CONCEPT_ON' },
  the:       { pos: POS_CATEGORIES.DET,  roleLabel: '관사',   gloss: '그',          conceptKey: 'CONCEPT_DET' },
  curb:      { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '연석',        conceptKey: 'CONCEPT_CURB' },
  kerb:      { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '연석',        conceptKey: 'CONCEPT_CURB' },
  outside:   { pos: POS_CATEGORIES.PREP, roleLabel: '전치사', gloss: '바깥/앞',     conceptKey: 'CONCEPT_OUTSIDE' },
  entrance:  { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '현관',        conceptKey: 'CONCEPT_ENTRANCE' },
  yet:       { pos: POS_CATEGORIES.CONJ, roleLabel: '접속사', gloss: '하지만',      conceptKey: 'CONCEPT_YET' },
  warm:      { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '따뜻한',      conceptKey: 'CONCEPT_WARM' },
  bread:     { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '빵',          conceptKey: 'CONCEPT_BREAD' },
  and:       { pos: POS_CATEGORIES.CONJ, roleLabel: '접속사', gloss: '그리고/와',   conceptKey: 'CONCEPT_AND' },
  borscht:   { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '보르시치',    conceptKey: 'CONCEPT_BORSCHT' },
  still:     { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '아직/여전히', conceptKey: 'CONCEPT_STILL' },
  remain:    { pos: POS_CATEGORIES.VERB, roleLabel: '동사',   gloss: '남아 있다',   conceptKey: 'CONCEPT_REMAIN' },

  // Preset 1: Bakery
  right:     { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '바로',        conceptKey: 'CONCEPT_NOW' },
  now:       { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '지금',        conceptKey: 'CONCEPT_NOW' },
  very:      { pos: POS_CATEGORIES.ADJ,  roleLabel: '강조어', gloss: '바로 이',     conceptKey: 'CONCEPT_NOW' },
  moment:    { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '순간',        conceptKey: 'CONCEPT_NOW' },
  fresh:     { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '신선한',      conceptKey: 'CONCEPT_FRESH' },
  freshly:   { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '갓',          conceptKey: 'CONCEPT_FRESH' },
  baked:     { pos: POS_CATEGORIES.ADJ,  roleLabel: '분사',   gloss: '구운',        conceptKey: 'CONCEPT_FRESH' },
  donuts:    { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '도넛',        conceptKey: 'CONCEPT_DONUT' },
  doughnuts: { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '도넛',        conceptKey: 'CONCEPT_DONUT' },
  at:        { pos: POS_CATEGORIES.PREP, roleLabel: '전치사', gloss: '~에서',       conceptKey: 'CONCEPT_AT' },
  this:      { pos: POS_CATEGORIES.DET,  roleLabel: '지시사', gloss: '이',          conceptKey: 'CONCEPT_THIS' },
  splendid:  { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '훌륭한',      conceptKey: 'CONCEPT_GOOD' },
  bakery:    { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '빵집',        conceptKey: 'CONCEPT_BAKERY' },
  are:       { pos: POS_CATEGORIES.VERB, roleLabel: '동사',   gloss: '~이다',       conceptKey: 'CONCEPT_BE' },
  taste:     { pos: POS_CATEGORIES.VERB, roleLabel: '동사',   gloss: '맛이 나다',   conceptKey: 'CONCEPT_TASTE' },
  really:    { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '정말',        conceptKey: 'CONCEPT_VERY' },
  super:     { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '엄청',        conceptKey: 'CONCEPT_VERY' },
  proper:    { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '제대로',      conceptKey: 'CONCEPT_VERY' },
  rather:    { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '꽤/상당히',   conceptKey: 'CONCEPT_VERY' },
  good:      { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '맛있는',      conceptKey: 'CONCEPT_GOOD' },
  lovely:    { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '아주 좋은',   conceptKey: 'CONCEPT_GOOD' },
  brilliant: { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '훌륭한',      conceptKey: 'CONCEPT_GOOD' },
  indeed:    { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '실로',        conceptKey: 'CONCEPT_VERY' },
  real:      { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '진짜',        conceptKey: 'CONCEPT_VERY' },
  beauty:    { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '최고/진품',   conceptKey: 'CONCEPT_GOOD' },
  eh:        { pos: POS_CATEGORIES.FILLER, roleLabel: '추임새', gloss: '그렇지?',   conceptKey: 'CONCEPT_FILLER' },
  colour:    { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '색깔',        conceptKey: 'CONCEPT_LIGHT' },
  flavour:   { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '풍미',        conceptKey: 'CONCEPT_TASTE' },

  // Preset 3: Quiet morning wisdom
  in:        { pos: POS_CATEGORIES.PREP, roleLabel: '전치사', gloss: '~에/안에서',  conceptKey: 'CONCEPT_IN' },
  quiet:     { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '고요한',      conceptKey: 'CONCEPT_QUIET' },
  morning:   { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '아침',        conceptKey: 'CONCEPT_MORNING' },
  truth:     { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',   gloss: '진실',        conceptKey: 'CONCEPT_TRUTH' },
  always:    { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '언제나',      conceptKey: 'CONCEPT_ALWAYS' },
  awakens:   { pos: POS_CATEGORIES.VERB, roleLabel: '동사',   gloss: '깨운다',      conceptKey: 'CONCEPT_AWAKEN' },
  mind:      { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '마음',        conceptKey: 'CONCEPT_MIND' },
  like:      { pos: POS_CATEGORIES.PREP, roleLabel: '전치사', gloss: '~처럼',       conceptKey: 'CONCEPT_LIKE' },
  clear:     { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '맑은',        conceptKey: 'CONCEPT_LIGHT' },
  light:     { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '빛',          conceptKey: 'CONCEPT_LIGHT' },

  // Preset 4: Clinic schedule
  tomorrow:  { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '내일',        conceptKey: 'CONCEPT_TOMORROW' },
  i:         { pos: POS_CATEGORIES.PRON, roleLabel: '대명사', gloss: '나는',        conceptKey: 'CONCEPT_SELF' },
  check:     { pos: POS_CATEGORIES.VERB, roleLabel: '동사',   gloss: '확인하다',    conceptKey: 'CONCEPT_SCHEDULE' },
  my:        { pos: POS_CATEGORIES.DET,  roleLabel: '소유격', gloss: '나의',        conceptKey: 'CONCEPT_SELF' },
  schedule:  { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '일정',        conceptKey: 'CONCEPT_SCHEDULE' },
  pharmacy:  { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '약국',        conceptKey: 'CONCEPT_PHARMACY' },
  chemist:   { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '약국(UK)',    conceptKey: 'CONCEPT_PHARMACY' },
  take:      { pos: POS_CATEGORIES.VERB, roleLabel: '동사',   gloss: '타다',        conceptKey: 'CONCEPT_ELEVATOR' },
  elevator:  { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '엘리베이터',  conceptKey: 'CONCEPT_ELEVATOR' },
  lift:      { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '승강기(UK)',  conceptKey: 'CONCEPT_ELEVATOR' },
  to:        { pos: POS_CATEGORIES.PREP, roleLabel: '전치사', gloss: '~로',         conceptKey: 'CONCEPT_TO' },
  apartment: { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '아파트',      conceptKey: 'CONCEPT_APARTMENT' },
  flat:      { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',   gloss: '플랫(UK)',    conceptKey: 'CONCEPT_APARTMENT' },

  // Additional literary & everyday UK English vocabulary — ensures 0% Row 2 leaks
  a:           { pos: POS_CATEGORIES.DET,  roleLabel: '부정관사', gloss: '하나의',        conceptKey: 'CONCEPT_DET' },
  upon:        { pos: POS_CATEGORIES.PREP, roleLabel: '전치사',   gloss: '~위에/즈음에',  conceptKey: 'CONCEPT_IN' },
  most:        { pos: POS_CATEGORIES.ADV,  roleLabel: '최상부사', gloss: '지극히',        conceptKey: 'CONCEPT_VERY' },
  tranquil:    { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '평온한',        conceptKey: 'CONCEPT_QUIET' },
  of:          { pos: POS_CATEGORIES.PREP, roleLabel: '전치사',   gloss: '~의',           conceptKey: 'CONCEPT_IN' },
  mornings:    { pos: POS_CATEGORIES.OBJ,  roleLabel: '복수명사', gloss: '아침들',        conceptKey: 'CONCEPT_MORNING' },
  noble:       { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '고귀한',        conceptKey: 'CONCEPT_TRUTH' },
  invariably:  { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '변함없이',      conceptKey: 'CONCEPT_ALWAYS' },
  gracefully:  { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '우아하게',      conceptKey: 'CONCEPT_AWAKEN' },
  rouses:      { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '일깨운다',      conceptKey: 'CONCEPT_AWAKEN' },
  "one's":     { pos: POS_CATEGORIES.DET,  roleLabel: '소유격',   gloss: '사람의/자신의', conceptKey: 'CONCEPT_SELF' },
  ones:        { pos: POS_CATEGORIES.DET,  roleLabel: '소유격',   gloss: '사람의/자신의', conceptKey: 'CONCEPT_SELF' },
  one:         { pos: POS_CATEGORIES.PRON, roleLabel: '대명사',   gloss: '사람(화자)',    conceptKey: 'CONCEPT_SELF' },
  intellect:   { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: '지성/마음',     conceptKey: 'CONCEPT_MIND' },
  much:        { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '매우/몹시',     conceptKey: 'CONCEPT_LIKE' },
  akin:        { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '흡사한',        conceptKey: 'CONCEPT_LIKE' },
  crystalline: { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '수정 같은',     conceptKey: 'CONCEPT_LIGHT' },
  radiance:    { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: '광채/빛',       conceptKey: 'CONCEPT_LIGHT' },
  brisk:       { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '세찬/상쾌한',   conceptKey: 'CONCEPT_RAIN' },
  descending:  { pos: POS_CATEGORIES.VERB, roleLabel: '분사동사', gloss: '내리고 있는',   conceptKey: 'CONCEPT_FALL' },
  just:        { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '바로',          conceptKey: 'CONCEPT_OUTSIDE' },
  beyond:      { pos: POS_CATEGORIES.PREP, roleLabel: '전치사',   gloss: '~너머에',       conceptKey: 'CONCEPT_OUTSIDE' },
  grand:       { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '웅장한',        conceptKey: 'CONCEPT_ENTRANCE' },
  happily:     { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '다행히/기쁘게', conceptKey: 'CONCEPT_STILL' },
  "morrow's":  { pos: POS_CATEGORIES.OBJ,  roleLabel: '소유명사', gloss: '내일의',        conceptKey: 'CONCEPT_TOMORROW' },
  morrows:     { pos: POS_CATEGORIES.OBJ,  roleLabel: '소유명사', gloss: '내일의',        conceptKey: 'CONCEPT_TOMORROW' },
  royal:       { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '왕실의',        conceptKey: 'CONCEPT_PHARMACY' },
  kindly:      { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '정중히',        conceptKey: 'CONCEPT_ELEVATOR' },
  exceedingly: { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '지극히',        conceptKey: 'CONCEPT_VERY' },
  delectable:  { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '감미로운',      conceptKey: 'CONCEPT_GOOD' },
  delighted:   { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '더없이 기쁜',   conceptKey: 'CONCEPT_GOOD' },
  must:        { pos: POS_CATEGORIES.AUX,  roleLabel: '조동사',   gloss: '~해야 한다',    conceptKey: 'CONCEPT_BE' },
  observe:     { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '살펴보다',      conceptKey: 'CONCEPT_FILLER' },
  that:        { pos: POS_CATEGORIES.CONJ, roleLabel: '접속사',   gloss: '~라는 것을',    conceptKey: 'CONCEPT_DET' },
  quite:       { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '실로/꽤',       conceptKey: 'CONCEPT_VERY' },
  remarkably:  { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '놀랍게도',      conceptKey: 'CONCEPT_VERY' },
  should:      { pos: POS_CATEGORIES.AUX,  roleLabel: '조동사',   gloss: '~하리라',       conceptKey: 'CONCEPT_BE' },
  dearly:      { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '간절히',        conceptKey: 'CONCEPT_VERY' },
  wish:        { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '소망하다',      conceptKey: 'CONCEPT_BE' },
  fancies:     { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '사료하다',      conceptKey: 'CONCEPT_SELF' },
  terribly:    { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '더없이',        conceptKey: 'CONCEPT_VERY' },
  grateful:    { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: '감사한',        conceptKey: 'CONCEPT_FILLER' },
  day:         { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: '하루',          conceptKey: 'CONCEPT_NOW' },
  you:         { pos: POS_CATEGORIES.PRON, roleLabel: '대명사',   gloss: '그대/당신',     conceptKey: 'CONCEPT_FILLER' },
};

// (B) Korean Card -> Simplified Chinese (zh-CN) Gloss + Explicit Semantic Concept Key
export const KO_TO_ZH_LEXICON: Record<string, TierLexEntry> = {
  // Preset 2: Rain outside entrance (100% coverage)
  '현관':       { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: '玄关',       conceptKey: 'CONCEPT_ENTRANCE' },
  '앞':         { pos: POS_CATEGORIES.PREP, roleLabel: '위치명사', gloss: '前面',       conceptKey: 'CONCEPT_OUTSIDE' },
  '연석에':     { pos: POS_CATEGORIES.JOSA, roleLabel: '부사격',   gloss: '在路缘上',   conceptKey: 'CONCEPT_CURB' },
  '비가':       { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',     gloss: '雨',         conceptKey: 'CONCEPT_RAIN' },
  '내리고':     { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '下着',       conceptKey: 'CONCEPT_FALL' },
  '있지만':     { pos: POS_CATEGORIES.EOMI, roleLabel: '연결어미', gloss: '但是',       conceptKey: 'CONCEPT_YET' },
  '아직':       { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '仍然',       conceptKey: 'CONCEPT_STILL' },
  '따뜻한':     { pos: POS_CATEGORIES.ADJ,  roleLabel: '관형사',   gloss: '温热的',     conceptKey: 'CONCEPT_WARM' },
  '빵과':       { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사+접속', gloss: '面包和',    conceptKey: 'CONCEPT_BREAD' },
  '보르시치가': { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',     gloss: '罗宋汤',     conceptKey: 'CONCEPT_BORSCHT' },
  '남아':       { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '留着',       conceptKey: 'CONCEPT_REMAIN' },
  '있습니다':   { pos: POS_CATEGORIES.VERB, roleLabel: '종결동사', gloss: '还有',       conceptKey: 'CONCEPT_REMAIN' },

  // Preset 1: Bakery
  '지금':       { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '现在',       conceptKey: 'CONCEPT_NOW' },
  '이':         { pos: POS_CATEGORIES.DET,  roleLabel: '지시사',   gloss: '这家',       conceptKey: 'CONCEPT_THIS' },
  '빵집에는':   { pos: POS_CATEGORIES.JOSA, roleLabel: '부사격',   gloss: '面包店里',   conceptKey: 'CONCEPT_BAKERY' },
  '갓':         { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '刚刚',       conceptKey: 'CONCEPT_FRESH' },
  '구운':       { pos: POS_CATEGORIES.ADJ,  roleLabel: '관형어',   gloss: '烤好的',     conceptKey: 'CONCEPT_FRESH' },
  '도넛이':     { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',     gloss: '甜甜圈',     conceptKey: 'CONCEPT_DONUT' },
  '정말':       { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '真的',       conceptKey: 'CONCEPT_VERY' },
  '맛있습니다': { pos: POS_CATEGORIES.VERB, roleLabel: '서술어',   gloss: '非常好吃',   conceptKey: 'CONCEPT_GOOD' },

  // Preset 3: Wisdom
  '고요한':     { pos: POS_CATEGORIES.ADJ,  roleLabel: '관형사',   gloss: '宁静的',     conceptKey: 'CONCEPT_QUIET' },
  '아침에':     { pos: POS_CATEGORIES.JOSA, roleLabel: '부사격',   gloss: '在早晨',     conceptKey: 'CONCEPT_MORNING' },
  '진실은':     { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',     gloss: '真理',       conceptKey: 'CONCEPT_TRUTH' },
  '언제나':     { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '总是',       conceptKey: 'CONCEPT_ALWAYS' },
  '맑은':       { pos: POS_CATEGORIES.ADJ,  roleLabel: '관형사',   gloss: '清澈的',     conceptKey: 'CONCEPT_LIGHT' },
  '빛처럼':     { pos: POS_CATEGORIES.PREP, roleLabel: '부사격',   gloss: '像光芒一样', conceptKey: 'CONCEPT_LIGHT' },
  '마음을':     { pos: POS_CATEGORIES.OBJ,  roleLabel: '목적어',   gloss: '心灵',       conceptKey: 'CONCEPT_MIND' },
  '깨웁니다':   { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '唤醒',       conceptKey: 'CONCEPT_AWAKEN' },

  // Preset 4: Clinic schedule
  '내일':       { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: '明天',       conceptKey: 'CONCEPT_TOMORROW' },
  '아침':       { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: '早上',       conceptKey: 'CONCEPT_MORNING' },
  '약국에서':   { pos: POS_CATEGORIES.JOSA, roleLabel: '부사격',   gloss: '在药店',     conceptKey: 'CONCEPT_PHARMACY' },
  '처방':       { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: '处方',       conceptKey: 'CONCEPT_SCHEDULE' },
  '약을':       { pos: POS_CATEGORIES.OBJ,  roleLabel: '목적어',   gloss: '药',         conceptKey: 'CONCEPT_SCHEDULE' },
  '받고':       { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '拿好并',     conceptKey: 'CONCEPT_SCHEDULE' },
  '엘리베이터로': { pos: POS_CATEGORIES.JOSA, roleLabel: '부사격', gloss: '乘电梯',     conceptKey: 'CONCEPT_ELEVATOR' },
  '아파트에':   { pos: POS_CATEGORIES.JOSA, roleLabel: '부사격',   gloss: '回公寓',     conceptKey: 'CONCEPT_APARTMENT' },
  '올라갑니다': { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: '上去',       conceptKey: 'CONCEPT_APARTMENT' },
};

// (C) B16 Kazakh -> English Pivot + Exact POS + Explicit Semantic Concept Key (100% coverage)
export const KK_TO_EN_LEXICON: Record<string, TierLexEntry> = {
  // Preset 2: Rain outside entrance (13 words 100% exact)
  'кіреберіс':       { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: 'entrance',      conceptKey: 'CONCEPT_ENTRANCE' },
  'алдындағы':       { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: 'outside/front', conceptKey: 'CONCEPT_OUTSIDE' },
  'жиектасқа':       { pos: POS_CATEGORIES.JOSA, roleLabel: '부사격',   gloss: 'on curb',       conceptKey: 'CONCEPT_CURB' },
  'жаңбыр':          { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',     gloss: 'rain',          conceptKey: 'CONCEPT_RAIN' },
  'жауып':           { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: 'falling',       conceptKey: 'CONCEPT_FALL' },
  'тұр':             { pos: POS_CATEGORIES.AUX,  roleLabel: '조동사',   gloss: 'is/keeps',      conceptKey: 'CONCEPT_BE' },
  'бірақ':           { pos: POS_CATEGORIES.CONJ, roleLabel: '접속사',   gloss: 'yet/but',       conceptKey: 'CONCEPT_YET' },
  'жылы':            { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: 'warm',          conceptKey: 'CONCEPT_WARM' },
  'нан':             { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: 'bread',         conceptKey: 'CONCEPT_BREAD' },
  'мен':             { pos: POS_CATEGORIES.CONJ, roleLabel: '접속사',   gloss: 'and',           conceptKey: 'CONCEPT_AND' },
  'борщ':            { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: 'borscht',       conceptKey: 'CONCEPT_BORSCHT' },
  'әлі':             { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: 'still',         conceptKey: 'CONCEPT_STILL' },
  'бар':             { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: 'remain/exist',  conceptKey: 'CONCEPT_REMAIN' },

  // Preset 1: Bakery
  'дәл':             { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: 'right',         conceptKey: 'CONCEPT_NOW' },
  'қазір':           { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: 'now',           conceptKey: 'CONCEPT_NOW' },
  'осы':             { pos: POS_CATEGORIES.DET,  roleLabel: '지시사',   gloss: 'this',          conceptKey: 'CONCEPT_THIS' },
  'наубайханадағы':  { pos: POS_CATEGORIES.JOSA, roleLabel: '처격명사', gloss: 'at bakery',     conceptKey: 'CONCEPT_BAKERY' },
  'жаңа':            { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: 'fresh',         conceptKey: 'CONCEPT_FRESH' },
  'піскен':          { pos: POS_CATEGORIES.ADJ,  roleLabel: '관형사',   gloss: 'baked',         conceptKey: 'CONCEPT_FRESH' },
  'бауырсақтар':     { pos: POS_CATEGORIES.OBJ,  roleLabel: '명사',     gloss: 'donuts',        conceptKey: 'CONCEPT_DONUT' },
  'өте':             { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: 'really/very',   conceptKey: 'CONCEPT_VERY' },
  'дәмді':           { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: 'delicious',     conceptKey: 'CONCEPT_GOOD' },

  // Preset 3 & 4
  'тыныш':           { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: 'quiet',         conceptKey: 'CONCEPT_QUIET' },
  'таңда':           { pos: POS_CATEGORIES.JOSA, roleLabel: '처격',     gloss: 'in morning',    conceptKey: 'CONCEPT_MORNING' },
  'шындық':          { pos: POS_CATEGORIES.SUBJ, roleLabel: '주어',     gloss: 'truth',         conceptKey: 'CONCEPT_TRUTH' },
  'әрқашан':         { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: 'always',        conceptKey: 'CONCEPT_ALWAYS' },
  'мөлдір':          { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사',   gloss: 'clear',         conceptKey: 'CONCEPT_LIGHT' },
  'нұрдай':          { pos: POS_CATEGORIES.PREP, roleLabel: '비유격',   gloss: 'like light',    conceptKey: 'CONCEPT_LIGHT' },
  'сананы':          { pos: POS_CATEGORIES.OBJ,  roleLabel: '대격',     gloss: 'the mind',      conceptKey: 'CONCEPT_MIND' },
  'оятады':          { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: 'awakens',       conceptKey: 'CONCEPT_AWAKEN' },
  'ертең':           { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: 'tomorrow',      conceptKey: 'CONCEPT_TOMORROW' },
  'таңертең':        { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',     gloss: 'morning',       conceptKey: 'CONCEPT_MORNING' },
  'дәріханада':      { pos: POS_CATEGORIES.JOSA, roleLabel: '처격',     gloss: 'at pharmacy',   conceptKey: 'CONCEPT_PHARMACY' },
  'кестемді':        { pos: POS_CATEGORIES.OBJ,  roleLabel: '대격',     gloss: 'my schedule',   conceptKey: 'CONCEPT_SCHEDULE' },
  'тексеріп':        { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: 'checking',      conceptKey: 'CONCEPT_SCHEDULE' },
  'лифтпен':         { pos: POS_CATEGORIES.JOSA, roleLabel: '조격',     gloss: 'by elevator',   conceptKey: 'CONCEPT_ELEVATOR' },
  'пәтеріме':        { pos: POS_CATEGORIES.JOSA, roleLabel: '여격',     gloss: 'to apartment',  conceptKey: 'CONCEPT_APARTMENT' },
  'көтерілемін':     { pos: POS_CATEGORIES.VERB, roleLabel: '동사',     gloss: 'go up',         conceptKey: 'CONCEPT_APARTMENT' },
};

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
  wejściem: ['INS(조격)', 'entrance'],
  krawężnik: ['ACC(대격)', 'curb'],
  krawenznik: ['ACC(구랄)', 'curb'],
};

const RUSSIAN_CASE_HINTS: Record<string, [string, string]> = {
  булочной: ['PREP(전치격)', 'at bakery'],
  аптеке: ['PREP(전치격)', 'at pharmacy'],
  лифте: ['PREP(전치격)', 'by elevator'],
  квартиру: ['ACC(대격)', 'to apartment'],
  утром: ['INS(조격)', 'in morning'],
  разум: ['ACC(대격)', 'the mind'],
  подъезда: ['GEN(생격)', 'entrance'],
  парадной: ['GEN(SPb 생격)', 'entrance'],
  парадная: ['NOM(SPb 주격)', 'entrance'],
  поребрик: ['ACC(SPb 대격)', 'curb'],
  бордюр: ['ACC(대격)', 'curb'],
};

const SANSKRIT_8CASE_HINTS: Record<string, [string, string]> = {
  'अस्मिन्': ['LOC(처격·지시)', 'in this'],
  'आपणे': ['LOC(처격 7격)', 'at bakery'],
  'उष्णा': ['NOM(주격·여성)', 'warm'],
  'उष्णं': ['NOM(주격·중성)', 'warm'],
  'रोटिका': ['NOM(주격·여성)', 'bread'],
  'नवं': ['NOM(주격·중성)', 'fresh'],
  'मोदकं': ['NOM(주격·중성)', 'donut/sweet'],
  'स्वादु': ['NOM(서술형용)', 'delicious'],
  'अस्ति': ['VERB(3인칭단수)', 'is / remains'],
  'द्वारस्य': ['GEN(속격 6격)', 'of entrance'],
  'पुरतः': ['ADV(위치부사)', 'outside/front'],
  'वृष्टिः': ['NOM(주격 1격)', 'rain'],
  'पतति': ['VERB(3인칭단수)', 'falls'],
  'तथापि': ['CONJ(역접)', 'yet / still'],
  'अद्यापि': ['ADV(시간부사)', 'still'],
  'अवशिष्टा': ['NOM(완료분사)', 'remaining'],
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
  calidum: ['NOM(주격·중성)', 'warm'],
  crustula: ['NOM(복수중성)', 'donuts/pastries'],
  recentia: ['NOM(복수중성)', 'fresh'],
  dulcia: ['NOM(서술복수)', 'delicious/sweet'],
  sunt: ['VERB(3인칭복수)', 'are'],
  pluvia: ['NOM(주격 1격)', 'rain'],
  ante: ['PREP(전치사)', 'outside/before'],
  ianuam: ['ACC(대격 4격)', 'entrance'],
  cadit: ['VERB(3인칭단수)', 'falls'],
  sed: ['CONJ(접속사)', 'yet/but'],
  adhuc: ['ADV(부사)', 'still'],
  ius: ['NOM(주격 1격)', 'borscht/broth'],
  manent: ['VERB(3인칭복수)', 'remain'],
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
  const clean = fullWord.replace(/^[\s.,!?;:()"'،؟।॥]+|[\s.,!?;:()"'،؟।॥]+$/g, '');
  const lower = clean.toLowerCase();
  if (blockId === 'B03' || blockId === 'B04' || blockId === 'B05') {
    return POLISH_CASE_HINTS[lower] ?? null;
  }
  if (blockId === 'B06' || blockId === 'B07') {
    return RUSSIAN_CASE_HINTS[lower] ?? null;
  }
  if (blockId === 'B16') return SANSKRIT_8CASE_HINTS[clean] ?? null;
  if (blockId === 'B18') return LATIN_6CASE_HINTS[lower] ?? null;
  return null;
}

interface CrossBlockLexEntry {
  conceptKey: string;
  pos: PosSpec;
  koGloss: string;
  zhGloss: string;
  enPivot: string;
  triggers: string[];
}

// Unified 16-Block Multilingual Semantic Concept Lexicon (explicit CONCEPT_* keys)
const LEXICON: CrossBlockLexEntry[] = [
  // ── Preset 2 Core Concepts (12 explicit semantic keys) ──
  {
    conceptKey: 'CONCEPT_ENTRANCE',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '현관',
    zhGloss: '玄关',
    enPivot: 'entrance',
    triggers: [
      'entrance', '현관', 'sisäänkäynnin', 'wejściem', 'подъезда', 'парадной', 'eingang',
      'المَدْخَلِ', 'الْمَدْخَلِ', 'द्वारस्य', 'ianuam', 'l’entrée', 'entrée', 'entrada', 'кіреберіс',
    ],
  },
  {
    conceptKey: 'CONCEPT_OUTSIDE',
    pos: POS_CATEGORIES.PREP,
    koGloss: '바깥/앞',
    zhGloss: '前面',
    enPivot: 'outside/front',
    triggers: [
      'outside', '앞', 'edessä', 'przed', 'у', 'am', 'أَمامَ', 'أَمَامَ',
      'पुरतः', 'ante', 'devant', 'frente', 'алдындағы',
    ],
  },
  {
    conceptKey: 'CONCEPT_CURB',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '연석',
    zhGloss: '在路缘上',
    enPivot: 'curb',
    triggers: [
      'curb', 'kerb', '연석에', 'reunakivelle', 'krawężnik', 'krawenznik', 'бордюр', 'поребрик',
      'bordstein', 'الرَّصيفِ', 'الرَّصِيفِ', 'trottoir', 'bordillo', 'cordón', 'calçada', 'жиектасқа',
    ],
  },
  {
    conceptKey: 'CONCEPT_RAIN',
    pos: POS_CATEGORIES.SUBJ,
    koGloss: '비',
    zhGloss: '雨',
    enPivot: 'rain',
    triggers: [
      'rain', '비가', 'vettä', 'deszcz', 'desc', 'дождь', 'regen',
      'المَطَرُ', 'वृष्टिः', 'pluvia', 'pluie', 'жаңбыр',
    ],
  },
  {
    conceptKey: 'CONCEPT_FALL',
    pos: POS_CATEGORIES.VERB,
    koGloss: '내리고 있다',
    zhGloss: '下着',
    enPivot: 'falling',
    triggers: [
      'falling', '내리고', 'sataa', 'pada', 'pado', 'идёт', 'fällt',
      'يَنْزِلُ', 'पतति', 'cadit', 'tombe', 'lloviendo', 'chovendo', 'жауып',
    ],
  },
  {
    conceptKey: 'CONCEPT_YET',
    pos: POS_CATEGORIES.CONJ,
    koGloss: '하지만',
    zhGloss: '但是',
    enPivot: 'yet/but',
    triggers: [
      'yet', '있지만', 'mutta', 'ale', 'но', 'aber', 'وَلَكِنْ', 'तथापि',
      'sed', 'mais', 'pero', 'mas', 'бірақ',
    ],
  },
  {
    conceptKey: 'CONCEPT_STILL',
    pos: POS_CATEGORIES.ADV,
    koGloss: '아직/여전히',
    zhGloss: '仍然',
    enPivot: 'still',
    triggers: [
      'still', '아직', 'vielä', 'wciąż', 'jeszcze', 'jesce', 'ещё', 'noch',
      'يَزالُ', 'अद्यापि', 'adhuc', 'encore', 'aún', 'todavía', 'ainda', 'әлі',
    ],
  },
  {
    conceptKey: 'CONCEPT_WARM',
    pos: POS_CATEGORIES.ADJ,
    koGloss: '따뜻한',
    zhGloss: '温热的',
    enPivot: 'warm',
    triggers: [
      'warm', '따뜻한', 'lämmin', 'lämmintä', 'ciepły', 'тёплый', 'тёплая', 'warme', 'warmes',
      'الدّافِئُ', 'الدَّافِئُ', 'دافِئٌ', 'उष्णा', 'उष्णं', 'calidus', 'calidum',
      'chaud', 'caliente', 'calentito', 'quentinho', 'жылы',
    ],
  },
  {
    conceptKey: 'CONCEPT_BREAD',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '빵',
    zhGloss: '面包',
    enPivot: 'bread',
    triggers: [
      'bread', '빵과', '빵', 'leipä', 'leipää', 'chleb', 'chlyb', 'батон', 'булка', 'brot',
      'الخُبْزُ', 'الْخُبْزُ', 'خُبْزٌ', 'रोटिका', 'panis', 'pain', 'pan', 'pão', 'нан',
    ],
  },
  {
    conceptKey: 'CONCEPT_AND',
    pos: POS_CATEGORIES.CONJ,
    koGloss: '그리고/와',
    zhGloss: '和',
    enPivot: 'and',
    triggers: ['and', 'ja', 'i', 'и', 'und', 'و', 'च', 'et', 'y', 'e', 'мен'],
  },
  {
    conceptKey: 'CONCEPT_BORSCHT',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '보르시치',
    zhGloss: '罗宋汤',
    enPivot: 'borscht',
    triggers: [
      'borscht', '보르시치가', 'borssia', 'barszcz', 'barsc', 'борщ',
      'borschtsch', 'ius', 'bortsch', 'borsch',
    ],
  },
  {
    conceptKey: 'CONCEPT_REMAIN',
    pos: POS_CATEGORIES.VERB,
    koGloss: '남아 있다',
    zhGloss: '还有',
    enPivot: 'remain',
    triggers: [
      'remain', '남아', '있습니다', 'jäljellä', 'został', 'остались', 'gibt',
      'هُناكَ', 'अवशिष्टा', 'manent', 'reste', 'quedan', 'há', 'бар',
    ],
  },

  // ── Preset 1, 3, 4 Core Concepts ──
  {
    conceptKey: 'CONCEPT_NOW',
    pos: POS_CATEGORIES.ADV,
    koGloss: '지금',
    zhGloss: '现在',
    enPivot: 'right now',
    triggers: [
      'now', 'right', '지금', 'juuri', 'nyt', 'teraz', 'teroz', 'сейчас', 'нынче', 'gerade', 'jetzt',
      'الآنَ', 'الْآنَ', 'الآن', 'अधुना', 'nunc', 'moment', 'ahora', 'mismo', 'agora', 'mesmo', 'дәл', 'қазір',
    ],
  },
  {
    conceptKey: 'CONCEPT_BAKERY',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '빵집',
    zhGloss: '面包店里',
    enPivot: 'at bakery',
    triggers: [
      'bakery', '빵집에는', '빵집의', '빵집', 'leipomossa', 'leipomon', 'piekarni', 'булочной',
      'bäckerei', 'المَخْبَزِ', 'الْمَخْبَزِ', 'आपणे', 'pistorio', 'boulangerie', 'panadería', 'padaria', 'наубайханадағы',
    ],
  },
  {
    conceptKey: 'CONCEPT_FRESH',
    pos: POS_CATEGORIES.ADJ,
    koGloss: '신선한',
    zhGloss: '新鲜的',
    enPivot: 'fresh',
    triggers: [
      'fresh', '갓', '구운', '신선한', 'tuoreet', 'świeże', 'świeze', 'свежие', 'frischen',
      'الطّازَجُ', 'الطَّازَجُ', 'नवं', 'recentia', 'frais', 'recién', 'hechas', 'salidas', 'fresquinhos', 'жаңа', 'піскен',
    ],
  },
  {
    conceptKey: 'CONCEPT_DONUT',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '도넛',
    zhGloss: '甜甜圈',
    enPivot: 'donuts',
    triggers: [
      'donuts', 'doughnuts', '도넛이', '도넛은', '도넛', 'munkit', 'pączki', 'poncki', 'пончики', 'пышки',
      'berliner', 'والكَعْكُ', 'وَالْكَعْكُ', 'मोदकं', 'crustula', 'beignets', 'rosquillas', 'facturas', 'sonhos', 'бауырсақтар',
    ],
  },
  {
    conceptKey: 'CONCEPT_TASTE',
    pos: POS_CATEGORIES.VERB,
    koGloss: '맛이 나다',
    zhGloss: '美味',
    enPivot: 'taste good',
    triggers: [
      'taste', 'maistuvat', 'schmecken',
    ],
  },
  {
    conceptKey: 'CONCEPT_GOOD',
    pos: POS_CATEGORIES.ADJ,
    koGloss: '맛있는',
    zhGloss: '非常好吃',
    enPivot: 'delicious',
    triggers: [
      'good', 'lovely', 'delicious', '맛있습니다', 'hyviltä', 'smaczne', 'smacne',
      'pyszne', 'pysne', 'вкусные', 'gut', 'lecker', 'لَذيذٌ', 'لَذِيذٌ', 'स्वादु', 'dulcia',
      'délicieux', 'buenísimas', 'riquísimas', 'deliciosos', 'дәмді',
    ],
  },
  {
    conceptKey: 'CONCEPT_VERY',
    pos: POS_CATEGORIES.ADV,
    koGloss: '정말/매우',
    zhGloss: '非常',
    enPivot: 'really/very',
    triggers: [
      'really', 'very', '정말', 'todella', 'bardzo', 'barz', 'очень', 'весьма', 'sehr', 'wirklich', 'جِدًّا',
      'अतीव', 'valde', 'vraiment', 'өте',
    ],
  },
  {
    conceptKey: 'CONCEPT_QUIET',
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
    conceptKey: 'CONCEPT_MORNING',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '아침',
    zhGloss: '早晨',
    enPivot: 'morning',
    triggers: [
      'morning', '아침에', '아침', 'aamuna', 'poranek', 'утром', 'morgen', 'früh',
      'الصَّباحِ', 'صَبَاحًا', 'प्रभाते', 'mane', 'matin', 'mañana', 'manhã', 'таңда', 'таңертең',
    ],
  },
  {
    conceptKey: 'CONCEPT_TOMORROW',
    pos: POS_CATEGORIES.ADV,
    koGloss: '내일',
    zhGloss: '明天',
    enPivot: 'tomorrow',
    triggers: ['tomorrow', '내일', 'huomenaamulla', 'jutro', 'завтра', 'غَدًا', 'श्वः', 'cras', 'demain', 'amanhã', 'ертең'],
  },
  {
    conceptKey: 'CONCEPT_TRUTH',
    pos: POS_CATEGORIES.SUBJ,
    koGloss: '진실',
    zhGloss: '真理',
    enPivot: 'truth',
    triggers: [
      'truth', '진실은', 'totuus', 'prawda', 'prowda', 'истина', 'wahrheit', 'الحَقيقَةُ',
      'सत्यं', 'veritas', 'vérité', 'verdad', 'verdade', 'шындық',
    ],
  },
  {
    conceptKey: 'CONCEPT_ALWAYS',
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
    conceptKey: 'CONCEPT_AWAKEN',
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
    conceptKey: 'CONCEPT_MIND',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '마음',
    zhGloss: '心灵',
    enPivot: 'the mind',
    triggers: [
      'mind', '마음을', 'mielen', 'umysł', 'разум', 'geist', 'العَقْلَ',
      'मनः', 'mentem', 'l’esprit', 'esprit', 'mente', 'сананы',
    ],
  },
  {
    conceptKey: 'CONCEPT_LIGHT',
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
    conceptKey: 'CONCEPT_LIKE',
    pos: POS_CATEGORIES.PREP,
    koGloss: '~처럼',
    zhGloss: '像…一样',
    enPivot: 'like/as',
    triggers: ['like', 'kuin', 'jak', 'словно', 'точно', 'wie', 'इव', 'sicut', 'comme', 'como'],
  },
  {
    conceptKey: 'CONCEPT_BE',
    pos: POS_CATEGORIES.AUX,
    koGloss: '~이다',
    zhGloss: '是',
    enPivot: 'is/are',
    triggers: [
      'is', 'are', 'on', 'jest', 'są', 'som', 'sind', 'es', 'il', 'está', 'están', 'estão',
      'अस्ति', 'sunt', 'sont', 'тұр',
    ],
  },
  {
    conceptKey: 'CONCEPT_ON',
    pos: POS_CATEGORIES.PREP,
    koGloss: '~위에',
    zhGloss: '在…上',
    enPivot: 'on',
    triggers: ['na', 'на', 'auf', 'على', 'sur', 'sobre', 'но'],
  },
  {
    conceptKey: 'CONCEPT_DET',
    pos: POS_CATEGORIES.DET,
    koGloss: '그',
    zhGloss: '那',
    enPivot: 'the',
    triggers: [
      'the', 'a', 'das', 'die', 'den', 'dem', 'le', 'la', 'les', 'du', 'une', 'el', 'las', 'una', 'o', 'os', 'uma',
    ],
  },
  {
    conceptKey: 'CONCEPT_THIS',
    pos: POS_CATEGORIES.DET,
    koGloss: '이',
    zhGloss: '这家',
    enPivot: 'this',
    triggers: ['this', '이', 'tässä', 'tej', 'этой', 'dieser', 'هذا', 'अस्मिन्', 'hoc', 'ce', 'cette', 'esta', 'desta', 'осы'],
  },
  {
    conceptKey: 'CONCEPT_AT',
    pos: POS_CATEGORIES.PREP,
    koGloss: '~에서',
    zhGloss: '在',
    enPivot: 'in/at',
    triggers: ['in', 'at', 'to', 'w', 'в', 'an', 'einem', 'في', 'فِي', 'en', 'de', 'par', 'em', 'à', 'a', 'na'],
  },
  {
    conceptKey: 'CONCEPT_PHARMACY',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '약국',
    zhGloss: '药店',
    enPivot: 'at pharmacy',
    triggers: ['pharmacy', 'chemist', '약국에서', 'apteekissa', 'aptece', 'аптеке', 'apotheke', 'الصَّيْدَلِيَّةِ', 'औषधालये', 'apotheca', 'pharmacie', 'farmacia', 'farmácia', 'дәріханада'],
  },
  {
    conceptKey: 'CONCEPT_ELEVATOR',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '엘리베이터',
    zhGloss: '电梯',
    enPivot: 'elevator/lift',
    triggers: ['elevator', 'lift', '엘리베이터로', 'hissillä', 'windą', 'windom', 'лифте', 'aufzug', 'بِالْمِصْعَدِ', 'l’ascenseur', 'ascensor', 'elevador', 'лифтпен'],
  },
  {
    conceptKey: 'CONCEPT_APARTMENT',
    pos: POS_CATEGORIES.OBJ,
    koGloss: '아파트/집',
    zhGloss: '公寓',
    enPivot: 'apartment/flat',
    triggers: ['apartment', 'flat', '아파트에', '올라갑니다', 'asuntooni', 'mieszkania', 'domu', 'квартиру', 'wohnung', 'شَقَّتِي', 'गृहमन्दिरे', 'domum', 'appartement', 'piso', 'departamento', 'apartamento', 'пәтеріме'],
  },
  {
    conceptKey: 'CONCEPT_ALL',
    pos: POS_CATEGORIES.PRON,
    koGloss: '모든 것',
    zhGloss: '一切',
    enPivot: 'everything',
    triggers: ['wszystko', 'syćko', 'всё'],
  },
  {
    conceptKey: 'CONCEPT_NEG',
    pos: POS_CATEGORIES.NEG,
    koGloss: '아니다/없다',
    zhGloss: '不',
    enPivot: 'not/no',
    triggers: ['لا', 'не', 'nie', 'nicht', 'no', 'não'],
  },
];

function normalizeToken(token: string): string {
  return token.replace(/^[\s.,!?;:()"'،؟।॥—–-]+|[\s.,!?;:()"'،؟।॥—–-]+$/g, '').toLowerCase();
}

function matchCrossBlockConcept(cleanLower: string): CrossBlockLexEntry | null {
  // Stage 1: Exact trigger match (zero false cross-language collisions like English "still" vs German "stillen")
  const exact = LEXICON.find((e) => e.triggers.includes(cleanLower));
  if (exact) return exact;
  // Stage 2: Safe suffix-inflection match only when full trigger (length >= 5) is a prefix of cleanLower
  if (cleanLower.length >= 6) {
    const stem = LEXICON.find((e) =>
      e.triggers.some((t) => t.length >= 5 && cleanLower.startsWith(t)),
    );
    if (stem) return stem;
  }
  return null;
}

function tokenizeTierWithHints(
  text: string,
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET',
  blockId: string,
  isRtl: boolean,
): { capsules: GrammarTokenCapsule[]; hints: UniversalPhraseHint[] } {
  const isEnglishTargetBlock =
    blockId === 'B13' || blockId === 'B14' || blockId === 'B15';

  let rawHints: UniversalPhraseHint[];
  if (tierId === 'TOP_EN' || (tierId === 'BOT_TARGET' && isEnglishTargetBlock)) {
    rawHints = chunkEnglishUniversalWithHints(text);
  } else if (tierId === 'BOT_TARGET') {
    const preSegmented = segmentTextForGrammar(text, blockId).filter(
      (w) => w.length > 0 && stripSurfacePunctuation(w).length > 0,
    );
    rawHints = chunkTargetUniversalWithHints(preSegmented, blockId);
  } else {
    rawHints = text
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((raw) => ({ raw }));
  }

  const validHints = rawHints.filter(
    (h) => h.raw.length > 0 && stripSurfacePunctuation(h.raw).length > 0,
  );
  const words = validHints.map((h) => h.raw);

  const rawCapsules: GrammarTokenCapsule[] = words.map((rawWord, idx) => {
    const phraseHint = validHints[idx];
    const cleanLower = normalizeToken(rawWord);

    // Priority 0: V1.02 10-block precision lexicon patch (B02, B04, B09, B11, B12, B14, B17, B21, B22, B24)
    const v102Hit =
      tierId === 'BOT_TARGET'
        ? lookupV102BlockLexicon(blockId, cleanLower, idx)
        : undefined;

    // Priority 1: Exact tier-specific lexicon (EN_TO_KO / KO_TO_ZH / KK_TO_EN)
    let tierHit: TierLexEntry | undefined;
    if (v102Hit) {
      tierHit = {
        pos: POS_CATEGORIES[v102Hit.posCode] ?? POS_CATEGORIES.OBJ,
        roleLabel: v102Hit.roleLabel,
        gloss: v102Hit.gloss,
        conceptKey: v102Hit.concept,
      };
    } else if (tierId === 'TOP_EN') {
      tierHit = EN_TO_KO_LEXICON[cleanLower];
    } else if (tierId === 'MID_KO') {
      tierHit = KO_TO_ZH_LEXICON[cleanLower];
    } else if (tierId === 'BOT_TARGET' && blockId === 'B25') {
      tierHit = KK_TO_EN_LEXICON[cleanLower];
    } else if (tierId === 'BOT_TARGET' && isEnglishTargetBlock) {
      tierHit = EN_TO_KO_LEXICON[cleanLower];
    }

    // Priority 1.5 (제1보호층): 블록 인식 다국어 즉시 사전 (스페인어 A/les vs 프랑스어 les 등 정확 분기)
    const rawInstantHit = tierHit
      ? null
      : lookupInstantWordGloss(
          rawWord,
          tierId === 'MID_KO' ? 'ko' : tierId === 'TOP_EN' ? 'en' : blockId,
        );
    const instantGlossForTier = rawInstantHit
      ? tierId === 'TOP_EN' || (tierId === 'BOT_TARGET' && isEnglishTargetBlock)
        ? rawInstantHit.ko
        : tierId === 'MID_KO'
          ? rawInstantHit.zh
          : rawInstantHit.en
      : undefined;
    const instantHit = instantGlossForTier ? rawInstantHit : null;

    // Priority 1.6: 영한사전 코어(EN_KO_DICTIONARY_CORE) & Reverso Context 사투리·문맥 사전 (0ms)
    const enKoCoreGloss =
      tierId === 'TOP_EN' || (tierId === 'BOT_TARGET' && isEnglishTargetBlock)
        ? lookupEnKoDictionaryCore(rawWord)
        : null;
    const reversoBlockGloss =
      tierId === 'BOT_TARGET' && !isEnglishTargetBlock
        ? lookupReversoContextGloss(rawWord, getSourceLangCodeForBlock(blockId))
        : null;

    // Priority 2: Cross-block semantic lexicon & full-word case inflection hints
    const crossLex = tierHit || instantHit ? null : matchCrossBlockConcept(cleanLower);
    const inflected =
      tierId === 'BOT_TARGET' && !v102Hit && !instantHit
        ? analyzeInflectedFullWord(blockId, rawWord)
        : null;

    // Priority 3: Dynamic morphological/POS & per-word cached meaning analyzer (인덱스 순번 매칭 0%!)
    const dynamicAnalyzed =
      tierId === 'MID_KO'
        ? classifyKoreanTokenHeuristic(rawWord, idx, words.length)
        : tierId === 'TOP_EN' || isEnglishTargetBlock
          ? classifyEnglishTokenHeuristic(rawWord, idx, words.length)
          : classifyTargetBlockTokenDynamic(blockId, rawWord, idx, words.length);

    const dynamicPos = POS_CATEGORIES[dynamicAnalyzed.row1RoleId] ?? POS_CATEGORIES.OBJ;
    const instantPos = instantHit
      ? (POS_CATEGORIES[instantHit.roleId] ?? POS_CATEGORIES.OBJ)
      : null;
    const pos = tierHit?.pos ?? instantPos ?? crossLex?.pos ?? dynamicPos;
    // NEVER assign arbitrary positional CONCEPT_IDX_* keys!
    const conceptKey =
      tierHit?.conceptKey ||
      instantHit?.conceptKey ||
      crossLex?.conceptKey ||
      dynamicAnalyzed.conceptKey ||
      '';

    const row1Label = inflected
      ? inflected[0]
      : (tierHit?.roleLabel ??
        instantHit?.roleLabel ??
        (crossLex ? crossLex.pos.labelKo : dynamicAnalyzed.row1Label));

    let rawRow2 = '';
    if (v102Hit) {
      rawRow2 = v102Hit.gloss;
    } else if (tierId === 'TOP_EN') {
      rawRow2 =
        phraseHint?.koMeaning ??
        tierHit?.gloss ??
        enKoCoreGloss ??
        instantGlossForTier ??
        crossLex?.koGloss ??
        dynamicAnalyzed.row2Gloss;
    } else if (tierId === 'MID_KO') {
      rawRow2 = tierHit?.gloss ?? instantGlossForTier ?? crossLex?.zhGloss ?? dynamicAnalyzed.row2Gloss;
    } else if (blockId === 'B25') {
      rawRow2 =
        phraseHint?.enMeaning ??
        tierHit?.gloss ??
        reversoBlockGloss ??
        instantGlossForTier ??
        crossLex?.enPivot ??
        dynamicAnalyzed.row2Gloss;
    } else if (isEnglishTargetBlock) {
      rawRow2 =
        phraseHint?.koMeaning ??
        tierHit?.gloss ??
        enKoCoreGloss ??
        instantGlossForTier ??
        crossLex?.koGloss ??
        dynamicAnalyzed.row2Gloss;
    } else {
      rawRow2 =
        phraseHint?.enMeaning ??
        (inflected
          ? inflected[1]
          : (reversoBlockGloss ??
            instantGlossForTier ??
            crossLex?.enPivot ??
            dynamicAnalyzed.row2Gloss));
    }

    let safeRow3 = rawWord;
    if (tierId === 'BOT_TARGET' && blockId === 'B05') {
      safeRow3 = sanitizeSlovakFromDisplay(safeRow3);
    } else if (tierId === 'BOT_TARGET' && blockId === 'B16') {
      safeRow3 = sanitizeKannadaFromSanskritDisplay(safeRow3);
    }
    if (isRtl) safeRow3 = isolateRtlCapsule(safeRow3);

    // Zero-Leak Guard + Known Mistranslation Sanitizer
    const trimmedRow2 = (rawRow2 || '').trim();
    const isForbidden = !trimmedRow2 || FORBIDDEN_ROW2_PLACEHOLDERS.test(trimmedRow2);
    const unsanitizedRow2 = isForbidden ? dynamicAnalyzed.row2Gloss : trimmedRow2;
    const finalRow2 = sanitizeKnownMistranslation(
      rawWord,
      unsanitizedRow2,
      blockId,
      tierId === 'TOP_EN' || isEnglishTargetBlock,
    );

    return {
      id: `${tierId}_${idx}_${rawWord}`,
      tierId,
      pos,
      row1Label,
      row2Gloss: finalRow2,
      row3Surface: safeRow3,
      conceptKey,
      isRtl,
    };
  });

  // 제2보호층(렌더 직전 캡슐 가드): '내용어' 전수 퇴출 + 인접 중복 뜻풀이 자동 차단
  const langHint: 'ko' | 'en' | 'target' =
    tierId === 'MID_KO'
      ? 'ko'
      : tierId === 'TOP_EN' || isEnglishTargetBlock
        ? 'en'
        : 'target';
  const guardedList = applyDualLayerCapsuleGuard(
    rawCapsules.map((c) => ({
      id: c.id,
      row1RoleId: (c.pos.code as GuardPosRoleId) || 'OBJ',
      row1Label: c.row1Label,
      row2Gloss: c.row2Gloss,
      row3Surface: c.row3Surface,
      conceptKey: c.conceptKey,
    })),
    langHint,
    blockId,
  );

  const capsules = rawCapsules.map((c, idx) => {
    const g = guardedList[idx];
    if (!g) return c;
    return {
      ...c,
      pos: POS_CATEGORIES[g.row1RoleId] ?? c.pos,
      row1Label: g.row1Label,
      row2Gloss: sanitizeKnownMistranslation(
        c.row3Surface,
        g.row2Gloss,
        blockId,
        tierId === 'TOP_EN' || isEnglishTargetBlock,
      ),
    };
  });

  return { capsules, hints: validHints };
}

function toPuzzleTokenV105(tok: GrammarTokenCapsule, index: number): PuzzleTokenV105 {
  const tab: PuzzleTokenV105['tab'] =
    tok.tierId === 'MID_KO' ? 'KO' : tok.tierId === 'TOP_EN' ? 'EN' : 'BLOCK';
  const role: SemanticRoleId =
    tok.semanticRole ??
    mapCanonicalPosToSemanticRole({
      canonicalPos: tok.canonicalPos ?? tok.pos.code,
      isIntroducer: tok.isIntroducer,
      isPureAffix: tok.isPureAffix,
      conceptKey: tok.conceptKey,
      surface: tok.row3Surface,
    });
  const slotKey =
    tok.slotKey ??
    bindConceptSlotKeyV107({
      conceptKey: tok.conceptKey,
      isIntroducer: tok.isIntroducer,
      isPureAffix: tok.isPureAffix,
      role,
    });
  // For BLOCK tokens, prefer pure English meaning in row2Meaning for English-hub bridging
  const effectiveRow2 =
    tab === 'BLOCK' && tok.enMeaning && !tok.isIntroducer && !tok.isPureAffix
      ? tok.enMeaning
      : tok.row2Gloss;

  return {
    id: tok.id,
    tab,
    index,
    role,
    row1Pos: tok.row1Label,
    row2Meaning: effectiveRow2,
    row3Raw: tok.row3Surface,
    slotKey,
    phraseGroupId: tok.phraseGroupId,
    morphClusterId: tok.morphClusterId,
    isPureAffix: tok.isPureAffix,
  };
}

/**
 * [CrossTabPivotMatcherV108] 3-Tier English-Hub Cross-Tab Highlight Matcher:
 * - Supports Legend batch role filter (syncMode = 'ROLE') across all 15 SemanticRoleId values.
 * - Supports Individual piece click (syncMode = 'CONCEPT') with 3-priority chain:
 *     1) phraseGroupId & ConceptKeyBinderV107 SLOT_* (blocking FORBIDDEN_GENERIC_SYNC_SLOTS)
 *     2) English-Hub 3-Tier Transitive Bridge (BLOCK Row2 <-> EN Row3 <-> EN Row2 <-> KO Row3)
 *     3) 6-Stage Normalization + N:M + Unified Numbers + Synonym Clusters + Adjacent Phrase Aux + MorphSnapCluster
 */
export function findCrossTabMatches(
  selected: GrammarTokenCapsule | null,
  allTabTokens: GrammarTokenCapsule[],
  options?: {
    syncMode?: CrossRowSyncMode;
    activeRoleFilter?: SemanticRoleId | null;
  },
): Set<string> {
  const syncMode: CrossRowSyncMode =
    options?.syncMode ?? (options?.activeRoleFilter ? 'ROLE' : selected ? 'CONCEPT' : 'NONE');
  if (syncMode === 'NONE') return new Set();

  const koList: PuzzleTokenV105[] = [];
  const enList: PuzzleTokenV105[] = [];
  const blockList: PuzzleTokenV105[] = [];
  let clickedV105: PuzzleTokenV105 | null = null;

  for (const tok of allTabTokens) {
    if (tok.tierId === 'MID_KO') {
      const p = toPuzzleTokenV105(tok, koList.length);
      koList.push(p);
      if (selected && tok.id === selected.id) clickedV105 = p;
    } else if (tok.tierId === 'TOP_EN') {
      const p = toPuzzleTokenV105(tok, enList.length);
      enList.push(p);
      if (selected && tok.id === selected.id) clickedV105 = p;
    } else {
      const p = toPuzzleTokenV105(tok, blockList.length);
      blockList.push(p);
      if (selected && tok.id === selected.id) clickedV105 = p;
    }
  }

  const matched = resolveCrossTabHighlightsV108({
    syncMode,
    activeRoleFilter: options?.activeRoleFilter ?? null,
    clicked: clickedV105,
    allTokens: { KO: koList, EN: enList, BLOCK: blockList },
  });

  // Preserve lightweight non-conflicting fallback ONLY when V108 matched self-only on an unregistered external word
  if (
    syncMode === 'CONCEPT' &&
    selected &&
    clickedV105 &&
    matched.size <= 1 &&
    clickedV105.role !== 'FILLER' &&
    clickedV105.slotKey !== 'SLOT_DIALECT_FILLER' &&
    !clickedV105.isPureAffix &&
    !clickedV105.slotKey
  ) {
    const fallback10x = findCrossTab10xMatchedIds(selected, allTabTokens);
    for (const id of fallback10x) {
      const tok = allTabTokens.find((t) => t.id === id);
      if (!tok) continue;
      if (tok.isIntroducer || tok.isPureAffix || tok.semanticRole === 'FILLER') continue;
      if (tok.slotKey && tok.slotKey !== clickedV105.slotKey) continue;
      matched.add(id);
    }
  }

  return matched;
}

const BUILTIN_CURATED_BUNDLE_IDS = new Set([
  'bakery',
  'spb_rain_1920',
  'wisdom',
  'cp_clinic_schedule',
]);

function isRawSelfEcho(gloss: string, surface: string): boolean {
  const g = stripSurfacePunctuation(gloss).toLowerCase();
  const s = stripSurfacePunctuation(surface).toLowerCase();
  if (!g) return true;
  if (g === s) return true;
  return false;
}

function makePosSpecFromCanonical(canonicalPos: CanonicalPosId): PosSpec {
  const spec = getCanonicalPosSpec(canonicalPos);
  return {
    code: canonicalPos,
    labelKo: spec.labelKo,
    pastelHex: spec.bgHex,
  };
}

export function buildThreeTierGrammarViz(
  selectedBlockId: string,
  bundle: MultilingualSentenceBundle,
  targetPacket: RenderedBlockPacket,
): GrammarVizResult {
  const spec = getBlockSpec(selectedBlockId);
  const pivotGroup: PivotGroup = getBlockPivotGroup(spec.id);
  const isBuiltinBundle = BUILTIN_CURATED_BUNDLE_IDS.has(bundle.id);
  const isEnglishTarget =
    spec.id === 'B13' || spec.id === 'B14' || spec.id === 'B15';

  let topTitle = '🇺🇸 영어 기준 피벗 (English Pivot)';
  let topSubtitle =
    pivotGroup === 'EN_SVO'
      ? '주 피벗 (EN-SVO · conceptId 통일) · Row 1 품사 #번호 · Row 2 한국어 뜻 · Row 3 영어 원문'
      : '보조 피벗 (영어 대조 · conceptId 통일) · Row 1 품사 #번호 · Row 2 한국어 뜻 · Row 3 영어 원문';
  let topText = bundle.englishUsText;
  let topBlockId = 'B13';

  if (selectedBlockId === 'B13' || selectedBlockId === 'B14') {
    topTitle = '🇬🇧 영국식 대조 피벗 (Everyday UK Contrast Pivot)';
    topSubtitle = `${selectedBlockId} 북미 영어와 B15 영국식 영어 (영국 시민) · RyanNeural 0.98x 자동 대조`;
    topText = bundle.englishUkText;
    topBlockId = 'B15';
  } else if (selectedBlockId === 'B15') {
    topTitle = '🇺🇸 미국식 대조 피벗 (US NYC Contrast Pivot)';
    topSubtitle = 'B15 영국식 영어 (영국 시민) · RyanNeural 0.98x와 철자·어휘·발음(NYC) 자동 대조';
    topText = bundle.englishUsText;
    topBlockId = 'B13';
  }

  // 1) Tokenize & dynamically tag English Pivot (TOP_EN) — Central Hub (0 standalone articles, idioms = 1 chunk)
  const { capsules: rawEnTokens, hints: enHints } = tokenizeTierWithHints(
    topText,
    'TOP_EN',
    topBlockId,
    false,
  );
  const enAnalyzed = analyzeEnglishPOS(
    rawEnTokens.map((t) => t.row3Surface),
    enHints,
  );
  let enSeenVerb = false;
  const enTokensBase: GrammarTokenCapsule[] = rawEnTokens.map((tok, i) => {
    const a = enAnalyzed[i];
    if (!a) return tok;
    const semanticRole = mapCanonicalPosToSemanticRole({
      canonicalPos: a.pos,
      conceptKey: a.conceptId ?? tok.conceptKey,
      surface: tok.row3Surface,
      tokenIdx: i,
      totalTokens: rawEnTokens.length,
      hasSeenVerb: enSeenVerb,
    });
    if (semanticRole === 'VERB') enSeenVerb = true;
    const roleSpec = getSemanticRoleSpec(semanticRole);
    const shouldUseUnifiedKo =
      Boolean(a.conceptId) ||
      Boolean(a.slotKey) ||
      isRawSelfEcho(tok.row2Gloss, tok.row3Surface) ||
      (!isBuiltinBundle && a.gloss.length > 0 && !/[가-힣]/.test(tok.row2Gloss));
    const finalRow2 = sanitizeKnownMistranslation(
      tok.row3Surface,
      shouldUseUnifiedKo && a.gloss ? a.gloss : tok.row2Gloss,
      topBlockId,
      true,
    );
    const conceptKey = a.conceptId ?? tok.conceptKey;
    const boundSlot = bindConceptSlotKeyV107({
      conceptKey,
      role: semanticRole,
    });
    const slotKey =
      boundSlot ??
      (a.slotKey && a.slotKey.startsWith('SLOT_') ? a.slotKey : undefined);
    return {
      ...tok,
      pos: {
        code: semanticRole,
        labelKo: roleSpec.label,
        pastelHex: roleSpec.baseColor,
      },
      canonicalPos: a.pos,
      semanticRole,
      slotKey,
      row1Label: roleSpec.label,
      row2Gloss: finalRow2,
      conceptKey,
      pivotIndex: a.pivotIndex,
      pivotGroup: 'EN_SVO',
      koMeaning: a.koMeaning || finalRow2,
      enMeaning: a.enMeaning || a.clean,
    };
  });
  const enPhraseIds = detectPhraseGroupIds(
    enTokensBase.map((t) => ({ row3Raw: t.row3Surface, row2Meaning: t.row2Gloss, tab: 'EN' })),
  );
  const enTokens: GrammarTokenCapsule[] = enTokensBase.map((t, i) =>
    enPhraseIds[i] ? { ...t, phraseGroupId: enPhraseIds[i] } : t,
  );

  // 2) Tokenize & dynamically tag Korean Pivot (MID_KO) — Row 2: 간체중국어 뜻(TTS용 유지), Row 3: 한국어 원문 + MorphSnapCluster!
  const { capsules: rawKoTokens } = tokenizeTierWithHints(bundle.koreanText, 'MID_KO', 'KO', false);
  const koAnalyzed = analyzeKoreanPOS(rawKoTokens.map((t) => t.row3Surface));
  const koTokensExpanded: GrammarTokenCapsule[] = [];
  rawKoTokens.forEach((tok, i) => {
    const a = koAnalyzed[i];
    const canonicalPos = a?.pos ?? 'NOUN';
    const conceptKey = a?.conceptId ?? tok.conceptKey;
    const semanticRole = mapCanonicalPosToSemanticRole({
      canonicalPos,
      conceptKey,
      surface: tok.row3Surface,
      tokenIdx: i,
      totalTokens: rawKoTokens.length,
    });
    const roleSpec = getSemanticRoleSpec(semanticRole);
    const shouldUseDynamicGloss =
      a &&
      (isRawSelfEcho(tok.row2Gloss, tok.row3Surface) ||
        (!isBuiltinBundle && a.gloss.length > 0 && /[가-힣]/.test(tok.row2Gloss)));
    const finalRow2 = shouldUseDynamicGloss && a?.gloss ? a.gloss : tok.row2Gloss;
    const slotKey = bindConceptSlotKeyV107({
      conceptKey,
      role: semanticRole,
    });

    const morphPieces = splitAgglutinativeMorphPieces({
      rawSurface: tok.row3Surface,
      tierId: 'MID_KO',
      blockId: 'KO',
    });

    if (morphPieces && morphPieces.length === 2) {
      const clusterId = `MC_KO_${i}`;
      const [stemPiece, tailPiece] = morphPieces;
      const tailRole = tailPiece.roleOverride ?? 'PART_LOC';
      const tailRoleSpec = getSemanticRoleSpec(tailRole);
      const tailConcept = tailRole === 'CONJ' ? 'CONCEPT_AND' : '';
      const tailSlot = tailRole === 'CONJ' ? 'SLOT_CONCEPT_AND' : undefined;

      koTokensExpanded.push({
        ...tok,
        id: `${tok.id}_stem`,
        pos: {
          code: semanticRole,
          labelKo: roleSpec.label,
          pastelHex: roleSpec.baseColor,
        },
        canonicalPos,
        semanticRole,
        slotKey,
        row1Label: roleSpec.label,
        row2Gloss: finalRow2,
        row3Surface: stemPiece.surface,
        conceptKey,
        pivotIndex: a?.pivotIndex,
        pivotGroup: 'KO_SOV',
        koMeaning: a?.koMeaning || stemPiece.surface,
        enMeaning: a?.enMeaning,
        morphClusterId: clusterId,
        isPureAffix: false,
        isMorphTail: false,
      });

      koTokensExpanded.push({
        ...tok,
        id: `${tok.id}_tail`,
        pos: {
          code: tailRole,
          labelKo: tailRoleSpec.label,
          pastelHex: tailRoleSpec.baseColor,
        },
        canonicalPos: tailRole === 'CONJ' ? 'CONJ' : 'PREP',
        semanticRole: tailRole,
        slotKey: tailSlot,
        row1Label: tailRoleSpec.label,
        row2Gloss: tailPiece.row2GlossOverride ?? '助',
        row3Surface: tailPiece.surface,
        conceptKey: tailConcept,
        pivotIndex: undefined,
        pivotGroup: 'KO_SOV',
        koMeaning: tailPiece.surface,
        enMeaning: tailRole === 'CONJ' ? 'and' : '',
        morphClusterId: clusterId,
        isPureAffix: tailPiece.isPureAffix,
        isMorphTail: true,
      });
    } else {
      koTokensExpanded.push({
        ...tok,
        pos: {
          code: semanticRole,
          labelKo: roleSpec.label,
          pastelHex: roleSpec.baseColor,
        },
        canonicalPos,
        semanticRole,
        slotKey,
        row1Label: roleSpec.label,
        row2Gloss: finalRow2,
        conceptKey,
        pivotIndex: a?.pivotIndex,
        pivotGroup: 'KO_SOV',
        koMeaning: a?.koMeaning || tok.row3Surface,
        enMeaning: a?.enMeaning,
      });
    }
  });
  const koPhraseIds = detectPhraseGroupIds(
    koTokensExpanded.map((t) => ({ row3Raw: t.row3Surface, row2Meaning: t.enMeaning || t.row2Gloss, tab: 'KO' })),
  );
  const koTokens: GrammarTokenCapsule[] = koTokensExpanded.map((t, i) =>
    koPhraseIds[i] ? { ...t, phraseGroupId: koPhraseIds[i] } : t,
  );

  // Build quick lookup from English hub by conceptId so SOV blocks also get exact English Row 2!
  const enHubByConcept = new Map<string, GrammarTokenCapsule>();
  for (const eTok of enTokens) {
    if (eTok.conceptKey && eTok.conceptKey.startsWith('CONCEPT_') && !enHubByConcept.has(eTok.conceptKey)) {
      enHubByConcept.set(eTok.conceptKey, eTok);
    }
  }

  // 3) Tokenize Target Tier (49 Blocks) — Universal Phrase Chunker (0 standalone articles, idioms & compound NPs = 1 piece)
  const { capsules: rawBotTokens, hints: botHints } = tokenizeTierWithHints(
    targetPacket.displayText,
    'BOT_TARGET',
    spec.id,
    spec.isRtl,
  );
  const activePivotAnalyzed = pivotGroup === 'KO_SOV' ? koAnalyzed : enAnalyzed;
  const alignedTargets = forceMatchTargetToPivot({
    blockId: spec.id,
    targetSurfaces: rawBotTokens.map((t) => t.row3Surface),
    targetHints: botHints,
    pivotTokens: activePivotAnalyzed,
    pivotGroup,
  });

  let botSeenVerb = false;
  const botTokensExpanded: GrammarTokenCapsule[] = [];

  rawBotTokens.forEach((tok, i) => {
    const al = alignedTargets[i];
    if (!al) {
      botTokensExpanded.push({ ...tok, pivotGroup });
      return;
    }

    // A) Isolated Dialect Filler / Introducer (Tej, Hej, Słuchej, Łoj, Vea, Che, Дәл, Moin, Servus, etc.)
    if (al.isIntroducer) {
      const fillerSpec = getSemanticRoleSpec('FILLER');
      botTokensExpanded.push({
        ...tok,
        pos: {
          code: 'FILLER',
          labelKo: fillerSpec.label,
          pastelHex: fillerSpec.baseColor,
        },
        canonicalPos: 'INTJ',
        semanticRole: 'FILLER',
        slotKey: 'SLOT_DIALECT_FILLER',
        row1Label: fillerSpec.label,
        row2Gloss: `추임새 · ${al.clean}`,
        conceptKey: 'SLOT_DIALECT_FILLER',
        pivotIndex: undefined,
        pivotGroup,
        isIntroducer: true,
        koMeaning: '추임새·도입어',
        enMeaning: '',
      });
      return;
    }

    const conceptKey = al.conceptId ?? tok.conceptKey;
    const semanticRole = mapCanonicalPosToSemanticRole({
      canonicalPos: al.pos,
      conceptKey,
      surface: tok.row3Surface,
      tokenIdx: i,
      totalTokens: rawBotTokens.length,
      hasSeenVerb: botSeenVerb,
    });
    if (semanticRole === 'VERB') botSeenVerb = true;
    const roleSpec = getSemanticRoleSpec(semanticRole);
    const boundSlot = bindConceptSlotKeyV107({
      conceptKey,
      role: semanticRole,
    });
    const slotKey =
      boundSlot ??
      (al.slotKey && al.slotKey.startsWith('SLOT_') ? al.slotKey : undefined);

    // Resolve strict English meaning for English-hub 3-tier bridge (BLOCK enMeaning <-> EN Row 3)
    const hubEnTok = conceptKey ? enHubByConcept.get(conceptKey) : undefined;
    const cleanTokRow2 = stripSurfacePunctuation(tok.row2Gloss);
    const existingRow2IsEnglish =
      Boolean(cleanTokRow2) &&
      /[a-zA-Z]/.test(cleanTokRow2) &&
      !/[가-힣]/.test(cleanTokRow2) &&
      !isRawSelfEcho(tok.row2Gloss, tok.row3Surface);

    const rawResolvedEnglish =
      al.enMeaning ||
      (hubEnTok ? stripSurfacePunctuation(hubEnTok.row3Surface).toLowerCase() : '') ||
      (existingRow2IsEnglish ? cleanTokRow2 : '') ||
      (pivotGroup === 'EN_SVO' && /[a-zA-Z]/.test(al.pivotWord) ? al.pivotWord : '');
    const resolvedEnglishMeaning = sanitizeKnownMistranslation(
      tok.row3Surface,
      rawResolvedEnglish,
      spec.id,
      false,
    );

    let finalRow2: string;
    if (isEnglishTarget) {
      // English target blocks (B13/B14/B15): contrast with Korean gloss in Row 2
      const enSelf = analyzeEnglishPOS([tok.row3Surface], [botHints[i]])[0];
      const rawEnKo =
        al.koMeaning ||
        (isRawSelfEcho(tok.row2Gloss, tok.row3Surface) && enSelf?.gloss ? enSelf.gloss : tok.row2Gloss);
      finalRow2 = sanitizeKnownMistranslation(tok.row3Surface, rawEnKo, spec.id, true);
    } else if (pivotGroup === 'KO_SOV') {
      // KO_SOV blocks (B24, B25, KA, N11, N10, B16, B17, N07): Row 2 displays 100% pure Korean (0% English leakage!)
      // while preserving enMeaning silently on the capsule for 3-tier English-hub click highlighting.
      const koCandidate = al.koMeaning || tok.row2Gloss || resolvedEnglishMeaning;
      finalRow2 = ensurePureKoreanGlossForKoSov(
        sanitizeKnownMistranslation(tok.row3Surface, koCandidate, spec.id, true),
        al.pivotWord,
        roleSpec.label,
      );
    } else if (resolvedEnglishMeaning) {
      // EN_SVO non-English blocks: Row 2 displays English meaning for English-hub interlock
      finalRow2 = resolvedEnglishMeaning;
    } else {
      finalRow2 = sanitizeKnownMistranslation(
        tok.row3Surface,
        al.koMeaning || al.pivotWord || tok.row2Gloss,
        spec.id,
        false,
      );
    }

    // MorphSnapCluster for Finnish B01/B02 (Polish & Russian NEVER split!)
    const morphPieces = splitAgglutinativeMorphPieces({
      rawSurface: tok.row3Surface,
      tierId: 'BOT_TARGET',
      blockId: spec.id,
    });

    if (morphPieces && morphPieces.length === 2) {
      const clusterId = `MC_${spec.id}_${i}`;
      const [stemPiece, tailPiece] = morphPieces;
      const tailRole = tailPiece.roleOverride ?? 'PART_LOC';
      const tailRoleSpec = getSemanticRoleSpec(tailRole);

      botTokensExpanded.push({
        ...tok,
        id: `${tok.id}_stem`,
        pos: {
          code: semanticRole,
          labelKo: roleSpec.label,
          pastelHex: roleSpec.baseColor,
        },
        canonicalPos: al.pos,
        semanticRole,
        slotKey,
        row1Label: roleSpec.label,
        row2Gloss: finalRow2,
        row3Surface: stemPiece.surface,
        conceptKey,
        pivotIndex: al.pivotIndex > 0 ? al.pivotIndex : undefined,
        pivotGroup,
        koMeaning: al.koMeaning,
        enMeaning: resolvedEnglishMeaning || al.enMeaning,
        morphClusterId: clusterId,
        isPureAffix: false,
        isMorphTail: false,
      });

      botTokensExpanded.push({
        ...tok,
        id: `${tok.id}_tail`,
        pos: {
          code: tailRole,
          labelKo: tailRoleSpec.label,
          pastelHex: tailRoleSpec.baseColor,
        },
        canonicalPos: 'PREP',
        semanticRole: tailRole,
        slotKey: undefined,
        row1Label: tailRoleSpec.label,
        row2Gloss: tailPiece.row2GlossOverride ?? '(loc)',
        row3Surface: tailPiece.surface,
        conceptKey: '',
        pivotIndex: undefined,
        pivotGroup,
        koMeaning: '격어미',
        enMeaning: '',
        morphClusterId: clusterId,
        isPureAffix: true,
        isMorphTail: true,
      });
    } else {
      botTokensExpanded.push({
        ...tok,
        pos: {
          code: semanticRole,
          labelKo: roleSpec.label,
          pastelHex: roleSpec.baseColor,
        },
        canonicalPos: al.pos,
        semanticRole,
        slotKey,
        row1Label: roleSpec.label,
        row2Gloss: finalRow2,
        conceptKey,
        pivotIndex: al.pivotIndex > 0 ? al.pivotIndex : undefined,
        pivotGroup,
        koMeaning: al.koMeaning,
        enMeaning: resolvedEnglishMeaning || al.enMeaning,
      });
    }
  });

  const botPhraseIds = detectPhraseGroupIds(
    botTokensExpanded.map((t) => ({ row3Raw: t.row3Surface, row2Meaning: t.row2Gloss, tab: 'BLOCK' })),
  );
  const botTokens: GrammarTokenCapsule[] = botTokensExpanded.map((t, i) =>
    botPhraseIds[i] ? { ...t, phraseGroupId: botPhraseIds[i] } : t,
  );

  // Keep formatUnifiedRow2Pair referenced cleanly for backward-compatible exports
  void formatUnifiedRow2Pair;

  const inflectionNote = spec.fullWordInflection
    ? ' · 굴절어 완전 단어(Full Word) 보존'
    : spec.id === 'B01' || spec.id === 'B02'
      ? ' · 어근+격어미 MorphSnapCluster 스냅'
      : '';
  const routingSubtitle = isEnglishTarget
    ? `🇺🇸 영어 대조 · Row 1 15종 품사 · Row 2 한국어 뜻 · Row 3 영어 원문`
    : pivotGroup === 'KO_SOV'
      ? `🇰🇷 KO-SOV 순수 한국어 뜻 · Row 1 15종 품사 · Row 2 순수 한국어 뜻 (영어 혼입 0%) · Row 3 원문${inflectionNote}`
      : `🔗 영어 허브 브릿지 · Row 1 15종 품사 · Row 2 영어 뜻 ◀──▶ 영어 탭 Row 3 · Row 3 원문${inflectionNote}`;

  const koTitle = '🇰🇷 한국어 탭 · MorphSnapCluster(어근+조사/어미) · 간체중국어 매핑';
  const koSubtitle =
    'Row 1 15종 품사 · Row 2 간체중국어 뜻(TTS 유지) · Row 3 한국어 원문 ◀──▶ 영어 탭 Row 2';

  topSubtitle =
    '🌐 중앙 피벗 허브 (CrossTabPivotMatcherV108) · Row 1 15종 품사 · Row 2 한국어 뜻 ◀──▶ 한국어 Row 3 · Row 3 영어 원문 ◀──▶ 블록 Row 2';

  return {
    selectedBlockId: spec.id,
    pivotGroup,
    topEnglishTier: {
      tierId: 'TOP_EN',
      title: topTitle,
      subtitle: topSubtitle,
      cardPastelHex: '#D6ECFF',
      tokens: enTokens,
      isRtl: false,
    },
    middleKoreanTier: {
      tierId: 'MID_KO',
      title: koTitle,
      subtitle: koSubtitle,
      cardPastelHex: '#FFE0EB',
      tokens: koTokens,
      isRtl: false,
    },
    chineseTtsBarText: bundle.chineseSimplifiedText,
    bottomTargetTier: {
      tierId: 'BOT_TARGET',
      title: `${spec.id} ${spec.nameKo} (${spec.nativeSubtitle})`,
      subtitle: routingSubtitle,
      cardPastelHex: spec.pastelHex,
      tokens: botTokens,
      isRtl: spec.isRtl,
    },
  };
}

/**
 * Single Source of Truth (SSOT) 11 Language Family Groups covering ALL 36 blocks (G01..G36).
 * Displayed texts, voices, playback rates, and P2G lines are read dynamically from live packets[blockId].
 */
export const COMPARE_FAMILY_GROUPS: CompareFamilyGroup[] = [
  {
    id: 'cmp_uralic',
    familyTitle: '1. 우랄어군 2종 — 핀란드 표준(B01) · 페래포흐욜라 북부 사투리(B02) ★',
    shortTitle: '우랄어군 (G01~G02)',
    blocksLabel: 'B01 Yleiskieli · B02 Peräpohjola',
    pastelHex: '#A8E6CF',
    blockIds: ['B01', 'B02'],
    structuralHighlights: [
      'B01 표준어: 15종 격 접미사(-ssa/-lla/-sta) + 모음조화 + 자음 계교체(leipomossa, todella)',
      'B02 페래포흐욜라(라플란드): 어중 h 음위전환(saunaan→saunhan) + d 탈락(todella→toella, edessä→eessä)',
      '이중모음 열림(tuoreet→tuareet) + 느긋한 북부 억양(0.92x, HarriNeural / NooraNeural)',
    ],
  },
  {
    id: 'cmp_west_slavic',
    familyTitle: '2. 서슬라브 4블록 — 폴란드 표준(B03) · 비엘코폴스카+🌾쿠야비(B04) · 구랄(B05) · 실레시아(N01) ★',
    shortTitle: '서슬라브 (G03~G06)',
    blocksLabel: 'B03 · B04 비엘코+쿠야비 · B05 구랄 · N01 실레시아',
    pastelHex: '#FFC3A0',
    blockIds: ['B03', 'B04', 'B05', 'N01'],
    structuralHighlights: [
      'B03 폴란드 표준(뒤 2음절 강세, 7격 굴절) ↔ B04 포즈난 비엘코폴스카(Tej/tera/fest 1.05x) + 🌾 쿠야비 ON(Łoj/o→łu Zofia 0.94x)',
      'B05 구랄 사투리: 타트라 첫 음절 강세 + 마주르화 + UI 폴란드 문자 유지 · 음성 sk-SK P2G',
      'N01 실레시아(terozki/fest/chlyb/kreple/bekeraju, UI ō→TTS o, 0.88x 중후 저속)',
    ],
  },
  {
    id: 'cmp_east_slavic',
    familyTitle: '3. 동슬라브 2종 — 모스크바 표준(B06) [ʂn/ɕː] · SPb(G09/B07 🔒 6중 불가침) ★',
    shortTitle: '동슬라브 2종 (G08~G09)',
    blocksLabel: 'B06 Московская · G09(B07) SPb 🔒',
    pastelHex: '#A2D2FF',
    blockIds: ['B06', 'B07'],
    structuralHighlights: [
      'B06 모스크바 표준: 이까니예 + [ʂn](булошной) + 연음 дождь→дощь ("도쉬")',
      'G09(B07) 상트페테르부르크: 3대 시대(1841/1920/2026) · 5단계 에까니예/초극강모드 · 3500사전 · 6중 불가침 방화벽 유지',
      'ru-RU-SvetlanaNeural 원음 고정 · ч-н/щ→шч 및 초극강 0.96x 무손실 보존',
    ],
  },
  {
    id: 'cmp_germanic_de',
    familyTitle: '4. 독일어 4종 — 표준(B08) · 북독일 저지(B09) · 바이에른(N03) · 슈바벤(N04) ★',
    shortTitle: '독일어 4종 (G10~G13)',
    blocksLabel: 'B08 · B09 Platt · N03 Bairisch · N04 Schwäbisch',
    pastelHex: '#D4F0C7',
    blockIds: ['B08', 'B09', 'N03', 'N04'],
    structuralHighlights: [
      'B08 표준 독일어(ConradNeural 1.00x) ↔ B09 북독일 저지 Plattdeutsch(Moin/jüst nu/bannig good)',
      'N03 바이에른(de-AT-JonasNeural 0.95x): Servus/iatz/sakrisch/guad/Broud/Krapfen',
      'N04 슈바벤(de-DE-KillianNeural 0.96x): jetzetle/guat/Brötle/isch/net + 어중·어말 st→scht 구개음화',
    ],
  },
  {
    id: 'cmp_semitic',
    familyTitle: '5. 셈어군 5종 — 아랍 MSA(B10) · 모로코(B11) · 알제리(B12) · 이집트(N05) · 카타르(N06) ★',
    shortTitle: '셈어군 5종 (G14~G18)',
    blocksLabel: 'B10 MSA · B11 MA · B12 DZ · N05 EG · N06 QA',
    pastelHex: '#FFE5B4',
    blockIds: ['B10', 'B11', 'B12', 'N05', 'N06'],
    structuralHighlights: [
      'B10 표준 MSA(ar-SA) ↔ B11 모로코 다리자(ar-MA) ↔ B12 알제리 다르자(ar-DZ + 2.8kHz 고역 EQ)',
      'N05 이집트 방언(ar-EG-ShakirNeural 0.98x): دلوقتي(지금)/قوي(매우)/العيش(빵)/ده·دي',
      'N06 카타르 걸프 방언(ar-QA-MoazNeural 0.97x): الحين(지금)/وايد(매우)/زين(좋은)/شلونك',
    ],
  },
  {
    id: 'cmp_english_3',
    familyTitle: '6. 영미권 3종 — 미국 뉴욕(B13) ★ · 캐나다(B14) · 영국 시민(B15)',
    shortTitle: '영미권 3종 (G19~G21)',
    blocksLabel: 'B13 NYC · B14 EN-CA · B15 Everyday UK',
    pastelHex: '#B8E0F6',
    blockIds: ['B13', 'B14', 'B15'],
    structuralHighlights: [
      'B13 뉴욕 사투리: UI 표준 영어 유지 + P2G Non-rhotic & aw-raising(wawm/cawfee/baykuhree, GuyNeural)',
      'B14 캐나다 영어(LiamNeural 0.99x): Canadian Raising(/ʌɪ/, /ʌʊ/) + doughnuts · super good, eh',
      'B15 영국식 영어 (영국 시민 · Everyday UK, en-GB-RyanNeural 0.98x / SoniaNeural 0.98x)',
    ],
  },
  {
    id: 'cmp_indic_sea',
    familyTitle: '7. 남아시아·히말라야·동남아 5종 — 산스크리트(B16)★ · 벵골(B17) · 티베트(N07)★ · 태국(N08) · 크메르(N09)',
    shortTitle: '남·동남아 5종 (G22~G26)',
    blocksLabel: 'B16 SA · B17 BN · N07 BO · N08 TH · N09 KM',
    pastelHex: '#FFDCA8',
    blockIds: ['B16', 'B17', 'N07', 'N08', 'N09'],
    structuralHighlights: [
      'B16 산스크리트(kn-IN +0x0380 P2G 슈와 0%) · B17 벵골어(bn-IN-BashkarNeural)',
      'N07 티베트어(བོད་སྐད་): UI 순수 티베트 문자 100% 유지 · 음성 ne-NP-SagarNeural 데바나가리 P2G 자동 전송',
      'N08 태국어(th-TH-NiwatNeural 5성조·SVO) · N09 크메르어(km-KH-PisethNeural 비성조·2레지스터)',
    ],
  },
  {
    id: 'cmp_romance_6',
    familyTitle: '8. 로망스어군 6종 — 라틴(B18)★ · 불(B19) · 카스티야(B20) · 콜롬비아(B21)★ · 아르헨(B22)★ · 브라질(B23)',
    shortTitle: '로망스어군 6종 (G27~G32)',
    blocksLabel: 'B18 LA · B19 FR · B20 ES · B21 CO · B22 AR · B23 PT',
    pastelHex: '#F4C2C2',
    blockIds: ['B18', 'B19', 'B20', 'B21', 'B22', 'B23'],
    structuralHighlights: [
      'B18 라틴어: 6격·SOV + 고전/교회 이중 it-IT P2G 토글(sùnt 보호) · B19 프랑스어 · B20 카스티야 [θ]',
      'B21 콜롬비아 강화(GonzaloNeural 0.97x): Ahorita mismo, vea / pan calentico / buñuelos',
      'B22 아르헨티나 강화(TomasNeural 1.00x): Che / Voseo / facturas / re ricas · B23 브라질 포르투갈어',
    ],
  },
  {
    id: 'cmp_turkic_iranic',
    familyTitle: '9. 튀르크·이란어군 4종 — 터키어(N10) · 타지키스탄어(N11)★ · 우즈벡어(B24)★ · 카자흐어(B25)',
    shortTitle: '튀르크·이란 4종 (G33~G36)',
    blocksLabel: 'N10 TR · N11 TG(fa-IR) · B24 UZ · B25 KK',
    pastelHex: '#B5E2FA',
    blockIds: ['N10', 'N11', 'B24', 'B25'],
    structuralHighlights: [
      'N10 터키어(tr-TR-AhmetNeural 0.99x): 오구즈 튀르크어 교착·모음조화·SOV 어순',
      'N11 타지키스탄어(Тоҷикӣ): UI 타지크 키릴 100% 유지 · 음성 fa-IR-FaridNeural 페르시아어 P2G 1:1 음역',
      'B24 우즈벡어(키릴 UI→라틴 P2G) · B25 카자흐어(kk-KZ-DauletNeural 구개수음 қ/ғ·모음조화)',
    ],
  },
];
