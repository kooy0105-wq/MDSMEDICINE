// MDSMEDICINE · 쥐룡기어 V1.02 — B07 미등록 단어(OOV) 강세이탈 0% 방지 V2 Anti-Drift JSON 규칙 엔진 + 26건 골든 자가검증기
// - 모든 음운 규칙은 src/engines/spb/spbRules.json (schemaVersion: 2.0.0-antidrift)의 executionOrder 7단계 순서대로 실행
// - 6대 강세이탈 방지 가드:
//   1) banSoftSignE: TTS 출력에서 'ьэ' 전면 금지 (코치 UI·IPA에서는 [eᶦ] 100% 유지)
//   2) banGlideAfterSign: ъ/ь 뒤 'йэ' 금지 (объезжая → объежжая, разъезжать → разъежжать)
//   3) unstressedESafetyGate: 비강세 э/어두 йэ는 폐음절 어말 또는 ё 포함어만 허용, 2음절 개음절·щ→шч 중첩·이중 э 금지
//   4) twoSyllableEndingVowelLock: 2음절 어말 -жи 보호 (вожжи/дрожжи), 3음절 이상만 жи→жы
//   5) adjacentStressShchnGate: щн→шн 인접강세 게이트 + (бес|не)по?мощн 원형 보호
//   6) oovMutationBudget: 미등록 OOV 자동 규칙(자음/외래어 접미사/고신뢰 강세 앵커) + 변형 상한(≤6자 1회, ≥7자 2회)

import spbRulesJson from './spbRules.json';
import spbGoldenTestsJson from './spbGoldenTests.json';
import { adaptMoscowToSpbLexicon, type SpbLexicalHit } from './spbLexicalInflectionAdapter';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';

export interface SpbJsonCompileOptions {
  enableLexical?: boolean;        // stage1_lexical (기본 true)
  enableArchaicLexicon?: boolean; // stage1_lexical.archaicPairs (기본 false)
  enableShchnPreRule?: boolean;   // stage2_shchn_pre_rule (기본 true)
  enableShchAffricate?: boolean;  // stage3_affricate_shch (기본 true)
  enableHardZhzAndZhi?: boolean;  // stage4_consonant_norms.hardGeminateZh (기본 true)
  enableChnPreservation?: boolean;// stage4_consonant_norms.chnRetention (기본 true)
  enableClassicalChto?: boolean;  // stage4_consonant_norms.classic1920sChto (기본 false)
  enableHardForeignE?: boolean;   // stage5_loanword_hard_e_oov_capable (기본 true)
  enableEkanye?: boolean;         // stage6_antidrift_ekanye_oov_capable (기본 true)
}

export interface SpbWordStageTrace {
  baseWord: string;
  baseLower: string;
  stressedWord: string;
  finalTtsWord: string;
  vowelIndices: number[];
  confirmedStressSylIdx: number | null;
  stressSource: 'confirmed_dict' | 'yo_fixed' | 'final_root_anchor' | 'fixed_suffix' | 'unknown';
  triggeredStageIds: string[];
  coachUiSoftEkanyeHint?: string; // 예: "слезу → [eᶦ] (TTS 원형 강세 보존)"
  hadGkAssimilation: boolean;
}

export interface SpbJsonCompileResult {
  displayText: string;
  stressedText: string;
  ttsText: string;
  safeRetryText: string;
  chunks: string[];
  lexicalHits: SpbLexicalHit[];
  wordTraces: SpbWordStageTrace[];
  executionOrder: string[];
}

export interface SpbGoldenTestItemResult {
  id: string;
  kind: 'unit' | 'sentence';
  rule: string;
  input: string;
  expectedTts: string;
  actualTts: string;
  expectedStressText?: string;
  actualStressText?: string;
  passed: boolean;
}

export interface SpbGoldenSelfTestReport {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: SpbGoldenTestItemResult[];
}

const COMBINING_ACUTE = '\u0301';
const CYRILLIC_VOWEL_SET = new Set(['а', 'е', 'ё', 'и', 'о', 'у', 'ы', 'э', 'ю', 'я']);
const ENDS_WITH_CONSONANT_OR_SIGN = /[бвгджзйклмнпрстфхцчшщь]$/i;

const CONFIRMED_STRESS_DICT: Record<string, number> =
  spbRulesJson.stage6_antidrift_ekanye_oov_capable.confirmedStressDict;
