// MDSMEDICINE · 쥐룡기어 V1.02 — B07 4단계 에까니예 컴파일러(V4 귀족극강 👑 신설) + 7.5s 워치독/쉼표 서브분할 JSON 엔진
// - 모든 음운 규칙은 src/engines/spb/spbRules.json (schemaVersion: 4.0.0-aristocrat-soft-e)의 executionOrder 7단계 순서대로 실행
// - 4단계 에까니예 토글:
//   1) standard: 안전 자음·외래어·경음 에까니예
//   2) enhanced (기본 활성 ★): 음절응집 직결 э (Сэйчас, вэсьма, слэзу, нэ спал)
//   3) ultra_classic: 2음절 개음절(река→рэка, жена→жэна)까지 직결 э 개방
//   4) aristocrat_soft_e (신설 👑): 고유어 연자음 제1 강세전 전체 ьэ 발현 + 전접어 ньэ/бьэз + 유럽 외래어 경음 э 이원화

import spbRulesJson from './spbRules.json';
import spbGoldenTestsJson from './spbGoldenTests.json';
import { adaptMoscowToSpbLexicon, type SpbLexicalHit } from './spbLexicalInflectionAdapter';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';
import {
  enforceUniversalStressCoverage,
  formatWordWithAcuteStress,
  resolveUniversalRussianStressIndex,
  sanitizeForEdgeTtsFirewall5,
} from './spbUniversalStressCompiler';
import { applyLoanwordPartialOkanyeToWord } from './spbOkanyeEngine';

export type EkanyeBoostLevel =
  | 'standard'
  | 'enhanced'
  | 'ultra_classic'
  | 'aristocrat_soft_e'
  | 'living_spb_hyper_max'
  | 'spb_alive_2_ice';

export interface SpbJsonCompileOptions {
  enableLexical?: boolean;        // stage1_lexical (기본 true)
  enableArchaicLexicon?: boolean; // stage1_lexical.archaicPairs (기본 false)
  enableShchnPreRule?: boolean;   // stage2_shchn_pre_rule (기본 true)
  enableShchAffricate?: boolean;  // stage3_affricate_shch (기본 true)
  enableHardZhzAndZhi?: boolean;  // stage4_consonant_norms.hardGeminateZh (기본 true)
  enableChnPreservation?: boolean;// stage4_consonant_norms.chnRetention (기본 true)
  enableClassicalChto?: boolean;  // stage4_consonant_norms.classic1920sChto (기본 false)
  enableHardForeignE?: boolean;       // stage5_loanword_hard_e_oov_capable (기본 true)
  enableUltraLoanwordOkanye?: boolean;// V1.04 ultra_classic 전용 외래어 о 보존 (기본 true)
  enableEkanye?: boolean;             // stage6_four_tier_ekanye_compiler (기본 true)
  ekanyeBoostLevel?: EkanyeBoostLevel;// 기본 'enhanced' (표준/강화★/극강/모든 ьэ 귀족극강👑)
}

