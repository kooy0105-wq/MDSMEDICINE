// MDSMEDICINE · V1.04 — B07 상트페테르부르크 [❄️ 살아숨쉰2] 얼음버튼 통합 컴파일러
// 1) 살아숨쉰1의 자음·어휘·통사·외래어·야트(Ѣ) 규칙 100% 계승
// 2) 전 단어 Е/Я 안전 규칙 (모음 뒤/어두 ь 금지 + 어말 이중 ьэ 파열 완충):
//    - 모음 뒤/어두 Е/Я: 강세→ЙЭЭ, 무강세→ЙЭ (читает→читайэт, язык→йэзык)
//    - 자음 뒤 Е: 강세→ЬЭЭ, 무강세→ЬЭ / 자음 뒤 Я: 강세→ЬЙЭЭ, 무강세→ЬЙЭ
//    - 단어 내 ьэ 2회 이상 + 어말 ьээ -> 어말만 еэ 완충 (зьэмльээ→зьэмлеэ, тьэпльээ→тьэплеэ)
// 3) ❄️ 살아숨쉰2 전용 발트 귀족 О 보존 (단어당 최대 1회 안전 하이픈, 강세 о́ 보호)
// 4) 80~110자 구두점 호흡 병합 (전치사·접속사 뒤 절단 0%, 3~4초 공백 제거)

import alive2ConfigRaw from './spb_alive2_ice_config.json';
import {
  compileLivingSpbHyperMax,
  normalizeSpbFlatIntonation,
  type LivingSpbHyperCompileFlags,
  type LivingSpbHyperResult,
  type LivingSpbHyperWordTrace,
} from './spbLivingHyperMaxCompiler';
import {
  getRussianVowelIndices,
  sanitizeForEdgeTtsFirewall5,
} from './spbUniversalStressCompiler';
import {
  splitRussianAristocraticBreath,
  type SpbUniversalWordToken,
} from './spbUniversalLivingEngine';
import {
  applySpbAlive2BalticOkanye,
  applySpbIceOkanyeBoostToWord,
} from './spbOkanyeEngine';

export const SPB_ALIVE2_ICE_CONFIG = alive2ConfigRaw;

export interface SpbAlive2IceCompileFlags extends LivingSpbHyperCompileFlags {
  enableIceOkanyeBoost?: boolean; // 기본 true (❄️ 살아숨쉰2 전용 🧊 발트 귀족 О 보존 ON/OFF)
}

const COMBINING_ACUTE = '\u0301';
const RU_WORD_WITH_ACUTE_RE = /[А-Яа-яЁё\u0301]+/g;
const RU_VOWEL_GLOBAL_RE = /[АЕЁИОУЫЭЮЯаеёиоуыэюя]/g;
const WORD_START_OR_AFTER_VOWEL_PREV_RE = /[АЕЁИОУЫЭЮЯаеёиоуыэюяЪъЬь\u0301-]/;
const UNSTRESSED_CLITICS = new Set(['не', 'без', 'же', 'ли', 'бы', 'то', 'ка']);

/**
 * 연음부호 중복 충돌 방지 후처리:
 * - ььэ -> ьэ, йььэ -> йьэ (대소문자 보존)
 */
export function dedupeDoubleSoftSignE(text: string): string {
  return text.replace(/[ьЬ]{2,}(?=[эЭ])/g, (m) => (m[0] === 'Ь' ? 'Ь' : 'ь'));
}

/**
 * [V1.04] 살아숨쉰2 전용 Е/Я 안전 변환 (모음 뒤/어두 ь 금지 + 어말 이중 ьэ 파열 완충)
 * - 모음(а,е,ё,и,о,у,ы,э,ю,я)/어두/ъ/ь/\u0301/- 뒤에서는 절대 ь를 넣지 않음:
 *   - читает -> читайэт (читаьэт 교정)
 *   - язык -> йэзык (йьэзык 교정)
 * - 자음 뒤에서만 Е → ьээ/ьэ, Я → ьйээ/ьйэ 적용
 * - 단어 내 ьэ가 2회 이상이고 어말이 ьээ인 경우 어말만 еэ로 완충:
 *   - зьэмльээ -> зьэмлеэ, тьэпльээ -> тьэплеэ ([짐을베] 파열음 원천 차단)
 * - 다른 모음(о́, а́, и́ 등)의 결합 강세부호(\u0301)는 오까니예 단계까지 보존!
 */