const CHN_EXCEPTIONS = new Set(
  spbRulesJson.stage4_consonant_norms.chnRetention.moscowSharedExceptions.map((w) =>
    w.toLowerCase(),
  ),
);
const NEVER_HARDEN_EXCEPTIONS = new Set(
  spbRulesJson.stage5_loanword_hard_e_oov_capable.neverHardenExceptions.map((w) =>
    w.toLowerCase(),
  ),
);
const SHCHN_BLOCK_REGEXES = spbRulesJson.antiStressDriftGuards.shchnBlockRegexList.map(
  (p) => new RegExp(p, 'i'),
);
const COACH_SOFT_CONSONANTS = new Set(
  spbRulesJson.stage6_antidrift_ekanye_oov_capable.coachUiOnlySoftEkanyeRulesAtDistance1.prevSoftConsonants,
);
const COACH_SOFT_VOWELS = new Set(
  spbRulesJson.stage6_antidrift_ekanye_oov_capable.coachUiOnlySoftEkanyeRulesAtDistance1.targetVowels,
);
const COACH_PROCLITICS = new Set(
  spbRulesJson.stage6_antidrift_ekanye_oov_capable.coachUiOnlySoftEkanyeRulesAtDistance1.proclitics,
);

/**
 * JSON 정규식 패턴의 \b를 키릴 호환 단어 경계 Lookaround로 안전 변환한다.
 */
function compileCyrillicRegex(pattern: string, flags = 'gi'): RegExp {
  let converted = pattern;
  converted = converted.replace(/^\\b/, '(?<![А-Яа-яЁё])');
  converted = converted.replace(/\\b$/g, '(?![А-Яа-яЁё])');
  converted = converted.replace(/\\b(?=[А-Яа-яЁё(])/g, '(?<![А-Яа-яЁё])');
  converted = converted.replace(/(?<=[А-Яа-яЁё)?+*])\\b/g, '(?![А-Яа-яЁё])');
  return new RegExp(converted, flags);
}

function isCapitalized(word: string): boolean {
  if (!word) return false;
  return word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase();
}

function preserveInitialCase(source: string, target: string): string {
  if (!target) return target;
  return isCapitalized(source) ? target[0].toUpperCase() + target.slice(1) : target;
}

function extractVowelIndices(word: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (CYRILLIC_VOWEL_SET.has(word[i].toLowerCase())) {
      out.push(i);
    }
  }
  return out;
}

function insertCombiningAcute(word: string, vowelCharIdx: number): string {
  if (vowelCharIdx < 0 || vowelCharIdx >= word.length) return word;
  const ch = word[vowelCharIdx];
  if (ch === 'ё' || ch === 'Ё') return word;
  return word.slice(0, vowelCharIdx + 1) + COMBINING_ACUTE + word.slice(vowelCharIdx + 1);
}

/**
 * V2 Anti-Drift 고신뢰 강세 위치 판정기:
 * 1) confirmedStressDict (사전 확정 최우선)
 * 2) yoAlwaysStressed ('ё' 포함어 100% 확정)
 * 3) unambiguousFinalRoots (-ход, -вод, -род, -град, -бург 등 복합어 말미 어근)
 * 4) unambiguousSuffixes (-ация, -ение, -ировать, -овать, -ейший, -изм, -арь, -их, -он, -евр, -ерг)
 * 불확실한 OOV 단어는 null 반환 → 비강세 에까니예 자동 패스(강세이탈 0%)!
 */
export function resolveConfirmedSpbStressIndex(
  cleanLower: string,
  vowelIndices: number[],
): { stressSylIdx: number | null; source: SpbWordStageTrace['stressSource'] } {
  const anchors = spbRulesJson.stage6_antidrift_ekanye_oov_capable.oovAutoStressAnchors;

  // 1) confirmedStressDict
  if (Object.prototype.hasOwnProperty.call(CONFIRMED_STRESS_DICT, cleanLower)) {
    const idx = CONFIRMED_STRESS_DICT[cleanLower];
    if (idx >= 0 && idx < vowelIndices.length) {
      return { stressSylIdx: idx, source: 'confirmed_dict' };
    }
  }

  // 2) yoAlwaysStressed ('ё'는 100% 강세)
  if (anchors.yoAlwaysStressed) {
    const yoPos = cleanLower.indexOf('ё');
    if (yoPos >= 0) {
      const sylIdx = vowelIndices.indexOf(yoPos);
      if (sylIdx >= 0) {
        return { stressSylIdx: sylIdx, source: 'yo_fixed' };
      }
    }
  }

  // 3) unambiguousFinalRoots (-ход, -вод, -град, -бург 등)
  for (const root of anchors.unambiguousFinalRoots) {
    if (cleanLower.length > root.length + 1 && cleanLower.endsWith(root)) {
      const idx = vowelIndices.length - 1;
      if (idx >= 0) {
        return { stressSylIdx: idx, source: 'final_root_anchor' };
      }
    }
  }

  // 4) unambiguousSuffixes (고신뢰 접미사 패턴)
  for (const fx of anchors.unambiguousSuffixes) {
    if (new RegExp(fx.pattern, 'i').test(cleanLower)) {
      const idx = vowelIndices.length - fx.offsetFromEnd;
      if (idx >= 0 && idx < vowelIndices.length) {
        return { stressSylIdx: idx, source: 'fixed_suffix' };
      }
    }
  }

  return { stressSylIdx: null, source: 'unknown' };
}

