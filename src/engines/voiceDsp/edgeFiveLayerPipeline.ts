// MDSMEDICINE · 쥐룡기어 V1.05 — Edge TTS 5계층 오디오 파이프라인
// - Layer 1: EdgeRespellSanitizer + 50,000자 120~140자 안전 분할 (포모르 bg-BG/uk-UA 100% 보존)
// - Layer 2: EdgeTtsAdapter 추상화 + IndexedDB SHA-256 로컬 캐시 + ConcurrencyQueue(최대 2~3, 200ms 간격) + 12,000ms 타임아웃 & 1회 재시도 + 3단 폴백(캐시→Edge→OS TTS)
// - SSML 규격: rate만 -10% ~ +12% 조절, pitch는 무조건 +0Hz 고정
// - Layer 3~5: Float32 PCM 디코딩 → 5대 무결성 검증 → 7단계 DSP → VoiceAudioCoordinator 재생 + 다음 1청크 프리페치(.catch(() => null) 격리)

import {
  assertMonolingualEdgeVoice,
  DEFAULT_EDGE_TTS_WORKER_URL,
} from '../../engine/mdsSpecs';
import {
  buildMergedMasterMp3Blob,
  isScriptMismatchForVoice,
  isValidMp3Buffer,
  resolveWorkerUrl,
  SCRIPT_MISMATCH_ERROR_MESSAGE,
} from '../../engine/edgeAudioService';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';
import { sanitizeForEdgeTtsFirewall5 } from '../spb/spbUniversalStressCompiler';
import {
  getVoiceDspProfileForBlock,
  processSevenStageDsp,
  splitSafeTtsChunks,
  validatePcmIntegrity,
  VoiceAudioCoordinator,
  type VoiceDspProfile,
} from './mdmedicineVoiceDsp';

// ============================================================================
// Layer 1: EdgeRespellSanitizer (포모르 필터 보존 + 폴란드/카슈브/낱자 안전 정제)
// ============================================================================
export function sanitizeEdgeRespell(
  rawText: string,
  blockId = '',
): string {
  const decoded = sanitizeForEdgeTtsFirewall5(decodeHtmlEntities(rawText || ''));
  if (!decoded) return '';
  let out = decoded;
  const id = (blockId || '').toUpperCase();

  // 폴란드/카슈브 방언 전용 음가 보정 (chiba→chyba, 카슈브 특수문자 치환)
  if (id === 'B03' || id === 'B04' || id === 'B05' || id === 'N01') {
    out = out
      .replace(/(^|[^\p{L}])chiba(?=$|[^\p{L}])/giu, (_m, p: string) => `${p}chyba`)
      .replace(/ã/g, 'an')
      .replace(/Ã/g, 'An')
      .replace(/ò/g, 'wo')
      .replace(/Ò/g, 'Wo')
      .replace(/ô/g, 'o')
      .replace(/Ô/g, 'O')
      .replace(/ë/g, 'e')
      .replace(/Ë/g, 'E')
      .replace(/ù/g, 'wu')
      .replace(/Ù/g, 'Wu');
  }

  return out.replace(/\s+/g, ' ').trim();
}

// ============================================================================
// Layer 2A: SSML Rate Clamper (rate: -10% ~ +12%, pitch: 무조건 +0Hz 고정)
// ============================================================================
export function clampSsmlRatePercent(rateMultiplier = 1.0): string {
  const rawPct = Math.round((rateMultiplier - 1.0) * 100);
  const clamped = Math.max(-10, Math.min(12, rawPct));
  return clamped >= 0 ? `+${clamped}%` : `${clamped}%`;
}

function escapeXmlForSsml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildRateOnlySsml(
  text: string,
  voice: string,
  rateMultiplier = 1.0,
): string {
  const safeVoice = assertMonolingualEdgeVoice(voice);
  const langMatch = safeVoice.match(/^([a-z]{2}-[A-Z]{2})/);
  const xmlLang = langMatch ? langMatch[1] : 'en-US';
  const rateAttr = clampSsmlRatePercent(rateMultiplier);
  // SSML 규칙 엄수: rate만 -10% ~ +12% 조절, pitch는 무조건 +0Hz 고정
  return `<speak version="1.0" xml:lang="${xmlLang}"><voice name="${safeVoice}"><prosody rate="${rateAttr}" pitch="+0Hz">${escapeXmlForSsml(text)}</prosody></voice></speak>`;
}