export function applySpbAlive2EYaSafe(
  word: string,
  options?: { isUnstressedClitic?: boolean },
): string {
  const hasExplicitStress = /\u0301/.test(word);
  const vowelCount = (word.match(RU_VOWEL_GLOBAL_RE) || []).length;
  const cleanLower = word.replace(/\u0301/g, '').toLowerCase();
  const isClitic = options?.isUnstressedClitic ?? UNSTRESSED_CLITICS.has(cleanLower);
  const isMonoSyllable = !hasExplicitStress && vowelCount === 1 && !isClitic;

  const cleanPlain = word.replace(/\u0301/g, '');
  const isAllCaps =
    cleanPlain.length >= 2 &&
    cleanPlain === cleanPlain.toUpperCase() &&
    cleanPlain !== cleanPlain.toLowerCase();

  let out = '';
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const next = word[i + 1];
    const prev = i > 0 ? word[i - 1] : '';
    const isStressed = next === COMBINING_ACUTE || isMonoSyllable;
    const isStartOrAfterVowel =
      i === 0 || WORD_START_OR_AFTER_VOWEL_PREV_RE.test(prev);

    if (ch === 'е' || ch === 'Е') {
      const upper = ch === 'Е';
      if (isStressed) {
        out += isStartOrAfterVowel
          ? upper
            ? isAllCaps
              ? 'ЙЭЭ'
              : 'Йээ'
            : 'йээ'
          : upper
            ? isAllCaps
              ? 'ЬЭЭ'
              : 'Ьээ'
            : 'ьээ';
        if (next === COMBINING_ACUTE) i++; // 강세 기호 소비
      } else {
        out += isStartOrAfterVowel
          ? upper
            ? isAllCaps
              ? 'ЙЭ'
              : 'Йэ'
            : 'йэ'
          : upper
            ? isAllCaps
              ? 'ЬЭ'
              : 'Ьэ'
            : 'ьэ';
      }
    } else if (ch === 'я' || ch === 'Я') {
      const upper = ch === 'Я';
      if (isStressed) {
        out += isStartOrAfterVowel
          ? upper
            ? isAllCaps
              ? 'ЙЭЭ'
              : 'Йээ'
            : 'йээ'
          : upper
            ? isAllCaps
              ? 'ЬЙЭЭ'
              : 'Ьйээ'
            : 'ьйээ';
        if (next === COMBINING_ACUTE) i++; // 강세 기호 소비
      } else {
        out += isStartOrAfterVowel
          ? upper
            ? isAllCaps
              ? 'ЙЭ'
              : 'Йэ'
            : 'йэ'
          : upper
            ? isAllCaps
              ? 'ЬЙЭ'
              : 'Ьйэ'
            : 'ьйэ';
      }
    } else {
      out += ch;
    }
  }

  // 1) 연음부호 중복 정리 (ьь -> ь)
  out = dedupeDoubleSoftSignE(out.replace(/[ьЬ]{2,}/g, (m) => (m[0] === 'Ь' ? 'Ь' : 'ь')));

  // 2) [V1.04 핀셋 수정] 한 단어에 ьэ가 2번 이상 겹치며 어말이 ьээ로 끝나는 경우 파열음([짐을베]) 방지 완충
  // 예: зьэмльээ -> зьэмлеэ, тьэпльээ -> тьэплеэ
  if ((out.match(/ьэ/gi) || []).length >= 2 && /ьээ$/i.test(out)) {
    out = out.replace(/ьээ$/i, (m) => (m[0] === 'Ь' ? 'ЕЭ' : 'еэ'));
  }

  return out;
}

// 하위 호환 별칭
export const applySpbAlive2EYaRules = applySpbAlive2EYaSafe;

/**
 * 단어에 강세 사전(resolvedStressSylIdx) 기반 \u0301를 주입한 뒤
 * applySpbAlive2EYaRules를 실행하며 변환 통계를 반환합니다.
 * (2음절 어말 강세 탈취 방지를 위해 다른 모음의 \u0301를 보존한 상태로 반환)
 */