interface TokenSlot {
  isWord: boolean;
  raw: string;
  baseWord: string;
  baseLower: string;
  text: string;
  stressedWord: string;
  vowelIndices: number[];
  confirmedStressSylIdx: number | null;
  stressSource: SpbWordStageTrace['stressSource'];
  triggeredStageIds: string[];
  coachUiSoftEkanyeHint?: string;
  hadGkAssimilation: boolean;
  isListed: boolean;
  budgetMax: number;
  mutations: number;
  hasHardE: boolean;
  convertedShch: boolean;
  shchnBlocked: boolean;
}

/**
 * stage1_lexical: spbRules.json의 modernPairs(+ 선택적 archaicPairs) 및 격변화 테이블 적용
 */
function runStage1Lexical(
  inputText: string,
  opts: Required<SpbJsonCompileOptions>,
): { text: string; lexicalHits: SpbLexicalHit[] } {
  const preDecoded = spbRulesJson.stage7_tts_safety_sanitizer.decodeHtmlEntitiesFirst
    ? decodeHtmlEntities(inputText)
    : inputText;

  if (!opts.enableLexical) {
    return { text: preDecoded, lexicalHits: [] };
  }

  const { adaptedText, lexicalHits } = adaptMoscowToSpbLexicon(
    preDecoded,
    opts.enableArchaicLexicon,
  );
  let out = adaptedText;
  const stage1 = spbRulesJson.stage1_lexical;
  const pairs = [
    ...stage1.modernPairs,
    ...(opts.enableArchaicLexicon ? stage1.archaicPairs : []),
  ];

  for (const pair of pairs) {
    if (pair.match.includes('подъезд')) continue;
    const rx = compileCyrillicRegex(pair.match, 'gi');
    if (rx.test(out)) {
      rx.lastIndex = 0;
      out = out.replace(rx, (m) => preserveInitialCase(m, pair.replace));
    }
  }
  return { text: out, lexicalHits };
}

/**
 * stage2_shchn_pre_rule (Guard 5):
 * - (бес|не)по?мощн 부정·파생형은 강세 보호를 위해 원형 유지(Stage 3 щ→шч에서도 보호)
 * - 직전 모음에 강세가 붙는 어형(помо́щник, мо́щный, су́щность 등)만 щн→шн 적용
 */
function runStage2ShchnPreRule(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableShchnPreRule) return;
  const rules = spbRulesJson.stage2_shchn_pre_rule.rules;

  for (const tok of tokens) {
    if (!tok.isWord || tok.vowelIndices.length === 0) continue;
    if (!/щн/i.test(tok.text)) continue;

    const blockedByRegex = SHCHN_BLOCK_REGEXES.some((rx) => rx.test(tok.baseLower));
    const shchnPos = tok.baseLower.indexOf('щн');
    const prevVowelSyl = tok.vowelIndices.filter((v) => v < shchnPos).length - 1;
    const stressAdjacentOk =
      tok.confirmedStressSylIdx === null
        ? tok.vowelIndices.length <= 3
        : tok.confirmedStressSylIdx === prevVowelSyl;

    if (blockedByRegex || !stressAdjacentOk) {
      tok.shchnBlocked = true;
      tok.triggeredStageIds.push('stage2_shchn_protected');
      continue;
    }

    if (tok.mutations >= tok.budgetMax) continue;

    for (const r of rules) {
      const rx = compileCyrillicRegex(r.pattern, r.flags);
      if (rx.test(tok.text)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
        tok.mutations += 1;
        tok.triggeredStageIds.push('stage2_shchn_pre_rule');
      }
    }
  }
}

/**
 * stage3_affricate_shch:
 * - OOV 강세 불변 자음 규칙: (сч|зч|жч) → шч, щ → шч
 * - Guard 5 연동: shchnBlocked 단어(беспомощный, немощный)의 보호된 щн은 변형 금지!
 */
function runStage3AffricateShch(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableShchAffricate) return;
  const rules = spbRulesJson.stage3_affricate_shch.rules;

  for (const tok of tokens) {
    if (!tok.isWord || tok.vowelIndices.length === 0) continue;
    if (tok.mutations >= tok.budgetMax) continue;
    if (!/(щ|сч|зч|жч)/i.test(tok.text)) continue;

    let changed = false;
    for (const r of rules) {
      // Guard 5 연동: 보호된 щн(беспомощный/немощный)은 Stage 3에서도 щ→шч로 깨뜨리지 않음
      const effectivePattern =
        tok.shchnBlocked && r.pattern === 'щ' ? 'щ(?!н)' : r.pattern;
      const rx = compileCyrillicRegex(effectivePattern, r.flags);
      if (rx.test(tok.text)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
        changed = true;
      }
    }
    if (changed) {
      tok.convertedShch = true;
      tok.mutations += 1;
      tok.triggeredStageIds.push('stage3_affricate_shch');
    }
  }
}

