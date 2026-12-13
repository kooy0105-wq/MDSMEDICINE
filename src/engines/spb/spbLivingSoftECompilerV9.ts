// MDSMEDICINE · 쥐룡기어 V1.03 — 블록 G09 (B07 상트페테르부르크 사투리 ★)
// [🔥 살아숨쉰 상트페테르부르크 초극강모드 V9.1 — 강세 'О' 보호 게이트 통합 컴파일러]
// - 강세 모음이 'о'(о́)인 단어: 비강세 е 원형 유지 (강세 오가 '아'로 무너지는 아카니예 원천 방지)
// - 강세 모음이 а, е, и, у, я, ы, ю 및 ё인 단어: 비강세 е -> ьэ / йэ / э 전면 강화
// - 강세 있는 е́ 자체는 항상 100% 보호

import cfgV91Raw from './spb_living_unstressed_soft_e_v9_1.json';
import goldenV91Raw from './spb_living_unstressed_soft_e_golden_v9_1.json';
import {
  resolveUniversalRussianStressIndex,
  getRussianVowelIndices,
} from './spbUniversalStressCompiler';

function deepFreeze<T>(obj: T): Readonly<T> {
  if (obj && typeof obj === 'object') {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      if (val && typeof val === 'object' && !Object.isFrozen(val)) {
        deepFreeze(val);
      }
    }
  }
  return obj;
}

const cfgV91 = deepFreeze(cfgV91Raw);
const goldenV91 = deepFreeze(goldenV91Raw);

export const SPB_LIVING_SOFT_E_V9_1_CONFIG = cfgV91;
export const SPB_LIVING_SOFT_E_GOLDEN_V9_1 = goldenV91;
export const SPB_LIVING_V9_1_CACHE_PREFIX = cfgV91.cachePrefix;

// Backward-compatible V9 export aliases pointing to V9.1 SSOT
export const SPB_LIVING_SOFT_E_V9_CONFIG = cfgV91;
export const SPB_LIVING_SOFT_E_GOLDEN_V9 = goldenV91;
export const SPB_LIVING_V9_CACHE_PREFIX = cfgV91.cachePrefix;

const RU_VOWEL_RE = /[аеёиоуыэюя]/i;
const ALLOWED_STRESSED_VOWELS = new Set<string>(cfgV91.unstressedSoftERules.allowedStressedVowels);
const SOFT_C = new Set<string>(cfgV91.unstressedSoftERules.softConsonantsInsertSoftSignE);
const HARD_C = new Set<string>(cfgV91.unstressedSoftERules.hardConsonantsInsertPlainE);
const VOWELS = new Set<string>(cfgV91.unstressedSoftERules.vowelsInsertYotE);
const SIGNS = new Set<string>(cfgV91.unstressedSoftERules.signsInsertPlainE);

