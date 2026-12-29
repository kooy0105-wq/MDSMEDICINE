// MDSMEDICINE · 쥐룡기어 V1.05 — 49블록(7×7) 전 언어 범용(sl=auto 고정) 초고속 병렬 번역 오케스트레이터
// - 클라이언트 휴리스틱 자동캐치(sl=es, sl=pl 등 오추정) 및 잘못된 스킵 조건(sourceLang === targetLang) 완전 제거
// - 모든 원문 요청을 UTF-8 안전 인코딩(encodeURIComponent) + sl=auto 고정으로 전송 (네덜란드어·서프리슬란트어·조지아어·한국어·러시아어·아랍어 등 전 언어 무손실)
// - 1차 Google GTX(sl=auto) → 2차 Google Clients5(sl=auto) → 3차 영어 피벗/MyMemory 3중 폴백 + 10종 친족 피벗으로 빈칸("") 0% 보장
// - CONCURRENCY = 6 + 55ms 스태거링으로 HTTP 429 차단 방지 (28개 고유 기준언어 → 49블록 팬아웃)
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
  FY: 'FY',
  N38: 'N38',
  N39: 'N39',
  N40: 'N40',
  N41: 'N41',
  N42: 'N43',
  N43: 'N44',
  N44: 'N45',
  N45: 'N46',
  N46: 'N47',
  N47: 'KA',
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
const GEORGIAN_GLOBAL_RE = /[\u10A0-\u10FF]/g;
const MYMEMORY_ERROR_RE =
  /MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT|INVALID LANGUAGE PAIR|IS AN INVALID TARGET LANGUAGE|NO QUERY SPECIFIED/i;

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

/**
 * [V1.04] 타겟 언어 코드 정규화 (49블록 표준어 코드 매핑)
 */
export function normalizeTargetLang(code: string): string {
  const c = (code || '').trim().toLowerCase();
  if (!c) return 'en';
  if (c === 'zh' || c === 'zh-cn' || c === 'zh-hans') return 'zh-CN';
  if (c.startsWith('zh-tw') || c.startsWith('zh-hant')) return 'zh-TW';
  if (c.startsWith('nl')) return 'nl';
  if (c.startsWith('fy')) return 'fy';
  if (c.startsWith('ru')) return 'ru';
  if (c.startsWith('pl')) return 'pl';
  if (c.startsWith('de')) return 'de';
  if (c.startsWith('fi')) return 'fi';
  if (c.startsWith('et')) return 'et';
  if (c.startsWith('ka')) return 'ka';
  if (c.startsWith('ko')) return 'ko';
  if (c.startsWith('en')) return 'en';
  if (c.startsWith('la')) return 'la';
  return c.split('-')[0];
}