/**
 * stage4_consonant_norms (Guard 4 + OOV 자음 규범):
 * - 2음절 어말 -жи 보호(вожжи, дрожжи 변형 금지), 3음절 이상만 ^сжи→жжы / жи(е|х|м|ми)$→жы$1
 * - зж→жж (minSyllables: 2), ^дождь$→дошть, ^легка$/^мягка$→лекка/мякка
 * - 모든 OOV 단어 포함 чн→ч-н (moscowSharedExceptions 제외)
 * - 선택 옵션 1920s что→ч-то
 */
function runStage4ConsonantNorms(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  const stage4 = spbRulesJson.stage4_consonant_norms;

  for (const tok of tokens) {
    if (!tok.isWord || tok.vowelIndices.length === 0) continue;
    const sylCount = tok.vowelIndices.length;

    if (opts.enableHardZhzAndZhi) {
      for (const r of stage4.hardGeminateZh) {
        if (tok.mutations >= tok.budgetMax) break;
        if (sylCount < r.minSyllables) continue;
        const rx = new RegExp(r.pattern, r.flags);
        if (rx.test(tok.text)) {
          rx.lastIndex = 0;
          tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
          tok.mutations += 1;
          tok.triggeredStageIds.push(`stage4:${r.id}`);
        }
      }
    }

    for (const r of stage4.dozhdRetention) {
      const rx = new RegExp(r.pattern, r.flags);
      if (rx.test(tok.baseLower)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.baseLower.replace(rx, r.replace));
        tok.mutations += 1;
        tok.triggeredStageIds.push('stage4_dozhd_retention');
      }
    }

    for (const r of stage4.gkAssimilation) {
      const rx = new RegExp(r.pattern, r.flags);
      if (rx.test(tok.baseLower)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.baseLower.replace(rx, r.replace));
        tok.hadGkAssimilation = true;
        tok.mutations += 1;
        tok.triggeredStageIds.push('stage4_gk_assimilation');
      }
    }

    if (
      opts.enableChnPreservation &&
      stage4.chnRetention.enabled &&
      !CHN_EXCEPTIONS.has(tok.baseLower) &&
      tok.mutations < tok.budgetMax
    ) {
      const chnRx = new RegExp(stage4.chnRetention.pattern, 'gi');
      if (chnRx.test(tok.text)) {
        chnRx.lastIndex = 0;
        tok.text = preserveInitialCase(
          tok.baseWord,
          tok.text.replace(chnRx, stage4.chnRetention.replace),
        );
        tok.mutations += 1;
        tok.triggeredStageIds.push('stage4_chn_retention');
      }
    }

    if (opts.enableClassicalChto && tok.mutations < tok.budgetMax) {
      for (const r of stage4.classic1920sChto.rules) {
        const rx = new RegExp(r.pattern, r.flags);
        if (rx.test(tok.baseLower)) {
          rx.lastIndex = 0;
          tok.text = preserveInitialCase(tok.baseWord, tok.baseLower.replace(rx, r.replace));
          tok.mutations += 1;
          tok.triggeredStageIds.push('stage4_classic_chto');
        }
      }
    }
  }
}

/**
 * stage5_loanword_hard_e_oov_capable:
 * - ^если$ → эсли
 * - OOV 강세 고정 외래어 접미사 (-тет, -мент, -тент, -пресс, -гресс, -сейн, -зей, -тер)
 * - stemWhitelist 어간 경음화 (neverHardenExceptions 보호 + 단어당 э 1개 상한)
 */
function runStage5LoanwordHardE(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  const stage5 = spbRulesJson.stage5_loanword_hard_e_oov_capable;

  for (const tok of tokens) {
    if (!tok.isWord || tok.vowelIndices.length === 0) continue;
    if (tok.hasHardE || tok.mutations >= tok.budgetMax) continue;

    let appliedInitialJ = false;
    for (const r of stage5.initialJDrop) {
      const rx = new RegExp(r.match, 'i');
      if (rx.test(tok.baseLower)) {
        tok.text = preserveInitialCase(tok.baseWord, r.replace);
        tok.hasHardE = true;
        tok.mutations += 1;
        tok.triggeredStageIds.push('stage5_initial_j_drop');
        appliedInitialJ = true;
        break;
      }
    }
    if (appliedInitialJ) continue;

    if (!opts.enableHardForeignE) continue;
    if (NEVER_HARDEN_EXCEPTIONS.has(tok.baseLower)) continue;

    // 5-A) OOV 자동 외래어 강세 고정 접미사
    let matchedLoan = false;
    for (const sr of stage5.oovStressedLoanwordSuffixRules) {
      if (tok.baseLower.length >= sr.minLen) {
        const rx = new RegExp(sr.pattern, 'i');
        if (rx.test(tok.text)) {
          tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, sr.replace));
          tok.hasHardE = true;
          tok.mutations += 1;
          tok.triggeredStageIds.push(`stage5_oov_suffix:${sr.id}`);
          matchedLoan = true;
          break;
        }
      }
    }
    if (matchedLoan) continue;

    // 5-B) 화이트리스트 어간
    for (const entry of stage5.stemWhitelist) {
      if (tok.baseLower.startsWith(entry.stem)) {
        const replaced = entry.replace + tok.text.slice(entry.stem.length);
        tok.text = preserveInitialCase(tok.baseWord, replaced);
        tok.hasHardE = true;
        tok.mutations += 1;
        tok.triggeredStageIds.push(`stage5_loanword:${entry.stem}`);
        break;
      }
    }
  }
}

