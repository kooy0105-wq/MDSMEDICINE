// MDSMEDICINE · 쥐룡기어 V1.03 — 36블록(G01~G36) 전 구간 Zero-Fallback Edge TTS 엔진
// - 시스템 TTS(window.speechSynthesis) 폴백 100% 영구 제거
// - 75자 이하(아랍어 65자, 태국·크메르·티베트어 60자) 안전 청크 분할
// - 2청크 선행 프리페치(Lookahead Prefetch)로 장문(500~1000자) 무끊김 재생
// - 청크당 12000ms 타임아웃 + 3회 백오프 재시도(350/800/1500ms) + 특수기호 정제 + 35자 자동 반갈라치기(Auto-Bisect)
// - Edge TTS 워커 규격 엄수: POST, { text, voice } ONLY

import ttsCfgRaw from '../config/tts_zero_fallback_36blocks_v103.json';
import { assertMonolingualEdgeVoice } from '../engine/mdsSpecs';
import {
  isScriptMismatchForVoice,
  SCRIPT_MISMATCH_ERROR_MESSAGE,
} from '../engine/edgeAudioService';
import { sanitizeForEdgeTtsFirewall5 } from '../engines/spb/spbUniversalStressCompiler';
import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';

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

export const ZERO_FALLBACK_TTS_CONFIG = deepFreeze(ttsCfgRaw);

const ARABIC_RTL_BLOCK_IDS = new Set(['B10', 'B11', 'B12', 'N05', 'N06', 'G14', 'G15', 'G16', 'G17', 'G18']);
const ASIAN_TIGHT_BLOCK_IDS = new Set(['N07', 'N08', 'N09', 'G24', 'G25', 'G26']);

export function getSafeMaxCharsForBlock(blockId?: string, voice?: string): number {
  const id = (blockId || '').toUpperCase();
  const v = (voice || '').toLowerCase();
  if (id === 'KA' || v.startsWith('ka-ge')) {
    return 240;
  }
  if (
    ASIAN_TIGHT_BLOCK_IDS.has(id) ||
    v.startsWith('th-') ||
    v.startsWith('km-') ||
    v.startsWith('bo-') ||
    v.startsWith('zh-cn-xiaoxiao')
  ) {
    return ZERO_FALLBACK_TTS_CONFIG.chunkingPolicy.thaiKhmerTibetanMaxChars; // 60
  }
  if (ARABIC_RTL_BLOCK_IDS.has(id) || v.startsWith('ar-')) {
    return ZERO_FALLBACK_TTS_CONFIG.chunkingPolicy.rtlArabicMaxChars; // 65
  }
  return ZERO_FALLBACK_TTS_CONFIG.chunkingPolicy.defaultMaxChars; // 75
}

export interface ZeroFallbackPlayOptions {
  text: string;
  voice: string;
  blockId?: string;
  workerUrl?: string;
  playbackRate?: number;
  preservesPitch?: boolean;
  interChunkPauseMs?: number;
  isRtlOrAsian?: boolean;
  maxCharsOverride?: number;
  preSplitChunks?: string[]; // B07 초극강모드 평탄억양 청크 등 사전 분할 청크 존중
  safeChunkTransform?: (chunk: string) => string; // 2차·3차 재시도용 블록별 안전 정제 훅
  customPlayUrl?: (objectUrl: string, chunkIndex: number, totalChunks: number) => Promise<void>;
  customCacheKey?: (chunkText: string, voice: string) => string;
  onChunkProgress?: (current: number, total: number) => void;
  onStatusNotice?: (msg: string) => void;
  signal?: AbortSignal;
}

const MAX_BLOB_LRU_ENTRIES = 48;
const audioBlobCache = new Map<string, string>();

function setAudioBlobLru(key: string, url: string): void {
  const existing = audioBlobCache.get(key);
  if (existing && existing !== url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(existing);
    audioBlobCache.delete(key);
  }
  audioBlobCache.set(key, url);
  while (audioBlobCache.size > MAX_BLOB_LRU_ENTRIES) {
    const oldestKey = audioBlobCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestUrl = audioBlobCache.get(oldestKey);
    audioBlobCache.delete(oldestKey);
    if (oldestUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(oldestUrl);
    }
  }
}

export function clearZeroFallbackAudioCache(): void {
  for (const url of audioBlobCache.values()) {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  }
  audioBlobCache.clear();
}

