// MDSMEDICINE · 쥐룡기어 V1.03 — 49블록(7×7) 빈칸 0% 보장 · 8~10초 초고속 병렬 번역 오케스트레이터
// - 1차 Google GTX → 2차 Google Clients5 → 3차 MyMemory 3중 엔드포인트 자동 폴백
// - 9종 특수/친족 피벗(bo→ne, sa→hi, tg→fa, la→it, he→en, el→en, et→fi, lv→lt, lt→lv) 및 영어 최종 안전망으로 빈칸("") 0% 보장
// - CONCURRENCY = 6 + 55ms 스태거링으로 HTTP 429 차단 방지 (27개 고유 기준언어 → 49블록 팬아웃)
// - 입력 언어와 동일한 기준 언어는 네트워크 0회(0ms) 즉시 원문 배치
// - 기준 언어 완료 즉시 onSlotReady 스트리밍 콜백으로 49개 슬롯 실시간 렌더링

import transCfgRaw from '../config/translation_49blocks_zero_empty_v103.json';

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

export const TRANS_49_ZERO_EMPTY_CONFIG = deepFreeze(transCfgRaw);
export const TRANS_36_ZERO_EMPTY_CONFIG = TRANS_49_ZERO_EMPTY_CONFIG;
const transCfg = TRANS_49_ZERO_EMPTY_CONFIG;

export const SLOT_TO_ENGINE_ID_49_RESILIENT: Readonly<Record<string, string>> = Object.freeze({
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
  N37: 'N37',
  N38: 'N38',
  N39: 'N39',
  N40: 'N40',
  N41: 'N41',
  N42: 'N42',
  N43: 'N43',
  N44: 'N44',
  N45: 'N45',
  N46: 'N46',
  N47: 'N47',
  N48: 'N48',
  N49: 'N49',
});

export const SLOT_TO_ENGINE_ID_36_RESILIENT = SLOT_TO_ENGINE_ID_49_RESILIENT;

export interface SlotTranslationPayload {
  slotId: string;
  baseLang: string;
  baseText: string;
  dialectCompiledText: string;
  ttsCompiledText: string;
}

const MAX_MEMORY_CACHE_ENTRIES = 600;
const memoryCache = new Map<string, string>();
const HANGUL_RE = /[가-힣]/;
const MYMEMORY_ERROR_RE =
  /MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT|INVALID LANGUAGE PAIR|IS AN INVALID TARGET LANGUAGE/i;

function setMemoryCacheLru(key: string, value: string): void {
  if (!value) return;
  if (memoryCache.has(key)) memoryCache.delete(key);
  memoryCache.set(key, value);
  while (memoryCache.size > MAX_MEMORY_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest === undefined) break;
    memoryCache.delete(oldest);
  }
}

export function clearUniversal36TranslationCache(): void {
  memoryCache.clear();
}

// HTML 엔티티 및 불필요 공백 정제
function cleanTranslatedText(raw: string): string {
  return (raw || '')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function isUsableTranslation(candidate: string, targetLang: string, sourceLang: string): boolean {
  const clean = cleanTranslatedText(candidate);
  if (!clean) return false;
  if (MYMEMORY_ERROR_RE.test(clean)) return false;
  // 한국어 원문을 비한국어 목표 언어로 번역했는데 한글이 그대로 돌아온 경우 다음 백업으로 넘김
  if (
    targetLang.toLowerCase() !== 'ko' &&
    sourceLang.toLowerCase() === 'ko' &&
    HANGUL_RE.test(clean)
  ) {
    return false;
  }
  return true;
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

// 1차 엔드포인트: Google GTX
async function tryGoogleGtx(
  text: string,
  sl: string,
  tl: string,
  timeoutMs: number,
  onDetectedSourceLang?: (langCode: string) => void,
): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetchWithTimeout(url, timeoutMs);
  if (!res.ok) throw new Error(`GTX_${res.status}`);
  const data = (await res.json()) as unknown[];
  if (!Array.isArray(data?.[0])) throw new Error('GTX_INVALID');
  if (typeof data?.[2] === 'string' && data[2].trim()) {
    onDetectedSourceLang?.(data[2].trim());
  }
  const joined = (data[0] as unknown[])
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('');
  return cleanTranslatedText(joined);
}

// 2차 엔드포인트: Google Chrome Dict 백업 (clients5)
async function tryGoogleClients5(
  text: string,
  sl: string,
  tl: string,
  timeoutMs: number,
): Promise<string> {
  const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text)}`;
  const res = await fetchWithTimeout(url, timeoutMs);
  if (!res.ok) throw new Error(`C5_${res.status}`);
  const data = (await res.json()) as unknown;
  let str = '';
  if (Array.isArray(data)) {
    const first = data[0];
    if (typeof first === 'string') {
      str = data.filter((v): v is string => typeof v === 'string').join(' ');
    } else if (Array.isArray(first)) {
      str = typeof first[0] === 'string' ? first[0] : '';
    }
  } else if (data && typeof data === 'object') {
    const sentences = (data as { sentences?: Array<{ trans?: string }> }).sentences;
    if (Array.isArray(sentences)) {
      str = sentences.map((s) => s?.trans ?? '').join('');
    }
  }
  return cleanTranslatedText(String(str || ''));
}

// 3차 엔드포인트: MyMemory 백업 (480자 단위 안전 호출)
async function tryMyMemory(
  text: string,
  sl: string,
  tl: string,
  timeoutMs: number,
): Promise<string> {
  const srcLang = !sl || sl === 'auto' ? 'ko' : sl;
  if (srcLang.toLowerCase() === tl.toLowerCase()) return cleanTranslatedText(text);
  const snippet = text.slice(0, 480);
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(snippet)}&langpair=${encodeURIComponent(srcLang)}|${encodeURIComponent(tl)}`;
  const res = await fetchWithTimeout(url, timeoutMs);
  if (!res.ok) throw new Error(`MM_${res.status}`);
  const data = (await res.json()) as { responseData?: { translatedText?: string } };
  return cleanTranslatedText(data?.responseData?.translatedText || '');
}

