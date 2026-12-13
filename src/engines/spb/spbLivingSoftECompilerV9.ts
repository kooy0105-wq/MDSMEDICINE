// MDSMEDICINE · 쥐룡기어 V1.03 — 블록 G09 (B07 상트페테르부르크 사투리 ★)
// [🔥 살아숨쉰 상트페테르부르크 초극강모드 V9 — 강세 없는 모든 'е → ьэ' 전면 주입 순수 컴파일러]
// - 연자음(б,в,г,д,з,к,л,м,н,п,р,с,т,ф,х,ч) 뒤 강세 없는 е → ьэ (шч 직후 보호)
// - 전접어 не / без → ньэ / бьэз 전면 적용
// - 경음(ж,ш,ц) 및 ь/ъ 뒤 강세 없는 е → э (ььэ·ъьэ 중복 방지)
// - 어두 및 모음 뒤 강세 없는 е → йэ (ыьэ·иьэ 502 원천 차단)
// - 강세 있는 е́ 100% 보호

import cfgV9Raw from './spb_living_unstressed_soft_e_v9.json';
import goldenV9Raw from './spb_living_unstressed_soft_e_golden_v9.json';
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

export const SPB_LIVING_SOFT_E_V9_CONFIG = deepFreeze(cfgV9Raw);
export const SPB_LIVING_SOFT_E_GOLDEN_V9 = deepFreeze(goldenV9Raw);
export const SPB_LIVING_V9_CACHE_PREFIX = SPB_LIVING_SOFT_E_V9_CONFIG.cachePrefix;

const SOFT_C = new Set(SPB_LIVING_SOFT_E_V9_CONFIG.unstressedSoftERules.softConsonantsInsertSoftSignE);
const HARD_C = new Set(SPB_LIVING_SOFT_E_V9_CONFIG.unstressedSoftERules.hardConsonantsInsertPlainE);
const VOWELS = new Set(SPB_LIVING_SOFT_E_V9_CONFIG.unstressedSoftERules.vowelsInsertYotE);
const SIGNS = new Set(SPB_LIVING_SOFT_E_V9_CONFIG.unstressedSoftERules.signsInsertPlainE);

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

/**
 * [V9 핵심] 강세 없는 모든 'е' 자리에 'ьэ'를 강하게 주입하는 순수 컴파일러
 * - 강세 음절(sylIdx === stressSylIdx)의 'е́'는 절대 건드리지 않고 보호
 * - 연자음/ч 뒤 강세 없는 'е' -> 'ьэ' (단, шч 직후 중복 방지)
 * - 경음(ж/ш/ц) 및 ь/ъ 뒤 강세 없는 'е' -> 'э'
 * - 어두/모음 뒤 강세 없는 'е' -> 'йэ' (TTS 502 및 비정상 철자 원천 차단)
 */
export function injectStrongUnstressedSoftE(
  compiledWord: string,
  originalWordForStress: string,
  stressSylIdxOverride?: number,
): string {
  const lowOrig = originalWordForStress.replace(/\u0301/g, '').toLowerCase();

  // 1) 전접어(не, без) 즉시 'ньэ / бьэз' 변환
  const procMap = SPB_LIVING_SOFT_E_V9_CONFIG.unstressedSoftERules
    .procliticSoftEMap as Record<string, string>;
  if (Object.prototype.hasOwnProperty.call(procMap, lowOrig)) {
    return preserveCase(compiledWord, procMap[lowOrig]);
  }

  // 2) 원단어 기준 강세 음절 인덱스 확정 (100% 보장)
  const resolvedStress =
    typeof stressSylIdxOverride === 'number'
      ? stressSylIdxOverride
      : resolveUniversalRussianStressIndex(originalWordForStress).stressSylIdx;
  const vowelPositions = getRussianVowelIndices(compiledWord);
  if (vowelPositions.length <= 1 || resolvedStress < 0) return compiledWord;

  // 뒤에서 앞으로 치환해야 인덱스 밀림이 발생하지 않음
  let out = compiledWord;
  for (let sylIdx = vowelPositions.length - 1; sylIdx >= 0; sylIdx--) {
    // 강세 음절 자체는 100% 보호!
    if (sylIdx === resolvedStress) continue;

    const pos = vowelPositions[sylIdx];
    const ch = out[pos];
    if (!ch || ch.toLowerCase() !== 'е') continue;

    const prev = pos > 0 ? out[pos - 1].toLowerCase() : '';
    const prev2 = pos > 1 ? out[pos - 2].toLowerCase() : '';

    let replacement = 'е';
    if (pos === 0 || VOWELS.has(prev)) {
      // 어두 또는 모음 뒤 -> 'йэ' (свежыйэ, вкусныйэ, йэшчё)
      replacement = 'йэ';
    } else if (SIGNS.has(prev) || HARD_C.has(prev)) {
      // ь, ъ 또는 경음(ж, ш, ц) 뒤 -> 'э' (중복 ььэ 방지)
      replacement = 'э';
    } else if (SOFT_C.has(prev)) {
      // шч 직후는 파찰음 강세 이탈 방지를 위해 'е' 보호
      if (
        prev === 'ч' &&
        prev2 === 'ш' &&
        SPB_LIVING_SOFT_E_V9_CONFIG.unstressedSoftERules.forbidAfterShchCluster
      ) {
        replacement = 'е';
      } else {
        // ★ 핵심: 연자음 + 강세 없는 е -> 'ьэ' 강력 주입!
        replacement = 'ьэ';
      }
    }

    if (replacement !== 'е') {
      out = out.slice(0, pos) + replacement + out.slice(pos + 1);
    }
  }

  return preserveCase(compiledWord, out);
}