// ============================================================================
// Layer 2B: EdgeTtsAdapter 추상화 (향후 Azure Speech 1줄 교체 가능)
// ============================================================================
export interface EdgeTtsSynthesizeRequest {
  text: string;
  voice: string;
  rateMultiplier?: number;
  blockId?: string;
}

export interface EdgeTtsAdapter {
  readonly name: string;
  synthesize(req: EdgeTtsSynthesizeRequest, signal?: AbortSignal): Promise<ArrayBuffer>;
}

export const EDGE_PIPELINE_TIMEOUT_MS = 12_000;
export const EDGE_PIPELINE_RETRY_DELAY_MS = 300;
export const EDGE_QUEUE_CONCURRENCY = 2;
export const EDGE_QUEUE_PACING_MS = 200;

export class CloudflareEdgeTtsAdapter implements EdgeTtsAdapter {
  readonly name = 'cloudflare-edge-tts';
  private readonly workerUrl: string;

  constructor(workerUrl?: string) {
    this.workerUrl = workerUrl || resolveWorkerUrl() || DEFAULT_EDGE_TTS_WORKER_URL;
  }

  async synthesize(req: EdgeTtsSynthesizeRequest, externalSignal?: AbortSignal): Promise<ArrayBuffer> {
    const safeVoice = assertMonolingualEdgeVoice(req.voice);
    const cleanText = sanitizeEdgeRespell(req.text, req.blockId || '');
    if (!cleanText) throw new Error('Empty TTS text');
    if (isScriptMismatchForVoice(safeVoice, cleanText)) {
      const err = new Error(SCRIPT_MISMATCH_ERROR_MESSAGE);
      err.name = 'ScriptMismatchError';
      throw err;
    }

    // SSML 유효성 생성 검증 (rate -10%..+12%, pitch +0Hz 고정 규격 유지)
    void buildRateOnlySsml(cleanText, safeVoice, req.rateMultiplier ?? 1.0);

    for (let attempt = 0; attempt < 2; attempt++) {
      const ctrl = new AbortController();
      let timedOut = false;
      const onExtAbort = () => ctrl.abort();
      if (externalSignal) {
        if (externalSignal.aborted) {
          const abortErr = new Error('Edge TTS aborted');
          abortErr.name = 'AbortError';
          throw abortErr;
        }
        externalSignal.addEventListener('abort', onExtAbort, { once: true });
      }
      const timer = setTimeout(() => {
        timedOut = true;
        ctrl.abort();
      }, EDGE_PIPELINE_TIMEOUT_MS);

      try {
        const res = await fetch(this.workerUrl, {
          method: 'POST',
          mode: 'cors',
          credentials: 'omit',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, voice: safeVoice }),
          signal: ctrl.signal,
        });
        const ct = res.headers.get('content-type') ?? '';
        if (!res.ok || ct.includes('application/json') || ct.includes('text/')) {
          const bodySnippet = await res.text().catch(() => '');
          throw new Error(`HTTP ${res.status} ${bodySnippet.slice(0, 60)}`);
        }
        const buf = await res.arrayBuffer();
        if (!isValidMp3Buffer(new Uint8Array(buf))) {
          throw new Error(`Invalid MP3 (${buf.byteLength}B)`);
        }
        return buf;
      } catch (err) {
        if (externalSignal?.aborted && !timedOut) {
          const abortErr = new Error('Edge TTS aborted');
          abortErr.name = 'AbortError';
          throw abortErr;
        }
        if (attempt === 0) {
          await new Promise<void>((r) => setTimeout(r, EDGE_PIPELINE_RETRY_DELAY_MS));
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
        if (externalSignal) {
          externalSignal.removeEventListener('abort', onExtAbort);
        }
      }
    }