function splitOversizedToken(token: string, maxChars: number): string[] {
  if (token.length <= maxChars) return [token];
  // 티베트어(tsheg '་')나 하이픈 경계 우선 분할, 없으면 고정 길이 분할 (태국·크메르 무공백 장문 100% 보장)
  const parts: string[] = [];
  let remaining = token;
  while (remaining.length > maxChars) {
    const slice = remaining.slice(0, maxChars);
    const tshegIdx = slice.lastIndexOf('་');
    const hyphenIdx = slice.lastIndexOf('-');
    const cutAt =
      tshegIdx >= Math.floor(maxChars * 0.45)
        ? tshegIdx + 1
        : hyphenIdx >= Math.floor(maxChars * 0.45)
          ? hyphenIdx + 1
          : maxChars;
    parts.push(remaining.slice(0, cutAt).trim());
    remaining = remaining.slice(cutAt).trim();
  }
  if (remaining) parts.push(remaining);
  return parts.filter(Boolean);
}

// 1) 36블록 범용 안전 청크 분할기 (기본 75자, 아랍어 65자, 태국·크메르·티베트어 60자 이하 100% 보장)
export function splitTextIntoSafeEdgeChunks(rawText: string, maxChars = 75): string[] {
  const clean = decodeHtmlEntities(rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[.!?।།。！？])\s+/).filter(Boolean);
  const chunks: string[] = [];

  for (const s of sentences) {
    if (s.length <= maxChars) {
      chunks.push(s);
      continue;
    }
    const clauses = s.split(/(?<=[,;:\u060C\u061B])\s+/).filter(Boolean);
    let buf = '';
    for (const c of clauses) {
      if (c.length > maxChars) {
        if (buf) {
          chunks.push(buf);
          buf = '';
        }
        // 어절 단위 강제 분할 (단, 러시아어 전치사·접속사 о, в, с, у, по, на, к, и, но, а 바로 뒤 절단 금지!)
        const ruNoSplitTrailing = new Set([
          'о', 'об', 'обо', 'в', 'во', 'с', 'со', 'у', 'по', 'на', 'к', 'ко',
          'и', 'но', 'а', 'из', 'от', 'до', 'за', 'под', 'при', 'над', 'не', 'ни',
          'без', 'нэ', 'ньэ', 'бэз', 'бьэз',
        ]);
        const words = c.split(/\s+/).filter(Boolean);
        let wBuf = '';
        for (const w of words) {
          if (w.length > maxChars) {
            if (wBuf) {
              chunks.push(wBuf);
              wBuf = '';
            }
            chunks.push(...splitOversizedToken(w, maxChars));
          } else if (wBuf && wBuf.length + 1 + w.length > maxChars) {
            const bufParts = wBuf.split(/\s+/);
            const lastTok = (bufParts[bufParts.length - 1] ?? '')
              .toLowerCase()
              .replace(/[\u0301.,!?;:()"'«»-]/g, '');
            if (bufParts.length >= 2 && ruNoSplitTrailing.has(lastTok)) {
              // 전치사·접속사를 다음 청크의 선두로 이동해 "со-ньээт о | зьэмлеэ" 절단 원천 차단
              const movedPrep = bufParts.pop()!;
              chunks.push(bufParts.join(' '));
              wBuf = `${movedPrep} ${w}`;
            } else {
              chunks.push(wBuf);
              wBuf = w;
            }
          } else {
            wBuf = wBuf ? `${wBuf} ${w}` : w;
          }
        }
        if (wBuf) chunks.push(wBuf);
      } else if (buf && buf.length + 1 + c.length > maxChars) {
        chunks.push(buf);
        buf = c;
      } else {
        buf = buf ? `${buf} ${c}` : c;
      }
    }
    if (buf) chunks.push(buf);
  }

  return chunks.flatMap((ch) => (ch.length <= maxChars ? [ch] : splitOversizedToken(ch, maxChars)));
}

function sanitizeRetryPunctuation(text: string): string {
  return text
    .replace(/[«»„“”"()[\]{}—–…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function waitAbortableMs(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// 2) 단일 청크 Edge TTS 합성 (12000ms 타임아웃 + 3회 백오프 재시도 + 특수기호 정제 + 시스템 폴백 영구 금지)
export async function fetchEdgeChunkBlobUrl(
  chunkText: string,
  voice: string,
  signal?: AbortSignal,
  options?: {
    workerUrl?: string;
    cacheKey?: string;
    safeChunkTransform?: (chunk: string) => string;
  },
): Promise<string> {
  const safeVoice = assertMonolingualEdgeVoice(voice);
  const cleanedBase = sanitizeForEdgeTtsFirewall5(decodeHtmlEntities(chunkText));
  if (!cleanedBase) throw new Error('Empty TTS chunk');

  if (isScriptMismatchForVoice(safeVoice, cleanedBase)) {
    const mismatchErr = new Error(SCRIPT_MISMATCH_ERROR_MESSAGE);
    mismatchErr.name = 'ScriptMismatchError';
    throw mismatchErr;
  }

  const cacheKey =
    options?.cacheKey ?? `${ZERO_FALLBACK_TTS_CONFIG.cachePrefix}${safeVoice}::${cleanedBase}`;
  const cached = audioBlobCache.get(cacheKey);
  if (cached) {
    // LRU touch
    audioBlobCache.delete(cacheKey);
    audioBlobCache.set(cacheKey, cached);
    return cached;
  }

  const endpoint = options?.workerUrl?.trim() || ZERO_FALLBACK_TTS_CONFIG.workerLock.endpoint;
  const { perChunkTimeoutMs, maxRetriesPerChunk, retryBackoffMs } =
    ZERO_FALLBACK_TTS_CONFIG.chunkingPolicy;

  let lastErr: unknown;
  for (let attempt = 0; attempt < maxRetriesPerChunk; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    let safeText = cleanedBase;
    if (attempt === 1) {
      safeText = sanitizeRetryPunctuation(
        options?.safeChunkTransform ? options.safeChunkTransform(cleanedBase) : cleanedBase,
      );
    } else if (attempt >= 2) {
      const transformed = options?.safeChunkTransform
        ? options.safeChunkTransform(cleanedBase)
        : cleanedBase;
      safeText = sanitizeRetryPunctuation(transformed).replace(/[,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
    if (!safeText) safeText = cleanedBase;

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, perChunkTimeoutMs);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: safeText, voice: safeVoice }), // { text, voice } ONLY 엄수!
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || contentType.includes('application/json') || contentType.includes('text/')) {
        throw new Error(`HTTP ${res.status}`);
      }

      const blob = await res.blob();
      if (blob.size < 100) throw new Error(`Empty audio blob (${blob.size}B)`);

      const url = URL.createObjectURL(blob);
      setAudioBlobLru(cacheKey, url);
      return url;
    } catch (err) {
      if (signal?.aborted && !timedOut) {
        throw new DOMException('Aborted', 'AbortError');
      }
      if (err instanceof Error && err.name === 'ScriptMismatchError') {
        throw err;
      }
      lastErr = timedOut ? new Error(`Edge TTS timeout (${perChunkTimeoutMs}ms)`) : err;
      if (attempt < maxRetriesPerChunk - 1) {
        await waitAbortableMs(retryBackoffMs[attempt] ?? 800, signal);
      }
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  throw lastErr ?? new Error('Edge TTS chunk retry exhausted');
}

function playSingleAudioUrl(url: string, opts: ZeroFallbackPlayOptions): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    const anyAudio = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    const pp = opts.preservesPitch ?? true;
    const applyProfile = () => {
      anyAudio.preservesPitch = pp;
      anyAudio.mozPreservesPitch = pp;
      anyAudio.webkitPreservesPitch = pp;
      audio.playbackRate = opts.playbackRate ?? 1.0;
    };
    applyProfile();
    audio.onplaying = applyProfile;

    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      if (opts.signal) {
        opts.signal.removeEventListener('abort', onAbort);
      }
      resolve();
    };
    const onAbort = () => {
      try {
        audio.pause();
      } catch {
        // ignore
      }
      cleanup();
    };

    audio.onended = cleanup;
    audio.onerror = cleanup;
    if (opts.signal) {
      if (opts.signal.aborted) {
        cleanup();
        return;
      }
      opts.signal.addEventListener('abort', onAbort, { once: true });
    }
    void audio.play().catch(cleanup);
  });
}