/**
 * stage6_antidrift_ekanye_oov_capable:
 * - Guard 1 (banSoftSignE): TTS에서는 'ьэ' 전면 금지! 단, 코치 UI·IPA용 [eᶦ] 교육 배지는 100% 보존!
 * - Guard 2 (banGlideAfterSign): ъ/ь 뒤 'йэ' 전면 금지 (объезжая → объежжая)
 * - Guard 3 (unstressedESafetyGate):
 *   ① 폐음절 어말(자음/ь/й 종결) 또는 ё 포함어에서만 발동
 *   ② 2음절 개음절 어말(ё 미포함: жене, цене, ядро) 차단
 *   ③ щ→шч에서 생성된 шч 뒤 е 중첩 차단 (щеке → шчеке)
 *   ④ 단어당 э 최대 1개 제한 (hasHardE이면 추가 금지 — цемент → цемэнт)
 */
function runStage6AntiDriftEkanye(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableEkanye) return;
  const guards = spbRulesJson.antiStressDriftGuards;
  const ipaSymbol =
    spbRulesJson.stage6_antidrift_ekanye_oov_capable.coachUiOnlySoftEkanyeRulesAtDistance1.ipaSymbol;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.isWord || tok.hadGkAssimilation || tok.vowelIndices.length === 0) continue;

    // 6-A) 전접어(не/без) 코치 UI 전용 교육 배지 기록 (TTS는 강세이탈 방지를 위해 원형 보존!)
    if (guards.keepFullEkanyeInCoachUi && COACH_PROCLITICS.has(tok.baseLower)) {
      let nextWord: TokenSlot | null = null;
      for (let j = i + 1; j < tokens.length; j++) {
        if (tokens[j].isWord) {
          nextWord = tokens[j];
          break;
        }
        if (/[,.!?;:—–]/.test(tokens[j].raw)) break;
      }
      if (nextWord && nextWord.confirmedStressSylIdx === 0) {
        tok.coachUiSoftEkanyeHint = `${tok.baseWord} → ${ipaSymbol} (코치 발음 · TTS 원형 보호)`;
        tok.triggeredStageIds.push('stage6_coach_ui_proclitic_ekanye');
      }
      continue;
    }

    const stressSyl = tok.confirmedStressSylIdx;
    if (stressSyl === null || stressSyl < 1) continue;

    const sylCount = tok.vowelIndices.length;
    const preTonicSylIdx = stressSyl - 1;
    const outVowels = extractVowelIndices(tok.text);
    const vPos = outVowels[preTonicSylIdx];
    if (vPos === undefined || vPos < 0 || vPos >= tok.text.length) continue;

    const vChar = tok.text[vPos].toLowerCase();
    const prevChar = vPos > 0 ? tok.text[vPos - 1].toLowerCase() : '';
    const prev2Char = vPos > 1 ? tok.text[vPos - 2].toLowerCase() : '';

    // 이까니예 분리 보호: 제1 강세전 и 절대 불변
    if (vChar === 'и') {
      tok.triggeredStageIds.push('stage6_guard_vowel_i');
      continue;
    }

    // 코치 UI 전용 연자음 뒤 제1 강세전 [eᶦ] 교육 표기 (TTS에서는 Guard 1 banSoftSignE로 원형 유지!)
    if (
      guards.keepFullEkanyeInCoachUi &&
      COACH_SOFT_CONSONANTS.has(prevChar) &&
      COACH_SOFT_VOWELS.has(vChar)
    ) {
      tok.coachUiSoftEkanyeHint = `${prevChar}${vChar} → ${ipaSymbol} (제1 강세전 연자음 에까니예 · TTS 원형 강세 보존)`;
      tok.triggeredStageIds.push('stage6_coach_ui_soft_ekanye');
      continue;
    }

    // Guard 2: ъ/ь 직후 йэ 금지
    if (guards.banGlideAfterSign && (prevChar === 'ъ' || prevChar === 'ь')) {
      continue;
    }

    // Guard 3: 폐음절 어말 또는 ё 포함어 필수 + 2음절 개음절 어말(ё 미포함) 차단 + 단어당 э 최대 1개
    const hasClosedOrYo =
      ENDS_WITH_CONSONANT_OR_SIGN.test(tok.baseLower) || tok.baseLower.includes('ё');
    const isTwoSylOpenFinalWithoutYo = sylCount === 2 && !hasClosedOrYo;

    if (tok.hasHardE || tok.mutations >= tok.budgetMax) continue;
    if (guards.requireClosedFinalOrYoForUnstressedE && !hasClosedOrYo) continue;
    if (guards.forbidUnstressedEOnTwoSyllableOpenFinal && isTwoSylOpenFinalWithoutYo) continue;

    // (A) 어두 е-/я- → йэ (vPos === 0, 폐음절 또는 ё 앵커 충족 시)
    if (vPos === 0 && (vChar === 'е' || vChar === 'я')) {
      tok.text = preserveInitialCase(tok.baseWord, 'йэ' + tok.text.slice(1));
      tok.hasHardE = true;
      tok.mutations += 1;
      tok.triggeredStageIds.push('stage6:word_initial_e_or_ya');
      continue;
    }

    // (B) 경음(ж/ш/ц) 또는 단독 ч + е → э (щ→шч에서 온 шч 뒤에는 절대 금지!)
    if (
      vChar === 'е' &&
      (prevChar === 'ж' || prevChar === 'ш' || prevChar === 'ц' || prevChar === 'ч') &&
      !(guards.forbidShchPlusEInSameSyllable && ((prevChar === 'ч' && prev2Char === 'ш') || tok.convertedShch))
    ) {
      tok.text = preserveInitialCase(
        tok.baseWord,
        tok.text.slice(0, vPos) + 'э' + tok.text.slice(vPos + 1),
      );
      tok.hasHardE = true;
      tok.mutations += 1;
      tok.triggeredStageIds.push('stage6:hard_sibilant_or_ch_plus_e');
    }
  }
}