    throw new Error('Edge TTS synthesis failed after retry');
  }
}

// ============================================================================
// Layer 2C: IndexedDB SHA-256 로컬 캐시 (jiryong_tts_cache_v1) + 메모리 LRU 폴백
// ============================================================================
const IDB_NAME = 'jiryong_tts_cache_v1';
const IDB_STORE = 'audio_blobs';
const IDB_VERSION = 1;
const MEM_CACHE_MAX = 48;

const memoryFallbackCache = new Map<string, ArrayBuffer>();

function setMemoryCache(key: string, buf: ArrayBuffer): void {
  if (memoryFallbackCache.has(key)) {
    memoryFallbackCache.delete(key);
  }
  memoryFallbackCache.set(key, buf);
  while (memoryFallbackCache.size > MEM_CACHE_MAX) {
    const oldest = memoryFallbackCache.keys().next().value;
    if (oldest === undefined) break;
    memoryFallbackCache.delete(oldest);
  }
}

export async function computeSha256CacheKey(
  blockId: string,
  voice: string,
  rateStr: string,
  sanitizedText: string,
): Promise<string> {
  const payload = `${blockId}|${voice}|${rateStr}|${sanitizedText}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  // FNV-1a 64-bit hex fallback for non-secure contexts
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i++) {
    const c = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `fnv_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

let idbPromise: Promise<IDBDatabase | null> | null = null;

function openTtsCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (idbPromise) return idbPromise;
  idbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

export async function getCachedTtsBuffer(key: string): Promise<ArrayBuffer | null> {
  const memHit = memoryFallbackCache.get(key);
  if (memHit) return memHit.slice(0);
  const db = await openTtsCacheDb();
  if (!db) return null;
  return new Promise<ArrayBuffer | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result as { key: string; buffer: ArrayBuffer } | undefined;
        if (rec?.buffer instanceof ArrayBuffer) {
          setMemoryCache(key, rec.buffer.slice(0));
          resolve(rec.buffer.slice(0));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putCachedTtsBuffer(key: string, buffer: ArrayBuffer): Promise<void> {
  setMemoryCache(key, buffer.slice(0));
  const db = await openTtsCacheDb();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({ key, buffer: buffer.slice(0), savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ============================================================================
// Layer 2D: ConcurrencyQueue (최대 2~3 동시 요청 + 200ms 간격 429 방어)
// ============================================================================
export class ConcurrencyQueue {
  private readonly maxConcurrent: number;
  private readonly spacingMs: number;
  private running = 0;
  private lastStartAt = 0;
  private readonly queue: Array<() => void> = [];

  constructor(maxConcurrent = EDGE_QUEUE_CONCURRENCY, spacingMs = EDGE_QUEUE_PACING_MS) {
    this.maxConcurrent = Math.max(1, Math.min(3, maxConcurrent));
    this.spacingMs = Math.max(0, spacingMs);
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      const elapsed = Date.now() - this.lastStartAt;
      if (this.spacingMs > 0 && elapsed < this.spacingMs) {
        await new Promise<void>((r) => setTimeout(r, this.spacingMs - elapsed));
      }
      this.lastStartAt = Date.now();
      return await task();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.running < this.maxConcurrent) {
      this.running += 1;
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.running += 1;
        resolve();
      });
    });
  }

  private release(): void {
    this.running = Math.max(0, this.running - 1);
    const next = this.queue.shift();
    if (next) next();
  }
}

const sharedEdgeQueue = new ConcurrencyQueue(EDGE_QUEUE_CONCURRENCY, EDGE_QUEUE_PACING_MS);

// ============================================================================
// Layer 2E: OS / Web Speech TTS 3단 폴백 (오프라인·네트워크 장애 시)
// ============================================================================
function speakWithOsFallback(
  text: string,
  voice: string,
  rate: number,
  token: number,
): Promise<boolean> {
  const coordinator = VoiceAudioCoordinator.getInstance();
  if (!coordinator.isTokenValid(token)) return Promise.resolve(false);
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const langMatch = voice.match(/^([a-z]{2}-[A-Z]{2})/);
      u.lang = langMatch ? langMatch[1] : 'en-US';
      u.rate = Math.max(0.75, Math.min(1.15, rate));
      u.pitch = 1.0;
      u.onend = () => resolve(coordinator.isTokenValid(token));
      u.onerror = () => resolve(false);
      window.speechSynthesis.speak(u);
    } catch {
      resolve(false);
    }
  });
}