export interface SpbWordStageTrace {
  baseWord: string;
  baseLower: string;
  stressedWord: string;
  finalTtsWord: string;
  vowelIndices: number[];
  confirmedStressSylIdx: number | null;
  stressSource:
    | 'confirmed_dict'
    | 'yo_fixed'
    | 'final_root_anchor'
    | 'fixed_suffix'
    | 'morphological_rule'
    | 'oov_statistical_fallback'
    | 'monosyllable'
    | 'unknown';
  triggeredStageIds: string[];
  coachUiSoftEkanyeHint?: string;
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
  boostLevel: EkanyeBoostLevel;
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

const STAGE6 = spbRulesJson.stage6_four_tier_ekanye_compiler;
const BOOST_CFG = spbRulesJson.ekanyeBoostConfig;
const ARISTOCRAT_RULES = BOOST_CFG.aristocratModeRules;
const CONFIRMED_STRESS_DICT: Record<string, number> = STAGE6.confirmedStressDict;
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
const SHCHN_BLOCK_REGEXES = spbRulesJson.stage2_shchn_pre_rule.shchnBlockRegexList.map(
  (p) => new RegExp(p, 'i'),
);
const SOFT_CONSONANTS = new Set(STAGE6.softConsonants);
const HARD_SIBILANTS_AND_CH = new Set(STAGE6.hardSibilantsAndCh);
const CONFIRMED_BOOST_SAFE_TWO_SYLLABLES = new Set(
  STAGE6.confirmedBoostSafeTwoSyllables.map((w) => w.toLowerCase()),
);
// [V1.04 Bug 5 해결] всегда 계열 연음 누락(всэгда) 원천 차단 — 극강·강화·귀족극강 모두 всьэгда 보존
const ALWAYS_SOFT_EKANYE_WORDS: Record<string, string> = {
  всегда: 'всьэгда',
  навсегда: 'навсьэгда',
  завсегда: 'завсьэгда',
};
// [V1.04 Bug 5 해결] 강화(enhanced ★) 모드 전용 핵심 상트페테르부르크 에까니예 어휘 차별화
// (표준 모드와 명확히 구별되며 0.97x 재생 속도와 결합)
const ENHANCED_CORE_EKANYE_WORDS: Record<string, string> = {
  всегда: 'всьэгда',
  навсегда: 'навсьэгда',
  завсегда: 'завсьэгда',
  весна: 'вьэсна',
  весной: 'вьэсной',
  весною: 'вьэсною',
  река: 'рьэка',
  реки: 'рьэки',
  земля: 'зьэмля',
  земли: 'зьэмли',
  тепло: 'тьэпло',
  леса: 'льэса',
  сегодня: 'сьэгодня',
  теперь: 'тьэперь',
  весьма: 'вьэсьма',
  сейчас: 'сьэйчас',
  стена: 'стьэна',
  слеза: 'сльэза',
  слезу: 'сльэзу',
  беда: 'бьэда',
  мечта: 'мьэчта',
  песок: 'пьэсок',
  неделя: 'ньэделя',
};
const ENHANCED_PROCLITIC_MAP: Record<string, string> = ARISTOCRAT_RULES.enhancedProcliticMap;
const ARISTOCRAT_PROCLITIC_MAP: Record<string, string> = ARISTOCRAT_RULES.aristocratProcliticMap;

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

export function resolveConfirmedSpbStressIndex(
  cleanLower: string,
  vowelIndices: number[],
): { stressSylIdx: number | null; source: SpbWordStageTrace['stressSource'] } {
  const universal = resolveUniversalRussianStressIndex(cleanLower);
  if (universal.stressSylIdx >= 0 && universal.stressSylIdx < vowelIndices.length) {
    const mappedSource: SpbWordStageTrace['stressSource'] =
      universal.source === 'non_vowel' ? 'unknown' : universal.source;
    return { stressSylIdx: universal.stressSylIdx, source: mappedSource };
  }
  if (universal.stressSylIdx >= 0 && universal.vowelIndices.length > 0) {
    return {
      stressSylIdx: Math.min(universal.stressSylIdx, Math.max(0, vowelIndices.length - 1)),
      source: universal.source === 'non_vowel' ? 'unknown' : universal.source,
    };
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
  hasHardE: boolean;
  convertedShch: boolean;
  shchnBlocked: boolean;
}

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

    for (const r of rules) {
      const rx = compileCyrillicRegex(r.pattern, r.flags);
      if (rx.test(tok.text)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
        tok.triggeredStageIds.push('stage2_shchn_pre_rule');
      }
    }
  }
}

