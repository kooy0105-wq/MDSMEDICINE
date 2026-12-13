// MDSMEDICINE · 쥐룡기어 V1.03 — 36블록 장문 10초 이내(3~7초) 초고속 병렬번역 엔진
// - 36회 중복 번역 호출 → 19개 고유 기준 언어(fi, pl, ru, de, ar, en, sa, bn, bo, th, km, la, fr, es, pt, tr, tg, uz, kk)로 절반 축소
// - CONCURRENCY = 10 동시 병렬 실행 + 개별 타임아웃 6500ms + 전체 예산 9500ms
// - 기준 언어 1회 완료 즉시 사투리 슬롯 전체(pl→G03~G07, de→G10~G13, ar→G14~G18, ru→G08~G09, en→G19~G21, es→G29~G31, fi→G01~G02)에 0ms 로컬 분배
// - 동일 문장 재입력 시 메모리 LRU 캐시 0ms 즉시 반환

import fastCfgRaw from '../config/fast_translate_base_lang_map_v103.json';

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

export const FAST_TRANSLATE_10S_CONFIG = deepFreeze(fastCfgRaw);
export const FAST_TRANSLATE_CONCURRENCY = FAST_TRANSLATE_10S_CONFIG.concurrency; // 10
export const FAST_TRANSLATE_REQUEST_TIMEOUT_MS = FAST_TRANSLATE_10S_CONFIG.perRequestTimeoutMs; // 6500
export const FAST_TRANSLATE_MAX_BUDGET_MS = FAST_TRANSLATE_10S_CONFIG.maxTotalBudgetMs; // 9500

export const SLOT_TO_ENGINE_ID_36: Readonly<Record<string, string>> = Object.freeze({
  G01: 'B01',
  G02: 'B02',
  G03: 'B03',
  G04: 'B04',
  G05: 'B05',
  G06: 'N01',
  G07: 'N02',
  G08: 'B06',
  G09: 'B07',
  G10: 'B08',
  G11: 'B09',
  G12: 'N03',
  G13: 'N04',
  G14: 'B10',
  G15: 'B11',
  G16: 'B12',
  G17: 'N05',
  G18: 'N06',
  G19: 'B13',
  G20: 'B14',
  G21: 'B15',
  G22: 'B16',
  G23: 'B17',
  G24: 'N07',
  G25: 'N08',
  G26: 'N09',
  G27: 'B18',
  G28: 'B19',
  G29: 'B20',
  G30: 'B21',
  G31: 'B22',
  G32: 'B23',
  G33: 'N10',
  G34: 'N11',
  G35: 'B24',
  G36: 'B25',
});

const MAX_LANG_LRU_ENTRIES = 320;
const translationLruCache = new Map<string, string>();

export function getFastTranslationLru(baseLang: string, sourceText: string): string | undefined {
  const key = `${baseLang}::${sourceText.trim()}`;
  const hit = translationLruCache.get(key);
  if (hit !== undefined) {
    translationLruCache.delete(key);
    translationLruCache.set(key, hit);
  }
  return hit;
}

export function setFastTranslationLru(baseLang: string, sourceText: string, translated: string): void {
  const cleanSrc = sourceText.trim();
  const cleanVal = translated.trim();
  if (!cleanSrc || !cleanVal) return;
  const key = `${baseLang}::${cleanSrc}`;
  if (translationLruCache.has(key)) {
    translationLruCache.delete(key);
  }
  translationLruCache.set(key, cleanVal);
  while (translationLruCache.size > MAX_LANG_LRU_ENTRIES) {
    const oldest = translationLruCache.keys().next().value;
    if (oldest === undefined) break;
    translationLruCache.delete(oldest);
  }
}

export function clearFastTranslationLru(): void {
  translationLruCache.clear();
}

export interface FastTranslateCallbacks {
  translateSingleBaseLang: (text: string, targetLang: string, timeoutMs: number) => Promise<string>;
  onSlotTranslated: (slotId: string, baseLang: string, translatedText: string) => void;
  onBaseLangFinished?: (baseLang: string, targetSlots: readonly string[], translatedText: string) => void;
  extraAuxLangs?: readonly string[]; // e.g., ['ko', 'zh-CN'] 헤더 번역 동시 합류
  prioritizeLangs?: readonly string[]; // 먼저 실행할 우선 기준 언어 (예: ['en', 'ko', 'pl', 'ru', 'de', 'ar'])
}

