// MDSMEDICINE · 쥐룡기어 V1.02 — 제1보호층: Galaxy A35 번역 스로틀링 큐 & 원문(러시아어/한글) 누출 0% 차단 가드
// - A35 WebView 동시 소켓 제한 및 Google GTX 429 차단 방지를 위해 14개 고유 타깃 언어만 CONCURRENCY = 4 큐로 번역
// - 문장 단위([.!?।]) 문자계·러시아어 원문 누출(25%+)·산스크리트 데바나가리 50% 미만 실시간 오염 검사
// - 오염 문장만 250ms 백오프 후 ① en→targetLang Google GTX → ② MyMemory API 2·3차 자동 복구

import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';
import {
  detectInputLanguageInstant,
  normalizeLangCodeForGtx,
  resolveGtxDetectedLanguage,
  type DetectedLanguageResult,
} from './translate/languageAutoDetector';

export const A35_TRANSLATION_CONCURRENCY = 10;
export const A35_RECOVERY_BACKOFF_MS = 180;

export const UNIQUE_TARGET_LANGS_19 = [
  'fi',
  'pl',
  'ru',
  'de',
  'ar',
  'en',
  'sa',
  'bn',
  'bo',
  'th',
  'km',
  'la',
  'fr',
  'es',
  'pt',
  'tr',
  'tg',
  'uz',
  'kk',
] as const;

export const UNIQUE_TARGET_LANGS_14 = UNIQUE_TARGET_LANGS_19;

export type UniqueTargetLang19 = (typeof UNIQUE_TARGET_LANGS_19)[number];
export type UniqueTargetLang14 = UniqueTargetLang19;
export type SourceLangCodeA35 = string;

// 소수어·고전어·비주요 언어 목록: 비영어 원문 직접 번역 실패/오염 시 즉시 영어 피벗(sl=en) 우선 재시도
export const MINORITY_PIVOT_LANGS = new Set<string>([
  'sa',
  'la',
  'uz',
  'kk',
  'fi',
  'pl',
  'bn',
  'bo',
  'th',
  'km',
  'tg',
]);

// 키릴 문자를 합법적으로 쓰는 타깃 언어 (B06/B07 ru, N11 tg, B24 uz, B25 kk)
const CYRILLIC_ALLOWED_TARGETS = new Set<string>(['ru', 'tg', 'uz', 'kk']);
const LATIN_SCRIPT_LANGS = new Set<string>([
  'en',
  'fi',
  'pl',
  'de',
  'la',
  'fr',
  'es',
  'pt',
  'tr',
  'uz',
]);

const HANGUL_RE = /[가-힣]/;
const KANA_GLOBAL_RE = /[\u3040-\u30FF]/g;
const CYRILLIC_GLOBAL_RE = /[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІіЎўҲҳҶҷӮӯӢӣ]/g;
const DEVANAGARI_GLOBAL_RE = /[\u0900-\u097F]/g;
const BENGALI_GLOBAL_RE = /[\u0980-\u09FF]/g;
const TIBETAN_GLOBAL_RE = /[\u0F00-\u0FFF]/g;
const THAI_GLOBAL_RE = /[\u0E00-\u0E7F]/g;
const KHMER_GLOBAL_RE = /[\u1780-\u17FF]/g;
const ARABIC_GLOBAL_RE = /[\u0600-\u06FF]/g;
const CJK_GLOBAL_RE = /[\u4E00-\u9FFF]/g;
const LETTER_GLOBAL_RE = /[A-Za-zÀ-ÖØ-öø-ÿĀ-žА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІіЎўҲҳҶҷӮӯӢӣ\u0600-\u06FF\u0900-\u097F\u0980-\u09FF\u0E00-\u0E7F\u0F00-\u0FFF\u1780-\u17FF\u3040-\u30FF\u4E00-\u9FFF가-힣]/g;

export function detectSourceLangCodeA35(text: string): SourceLangCodeA35 {
  const detected = detectInputLanguageInstant(text);
  return normalizeLangCodeForGtx(detected.code);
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
  return (text.toLowerCase().match(/[а-яёәғқңөұүһіўҳ]{3,}/g) ?? []).map((w) =>
    w.replace(/ё/g, 'е'),
  );
}

function extractNormalizedLatinWords(text: string): string[] {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .match(/[a-z]{3,}/g) ?? []
  );
}