function runStage3AffricateShch(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableShchAffricate) return;
  const rules = spbRulesJson.stage3_affricate_shch.rules;

  for (const tok of tokens) {
    if (!tok.isWord || tok.vowelIndices.length === 0) continue;
    if (!/(щ|сч|зч|жч)/i.test(tok.text)) continue;

    let changed = false;
    for (const r of rules) {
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
      tok.triggeredStageIds.push('stage3_affricate_shch');
    }
  }
}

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
        if (sylCount < r.minSyllables) continue;
        const rx = new RegExp(r.pattern, r.flags);
        if (rx.test(tok.text)) {
          rx.lastIndex = 0;
          tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
          tok.triggeredStageIds.push(`stage4:${r.id}`);
        }
      }
    }

    for (const r of stage4.dozhdRetention) {
      const rx = new RegExp(r.pattern, r.flags);
      if (rx.test(tok.baseLower)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.baseLower.replace(rx, r.replace));
        tok.triggeredStageIds.push('stage4_dozhd_retention');
      }
    }

    for (const r of stage4.gkAssimilation) {
      const rx = new RegExp(r.pattern, r.flags);
      if (rx.test(tok.baseLower)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.baseLower.replace(rx, r.replace));
        tok.hadGkAssimilation = true;
        tok.triggeredStageIds.push('stage4_gk_assimilation');
      }
    }

    if (
      opts.enableChnPreservation &&
      stage4.chnRetention.enabled &&
      !CHN_EXCEPTIONS.has(tok.baseLower)
    ) {
      const chnRx = new RegExp(stage4.chnRetention.pattern, 'gi');
      if (chnRx.test(tok.text)) {
        chnRx.lastIndex = 0;
        tok.text = preserveInitialCase(
          tok.baseWord,
          tok.text.replace(chnRx, stage4.chnRetention.replace),
        );
        tok.triggeredStageIds.push('stage4_chn_retention');
      }
    }

    if (opts.enableClassicalChto) {
      for (const r of stage4.classic1920sChto.rules) {
        const rx = new RegExp(r.pattern, r.flags);
        if (rx.test(tok.baseLower)) {
          rx.lastIndex = 0;
          tok.text = preserveInitialCase(tok.baseWord, tok.baseLower.replace(rx, r.replace));
          tok.triggeredStageIds.push('stage4_classic_chto');
        }
      }
    }
  }
}

function runStage5LoanwordHardE(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  const stage5 = spbRulesJson.stage5_loanword_hard_e_oov_capable;

  for (const tok of tokens) {
    if (!tok.isWord || tok.vowelIndices.length === 0) continue;
    if (tok.hasHardE) continue;

    let appliedInitialJ = false;
    for (const r of stage5.initialJDrop) {
      const rx = new RegExp(r.match, 'i');
      if (rx.test(tok.baseLower)) {
        tok.text = preserveInitialCase(tok.baseWord, r.replace);
        tok.hasHardE = true;
        tok.triggeredStageIds.push('stage5_initial_j_drop');
        appliedInitialJ = true;
        break;
      }
    }
    if (appliedInitialJ) continue;

    if (!opts.enableHardForeignE) continue;
    if (NEVER_HARDEN_EXCEPTIONS.has(tok.baseLower)) continue;

    let matchedLoan = false;
    for (const sr of stage5.oovStressedLoanwordSuffixRules) {
      if (tok.baseLower.length >= sr.minLen) {
        const rx = new RegExp(sr.pattern, 'i');
        if (rx.test(tok.text)) {
          tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, sr.replace));
          tok.hasHardE = true;
          tok.triggeredStageIds.push(`stage5_oov_suffix:${sr.id}`);
          matchedLoan = true;
          break;
        }
      }
    }
    if (matchedLoan) continue;

    for (const entry of stage5.stemWhitelist) {
      if (tok.baseLower.startsWith(entry.stem)) {
        const replaced = entry.replace + tok.text.slice(entry.stem.length);
        tok.text = preserveInitialCase(tok.baseWord, replaced);
        tok.hasHardE = true;
        tok.triggeredStageIds.push(`stage5_loanword:${entry.stem}`);
        break;
      }
    }
  }
}

/**
 * stage6_four_tier_ekanye_compiler (V4 4단계 에까니예 컴파일러):
 * - 'standard': 어두 йэ + 경음/단독ч 뒤 э만 적용, 연자음·전접어는 코치 [eᶦ] 표기
 * - 'enhanced' (기본 ON ★): 직결 'э' 음절응집 + 전접어 нэ/бэз
 * - 'ultra_classic': 2음절 개음절(река→рэка, жена→жэна)까지 직결 э 개방
 * - 'aristocrat_soft_e' (신설 👑): 고유어 연자음 제1 강세전 전체에 'ьэ' 전면 발현 + 전접어 ньэ/бьэз
 *   (유럽 외래어는 Stage 5 경음 э 유지, 2칸 앞/강세후/и/щеке/объезжая/вожжи 엄수)
 */