export function applySpbAlive2IceToWord(
  word: string,
  options?: {
    resolvedStressSylIdx?: number | null;
    isUnstressedClitic?: boolean;
    keepRemainingAcute?: boolean;
  },
): {
  result: string;
  stressedConvertedCount: number;
  unstressedConvertedCount: number;
  changed: boolean;
} {
  const cleanLower = word.replace(/\u0301/g, '').toLowerCase();
  const isClitic = options?.isUnstressedClitic ?? UNSTRESSED_CLITICS.has(cleanLower);
  let working = word;
  const hadInputAcute = /\u0301/.test(working);

  // 강세 사전에서 확정된 강세 위치에 \u0301를 주입하여
  // 1) Е/Я의 강세/무강세 판별 정확도 100% 보장
  // 2) 뒷음절 강세(о́, а́, и́ 등)가 오까니예 및 발화 단계에서 보존되도록 보호
  if (
    !hadInputAcute &&
    !isClitic &&
    options?.resolvedStressSylIdx !== undefined &&
    options?.resolvedStressSylIdx !== null &&
    options.resolvedStressSylIdx >= 0
  ) {
    const vowelPositions = getRussianVowelIndices(working);
    const charPos = vowelPositions[options.resolvedStressSylIdx];
    if (charPos !== undefined && working[charPos].toLowerCase() !== 'ё') {
      working =
        working.slice(0, charPos + 1) +
        COMBINING_ACUTE +
        working.slice(charPos + 1);
    }
  }

  let stressedConvertedCount = 0;
  let unstressedConvertedCount = 0;
  if (/[еяЕЯ]/.test(working)) {
    const vowelCount = (working.match(RU_VOWEL_GLOBAL_RE) || []).length;
    const isMono = !/\u0301/.test(working) && vowelCount === 1 && !isClitic;
    for (let i = 0; i < working.length; i++) {
      const ch = working[i];
      if (ch === 'е' || ch === 'Е' || ch === 'я' || ch === 'Я') {
        if (working[i + 1] === COMBINING_ACUTE || isMono) {
          stressedConvertedCount += 1;
        } else {
          unstressedConvertedCount += 1;
        }
      }
    }
  }

  let transformed = applySpbAlive2EYaRules(working, { isUnstressedClitic: isClitic });
  if (!options?.keepRemainingAcute && !hadInputAcute) {
    transformed = transformed.replace(/\u0301/g, '');
  }

  return {
    result: transformed,
    stressedConvertedCount,
    unstressedConvertedCount,
    changed: transformed.replace(/\u0301/g, '') !== word.replace(/\u0301/g, ''),
  };
}

/**
 * 상트페테르부르크 [❄️ 살아숨쉰2] 얼음버튼 전역 변환 엔진 (명세 표준 시그니처)
 * - 1단계: 기존 [살아숨쉰1] 규칙 실행
 * - 2단계: 전 단어 Е/Я 절대 규칙 (Е́→ЬЭЭ/ЙЭЭ, Я́→ЙЬЭЭ, е→ЬЭ/ЙЭ, я→ЙЬЭ)
 * - 3단계: 발트 귀족 О 보존 (단어당 최대 1회 안전 하이픈)
 */
export function applySpbAlive2IceRule(
  text: string,
  applySpbAlive1Rule: (input: string) => string,
  enableBalticOkanye = true,
): string {
  let result = applySpbAlive1Rule(text);
  result = result.replace(RU_WORD_WITH_ACUTE_RE, (word) => {
    const afterEYa = applySpbAlive2EYaRules(word);
    return enableBalticOkanye ? applySpbAlive2BalticOkanye(afterEYa, word) : afterEYa;
  });
  return result;
}

/**
 * 입력 문장에서 사용자가 명시적으로 표기한 강세 부호(\u0301)의 단어별 음절 인덱스를 추출
 */
function extractExplicitWordStressMap(rawInput: string): Map<number, number> {
  const map = new Map<number, number>();
  const words = rawInput.match(/[А-Яа-яЁёѢѣІіѲѳѴѵ\u0301]+/g) ?? [];
  words.forEach((w, idx) => {
    const acutePos = w.indexOf(COMBINING_ACUTE);
    if (acutePos <= 0) return;
    const prefix = w.slice(0, acutePos).replace(/\u0301/g, '');
    const vowelsBefore = prefix.match(/[аеёиоуыэюяѣіѵ]/gi);
    if (vowelsBefore && vowelsBefore.length > 0) {
      map.set(idx, vowelsBefore.length - 1);
    }
  });
  return map;
}