export interface SoftEInjectionResult {
  word: string;
  applied: boolean;
  blockedByOStress: boolean;
  stressedVowel: string;
  reasonKo: string;
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

/**
 * 단어와 강세 음절 인덱스로부터 실제 강세 모음 문자(а, е, ё, и, о, у, ы, э, ю, я) 추출
 */
export function getStressedVowelChar(word: string, stressSylIdx: number): string {
  const clean = word.replace(/\u0301/g, '').toLowerCase();
  const vowelChars: string[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (RU_VOWEL_RE.test(clean[i])) {
      vowelChars.push(clean[i]);
    }
  }
  return vowelChars[stressSylIdx] ?? '';
}

/**
 * [V9.1 핵심 게이트]
 * - О가 강세일 때: false (비강세 е를 ьэ로 바꾸지 않고 원형 유지 -> 강세 О가 '아'로 무너지는 아카니예 방지)
 * - А, Е, И, У, Я, Ы, Ю가 강세일 때: true (비강세 е -> ьэ 전면 강화)
 * - Ё가 강세일 때: cfgV91.unstressedSoftERules.allowOnStressedYo 따름 (기본 true)
 */
export function shouldInjectUnstressedSoftE(
  originalWordForStress: string,
  stressSylIdx: number,
): { allowed: boolean; blockedByOStress: boolean; stressedVowel: string } {
  const stressedVowel = getStressedVowelChar(originalWordForStress, stressSylIdx);

  if (stressedVowel === 'о' && cfgV91.unstressedSoftERules.blockWhenStressedVowelIsO) {
    return { allowed: false, blockedByOStress: true, stressedVowel };
  }
  if (stressedVowel === 'ё') {
    return {
      allowed: cfgV91.unstressedSoftERules.allowOnStressedYo,
      blockedByOStress: false,
      stressedVowel,
    };
  }
  return {
    allowed: ALLOWED_STRESSED_VOWELS.has(stressedVowel),
    blockedByOStress: false,
    stressedVowel,
  };
}

/**
 * [V9.1 상세 결과 반환형 — 단어 칩 배지 설명 및 ③ TTS읽힘문장 단일 SSOT용]
 */
export function injectStrongUnstressedSoftEWithMeta(
  compiledWord: string,
  originalWordForStress: string,
): SoftEInjectionResult {
  const lowOrig = originalWordForStress.replace(/\u0301/g, '').toLowerCase();

  // 1) 전접어(не, без) 즉시 'ньэ / бьэз' 변환
  const procMap = cfgV91.unstressedSoftERules.procliticSoftEMap as Record<string, string>;
  if (lowOrig in procMap) {
    return {
      word: preserveCase(compiledWord, procMap[lowOrig]),
      applied: true,
      blockedByOStress: false,
      stressedVowel: '',
      reasonKo: '전접어 е→ьэ 강화',
    };
  }

  // 2) 원단어 기준 강세 음절 인덱스 확정
  const { stressSylIdx } = resolveUniversalRussianStressIndex(originalWordForStress);
  const vowelPositions = getRussianVowelIndices(compiledWord);
  if (vowelPositions.length <= 1 || stressSylIdx < 0) {
    return {
      word: compiledWord,
      applied: false,
      blockedByOStress: false,
      stressedVowel: getStressedVowelChar(originalWordForStress, Math.max(0, stressSylIdx)),
      reasonKo: '단음절/미적용',
    };
  }

  // 3) [V9.1 강세 모음 게이트] О 강세 보호 & 7대 모음(А, Е, И, У, Я, Ы, Ю) 허용 판별
  const gate = shouldInjectUnstressedSoftE(originalWordForStress, stressSylIdx);
  if (!gate.allowed) {
    return {
      word: compiledWord,
      applied: false,
      blockedByOStress: gate.blockedByOStress,
      stressedVowel: gate.stressedVowel,
      reasonKo: gate.blockedByOStress
        ? 'О강세 보호: е 원형 유지 (아카니예 방지)'
        : `강세 모음(${gate.stressedVowel}) 유지`,
    };
  }

  // 4) 뒤에서 앞으로 비강세 'е' 전면 치환 (인덱스 밀림 방지)
  let out = compiledWord;
  let changed = false;

  for (let sylIdx = vowelPositions.length - 1; sylIdx >= 0; sylIdx--) {
    // 강세 음절 자체의 'е́'는 100% 보호
    if (sylIdx === stressSylIdx) continue;

    const pos = vowelPositions[sylIdx];
    const ch = out[pos];
    if (!ch || ch.toLowerCase() !== 'е') continue;

    const prev = pos > 0 ? out[pos - 1].toLowerCase() : '';
    const prev2 = pos > 1 ? out[pos - 2].toLowerCase() : '';

    let replacement = 'е';
    if (pos === 0 || VOWELS.has(prev)) {
      replacement = 'йэ';
    } else if (SIGNS.has(prev) || HARD_C.has(prev)) {
      replacement = 'э';
    } else if (SOFT_C.has(prev)) {
      if (prev === 'ч' && prev2 === 'ш' && cfgV91.unstressedSoftERules.forbidAfterShchCluster) {
        replacement = 'е';
      } else {
        replacement = 'ьэ';
      }
    }

    if (replacement !== 'е') {
      out = out.slice(0, pos) + replacement + out.slice(pos + 1);
      changed = true;
    }
  }

  return {
    word: preserveCase(compiledWord, out),
    applied: changed,
    blockedByOStress: false,
    stressedVowel: gate.stressedVowel,
    reasonKo: changed ? `V9.1 (${gate.stressedVowel.toUpperCase()}강세) 비강세 е→ьэ 강화` : '변경 없음',
  };
}

/**
 * [호환 래퍼] 기존 문자열 반환 시그니처 100% 유지
 */
export function injectStrongUnstressedSoftE(
  compiledWord: string,
  originalWordForStress: string,
): string {
  return injectStrongUnstressedSoftEWithMeta(compiledWord, originalWordForStress).word;
}
