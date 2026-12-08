// MDSMEDICINE · 쥐룡기어 V1.02 — B07 JSON 규칙 기반 7단계 순수 음운 엔진 + 22건 골든 자가검증기
// - 모든 음운 규칙은 src/engines/spb/spbRules.json의 executionOrder 7단계 순서대로만 실행
// - stage6_stress_gated_ekanye는 confirmedStressDict / yoAlwaysStressed / fixedSuffixes 확정 단어의
//   distanceToStress === 1 음절에만 적용하며, 강세 미확정 단어는 skipOnUnknownStress: true로 원형 보존
// - stage7_tts_safety_sanitizer는 결합 강세(\u0301)와 대시(—)를 반드시 제거하고 85자 문장 분할 + 3단 복구 지원

import spbRulesJson from './spbRules.json';
import spbGoldenTestsJson from './spbGoldenTests.json';
import { adaptMoscowToSpbLexicon, type SpbLexicalHit } from './spbLexicalInflectionAdapter';

export interface SpbJsonCompileOptions {
  enableLexical?: boolean;        // stage1_lexical (기본 true)
  enableArchaicLexicon?: boolean; // stage1_lexical.archaicPairs (기본 false)
  enableShchnPreRule?: boolean;   // stage2_shchn_pre_rule (기본 true)
  enableShchAffricate?: boolean;  // stage3_affricate_shch (기본 true)
  enableHardZhzAndZhi?: boolean;  // stage4_consonant_norms.hardGeminateZh (기본 true)
  enableChnPreservation?: boolean;// stage4_consonant_norms.chnRetention (기본 true)
  enableClassicalChto?: boolean;  // stage4_consonant_norms.classic1920sChto (기본 false)
  enableHardForeignE?: boolean;   // stage5_loanword_hard_e (기본 true)
  enableEkanye?: boolean;         // stage6_stress_gated_ekanye (기본 true)
}

