// MDSMEDICINE · 쥐룡기어 V1.02 — 문법 탭 Row 2 자가복사(Self-Echo) 영구 근절용
// 줄바꿈(\n) 1회 배치 단어 번역 엔진 + 메모리/State 캐시 + Self-Echo 탐지 가드

import { a35GlossBatchLru } from '../utils/a35StorageLruGuard';
import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';

const batchResponseCache = new Map<string, string[]>();
const singleTokenCache = new Map<string, string>();
const inFlightBatchRequests = new Map<string, Promise<string[]>>();

const HANGUL_RE = /[가-힣]/;
const LATIN_ONLY_RE = /^[a-z0-9\s'-]+$/i;

// 단순 음차 고유명사 화이트리스트 (비영어 블록에서 원문과 영어 표기가 자연스럽게 일치하는 경우만 예외)
const TRANSCODED_PROPER_NOUN_ALLOWLIST = new Set([
  'miso',
  'kimchi',
  'ramen',
  'sushi',
  'seoul',
  'busan',
  'tokyo',
  'paris',
  'london',
  'berlin',
  'rome',
  'cheonggukjang',
  'bibimbap',
  'bulgogi',
  'americano',
  'espresso',
  'latte',
  'pizza',
  'pasta',
  'borscht',
]);

export function cleanPunctuation(token: string): string {
  return (token || '')
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/^[¿¡"'«»(\[{]+|[.?!,;:"'»)\]},،؟।॥—–-]+$/g, '')
    .trim();
}

export function buildTokenGlossCacheKey(
  sourceLang: string,
  targetLang: string,
  token: string,
): string {
  return `${sourceLang}|${targetLang}|${cleanPunctuation(token).toLowerCase()}`;
}

export function getCachedBatchTokenGloss(
  token: string,
  sourceLang: string,
  targetLang: string,
): string | null {
  const key = buildTokenGlossCacheKey(sourceLang, targetLang, token);
  return singleTokenCache.get(key) ?? null;
}

export function setCachedBatchTokenGloss(
  token: string,
  sourceLang: string,
  targetLang: string,
  gloss: string,
): void {
  const cleanTok = cleanPunctuation(token);
  const cleanGloss = (gloss || '').trim();
  if (!cleanTok || !cleanGloss) return;
  singleTokenCache.set(buildTokenGlossCacheKey(sourceLang, targetLang, cleanTok), cleanGloss);
}

/**
 * GrammarVizZeroLeakGuard — Self-Echo(Row 2 자가복사) 정밀 탐지기
 * - 한국어 카드(`MID_KO`): Row 2에 한글(`[가-힣]`)이 남아있으면 미완료(자가복사) 판정!
 * - 영어 피벗(`TOP_EN`) 및 영미 블록(`B13/B14/B15`): Row 2에 한글이 없고 원문(Row 3)과 동일하거나 영문 그대로 남아있으면 미완료!
 * - 비영어 대상 블록(`B01~B12`, `B16~B25`): Row 2가 Row 3의 소문자/부호제거 값과 완전히 동일하면(단순 음차 고유명사 제외) Self-Echo 판정!
 */
export function isSelfEchoRow2(
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET',
  blockId: string,
  row2Gloss: string,
  row3Surface: string,
): boolean {
  const cleanSurface = cleanPunctuation(row3Surface);
  const cleanGloss = cleanPunctuation(row2Gloss);
  if (!cleanSurface) return false;
  if (!cleanGloss) return true;

  // 1) 한국어 카드 (ko -> zh-CN): Row 2에 한글이 단 한 글자라도 남으면 무조건 자가복사/미번역!
  if (tierId === 'MID_KO') {
    return HANGUL_RE.test(cleanGloss) || cleanGloss.toLowerCase() === cleanSurface.toLowerCase();
  }

  // 2) 영어 피벗 또는 B13/B14/B15 (en -> ko): Row 2에 한국어가 없으면서 원문과 같거나 순수 영문 그대로면 미번역!
  const isEnglishToKo =
    tierId === 'TOP_EN' || blockId === 'B13' || blockId === 'B14' || blockId === 'B15';
  if (isEnglishToKo) {
    // "= US · KO" 정렬 포맷(B15 왕실 포쉬 구문)은 이미 한국어 뜻 포함 시 정상
    if (HANGUL_RE.test(cleanGloss)) return false;
    if (cleanGloss.toLowerCase() === cleanSurface.toLowerCase()) return true;
    if (LATIN_ONLY_RE.test(cleanGloss)) return true;
    return false;
  }

  // 3) 비영어 대상 블록 (B01~B12, B16~B25 -> en): 원문과 소문자/부호제거 값이 완전히 같으면 Self-Echo!
  const normSurface = cleanSurface.toLowerCase();
  const normGloss = cleanGloss.toLowerCase();
  if (normSurface === normGloss) {
    if (TRANSCODED_PROPER_NOUN_ALLOWLIST.has(normSurface)) {
      return false;
    }
    return true;
  }

  // 비라틴 문자(키릴/아랍/데바나가리/벵골/한글)가 영어 피벗 Row 2에 그대로 남았으면 무조건 Self-Echo!
  if (/[\u0400-\u04FF\u0600-\u06FF\u0900-\u09FF가-힣]/.test(cleanGloss)) {
    return true;
  }

  return false;
}

async function fetchGoogleGtxJoined(
  joinedText: string,
  sourceLang: string,
  targetLang: string,
  timeoutMs = 7000,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const sl = sourceLang || 'auto';
    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joinedText)}`;
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown[];
    const segments = Array.isArray(data?.[0]) ? (data[0] as unknown[]) : [];
    const combined = decodeHtmlEntities(
      segments
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join(''),
    );
    return combined;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function translateIndividualFallback(
  cleanedTokens: string[],
  sourceLang: string,
  targetLang: string,
): Promise<string[]> {
  const results = await Promise.all(
    cleanedTokens.map(async (tok) => {
      if (!tok) return '';
      const cached = getCachedBatchTokenGloss(tok, sourceLang, targetLang);
      if (cached) return cached;
      const single = await fetchGoogleGtxJoined(tok, sourceLang, targetLang, 5000);
      const out = (single ?? '').replace(/\r?\n/g, ' ').trim();
      if (out) {
        setCachedBatchTokenGloss(tok, sourceLang, targetLang, out);
        return out;
      }
      return tok;
    }),
  );
  return results;
}

/**
 * 줄바꿈(\n) 1회 배치 단어 번역기:
 * 1) 캐시 히트 시 0ms 즉시 반환
 * 2) `tokens.map(cleanPunctuation).join('\n')`을 Google GTX API에 단 1회 배치 요청
 * 3) 응답 줄 수가 정확히 일치하면 즉시 1:1 배열 반환 및 캐싱
 * 4) 줄 수가 어긋나면 4개씩 청크 분할 재시도 → 그래도 실패 시에만 개별 단어 폴백
 */
export async function fetchBatchTokenGlosses(
  tokens: string[],
  sourceLang: string,
  targetLang: string,
): Promise<string[]> {
  if (!tokens || tokens.length === 0) return [];
  const cleanedTokens = tokens.map((t) => cleanPunctuation(t));
  if (sourceLang === targetLang) {
    return cleanedTokens;
  }

  const batchKey = `${sourceLang}|${targetLang}|${cleanedTokens.join('\n')}`;
  const cachedBatch = batchResponseCache.get(batchKey);
  if (cachedBatch && cachedBatch.length === cleanedTokens.length) {
    return cachedBatch;
  }

  const persistedBatch = a35GlossBatchLru.get(batchKey);
  if (persistedBatch && persistedBatch.length === cleanedTokens.length) {
    batchResponseCache.set(batchKey, persistedBatch);
    cleanedTokens.forEach((tok, idx) => {
      if (tok && persistedBatch[idx]) {
        setCachedBatchTokenGloss(tok, sourceLang, targetLang, persistedBatch[idx]);
      }
    });
    return persistedBatch;
  }

  // 모든 토큰이 이미 개별 캐시에 있으면 네트워크 호출 없이 즉시 조립
  const allSingleCached = cleanedTokens.map((t) =>
    t ? getCachedBatchTokenGloss(t, sourceLang, targetLang) : '',
  );
  if (allSingleCached.every((v) => v !== null)) {
    const resolved = allSingleCached.map((v) => v ?? '');
    batchResponseCache.set(batchKey, resolved);
    return resolved;
  }

  const existingInFlight = inFlightBatchRequests.get(batchKey);
  if (existingInFlight) return existingInFlight;

  const task = (async (): Promise<string[]> => {
    const nonEmptyIndices: number[] = [];
    const nonEmptyTokens: string[] = [];
    cleanedTokens.forEach((t, i) => {
      if (t) {
        nonEmptyIndices.push(i);
        nonEmptyTokens.push(t);
      }
    });

    if (nonEmptyTokens.length === 0) return cleanedTokens;

    // 1차: 전체 토큰 줄바꿈(\n) 단 1회 배치 요청
    const joined = nonEmptyTokens.join('\n');
    const rawBatch = await fetchGoogleGtxJoined(joined, sourceLang, targetLang, 7500);
    if (rawBatch !== null) {
      const lines = rawBatch
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((line) => line.trim())
        .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''));

      if (lines.length === nonEmptyTokens.length && lines.every((l) => l.length > 0)) {
        const finalArr = [...cleanedTokens];
        nonEmptyIndices.forEach((origIdx, pos) => {
          const val = lines[pos];
          finalArr[origIdx] = val;
          setCachedBatchTokenGloss(nonEmptyTokens[pos], sourceLang, targetLang, val);
        });
        batchResponseCache.set(batchKey, finalArr);
        a35GlossBatchLru.set(batchKey, finalArr);
        return finalArr;
      }
    }

    // 2차 폴백: 줄 수 불일치 시 4개씩 청크 분할 배치 요청
    const chunkedOut = [...cleanedTokens];
    const CHUNK_SIZE = 4;
    for (let start = 0; start < nonEmptyTokens.length; start += CHUNK_SIZE) {
      const sliceTokens = nonEmptyTokens.slice(start, start + CHUNK_SIZE);
      const sliceOrigIndices = nonEmptyIndices.slice(start, start + CHUNK_SIZE);

      let sliceLines: string[] | null = null;
      if (sliceTokens.length > 1) {
        const rawChunk = await fetchGoogleGtxJoined(
          sliceTokens.join('\n'),
          sourceLang,
          targetLang,
          6000,
        );
        if (rawChunk !== null) {
          const parsed = rawChunk
            .replace(/\r\n/g, '\n')
            .split('\n')
            .map((line) => line.trim())
            .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''));
          if (parsed.length === sliceTokens.length && parsed.every((l) => l.length > 0)) {
            sliceLines = parsed;
          }
        }
      }

      // 3차 폴백: 청크도 실패/불일치 시 해당 소수 토큰만 개별 요청
      if (!sliceLines) {
        sliceLines = await translateIndividualFallback(sliceTokens, sourceLang, targetLang);
      }

      sliceOrigIndices.forEach((origIdx, pos) => {
        const val = sliceLines![pos] || sliceTokens[pos];
        chunkedOut[origIdx] = val;
        if (val) {
          setCachedBatchTokenGloss(sliceTokens[pos], sourceLang, targetLang, val);
        }
      });
    }

    batchResponseCache.set(batchKey, chunkedOut);
    a35GlossBatchLru.set(batchKey, chunkedOut);
    return chunkedOut;
  })();

  inFlightBatchRequests.set(batchKey, task);
  try {
    return await task;
  } finally {
    inFlightBatchRequests.delete(batchKey);
  }
}
