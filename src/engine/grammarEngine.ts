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
import { lookupInstantWordGloss } from '../engines/batchTokenGlossEngine';
import {
  applyDualLayerCapsuleGuard,
  type GuardPosRoleId,
} from '../engines/dualLayerProtectionGuard';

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
  frightfully: { pos: POS_CATEGORIES.ADV, roleLabel: '부사',  gloss: '대단히',      conceptKey: 'CONCEPT_VERY' },
  rather:    { pos: POS_CATEGORIES.ADV,  roleLabel: '부사',   gloss: '꽤/참으로',   conceptKey: 'CONCEPT_VERY' },
  good:      { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '맛있는',      conceptKey: 'CONCEPT_GOOD' },
  lovely:    { pos: POS_CATEGORIES.ADJ,  roleLabel: '형용사', gloss: '훌륭한',      conceptKey: 'CONCEPT_GOOD' },
  marvellous: { pos: POS_CATEGORIES.ADJ, roleLabel: '형용사', gloss: '경이로운',    conceptKey: 'CONCEPT_GOOD' },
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

  // B15 Royal Posh (Upper RP) vocabulary — ensures 0% Row 2 leaks in '단어 분해' mode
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

function tokenizeTier(
  text: string,
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET',
  blockId: string,
  isRtl: boolean,
): GrammarTokenCapsule[] {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && normalizeToken(w).length > 0);

  const isEnglishTargetBlock =
    blockId === 'B13' || blockId === 'B14' || blockId === 'B15';

  const rawCapsules: GrammarTokenCapsule[] = words.map((rawWord, idx) => {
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
      rawRow2 = tierHit?.gloss ?? instantGlossForTier ?? crossLex?.koGloss ?? dynamicAnalyzed.row2Gloss;
    } else if (tierId === 'MID_KO') {
      rawRow2 = tierHit?.gloss ?? instantGlossForTier ?? crossLex?.zhGloss ?? dynamicAnalyzed.row2Gloss;
    } else if (blockId === 'B25') {
      rawRow2 = tierHit?.gloss ?? instantGlossForTier ?? crossLex?.enPivot ?? dynamicAnalyzed.row2Gloss;
    } else if (isEnglishTargetBlock) {
      rawRow2 = tierHit?.gloss ?? instantGlossForTier ?? crossLex?.koGloss ?? dynamicAnalyzed.row2Gloss;
    } else {
      rawRow2 = inflected
        ? inflected[1]
        : (instantGlossForTier ?? crossLex?.enPivot ?? dynamicAnalyzed.row2Gloss);
    }

    let safeRow3 = rawWord;
    if (tierId === 'BOT_TARGET' && blockId === 'B05') {
      safeRow3 = sanitizeSlovakFromDisplay(safeRow3);
    } else if (tierId === 'BOT_TARGET' && blockId === 'B16') {
      safeRow3 = sanitizeKannadaFromSanskritDisplay(safeRow3);
    }
    if (isRtl) safeRow3 = isolateRtlCapsule(safeRow3);

    // Zero-Leak Guard: if rawRow2 is empty or matches any forbidden placeholder literal, fall back to dynamicAnalyzed.row2Gloss
    const trimmedRow2 = (rawRow2 || '').trim();
    const isForbidden = !trimmedRow2 || FORBIDDEN_ROW2_PLACEHOLDERS.test(trimmedRow2);
    const finalRow2 = isForbidden ? dynamicAnalyzed.row2Gloss : trimmedRow2;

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

  return rawCapsules.map((c, idx) => {
    const g = guardedList[idx];
    if (!g) return c;
    return {
      ...c,
      pos: POS_CATEGORIES[g.row1RoleId] ?? c.pos,
      row1Label: g.row1Label,
      row2Gloss: g.row2Gloss,
    };
  });
}

/**
 * 10x Cross-Tab Highlight Matcher:
 * Strictly forbids arbitrary positional index matching (CONCEPT_IDX_*).
 * Matches ONLY via explicit semantic conceptKey, or (for unknown free-input words)
 * via normalized non-stopword content word intersection.
 */