export interface ResilientSingleTranslateOptions {
  enPivotHint?: string;
  onDetectedSourceLang?: (langCode: string) => void;
}

/**
 * 단일 기준 언어 번역기 (3중 엔드포인트 폴백 + 특수언어 친족 피벗 백업 → 빈칸 0% 보장)
 */
export async function translateSingleLanguageResilient(
  sourceText: string,
  sourceLang: string,
  targetLang: string,
  options?: ResilientSingleTranslateOptions,
): Promise<string> {
  const cleanSrc = cleanTranslatedText(sourceText);
  if (!cleanSrc) return '';

  const normSl = (sourceLang || 'auto').trim().toLowerCase();
  const normTl = targetLang.trim().toLowerCase();

  // 입력 언어와 목표 기준 언어가 같으면 0ms 즉시 반환!
  if (normSl && normSl !== 'auto' && normSl === normTl) {
    return cleanSrc;
  }

  const cacheKey = `${transCfg.cachePrefix}${normSl}->${normTl}::${cleanSrc}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  const timeoutMs = transCfg.pipelineConfig.perAttemptTimeoutMs;
  const maxRetries = Math.max(1, transCfg.pipelineConfig.maxRetriesPerEndpoint);
  const sl = sourceLang || 'auto';

  const attempts: Array<() => Promise<string>> = [
    () => tryGoogleGtx(cleanSrc, sl, targetLang, timeoutMs, options?.onDetectedSourceLang),
    () => tryGoogleClients5(cleanSrc, sl, targetLang, timeoutMs),
    () => tryMyMemory(cleanSrc, sl, targetLang, timeoutMs),
  ];

  for (const fn of attempts) {
    for (let retry = 0; retry < maxRetries; retry++) {
      try {
        const out = await fn();
        if (isUsableTranslation(out, targetLang, sl)) {
          setMemoryCacheLru(cacheKey, out);
          return out;
        }
        // 빈 응답 또는 원문 에코면 즉시 다음 백업 엔드포인트로 전환
        break;
      } catch {
        if (retry + 1 < maxRetries) {
          await new Promise((r) => setTimeout(r, 90 * (retry + 1)));
        }
      }
    }
  }

  // 영어 피벗이 있으면 en → targetLang 1회 재시도 (소수어/고전어 복구율 극대화)
  const enHint = cleanTranslatedText(options?.enPivotHint || '');
  if (enHint && normTl !== 'en') {
    for (const pivotFn of [
      () => tryGoogleGtx(enHint, 'en', targetLang, timeoutMs),
      () => tryGoogleClients5(enHint, 'en', targetLang, timeoutMs),
    ]) {
      try {
        const viaEn = await pivotFn();
        if (isUsableTranslation(viaEn, targetLang, 'en')) {
          setMemoryCacheLru(cacheKey, viaEn);
          return viaEn;
        }
      } catch {
        // continue
      }
    }
  }

  // 특수 언어(bo/sa/tg/la) 최종 안전망: 인접 친족 언어(ne/hi/fa/it) 또는 영어로 반드시 비어있지 않게 생성
  const pivotMap = transCfg.specialPivotFallbackMap as Record<string, string>;
  const pivotLang = pivotMap[normTl] || 'en';
  const pivotSource = enHint && pivotLang !== 'en' ? enHint : cleanSrc;
  const pivotSl = enHint && pivotLang !== 'en' ? 'en' : sl;

  for (const fallbackFn of [
    () => tryGoogleGtx(pivotSource, pivotSl, pivotLang, timeoutMs),
    () => tryGoogleClients5(pivotSource, pivotSl, pivotLang, timeoutMs),
    () => tryMyMemory(pivotSource, pivotSl, pivotLang, timeoutMs),
  ]) {
    try {
      const pivotOut = await fallbackFn();
      if (isUsableTranslation(pivotOut, pivotLang, pivotSl)) {
        setMemoryCacheLru(cacheKey, pivotOut);
        return pivotOut;
      }
    } catch {
      // continue
    }
  }

  // 영어 피벗이라도 확보되어 있으면 한국어 누출 대신 영어 문장으로 안전 복구 (빈칸 0%)
  if (enHint) {
    return enHint;
  }

  // 절대 빈칸("") 반환 금지
  return cleanSrc;
}

/**
 * [36블록 전체 번역 오케스트레이터]
 * - 19개 고유 기준언어를 CONCURRENCY = 5 + 60ms 스태거링으로 병렬 실행 (5~8초 내 완주)
 * - 완료되는 언어마다 즉시 onSlotReady 콜백으로 36개 슬롯을 스트리밍 채움
 * - 각 슬롯별 방언 P2G 컴파일러(SPb G09/B07 포함)를 즉시 연결해 빈칸 0% 보장
 */
export async function translateAll36BlocksResilient(params: {
  sourceText: string;
  detectedSourceLang: string;
  compileSlotDialectAndTts: (
    slotId: string,
    baseLang: string,
    baseTranslated: string,
  ) => {
    dialectText: string;
    ttsText: string;
  };
  onSlotReady: (payload: SlotTranslationPayload) => void;
  onProgress?: (completedSlots: number, totalSlots: number) => void;
  onDetectedSourceLang?: (langCode: string) => void;
  onBaseLangComplete?: (baseLang: string, slotIds: string[], baseTranslated: string) => void;
}): Promise<{
  elapsedMs: number;
  completedSlots: number;
  resultsByBaseLang: Record<string, string>;
}> {
  const startedAt = Date.now();
  const rawEntries = Object.entries(transCfg.baseLanguageFanOutMap) as [string, string[]][];

  // en 및 다중 방언 핵심 언어(pl/ru/de/ar/es/fi/nl)를 최우선 투입해 1~2초 내 화면을 채우고 en 피벗을 선확보
  const priorityOrder = [
    'en',
    'ru',
    'pl',
    'de',
    'ar',
    'es',
    'fi',
    'nl',
    'fr',
    'pt',
    'sv',
    'no',
    'et',
    'lv',
    'lt',
    'el',
    'he',
    'tr',
    'th',
    'bn',
    'km',
    'uz',
    'kk',
    'la',
    'sa',
    'tg',
    'bo',
  ];
  const rankMap = new Map<string, number>();
  priorityOrder.forEach((lang, i) => rankMap.set(lang, i));
  const entries = [...rawEntries].sort(
    (a, b) => (rankMap.get(a[0]) ?? 99) - (rankMap.get(b[0]) ?? 99),
  );

  const concurrency = transCfg.pipelineConfig.concurrency; // 5
  const staggerMs = transCfg.pipelineConfig.staggerDelayMs; // 60ms

  let cursor = 0;
  let completedSlots = 0;
  let enPivotReady =
    params.detectedSourceLang.toLowerCase() === 'en' ? cleanTranslatedText(params.sourceText) : '';
  const resultsByBaseLang: Record<string, string> = {};

  async function worker(workerIdx: number): Promise<void> {
    if (workerIdx > 0) {
      await new Promise((r) => setTimeout(r, workerIdx * staggerMs));
    }
    while (cursor < entries.length) {
      const idx = cursor++;
      const [baseLang, slotIds] = entries[idx];

      const baseTranslated = await translateSingleLanguageResilient(
        params.sourceText,
        params.detectedSourceLang,
        baseLang,
        {
          enPivotHint: enPivotReady,
          onDetectedSourceLang: params.onDetectedSourceLang,
        },
      );

      const safeBase = cleanTranslatedText(baseTranslated) || enPivotReady || cleanTranslatedText(params.sourceText);
      resultsByBaseLang[baseLang] = safeBase;
      if (baseLang === 'en' && safeBase) {
        enPivotReady = safeBase;
      }

      for (const slotId of slotIds) {
        const compiled = params.compileSlotDialectAndTts(slotId, baseLang, safeBase);
        const finalDialect = cleanTranslatedText(compiled.dialectText) || safeBase;
        const finalTts = cleanTranslatedText(compiled.ttsText) || finalDialect;
        params.onSlotReady({
          slotId,
          baseLang,
          baseText: safeBase,
          dialectCompiledText: finalDialect,
          ttsCompiledText: finalTts,
        });
        completedSlots++;
        params.onProgress?.(completedSlots, transCfg.totalBlocks);
      }

      params.onBaseLangComplete?.(baseLang, slotIds, safeBase);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, (_, i) => worker(i)));

  return {
    elapsedMs: Date.now() - startedAt,
    completedSlots,
    resultsByBaseLang,
  };
}