// 3) 2청크 선행 프리페치 + 35자 자동 반갈라치기(Auto-Bisect) 순차 무중단 재생기 (시스템 TTS 폴백 0%)
export async function playZeroFallbackEdgeTts(
  opts: ZeroFallbackPlayOptions,
): Promise<{ chunksPlayed: number; aborted: boolean }> {
  const maxChars =
    opts.maxCharsOverride ??
    (opts.isRtlOrAsian
      ? ZERO_FALLBACK_TTS_CONFIG.chunkingPolicy.rtlArabicMaxChars
      : getSafeMaxCharsForBlock(opts.blockId, opts.voice));

  const chunks =
    opts.preSplitChunks && opts.preSplitChunks.length > 0
      ? opts.preSplitChunks.flatMap((c) => splitTextIntoSafeEdgeChunks(c, maxChars))
      : splitTextIntoSafeEdgeChunks(opts.text, maxChars);

  if (chunks.length === 0) {
    return { chunksPlayed: 0, aborted: false };
  }

  const lookahead = ZERO_FALLBACK_TTS_CONFIG.chunkingPolicy.prefetchLookaheadChunks; // 2
  const pendingPromises = new Map<number, Promise<string>>();

  const enqueueFetch = (idx: number) => {
    if (idx < chunks.length && !pendingPromises.has(idx)) {
      const text = chunks[idx];
      const p = fetchEdgeChunkBlobUrl(text, opts.voice, opts.signal, {
        workerUrl: opts.workerUrl,
        cacheKey: opts.customCacheKey?.(text, opts.voice),
        safeChunkTransform: opts.safeChunkTransform,
      });
      // Unhandled rejection 방지 (프리페치 실패는 실제 재생 차례에서 Auto-Bisect로 복구)
      p.catch(() => undefined);
      pendingPromises.set(idx, p);
    }
  };

  // 초기 3청크(현재 + 2개 선행 프리페치) 즉시 합성 시작
  for (let i = 0; i < Math.min(1 + lookahead, chunks.length); i++) {
    enqueueFetch(i);
  }

  let chunksPlayed = 0;

  for (let i = 0; i < chunks.length; i++) {
    if (opts.signal?.aborted) {
      return { chunksPlayed, aborted: true };
    }

    opts.onChunkProgress?.(i + 1, chunks.length);

    // 다음 2개 청크 백그라운드 프리페치 유지
    for (let k = 1; k <= lookahead; k++) {
      enqueueFetch(i + k);
    }

    let blobUrl: string | null = null;
    try {
      blobUrl = await pendingPromises.get(i)!;
    } catch (err) {
      if (opts.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
        return { chunksPlayed, aborted: true };
      }
      if (err instanceof Error && err.name === 'ScriptMismatchError') {
        throw err;
      }

      // 최후 방어: 35자 자동 반갈라치기(Auto-Bisect) + 특수기호 정제 후 100% Edge TTS 완주 (시스템 TTS 폴백 영구 금지!)
      const cleanedChunk = sanitizeRetryPunctuation(
        opts.safeChunkTransform ? opts.safeChunkTransform(chunks[i]) : chunks[i],
      );
      const subChunks = splitTextIntoSafeEdgeChunks(cleanedChunk || chunks[i], 35);
      opts.onStatusNotice?.(
        `[${opts.blockId ?? 'TTS'}] 청크 ${i + 1}/${chunks.length} 자동 분할 재합성 (Edge TTS 100%)...`,
      );

      for (const sc of subChunks) {
        if (opts.signal?.aborted) {
          return { chunksPlayed, aborted: true };
        }
        try {
          const subUrl = await fetchEdgeChunkBlobUrl(sc, opts.voice, opts.signal, {
            workerUrl: opts.workerUrl,
            cacheKey: opts.customCacheKey?.(sc, opts.voice),
            safeChunkTransform: opts.safeChunkTransform,
          });
          if (opts.signal?.aborted) return { chunksPlayed, aborted: true };
          if (opts.customPlayUrl) {
            await opts.customPlayUrl(subUrl, i, chunks.length);
          } else {
            await playSingleAudioUrl(subUrl, opts);
          }
          chunksPlayed += 1;
        } catch (subErr) {
          if (opts.signal?.aborted || (subErr instanceof Error && subErr.name === 'AbortError')) {
            return { chunksPlayed, aborted: true };
          }
          if (subErr instanceof Error && subErr.name === 'ScriptMismatchError') {
            throw subErr;
          }
          // 시스템 TTS 폴백 금지: 단일 서브청크 네트워크 단절 시에도 시스템 TTS로 빠지지 않고 다음 청크 계속 진행
        }
      }
      continue;
    }

    if (opts.signal?.aborted) {
      return { chunksPlayed, aborted: true };
    }

    if (blobUrl) {
      if (opts.customPlayUrl) {
        await opts.customPlayUrl(blobUrl, i, chunks.length);
      } else {
        await playSingleAudioUrl(blobUrl, opts);
      }
      chunksPlayed += 1;
    }

    if (opts.interChunkPauseMs && opts.interChunkPauseMs > 0 && i < chunks.length - 1) {
      try {
        await waitAbortableMs(opts.interChunkPauseMs, opts.signal);
      } catch {
        return { chunksPlayed, aborted: true };
      }
    }
  }

  return { chunksPlayed, aborted: false };
}