/**
 * stage7_tts_safety_sanitizer:
 * - decodeHtmlEntitiesFirst: HTML 엔티티(&#39; 등) 1순위 복원
 * - stripCombiningAcute: 결합 강세(\u0301) 무조건 제거
 * - replaceEmDashWithComma: em-dash('—') / en-dash('–')를 ', '로 안전 치환
 * - allowedCharRegex: 허용 문자 외 비정상 기호 제거 + 중복 공백 정리
 */
export function runStage7TtsSafetySanitizer(text: string): string {
  const stage7 = spbRulesJson.stage7_tts_safety_sanitizer;
  let out = stage7.decodeHtmlEntitiesFirst ? decodeHtmlEntities(text) : text;
  if (stage7.stripCombiningAcute) {
    out = out.replace(/\u0301/g, '');
  }
  if (stage7.replaceEmDashWithComma) {
    out = out.replace(/\s*[—–]\s*/g, ', ');
  }
  if (stage7.allowedCharRegex) {
    const stripRx = new RegExp(stage7.allowedCharRegex, 'g');
    out = out.replace(stripRx, '');
  }
  out = out.replace(/\s+([.,!?;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return out;
}

/**
 * 2차 재시도용 내부 하이픈 제거 + stage7 정화 문자열 생성
 */
export function buildSpbStage2RetryText(ttsText: string): string {
  return runStage7TtsSafetySanitizer(
    ttsText
      .replace(/ч-н/gi, (m) => (m[0] === 'Ч' ? 'Чн' : 'чн'))
      .replace(/ч-то/gi, (m) => (m[0] === 'Ч' ? 'Что' : 'что')),
  );
}

/**
 * 85자(voiceProfile.maxChunkChars) 초과 장문을 문장 단위로 안전 분할
 */
export function chunkSpbTextForTts(
  text: string,
  maxChunkChars = spbRulesJson.voiceProfile.maxChunkChars,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChunkChars) return [clean];

  const matches = clean.match(/[^.!?]+(?:[.!?]+|$)/g);
  if (!matches || matches.length <= 1) return [clean];
  return matches.map((s) => s.trim()).filter(Boolean);
}

export interface Spb3StageTtsExecutionParams {
  ttsText: string;
  displayText: string;
  synthesizeAndPlay: (chunkText: string) => Promise<void>;
  onToast?: (message: string) => void;
}

/**
 * stage7_tts_safety_sanitizer.retryDegradationPlan 3단 복구 실행기
 */
export async function executeSpbTts3StageDegradation(
  params: Spb3StageTtsExecutionParams,
): Promise<{ usedFallback: boolean; chunksPlayed: number }> {
  const plan: ReadonlyArray<{
    attempt: number;
    action: string;
    timeoutMs?: number;
    backoffMs?: number;
  }> = spbRulesJson.stage7_tts_safety_sanitizer.retryDegradationPlan;
  const attempt1Timeout = plan[0]?.timeoutMs ?? 2500;
  const attempt2Backoff = plan[1]?.backoffMs ?? 300;
  const p2gChunks = chunkSpbTextForTts(params.ttsText);
  const displayChunks = chunkSpbTextForTts(runStage7TtsSafetySanitizer(params.displayText));

  const raceWithTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`SPb TTS timeout (${ms}ms)`)), ms);
      p.then(
        (v) => {
          clearTimeout(t);
          resolve(v);
        },
        (e) => {
          clearTimeout(t);
          reject(e);
        },
      );
    });

  let usedFallback = false;
  let chunksPlayed = 0;

  for (let i = 0; i < p2gChunks.length; i++) {
    const chunkP2g = p2gChunks[i];
    const chunkDisplay = displayChunks[i] ?? displayChunks[0] ?? chunkP2g;

    try {
      await raceWithTimeout(params.synthesizeAndPlay(chunkP2g), attempt1Timeout);
      chunksPlayed += 1;
      continue;
    } catch {
      await new Promise((r) => setTimeout(r, attempt2Backoff));
      const hyphenStripped = buildSpbStage2RetryText(chunkP2g);
      try {
        await params.synthesizeAndPlay(hyphenStripped);
        chunksPlayed += 1;
        continue;
      } catch {
        usedFallback = true;
        params.onToast?.('B07 안전 모드로 발화했습니다');
        await params.synthesizeAndPlay(chunkDisplay);
        chunksPlayed += 1;
      }
    }
  }

  return { usedFallback, chunksPlayed };
}