function runStage6FourTierEkanye(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableEkanye) return;
  const boostLevel = opts.ekanyeBoostLevel;
  const isAristocrat = boostLevel === 'aristocrat_soft_e';

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.isWord || tok.hadGkAssimilation || tok.vowelIndices.length === 0) continue;

    // 6-A) 전접어(не / без) + 첫음절 강세어
    if (Object.prototype.hasOwnProperty.call(ARISTOCRAT_PROCLITIC_MAP, tok.baseLower)) {
      let nextWord: TokenSlot | null = null;
      for (let j = i + 1; j < tokens.length; j++) {
        if (tokens[j].isWord) {
          nextWord = tokens[j];
          break;
        }
        if (/[,.!?;:—–]/.test(tokens[j].raw)) break;
      }
      if (nextWord && nextWord.confirmedStressSylIdx === 0) {
        if (isAristocrat) {
          const royalForm = ARISTOCRAT_PROCLITIC_MAP[tok.baseLower];
          tok.text = preserveInitialCase(tok.baseWord, royalForm);
          tok.hasHardE = true;
          tok.coachUiSoftEkanyeHint = `${tok.baseWord} → ${royalForm} (👑 귀족극강 전접어 ьэ 전면 발현)`;
          tok.triggeredStageIds.push('stage6_aristocrat_proclitic_soft_e');
        } else if (boostLevel !== 'standard') {
          const direct = ENHANCED_PROCLITIC_MAP[tok.baseLower];
          tok.text = preserveInitialCase(tok.baseWord, direct);
          tok.hasHardE = true;
          tok.coachUiSoftEkanyeHint = `${tok.baseWord} → ${direct} (전접어 직결 [e] 에까니예 · 2음절 분리 0%)`;
          tok.triggeredStageIds.push('stage6_boosted_proclitic_ekanye');
        } else {
          tok.coachUiSoftEkanyeHint = `${tok.baseWord} → [eᶦ] (표준 모드 · 코치 발음 표기)`;
          tok.triggeredStageIds.push('stage6_coach_ui_proclitic_ekanye');
        }
      }
      continue;
    }

    const stressSyl = tok.confirmedStressSylIdx;
    if (stressSyl === null || stressSyl < 1) continue;
    // 외래어(Stage 5) 경음 э 유지 (귀족극강에서도 유럽 외래어 이원화 보존)
    if (tok.hasHardE) continue;

    const sylCount = tok.vowelIndices.length;
    const preTonicSylIdx = stressSyl - 1;
    const outVowels = extractVowelIndices(tok.text);
    const vPos = outVowels[preTonicSylIdx];
    if (vPos === undefined || vPos < 0 || vPos >= tok.text.length) continue;

    const vChar = tok.text[vPos].toLowerCase();
    const prevChar = vPos > 0 ? tok.text[vPos - 1].toLowerCase() : '';
    const prev2Char = vPos > 1 ? tok.text[vPos - 2].toLowerCase() : '';

    // 정통 정음 경계 3: 이까니예 분리 보호 (лиса, пирог, вино 절대 불변)
    if (ARISTOCRAT_RULES.protectVowelISeparation && vChar === 'и') {
      tok.triggeredStageIds.push('stage6_guard_vowel_i');
      continue;
    }

    // 정통 정음 경계 4: ъ/ь 직후 йэ/ьэ 금지 (объезжая → объежжая)
    if (ARISTOCRAT_RULES.banGlideAfterHardOrSoftSign && (prevChar === 'ъ' || prevChar === 'ь')) {
      continue;
    }

    // Guard 5 보호 단어(беспомощный): standard/enhanced/ultra에서는 원형 유지, 귀족극강(👑)에서는 щн은 보호하되 제1 강세전 бьэ 발현!
    if (tok.shchnBlocked && !isAristocrat) {
      continue;
    }

    const hasClosedOrYo =
      ENDS_WITH_CONSONANT_OR_SIGN.test(tok.baseLower) || tok.baseLower.includes('ё');

    // (1) 어두 е- / я- → йэ
    if (
      vPos === 0 &&
      (vChar === 'е' || vChar === 'я') &&
      (hasClosedOrYo || sylCount >= 3 || boostLevel === 'ultra_classic' || isAristocrat)
    ) {
      tok.text = preserveInitialCase(tok.baseWord, 'йэ' + tok.text.slice(1));
      tok.hasHardE = true;
      tok.triggeredStageIds.push('stage6:word_initial_e_or_ya');
      continue;
    }

    // (2) 경음(ж, ш, ц) 및 단독 ч 뒤 제1 강세전 е/а → э (шч 중첩 금지: щеке → шчеке)
    if (
      (vChar === 'е' || (prevChar === 'ч' && vChar === 'а')) &&
      HARD_SIBILANTS_AND_CH.has(prevChar) &&
      !(
        ARISTOCRAT_RULES.forbidShchPlusEInSameSyllable &&
        ((prevChar === 'ч' && prev2Char === 'ш') || tok.convertedShch)
      ) &&
      (hasClosedOrYo ||
        sylCount >= 3 ||
        boostLevel === 'ultra_classic' ||
        boostLevel === 'living_spb_hyper_max' ||
        boostLevel === 'spb_alive_2_ice' ||
        isAristocrat)
    ) {
      tok.text = preserveInitialCase(
        tok.baseWord,
        tok.text.slice(0, vPos) + 'э' + tok.text.slice(vPos + 1),
      );
      tok.hasHardE = true;
      tok.triggeredStageIds.push('stage6:hard_sibilant_or_ch_plus_e');
      continue;
    }

    // (3) 연자음 + 제1 강세전 е / я
    if (SOFT_CONSONANTS.has(prevChar) && (vChar === 'е' || vChar === 'я')) {
      if (isAristocrat) {
        // 👑 [모든 ьэ 귀족극강] 고유어 연자음 제1 강세전 전체에 'ьэ' 전면 발현!
        const insert = prevChar === 'ь' || prev2Char === 'ь' ? 'э' : 'ьэ';
        tok.text = preserveInitialCase(
          tok.baseWord,
          tok.text.slice(0, vPos) + insert + tok.text.slice(vPos + 1),
        );
        tok.hasHardE = true;
        tok.coachUiSoftEkanyeHint = `${prevChar}${vChar} → ${prevChar}${insert} (👑 모든 ьэ 귀족극강 전면 발현)`;
        tok.triggeredStageIds.push('stage6:aristocrat_soft_e');
      } else if (boostLevel === 'ultra_classic') {
        // [V1.04 핀셋 수정] 3번 에까니예: 극강 연음부호(ь) 전면 복원 (Вьэсной, всьэгда, рьэки, зьэмле)
        // 거친 경음화([브스노이]) 및 강세 이탈([아 졤리]) 원천 차단
        const insert = prevChar === 'ь' || prev2Char === 'ь' ? 'э' : 'ьэ';
        tok.text = preserveInitialCase(
          tok.baseWord,
          tok.text.slice(0, vPos) + insert + tok.text.slice(vPos + 1),
        );
        tok.hasHardE = true;
        tok.coachUiSoftEkanyeHint = `${prevChar}${vChar} → ${prevChar}${insert} (극강 1920s Ultra · 연음 ь 복원)`;
        tok.triggeredStageIds.push('stage6:soft_ekanye_preserved');
      } else if (
        boostLevel !== 'standard' &&
        Object.prototype.hasOwnProperty.call(ALWAYS_SOFT_EKANYE_WORDS, tok.baseLower)
      ) {
        // [V1.04] всегда/навсегда/завсегда: 연음 보존(всьэгда, всэгда 금지)
        const softForm = ALWAYS_SOFT_EKANYE_WORDS[tok.baseLower];
        tok.text = preserveInitialCase(tok.baseWord, softForm);
        tok.hasHardE = true;
        tok.coachUiSoftEkanyeHint = `${tok.baseWord} → ${softForm} (연음 보존 에까니예 · всэгда 오독 차단)`;
        tok.triggeredStageIds.push('stage6:soft_ekanye_preserved');
      } else if (
        boostLevel === 'enhanced' &&
        Object.prototype.hasOwnProperty.call(ENHANCED_CORE_EKANYE_WORDS, tok.baseLower)
      ) {
        // [V1.04] 강화 ★ 모드 핵심 에까니예 어휘 차별화 (표준과 명확히 분리 + 0.97x)
        const enhancedForm = ENHANCED_CORE_EKANYE_WORDS[tok.baseLower];
        tok.text = preserveInitialCase(tok.baseWord, enhancedForm);
        tok.hasHardE = true;
        tok.coachUiSoftEkanyeHint = `${tok.baseWord} → ${enhancedForm} (강화 ★ 핵심 에까니예 · 0.97x)`;
        tok.triggeredStageIds.push('stage6:enhanced_core_soft_ekanye');
      } else {
        const isSafeTwoSyl = CONFIRMED_BOOST_SAFE_TWO_SYLLABLES.has(tok.baseLower);
        const allowDirectBoost =
          boostLevel === 'living_spb_hyper_max' ||
          boostLevel === 'spb_alive_2_ice' ||
          (boostLevel === 'enhanced' &&
            (sylCount >= 3 || tok.baseLower.includes('ё') || isSafeTwoSyl));

        if (allowDirectBoost) {
          tok.text = preserveInitialCase(
            tok.baseWord,
            tok.text.slice(0, vPos) + 'э' + tok.text.slice(vPos + 1),
          );
          tok.hasHardE = true;
          tok.coachUiSoftEkanyeHint = `${prevChar}${vChar} → ${prevChar}э [e] (직결 에까니예 강화 · 음절분리 0%)`;
          tok.triggeredStageIds.push('stage6:boosted_soft_direct_e');
        } else {
          tok.coachUiSoftEkanyeHint = `${prevChar}${vChar} → [eᶦ] (제1 강세전 연자음 코치 발음 · 원형 강세 보존)`;
          tok.triggeredStageIds.push('stage6_coach_ui_soft_ekanye');
        }
      }
    }
  }

  // [V1.04 핀셋 수정] 3번 에까니예: 극강(ultra_classic) — 외래어 о 보존 토글 ON 시
  // по-эт, ради-о, со-нет 등 외래어·문어체 한정 하이픈 오까니예 복구
  // (표준 / 강화★ / 귀족극강 / 살아숨쉰1 에는 절대 개방하지 않음)
  if (boostLevel === 'ultra_classic' && opts.enableUltraLoanwordOkanye && opts.enableHardForeignE) {
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!tok.isWord) continue;
      const loanOkanye = applyLoanwordPartialOkanyeToWord(tok.text, tok.baseWord);
      if (loanOkanye.applied) {
        tok.text = loanOkanye.result;
        tok.coachUiSoftEkanyeHint = `${tok.baseWord} → ${loanOkanye.result} (🧊 극강 외래어 О 보존 · по-эт/ради-о/со-нет)`;
        tok.triggeredStageIds.push('stage6:ultra_loanword_okanye');
      }
    }
  }
}