function isUsableTranslation(candidate: string, targetLang: string, sourceText: string): boolean {
  const clean = cleanTranslatedText(candidate);
  if (!clean) return false;
  if (MYMEMORY_ERROR_RE.test(clean)) return false;

  const normTl = normalizeTargetLang(targetLang).toLowerCase();

  // 한국어 원문을 비한국어 목표 언어로 번역했는데 한글이 그대로 돌아온 경우 다음 백업으로 전환
  if (normTl !== 'ko' && HANGUL_RE.test(sourceText) && HANGUL_RE.test(clean)) {
    return false;
  }

  // 조지아어(U+10A0–U+10FF) 원문을 비조지아어 목표 언어로 번역했는데 조지아어 문자가 2자 이상 누출된 경우 다음 백업으로 전환
  if (normTl !== 'ka' && /[\u10A0-\u10FF]/.test(sourceText)) {
    const kaCount = (clean.match(GEORGIAN_GLOBAL_RE) ?? []).length;
    if (kaCount >= 2) {
      return false;
    }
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

/**
 * [V1.04] 자동캐치 완전 삭제 — 전 언어 범용 번역 함수 (sl=auto 완전 고정)
 * - 한국어, 네덜란드어, 조지아어, 러시아어, 아랍어 등 어떤 언어를 넣어도 UTF-8 안전 인코딩 + sl=auto로 정확히 번역
 */
export async function translateUniversal(
  rawText: string,
  targetLangCode: string,
  workerBaseUrl?: string,
  timeoutMs = 5500,
): Promise<string> {
  const text = cleanTranslatedText(rawText);
  if (!text) return '';

  // 1) 항상 sourceLang을 'auto'로 고정 (클라이언트 추측 sl=es, sl=pl 주입 원천 차단)
  const sl = 'auto';
  const tl = normalizeTargetLang(targetLangCode);

  const normalizedWorker = workerBaseUrl?.trim().replace(/\/+$/, '');
  const endpoint = normalizedWorker
    ? `${normalizedWorker}/translate?sl=${sl}&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text)}`
    : `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;

  const res = await fetchWithTimeout(endpoint, timeoutMs);
  if (!res.ok) {
    throw new Error(`Translation failed (${tl}): HTTP ${res.status}`);
  }

  const data = (await res.json()) as unknown;

  // Google GTX 응답 파싱: data[0]의 모든 문장 조각 결합
  if (Array.isArray(data) && Array.isArray(data[0])) {
    const translated = cleanTranslatedText(
      (data[0] as unknown[])
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join(''),
    );
    return translated || text;
  }

  // Worker JSON 응답 파싱 ({ translatedText } 또는 { text })
  if (data && typeof data === 'object') {
    const obj = data as { translatedText?: string; text?: string };
    const candidate = cleanTranslatedText(obj.translatedText || obj.text || '');
    return candidate || text;
  }

  return text;
}

// 1차 엔드포인트: Google GTX (원문 요청은 항상 sl=auto, 검증된 영어 피벗 재시도 시에만 sl=en)
async function tryGoogleGtx(
  text: string,
  sl: 'auto' | 'en',
  tl: string,
  timeoutMs: number,
): Promise<string> {
  const normTl = normalizeTargetLang(tl);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(normTl)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetchWithTimeout(url, timeoutMs);
  if (!res.ok) throw new Error(`GTX_${res.status}`);
  const data = (await res.json()) as unknown[];
  if (!Array.isArray(data?.[0])) throw new Error('GTX_INVALID');
  const joined = (data[0] as unknown[])
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('');
  return cleanTranslatedText(joined);
}

// 2차 엔드포인트: Google Chrome Dict 백업 (clients5 — 원문 요청은 항상 sl=auto)
async function tryGoogleClients5(
  text: string,
  sl: 'auto' | 'en',
  tl: string,
  timeoutMs: number,
): Promise<string> {
  const normTl = normalizeTargetLang(tl);
  const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(normTl)}&q=${encodeURIComponent(text)}`;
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

// 3차 엔드포인트: MyMemory 백업 (영어 피벗 또는 Autodetect 사용 — 한국어/스페인어/폴란드어 하드코딩 금지)
async function tryMyMemory(
  text: string,
  sl: 'auto' | 'en',
  tl: string,
  timeoutMs: number,
): Promise<string> {
  const normTl = normalizeTargetLang(tl);
  const srcLang = sl === 'en' ? 'en' : 'Autodetect';
  if (srcLang.toLowerCase() === normTl.toLowerCase()) return cleanTranslatedText(text);
  const snippet = text.slice(0, 480);
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(snippet)}&langpair=${encodeURIComponent(srcLang)}|${encodeURIComponent(normTl)}`;
  const res = await fetchWithTimeout(url, timeoutMs);
  if (!res.ok) throw new Error(`MM_${res.status}`);
  const data = (await res.json()) as { responseData?: { translatedText?: string } };
  return cleanTranslatedText(data?.responseData?.translatedText || '');
}

export interface ResilientSingleTranslateOptions {
  enPivotHint?: string;
  workerBaseUrl?: string;
  onNetworkSuccess?: () => void;
}

/**
 * 단일 기준 언어 번역기 (sl=auto 완전 고정 + 3중 엔드포인트 폴백 + 영어/친족 피벗 백업 → 빈칸 0% 보장)
 * - second param(_ignoredSourceLang)은 하위 호출부 시그니처 호환용으로만 수용하며,
 *   네트워크 요청에는 절대 클라이언트 추정 언어를 넣지 않고 항상 sl='auto'를 고정 사용합니다.
 */
export async function translateSingleLanguageResilient(
  sourceText: string,
  _ignoredSourceLang: string,
  targetLang: string,
  options?: ResilientSingleTranslateOptions,
): Promise<string> {
  const cleanSrc = cleanTranslatedText(sourceText);
  if (!cleanSrc) return '';

  const normTl = normalizeTargetLang(targetLang);

  // [V1.04] 클라이언트 추정 sourceLang === targetLang 스킵 로직 완전 삭제!
  // 캐시 키 역시 추정 sourceLang을 제거하고 auto->tl 기준으로 통일
  const cacheKey = `${transCfg.cachePrefix}auto->${normTl.toLowerCase()}::${cleanSrc}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    options?.onNetworkSuccess?.();
    return cached;
  }

  const timeoutMs = transCfg.pipelineConfig.perAttemptTimeoutMs;
  const maxRetries = Math.max(1, transCfg.pipelineConfig.maxRetriesPerEndpoint);
  const enHint = cleanTranslatedText(options?.enPivotHint || '');

  const attempts: Array<() => Promise<string>> = [
    () => tryGoogleGtx(cleanSrc, 'auto', normTl, timeoutMs),
    () => tryGoogleClients5(cleanSrc, 'auto', normTl, timeoutMs),
    () =>
      enHint && normTl.toLowerCase() !== 'en'
        ? tryMyMemory(enHint, 'en', normTl, timeoutMs)
        : tryMyMemory(cleanSrc, 'auto', normTl, timeoutMs),
  ];

  for (const fn of attempts) {
    for (let retry = 0; retry < maxRetries; retry++) {
      try {
        const out = await fn();
        if (isUsableTranslation(out, normTl, cleanSrc)) {
          options?.onNetworkSuccess?.();
          setMemoryCacheLru(cacheKey, out);
          return out;
        }
        // 빈 응답 또는 원문 스크립트 누출이면 즉시 다음 백업 엔드포인트로 전환
        break;
      } catch {
        if (retry + 1 < maxRetries) {
          await new Promise((r) => setTimeout(r, 90 * (retry + 1)));
        }
      }
    }
  }

  // 영어 피벗이 있으면 검증된 en → targetLang 1회 재시도 (소수어/고전어 복구율 극대화)
  if (enHint && normTl.toLowerCase() !== 'en') {
    for (const pivotFn of [
      () => tryGoogleGtx(enHint, 'en', normTl, timeoutMs),
      () => tryGoogleClients5(enHint, 'en', normTl, timeoutMs),
      () => tryMyMemory(enHint, 'en', normTl, timeoutMs),
    ]) {
      try {
        const viaEn = await pivotFn();
        if (isUsableTranslation(viaEn, normTl, cleanSrc)) {
          options?.onNetworkSuccess?.();
          setMemoryCacheLru(cacheKey, viaEn);
          return viaEn;
        }
      } catch {
        // continue
      }
    }
  }

  // 특수 언어(bo/sa/tg/la 등) 최종 안전망: 인접 친족 언어(ne/hi/fa/it) 또는 영어로 반드시 비어있지 않게 생성
  const pivotMap = transCfg.specialPivotFallbackMap as Record<string, string>;
  const pivotLang = pivotMap[normTl.toLowerCase()] || 'en';
  const useEnPivotSource = Boolean(enHint && pivotLang.toLowerCase() !== 'en');
  const pivotSource = useEnPivotSource ? enHint : cleanSrc;
  const pivotSl: 'auto' | 'en' = useEnPivotSource ? 'en' : 'auto';

  for (const fallbackFn of [
    () => tryGoogleGtx(pivotSource, pivotSl, pivotLang, timeoutMs),
    () => tryGoogleClients5(pivotSource, pivotSl, pivotLang, timeoutMs),
    () => tryMyMemory(pivotSource, pivotSl, pivotLang, timeoutMs),
  ]) {
    try {
      const pivotOut = await fallbackFn();
      if (isUsableTranslation(pivotOut, pivotLang, cleanSrc)) {
        options?.onNetworkSuccess?.();
        setMemoryCacheLru(cacheKey, pivotOut);
        return pivotOut;
      }
    } catch {
      // continue
    }
  }

  // 영어 피벗이라도 확보되어 있으면 원문 누출 대신 영어 문장으로 안전 복구 (빈칸 0%)
  if (enHint) {
    return enHint;
  }

  // 절대 빈칸("") 반환 금지
  return cleanSrc;
}

/**
 * [49블록 전체 번역 오케스트레이터 — sl=auto 완전 고정]
 * - 27개 고유 기준언어를 CONCURRENCY = 6 + 55ms 스태거링으로 병렬 실행
 * - 어떤 언어(네덜란드어·조지아어·한국어·영어·러시아어·아랍어 등)를 입력해도 sl=auto로 직접 번역
 * - 완료되는 언어마다 즉시 onSlotReady 콜백으로 49개 슬롯(표준어 + 방언 P2G 컴파일러)을 스트리밍 채움
 */
export async function translateAll36BlocksResilient(params: {
  sourceText: string;
  detectedSourceLang?: string;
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
  onBaseLangComplete?: (baseLang: string, slotIds: string[], baseTranslated: string) => void;
}): Promise<{
  elapsedMs: number;
  completedSlots: number;
  networkSuccessCount: number;
  resultsByBaseLang: Record<string, string>;
}> {
  const startedAt = Date.now();
  const rawEntries = Object.entries(transCfg.baseLanguageFanOutMap) as [string, string[]][];

  // en 및 다중 방언 핵심 언어(ru/pl/de/ar/es/fi/nl)를 최우선 투입해 1~2초 내 화면을 채우고 en 피벗을 선확보
  const priorityOrder = [
    'en',
    'ru',
    'pl',
    'de',
    'ar',
    'es',
    'fi',
    'nl',
    'fy',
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
    'ka',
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

  const concurrency = transCfg.pipelineConfig.concurrency; // 6
  const staggerMs = transCfg.pipelineConfig.staggerDelayMs; // 55ms

  let cursor = 0;
  let completedSlots = 0;
  let networkSuccessCount = 0;
  let enPivotReady = '';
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
        'auto',
        baseLang,
        {
          enPivotHint: enPivotReady,
          onNetworkSuccess: () => {
            networkSuccessCount++;
          },
        },
      );

      const safeBase =
        cleanTranslatedText(baseTranslated) ||
        enPivotReady ||
        cleanTranslatedText(params.sourceText);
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

  await Promise.all(
    Array.from({ length: Math.min(concurrency, entries.length) }, (_, i) => worker(i)),
  );

  return {
    elapsedMs: Date.now() - startedAt,
    completedSlots,
    networkSuccessCount,
    resultsByBaseLang,
  };
}