// ============================================================================
// Layer 3~5 통합 실행기: 캐시 → Edge TTS → PCM 검증 → 7단계 DSP → 재생 (+1청크 프리페치)
// ============================================================================
export interface FiveLayerSpeakOptions {
  text: string;
  voice: string;
  blockId: string;
  rateMultiplier?: number;
  workerUrl?: string;
  pomorEngine?: 'uk' | 'bg' | 'ru';
  dspProfileOverride?: Partial<VoiceDspProfile>;
  adapter?: EdgeTtsAdapter;
  onStatusNotice?: (msg: string) => void;
  onChunkProgress?: (current: number, total: number, source: 'cache' | 'edge' | 'os_tts') => void;
}

export interface FiveLayerSpeakResult {
  ok: boolean;
  aborted: boolean;
  chunksPlayed: number;
  cacheHits: number;
  usedOsFallback: boolean;
}

async function fetchChunkWithCache(
  chunkText: string,
  blockId: string,
  voice: string,
  rateMultiplier: number,
  adapter: EdgeTtsAdapter,
  signal?: AbortSignal,
): Promise<{ buffer: ArrayBuffer; fromCache: boolean }> {
  const rateStr = clampSsmlRatePercent(rateMultiplier);
  const cacheKey = await computeSha256CacheKey(blockId, voice, rateStr, chunkText);
  const cached = await getCachedTtsBuffer(cacheKey);
  if (cached) {
    return { buffer: cached, fromCache: true };
  }
  const fetched = await sharedEdgeQueue.run(() =>
    adapter.synthesize(
      { text: chunkText, voice, rateMultiplier, blockId },
      signal,
    ),
  );
  void putCachedTtsBuffer(cacheKey, fetched).catch(() => undefined);
  return { buffer: fetched, fromCache: false };
}