/**
 * 단일 단어 Anti-Drift 컴파일 순수 함수 (6대 강세이탈 방지 가드 집행)
 */
export function compileSingleWordAntiDrift(rawWord: string, classicChto = false): string {
  return compileSpbP2g(rawWord, {
    enableLexical: false,
    enableClassicalChto: classicChto,
  }).ttsText;
}

/**
 * B07 SPb V2 Anti-Drift JSON 규칙 기반 7단계 순수 컴파일 함수 (executionOrder 엄격 준수)
 */
export function compileSpbP2g(
  text: string,
  options: SpbJsonCompileOptions = {},
): SpbJsonCompileResult {
  const opts: Required<SpbJsonCompileOptions> = {
    enableLexical: options.enableLexical ?? true,
    enableArchaicLexicon:
      options.enableArchaicLexicon ?? spbRulesJson.stage1_lexical.optionalArchaicToggle,
    enableShchnPreRule: options.enableShchnPreRule ?? true,
    enableShchAffricate: options.enableShchAffricate ?? true,
    enableHardZhzAndZhi: options.enableHardZhzAndZhi ?? true,
    enableChnPreservation:
      options.enableChnPreservation ?? spbRulesJson.stage4_consonant_norms.chnRetention.enabled,
    enableClassicalChto:
      options.enableClassicalChto ??
      spbRulesJson.stage4_consonant_norms.classic1920sChto.enabledByDefault,
    enableHardForeignE: options.enableHardForeignE ?? true,
    enableEkanye: options.enableEkanye ?? true,
  };

  const budgetCfg = spbRulesJson.antiStressDriftGuards.oovMutationBudget;
  let displayText = text;
  let lexicalHits: SpbLexicalHit[] = [];
  let tokens: TokenSlot[] = [];
  let finalTtsText = '';

  const initTokensFromDisplay = (source: string): TokenSlot[] => {
    const rawParts = source.match(/[А-Яа-яЁё\u0301]+|[^А-Яа-яЁё\u0301]+/g) ?? [];
    return rawParts.map((part) => {
      const isWord = /[А-Яа-яЁё]/.test(part);
      if (!isWord) {
        return {
          isWord: false,
          raw: part,
          baseWord: part,
          baseLower: part.toLowerCase(),
          text: part,
          stressedWord: part,
          vowelIndices: [],
          confirmedStressSylIdx: null,
          stressSource: 'unknown',
          triggeredStageIds: [],
          hadGkAssimilation: false,
          isListed: false,
          budgetMax: 0,
          mutations: 0,
          hasHardE: false,
          convertedShch: false,
          shchnBlocked: false,
        };
      }
      const baseWord = part.replace(/\u0301/g, '');
      const baseLower = baseWord.toLowerCase();
      const vowelIndices = extractVowelIndices(baseWord);
      const { stressSylIdx, source: stressSource } = resolveConfirmedSpbStressIndex(
        baseLower,
        vowelIndices,
      );
      const stressedWord =
        stressSylIdx !== null
          ? insertCombiningAcute(baseWord, vowelIndices[stressSylIdx])
          : baseWord;

      const isListed = Object.prototype.hasOwnProperty.call(CONFIRMED_STRESS_DICT, baseLower);
      const budgetMax = isListed
        ? 99
        : baseLower.length <= budgetCfg.shortWordMaxLen
          ? budgetCfg.shortWordMaxMutations
          : budgetCfg.longWordMaxMutations;

      return {
        isWord: true,
        raw: part,
        baseWord,
        baseLower,
        text: baseWord,
        stressedWord,
        vowelIndices,
        confirmedStressSylIdx: stressSylIdx,
        stressSource,
        triggeredStageIds: [],
        hadGkAssimilation: false,
        isListed,
        budgetMax,
        mutations: 0,
        hasHardE: /э/i.test(baseWord),
        convertedShch: false,
        shchnBlocked: false,
      };
    });
  };

  // spbRules.json의 executionOrder 7단계 순서 그대로 실행!
  for (const stageName of spbRulesJson.executionOrder) {
    switch (stageName) {
      case 'stage1_lexical': {
        const s1 = runStage1Lexical(text, opts);
        displayText = s1.text;
        lexicalHits = s1.lexicalHits;
        tokens = initTokensFromDisplay(displayText);
        break;
      }
      case 'stage2_shchn_pre_rule':
        runStage2ShchnPreRule(tokens, opts);
        break;
      case 'stage3_affricate_shch':
        runStage3AffricateShch(tokens, opts);
        break;
      case 'stage4_consonant_norms':
        runStage4ConsonantNorms(tokens, opts);
        break;
      case 'stage5_loanword_hard_e_oov_capable':
        runStage5LoanwordHardE(tokens, opts);
        break;
      case 'stage6_antidrift_ekanye_oov_capable':
        runStage6AntiDriftEkanye(tokens, opts);
        break;
      case 'stage7_tts_safety_sanitizer':
        finalTtsText = runStage7TtsSafetySanitizer(tokens.map((t) => t.text).join(''));
        break;
    }
  }

  const stressedText = tokens.map((t) => (t.isWord ? t.stressedWord : t.raw)).join('');
  const wordTraces: SpbWordStageTrace[] = tokens
    .filter((t) => t.isWord)
    .map((t) => ({
      baseWord: t.baseWord,
      baseLower: t.baseLower,
      stressedWord: t.stressedWord,
      finalTtsWord: runStage7TtsSafetySanitizer(t.text),
      vowelIndices: t.vowelIndices,
      confirmedStressSylIdx: t.confirmedStressSylIdx,
      stressSource: t.stressSource,
      triggeredStageIds: t.triggeredStageIds,
      coachUiSoftEkanyeHint: t.coachUiSoftEkanyeHint,
      hadGkAssimilation: t.hadGkAssimilation,
    }));

  return {
    displayText: displayText.replace(/\u0301/g, ''),
    stressedText,
    ttsText: finalTtsText,
    safeRetryText: buildSpbStage2RetryText(finalTtsText),
    chunks: chunkSpbTextForTts(finalTtsText),
    lexicalHits,
    wordTraces,
    executionOrder: [...spbRulesJson.executionOrder],
  };
}