export interface FastTranslate10sSummary {
  baseLangCount: number;
  succeededBaseLangs: number;
  cacheHits: number;
  elapsedMs: number;
  resultsByBaseLang: Record<string, string>;
}

/**
 * 36블록 장문 번역 10초 이내 완료 메인 스케줄러:
 * - 19개 고유 기준 언어만 CONCURRENCY = 10으로 동시 실행 (단 2라운드 완료!)
 * - 각 기준 언어가 끝나는 즉시 짝꿍 사투리 슬롯 전체에 0ms 팬아웃 전달
 * - 메모리 LRU 캐시 히트 시 네트워크 0회, 0ms 즉시 완료
 */
export async function translateAll36BlocksUnder10s(
  sourceText: string,
  callbacks: FastTranslateCallbacks,
): Promise<FastTranslate10sSummary> {
  const clean = sourceText.trim();
  const startedAt = Date.now();
  if (!clean) {
    return {
      baseLangCount: 0,
      succeededBaseLangs: 0,
      cacheHits: 0,
      elapsedMs: 0,
      resultsByBaseLang: {},
    };
  }

  const baseEntries = Object.entries(FAST_TRANSLATE_10S_CONFIG.baseLanguageFanOutMap) as [
    string,
    readonly string[],
  ][];

  const auxEntries: [string, readonly string[]][] = (callbacks.extraAuxLangs ?? [])
    .filter((lang) => !Object.prototype.hasOwnProperty.call(FAST_TRANSLATE_10S_CONFIG.baseLanguageFanOutMap, lang))
    .map((lang) => [lang, [] as const]);

  const allEntries: [string, readonly string[]][] = [...baseEntries, ...auxEntries];

  // 우선 언어(예: en, ko, pl, ru, de, ar, es, fi, fr)를 Round 1에 먼저 배치해 체감 대기 1~2초 달성
  if (callbacks.prioritizeLangs && callbacks.prioritizeLangs.length > 0) {
    const priorityRank = new Map<string, number>();
    callbacks.prioritizeLangs.forEach((lang, idx) => priorityRank.set(lang, idx));
    allEntries.sort((a, b) => {
      const ra = priorityRank.get(a[0]) ?? 999;
      const rb = priorityRank.get(b[0]) ?? 999;
      return ra - rb;
    });
  }

  const concurrency = FAST_TRANSLATE_10S_CONFIG.concurrency; // 10
  const baseTimeoutMs = FAST_TRANSLATE_10S_CONFIG.perRequestTimeoutMs; // 6500
  const maxBudgetMs = FAST_TRANSLATE_10S_CONFIG.maxTotalBudgetMs; // 9500

  let cursor = 0;
  let cacheHits = 0;
  let succeededBaseLangs = 0;
  const resultsByBaseLang: Record<string, string> = {};

  async function worker(): Promise<void> {
    while (cursor < allEntries.length) {
      const idx = cursor++;
      const [baseLang, targetSlots] = allEntries[idx];

      let translated = getFastTranslationLru(baseLang, clean);
      if (translated) {
        cacheHits += 1;
      } else {
        const elapsed = Date.now() - startedAt;
        const remainingBudget = Math.max(1500, maxBudgetMs - elapsed);
        const effectiveTimeout = Math.min(baseTimeoutMs, remainingBudget);
        try {
          translated = await callbacks.translateSingleBaseLang(clean, baseLang, effectiveTimeout);
          if (translated && translated.trim()) {
            translated = translated.trim();
            setFastTranslationLru(baseLang, clean, translated);
          } else {
            translated = '';
          }
        } catch {
          translated = '';
        }
      }

      if (translated) {
        resultsByBaseLang[baseLang] = translated;
        if (targetSlots.length > 0) {
          succeededBaseLangs += 1;
          // 1회 번역 결과를 해당 언어권 사투리 슬롯 전체(예: pl -> G03~G07)에 0ms 즉시 분배!
          for (const slotId of targetSlots) {
            callbacks.onSlotTranslated(slotId, baseLang, translated);
          }
        }
        callbacks.onBaseLangFinished?.(baseLang, targetSlots, translated);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, allEntries.length) }, () => worker()),
  );

  return {
    baseLangCount: baseEntries.length,
    succeededBaseLangs,
    cacheHits,
    elapsedMs: Date.now() - startedAt,
    resultsByBaseLang,
  };
}
