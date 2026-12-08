// MDSMEDICINE · 쥐룡기어 V1.02 — 제1보호층: Galaxy A35 번역 스로틀링 큐 & 원문(러시아어/한글) 누출 0% 차단 가드
// - A35 WebView 동시 소켓 제한 및 Google GTX 429 차단 방지를 위해 14개 고유 타깃 언어만 CONCURRENCY = 4 큐로 번역
// - 문장 단위([.!?।]) 문자계·러시아어 원문 누출(25%+)·산스크리트 데바나가리 50% 미만 실시간 오염 검사
// - 오염 문장만 250ms 백오프 후 ① en→targetLang Google GTX → ② MyMemory API 2·3차 자동 복구

import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';

export const A35_TRANSLATION_CONCURRENCY = 4;
export const A35_RECOVERY_BACKOFF_MS = 250;

export const UNIQUE_TARGET_LANGS_14 = [
  'fi',
  'pl',
  'ru',
  'de',
  'ar',
  'en',
  'sa',
  'bn',
  'la',
  'fr',
  'es',
  'pt',
  'uz',
  'kk',
] as const;

export type UniqueTargetLang14 = (typeof UNIQUE_TARGET_LANGS_14)[number];
export type SourceLangCodeA35 = 'ko' | 'ru' | 'zh-CN' | 'en' | 'auto';

// 소수어·고전어·비주요 언어 목록: 러시아어 등 직접 번역 실패/오염 시 즉시 영어 피벗(sl=en) 우선 재시도
export const MINORITY_PIVOT_LANGS = new Set<string>(['sa', 'la', 'uz', 'kk', 'fi', 'pl', 'bn']);

// 키릴 문자를 합법적으로 쓰는 타깃 언어 (B06/B07 ru, B24 uz, B25 kk)
const CYRILLIC_ALLOWED_TARGETS = new Set<string>(['ru', 'uz', 'kk']);

const HANGUL_RE = /[가-힣]/;
const CYRILLIC_GLOBAL_RE = /[А-Яа-яЁё]/g;
const DEVANAGARI_GLOBAL_RE = /[\u0900-\u097F]/g;
const BENGALI_GLOBAL_RE = /[\u0980-\u09FF]/g;
const ARABIC_GLOBAL_RE = /[\u0600-\u06FF]/g;
const CJK_GLOBAL_RE = /[\u4E00-\u9FFF]/g;
const LETTER_GLOBAL_RE = /[A-Za-zÀ-ÖØ-öø-ÿĀ-žА-Яа-яЁё\u0600-\u06FF\u0900-\u097F\u0980-\u09FF\u4E00-\u9FFF가-힣]/g;

export function detectSourceLangCodeA35(text: string): SourceLangCodeA35 {
  const hangulCount = (text.match(/[가-힣]/g) ?? []).length;
  const cyrillicCount = (text.match(CYRILLIC_GLOBAL_RE) ?? []).length;
  const cjkCount = (text.match(CJK_GLOBAL_RE) ?? []).length;
  const latinCount = (text.match(/[A-Za-z]/g) ?? []).length;

  if (hangulCount > 0 && hangulCount >= cyrillicCount && hangulCount >= cjkCount) {
    return 'ko';
  }
  if (cyrillicCount >= 2 && cyrillicCount >= latinCount) {
    return 'ru';
  }
  if (cjkCount > 0 && cjkCount >= latinCount) {
    return 'zh-CN';
  }
  if (latinCount > 0) {
    return 'en';
  }
  return 'auto';
}

/**
 * 문장 종결부호([.!?।]) 기준으로 문장 단위를 정밀 분할한다.
 * 구두점은 앞 문장 끝에 보존한다.
 */
