// MDSMEDICINE · B07 상트페테르부르크 [❄️ 살아숨쉰2] 얼음버튼 전역 음운 변환 컴파일러
// - 1단계: 기존 [🔥 살아숨쉰1] (living_spb_hyper_max) 규칙 100% 계승 실행
// - 2단계: 모든 러시아어 단어의 강세 있는 Е, Я -> ЬЭЭ (ьээ), 강세 없는 Е, Я -> ЬЭ (ьэ) 일괄 변환
// - 3단계: 연음부호 중복(ььэ -> ьэ, ььээ -> ьээ) 충돌 방지 및 Firewall 5 TTS 안전 정제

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
  buildUniversalSpbFlatChunks,
  type SpbUniversalWordToken,
} from './spbUniversalLivingEngine';
import { applySpbIceOkanyeBoostToWord } from './spbOkanyeEngine';

export const SPB_ALIVE2_ICE_CONFIG = alive2ConfigRaw;

export interface SpbAlive2IceCompileFlags extends LivingSpbHyperCompileFlags {
  enableIceOkanyeBoost?: boolean; // 기본 true (🧊 오까니예 강화 ON/OFF)
}

const COMBINING_ACUTE = '\u0301';
const RU_WORD_WITH_ACUTE_RE = /[А-Яа-яЁё\u0301]+/g;
const RU_VOWEL_GLOBAL_RE = /[АЕЁИОУЫЭЮЯаеёиоуыэюя]/g;
const UNSTRESSED_CLITICS = new Set(['не', 'без', 'же', 'ли', 'бы', 'то', 'ка']);

/**
 * 연음부호 중복 충돌 방지 후처리:
 * - ььэ -> ьэ, ььээ -> ьээ (대소문자 보존)
 */
export function dedupeDoubleSoftSignE(text: string): string {
  return text.replace(/[ьЬ]{2,}(?=[эЭ])/g, (m) => (m[0] === 'Ь' ? 'Ь' : 'ь'));
}

/**
 * 단일 러시아어 단어에 [❄️ 살아숨쉰2] Е/Я 규칙 적용:
 * - 명시적 강세 부호(\u0301)가 있는 е́/я́ -> ьээ (Е́/Я́ -> ЬЭЭ)
 * - 강세 부호가 없고 앱 내 강세 사전(resolvedStressSylIdx)이 제공되면 해당 음절에 \u0301 부여 후 변환
 * - 단음절어(모음 1개, 무강세 접어 제외)는 강세 모음으로 판정하여 ьээ (ЬЭЭ)
 * - 그 외 강세 없는 모든 е/я -> ьэ (Е/Я -> ЬЭ)
 * - 최종적으로 ььэ -> ьэ / ььээ -> ьээ 충돌 방지 정리
 */