/**
 * spbGoldenTests.json(V2 Anti-Drift)의 단위 테스트 24건(T01~T24) + 문장 통합 테스트 2건(S01~S02)
 * 총 26건 전수 100% 일치 자가검증 함수
 */
export function runSpbGoldenSelfTest(): SpbGoldenSelfTestReport {
  const results: SpbGoldenTestItemResult[] = [];

  const unitTests: ReadonlyArray<{
    id: string;
    category: string;
    input: string;
    expectedTts: string;
    note?: string;
  }> = spbGoldenTestsJson.unitTests;

  for (const tc of unitTests) {
    const compiled = compileSpbP2g(tc.input);
    const passed = compiled.ttsText === tc.expectedTts;
    results.push({
      id: tc.id,
      kind: 'unit',
      rule: tc.category,
      input: tc.input,
      expectedTts: tc.expectedTts,
      actualTts: compiled.ttsText,
      passed,
    });
  }

  const sentenceTests: ReadonlyArray<{
    id: string;
    displayText: string;
    expectedStressText?: string;
    expectedTts: string;
  }> = spbGoldenTestsJson.sentenceIntegrationTests;

  for (const sc of sentenceTests) {
    const compiled = compileSpbP2g(sc.displayText);
    const ttsOk = compiled.ttsText === sc.expectedTts;
    const stressOk = sc.expectedStressText
      ? compiled.stressedText === sc.expectedStressText
      : true;
    results.push({
      id: sc.id,
      kind: 'sentence',
      rule: '문장 통합 검증 (Anti-Drift V2)',
      input: sc.displayText,
      expectedTts: sc.expectedTts,
      actualTts: compiled.ttsText,
      expectedStressText: sc.expectedStressText,
      actualStressText: compiled.stressedText,
      passed: ttsOk && stressOk,
    });
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;

  return {
    suiteName: spbGoldenTestsJson.suiteName,
    total: results.length,
    passedCount,
    failedCount,
    allPassed: failedCount === 0,
    results,
  };
}

export { spbRulesJson as SPB_RULES_V1, spbRulesJson as SPB_RULES_V2, spbGoldenTestsJson as SPB_GOLDEN_TESTS_V1, spbGoldenTestsJson as SPB_GOLDEN_TESTS_V2 };