export function runStage7TtsSafetySanitizer(text: string): string {
  const stage7 = spbRulesJson.stage7_tts_safety_sanitizer;
  let out = stage7.decodeHtmlEntitiesFirst ? decodeHtmlEntities(text) : text;
  if (stage7.replaceEmDashWithComma) {
    out = out.replace(/\s*[—–]\s*/g, ', ');
  }
  // [방화벽 5] 결합 강세 부호(\u0301) 및 1841 구정서법 문자(ѣ, і, ѳ, ѵ, 어말 ъ) 완전 정제
  out = sanitizeForEdgeTtsFirewall5(out);
  if (stage7.allowedCharRegex) {
    const stripRx = new RegExp(stage7.allowedCharRegex, 'g');
    out = out.replace(stripRx, '');
  }
  out = out.replace(/\s+([.,!?;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return out;
}

export function buildSpbStage2RetryText(ttsText: string): string {
  return runStage7TtsSafetySanitizer(
    ttsText
      .replace(/ч-н/gi, (m) => (m[0] === 'Ч' ? 'Чн' : 'чн'))
      .replace(/ч-то/gi, (m) => (m[0] === 'Ч' ? 'Что' : 'что')),
  );
}

/**
 * 85자 초과 장문 마침표 + 쉼표(,)·세미콜론(;) 2차 서브분할기
 */
export function splitRussianTtsChunksSub85(
  ttsText: string,
  maxChars = spbRulesJson.voiceProfile.maxChunkChars,
): string[] {
  const clean = decodeHtmlEntities(ttsText).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const primarySentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sent of primarySentences) {
    if (sent.length <= maxChars) {
      chunks.push(sent);
      continue;
    }
    const subParts = sent
      .split(/(?<=[,;])\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (subParts.length <= 1) {
      chunks.push(sent);
      continue;
    }

    let buf = '';
    for (const part of subParts) {
      if (!buf) {
        buf = part;
      } else if (buf.length + 1 + part.length <= maxChars) {
        buf += ' ' + part;
      } else {
        chunks.push(buf);
        buf = part;
      }
    }
    if (buf) chunks.push(buf);
  }
  return chunks.length > 0 ? chunks : [clean];
}

export function chunkSpbTextForTts(
  text: string,
  maxChunkChars = spbRulesJson.voiceProfile.maxChunkChars,
): string[] {
  return splitRussianTtsChunksSub85(text, maxChunkChars);
}

export interface Spb3StageTtsExecutionParams {
  ttsText: string;
  displayText: string;
  synthesizeAndPlay: (chunkText: string) => Promise<void>;
  onToast?: (message: string) => void;
}

export async function executeSpbTts3StageDegradation(
  params: Spb3StageTtsExecutionParams,
): Promise<{ usedFallback: boolean; chunksPlayed: number }> {
  const plan: ReadonlyArray<{
    attempt: number;
    action: string;
    timeoutMs?: number;
    backoffMs?: number;
  }> = spbRulesJson.stage7_tts_safety_sanitizer.retryDegradationPlan;
  const attempt1Timeout = plan[0]?.timeoutMs ?? 7500;
  const attempt2Backoff = plan[1]?.backoffMs ?? 250;
  const p2gChunks = splitRussianTtsChunksSub85(params.ttsText);
  const displayChunks = splitRussianTtsChunksSub85(runStage7TtsSafetySanitizer(params.displayText));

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
        await raceWithTimeout(params.synthesizeAndPlay(hyphenStripped), attempt1Timeout);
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
 * V4 4단계 에까니예 단일 단어 컴파일 순수 함수
 */
export function compileWordFourTierEkanye(
  rawWord: string,
  nextRawWord: string | null = null,
  boostLevel: EkanyeBoostLevel = 'enhanced',
  classicChto = false,
): string {
  const pairInput = nextRawWord ? `${rawWord} ${nextRawWord}` : rawWord;
  const compiled = compileSpbP2g(pairInput, {
    enableLexical: false,
    enableClassicalChto: classicChto,
    ekanyeBoostLevel: boostLevel,
  });
  return compiled.wordTraces[0]?.finalTtsWord ?? rawWord;
}

export function compileWordWithBoostedEkanye(
  rawWord: string,
  nextRawWord: string | null = null,
  boostLevel: EkanyeBoostLevel = 'enhanced',
  classicChto = false,
): string {
  return compileWordFourTierEkanye(rawWord, nextRawWord, boostLevel, classicChto);
}

export function compileSingleWordAntiDrift(
  rawWord: string,
  classicChto = false,
  boostLevel: EkanyeBoostLevel = 'enhanced',
): string {
  return compileWordFourTierEkanye(rawWord, null, boostLevel, classicChto);
}

/**
 * B07 SPb V4 4단계 에까니예 JSON 규칙 기반 7단계 순수 컴파일 함수 (executionOrder 엄격 준수)
 */
export function compileSpbP2g(
  text: string,
  options: SpbJsonCompileOptions = {},
): SpbJsonCompileResult {
  const defaultBoost = (BOOST_CFG.defaultBoostLevel as EkanyeBoostLevel) || 'enhanced';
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
    enableUltraLoanwordOkanye: options.enableUltraLoanwordOkanye ?? true,
    enableEkanye: options.enableEkanye ?? true,
    ekanyeBoostLevel: options.ekanyeBoostLevel ?? defaultBoost,
  };

  let displayText = text;
  let lexicalHits: SpbLexicalHit[] = [];
  let tokens: TokenSlot[] = [];
  let finalTtsText = '';

  const initTokensFromDisplay = (source: string): TokenSlot[] => {
    const rawParts = source.match(/[А-Яа-яЁё\u0301]+|[^А-Яа-яЁё\u0301]+/g) ?? [];
    return rawParts.map((part): TokenSlot => {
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
          hasHardE: false,
          convertedShch: false,
          shchnBlocked: false,
        };
      }
      const rawClean = part.replace(/\u0301/g, '');
      const universal = resolveUniversalRussianStressIndex(rawClean);
      const baseWord = universal.restoredWord;
      const baseLower = baseWord.toLowerCase();
      const vowelIndices = universal.vowelIndices;
      const stressSylIdx = universal.stressSylIdx >= 0 ? universal.stressSylIdx : null;
      const stressSource: SpbWordStageTrace['stressSource'] =
        universal.source === 'non_vowel' ? 'unknown' : universal.source;
      const stressedWord = formatWordWithAcuteStress(baseWord);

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
        hasHardE: /э/i.test(baseWord),
        convertedShch: false,
        shchnBlocked: false,
      };
    });
  };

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
      case 'stage6_four_tier_ekanye_compiler':
        runStage6FourTierEkanye(tokens, opts);
        break;
      case 'stage7_tts_safety_sanitizer':
        finalTtsText = runStage7TtsSafetySanitizer(tokens.map((t) => t.text).join(''));
        break;
    }
  }

  const stressedText = enforceUniversalStressCoverage(
    tokens.map((t) => (t.isWord ? t.stressedWord : t.raw)).join(''),
  );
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
    chunks: splitRussianTtsChunksSub85(finalTtsText),
    lexicalHits,
    wordTraces,
    executionOrder: [...spbRulesJson.executionOrder],
    boostLevel: opts.ekanyeBoostLevel,
  };
}