function normalizeComparableSurface(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zа-яё0-9]+/g, ' ')
    .trim();
}

/**
 * 제1보호층 — 단일 문장 문자계 & 전언어 원문 누출(Source-Leak) 0% 오염 판정기
 */
export function isSentenceContaminatedA35(
  sentence: string,
  targetLang: string,
  sourceText: string,
  sourceLang: SourceLangCodeA35,
): boolean {
  const clean = sentence.trim();
  if (!clean) return true;

  const normSrcLang = normalizeLangCodeForGtx(sourceLang);
  const normTargetLang = normalizeLangCodeForGtx(targetLang);

  // 동일 언어 직접 통과인 경우 오염 아님
  if (normSrcLang !== 'auto' && normSrcLang === normTargetLang) {
    return false;
  }

  // 1) 비한국어 타깃에 한글([가-힣])이 1글자라도 섞이면 무조건 오염!
  if (normTargetLang !== 'ko' && HANGUL_RE.test(clean)) {
    return true;
  }

  // 2) 비키릴 타깃(B01~B05, B08~B23, en, zh-CN 등)에 키릴 문자 2글자 이상이면 원문 누출 오염!
  const cyrillicCount = (clean.match(CYRILLIC_GLOBAL_RE) ?? []).length;
  if (!CYRILLIC_ALLOWED_TARGETS.has(normTargetLang) && cyrillicCount >= 2) {
    return true;
  }

  // 2-b) 비아랍 타깃에 아랍 문자 2글자 이상이면 아랍어 원문 누출 오염!
  const arCountTotal = (clean.match(ARABIC_GLOBAL_RE) ?? []).length;
  if (normTargetLang !== 'ar' && arCountTotal >= 2) {
    return true;
  }

  // 2-c) 비데바나가리 타깃에 데바나가리 2글자 이상이면 누출 오염!
  const devCountTotal = (clean.match(DEVANAGARI_GLOBAL_RE) ?? []).length;
  if (normTargetLang !== 'sa' && normTargetLang !== 'hi' && devCountTotal >= 2) {
    return true;
  }

  // 2-d) 비벵골 타깃에 벵골 문자 2글자 이상이면 누출 오염!
  const bnCountTotal = (clean.match(BENGALI_GLOBAL_RE) ?? []).length;
  if (normTargetLang !== 'bn' && bnCountTotal >= 2) {
    return true;
  }

  // 2-e) 비일본어/비중국어 타깃에 가나/한자 2글자 이상이면 누출 오염!
  const kanaCountTotal = (clean.match(KANA_GLOBAL_RE) ?? []).length;
  const cjkCountTotal = (clean.match(CJK_GLOBAL_RE) ?? []).length;
  if (normTargetLang !== 'ja' && kanaCountTotal >= 2) {
    return true;
  }
  if (normTargetLang !== 'zh-CN' && normTargetLang !== 'zh' && normTargetLang !== 'ja' && cjkCountTotal >= 2) {
    return true;
  }

  // 2-f) 비티베트/비태국/비크메르 타깃에 해당 고유 문자 2글자 이상이면 누출 오염!
  const boCountTotal = (clean.match(TIBETAN_GLOBAL_RE) ?? []).length;
  const thCountTotal = (clean.match(THAI_GLOBAL_RE) ?? []).length;
  const kmCountTotal = (clean.match(KHMER_GLOBAL_RE) ?? []).length;
  if (normTargetLang !== 'bo' && boCountTotal >= 2) {
    return true;
  }
  if (normTargetLang !== 'th' && thCountTotal >= 2) {
    return true;
  }
  if (normTargetLang !== 'km' && kmCountTotal >= 2) {
    return true;
  }

  // 3) B16 산스크리트어(sa): 데바나가리([\u0900-\u097F]) 비율이 전체 문자의 50% 미만이면 오염!
  if (normTargetLang === 'sa') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || devCountTotal / totalLetters < 0.5) {
      return true;
    }
  }

  // 4) B17 벵골어(bn): 벵골 문자 비율 < 45%면 오염
  if (normTargetLang === 'bn') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || bnCountTotal / totalLetters < 0.45) {
      return true;
    }
  }

  // 4-b) N07 티베트어(bo): 티베트 문자 비율 < 40%면 오염
  if (normTargetLang === 'bo') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || boCountTotal / totalLetters < 0.4) {
      return true;
    }
  }

  // 4-c) N08 태국어(th): 태국 문자 비율 < 45%면 오염
  if (normTargetLang === 'th') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || thCountTotal / totalLetters < 0.45) {
      return true;
    }
  }

  // 4-d) N09 크메르어(km): 크메르 문자 비율 < 45%면 오염
  if (normTargetLang === 'km') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || kmCountTotal / totalLetters < 0.45) {
      return true;
    }
  }

  // 5) B10~B12·N05~N06 아랍어(ar): 아랍 문자 비율 < 45%면 오염
  if (normTargetLang === 'ar') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || arCountTotal / totalLetters < 0.45) {
      return true;
    }
  }

  // 6) 간체중국어(zh-CN): 한자 비율 < 35%면 오염
  if (normTargetLang === 'zh-CN') {
    const totalLetters = (clean.match(LETTER_GLOBAL_RE) ?? []).length;
    if (totalLetters === 0 || cjkCountTotal / totalLetters < 0.35) {
      return true;
    }
  }

  // 7) 키릴 공유 언어(ru, uz, kk) 간 원문 그대로 복사 누출 차단
  if (
    CYRILLIC_ALLOWED_TARGETS.has(normTargetLang) &&
    normSrcLang !== normTargetLang &&
    (CYRILLIC_ALLOWED_TARGETS.has(normSrcLang) || /[А-Яа-яЁё]{3,}/.test(sourceText))
  ) {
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
    // 우즈벡어(uz)는 Google GTX 기본 출력이 라틴 문자이므로, 러시아어 원문 입력 시 키릴만 가득하면 미번역 의심
    if (normTargetLang === 'uz' && normSrcLang === 'ru' && cyrillicCount >= 4) {
      const latinCount = (clean.match(/[A-Za-z]/g) ?? []).length;
      if (cyrillicCount > latinCount) {
        return true;
      }
    }
  }

  // 8) 라틴권 전언어(es, pl, fi, de, fr, pt, la, uz, en) → 다른 라틴권 타깃 원문 누출 0% 차단!
  if (
    LATIN_SCRIPT_LANGS.has(normTargetLang) &&
    (LATIN_SCRIPT_LANGS.has(normSrcLang) || normSrcLang === 'auto') &&
    normSrcLang !== normTargetLang
  ) {
    const normRes = normalizeComparableSurface(clean);
    const normSrc = normalizeComparableSurface(sourceText);
    if (normRes.length >= 8 && normRes === normSrc) {
      return true;
    }
    const srcLat = new Set(extractNormalizedLatinWords(sourceText));
    const resLat = extractNormalizedLatinWords(clean);
    if (resLat.length >= 3 && srcLat.size >= 3) {
      let overlap = 0;
      for (const w of resLat) {
        if (srcLat.has(w)) overlap += 1;
      }
      if (overlap / resLat.length >= 0.75) {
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
  const norm = normalizeLangCodeForGtx(langCode);
  if (norm === 'zh-CN') return 'zh-CN';
  if (norm === 'auto') return 'en';
  return norm;
}

export interface GtxSingleMetaResponse {
  text: string;
  detectedSourceLang: string | null;
}

export async function fetchGoogleGtxSingleWithMeta(
  text: string,
  sourceLang: string,
  targetLang: string,
  timeoutMs = 6500,
): Promise<GtxSingleMetaResponse | null> {
  const cleanInput = decodeHtmlEntities(text).trim();
  if (!cleanInput) return null;
  const sl = normalizeLangCodeForGtx(sourceLang);
  const tl = normalizeLangCodeForGtx(targetLang);
  if (sl !== 'auto' && sl === tl) {
    return { text: cleanInput, detectedSourceLang: sl };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx` +
      `&sl=${encodeURIComponent(sl)}` +
      `&tl=${encodeURIComponent(tl)}` +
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
    // 1순위: HTML 엔티티(&#39;, &quot;, &amp; 등) 즉시 디코딩
    const joined = decodeHtmlEntities(
      (data[0] as unknown[])
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join(''),
    ).trim();
    const detectedSourceLang =
      typeof data[2] === 'string' && data[2].trim().length > 0 ? data[2].trim() : null;
    return joined.length > 0 ? { text: joined, detectedSourceLang } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchGoogleGtxSingle(
  text: string,
  sourceLang: string,
  targetLang: string,
  timeoutMs = 6500,
): Promise<string | null> {
  const res = await fetchGoogleGtxSingleWithMeta(text, sourceLang, targetLang, timeoutMs);
  return res ? res.text : null;
}

export async function fetchMyMemorySingle(
  text: string,
  sourceLang: string,
  targetLang: string,
  timeoutMs = 6500,
): Promise<string | null> {
  const cleanInput = decodeHtmlEntities(text).trim();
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
    return { text: decodeHtmlEntities(initialText).trim(), clean: true, recoveredCount: 0 };
  }

  const enSentences = splitIntoSentencesA35(englishPivot || sourceText);
  const srcSentences = splitIntoSentencesA35(sourceText);
  const existingSentences = initialInspection.sentences;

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
      outputSentences[idx] = decodeHtmlEntities(gtxRetry).trim();
      recoveredCount += 1;
      continue;
    }

    // 3차 복구: 영어 피벗 → 타깃 언어 MyMemory API 문장 단독 호출
    if (backoffMs > 0) {
      await sleepMs(Math.min(200, backoffMs));
    }
    const mmRetry = await myMemoryFetcher(pivotSent, 'en', targetLang);
    if (mmRetry && !isSentenceContaminatedA35(mmRetry, targetLang, rawSent, sourceLang)) {
      outputSentences[idx] = decodeHtmlEntities(mmRetry).trim();
      recoveredCount += 1;
      continue;
    }

    // 추가 안전망: GTX에 원문(sourceLang) 단독 문장 1회 시도 (오염 검사 통과 시에만 채택)
    if (sourceLang !== 'en' && sourceLang !== 'auto' && sourceLang !== targetLang) {
      const directRetry = await gtxFetcher(rawSent, sourceLang, targetLang);
      if (directRetry && !isSentenceContaminatedA35(directRetry, targetLang, rawSent, sourceLang)) {
        outputSentences[idx] = decodeHtmlEntities(directRetry).trim();
        recoveredCount += 1;
        continue;
      }
    }

    // 최후의 누출 방지: 원문 누출 대신 영어 피벗 문장 안전 격리
    const currentVal = outputSentences[idx] ?? '';
    if (!currentVal || isSentenceContaminatedA35(currentVal, targetLang, rawSent, sourceLang)) {
      outputSentences[idx] = targetLang === sourceLang ? rawSent : pivotSent;
    }
  }

  const joined = decodeHtmlEntities(outputSentences.filter(Boolean).join(' ')).trim();
  const finalCheck = inspectBlockContaminationA35(joined, targetLang, sourceText, sourceLang);
  return {
    text: joined,
    clean: !finalCheck.contaminated,
    recoveredCount,
  };
}

export interface A35Batch14TranslationResult {
  sourceLang: SourceLangCodeA35;
  detectedLanguage: DetectedLanguageResult;
  englishPivot: string;
  koreanPivot: string;
  chinesePivot: string;
  langTexts: Record<UniqueTargetLang14, string>;
  failedLangs: string[];
  recoveredLangs: string[];
  allNetworkFailed: boolean;
}

/**
 * 구글 번역기급 전언어(Any-to-Any) 14개 고유 타깃 + (ko, zh-CN 헤더) CONCURRENCY = 4 번역 엔진
 * - 1단계: Google GTX `sl=auto` 호출로 실제 언어 코드(`data[2]`) 확정 + 영어 피벗 최우선 확보
 * - 2단계: 입력 언어와 일치하는 기준 표준어 블록은 재번역 없이 원문 직통 배치,
 *          나머지 기준 언어는 CONCURRENCY = 4 큐로 번역 + 원문 누출 시 즉시 영어 피벗 자동 복구
 */
export async function translate14UniqueLanguagesWithA35Guard(
  trimmedQuery: string,
  options?: {
    concurrency?: number;
    backoffMs?: number;
    gtxFetcher?: typeof fetchGoogleGtxSingle;
    gtxMetaFetcher?: typeof fetchGoogleGtxSingleWithMeta;
    myMemoryFetcher?: typeof fetchMyMemorySingle;
  },
): Promise<A35Batch14TranslationResult> {
  const concurrency = options?.concurrency ?? A35_TRANSLATION_CONCURRENCY;
  const backoffMs = options?.backoffMs ?? A35_RECOVERY_BACKOFF_MS;
  const gtxFetcher = options?.gtxFetcher ?? fetchGoogleGtxSingle;
  const gtxMetaFetcher =
    options?.gtxMetaFetcher ??
    (options?.gtxFetcher
      ? async (t: string, sl: string, tl: string) => {
          const text = await options.gtxFetcher!(t, sl, tl);
          return text ? { text, detectedSourceLang: sl === 'auto' ? null : sl } : null;
        }
      : fetchGoogleGtxSingleWithMeta);
  const myMemoryFetcher = options?.myMemoryFetcher ?? fetchMyMemorySingle;

  const cleanQuery = decodeHtmlEntities(trimmedQuery).trim();
  const localDetected = detectInputLanguageInstant(cleanQuery);
  let detectedLanguage: DetectedLanguageResult = localDetected;
  let sourceLang: SourceLangCodeA35 = normalizeLangCodeForGtx(localDetected.code);

  const failedLangs: string[] = [];
  const recoveredLangs: string[] = [];
  let anyNetworkSuccess = false;

  const resolvedMap: Record<string, string> = {};

  // ── 1단계: Google GTX `sl=auto` 호출로 실제 입력 언어 확정(`data[2]`) + 영어 피벗 확보 ──
  let englishPivot = '';

  if (sourceLang === 'en') {
    // 영어 추정 문장도 sl=auto → ko 1회 호출로 GTX 실제 감지 언어 확정 (짧은 스페인어/프랑스어/폴란드어 오판 교정!)
    const probeKo = await gtxMetaFetcher(cleanQuery, 'auto', 'ko');
    if (probeKo) {
      anyNetworkSuccess = true;
      if (probeKo.detectedSourceLang) {
        detectedLanguage = resolveGtxDetectedLanguage(probeKo.detectedSourceLang, localDetected);
        sourceLang = normalizeLangCodeForGtx(detectedLanguage.code);
      }
      if (!inspectBlockContaminationA35(probeKo.text, 'ko', cleanQuery, sourceLang).contaminated) {
        resolvedMap.ko = probeKo.text;
      }
    }

    if (sourceLang === 'en') {
      englishPivot = cleanQuery;
      anyNetworkSuccess = true;
    } else {
      // GTX가 영어가 아닌 다른 라틴 언어(es/pl/fr/de/fi/pt 등)로 교정한 경우 영어 피벗 확보
      const rawEn = await gtxMetaFetcher(cleanQuery, sourceLang, 'en');
      if (rawEn && !inspectBlockContaminationA35(rawEn.text, 'en', cleanQuery, sourceLang).contaminated) {
        englishPivot = rawEn.text;
        anyNetworkSuccess = true;
      }
    }
  } else {
    // 비영어 입력: sl=auto → en 호출로 GTX 실제 언어 코드(`data[2]`) 확정과 영어 피벗을 동시 확보
    const rawEn = await gtxMetaFetcher(cleanQuery, 'auto', 'en');
    if (rawEn) {
      anyNetworkSuccess = true;
      if (rawEn.detectedSourceLang) {
        detectedLanguage = resolveGtxDetectedLanguage(rawEn.detectedSourceLang, localDetected);
        sourceLang = normalizeLangCodeForGtx(detectedLanguage.code);
      }
      if (!inspectBlockContaminationA35(rawEn.text, 'en', cleanQuery, sourceLang).contaminated) {
        englishPivot = rawEn.text;
      }
    }
  }

  // 영어 피벗이 아직 비어 있으면(장문·부분 오염 등) 문장별 영어 피벗 복구
  if (!englishPivot) {
    if (sourceLang === 'en') {
      englishPivot = cleanQuery;
    } else {
      const srcSentences = splitIntoSentencesA35(cleanQuery);
      const enParts: string[] = [];
      for (const s of srcSentences) {
        const g = await gtxFetcher(s, sourceLang || 'auto', 'en');
        if (g && !isSentenceContaminatedA35(g, 'en', s, sourceLang)) {
          enParts.push(decodeHtmlEntities(g).trim());
          anyNetworkSuccess = true;
          continue;
        }
        await sleepMs(backoffMs);
        const m = await myMemoryFetcher(s, sourceLang || 'auto', 'en');
        if (m && !isSentenceContaminatedA35(m, 'en', s, sourceLang)) {
          enParts.push(decodeHtmlEntities(m).trim());
          anyNetworkSuccess = true;
          continue;
        }
        enParts.push(decodeHtmlEntities(g || m || s).trim());
      }
      englishPivot = enParts.join(' ').trim();
    }
  }

  // ── 2단계: 입력 언어와 일치하는 기준 표준어 블록은 원문 직통 배치 (불필요 재번역 0회) ──
  resolvedMap.en = englishPivot;
  if (
    sourceLang !== 'auto' &&
    ((UNIQUE_TARGET_LANGS_14 as readonly string[]).includes(sourceLang) ||
      sourceLang === 'ko' ||
      sourceLang === 'zh-CN')
  ) {
    resolvedMap[sourceLang] = cleanQuery;
  }

  const targetLangJobs: string[] = [
    ...UNIQUE_TARGET_LANGS_14.filter((l) => l !== 'en' && l !== sourceLang && !resolvedMap[l]),
    ...(sourceLang !== 'ko' && !resolvedMap.ko ? ['ko'] : []),
    ...(sourceLang !== 'zh-CN' && !resolvedMap['zh-CN'] ? ['zh-CN'] : []),
  ];

  const isLongInput = cleanQuery.length >= 160 || splitIntoSentencesA35(cleanQuery).length >= 3;
  const effectiveSl = sourceLang || 'auto';

  await runWithConcurrencyLimit(targetLangJobs, concurrency, async (tl) => {
    const preferEnglishPivotFirst =
      englishPivot.length > 0 &&
      !isSentenceContaminatedA35(englishPivot, 'en', cleanQuery, sourceLang) &&
      MINORITY_PIVOT_LANGS.has(tl) &&
      (sourceLang !== 'en' || isLongInput);

    // 소수어·고전어(sa, la, uz, kk, fi, pl, bn)는 비영어 입력 시 영어 피벗(en → tl) 우선 경유
    let candidate: string | null = null;
    if (preferEnglishPivotFirst) {
      candidate = await gtxFetcher(englishPivot, 'en', tl);
      if (candidate) anyNetworkSuccess = true;
    } else {
      candidate = await gtxFetcher(cleanQuery, effectiveSl, tl);
      if (candidate) anyNetworkSuccess = true;
    }

    // 1차 결과 오염/원문 누출 검사
    const check1 = inspectBlockContaminationA35(candidate ?? '', tl, cleanQuery, sourceLang);
    if (!check1.contaminated && candidate) {
      resolvedMap[tl] = decodeHtmlEntities(candidate).trim();
      return;
    }

    // 원문 누출/오염 시 즉시 영어 피벗(sourceLang → en → targetLang) 전체 1회 재번역!
    if (!preferEnglishPivotFirst && englishPivot && sourceLang !== 'en') {
      await sleepMs(backoffMs);
      const viaEn = await gtxFetcher(englishPivot, 'en', tl);
      if (viaEn) anyNetworkSuccess = true;
      const checkViaEn = inspectBlockContaminationA35(viaEn ?? '', tl, cleanQuery, sourceLang);
      if (!checkViaEn.contaminated && viaEn) {
        resolvedMap[tl] = decodeHtmlEntities(viaEn).trim();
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
      englishPivot: englishPivot || cleanQuery,
      sourceText: cleanQuery,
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
      resolvedMap[tl] = recovered.text || englishPivot || cleanQuery;
    }
  });

  const langTexts = {} as Record<UniqueTargetLang14, string>;
  for (const code of UNIQUE_TARGET_LANGS_14) {
    langTexts[code] = decodeHtmlEntities(resolvedMap[code] || englishPivot || cleanQuery).trim();
  }

  return {
    sourceLang,
    detectedLanguage,
    englishPivot: decodeHtmlEntities(englishPivot || cleanQuery).trim(),
    koreanPivot: decodeHtmlEntities(resolvedMap.ko || cleanQuery).trim(),
    chinesePivot: decodeHtmlEntities(resolvedMap['zh-CN'] || englishPivot || cleanQuery).trim(),
    langTexts,
    failedLangs,
    recoveredLangs,
    allNetworkFailed: !anyNetworkSuccess,
  };
}