export function applySpbAlive2IceToWord(
  word: string,
  options?: {
    resolvedStressSylIdx?: number | null;
    isUnstressedClitic?: boolean;
  },
): {
  result: string;
  stressedConvertedCount: number;
  unstressedConvertedCount: number;
  changed: boolean;
} {
  if (!/[еяЕЯ]/.test(word)) {
    const cleaned = dedupeDoubleSoftSignE(word);
    return {
      result: cleaned,
      stressedConvertedCount: 0,
      unstressedConvertedCount: 0,
      changed: cleaned !== word,
    };
  }

  let working = word;
  const hasExplicitStress = /\u0301/.test(working);
  const vowelMatches = working.match(RU_VOWEL_GLOBAL_RE);
  const vowelCount = vowelMatches ? vowelMatches.length : 0;
  const cleanLower = working.replace(/\u0301/g, '').toLowerCase();
  const isClitic =
    options?.isUnstressedClitic ?? UNSTRESSED_CLITICS.has(cleanLower);

  // 앱 강세 사전에서 확정된 강세 위치가 있고 명시적 \u0301가 없으면 해당 음절에 \u0301 부여
  if (
    !hasExplicitStress &&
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

  const nowHasExplicitStress = /\u0301/.test(working);
  let stressedConvertedCount = 0;
  let unstressedConvertedCount = 0;
  let transformed = working;

  if (nowHasExplicitStress) {
    transformed = transformed.replace(/[ея]\u0301/g, () => {
      stressedConvertedCount += 1;
      return 'ьээ';
    });
    transformed = transformed.replace(/[ЕЯ]\u0301/g, () => {
      stressedConvertedCount += 1;
      return 'ЬЭЭ';
    });
    transformed = transformed.replace(/[ея]/g, () => {
      unstressedConvertedCount += 1;
      return 'ьэ';
    });
    transformed = transformed.replace(/[ЕЯ]/g, () => {
      unstressedConvertedCount += 1;
      return 'ЬЭ';
    });
  } else if (vowelCount === 1 && !isClitic) {
    // 모음이 1개뿐인 단음절어는 강세 모음 (예: лес -> льээс, я -> ьээ)
    transformed = transformed.replace(/[ея]/g, () => {
      stressedConvertedCount += 1;
      return 'ьээ';
    });
    transformed = transformed.replace(/[ЕЯ]/g, () => {
      stressedConvertedCount += 1;
      return 'ЬЭЭ';
    });
  } else {
    // 강세 없는 접어 및 강세 표기 없는 무강세 е/я -> ьэ 일괄 적용
    transformed = transformed.replace(/[ея]/g, () => {
      unstressedConvertedCount += 1;
      return 'ьэ';
    });
    transformed = transformed.replace(/[ЕЯ]/g, () => {
      unstressedConvertedCount += 1;
      return 'ЬЭ';
    });
  }

  // 3단계: 연음부호 중복 충돌 방지 (ььэ -> ьэ, ььээ -> ьээ) 및 잔여 결합 강세부호 정제
  transformed = dedupeDoubleSoftSignE(transformed);
  // 다른 모음(а́, о́ 등)에 임시 부착된 \u0301는 호출 측에서 TTS 정제 가능하도록 유지하거나
  // 살아숨쉰2 단독 호출 시에는 그대로 보존 (단, 위에서 사전으로 주입한 경우만 제거)
  if (!hasExplicitStress) {
    transformed = transformed.replace(/\u0301/g, '');
  }

  return {
    result: transformed,
    stressedConvertedCount,
    unstressedConvertedCount,
    changed: transformed !== word.replace(/\u0301/g, ''),
  };
}

/**
 * 상트페테르부르크 [❄️ 살아숨쉰2] 얼음버튼 전역 변환 엔진 (명세 표준 시그니처)
 * - 1단계: 기존 [살아숨쉰1] 규칙 전체 적용
 * - 2단계: 모든 단어의 강세 있는 Е/Я -> ЬЭЭ, 강세 없는 Е/Я -> ЬЭ 일괄 적용
 * - 3단계: 연음부호 중복(ььэ -> ьэ, ььээ -> ьээ) 충돌 방지
 */
export function applySpbAlive2IceRule(
  text: string,
  applySpbAlive1Rule: (input: string) => string,
): string {
  // 1단계: 살아숨쉰1의 모든 규칙을 먼저 적용
  let result = applySpbAlive1Rule(text);

  // 2단계: 단어 단위로 순회하며 모든 러시아어 단어에 Е/Я 규칙 일괄 적용
  result = result.replace(RU_WORD_WITH_ACUTE_RE, (word) => {
    const hasExplicitStress = /\u0301/.test(word);
    const vowelMatches = word.match(RU_VOWEL_GLOBAL_RE);
    const vowelCount = vowelMatches ? vowelMatches.length : 0;

    let transformed = word;

    if (hasExplicitStress) {
      // 강세 있는 Е́, Я́ -> ьээ / ЬЭЭ
      transformed = transformed.replace(/[ея]\u0301/g, 'ьээ');
      transformed = transformed.replace(/[ЕЯ]\u0301/g, 'ЬЭЭ');
      // 강세 없는 나머지 е, я -> ьэ / ЬЭ
      transformed = transformed.replace(/[ея]/g, 'ьэ');
      transformed = transformed.replace(/[ЕЯ]/g, 'ЬЭ');
    } else if (vowelCount === 1) {
      // 모음이 1개뿐인 단음절어는 해당 모음이 강세 모음 (예: лес -> льээс, я -> ьээ)
      transformed = transformed.replace(/[ея]/g, 'ьээ');
      transformed = transformed.replace(/[ЕЯ]/g, 'ЬЭЭ');
    } else {
      // 강세 표기가 없는 다음절어의 경우 무강세 에까니예(ьэ) 일괄 적용
      transformed = transformed.replace(/[ея]/g, 'ьэ');
      transformed = transformed.replace(/[ЕЯ]/g, 'ЬЭ');
    }

    // 3단계: 연음부호 중복 방지 (ььэ -> ьэ, ььээ -> ьээ)
    transformed = dedupeDoubleSoftSignE(transformed);

    return transformed;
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
 * [메인 컴파일러] B07 상트페테르부르크 ❄️ 살아숨쉰2 얼음버튼 통합 파이프라인
 * 1. 살아숨쉰1 (`compileLivingSpbHyperMax`)을 100% 그대로 먼저 실행
 * 2. 단어별 확정 강세 위치(명시적 \u0301 또는 3500 강세 사전)를 반영하여
 *    모든 단어의 강세 Е/Я -> ЬЭЭ, 무강세 Е/Я -> ЬЭ 일괄 변환
 * 3. Display(화면 표기)는 정통 원문 유지, Speech(ttsP2gText & wordTokens[].ttsWord)에
 *    ьээ/ьэ 변환 + Firewall 5 안전 정제 적용
 */
export function compileSpbAlive2Ice(
  rawRussianInput: string,
  flags: SpbAlive2IceCompileFlags = {},
): LivingSpbHyperResult {
  const enableEkanye = flags.enableEkanye ?? true;
  const enableIceOkanyeBoost = flags.enableIceOkanyeBoost ?? true;
  const explicitStressMap = extractExplicitWordStressMap(rawRussianInput);
  const cleanInputForAlive1 = rawRussianInput.replace(/\u0301/g, '');

  // 1단계: 살아숨쉰1 규칙 100% 계승 실행 (불가침 원형 그대로 호출)
  const alive1 = compileLivingSpbHyperMax(cleanInputForAlive1, flags);

  if (!enableEkanye && !enableIceOkanyeBoost) {
    return alive1;
  }

  // 원문 토큰 구조 재구성 (공백·구두점 100% 보존)
  const rawTokens =
    alive1.displayText.match(/[А-Яа-яЁёѢѣІіѲѳѴѵ]+|[^А-Яа-яЁёѢѣІіѲѳѴѵ]+/g) ?? [];

  const updatedWordTraces: LivingSpbHyperWordTrace[] = [];
  const ttsParts: string[] = [];
  let wordCursor = 0;

  for (const tok of rawTokens) {
    if (!/[А-Яа-яЁёѢѣІіѲѳѴѵ]/.test(tok)) {
      ttsParts.push(tok);
      continue;
    }

    const baseTrace = alive1.wordTraces[wordCursor];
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

    // 2단계 + 3단계: 살아숨쉰1 결과 단어(baseTrace.ttsWord) 위에 ❄️ 살아숨쉰2 Е/Я -> ЬЭЭ / ЬЭ 일괄 적용
    const iceWord = enableEkanye
      ? applySpbAlive2IceToWord(baseTrace.ttsWord, {
          resolvedStressSylIdx,
          isUnstressedClitic: isClitic,
        })
      : {
          result: baseTrace.ttsWord,
          stressedConvertedCount: 0,
          unstressedConvertedCount: 0,
          changed: false,
        };

    // 4단계 (TTS Speech 전용): 🧊 오까니예 강화 (외래어 + 핵심 고빈도 о + 3음절 이상 첫 о 경량 하이픈 보호)
    const okanyeRes = applySpbIceOkanyeBoostToWord(
      iceWord.result,
      baseTrace.baseWord,
      enableIceOkanyeBoost,
    );

    const finalWordTts = sanitizeForEdgeTtsFirewall5(okanyeRes.result);
    ttsParts.push(finalWordTts);

    const nextTags = [...baseTrace.triggeredTags];
    if (iceWord.stressedConvertedCount > 0) {
      nextTags.push({
        ruleCode: '❄️ 살아숨쉰2',
        shortTag: '강세 Е/Я→ЬЭЭ',
        detailKo: `강세 있는 Е/Я를 맑고 또렷한 연음 장모음 'ьээ'([ʲeː])로 고정 발화합니다 ("${baseTrace.baseWord}" → "${finalWordTts}").`,
        pastelHex: '#BAE6FD',
      });
    }
    if (iceWord.unstressedConvertedCount > 0) {
      nextTags.push({
        ruleCode: '❄️ 살아숨쉰2',
        shortTag: '무강세 Е/Я→ЬЭ',
        detailKo: `강세 없는 모든 Е/Я가 모스크바식 [и]로 무너지지 않도록 'ьэ'([ʲe])로 강제 보존합니다 ("${baseTrace.baseWord}" → "${finalWordTts}").`,
        pastelHex: '#CFFAFE',
      });
    }
    if (okanyeRes.applied) {
      const okanyeLabel =
        okanyeRes.kind === 'loanword'
          ? '외래어 [о] 빙결'
          : okanyeRes.kind === 'core'
            ? '고빈도 [о] 빙결'
            : '3음절 첫 [о] 빙결';
      nextTags.push({
        ruleCode: '🧊 오까니예 강화',
        shortTag: okanyeLabel,
        detailKo: `비강세 'о'가 모스크바식 [а]로 무너지지 않도록 하이픈 경량 분절(${finalWordTts})로 상트페테르부르크·북방 [о] 음가를 빙결 보존합니다.`,
        pastelHex: '#DBEAFE',
      });
    }

    const iceTip =
      iceWord.stressedConvertedCount > 0 ||
      iceWord.unstressedConvertedCount > 0 ||
      okanyeRes.applied
        ? `"${baseTrace.stressedWord}" → "${finalWordTts}": ❄️ 살아숨쉰2${
            okanyeRes.applied ? ' + 🧊 오까니예 강화' : ''
          } 적용 (강세 Е/Я→ьээ · 무강세 Е/Я→ьэ${
            okanyeRes.applied ? ' · 비강세 о 빙결 보존' : ''
          })`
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
    ...alive1,
    ttsP2gText: safeIceTts,
    chunks45To75: buildUniversalSpbFlatChunks(safeIceTts),
    wordTraces: updatedWordTraces,
    wordTokens: updatedWordTokens,
  };
}