function collectExplicitConceptKeys(token: GrammarTokenCapsule): string[] {
  const keys: string[] = [];
  if (token.conceptKey && !token.conceptKey.startsWith('CONCEPT_IDX_')) {
    keys.push(token.conceptKey);
  }
  if (token.extraConceptKeys && token.extraConceptKeys.length > 0) {
    for (const k of token.extraConceptKeys) {
      if (k && !k.startsWith('CONCEPT_IDX_') && !keys.includes(k)) {
        keys.push(k);
      }
    }
  }
  return keys;
}

export function findCrossTabMatches(
  selected: GrammarTokenCapsule | null,
  allTabTokens: GrammarTokenCapsule[],
): Set<string> {
  if (!selected) return new Set<string>();
  const matchedIds = new Set<string>([selected.id]);

  // Stage 1: Explicit semantic concept key match (supports multi-concept Posh chunks in both directions)
  const selectedKeys = collectExplicitConceptKeys(selected);
  if (selectedKeys.length > 0) {
    const selectedKeySet = new Set(selectedKeys);
    for (const t of allTabTokens) {
      const targetKeys = collectExplicitConceptKeys(t);
      if (targetKeys.some((k) => selectedKeySet.has(k))) {
        matchedIds.add(t.id);
      }
    }
    return matchedIds;
  }

  // Stage 2: Free-input fallback — content word overlap excluding stopwords
  const STOPWORDS = new Set([
    'the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'is', 'are', 'be',
    'noun', 'verb', 'adjective', 'adverb', 'preposition', 'article', 'conjunction',
  ]);
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\u2066-\u2069]/g, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .trim();

  const srcWords = normalize(selected.row2Gloss)
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

  if (srcWords.length === 0) return matchedIds;

  for (const t of allTabTokens) {
    const targetWords = new Set(
      `${normalize(t.row2Gloss)} ${normalize(t.row3Surface)}`.split(/\s+/),
    );
    if (srcWords.some((w) => targetWords.has(w))) {
      matchedIds.add(t.id);
    }
  }
  return matchedIds;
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
  let topBlockId = 'B13';

  if (selectedBlockId === 'B13' || selectedBlockId === 'B14') {
    topTitle = '영국식 대조 피벗 (UK RP Contrast Pivot)';
    topSubtitle = `${selectedBlockId} 북미 영어와 철자·어휘·발음(RP) 자동 대조`;
    topText = bundle.englishUkText;
    topBlockId = 'B15';
  } else if (selectedBlockId === 'B15') {
    topTitle = '미국식 대조 피벗 (US NYC Contrast Pivot)';
    topSubtitle = 'B15 영국 영어와 철자·어휘·발음(NYC) 자동 대조';
    topText = bundle.englishUsText;
    topBlockId = 'B13';
  }

  const inflectionNote = spec.fullWordInflection
    ? ' · 굴절어 완전 단어(Full Word) 보존'
    : '';

  return {
    selectedBlockId: spec.id,
    topEnglishTier: {
      tierId: 'TOP_EN',
      title: topTitle,
      subtitle: topSubtitle,
      cardPastelHex: '#D6ECFF',
      tokens: tokenizeTier(topText, 'TOP_EN', topBlockId, false),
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

/**
 * Single Source of Truth (SSOT) 9 Language Family Groups covering ALL 25 blocks (B01..B25).
 * Displayed texts, voices, playback rates, and P2G lines are read dynamically from live packets[blockId].
 */
export const COMPARE_FAMILY_GROUPS: CompareFamilyGroup[] = [
  {
    id: 'cmp_uralic',
    familyTitle: '1. 우랄어군 2종 — 핀란드 표준(B01) · 페래포흐욜라 북부 사투리(B02) ★',
    shortTitle: '우랄어군 (B01·B02)',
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
    familyTitle: '2. 서슬라브 3종 — 폴란드 표준(B03) · 비엘코폴스카(B04) · 구랄(B05) ★',
    shortTitle: '서슬라브 3종 (B03·B04·B05)',
    blocksLabel: 'B03 STD · B04 Poznań · B05 Góralska',
    pastelHex: '#FFC3A0',
    blockIds: ['B03', 'B04', 'B05'],
    structuralHighlights: [
      'B03 폴란드 표준(뒤에서 2음절 강세, 7격 굴절) ↔ B04 포즈난 비엘코폴스카(Tej/tera/wszytko/fest/chlyb, 0.97x)',
      'B05 구랄 사투리: 타트라 산악 첫 음절 강세 + 마주르화(sz→s, cz→c) + 비모음 분해(pączki→poncki)',
      'B05 UI는 폴란드 문자 100% 유지, 음성 합성만 sk-SK P2G(świeze→svjeze, pie→pje, w→v)',
    ],
  },
  {
    id: 'cmp_east_slavic',
    familyTitle: '3. 동슬라브 2종 — 모스크바 표준(B06) [ʂn/ɕː] · SPb 정통 에까니예(B07) ★',
    shortTitle: '동슬라브 2종 (B06·B07)',
    blocksLabel: 'B06 Московская · B07 SPb 에까니예',
    pastelHex: '#A2D2FF',
    blockIds: ['B06', 'B07'],
    structuralHighlights: [
      'B06 모스크바 표준: 이까니예 + [ʂn](булошной) + 연음 дождь→дощь ("도쉬")',
      'B07 SPb 정통 에까니예: ьэ/йэ/э + 안전 하이픈 ч-н(булоч-ной) + 2단계 щ→шч + 경음 дождь→дошть ("도쉬트")',
      'ru-RU-SvetlanaNeural 0.98x 순수 23세 ♀ 원음(preservesPitch=true) 고정 · 오카니예 절대 금지',
    ],
  },
  {
    id: 'cmp_germanic_de',
    familyTitle: '4. 독일어 2종 — 표준 Hochdeutsch(B08) · 북독일 저지 Plattdeutsch(B09) ★',
    shortTitle: '독일어 2종 (B08·B09)',
    blocksLabel: 'B08 Hochdeutsch · B09 Plattdeutsch',
    pastelHex: '#D4F0C7',
    blockIds: ['B08', 'B09'],
    structuralHighlights: [
      'B08 표준 독일어: V2 정동사 어순 + 4격 관사(in dieser Bäckerei) + ConradNeural 1.00x',
      'B09 북독일 저지 방언(Plattdeutsch): Moin / jüst nu / dat warme Broot / un / bannig good',
      'B09 P2G 엔진: 비구개음화 St/Sp([st/sp]) 근사 + un→unn 장모음 오독 방지(KillianNeural 0.96x)',
    ],
  },
  {
    id: 'cmp_semitic',
    familyTitle: '5. 셈어군 3종 — 아랍 표준 MSA(B10) · 모로코(B11) · 날카로운 알제리(B12) ★',
    shortTitle: '셈어군 3종 (B10·B11·B12)',
    blocksLabel: 'B10 MSA · B11 Darija · B12 Sharp DZ',
    pastelHex: '#FFE5B4',
    blockIds: ['B10', 'B11', 'B12'],
    structuralHighlights: [
      'B10 아랍 표준(MSA): Tashkeel 보강 + 문말 탄윈 جِدَّنْ 정규화 (ar-SA-HamedNeural 0.96x)',
      'B11 모로코 다리자(ar-MA): 타쉬킬 병기 + دابا / ف هاد / بزاف 단모음 축약 리듬',
      'B12 알제리 다르자(ar-DZ): دوك / هاذ الكوشة + 경량 Web Audio 고역 EQ(140Hz HP · 2.8kHz +2.5dB) 스타카토',
    ],
  },
  {
    id: 'cmp_english_3',
    familyTitle: '6. 영미권 3종 — 미국 뉴욕(B13) ★ · 캐나다(B14) · 영국 포쉬 RP(B15) ★',
    shortTitle: '영미권 3종 (B13·B14·B15)',
    blocksLabel: 'B13 NYC · B14 EN-CA · B15 UK Posh',
    pastelHex: '#B8E0F6',
    blockIds: ['B13', 'B14', 'B15'],
    structuralHighlights: [
      'B13 뉴욕 사투리: UI 표준 영어 유지 + P2G Non-rhotic & aw-raising(wawm/cawfee/baykuhree, GuyNeural)',
      'B14 캐나다 영어(LiamNeural 0.99x): Canadian Raising(/ʌɪ/, /ʌʊ/) + doughnuts · super good, eh — real beauty',
      'B15 영국 왕실 포쉬(Royal Upper RP, en-GB-ThomasNeural 0.94x / SoniaNeural 0.95x): 모든 프리셋과 자유 입력 문장을 왕실 어휘·품격 구문으로 자동 격상',
    ],
  },
  {
    id: 'cmp_indic',
    familyTitle: '7. 인도아리아 2종 — 산스크리트 8격(B16) ★ · 현대 벵골어(B17)',
    shortTitle: '인도아리아 2종 (B16·B17)',
    blocksLabel: 'B16 संस्कृतम् (kn-IN) · B17 বাংলা',
    pastelHex: '#FFDCA8',
    blockIds: ['B16', 'B17'],
    structuralHighlights: [
      'B16 산스크리트어: 8격 굴절 완전 단어 + 데바나가리→칸나다(+0x0380) 1:1 P2G로 슈와 탈락 0% 달성',
      'B17 벵골어(bn-IN-BashkarNeural 0.98x): 동부 인도아리아 원순 내재 모음 [ɔ]·[o] 조화 및 SOV 어순',
      '고전 산스크리트 어근(रोटिका / स्वादु)이 현대 벵골어(রুটি / সুস্বাদু)로 이어지는 음운 변천 직관 대조',
    ],
  },
  {
    id: 'cmp_romance_6',
    familyTitle: '8. 로망스어군 6종 — 라틴(B18)★ · 불(B19) · 카스티야(B20) · 콜롬비아(B21)★ · 아르헨(B22)★ · 브라질(B23)',
    shortTitle: '로망스어군 6종 (B18~B23)',
    blocksLabel: 'B18 LA · B19 FR · B20 ES · B21 CO · B22 AR · B23 PT',
    pastelHex: '#F4C2C2',
    blockIds: ['B18', 'B19', 'B20', 'B21', 'B22', 'B23'],
    structuralHighlights: [
      'B18 라틴어: 6격·SOV + 고전/교회 이중 it-IT P2G 토글(sùnt 보호) · B19 프랑스어 · B20 카스티야 [θ]',
      'B21 콜롬비아 강화(GonzaloNeural 0.97x): Ahorita mismo, vea / pan calentico / buñuelos / deliciosísimos',
      'B22 아르헨티나 강화(TomasNeural 1.00x): Che / Voseo / facturas / re ricas · B23 브라질 포르투갈어(AntonioNeural)',
    ],
  },
  {
    id: 'cmp_turkic',
    familyTitle: '9. 중앙아시아 튀르크어군 2종 — 우즈벡어 키릴(B24) · 카자흐어(B25)',
    shortTitle: '튀르크어군 2종 (B24·B25)',
    blocksLabel: 'B24 Ўзбек (키릴) · B25 Қазақ',
    pastelHex: '#B5E2FA',
    blockIds: ['B24', 'B25'],
    structuralHighlights: [
      '한국어와 동일한 교착어·SOV 어순 + 처격/소유/복수 접사 순차 결합(новвойхонадаги ↔ наубайханадағы)',
      'B24 우즈벡어(uz-UZ-SardorNeural): 100% 정통 우즈벡 키릴 UI(Ҳозир... Ў/Қ/Ғ/Ҳ) + 발화 시 1:1 무손실 라틴 P2G 자동 전송',
      'B25 카자흐어(kk-KZ-DauletNeural): 엄격한 전설/후설 모음조화 + 구개수음 қ/ғ·비음 ң 변별',
    ],
  },
];
