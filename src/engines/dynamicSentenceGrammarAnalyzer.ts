// 자유입력 문장 문법 시각화 Zero-Leak & 동적 다국어 형태소·품사·뜻풀이 분석기
// 한국어 / 영어 피벗 / 대상 25블록 모두에서 "명사 / 명사 표현 / 名/词成分 / expression" 도배를 100% 제거합니다.

import { STRICT_FORBIDDEN_ROW2_REGEX } from './v102GrammarLexiconPatch';
import {
  getCachedSingleWordGloss,
  getSourceLangCodeForBlock,
  lookupInstantWordGloss,
} from './batchTokenGlossEngine';
import { inferDetailedRoleLabel } from './dualLayerProtectionGuard';

export type DynamicPosCode =
  | 'SUBJ'
  | 'VERB'
  | 'OBJ'
  | 'ADJ'
  | 'ADV'
  | 'PREP'
  | 'CONJ'
  | 'PRON'
  | 'NUM'
  | 'DET'
  | 'NEG'
  | 'AUX'
  | 'JOSA'
  | 'EOMI'
  | 'FILLER';

export interface AnalyzedCapsuleToken {
  id: string;
  row1RoleId: DynamicPosCode;
  row1Label: string;   // 정확한 한국어 품사/문법 성분명 (전부 명사 도배 금지!)
  row2Gloss: string;   // 실제 뜻풀이 (명사 표현 / 名/词成分 / expression 절대 금지!)
  row3Surface: string; // 원문 단어 (굴절어 완전 단어 보존)
  conceptKey: string;  // 3탭 교차 하이라이트용 개념 키
}

export const ALL_FORBIDDEN_GLOSS_LITERALS = STRICT_FORBIDDEN_ROW2_REGEX;

function stripArabicDiacriticsLocal(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670]/g, '');
}