/**
 * [메인 컴파일러] V1.04 B07 상트페테르부르크 ❄️ 살아숨쉰2 얼음버튼 통합 파이프라인
 * 1. 살아숨쉰1의 자음·어휘·통사·외래어·야트 규칙을 100% 계승 실행
 *    (단, 살아숨쉰1의 부분 я→йэ/э 변환이 살아숨쉰2 절대 Я→ЙЬЭ/ЙЬЭЭ 규칙을 덮지 않도록
 *     Е/Я 변환은 살아숨쉰2가 전 단어에 일괄 수행)
 * 2. ② 강세 사전의 강세 위치(\u0301)를 보존한 채 전 단어 Е/Я 절대 규칙 적용
 * 3. 오직 ❄️ 살아숨쉰2 전용 발트 귀족 О 보존(단어당 최대 1회 안전 하이픈, 강세 о́ 보호) 적용
 * 4. 구두점 전용 안전 호흡 분절(`splitRussianBreathSafe` — 전치사·접속사 절단 0%)
 */
export function compileSpbAlive2Ice(
  rawRussianInput: string,
  flags: SpbAlive2IceCompileFlags = {},
): LivingSpbHyperResult {
  const enableEkanye = flags.enableEkanye ?? true;
  const enableIceOkanyeBoost = flags.enableIceOkanyeBoost ?? true;
  const explicitStressMap = extractExplicitWordStressMap(rawRussianInput);
  const cleanInputForAlive1 = rawRussianInput.replace(/\u0301/g, '');

  // 1단계: 살아숨쉰1의 자음(щ→шч, чн→ч-н, дождь→дошть, зж→жж), 통사, 외래어, 야트 규칙 100% 계승
  const alive1Base = compileLivingSpbHyperMax(cleanInputForAlive1, {
    ...flags,
    enableEkanye: false,
  });

  if (!enableEkanye && !enableIceOkanyeBoost) {
    return alive1Base;
  }

  const rawTokens =
    alive1Base.displayText.match(/[А-Яа-яЁёѢѣІіѲѳѴѵ]+|[^А-Яа-яЁёѢѣІіѲѳѴѵ]+/g) ?? [];

  const updatedWordTraces: LivingSpbHyperWordTrace[] = [];
  const ttsParts: string[] = [];
  let wordCursor = 0;

  for (const tok of rawTokens) {
    if (!/[А-Яа-яЁёѢѣІіѲѳѴѵ]/.test(tok)) {
      ttsParts.push(tok);
      continue;
    }

    const baseTrace = alive1Base.wordTraces[wordCursor];
    const explicitSyl = explicitStressMap.get(wordCursor);
    wordCursor += 1;

    if (!baseTrace) {
      ttsParts.push(tok);
      continue;
    }

    const baseLower = baseTrace.baseWord.toLowerCase();
    const isClitic = UNSTRESSED_CLITICS.has(baseLower);
    const resolvedStressSylIdx =
      explicitSyl !== undefined ? explicitSyl : baseTrace.stressSylIdx;

    // 살아숨쉰1 어두 [j] 탈락(если -> эсли) 계승
    let stageWord = baseTrace.ttsWord;
    const nextTags = [...baseTrace.triggeredTags];
    if (enableEkanye && baseLower === 'если') {
      const cap =
        baseTrace.baseWord[0] === baseTrace.baseWord[0].toUpperCase() &&
        baseTrace.baseWord[0] !== baseTrace.baseWord[0].toLowerCase();
      stageWord = cap ? 'Эсли' : 'эсли';
      nextTags.push({
        ruleCode: '축3 어두 э',
        shortTag: 'если→эсли',
        detailKo: '살아숨쉰1 규칙 계승: 어두 [j]를 빼고 단호한 [э́сли]로 개시합니다.',
        pastelHex: '#FFD1DC',
      });
    }

    // 2단계: ② 강세 위치(\u0301)를 보존한 채 전 단어 Е/Я 절대 규칙 적용
    const iceWord = enableEkanye
      ? applySpbAlive2IceToWord(stageWord, {
          resolvedStressSylIdx,
          isUnstressedClitic: isClitic,
          keepRemainingAcute: true,
        })
      : {
          result: stageWord,
          stressedConvertedCount: 0,
          unstressedConvertedCount: 0,
          changed: false,
        };

    // 3단계 (오직 ❄️ 살아숨쉰2 전용): 발트 귀족 О 보존 (강세 о́는 (?!\u0301)로 보호, 단어당 최대 1회 하이픈)
    const okanyeRes = applySpbIceOkanyeBoostToWord(
      iceWord.result,
      baseTrace.baseWord,
      enableIceOkanyeBoost,
    );

    const finalWordTts = sanitizeForEdgeTtsFirewall5(
      dedupeDoubleSoftSignE(okanyeRes.result),
    );
    ttsParts.push(finalWordTts);

    if (iceWord.stressedConvertedCount > 0) {
      nextTags.push({
        ruleCode: '❄️ 살아숨쉰2',
        shortTag: '강세 Е→ЬЭЭ · Я→ЬЙЭЭ (어두·모음뒤 ЙЭЭ)',
        detailKo: `강세 Е/Я를 어두·모음 뒤 연음 오배치 및 어말 이중 ьэ 파열 없이 안전 발화합니다 ("${baseTrace.baseWord}" → "${finalWordTts}").`,
        pastelHex: '#BAE6FD',
      });
    }
    if (iceWord.unstressedConvertedCount > 0) {
      nextTags.push({
        ruleCode: '❄️ 살아숨쉰2',
        shortTag: '무강세 Е→ЬЭ · Я→ЬЙЭ (어두·모음뒤 ЙЭ)',
        detailKo: `모음 뒤(читает→читайэт)·어두(язык→йэзык)에서 ь 오배치를 막고 에까니예를 보존합니다 ("${baseTrace.baseWord}" → "${finalWordTts}").`,
        pastelHex: '#CFFAFE',
      });
    }
    if (okanyeRes.applied) {
      const okanyeLabel =
        okanyeRes.kind === 'loanword'
          ? '외래어 [о] 1회 분절'
          : okanyeRes.kind === 'core'
            ? '발트 귀족 [о] 1회 분절'
            : '전 단어 비강세 [о] 1회 분절';
      nextTags.push({
        ruleCode: '🧊 발트 귀족 О 보존',
        shortTag: okanyeLabel,
        detailKo: `❄️ 살아숨쉰2 전용: 단어당 최대 1회 안전 하이픈(${finalWordTts})으로 오강세 없이 상트페테르부르크 발트 귀족 [о] 음가를 보존합니다.`,
        pastelHex: '#DBEAFE',
      });
    }

    const iceTip =
      iceWord.stressedConvertedCount > 0 ||
      iceWord.unstressedConvertedCount > 0 ||
      okanyeRes.applied
        ? `"${baseTrace.stressedWord}" → "${finalWordTts}": ❄️ 살아숨쉰2${
            okanyeRes.applied ? ' + 🧊 발트 귀족 О 보존(1회 안전 하이픈)' : ''
          } 적용 (모음뒤·어두 ЙЭ · 어말 ьээ→еэ 완충)`
        : baseTrace.coachTip;

    updatedWordTraces.push({
      ...baseTrace,
      ttsWord: finalWordTts,
      triggeredTags: nextTags,
      coachTip: iceTip,
    });
  }

  const rawIceTts = ttsParts.join('');
  const flatIceTts = normalizeSpbFlatIntonation(rawIceTts);
  const safeIceTts = sanitizeForEdgeTtsFirewall5(dedupeDoubleSoftSignE(flatIceTts));

  const updatedWordTokens: SpbUniversalWordToken[] = updatedWordTraces.map((wt, idx) => ({
    index: idx,
    uiWord: wt.baseWord,
    stressedWord: wt.stressedWord,
    ttsWord: sanitizeForEdgeTtsFirewall5(wt.ttsWord),
    ruleApplied: wt.triggeredTags.length > 0 || wt.ttsWord !== wt.baseWord,
  }));

  return {
    ...alive1Base,
    ttsP2gText: safeIceTts,
    chunks45To75: splitRussianAristocraticBreath(safeIceTts),
    wordTraces: updatedWordTraces,
    wordTokens: updatedWordTokens,
  };
}