/**
 * spbGoldenTests.json(V4 Aristocrat Soft-E) 단위 테스트 10건(A01~A10) + 문장 통합 테스트 2건(AS01~AS02)
 * 총 12건 전수 100% 일치 자가검증 함수
 */
export function runSpbAristocratGoldenSelfTest(): SpbGoldenSelfTestReport {
  const results: SpbGoldenTestItemResult[] = [];
  const boostLevel = (spbGoldenTestsJson.boostLevel as EkanyeBoostLevel) || 'aristocrat_soft_e';

  const unitTests: ReadonlyArray<{
    id: string;
    category: string;
    input: string;
    expectedTts: string;
  }> = spbGoldenTestsJson.unitTests;

  for (const tc of unitTests) {
    const compiled = compileSpbP2g(tc.input, { ekanyeBoostLevel: boostLevel });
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
    expectedTts: string;
  }> = spbGoldenTestsJson.sentenceIntegrationTests;

  for (const sc of sentenceTests) {
    const compiled = compileSpbP2g(sc.displayText, { ekanyeBoostLevel: boostLevel });
    const passed = compiled.ttsText === sc.expectedTts;
    results.push({
      id: sc.id,
      kind: 'sentence',
      rule: '문장 통합 검증 (Aristocrat Soft-E V4)',
      input: sc.displayText,
      expectedTts: sc.expectedTts,
      actualTts: compiled.ttsText,
      passed,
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

export function runSpbGoldenSelfTest(): SpbGoldenSelfTestReport {
  return runSpbAristocratGoldenSelfTest();
}

export {
  spbRulesJson as SPB_RULES_V1,
  spbRulesJson as SPB_RULES_V2,
  spbRulesJson as SPB_RULES_V3,
  spbRulesJson as SPB_RULES_V4,
  spbGoldenTestsJson as SPB_GOLDEN_TESTS_V1,
  spbGoldenTestsJson as SPB_GOLDEN_TESTS_V2,
  spbGoldenTestsJson as SPB_GOLDEN_TESTS_V3,
  spbGoldenTestsJson as SPB_GOLDEN_TESTS_V4,
};