function cleanSurfaceToken(raw: string): string {
  return raw
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/^[¿¡"'«»(\[]+|[.?!,;:"'»)\],،؟।॥—–-]+$/g, '')
    .trim();
}

// ── 1) 한국어 문장 동적 형태소·품사·간체중국어 뜻 분석기 ─────────────────────────
const KO_FUNCTION_WORD_DICT: Record<
  string,
  { role: DynamicPosCode; label: string; zh: string; concept: string }
> = {
  // 의문사
  '어떻게':     { role: 'ADV',    label: '의문부사',       zh: '怎么',       concept: 'CONCEPT_HOW' },
  '어떡해':     { role: 'ADV',    label: '의문부사',       zh: '怎么办',     concept: 'CONCEPT_HOW' },
  '무엇을':     { role: 'OBJ',    label: '의문목적어',     zh: '什么',       concept: 'CONCEPT_WHAT' },
  '무엇이':     { role: 'SUBJ',   label: '의문주어',       zh: '什么',       concept: 'CONCEPT_WHAT' },
  '무엇':       { role: 'PRON',   label: '의문대명사',     zh: '什么',       concept: 'CONCEPT_WHAT' },
  '뭘':         { role: 'OBJ',    label: '의문목적어',     zh: '什么',       concept: 'CONCEPT_WHAT' },
  '뭐':         { role: 'PRON',   label: '의문대명사',     zh: '什么',       concept: 'CONCEPT_WHAT' },
  '왜':         { role: 'ADV',    label: '의문부사',       zh: '为什么',     concept: 'CONCEPT_WHY' },
  '언제':       { role: 'ADV',    label: '의문부사',       zh: '什么时候',   concept: 'CONCEPT_WHEN' },
  '어디서':     { role: 'ADV',    label: '의문부사',       zh: '在哪里',     concept: 'CONCEPT_WHERE' },
  '어디에':     { role: 'ADV',    label: '의문부사',       zh: '在哪里',     concept: 'CONCEPT_WHERE' },
  '어디':       { role: 'PRON',   label: '의문대명사',     zh: '哪里',       concept: 'CONCEPT_WHERE' },
  '누가':       { role: 'SUBJ',   label: '의문주어',       zh: '谁',         concept: 'CONCEPT_WHO' },
  '누구를':     { role: 'OBJ',    label: '의문목적어',     zh: '谁',         concept: 'CONCEPT_WHO' },
  '누구':       { role: 'PRON',   label: '의문대명사',     zh: '谁',         concept: 'CONCEPT_WHO' },
  '어떠신가요': { role: 'EOMI',   label: '의문종결',       zh: '怎么样？',   concept: 'CONCEPT_HOW' },
  '어때요':     { role: 'EOMI',   label: '의문종결',       zh: '怎么样？',   concept: 'CONCEPT_HOW' },

  // 보조동사 · 의존명사 · 종결어
  '해야':       { role: 'AUX',    label: '보조동사',       zh: '才能',       concept: 'CONCEPT_CAN_DO' },
  '할':         { role: 'VERB',   label: '관형동사',       zh: '能/做',      concept: 'CONCEPT_CAN_DO' },
  '하는':       { role: 'ADJ',    label: '관형형(형용사/동사)', zh: '做', concept: 'CONCEPT_CAN_DO' },
  '수':         { role: 'OBJ',    label: '의존명사',       zh: '办法/能力',  concept: 'CONCEPT_CAN_DO' },
  '수가':       { role: 'OBJ',    label: '의존명사+조사',  zh: '办法/能力',  concept: 'CONCEPT_CAN_DO' },
  '있을까요':   { role: 'EOMI',   label: '의문종결',       zh: '吗？',       concept: 'CONCEPT_CAN_DO' },
  '있나요':     { role: 'EOMI',   label: '의문종결',       zh: '有吗？',     concept: 'CONCEPT_EXIST' },
  '있습니다':   { role: 'EOMI',   label: '서술종결',       zh: '有/在',      concept: 'CONCEPT_EXIST' },
  '있어요':     { role: 'EOMI',   label: '서술종결',       zh: '有/在',      concept: 'CONCEPT_EXIST' },
  '없습니다':   { role: 'NEG',    label: '부정서술어',     zh: '没有',       concept: 'CONCEPT_NEG' },
  '없어요':     { role: 'NEG',    label: '부정서술어',     zh: '没有',       concept: 'CONCEPT_NEG' },
  '않습니다':   { role: 'NEG',    label: '부정보조어',     zh: '不',         concept: 'CONCEPT_NEG' },
  '안':         { role: 'NEG',    label: '부정부사',       zh: '不',         concept: 'CONCEPT_NEG' },
  '못':         { role: 'NEG',    label: '부정부사',       zh: '不能',       concept: 'CONCEPT_NEG' },

  // 인사 · 감탄 · 상용 표현
  '안녕하십니까': { role: 'FILLER', label: '인사말',       zh: '您好',       concept: 'CONCEPT_HELLO' },
  '안녕하세요': { role: 'FILLER', label: '인사말',         zh: '你好',       concept: 'CONCEPT_HELLO' },
  '안녕':       { role: 'FILLER', label: '인사말',         zh: '你好',       concept: 'CONCEPT_HELLO' },
  '감사합니다': { role: 'FILLER', label: '감사표현',       zh: '谢谢',       concept: 'CONCEPT_THANKS' },
  '고맙습니다': { role: 'FILLER', label: '감사표현',       zh: '谢谢',       concept: 'CONCEPT_THANKS' },
  '반갑습니다': { role: 'FILLER', label: '인사말',         zh: '很高兴见到你', concept: 'CONCEPT_HELLO' },
  '죄송합니다': { role: 'FILLER', label: '사과표현',       zh: '对不起',     concept: 'CONCEPT_SORRY' },
  '네':         { role: 'FILLER', label: '응답사',         zh: '是的',       concept: 'CONCEPT_YES' },
  '아니요':     { role: 'NEG',    label: '부정응답',       zh: '不是',       concept: 'CONCEPT_NEG' },

  // 시간 · 빈도 · 정도 부사
  '지금':       { role: 'ADV',    label: '시간부사',       zh: '现在',       concept: 'CONCEPT_NOW' },
  '오늘':       { role: 'ADV',    label: '시간부사',       zh: '今天',       concept: 'CONCEPT_TODAY' },
  '내일':       { role: 'ADV',    label: '시간부사',       zh: '明天',       concept: 'CONCEPT_TOMORROW' },
  '어제':       { role: 'ADV',    label: '시간부사',       zh: '昨天',       concept: 'CONCEPT_YESTERDAY' },
  '항상':       { role: 'ADV',    label: '부사',           zh: '总是',       concept: 'CONCEPT_ALWAYS' },
  '언제나':     { role: 'ADV',    label: '부사',           zh: '总是',       concept: 'CONCEPT_ALWAYS' },
  '자주':       { role: 'ADV',    label: '부사',           zh: '经常',       concept: 'CONCEPT_ALWAYS' },
  '가장':       { role: 'ADV',    label: '부사',           zh: '最',         concept: 'CONCEPT_MOST' },
  '제일':       { role: 'ADV',    label: '부사',           zh: '最',         concept: 'CONCEPT_MOST' },
  '정말':       { role: 'ADV',    label: '부사',           zh: '真的',       concept: 'CONCEPT_VERY' },
  '진짜':       { role: 'ADV',    label: '부사',           zh: '真的',       concept: 'CONCEPT_VERY' },
  '매우':       { role: 'ADV',    label: '부사',           zh: '非常',       concept: 'CONCEPT_VERY' },
  '아주':       { role: 'ADV',    label: '부사',           zh: '很',         concept: 'CONCEPT_VERY' },
  '너무':       { role: 'ADV',    label: '부사',           zh: '太',         concept: 'CONCEPT_VERY' },
  '훨씬':       { role: 'ADV',    label: '부사',           zh: '更加',       concept: 'CONCEPT_VERY' },
  '무척':       { role: 'ADV',    label: '부사',           zh: '非常',       concept: 'CONCEPT_VERY' },
  '잘':         { role: 'ADV',    label: '양태부사',       zh: '好',         concept: 'CONCEPT_GOOD' },
  '빨리':       { role: 'ADV',    label: '양태부사',       zh: '快',         concept: 'CONCEPT_FAST' },
  '같이':       { role: 'ADV',    label: '부사',           zh: '一起',       concept: 'CONCEPT_WITH' },
  '함께':       { role: 'ADV',    label: '부사',           zh: '一起',       concept: 'CONCEPT_WITH' },

  // 대명사 · 지시사 · 접속사
  '나는':       { role: 'SUBJ',   label: '주어대명사',     zh: '我',         concept: 'CONCEPT_SELF' },
  '내가':       { role: 'SUBJ',   label: '주어대명사',     zh: '我',         concept: 'CONCEPT_SELF' },
  '저는':       { role: 'SUBJ',   label: '주어대명사',     zh: '我',         concept: 'CONCEPT_SELF' },
  '제가':       { role: 'SUBJ',   label: '주어대명사',     zh: '我',         concept: 'CONCEPT_SELF' },
  '우리는':     { role: 'SUBJ',   label: '주어대명사',     zh: '我们',       concept: 'CONCEPT_WE' },
  '당신은':     { role: 'SUBJ',   label: '주어대명사',     zh: '您',         concept: 'CONCEPT_YOU' },
  '이':         { role: 'DET',    label: '지시관형사',     zh: '这',         concept: 'CONCEPT_THIS' },
  '그':         { role: 'DET',    label: '지시관형사',     zh: '那',         concept: 'CONCEPT_THAT' },
  '저':         { role: 'DET',    label: '지시관형사',     zh: '那',         concept: 'CONCEPT_THAT' },
  '그리고':     { role: 'CONJ',   label: '접속부사',       zh: '而且',       concept: 'CONCEPT_AND' },
  '하지만':     { role: 'CONJ',   label: '역접접속사',     zh: '但是',       concept: 'CONCEPT_YET' },
  '그러나':     { role: 'CONJ',   label: '역접접속사',     zh: '但是',       concept: 'CONCEPT_YET' },
  '그래서':     { role: 'CONJ',   label: '인과접속사',     zh: '所以',       concept: 'CONCEPT_SO' },

  // 핵심 일반 동사 · 목적어 (영상 검증 예문 포함)
  '가짜를':     { role: 'OBJ',    label: '목적어(명사+조사)', zh: '假货/骗子', concept: 'CONCEPT_FAKE' },
  '가짜':       { role: 'OBJ',    label: '명사',           zh: '假货',       concept: 'CONCEPT_FAKE' },
  '사기꾼을':   { role: 'OBJ',    label: '목적어(명사+조사)', zh: '骗子',     concept: 'CONCEPT_FAKE' },
  '잡을':       { role: 'VERB',   label: '관형동사',       zh: '抓住',       concept: 'CONCEPT_CATCH' },
  '잡다':       { role: 'VERB',   label: '동사',           zh: '抓住',       concept: 'CONCEPT_CATCH' },
  '잡아야':     { role: 'VERB',   label: '연결동사',       zh: '抓住',       concept: 'CONCEPT_CATCH' },
  '찾을':       { role: 'VERB',   label: '관형동사',       zh: '找到',       concept: 'CONCEPT_FIND' },
  '구별할':     { role: 'VERB',   label: '관형동사',       zh: '辨别',       concept: 'CONCEPT_FIND' },
  '날씨가':     { role: 'SUBJ',   label: '주어(명사+조사)', zh: '天气',      concept: 'CONCEPT_WEATHER' },
  '기분이':     { role: 'SUBJ',   label: '주어(명사+조사)', zh: '心情',      concept: 'CONCEPT_MOOD' },
  '좋습니다':   { role: 'ADJ',    label: '서술형용사',     zh: '很好',       concept: 'CONCEPT_GOOD' },
  '좋아요':     { role: 'ADJ',    label: '서술형용사',     zh: '很好',       concept: 'CONCEPT_GOOD' },
  '맛있어요':   { role: 'ADJ',    label: '서술형용사',     zh: '好吃',       concept: 'CONCEPT_GOOD' },
  '가고':       { role: 'VERB',   label: '연결동사',       zh: '去',         concept: 'CONCEPT_GO' },
  '먹고':       { role: 'VERB',   label: '연결동사',       zh: '吃',         concept: 'CONCEPT_EAT' },
  '마시고':     { role: 'VERB',   label: '연결동사',       zh: '喝',         concept: 'CONCEPT_DRINK' },
  '싶어요':     { role: 'AUX',    label: '보조형용사',     zh: '想要',       concept: 'CONCEPT_WANT' },
  '싶습니다':   { role: 'AUX',    label: '보조형용사',     zh: '想要',       concept: 'CONCEPT_WANT' },
};

export function classifyKoreanTokenHeuristic(
  rawToken: string,
  index: number,
  totalTokens = 1,
): AnalyzedCapsuleToken {
  const clean = cleanSurfaceToken(rawToken);
  const dictHit = KO_FUNCTION_WORD_DICT[clean];
  const instantHit = dictHit ? null : lookupInstantWordGloss(rawToken, 'ko');
  const cachedZh = dictHit || instantHit?.zh ? null : getCachedSingleWordGloss(rawToken, 'ko', 'zh-CN');

  let role: DynamicPosCode = 'OBJ';
  let label = '';
  let concept = '';

  if (dictHit) {
    role = dictHit.role;
    label = dictHit.label;
    concept = dictHit.concept;
  } else if (instantHit) {
    role = instantHit.roleId as DynamicPosCode;
    label = instantHit.roleLabel;
    concept = instantHit.conceptKey ?? '';
  } else if (
    /^(맛있는|맛없는|좋은|나쁜|큰|작은|따뜻한|차가운|뜨거운|신선한|즐거운|아름다운|새로운|오래된|유명한|특별한|소중한|행복한|건강한|멋진|예쁜|귀여운|빠른|느린|높은|낮은|많은|적은|깊은|넓은|맑은|어두운|밝은|먹는|마시는|가는|오는|하는|보는|듣는|읽는|쓰는|사는|있는|없는|되는|주는|받는|만드는|찾는|잡는|좋아하는|사랑하는|즐기는)$/.test(
      clean,
    ) ||
    (/(?:있는|없는|하는|되는|스러운|다운|로운|적인|시는|치는|지는|기는|리는|미는|비는|피는|히는|티는|키는|우는|이는|으는)$/.test(
      clean,
    ) &&
      clean.length >= 2)
  ) {
    role = 'ADJ';
    label = '관형형(형용사/동사)';
  } else if (/(을|를)$/.test(clean) && clean.length >= 2) {
    role = 'OBJ';
    label = '목적어(명사+조사)';
  } else if (/(은|는|이|가|께서)$/.test(clean) && clean.length >= 2) {
    role = 'SUBJ';
    label = '주어(명사+조사)';
  } else if (/(에|에서|에게|한테|으로|로|까지|부터|처럼|보다)$/.test(clean) && clean.length >= 2) {
    role = 'JOSA';
    label = '부사격(처소/방향)';
  } else if (/의$/.test(clean) && clean.length >= 2) {
    role = 'DET';
    label = '관형격(소유)';
  } else if (/(와|과|하고|랑|이랑)$/.test(clean) && clean.length >= 2) {
    role = 'CONJ';
    label = '접속조사';
  } else if (/(까요|습니까|나요|가요|는지|ㄹ까)$/.test(clean)) {
    role = 'EOMI';
    label = '의문종결';
  } else if (/(다|요|니다|세요|어요|아요|군요|네요)$/.test(clean)) {
    role = 'VERB';
    label = '서술·종결어미';
  } else if (/(고|며|면서|지만|어서|아서|해야|려고|면|도록)$/.test(clean) && clean.length >= 2) {
    role = 'EOMI';
    label = '연결·보조용언';
  } else if (/(운|던|할|될|인|한|된|진|쁜)$/.test(clean) && clean.length >= 2) {
    role = 'ADJ';
    label = '관형형(형용사/동사)';
  } else if (/(히|게|리)$/.test(clean) && clean.length >= 2) {
    role = 'ADV';
    label = '부사';
  } else if (/^\d/.test(clean)) {
    role = 'NUM';
    label = '수사';
  } else {
    const inferred = inferDetailedRoleLabel(rawToken, 'ko', index, totalTokens);
    role = inferred.roleId as DynamicPosCode;
    label = inferred.roleLabel;
  }

  // 제1보호층: 순번 비례 분할 전면 폐기 — 오직 자기 단어의 사전·즉시사전·단어별 번역 캐시만 사용
  const candidateZh = dictHit?.zh || instantHit?.zh || cachedZh || '';
  const resolvedGloss =
    candidateZh && !ALL_FORBIDDEN_GLOSS_LITERALS.test(candidateZh.trim())
      ? candidateZh.trim()
      : clean || rawToken;

  return {
    id: `MID_KO_${index}_${rawToken}`,
    row1RoleId: role,
    row1Label: label,
    row2Gloss: resolvedGloss,
    row3Surface: rawToken,
    conceptKey: concept,
  };
}

// ── 2) 영어 피벗 문장 동적 품사·한국어 뜻 분석기 ────────────────────────────────
const EN_FUNCTION_WORD_DICT: Record<
  string,
  { role: DynamicPosCode; label: string; ko: string; concept: string }
> = {
  // 의문사
  what:        { role: 'PRON',   label: '의문대명사', ko: '무엇을',         concept: 'CONCEPT_WHAT' },
  how:         { role: 'ADV',    label: '의문부사',   ko: '어떻게',         concept: 'CONCEPT_HOW' },
  why:         { role: 'ADV',    label: '의문부사',   ko: '왜',             concept: 'CONCEPT_WHY' },
  when:        { role: 'ADV',    label: '의문부사',   ko: '언제',           concept: 'CONCEPT_WHEN' },
  where:       { role: 'ADV',    label: '의문부사',   ko: '어디서',         concept: 'CONCEPT_WHERE' },
  who:         { role: 'PRON',   label: '의문대명사', ko: '누가',           concept: 'CONCEPT_WHO' },
  whom:        { role: 'PRON',   label: '의문대명사', ko: '누구를',         concept: 'CONCEPT_WHO' },
  which:       { role: 'DET',    label: '의문한정사', ko: '어느',           concept: 'CONCEPT_WHAT' },

  // 조동사 · be동사
  can:         { role: 'AUX',    label: '조동사',     ko: '~할 수 있다',    concept: 'CONCEPT_CAN_DO' },
  could:       { role: 'AUX',    label: '조동사',     ko: '~할 수 있을까',  concept: 'CONCEPT_CAN_DO' },
  will:        { role: 'AUX',    label: '조동사',     ko: '~할 것이다',     concept: 'CONCEPT_WILL' },
  would:       { role: 'AUX',    label: '조동사',     ko: '~할 텐데',       concept: 'CONCEPT_WILL' },
  should:      { role: 'AUX',    label: '조동사',     ko: '~해야 한다',     concept: 'CONCEPT_SHOULD' },
  must:        { role: 'AUX',    label: '조동사',     ko: '반드시 ~해야',   concept: 'CONCEPT_SHOULD' },
  may:         { role: 'AUX',    label: '조동사',     ko: '~일지도/허락',   concept: 'CONCEPT_CAN_DO' },
  might:       { role: 'AUX',    label: '조동사',     ko: '~일지도 모른다', concept: 'CONCEPT_CAN_DO' },
  do:          { role: 'AUX',    label: '조동사/동사',ko: '하다',           concept: 'CONCEPT_CAN_DO' },
  does:        { role: 'AUX',    label: '조동사',     ko: '하다',           concept: 'CONCEPT_CAN_DO' },
  did:         { role: 'AUX',    label: '과거조동사', ko: '했다',           concept: 'CONCEPT_CAN_DO' },
  is:          { role: 'VERB',   label: 'be동사',     ko: '~이다',          concept: 'CONCEPT_BE' },
  are:         { role: 'VERB',   label: 'be동사',     ko: '~이다',          concept: 'CONCEPT_BE' },
  am:          { role: 'VERB',   label: 'be동사',     ko: '~이다',          concept: 'CONCEPT_BE' },
  was:         { role: 'VERB',   label: '과거be동사', ko: '~이었다',        concept: 'CONCEPT_BE' },
  were:        { role: 'VERB',   label: '과거be동사', ko: '~이었다',        concept: 'CONCEPT_BE' },
  be:          { role: 'VERB',   label: 'be동사',     ko: '~되다/이다',     concept: 'CONCEPT_BE' },
  have:        { role: 'VERB',   label: '동사/조동사',ko: '가지다/완료',    concept: 'CONCEPT_HAVE' },
  has:         { role: 'VERB',   label: '동사/조동사',ko: '가지다',         concept: 'CONCEPT_HAVE' },
  had:         { role: 'VERB',   label: '과거동사',   ko: '가졌다',         concept: 'CONCEPT_HAVE' },

  // 대명사
  i:           { role: 'PRON',   label: '주격대명사', ko: '나는',           concept: 'CONCEPT_SELF' },
  you:         { role: 'PRON',   label: '인칭대명사', ko: '당신은',         concept: 'CONCEPT_YOU' },
  he:          { role: 'PRON',   label: '주격대명사', ko: '그는',           concept: 'CONCEPT_HE' },
  she:         { role: 'PRON',   label: '주격대명사', ko: '그녀는',         concept: 'CONCEPT_SHE' },
  it:          { role: 'PRON',   label: '지시대명사', ko: '그것은',         concept: 'CONCEPT_IT' },
  we:          { role: 'PRON',   label: '주격대명사', ko: '우리는',         concept: 'CONCEPT_WE' },
  they:        { role: 'PRON',   label: '주격대명사', ko: '그들은',         concept: 'CONCEPT_THEY' },
  me:          { role: 'PRON',   label: '목적대명사', ko: '나를',           concept: 'CONCEPT_SELF' },
  us:          { role: 'PRON',   label: '목적대명사', ko: '우리를',         concept: 'CONCEPT_WE' },
  one:         { role: 'PRON',   label: '부정대명사', ko: '사람은/누구나',  concept: 'CONCEPT_SELF' },
  my:          { role: 'DET',    label: '소유격',     ko: '나의',           concept: 'CONCEPT_SELF' },
  your:        { role: 'DET',    label: '소유격',     ko: '당신의',         concept: 'CONCEPT_YOU' },
  our:         { role: 'DET',    label: '소유격',     ko: '우리의',         concept: 'CONCEPT_WE' },
  their:       { role: 'DET',    label: '소유격',     ko: '그들의',         concept: 'CONCEPT_THEY' },

  // 관사 · 지시사 · 전치사 · 접속사 · 부정어
  a:           { role: 'DET',    label: '부정관사',   ko: '하나의',         concept: 'CONCEPT_DET' },
  an:          { role: 'DET',    label: '부정관사',   ko: '하나의',         concept: 'CONCEPT_DET' },
  the:         { role: 'DET',    label: '정관사',     ko: '그',             concept: 'CONCEPT_DET' },
  this:        { role: 'DET',    label: '지시사',     ko: '이',             concept: 'CONCEPT_THIS' },
  that:        { role: 'DET',    label: '지시/접속사',ko: '그/것을',        concept: 'CONCEPT_THAT' },
  these:       { role: 'DET',    label: '복수지시사', ko: '이것들',         concept: 'CONCEPT_THIS' },
  those:       { role: 'DET',    label: '복수지시사', ko: '저것들',         concept: 'CONCEPT_THAT' },
  to:          { role: 'PREP',   label: '전치사/부정사', ko: '~로/~하기 위해', concept: 'CONCEPT_TO' },
  in:          { role: 'PREP',   label: '전치사',     ko: '~안에',          concept: 'CONCEPT_IN' },
  on:          { role: 'PREP',   label: '전치사',     ko: '~위에',          concept: 'CONCEPT_ON' },
  at:          { role: 'PREP',   label: '전치사',     ko: '~에서',          concept: 'CONCEPT_AT' },
  for:         { role: 'PREP',   label: '전치사',     ko: '~위해',          concept: 'CONCEPT_FOR' },
  with:        { role: 'PREP',   label: '전치사',     ko: '~와 함께',       concept: 'CONCEPT_WITH' },
  from:        { role: 'PREP',   label: '전치사',     ko: '~로부터',        concept: 'CONCEPT_FROM' },
  of:          { role: 'PREP',   label: '전치사',     ko: '~의',            concept: 'CONCEPT_OF' },
  by:          { role: 'PREP',   label: '전치사',     ko: '~에 의해',       concept: 'CONCEPT_BY' },
  about:       { role: 'PREP',   label: '전치사',     ko: '~에 대해',       concept: 'CONCEPT_ABOUT' },
  and:         { role: 'CONJ',   label: '접속사',     ko: '그리고',         concept: 'CONCEPT_AND' },
  but:         { role: 'CONJ',   label: '접속사',     ko: '하지만',         concept: 'CONCEPT_YET' },
  or:          { role: 'CONJ',   label: '접속사',     ko: '또는',           concept: 'CONCEPT_OR' },
  yet:         { role: 'CONJ',   label: '접속사',     ko: '하지만',         concept: 'CONCEPT_YET' },
  so:          { role: 'CONJ',   label: '접속사/부사',ko: '그래서/매우',    concept: 'CONCEPT_SO' },
  if:          { role: 'CONJ',   label: '조건접속사', ko: '만약',           concept: 'CONCEPT_IF' },
  not:         { role: 'NEG',    label: '부정부사',   ko: '~아니다',        concept: 'CONCEPT_NEG' },
  no:          { role: 'NEG',    label: '부정어',     ko: '아니오/없는',    concept: 'CONCEPT_NEG' },
  never:       { role: 'NEG',    label: '부정부사',   ko: '결코 ~않다',     concept: 'CONCEPT_NEG' },

  // 핵심 일반 동사 · 명사 · 형용사 · 부사 (자유입력 빈출)
  catch:       { role: 'VERB',   label: '동사',       ko: '잡다',           concept: 'CONCEPT_CATCH' },
  spot:        { role: 'VERB',   label: '동사',       ko: '발견하다',       concept: 'CONCEPT_CATCH' },
  detect:      { role: 'VERB',   label: '동사',       ko: '감지하다',       concept: 'CONCEPT_CATCH' },
  find:        { role: 'VERB',   label: '동사',       ko: '찾다',           concept: 'CONCEPT_FIND' },
  fake:        { role: 'OBJ',    label: '목적어명사', ko: '가짜/위조품',    concept: 'CONCEPT_FAKE' },
  fakes:       { role: 'OBJ',    label: '복수명사',   ko: '가짜들',         concept: 'CONCEPT_FAKE' },
  fraud:       { role: 'OBJ',    label: '명사',       ko: '사기/가짜',      concept: 'CONCEPT_FAKE' },
  fraudster:   { role: 'OBJ',    label: '명사',       ko: '사기꾼',         concept: 'CONCEPT_FAKE' },
  scam:        { role: 'OBJ',    label: '명사',       ko: '사기',           concept: 'CONCEPT_FAKE' },
  scammer:     { role: 'OBJ',    label: '명사',       ko: '사기꾼',         concept: 'CONCEPT_FAKE' },
  counterfeit: { role: 'OBJ',    label: '명사/형용사',ko: '위조품/가짜',    concept: 'CONCEPT_FAKE' },
  hello:       { role: 'FILLER', label: '인사말',     ko: '안녕하세요',     concept: 'CONCEPT_HELLO' },
  hi:          { role: 'FILLER', label: '인사말',     ko: '안녕',           concept: 'CONCEPT_HELLO' },
  thanks:      { role: 'FILLER', label: '감사표현',   ko: '감사합니다',     concept: 'CONCEPT_THANKS' },
  thank:       { role: 'VERB',   label: '동사',       ko: '감사하다',       concept: 'CONCEPT_THANKS' },
  please:      { role: 'FILLER', label: '정중표현',   ko: '제발/부탁해요',  concept: 'CONCEPT_PLEASE' },
  sorry:       { role: 'ADJ',    label: '형용사',     ko: '죄송한',         concept: 'CONCEPT_SORRY' },
  today:       { role: 'ADV',    label: '시간부사',   ko: '오늘',           concept: 'CONCEPT_TODAY' },
  tomorrow:    { role: 'ADV',    label: '시간부사',   ko: '내일',           concept: 'CONCEPT_TOMORROW' },
  yesterday:   { role: 'ADV',    label: '시간부사',   ko: '어제',           concept: 'CONCEPT_YESTERDAY' },
  now:         { role: 'ADV',    label: '시간부사',   ko: '지금',           concept: 'CONCEPT_NOW' },
  always:      { role: 'ADV',    label: '빈도부사',   ko: '항상/언제나',    concept: 'CONCEPT_ALWAYS' },
  very:        { role: 'ADV',    label: '정도부사',   ko: '매우',           concept: 'CONCEPT_VERY' },
  really:      { role: 'ADV',    label: '정도부사',   ko: '정말',           concept: 'CONCEPT_VERY' },
  good:        { role: 'ADJ',    label: '형용사',     ko: '좋은',           concept: 'CONCEPT_GOOD' },
  great:       { role: 'ADJ',    label: '형용사',     ko: '훌륭한',         concept: 'CONCEPT_GOOD' },
  nice:        { role: 'ADJ',    label: '형용사',     ko: '멋진/좋은',      concept: 'CONCEPT_GOOD' },
  happy:       { role: 'ADJ',    label: '형용사',     ko: '행복한',         concept: 'CONCEPT_GOOD' },
  real:        { role: 'ADJ',    label: '형용사',     ko: '진짜의',         concept: 'CONCEPT_TRUTH' },
  true:        { role: 'ADJ',    label: '형용사',     ko: '진실한',         concept: 'CONCEPT_TRUTH' },
  weather:     { role: 'SUBJ',   label: '명사',       ko: '날씨',           concept: 'CONCEPT_WEATHER' },
  feeling:     { role: 'OBJ',    label: '명사/분사',  ko: '기분/느낌',      concept: 'CONCEPT_MOOD' },
  feel:        { role: 'VERB',   label: '동사',       ko: '느끼다',         concept: 'CONCEPT_MOOD' },
  want:        { role: 'VERB',   label: '동사',       ko: '원하다',         concept: 'CONCEPT_WANT' },
  need:        { role: 'VERB',   label: '동사',       ko: '필요하다',       concept: 'CONCEPT_WANT' },
  know:        { role: 'VERB',   label: '동사',       ko: '알다',           concept: 'CONCEPT_KNOW' },
  think:       { role: 'VERB',   label: '동사',       ko: '생각하다',       concept: 'CONCEPT_THINK' },
  make:        { role: 'VERB',   label: '동사',       ko: '만들다',         concept: 'CONCEPT_MAKE' },
  go:          { role: 'VERB',   label: '동사',       ko: '가다',           concept: 'CONCEPT_GO' },
  eat:         { role: 'VERB',   label: '동사',       ko: '먹다',           concept: 'CONCEPT_EAT' },
  drink:       { role: 'VERB',   label: '동사',       ko: '마시다',         concept: 'CONCEPT_DRINK' },
  love:        { role: 'VERB',   label: '동사',       ko: '사랑하다',       concept: 'CONCEPT_LOVE' },
  help:        { role: 'VERB',   label: '동사',       ko: '돕다',           concept: 'CONCEPT_HELP' },
  tell:        { role: 'VERB',   label: '동사',       ko: '말하다/구별하다',concept: 'CONCEPT_TELL' },
  water:       { role: 'OBJ',    label: '명사',       ko: '물',             concept: 'CONCEPT_WATER' },
  coffee:      { role: 'OBJ',    label: '명사',       ko: '커피',           concept: 'CONCEPT_COFFEE' },
  tea:         { role: 'OBJ',    label: '명사',       ko: '차(茶)',         concept: 'CONCEPT_TEA' },
  food:        { role: 'OBJ',    label: '명사',       ko: '음식',           concept: 'CONCEPT_FOOD' },
  friend:      { role: 'OBJ',    label: '명사',       ko: '친구',           concept: 'CONCEPT_FRIEND' },
  time:        { role: 'OBJ',    label: '명사',       ko: '시간',           concept: 'CONCEPT_TIME' },
  day:         { role: 'OBJ',    label: '명사',       ko: '하루/날',        concept: 'CONCEPT_TODAY' },
};

export function classifyEnglishTokenHeuristic(
  rawToken: string,
  index: number,
  totalTokens = 1,
): AnalyzedCapsuleToken {
  const clean = cleanSurfaceToken(rawToken).toLowerCase().replace(/[^a-z']/g, '');
  const dictHit = EN_FUNCTION_WORD_DICT[clean];
  const instantHit = dictHit ? null : lookupInstantWordGloss(rawToken, 'en');
  const cachedKo = dictHit || instantHit?.ko ? null : getCachedSingleWordGloss(rawToken, 'en', 'ko');

  let role: DynamicPosCode = 'OBJ';
  let label = '';
  let concept = '';

  if (dictHit) {
    role = dictHit.role;
    label = dictHit.label;
    concept = dictHit.concept;
  } else if (instantHit) {
    role = instantHit.roleId as DynamicPosCode;
    label = instantHit.roleLabel;
    concept = instantHit.conceptKey ?? '';
  } else if (/^\d/.test(rawToken)) {
    role = 'NUM';
    label = '수사';
  } else if (/ly$/.test(clean) && clean.length >= 4) {
    role = 'ADV';
    label = '부사';
  } else if (/(ing|ed|ate|ize|ise|ify)$/.test(clean) && clean.length >= 4) {
    role = 'VERB';
    label = '동사';
  } else if (/(ful|less|ous|ive|able|ible|ic|al|ant|ent|ish)$/.test(clean) && clean.length >= 4) {
    role = 'ADJ';
    label = '형용사';
  } else if (/(tion|sion|ment|ness|ity|ship|ism|ist)$/.test(clean) && clean.length >= 5) {
    role = 'OBJ';
    label = '추상명사';
  } else {
    const inferred = inferDetailedRoleLabel(rawToken, 'en', index, totalTokens);
    role = inferred.roleId as DynamicPosCode;
    label = inferred.roleLabel;
  }

  // 제1보호층: 순번 오매칭 전면 폐기 — 오직 자기 단어의 사전·즉시사전·단어별 번역 캐시만 사용
  const candidateKo = dictHit?.ko || instantHit?.ko || cachedKo || '';
  const resolvedGloss =
    candidateKo && !ALL_FORBIDDEN_GLOSS_LITERALS.test(candidateKo.trim())
      ? candidateKo.trim()
      : cleanSurfaceToken(rawToken) || rawToken;

  return {
    id: `TOP_EN_${index}_${rawToken}`,
    row1RoleId: role,
    row1Label: label,
    row2Gloss: resolvedGloss,
    row3Surface: rawToken,
    conceptKey: concept,
  };
}

// ── 3) 25개 대상 블록 동적 품사 + 영어 피벗 뜻 분석기 ──────────────────────────
const MULTILINGUAL_COMMON_FUNCTION_WORDS: Record<
  string,
  { role: DynamicPosCode; label: string; en: string; concept: string }
> = {
  // 러시아어 (B06 모스크바 / B07 상트페테르부르크)
  'как':         { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'что':         { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'почему':      { role: 'ADV',    label: '의문부사',     en: 'why',            concept: 'CONCEPT_WHY' },
  'когда':       { role: 'ADV',    label: '의문부사',     en: 'when',           concept: 'CONCEPT_WHEN' },
  'где':         { role: 'ADV',    label: '의문부사',     en: 'where',          concept: 'CONCEPT_WHERE' },
  'кто':         { role: 'PRON',   label: '의문대명사',   en: 'who',            concept: 'CONCEPT_WHO' },
  'можно':       { role: 'AUX',    label: '서술부사(가능)', en: 'can/possible', concept: 'CONCEPT_CAN_DO' },
  'нужно':       { role: 'AUX',    label: '서술부사(필요)', en: 'need/must',    concept: 'CONCEPT_SHOULD' },
  'поймать':     { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'найти':       { role: 'VERB',   label: '부정사동사',   en: 'to find',        concept: 'CONCEPT_FIND' },
  'распознать':  { role: 'VERB',   label: '부정사동사',   en: 'to spot',        concept: 'CONCEPT_FIND' },
  'мошенника':   { role: 'OBJ',    label: '생격/대격명사',en: 'fraudster',      concept: 'CONCEPT_FAKE' },
  'подделку':    { role: 'OBJ',    label: '대격명사',     en: 'fake',           concept: 'CONCEPT_FAKE' },
  'фальшивку':   { role: 'OBJ',    label: '대격명사',     en: 'counterfeit',    concept: 'CONCEPT_FAKE' },
  'здравствуйте':{ role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'привет':      { role: 'FILLER', label: '인사말',       en: 'hi',             concept: 'CONCEPT_HELLO' },
  'спасибо':     { role: 'FILLER', label: '감사표현',     en: 'thank you',      concept: 'CONCEPT_THANKS' },
  'сегодня':     { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
  'вы':          { role: 'PRON',   label: '인칭대명사',   en: 'you',            concept: 'CONCEPT_YOU' },
  'я':           { role: 'PRON',   label: '주격대명사',   en: 'I',              concept: 'CONCEPT_SELF' },
  'мы':          { role: 'PRON',   label: '주격대명사',   en: 'we',             concept: 'CONCEPT_WE' },
  'и':           { role: 'CONJ',   label: '접속사',       en: 'and',            concept: 'CONCEPT_AND' },
  'но':          { role: 'CONJ',   label: '접속사',       en: 'but',            concept: 'CONCEPT_YET' },
  'в':           { role: 'PREP',   label: '전치사',       en: 'in',             concept: 'CONCEPT_IN' },
  'на':          { role: 'PREP',   label: '전치사',       en: 'on',             concept: 'CONCEPT_ON' },
  'не':          { role: 'NEG',    label: '부정어',       en: 'not',            concept: 'CONCEPT_NEG' },

  // 폴란드어 (B03 표준 / B04 비엘코폴스카 / B05 구랄)
  'jak':         { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'co':          { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'gdzie':       { role: 'ADV',    label: '의문부사',     en: 'where',          concept: 'CONCEPT_WHERE' },
  'kiedy':       { role: 'ADV',    label: '의문부사',     en: 'when',           concept: 'CONCEPT_WHEN' },
  'dlaczego':    { role: 'ADV',    label: '의문부사',     en: 'why',            concept: 'CONCEPT_WHY' },
  'kto':         { role: 'PRON',   label: '의문대명사',   en: 'who',            concept: 'CONCEPT_WHO' },
  'można':       { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'mozna':       { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'złapać':      { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'zlapac':      { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'znaleźć':     { role: 'VERB',   label: '부정사동사',   en: 'to find',        concept: 'CONCEPT_FIND' },
  'oszusta':     { role: 'OBJ',    label: '대격명사',     en: 'fraudster',      concept: 'CONCEPT_FAKE' },
  'fałszerza':   { role: 'OBJ',    label: '대격명사',     en: 'faker',          concept: 'CONCEPT_FAKE' },
  'podróbkę':    { role: 'OBJ',    label: '대격명사',     en: 'fake',           concept: 'CONCEPT_FAKE' },
  'cześć':       { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'dziękuję':    { role: 'FILLER', label: '감사표현',     en: 'thank you',      concept: 'CONCEPT_THANKS' },
  'dzisiaj':     { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
  'się':         { role: 'PRON',   label: '재귀대명사',   en: 'oneself',        concept: 'CONCEPT_SELF' },
  'nie':         { role: 'NEG',    label: '부정어',       en: 'not',            concept: 'CONCEPT_NEG' },
  'w':           { role: 'PREP',   label: '전치사',       en: 'in',             concept: 'CONCEPT_IN' },
  'tej':         { role: 'FILLER', label: '방언호격(포즈난)', en: 'hey(Poznań)', concept: 'CONCEPT_FILLER' },

  // 독일어 / 저지독일어 (B08 / B09)
  'wie':         { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'was':         { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'wat':         { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'wo':          { role: 'ADV',    label: '의문부사',     en: 'where',          concept: 'CONCEPT_WHERE' },
  'wann':        { role: 'ADV',    label: '의문부사',     en: 'when',           concept: 'CONCEPT_WHEN' },
  'warum':       { role: 'ADV',    label: '의문부사',     en: 'why',            concept: 'CONCEPT_WHY' },
  'wer':         { role: 'PRON',   label: '의문대명사',   en: 'who',            concept: 'CONCEPT_WHO' },
  'kann':        { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'man':         { role: 'PRON',   label: '부정대명사',   en: 'one/we',         concept: 'CONCEPT_SELF' },
  'fangen':      { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'erkennen':    { role: 'VERB',   label: '부정사동사',   en: 'to spot',        concept: 'CONCEPT_FIND' },
  'betrüger':    { role: 'OBJ',    label: '목적어명사',   en: 'fraudster',      concept: 'CONCEPT_FAKE' },
  'fälschung':   { role: 'OBJ',    label: '목적어명사',   en: 'fake',           concept: 'CONCEPT_FAKE' },
  'hallo':       { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'heute':       { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
  'und':         { role: 'CONJ',   label: '접속사',       en: 'and',            concept: 'CONCEPT_AND' },
  'nicht':       { role: 'NEG',    label: '부정어',       en: 'not',            concept: 'CONCEPT_NEG' },
  'einen':       { role: 'DET',    label: '대격관사',     en: 'a',              concept: 'CONCEPT_DET' },
  'eine':        { role: 'DET',    label: '부정관사',     en: 'a',              concept: 'CONCEPT_DET' },
  'ein':         { role: 'DET',    label: '부정관사',     en: 'a',              concept: 'CONCEPT_DET' },

  // 핀란드어 (B01 / B02)
  'kuinka':      { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'miten':       { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'mitä':        { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'miksi':       { role: 'ADV',    label: '의문부사',     en: 'why',            concept: 'CONCEPT_WHY' },
  'voi':         { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'napata':      { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'huijarin':    { role: 'OBJ',    label: '대격명사',     en: 'fraudster',      concept: 'CONCEPT_FAKE' },
  'väärennöksen':{ role: 'OBJ',    label: '대격명사',     en: 'fake',           concept: 'CONCEPT_FAKE' },
  'hei':         { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'tänään':      { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
  'on':          { role: 'VERB',   label: '동사',         en: 'is',             concept: 'CONCEPT_BE' },
  'ja':          { role: 'CONJ',   label: '접속사',       en: 'and',            concept: 'CONCEPT_AND' },

  // 로망스어 (B19 FR / B20~22 ES / B23 PT) & 라틴어 (B18)
  'comment':     { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'cómo':        { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'como':        { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'quomodo':     { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'que':         { role: 'PRON',   label: '의문/관계사',  en: 'what/that',      concept: 'CONCEPT_WHAT' },
  'qué':         { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'quid':        { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'peut':        { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'peut-on':     { role: 'AUX',    label: '도치조동사',   en: 'can one',        concept: 'CONCEPT_CAN_DO' },
  'puede':       { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'puedo':       { role: 'AUX',    label: '조동사',       en: 'I can',          concept: 'CONCEPT_CAN_DO' },
  'pode':        { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'posso':       { role: 'AUX',    label: '조동사',       en: 'I can',          concept: 'CONCEPT_CAN_DO' },
  'potest':      { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'attraper':    { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'atrapar':     { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'pegar':       { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'capere':      { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'faux':        { role: 'OBJ',    label: '명사/형용사',  en: 'fake',           concept: 'CONCEPT_FAKE' },
  'falso':       { role: 'OBJ',    label: '명사/형용사',  en: 'fake',           concept: 'CONCEPT_FAKE' },
  'escroc':      { role: 'OBJ',    label: '명사',         en: 'fraudster',      concept: 'CONCEPT_FAKE' },
  'estafador':   { role: 'OBJ',    label: '명사',         en: 'fraudster',      concept: 'CONCEPT_FAKE' },
  'bonjour':     { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'hola':        { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'olá':         { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'salve':       { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'un':          { role: 'DET',    label: '부정관사',     en: 'a',              concept: 'CONCEPT_DET' },
  'une':         { role: 'DET',    label: '부정관사',     en: 'a',              concept: 'CONCEPT_DET' },
  'una':         { role: 'DET',    label: '부정관사',     en: 'a',              concept: 'CONCEPT_DET' },
  'um':          { role: 'DET',    label: '부정관사',     en: 'a',              concept: 'CONCEPT_DET' },
  'uma':         { role: 'DET',    label: '부정관사',     en: 'a',              concept: 'CONCEPT_DET' },
  'le':          { role: 'DET',    label: '정관사',       en: 'the',            concept: 'CONCEPT_DET' },
  'la':          { role: 'DET',    label: '정관사',       en: 'the',            concept: 'CONCEPT_DET' },
  'el':          { role: 'DET',    label: '정관사',       en: 'the',            concept: 'CONCEPT_DET' },
  'se':          { role: 'PRON',   label: '재귀/비인칭',  en: 'one/self',       concept: 'CONCEPT_SELF' },
  'de':          { role: 'PREP',   label: '전치사',       en: 'of/from',        concept: 'CONCEPT_OF' },
  'en':          { role: 'PREP',   label: '전치사',       en: 'in',             concept: 'CONCEPT_IN' },
  'et':          { role: 'CONJ',   label: '접속사',       en: 'and',            concept: 'CONCEPT_AND' },
  'y':           { role: 'CONJ',   label: '접속사',       en: 'and',            concept: 'CONCEPT_AND' },
  'che':         { role: 'FILLER', label: '방언호격(아르헨)', en: 'hey(Arg.)',  concept: 'CONCEPT_FILLER' },

  // 아랍어 (비모음 정규화 키 — B10/B11/B12 공통)
  'كيف':         { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'كيفاش':       { role: 'ADV',    label: '의문부사(MA)', en: 'how',            concept: 'CONCEPT_HOW' },
  'واش':         { role: 'ADV',    label: '의문사(DZ)',   en: 'what/how',       concept: 'CONCEPT_HOW' },
  'ماذا':        { role: 'PRON',   label: '의문대명사',   en: 'what',           concept: 'CONCEPT_WHAT' },
  'يمكن':        { role: 'AUX',    label: '조동사',       en: 'can',            concept: 'CONCEPT_CAN_DO' },
  'يمكنني':      { role: 'AUX',    label: '조동사',       en: 'I can',          concept: 'CONCEPT_CAN_DO' },
  'مرحبا':       { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'شكرا':        { role: 'FILLER', label: '감사표현',     en: 'thank you',      concept: 'CONCEPT_THANKS' },
  'اليوم':       { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
  'في':          { role: 'PREP',   label: '전치사',       en: 'in',             concept: 'CONCEPT_IN' },
  'على':         { role: 'PREP',   label: '전치사',       en: 'on',             concept: 'CONCEPT_ON' },
  'من':          { role: 'PREP',   label: '전치사',       en: 'from',           concept: 'CONCEPT_FROM' },

  // 우즈벡어 (B24 키릴) / 카자흐어 (B25 키릴)
  'қандай':      { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'қилиб':       { role: 'AUX',    label: '보조부동사',   en: 'by doing',       concept: 'CONCEPT_CAN_DO' },
  'қалай':       { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'мумкин':      { role: 'AUX',    label: '조동사',       en: 'can/possible',   concept: 'CONCEPT_CAN_DO' },
  'болады':      { role: 'AUX',    label: '조동사',       en: 'can/will',       concept: 'CONCEPT_CAN_DO' },
  'тутиш':       { role: 'VERB',   label: '동명사',       en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'ұстауға':     { role: 'VERB',   label: '부정사동사',   en: 'to catch',       concept: 'CONCEPT_CATCH' },
  'фирибгарни':  { role: 'OBJ',    label: '대격명사',     en: 'fraudster',      concept: 'CONCEPT_FAKE' },
  'сохта':       { role: 'ADJ',    label: '형용사',       en: 'fake',           concept: 'CONCEPT_FAKE' },
  'жалған':      { role: 'ADJ',    label: '형용사',       en: 'fake',           concept: 'CONCEPT_FAKE' },
  'салом':       { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'сәлем':       { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'бугун':       { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
  'бүгін':       { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },

  // 산스크리트/힌디 (B16) / 벵골어 (B17)
  'कथम्':        { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'कैसे':        { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'नमस्ते':      { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'आज':          { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
  'आप':          { role: 'PRON',   label: '경어대명사',   en: 'you',            concept: 'CONCEPT_YOU' },
  'हैं':         { role: 'VERB',   label: 'be동사',       en: 'are',            concept: 'CONCEPT_BE' },
  'কিভাবে':      { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'কীভাবে':      { role: 'ADV',    label: '의문부사',     en: 'how',            concept: 'CONCEPT_HOW' },
  'হ্যালো':      { role: 'FILLER', label: '인사말',       en: 'hello',          concept: 'CONCEPT_HELLO' },
  'আজ':          { role: 'ADV',    label: '시간부사',     en: 'today',          concept: 'CONCEPT_TODAY' },
};

export function classifyTargetBlockTokenDynamic(
  blockId: string,
  rawToken: string,
  index: number,
  totalTokens = 1,
): AnalyzedCapsuleToken {
  const clean = cleanSurfaceToken(rawToken).toLowerCase();
  const strippedAr = stripArabicDiacriticsLocal(clean);

  // 제1보호층: 블록별 즉시 다국어 단어 사전 → 공용 기능어 사전 → 단일 단어 번역 캐시 (순번 매칭 전면 금지!)
  const instantHit = lookupInstantWordGloss(rawToken, blockId);
  const dictHit =
    MULTILINGUAL_COMMON_FUNCTION_WORDS[clean] ??
    MULTILINGUAL_COMMON_FUNCTION_WORDS[strippedAr];
  const srcLangCode = getSourceLangCodeForBlock(blockId);
  const cachedEn =
    instantHit?.en || dictHit?.en
      ? null
      : getCachedSingleWordGloss(rawToken, srcLangCode, 'en');

  let role: DynamicPosCode;
  let label: string;
  let concept = instantHit?.conceptKey || dictHit?.concept || '';

  if (instantHit) {
    role = instantHit.roleId as DynamicPosCode;
    label = instantHit.roleLabel;
  } else if (dictHit) {
    role = dictHit.role;
    label = dictHit.label;
  } else {
    // 제2보호층: '내용어' 절대 사용 금지 — 형태소·접미사·어순 기반 세부 품사 추론기
    const inferred = inferDetailedRoleLabel(rawToken, 'target', index, totalTokens, blockId);
    role = inferred.roleId as DynamicPosCode;
    label = inferred.roleLabel;
  }

  // Row 2 영어 피벗: 자기 단어의 사전/캐시 뜻풀이만 사용 (옆 단어/순번 오매칭 0%)
  let enGloss = instantHit?.en || dictHit?.en || cachedEn || '';
  if (!enGloss || ALL_FORBIDDEN_GLOSS_LITERALS.test(enGloss.trim())) {
    enGloss = clean || rawToken;
  }

  return {
    id: `BOT_TARGET_${index}_${rawToken}`,
    row1RoleId: role,
    row1Label: label,
    row2Gloss: enGloss.trim(),
    row3Surface: rawToken,
    conceptKey: concept,
  };
}