export interface SpbWordStageTrace {
  baseWord: string;
  baseLower: string;
  stressedWord: string;
  finalTtsWord: string;
  vowelIndices: number[];
  confirmedStressSylIdx: number | null;
  stressSource: 'confirmed_dict' | 'yo_fixed' | 'fixed_suffix' | 'unknown';
  triggeredStageIds: string[];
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
const SOFT_CONSONANTS_AFTER_EKANYE = new Set([
  'б', 'в', 'г', 'д', 'з', 'к', 'л', 'м', 'н', 'п', 'р', 'с', 'т', 'ф', 'х',
]);
const HARD_SIBILANTS = new Set(['ж', 'ш', 'ц']);
const CONFIRMED_STRESS_DICT: Record<string, number> =
  spbRulesJson.stage6_stress_gated_ekanye.confirmedStressDict;
const CHN_EXCEPTIONS = new Set(
  spbRulesJson.stage4_consonant_norms.chnRetention.moscowSharedExceptions.map((w) =>
    w.toLowerCase(),
  ),
);
const NEVER_HARDEN_EXCEPTIONS = new Set(
  spbRulesJson.stage5_loanword_hard_e.neverHardenExceptions.map((w) => w.toLowerCase()),
);

/**
 * JSON 정규식 패턴의 \b를 키릴 호환 단어 경계 Lookaround로 안전 변환한다.
 * (JS RegExp \b는 키릴 문자를 인식하지 못하므로 필수!)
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
 * stage6_stress_gated_ekanye 전용 엄격 강세 판정기:
 * 오직 (1) confirmedStressDict, (2) yoAlwaysStressed, (3) fixedSuffixes 로 확정된 경우만 반환!
 * 미확정 신규 단어는 null을 반환해 억지 추론을 100% 금지한다(skipOnUnknownStress: true).
 */
export function resolveConfirmedSpbStressIndex(
  cleanLower: string,
  vowelIndices: number[],
): { stressSylIdx: number | null; source: SpbWordStageTrace['stressSource'] } {
  const stage6 = spbRulesJson.stage6_stress_gated_ekanye;

  // 1) confirmedStressDict (사전 확정 최우선 — "어간 예외 시 사전 우선")
  if (Object.prototype.hasOwnProperty.call(CONFIRMED_STRESS_DICT, cleanLower)) {
    const idx = CONFIRMED_STRESS_DICT[cleanLower];
    if (idx >= 0 && idx < vowelIndices.length) {
      return { stressSylIdx: idx, source: 'confirmed_dict' };
    }
  }

  // 2) yoAlwaysStressed ('ё' 포함 단어는 100% 확정)
  if (stage6.highConfidenceAutoStress.yoAlwaysStressed) {
    const yoPos = cleanLower.indexOf('ё');
    if (yoPos >= 0) {
      const sylIdx = vowelIndices.indexOf(yoPos);
      if (sylIdx >= 0) {
        return { stressSylIdx: sylIdx, source: 'yo_fixed' };
      }
    }
  }

  // 3) fixedSuffixes (고신뢰 고정 접미사 4종: ация, ение, ость, изм)
  for (const fx of stage6.highConfidenceAutoStress.fixedSuffixes) {
    if (cleanLower.endsWith(fx.suffix)) {
      const targetSyl = vowelIndices.length - 1 - fx.stressOffsetFromEnd;
      if (targetSyl >= 0 && targetSyl < vowelIndices.length) {
        return { stressSylIdx: targetSyl, source: 'fixed_suffix' };
      }
    }
  }

  // 4) 강세 미확정 단어 → 억지 추론 절대 금지 (skipOnUnknownStress: true)
  return { stressSylIdx: null, source: 'unknown' };
}

interface TokenSlot {
  isWord: boolean;
  raw: string;
  baseWord: string;   // 결합 강세(\u0301) 제거 원형 단어
  baseLower: string;  // 소문자 원형 (사전·예외 판정 기준)
  text: string;       // 단계별 누적 P2G 결과
  stressedWord: string;
  vowelIndices: number[];
  confirmedStressSylIdx: number | null;
  stressSource: SpbWordStageTrace['stressSource'];
  triggeredStageIds: string[];
  hadGkAssimilation: boolean;
}

/**
 * stage1_lexical: spbRules.json의 modernPairs(+ 선택적 archaicPairs) 및 격변화 테이블 적용
 */
function runStage1Lexical(
  inputText: string,
  opts: Required<SpbJsonCompileOptions>,
): { text: string; lexicalHits: SpbLexicalHit[] } {
  if (!opts.enableLexical) {
    return { text: inputText, lexicalHits: [] };
  }
  // 격변화 테이블(성·격 일치) 우선 적용 후, JSON 규칙에 정의된 누락 쌍 보완
  const { adaptedText, lexicalHits } = adaptMoscowToSpbLexicon(
    inputText,
    opts.enableArchaicLexicon,
  );
  let out = adaptedText;
  const stage1 = spbRulesJson.stage1_lexical;

  const pairs = [
    ...stage1.modernPairs,
    ...(opts.enableArchaicLexicon ? stage1.archaicPairs : []),
  ];
  for (const pair of pairs) {
    // подъезд는 격변화 테이블(adaptMoscowToSpbLexicon)에서 이미 정밀 처리됨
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
 * stage2_shchn_pre_rule: 반드시 stage3_affricate_shch보다 먼저 실행 (щн → шн)
 */
function runStage2ShchnPreRule(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableShchnPreRule) return;
  const rules = spbRulesJson.stage2_shchn_pre_rule.rules;
  for (const tok of tokens) {
    if (!tok.isWord) continue;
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

/**
 * stage3_affricate_shch: (сч|зч|жч) → шч, щ → шч
 */
function runStage3AffricateShch(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableShchAffricate) return;
  const rules = spbRulesJson.stage3_affricate_shch.rules;
  for (const tok of tokens) {
    if (!tok.isWord) continue;
    let changed = false;
    for (const r of rules) {
      const rx = compileCyrillicRegex(r.pattern, r.flags);
      if (rx.test(tok.text)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
        changed = true;
      }
    }
    if (changed) {
      tok.triggeredStageIds.push('stage3_affricate_shch');
    }
  }
}

/**
 * stage4_consonant_norms:
 * - hardGeminateZh (жжи→жжы, зж→жж, \bсжи→жжы, \bсвежие\b→свежые)
 * - dozhdRetention (\bдождь\b→дошть)
 * - gkAssimilation (\bлегка\b→лекка, \bмягка\b→мякка)
 * - chnRetention (чн→ч-н, moscowSharedExceptions 제외)
 * - classic1920sChto (옵션: что→ч-то, чтобы→ч-тобы)
 */
function runStage4ConsonantNorms(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  const stage4 = spbRulesJson.stage4_consonant_norms;

  for (const tok of tokens) {
    if (!tok.isWord) continue;

    if (opts.enableHardZhzAndZhi) {
      for (const r of stage4.hardGeminateZh) {
        const rx = compileCyrillicRegex(r.pattern, r.flags);
        if (rx.test(tok.text)) {
          rx.lastIndex = 0;
          tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
          tok.triggeredStageIds.push('stage4_hard_geminate_zh');
        }
      }
    }

    for (const r of stage4.dozhdRetention) {
      const rx = compileCyrillicRegex(r.pattern, r.flags);
      if (rx.test(tok.text)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
        tok.triggeredStageIds.push('stage4_dozhd_retention');
      }
    }

    for (const r of stage4.gkAssimilation) {
      const rx = compileCyrillicRegex(r.pattern, r.flags);
      if (rx.test(tok.text)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
        tok.hadGkAssimilation = true;
        tok.triggeredStageIds.push('stage4_gk_assimilation');
      }
    }

    if (
      opts.enableChnPreservation &&
      stage4.chnRetention.enabled &&
      !CHN_EXCEPTIONS.has(tok.baseLower)
    ) {
      const chnRx = compileCyrillicRegex(stage4.chnRetention.pattern, 'gi');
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
        const rx = compileCyrillicRegex(r.pattern, r.flags);
        if (rx.test(tok.text)) {
          rx.lastIndex = 0;
          tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
          tok.triggeredStageIds.push('stage4_classic_chto');
        }
      }
    }
  }
}

/**
 * stage5_loanword_hard_e:
 * - initialJDrop (\bесли\b → эсли)
 * - stemWhitelist (neverHardenExceptions에 없는 외래어 어간 е → э 경음화)
 */
function runStage5LoanwordHardE(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  const stage5 = spbRulesJson.stage5_loanword_hard_e;

  for (const tok of tokens) {
    if (!tok.isWord) continue;

    for (const r of stage5.initialJDrop) {
      const rx = compileCyrillicRegex(r.match, 'gi');
      if (rx.test(tok.text)) {
        rx.lastIndex = 0;
        tok.text = preserveInitialCase(tok.baseWord, tok.text.replace(rx, r.replace));
        tok.triggeredStageIds.push('stage5_initial_j_drop');
      }
    }

    if (!opts.enableHardForeignE) continue;
    if (NEVER_HARDEN_EXCEPTIONS.has(tok.baseLower)) continue;

    for (const entry of stage5.stemWhitelist) {
      if (tok.baseLower.startsWith(entry.stem)) {
        const replaced = entry.replace + tok.text.slice(entry.stem.length);
        tok.text = preserveInitialCase(tok.baseWord, replaced);
        tok.triggeredStageIds.push(`stage5_loanword:${entry.stem}`);
        break;
      }
    }
  }
}

/**
 * stage6_stress_gated_ekanye:
 * - requireConfirmedStress: true & skipOnUnknownStress: true 엄수
 * - allowedDistanceToStress: [1] (오직 제1 강세전 음절만!)
 * - forbidSecondPreTonicAndEarlier, forbidPostTonic, forbidVowelI 엄수
 * - transformAtDistance1 5대 규칙 + procliticRule (не/без + 첫음절 강세 확정 단어)
 */
function runStage6StressGatedEkanye(
  tokens: TokenSlot[],
  opts: Required<SpbJsonCompileOptions>,
): void {
  if (!opts.enableEkanye) return;
  const stage6 = spbRulesJson.stage6_stress_gated_ekanye;
  const allowedDistances = new Set(stage6.strictGuards.allowedDistanceToStress);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.isWord || tok.hadGkAssimilation) continue;

    // 6-A) 전접어 규칙 (не → ньэ, без → бьэз): 뒤 단어가 강세 확정 + stressSyl === 0일 때만!
    if (stage6.procliticRule.enabled) {
      const pair = stage6.procliticRule.pairs.find((p) => p.word === tok.baseLower);
      if (pair) {
        let nextWord: TokenSlot | null = null;
        for (let j = i + 1; j < tokens.length; j++) {
          if (tokens[j].isWord) {
            nextWord = tokens[j];
            break;
          }
          if (/[,.!?;:—–]/.test(tokens[j].raw)) break;
        }
        if (nextWord && nextWord.confirmedStressSylIdx === 0) {
          tok.text = preserveInitialCase(tok.baseWord, pair.replace);
          tok.triggeredStageIds.push('stage6_proclitic_ekanye');
        }
        continue;
      }
    }

    // 6-B) 강세 미확정 단어는 억지 추론 금지 → 즉시 스킵(원형 통과)!
    if (stage6.strictGuards.requireConfirmedStress && tok.confirmedStressSylIdx === null) {
      continue;
    }
    const stressSyl = tok.confirmedStressSylIdx;
    if (stressSyl === null || stressSyl < 1) continue;

    const currentVowels = extractVowelIndices(tok.text);
    for (let sylIdx = 0; sylIdx < currentVowels.length; sylIdx++) {
      const distanceToStress = stressSyl - sylIdx;

      if (stage6.strictGuards.forbidPostTonic && distanceToStress <= 0) continue;
      if (stage6.strictGuards.forbidSecondPreTonicAndEarlier && distanceToStress >= 2) continue;
      if (!allowedDistances.has(distanceToStress)) continue;

      const vPos = currentVowels[sylIdx];
      const vChar = tok.text[vPos].toLowerCase();
      const prevChar = vPos > 0 ? tok.text[vPos - 1].toLowerCase() : '';

      // 제1 강세전 и 절대 치환 금지!
      if (stage6.strictGuards.forbidVowelI && vChar === 'и') {
        tok.triggeredStageIds.push('stage6_guard_vowel_i');
        continue;
      }

      // JSON transformAtDistance1 5대 규칙 순서대로 매칭
      for (const rule of stage6.transformAtDistance1) {
        let matched = false;
        if (rule.id === 'word_initial_e_ya') {
          matched = sylIdx === 0 && vPos === 0 && (vChar === 'е' || vChar === 'я');
        } else if (rule.id === 'after_hard_or_soft_sign') {
          matched = (prevChar === 'ъ' || prevChar === 'ь') && (vChar === 'е' || vChar === 'я');
        } else if (rule.id === 'after_ch_shch') {
          matched = prevChar === 'ч' && (vChar === 'е' || vChar === 'а');
        } else if (rule.id === 'after_hard_sibilant') {
          matched = HARD_SIBILANTS.has(prevChar) && vChar === 'е';
        } else if (rule.id === 'after_soft_consonant') {
          matched = SOFT_CONSONANTS_AFTER_EKANYE.has(prevChar) && (vChar === 'е' || vChar === 'я');
        }

        if (matched) {
          tok.text = preserveInitialCase(
            tok.baseWord,
            tok.text.slice(0, vPos) + rule.replaceVowelWith + tok.text.slice(vPos + 1),
          );
          tok.triggeredStageIds.push(`stage6:${rule.id}`);
          break;
        }
      }
    }
  }
}