export function splitIntoSentencesA35(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const matches = clean.match(/[^.!?।]+(?:[.!?।]+["'»”)]*|$)/g);
  if (!matches) return [clean];
  return matches.map((s) => s.trim()).filter((s) => s.length > 0);
}

function extractNormalizedCyrillicWords(text: string): string[] {
  return (text.toLowerCase().match(/[а-яё]{3,}/g) ?? []).map((w) => w.replace(/ё/g, 'е'));
}

function extractNormalizedLatinWords(text: string): string[] {
  return text.toLowerCase().match(/[a-z]{3,}/g) ?? [];
}

/**
 * 제1보호층 — 단일 문장 문자계 & 원문(러시아어/한글) 누출 오염 판정기
 */
export function isSentenceContaminatedA35(
  sentence: string,
  targetLang: string,
  sourceText: string,
  sourceLang: SourceLangCodeA35,
): boolean {
  const clean = sentence.trim();
  if (!clean) return true;

  // 1) 비한국어 타깃에 한글([가-힣])이 1글자라도 섞이면 무조건 오염!
  if (targetLang !== 'ko' && HANGUL_RE.test(clean)) {
    return true;
  }

  // 2) 비키릴 타깃(B01~B05, B08~B23, en, zh-CN 등)에 키릴 문자([А-Яа-яЁё]) 2글자 이상이면 러시아어 누출 오염!
  const cyrillicCount = (clean.match(CYRILLIC_GLOBAL_RE) ?? []).length;
  if (!CYRILLIC_ALLOWED_TARGETS.has(targetLang) && cyrillicCount >= 2) {
    return true;
  }

  // 3) B16 산스크리트어(sa): 데바나가리([\u0900-\u097F]) 비율이 전체 문자의 50% 미만이면 오염!
  //    (러시아어/영어가 그대로 흘러들어 칸나다 P2G 0% 변환되는 사고 영구 차단)
  if (targetLang === 'sa') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    const devanagariCount = (clean.match(DEVANAGARI_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || devanagariCount / totalLetters < 0.5) {
      return true;
    }
  }

  // 4) B17 벵골어(bn): 벵골 문자 비율 < 45%면 오염
  if (targetLang === 'bn') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    const bnCount = (clean.match(BENGALI_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || bnCount / totalLetters < 0.45) {
      return true;
    }
  }

  // 5) B10~B12 아랍어(ar): 아랍 문자 비율 < 45%면 오염
  if (targetLang === 'ar') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    const arCount = (clean.match(ARABIC_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || arCount / totalLetters < 0.45) {
      return true;
    }
  }

  // 6) 간체중국어(zh-CN): 한자 비율 < 35%면 오염
  if (targetLang === 'zh-CN') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    const cjkCount = (clean.match(CJK_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || cjkCount / totalLetters < 0.35) {
      return true;
    }
  }

  // 7) 키릴 공유 언어(B24 우즈벡어 uz, B25 카자흐어 kk):
  //    입력 원문이 러시아어(또는 키릴 포함)인데 결과 단어 중 25% 이상이 러시아 원문 단어와 그대로 일치하면 미번역 오염!
  if ((targetLang === 'uz' || targetLang === 'kk') && (sourceLang === 'ru' || /[А-Яа-яЁё]{3,}/.test(sourceText))) {
    const srcWords = new Set(extractNormalizedCyrillicWords(sourceText));
    const resWords = extractNormalizedCyrillicWords(clean);
    if (resWords.length > 0 && srcWords.size > 0) {
      let overlap = 0;
      for (const w of resWords) {
        if (srcWords.has(w)) overlap += 1;
      }
      const overlapRatio = overlap / resWords.length;
      if (overlapRatio >= 0.25) {
        return true;
      }
    }
    // 우즈벡어(uz)는 Google GTX 기본 출력이 라틴 문자이므로, 키릴만 가득하고 원문과 길이가 비슷하면 미번역 러시아어 의심
    if (targetLang === 'uz' && cyrillicCount >= 4) {
      const latinCount = (clean.match(/[A-Za-z]/g) ?? []).length;
      if (cyrillicCount > latinCount) {
        return true;
      }
    }
  }

  // 8) 비영어 라틴권 언어에 영어 원문이 그대로 85% 이상 복사된 경우 (4어절 이상)
  if (
    targetLang !== 'en' &&
    sourceLang === 'en' &&
    ['fi', 'pl', 'de', 'la', 'fr', 'es', 'pt', 'uz'].includes(targetLang)
  ) {
    const srcLat = new Set(extractNormalizedLatinWords(sourceText));
    const resLat = extractNormalizedLatinWords(clean);
    if (resLat.length >= 4 && srcLat.size >= 4) {
      let overlap = 0;
      for (const w of resLat) {
        if (srcLat.has(w)) overlap += 1;
      }
      if (overlap / resLat.length >= 0.85) {
        return true;
      }
    }
  }

  return false;
}

export interface ContaminationInspectionResult {
  contaminated: boolean;
  sentences: string[];
  badSentenceIndices: number[];
}

export function inspectBlockContaminationA35(
  text: string,
  targetLang: string,
  sourceText: string,
  sourceLang: SourceLangCodeA35,
): ContaminationInspectionResult {
  const clean = (text || '').trim();
  if (!clean) {
    return { contaminated: true, sentences: [], badSentenceIndices: [0] };
  }
  const sentences = splitIntoSentencesA35(clean);
  if (sentences.length === 0) {
    return { contaminated: true, sentences: [], badSentenceIndices: [0] };
  }

  const badSentenceIndices: number[] = [];
  for (let i = 0; i < sentences.length; i++) {
    if (isSentenceContaminatedA35(sentences[i], targetLang, sourceText, sourceLang)) {
      badSentenceIndices.push(i);
    }
  }

  // 전체 텍스트 기준 검증도 병행 (문장 분할 경계 밖 누출 포착)
  const wholeContaminated =
    badSentenceIndices.length > 0 ||
    isSentenceContaminatedA35(clean, targetLang, sourceText, sourceLang);

  return {
    contaminated: wholeContaminated,
    sentences,
    badSentenceIndices:
      wholeContaminated && badSentenceIndices.length === 0
        ? sentences.map((_, i) => i)
        : badSentenceIndices,
  };
}

/**
 * 최대 동시성(CONCURRENCY = 4)을 엄격히 지키는 Galaxy A35 안전 병렬 워커 큐
 */
export async function runWithConcurrencyLimit<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  const results = new Array<R>(items.length);
  let cursor = 0;

  const runners = Array.from({ length: limit }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });

  await Promise.all(runners);
  return results;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapToMyMemoryLang(langCode: string): string {
  if (langCode === 'zh-CN') return 'zh-CN';
  if (langCode === 'auto') return 'en';
  return langCode;
}

export async function fetchGoogleGtxSingle(
  text: string,
  sourceLang: string,
  targetLang: string,
  timeoutMs = 5500,
): Promise<string | null> {
  const cleanInput = text.trim();
  if (!cleanInput) return null;
  if (sourceLang !== 'auto' && sourceLang === targetLang) return cleanInput;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx` +
      `&sl=${encodeURIComponent(sourceLang)}` +
      `&tl=${encodeURIComponent(targetLang)}` +
      `&dt=t&q=${encodeURIComponent(cleanInput)}`;
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const joined = decodeHtmlEntities(
      (data[0] as unknown[])
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join(''),
    ).trim();
    return joined.length > 0 ? joined : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMyMemorySingle(
  text: string,
  sourceLang: string,
  targetLang: string,
  timeoutMs = 5500,
): Promise<string | null> {
  const cleanInput = text.trim();
  if (!cleanInput) return null;
  const sl = mapToMyMemoryLang(sourceLang);
  const tl = mapToMyMemoryLang(targetLang);
  if (sl === tl) return cleanInput;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url =
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanInput)}` +
      `&langpair=${encodeURIComponent(`${sl}|${tl}`)}`;
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    if (data.responseStatus && data.responseStatus !== 200) return null;
    const translated = decodeHtmlEntities(data.responseData?.translatedText ?? '').trim();
    if (!translated || translated.toUpperCase().includes('MYMEMORY WARNING')) {
      return null;
    }
    return translated;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface SentenceRecoveryParams {
  initialText: string | null;
  targetLang: string;
  englishPivot: string;
  sourceText: string;
  sourceLang: SourceLangCodeA35;
  backoffMs?: number;
  gtxFetcher?: typeof fetchGoogleGtxSingle;
  myMemoryFetcher?: typeof fetchMyMemorySingle;
}

export interface SentenceRecoveryResult {
  text: string;
  clean: boolean;
  recoveredCount: number;
}

/**
 * 오염된 문장만 선별하여 250ms 백오프 후
 * ① en → targetLang Google GTX 문장 단위 재번역 →
 * ② 실패/오염 지속 시 MyMemory API(en|targetLang) 문장 단위 자동 복구
 */
export async function recoverContaminatedSentencesA35({
  initialText,
  targetLang,
  englishPivot,
  sourceText,
  sourceLang,
  backoffMs = A35_RECOVERY_BACKOFF_MS,
  gtxFetcher = fetchGoogleGtxSingle,
  myMemoryFetcher = fetchMyMemorySingle,
}: SentenceRecoveryParams): Promise<SentenceRecoveryResult> {
  const initialInspection = inspectBlockContaminationA35(
    initialText ?? '',
    targetLang,
    sourceText,
    sourceLang,
  );
  if (!initialInspection.contaminated && initialText) {
    return { text: initialText.trim(), clean: true, recoveredCount: 0 };
  }

  const enSentences = splitIntoSentencesA35(englishPivot || sourceText);
  const srcSentences = splitIntoSentencesA35(sourceText);
  const existingSentences = initialInspection.sentences;

  // 문장 개수가 일치하면 오염 문장 인덱스만 교체하고, 개수가 어긋났거나 전체 실패 시 영어 피벗 문장 전체를 순차 복구
  const canPatchByIndex =
    existingSentences.length === enSentences.length && existingSentences.length > 0;
  const outputSentences = canPatchByIndex
    ? [...existingSentences]
    : new Array<string>(enSentences.length).fill('');
  const indicesToRecover = canPatchByIndex
    ? initialInspection.badSentenceIndices
    : enSentences.map((_, idx) => idx);

  let recoveredCount = 0;

  for (const idx of indicesToRecover) {
    const pivotSent = enSentences[idx] ?? englishPivot;
    const rawSent = srcSentences[idx] ?? sourceText;

    if (backoffMs > 0) {
      await sleepMs(backoffMs);
    }

    // 2차 복구: 영어 피벗 → 타깃 언어 Google GTX 문장 단독 호출
    const gtxRetry = await gtxFetcher(pivotSent, 'en', targetLang);
    if (gtxRetry && !isSentenceContaminatedA35(gtxRetry, targetLang, rawSent, sourceLang)) {
      outputSentences[idx] = gtxRetry.trim();
      recoveredCount += 1;
      continue;
    }

    // 3차 복구: 영어 피벗 → 타깃 언어 MyMemory API 문장 단독 호출
    if (backoffMs > 0) {
      await sleepMs(Math.min(200, backoffMs));
    }
    const mmRetry = await myMemoryFetcher(pivotSent, 'en', targetLang);
    if (mmRetry && !isSentenceContaminatedA35(mmRetry, targetLang, rawSent, sourceLang)) {
      outputSentences[idx] = mmRetry.trim();
      recoveredCount += 1;
      continue;
    }

    // 추가 안전망: 여전히 실패 시 GTX에 원문(sourceLang) 단독 문장 1회 시도 (단, 오염 검사 통과 시에만 채택)
    if (sourceLang !== 'en' && sourceLang !== 'auto' && sourceLang !== targetLang) {
      const directRetry = await gtxFetcher(rawSent, sourceLang, targetLang);
      if (directRetry && !isSentenceContaminatedA35(directRetry, targetLang, rawSent, sourceLang)) {
        outputSentences[idx] = directRetry.trim();
        recoveredCount += 1;
        continue;
      }
    }

    // 최후의 누출 방지: 기존 문장에 러시아어/한글 원문이 누출된 상태라면 원문 누출 대신 영어 피벗 문장을 임시 배치
    const currentVal = outputSentences[idx] ?? '';
    if (!currentVal || isSentenceContaminatedA35(currentVal, targetLang, rawSent, sourceLang)) {
      outputSentences[idx] = targetLang === 'ru' ? rawSent : pivotSent;
    }
  }

  const joined = outputSentences.filter(Boolean).join(' ').trim();
  const finalCheck = inspectBlockContaminationA35(joined, targetLang, sourceText, sourceLang);
  return {
    text: joined,
    clean: !finalCheck.contaminated,
    recoveredCount,
  };
}

export interface A35Batch14TranslationResult {
  sourceLang: SourceLangCodeA35;
  englishPivot: string;
  koreanPivot: string;
  chinesePivot: string;
  langTexts: Record<UniqueTargetLang14, string>;
  failedLangs: string[];
  recoveredLangs: string[];
  allNetworkFailed: boolean;
}

/**
 * 14개 고유 타깃 언어 + (ko, zh-CN 헤더)만 최대 동시성 4 큐로 번역하고
 * 문장 단위 오염 검사 + 2/3차 자동 복구까지 완료해 반환한다.
 * (나머지 11개 방언 블록은 호출측에서 로컬 변환 파생)
 */
export async function translate14UniqueLanguagesWithA35Guard(
  trimmedQuery: string,
  options?: {
    concurrency?: number;
    backoffMs?: number;
    gtxFetcher?: typeof fetchGoogleGtxSingle;
    myMemoryFetcher?: typeof fetchMyMemorySingle;
  },
): Promise<A35Batch14TranslationResult> {
  const concurrency = options?.concurrency ?? A35_TRANSLATION_CONCURRENCY;
  const backoffMs = options?.backoffMs ?? A35_RECOVERY_BACKOFF_MS;
  const gtxFetcher = options?.gtxFetcher ?? fetchGoogleGtxSingle;
  const myMemoryFetcher = options?.myMemoryFetcher ?? fetchMyMemorySingle;

  const sourceLang = detectSourceLangCodeA35(trimmedQuery);
  const failedLangs: string[] = [];
  const recoveredLangs: string[] = [];
  let anyNetworkSuccess = false;

  // ── 1단계: 영어(en) 피벗 최우선 확보 (장문 러시아어/한국어 입력 시 2차·소수어 피벗 기반) ──
  let englishPivot = '';
  if (sourceLang === 'en') {
    englishPivot = trimmedQuery;
    anyNetworkSuccess = true;
  } else {
    const rawEn = await gtxFetcher(trimmedQuery, sourceLang, 'en');
    if (rawEn && !inspectBlockContaminationA35(rawEn, 'en', trimmedQuery, sourceLang).contaminated) {
      englishPivot = rawEn;
      anyNetworkSuccess = true;
    } else {
      // 문장별 영어 피벗 복구
      const srcSentences = splitIntoSentencesA35(trimmedQuery);
      const enParts: string[] = [];
      for (const s of srcSentences) {
        const g = await gtxFetcher(s, sourceLang, 'en');
        if (g && !isSentenceContaminatedA35(g, 'en', s, sourceLang)) {
          enParts.push(g);
          anyNetworkSuccess = true;
          continue;
        }
        await sleepMs(backoffMs);
        const m = await myMemoryFetcher(s, sourceLang, 'en');
        if (m && !isSentenceContaminatedA35(m, 'en', s, sourceLang)) {
          enParts.push(m);
          anyNetworkSuccess = true;
          continue;
        }
        enParts.push(g || m || s);
      }
      englishPivot = enParts.join(' ').trim();
    }
  }

  // ── 2단계: 14개 고유 타깃 + 헤더(ko, zh-CN) 중 아직 없는 언어만 CONCURRENCY = 4 큐로 병렬 번역 ──
  const targetLangJobs: string[] = [
    ...UNIQUE_TARGET_LANGS_14.filter((l) => l !== 'en' && l !== sourceLang),
    ...(sourceLang !== 'ko' ? ['ko'] : []),
    ...(sourceLang !== 'zh-CN' ? ['zh-CN'] : []),
  ];

  const resolvedMap: Record<string, string> = {
    en: englishPivot,
  };
  if (sourceLang === 'ru') resolvedMap.ru = trimmedQuery;
  if (sourceLang === 'ko') resolvedMap.ko = trimmedQuery;
  if (sourceLang === 'zh-CN') resolvedMap['zh-CN'] = trimmedQuery;

  const isLongInput = trimmedQuery.length >= 160 || splitIntoSentencesA35(trimmedQuery).length >= 3;

  await runWithConcurrencyLimit(targetLangJobs, concurrency, async (tl) => {
    const preferEnglishPivotFirst =
      englishPivot.length > 0 &&
      !isSentenceContaminatedA35(englishPivot, 'en', trimmedQuery, sourceLang) &&
      (MINORITY_PIVOT_LANGS.has(tl) && (sourceLang === 'ru' || sourceLang === 'ko' || isLongInput));

    // 소수어(sa, la, uz, kk, fi, pl, bn)는 장문 러시아어/한국어 입력 시 영어 피벗(sl=en) 경유를 1차로 사용하거나 실패 시 즉시 en 피벗 전환
    let candidate: string | null = null;
    if (preferEnglishPivotFirst) {
      candidate = await gtxFetcher(englishPivot, 'en', tl);
      if (candidate) anyNetworkSuccess = true;
    } else {
      candidate = await gtxFetcher(trimmedQuery, sourceLang, tl);
      if (candidate) anyNetworkSuccess = true;
    }

    // 1차 결과 오염 검사
    const check1 = inspectBlockContaminationA35(candidate ?? '', tl, trimmedQuery, sourceLang);
    if (!check1.contaminated && candidate) {
      resolvedMap[tl] = candidate.trim();
      return;
    }

    // 소수어·장문 오염 시 즉시 영어 피벗(sl=en) 전체 1회 재시도 (이미 en 경유하지 않은 경우)
    if (!preferEnglishPivotFirst && englishPivot && sourceLang !== 'en') {
      await sleepMs(backoffMs);
      const viaEn = await gtxFetcher(englishPivot, 'en', tl);
      if (viaEn) anyNetworkSuccess = true;
      const checkViaEn = inspectBlockContaminationA35(viaEn ?? '', tl, trimmedQuery, sourceLang);
      if (!checkViaEn.contaminated && viaEn) {
        resolvedMap[tl] = viaEn.trim();
        recoveredLangs.push(tl);
        return;
      }
      if (viaEn) {
        candidate = viaEn;
      }
    }

    // 2·3차 문장 단위 자동 복구 (오염 문장만 250ms 백오프 후 GTX en→tl → MyMemory en|tl)
    const recovered = await recoverContaminatedSentencesA35({
      initialText: candidate,
      targetLang: tl,
      englishPivot: englishPivot || trimmedQuery,
      sourceText: trimmedQuery,
      sourceLang,
      backoffMs,
      gtxFetcher,
      myMemoryFetcher,
    });

    if (recovered.recoveredCount > 0) {
      anyNetworkSuccess = true;
      recoveredLangs.push(tl);
    }

    if (recovered.clean && recovered.text) {
      resolvedMap[tl] = recovered.text;
    } else {
      failedLangs.push(tl);
      resolvedMap[tl] = recovered.text || englishPivot || trimmedQuery;
    }
  });

  const langTexts = {} as Record<UniqueTargetLang14, string>;
  for (const code of UNIQUE_TARGET_LANGS_14) {
    langTexts[code] = resolvedMap[code] || englishPivot || trimmedQuery;
  }

  return {
    sourceLang,
    englishPivot: englishPivot || trimmedQuery,
    koreanPivot: resolvedMap.ko || trimmedQuery,
    chinesePivot: resolvedMap['zh-CN'] || englishPivot || trimmedQuery,
    langTexts,
    failedLangs,
    recoveredLangs,
    allNetworkFailed: !anyNetworkSuccess,
  };
}