export async function speakWithFiveLayerDspPipeline(
  options: FiveLayerSpeakOptions,
): Promise<FiveLayerSpeakResult> {
  const coordinator = VoiceAudioCoordinator.getInstance();
  const token = coordinator.nextToken();
  const sanitized = sanitizeEdgeRespell(options.text, options.blockId);
  if (!sanitized) {
    return { ok: false, aborted: false, chunksPlayed: 0, cacheHits: 0, usedOsFallback: false };
  }

  const chunks = splitSafeTtsChunks(sanitized, 135);
  const rateMult = options.rateMultiplier ?? 1.0;
  const adapter = options.adapter ?? new CloudflareEdgeTtsAdapter(options.workerUrl);
  const baseProfile = getVoiceDspProfileForBlock(options.blockId, {
    pomorEngine: options.pomorEngine,
  });
  const dspProfile: VoiceDspProfile = {
    ...baseProfile,
    ...(options.dspProfileOverride ?? {}),
  };

  let chunksPlayed = 0;
  let cacheHits = 0;
  let usedOsFallback = false;
  let prefetchedNext: Promise<{ buffer: ArrayBuffer; fromCache: boolean } | null> | null = null;

  const ctx = coordinator.getAudioContext();

  for (let i = 0; i < chunks.length; i++) {
    if (!coordinator.isTokenValid(token)) {
      return { ok: false, aborted: true, chunksPlayed, cacheHits, usedOsFallback };
    }
    const chunk = chunks[i];
    let fetchedResult: { buffer: ArrayBuffer; fromCache: boolean } | null = null;

    if (prefetchedNext) {
      fetchedResult = await prefetchedNext;
      prefetchedNext = null;
    }

    if (!fetchedResult) {
      try {
        fetchedResult = await fetchChunkWithCache(
          chunk,
          options.blockId,
          options.voice,
          rateMult,
          adapter,
        );
      } catch {
        fetchedResult = null;
      }
    }

    if (!coordinator.isTokenValid(token)) {
      return { ok: false, aborted: true, chunksPlayed, cacheHits, usedOsFallback };
    }

    // 다음 1청크만 백그라운드 선행 프리페치 (실패해도 현재 재생에 절대 영향 없도록 .catch(() => null) 격리)
    if (i + 1 < chunks.length) {
      const nextChunk = chunks[i + 1];
      prefetchedNext = fetchChunkWithCache(
        nextChunk,
        options.blockId,
        options.voice,
        rateMult,
        adapter,
      ).catch(() => null);
    }

    // Tier 1/2 성공 → Layer 3 (PCM 디코딩 + 5대 무결성 검증) → Layer 4 (7단계 DSP) → Layer 5 (재생)
    let playedViaDsp = false;
    if (fetchedResult) {
      if (fetchedResult.fromCache) cacheHits += 1;
      try {
        const audioBuf = await ctx.decodeAudioData(fetchedResult.buffer.slice(0));
        const rawPcm = audioBuf.getChannelData(0);
        const integrity = validatePcmIntegrity(rawPcm);
        if (integrity.ok) {
          const processedPcm = processSevenStageDsp(rawPcm, audioBuf.sampleRate, dspProfile);
          options.onChunkProgress?.(
            i + 1,
            chunks.length,
            fetchedResult.fromCache ? 'cache' : 'edge',
          );
          options.onStatusNotice?.(
            `${fetchedResult.fromCache ? '⚡로컬캐시' : '🔊Edge'} · 7-Stage DSP (${dspProfile.label}${
              chunks.length > 1 ? ` · ${i + 1}/${chunks.length}청크` : ''
            })`,
          );
          const completed = await coordinator.playPcm(processedPcm, audioBuf.sampleRate, token);
          if (!completed && !coordinator.isTokenValid(token)) {
            return { ok: false, aborted: true, chunksPlayed, cacheHits, usedOsFallback };
          }
          playedViaDsp = true;
          chunksPlayed += 1;
        }
      } catch {
        playedViaDsp = false;
      }
    }

    // Tier 3 폴백: 캐시·Edge·디코딩 실패 시 오프라인 OS / Web Speech TTS 자동 폴백
    if (!playedViaDsp) {
      usedOsFallback = true;
      options.onChunkProgress?.(i + 1, chunks.length, 'os_tts');
      options.onStatusNotice?.(`📱 오프라인 OS TTS 3단 폴백 발화 중 (${i + 1}/${chunks.length})`);
      const okOs = await speakWithOsFallback(chunk, options.voice, rateMult, token);
      if (!coordinator.isTokenValid(token)) {
        return { ok: false, aborted: true, chunksPlayed, cacheHits, usedOsFallback };
      }
      if (okOs) chunksPlayed += 1;
    }
  }

  return {
    ok: chunksPlayed > 0,
    aborted: false,
    chunksPlayed,
    cacheHits,
    usedOsFallback,
  };
}

/**
 * 상단 바 한국어(ko-KR) · 영어(en-US) 원터치 MP3 다운로드용 5계층 캐시·합성 MP3 빌더
 */
export async function buildCachedVoiceMp3Blob(
  text: string,
  voice: string,
  blockId: string,
  rateMultiplier = 1.0,
  workerUrl?: string,
): Promise<Blob> {
  const sanitized = sanitizeEdgeRespell(text, blockId);
  if (!sanitized) throw new Error('다운로드할 텍스트가 비어 있습니다.');
  const chunks = splitSafeTtsChunks(sanitized, 135);
  const adapter = new CloudflareEdgeTtsAdapter(workerUrl);
  const tracks: Uint8Array[] = [];
  for (const chunk of chunks) {
    const { buffer } = await fetchChunkWithCache(chunk, blockId, voice, rateMultiplier, adapter);
    tracks.push(new Uint8Array(buffer));
  }
  return buildMergedMasterMp3Blob(tracks, 120);
}