/**
 * stage7_tts_safety_sanitizer:
 * - stripCombiningAcute: 결합 강세(\u0301) 무조건 제거
 * - replaceEmDashWithComma: em-dash('—') / en-dash('–')를 ', '로 안전 치환
 * - allowedCharRegex: 허용 문자 외 비정상 기호 제거 + 중복 공백 정리
 */
export function runStage7TtsSafetySanitizer(text: string): string {
  const stage7 = spbRulesJson.stage7_tts_safety_sanitizer;
  let out = text;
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
 * 2차 재시도용 내부 하이픈 제거 + 안전 순화 문자열 생성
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
 * stage7_tts_safety_sanitizer.retryDegradationPlan 3단 복구 실행기:
 * 1차: 85자 문장 분할 P2G (2500ms 타임아웃)
 * 2차: 502/타임아웃 시 300ms 백오프 후 내부 하이픈 제거 재시도
 * 3차: 원문 안전 발화 + 토스트 알림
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
      // Attempt 2: strip internal hyphens after 300ms backoff
      await new Promise((r) => setTimeout(r, attempt2Backoff));
      const hyphenStripped = buildSpbStage2RetryText(chunkP2g);
      try {
        await params.synthesizeAndPlay(hyphenStripped);
        chunksPlayed += 1;
        continue;
      } catch {
        // Attempt 3: clean display text fallback + toast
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
 * B07 SPb JSON 규칙 기반 7단계 순수 컴파일 함수 (executionOrder 엄격 준수)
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
      case 'stage5_loanword_hard_e':
        runStage5LoanwordHardE(tokens, opts);
        break;
      case 'stage6_stress_gated_ekanye':
        runStage6StressGatedEkanye(tokens, opts);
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
 * spbGoldenTests.json의 단위 테스트 20건(T01~T20) + 문장 통합 테스트 2건(S01~S02)
 * 총 22건 전수 100% 일치 자가검증 함수
 */
export function runSpbGoldenSelfTest(): SpbGoldenSelfTestReport {
  const results: SpbGoldenTestItemResult[] = [];

  for (const tc of spbGoldenTestsJson.unitTests) {
    const compiled = compileSpbP2g(tc.input);
    const passed = compiled.ttsText === tc.expectedTts;
    results.push({
      id: tc.id,
      kind: 'unit',
      rule: tc.rule,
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
      rule: '문장 통합 검증',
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

export { spbRulesJson as SPB_RULES_V1, spbGoldenTestsJson as SPB_GOLDEN_TESTS_V1 };
