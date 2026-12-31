import {
  DEFAULT_EDGE_TTS_WORKER_URL,
  LEGACY_BLOCKED_WORKER_PATTERNS,
  type RenderedBlockPacket,
  assertMonolingualEdgeVoice,
} from './mdsSpecs';
import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';
import {
  B07_SSOT_MANIFEST,
  sanitizeForEdgeTtsFirewall5,
} from '../engines/spb/spbUniversalStressCompiler';
import {
  applySpbAristocratAudioShaping,
  SPB_ARISTOCRAT_PLAYBACK_RATE,
} from '../engines/spb/spbAristocratAudioShaper';
import {
  buildB07AudioCacheKey,
  resolveB07EdgeVoice,
} from '../engines/spb/spbVoiceGenderResolver';
import {
  applyPolishDialectAudioProfile,
  buildPolishShield7CacheKey,
  getPolishDialectAudioProfile,
  getPolishDialectKeyForBlockId,
  POLISH_4DIALECTS_CACHE_PREFIX,
} from '../engines/polish/polishExtremeDialectCompiler';
import {
  applyTajikDushanbeAudioProfile,
  buildG34TajikCacheKey,
  G34_TAJIK_CACHE_PREFIX,
} from '../engines/tajik/tajikToUzbekIpaCompiler';
import {
  applyNBlockAudioProfile,
  buildNBlockAudioCacheKey,
  getNBlockAudioProfile,
} from '../engines/nBlocks/nBlocksAudioProfile';
import { FRYSK_CACHE_PREFIX } from '../engines/dutch/fryskDialectEngine';

const WORKER_STORAGE_KEY = 'mdsmedicine_edge_worker_url_v100';
export const EDGE_TTS_CACHE_PREFIX = 'v102_5x5_25block_v1::';
export const B05_AUDIO_CACHE_PREFIX = POLISH_4DIALECTS_CACHE_PREFIX;
export const B07_AUDIO_CACHE_PREFIX = B07_SSOT_MANIFEST.cachePrefix;
export const G34_AUDIO_CACHE_PREFIX = G34_TAJIK_CACHE_PREFIX;

let activeB07EraModeForCache = 'era_2026';
let activeB07BoostLevelForCache = 'enhanced';

export function setActiveB07EraModeForCache(eraMode: string): void {
  if (eraMode) {
    activeB07EraModeForCache = eraMode;
  }
}

export function getActiveB07EraModeForCache(): string {
  return activeB07EraModeForCache;
}

export function setActiveB07BoostLevelForCache(boostLevel: string): void {
  if (boostLevel) {
    activeB07BoostLevelForCache = boostLevel;
  }
}

export function getActiveB07BoostLevelForCache(): string {
  return activeB07BoostLevelForCache;
}

export interface CachedAudioEntry {
  key: string;
  voice: string;
  text: string;
  bytes: Uint8Array;
  objectUrl: string;
}

export interface WorkerPingResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  bytes: number;
  message: string;
}

function isBlockedWorkerUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (LEGACY_BLOCKED_WORKER_PATTERNS.some((p) => lower.includes(p))) return true;
  if (lower.includes('.kooy0105.workers.dev') && url !== DEFAULT_EDGE_TTS_WORKER_URL) return true;
  return false;
}

export function resolveWorkerUrl(): string {
  try {
    const saved = window.localStorage.getItem(WORKER_STORAGE_KEY)?.trim() ?? '';
    if (!saved || isBlockedWorkerUrl(saved)) {
      window.localStorage.setItem(WORKER_STORAGE_KEY, DEFAULT_EDGE_TTS_WORKER_URL);
      return DEFAULT_EDGE_TTS_WORKER_URL;
    }
    return saved;
  } catch {
    return DEFAULT_EDGE_TTS_WORKER_URL;
  }
}

export function saveWorkerUrl(url: string): string {
  const clean = url.trim();
  const normalized = !clean || isBlockedWorkerUrl(clean) ? DEFAULT_EDGE_TTS_WORKER_URL : clean;
  try {
    window.localStorage.setItem(WORKER_STORAGE_KEY, normalized);
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function isValidMp3Buffer(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 512) return false;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;
  const limit = Math.min(bytes.byteLength - 1, 64);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0xff && (bytes[i + 1] & 0xe0) === 0xe0) {
      return true;
    }
  }
  return false;
}

let playbackGenerationId = 0;
let singletonAudioEl: HTMLAudioElement | null = null;
let singletonEqAudioEl: HTMLAudioElement | null = null;
let singletonSpbAristocratAudioEl: HTMLAudioElement | null = null;
let singletonEqCtx: AudioContext | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeGuardTimer: ReturnType<typeof setTimeout> | null = null;
let activeCancelResolver: (() => void) | null = null;
let activeAbortController: AbortController | null = null;

function getOrCreateSingletonAudio(
  useSharpCrispEq: boolean,
  useSpbAristocratShaper = false,
): HTMLAudioElement {
  if (useSharpCrispEq) {
    if (!singletonEqAudioEl) {
      singletonEqAudioEl = new Audio();
      singletonEqAudioEl.crossOrigin = 'anonymous';
    }
    return singletonEqAudioEl;
  }
  if (useSpbAristocratShaper) {
    if (!singletonSpbAristocratAudioEl) {
      singletonSpbAristocratAudioEl = new Audio();
      singletonSpbAristocratAudioEl.crossOrigin = 'anonymous';
    }
    return singletonSpbAristocratAudioEl;
  }
  if (!singletonAudioEl) {
    singletonAudioEl = new Audio();
  }
  return singletonAudioEl;
}

export function getCurrentPlaybackGeneration(): number {
  return playbackGenerationId;
}

/**
 * Global single-channel voice playback stop/cancellation guard:
 * - Increments playbackGenerationId so any in-flight fetch/playback immediately retires.
 * - Clears any pending 25s guard timer so rapid consecutive taps NEVER emit late timeout toasts.
 * - Resolves (NEVER rejects) the interrupted playback Promise cleanly.
 * - Reuses singleton HTMLAudioElement (Galaxy A35 memory safety), pauses cleanly, aborts fetch, cancels SpeechSynthesis.
 */
export function stopAllVoicePlayback(): number {
  playbackGenerationId += 1;

  if (activeGuardTimer !== null) {
    clearTimeout(activeGuardTimer);
    activeGuardTimer = null;
  }

  if (activeCancelResolver !== null) {
    const resolvePrev = activeCancelResolver;
    activeCancelResolver = null;
    resolvePrev();
  }

  if (activeAudioEl !== null) {
    const audio = activeAudioEl;
    activeAudioEl = null;
    try {
      audio.onended = null;
      audio.onerror = null;
      audio.onpause = null;
      audio.onplaying = null;
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignore teardown errors on detached elements
    }
  }

  if (activeAbortController !== null) {
    const ctrl = activeAbortController;
    activeAbortController = null;
    try {
      ctrl.abort();
    } catch {
      // ignore abort errors
    }
  }

  return playbackGenerationId;
}

export function beginTrackedFetchAbortController(): AbortController {
  if (activeAbortController !== null) {
    try {
      activeAbortController.abort();
    } catch {
      // ignore
    }
  }
  const ctrl = new AbortController();
  activeAbortController = ctrl;
  return ctrl;
}

export const SCRIPT_MISMATCH_ERROR_MESSAGE =
  '번역이 아직 완료되지 않았습니다. 네트워크 확인 후 다시 번역해 주세요.';

export function isScriptMismatchForVoice(voice: string, text: string): boolean {
  const safeVoice = voice.trim().toLowerCase();
  if (!safeVoice.startsWith('ko-') && /[가-힣]/.test(text)) {
    return true;
  }
  return false;
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const abortErr = new Error('Playback fetch aborted');
      abortErr.name = 'AbortError';
      reject(abortErr);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      const abortErr = new Error('Playback fetch aborted');
      abortErr.name = 'AbortError';
      reject(abortErr);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Strict Edge TTS Cloudflare Worker request:
 * POST, mode: 'cors', credentials: 'omit', cache: 'no-store',
 * headers: { 'Content-Type': 'application/json' },
 * body: JSON.stringify({ text: cleanText, voice }) — NO rate/pitch/format in body.
 * Includes Script Mismatch Guard (blocks Korean Hangul on non-ko voices) and
 * automatic 450ms 1-retry resilience on transient HTTP 502 / 503 responses.
 */
export async function fetchEdgeTtsBytes(
  workerUrl: string,
  text: string,
  voice: string,
  externalSignal?: AbortSignal,
): Promise<Uint8Array> {
  const safeVoice = assertMonolingualEdgeVoice(voice);
  // [방화벽 5] TTS 전송 직전 HTML 엔티티 + 결합 강세 부호(\u0301) + 1841 구정서법(ѣ, і, ѳ, ѵ, 어말 ъ) 100% 정제 (HTTP 502 원천 차단)
  const cleanText = sanitizeForEdgeTtsFirewall5(decodeHtmlEntities(text));
  if (!cleanText) throw new Error('Empty TTS text');

  // 문자계 불일치(Script Mismatch) 차단 가드: ko-KR 화자가 아닌데 한글([가-힣])이 들어있으면 즉시 차단 (HTTP 502 방지)
  if (isScriptMismatchForVoice(safeVoice, cleanText)) {
    const mismatchErr = new Error(SCRIPT_MISMATCH_ERROR_MESSAGE);
    mismatchErr.name = 'ScriptMismatchError';
    throw mismatchErr;
  }

  const maxAttempts = 2; // 최초 1회 + HTTP 502/503 시 450ms 대기 후 1회 자동 재시도
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    let abortedByTimeout = false;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        const abortErr = new Error('Playback fetch aborted');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutId = setTimeout(() => {
      abortedByTimeout = true;
      controller.abort();
    }, 8000);
    try {
      const res = await fetch(workerUrl, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, voice: safeVoice }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || contentType.includes('application/json') || contentType.includes('text/')) {
        const errBody = await res.text().catch(() => '');
        // 일시적 HTTP 502 / 503 응답 시 450ms 대기 후 1회 자동 재시도
        if ((res.status === 502 || res.status === 503) && attempt < maxAttempts - 1) {
          console.warn(
            `[MDSMEDICINE Edge TTS] Transient HTTP ${res.status} — retrying once after 450ms...`,
          );
          clearTimeout(timeoutId);
          if (externalSignal) {
            externalSignal.removeEventListener('abort', onExternalAbort);
          }
          await waitAbortable(450, externalSignal);
          continue;
        }
        console.error('[MDSMEDICINE Edge TTS Error]', res.status, contentType, errBody.slice(0, 240));
        throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 80) || contentType}`);
      }

      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!isValidMp3Buffer(bytes)) {
        console.error('[MDSMEDICINE Edge TTS] Invalid MP3 response length:', bytes.byteLength);
        throw new Error(`Invalid MP3 (${bytes.byteLength}B)`);
      }
      return bytes;
    } catch (err) {
      if (externalSignal?.aborted && !abortedByTimeout) {
        const abortErr = new Error('Playback fetch aborted');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  throw new Error('Edge TTS retry exhausted');
}

export async function pingEdgeWorker(workerUrl: string): Promise<WorkerPingResult> {
  const start = performance.now();
  try {
    const bytes = await fetchEdgeTtsBytes(workerUrl, 'Ping.', 'en-US-AndrewNeural');
    const latencyMs = Math.round(performance.now() - start);
    return {
      ok: true,
      status: 200,
      latencyMs,
      bytes: bytes.byteLength,
      message: `연결 성공 (${latencyMs}ms · ${(bytes.byteLength / 1024).toFixed(1)}KB MP3 검증 완료)`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      status: 0,
      latencyMs,
      bytes: 0,
      message: `연결 실패 (${latencyMs}ms): ${detail}`,
    };
  }
}

export function applyPlaybackRateWithPitchPreservation(
  audio: HTMLAudioElement,
  rate: number,
): void {
  // Strictly <= 1.00x to prevent Android WebView mute bug; strictly preservesPitch=true (unmodulated native voice)
  const clamped = Math.min(1.0, Math.max(0.75, rate));
  const apply = () => {
    audio.playbackRate = clamped;
    const pitchAware = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    pitchAware.preservesPitch = true;
    pitchAware.mozPreservesPitch = true;
    pitchAware.webkitPreservesPitch = true;
  };
  apply();
  // Overwrite onplaying instead of stacking addEventListener on the reused singleton HTMLAudioElement
  audio.onplaying = apply;
}

/**
 * B12 Algerian Sharp Darja lightweight crisp high-frequency EQ chain:
 * - Attached ONCE to singletonEqAudioEl (prevents WebAudio double-attach InvalidStateError).
 * - Highpass 140Hz, Peaking 2800Hz Q=1.3 +2.5dB, Highshelf 5500Hz +1.5dB.
 * - Wrapped in try/catch for 0% mute bypass.
 */
function ensureAlgerianSharpEqAttached(audio: HTMLAudioElement): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (singletonEqCtx) {
      if (singletonEqCtx.state === 'suspended') {
        void singletonEqCtx.resume().catch(() => undefined);
      }
      return singletonEqCtx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(audio);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 140;

    const peaking = ctx.createBiquadFilter();
    peaking.type = 'peaking';
    peaking.frequency.value = 2800;
    peaking.Q.value = 1.3;
    peaking.gain.value = 2.5;

    const highshelf = ctx.createBiquadFilter();
    highshelf.type = 'highshelf';
    highshelf.frequency.value = 5500;
    highshelf.gain.value = 1.5;

    source.connect(highpass);
    highpass.connect(peaking);
    peaking.connect(highshelf);
    highshelf.connect(ctx.destination);

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    singletonEqCtx = ctx;
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Plays an audio object URL tied to a specific playbackGenerationId using a singleton HTMLAudioElement.
 * - Eliminates per-tap `new Audio()` allocations on Galaxy A35 WebView.
 * - If superseded by stopAllVoicePlayback(), the 25s guard timer is immediately cleared
 *   and the Promise resolves cleanly (NEVER rejects with a false timeout error).
 */
export function playAudioUrlWithGeneration(
  objectUrl: string,
  rate: number,
  myGen: number,
  useSharpCrispEq = false,
  useSpbAristocratShaper = false,
  polishDialectBlockId?: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (myGen !== playbackGenerationId) {
      resolve();
      return;
    }

    const polishProfile = getPolishDialectAudioProfile(polishDialectBlockId);
    const shouldApplySpbAristocrat =
      !polishProfile &&
      (useSpbAristocratShaper ||
        (!useSharpCrispEq &&
          (activeB07BoostLevelForCache === 'living_spb_hyper_max' ||
            activeB07BoostLevelForCache === 'spb_alive_2_ice') &&
          Math.abs(rate - SPB_ARISTOCRAT_PLAYBACK_RATE) < 0.003));

    const audio = getOrCreateSingletonAudio(useSharpCrispEq, shouldApplySpbAristocrat);
    try {
      audio.onended = null;
      audio.onerror = null;
      audio.onpause = null;
      audio.onplaying = null;
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignore pre-reset errors
    }

    const nBlockProfile = getNBlockAudioProfile(polishDialectBlockId);
    audio.src = objectUrl;
    if (polishProfile) {
      const effectivePreservesPitch =
        polishDialectBlockId === 'B04' && rate <= 1.0 ? true : polishProfile.preservesPitch;
      applyPolishDialectAudioProfile(audio, {
        playbackRate: rate,
        preservesPitch: effectivePreservesPitch,
      });
    } else if (polishDialectBlockId === 'TAJIK_COMPANION') {
      applyTajikDushanbeAudioProfile(audio, rate);
    } else if (nBlockProfile) {
      applyNBlockAudioProfile(audio, nBlockProfile, rate);
    } else if (shouldApplySpbAristocrat) {
      applySpbAristocratAudioShaping(audio, true);
    } else {
      applyPlaybackRateWithPitchPreservation(audio, rate);
    }
    activeAudioEl = audio;

    if (useSharpCrispEq) {
      ensureAlgerianSharpEqAttached(audio);
    }

    let settled = false;

    const cleanup = () => {
      if (activeGuardTimer !== null) {
        clearTimeout(activeGuardTimer);
        activeGuardTimer = null;
      }
      if (activeCancelResolver === finishOk) {
        activeCancelResolver = null;
      }
      if (activeAudioEl === audio) {
        activeAudioEl = null;
      }
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
    };

    const finishOk = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const finishErr = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (myGen !== playbackGenerationId) {
        resolve();
        return;
      }
      reject(err);
    };

    activeCancelResolver = finishOk;

    activeGuardTimer = setTimeout(() => {
      if (myGen !== playbackGenerationId) {
        finishOk();
        return;
      }
      try {
        audio.pause();
      } catch {
        // ignore
      }
      finishErr(new Error('Audio playback timeout (25s)'));
    }, 25000);

    audio.onended = () => finishOk();
    audio.onerror = () => {
      if (myGen !== playbackGenerationId) {
        finishOk();
        return;
      }
      finishErr(new Error(`Audio error code=${audio.error?.code ?? 'unknown'}`));
    };

    audio.play().catch((err) => {
      if (myGen !== playbackGenerationId) {
        finishOk();
        return;
      }
      finishErr(err instanceof Error ? err : new Error(String(err)));
    });
  });
}

// --- Master Audio Export (MP3 & WAV with exact inter-block silence gap) ---

function stripId3v2Header(bytes: Uint8Array): Uint8Array {
  if (bytes.byteLength >= 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const size =
      ((bytes[6] & 0x7f) << 21) |
      ((bytes[7] & 0x7f) << 14) |
      ((bytes[8] & 0x7f) << 7) |
      (bytes[9] & 0x7f);
    const offset = 10 + size;
    if (offset < bytes.byteLength) return bytes.subarray(offset);
  }
  return bytes;
}

/**
 * Generates exact MPEG-2 Layer III (24kHz, 48kbps, Mono) silent frames (144 bytes = 24ms/frame),
 * matching Microsoft Edge TTS's native audio-24khz-48kbitrate-mono-mp3 stream seamlessly.
 */
function buildSilentMp3Bytes(durationMs: number): Uint8Array {
  const frameCount = Math.max(1, Math.round(durationMs / 24));
  const frameSize = 144;
  const out = new Uint8Array(frameCount * frameSize);
  for (let i = 0; i < frameCount; i++) {
    const base = i * frameSize;
    // MPEG-2 (version 10), Layer III (01), no CRC (1) -> 0xFF 0xF3
    // 48kbps (0110), 24kHz (01), padding=0, private=0 -> 0x64
    // Mono (11), mode ext (00), copyright=0, orig=1, emphasis=00 -> 0xC4
    out[base] = 0xff;
    out[base + 1] = 0xf3;
    out[base + 2] = 0x64;
    out[base + 3] = 0xc4;
  }
  return out;
}

export function buildMergedMasterMp3Blob(
  tracks: Uint8Array[],
  interBlockSilenceMs: number,
): Blob {
  const silence = buildSilentMp3Bytes(interBlockSilenceMs);
  const parts: Uint8Array[] = [];
  let totalBytes = 0;

  tracks.forEach((raw, idx) => {
    const stripped = stripId3v2Header(raw);
    parts.push(stripped);
    totalBytes += stripped.byteLength;
    if (idx < tracks.length - 1 && interBlockSilenceMs > 0) {
      parts.push(silence);
      totalBytes += silence.byteLength;
    }
  });

  const merged = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const part of parts) {
    merged.set(part, cursor);
    cursor += part.byteLength;
  }
  return new Blob([merged], { type: 'audio/mpeg' });
}

export interface PolyglotCycleAudioTrackPair {
  koBytes: Uint8Array;
  targetBytes: Uint8Array;
}

/**
 * Merges selected blocks into a single 3-Step Polyglot Internalization MP3:
 * Per block: [Korean] -> [0.45s pause] -> [Target] -> [echoSilenceMs (default 1.5s)] -> [Target repeat]
 * Separated by interBlockSilenceMs between blocks.
 */
export function build3StepCycleMasterMp3Blob(
  entries: PolyglotCycleAudioTrackPair[],
  echoSilenceMs: number,
  interBlockSilenceMs: number,
): Blob {
  const koGap = buildSilentMp3Bytes(450);
  const echoGap = buildSilentMp3Bytes(Math.max(500, echoSilenceMs));
  const blockGap = interBlockSilenceMs > 0 ? buildSilentMp3Bytes(interBlockSilenceMs) : null;

  const parts: Uint8Array[] = [];
  let totalBytes = 0;

  const push = (chunk: Uint8Array) => {
    parts.push(chunk);
    totalBytes += chunk.byteLength;
  };

  entries.forEach((pair, idx) => {
    const ko = stripId3v2Header(pair.koBytes);
    const target = stripId3v2Header(pair.targetBytes);
    push(ko);
    push(koGap);
    push(target);
    push(echoGap);
    push(target);
    if (idx < entries.length - 1 && blockGap) {
      push(blockGap);
    }
  });

  const merged = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const part of parts) {
    merged.set(part, cursor);
    cursor += part.byteLength;
  }
  return new Blob([merged], { type: 'audio/mpeg' });
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const dataLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export async function buildMergedMasterWavBlob(
  tracks: Uint8Array[],
  interBlockSilenceMs: number,
): Promise<Blob> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded: AudioBuffer[] = [];
    for (const bytes of tracks) {
      const copy = bytes.slice().buffer;
      const buf = await ctx.decodeAudioData(copy);
      decoded.push(buf);
    }
    const sampleRate = decoded[0]?.sampleRate ?? 24000;
    const silenceSamples = Math.round((sampleRate * interBlockSilenceMs) / 1000);
    const totalSamples =
      decoded.reduce((acc, b) => acc + b.length, 0) +
      Math.max(0, decoded.length - 1) * silenceSamples;

    const merged = new Float32Array(totalSamples);
    let cursor = 0;
    decoded.forEach((buf, idx) => {
      merged.set(buf.getChannelData(0), cursor);
      cursor += buf.length;
      if (idx < decoded.length - 1) cursor += silenceSamples;
    });
    return encodeMonoWav(merged, sampleRate);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export async function build3StepCycleMasterWavBlob(
  entries: PolyglotCycleAudioTrackPair[],
  echoSilenceMs: number,
  interBlockSilenceMs: number,
): Promise<Blob> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decodedPairs: Array<{ ko: AudioBuffer; target: AudioBuffer }> = [];
    for (const pair of entries) {
      const ko = await ctx.decodeAudioData(pair.koBytes.slice().buffer);
      const target = await ctx.decodeAudioData(pair.targetBytes.slice().buffer);
      decodedPairs.push({ ko, target });
    }
    const sampleRate = decodedPairs[0]?.target.sampleRate ?? 24000;
    const koGapSamples = Math.round((sampleRate * 450) / 1000);
    const echoGapSamples = Math.round((sampleRate * Math.max(500, echoSilenceMs)) / 1000);
    const blockGapSamples = Math.round((sampleRate * Math.max(0, interBlockSilenceMs)) / 1000);

    let totalSamples = 0;
    decodedPairs.forEach((p, idx) => {
      totalSamples += p.ko.length + koGapSamples + p.target.length + echoGapSamples + p.target.length;
      if (idx < decodedPairs.length - 1) totalSamples += blockGapSamples;
    });

    const merged = new Float32Array(totalSamples);
    let cursor = 0;
    decodedPairs.forEach((p, idx) => {
      merged.set(p.ko.getChannelData(0), cursor);
      cursor += p.ko.length + koGapSamples;
      merged.set(p.target.getChannelData(0), cursor);
      cursor += p.target.length + echoGapSamples;
      merged.set(p.target.getChannelData(0), cursor);
      cursor += p.target.length;
      if (idx < decodedPairs.length - 1) cursor += blockGapSamples;
    });

    return encodeMonoWav(merged, sampleRate);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function makeEdgeCacheKey(
  voice: string,
  text: string,
  blockId?: string,
  b07BoostLevel?: string,
  b07EraMode?: string,
): string {
  const cleanText = sanitizeForEdgeTtsFirewall5(decodeHtmlEntities(text));
  if (blockId === 'B07') {
    const eraTag = b07EraMode || activeB07EraModeForCache || 'era_2026';
    const levelTag = b07BoostLevel || activeB07BoostLevelForCache || 'enhanced';
    const resolvedB07Voice = resolveB07EdgeVoice(
      voice.toLowerCase().includes('dmitr') ? 'male' : 'female',
    ).voiceId;
    return buildB07AudioCacheKey(resolvedB07Voice, `${eraTag}::${levelTag}`, cleanText);
  }
  const polishDialectKey = getPolishDialectKeyForBlockId(blockId);
  if (polishDialectKey) {
    return buildPolishShield7CacheKey(polishDialectKey, cleanText, voice);
  }
  if (blockId === 'TAJIK_COMPANION') {
    return buildG34TajikCacheKey(voice, cleanText);
  }
  if (blockId === 'N11') {
    return `v105_g34_chagatai_16c_v2::${voice}::${cleanText}`;
  }
  if (blockId === 'KA' || voice.toLowerCase().startsWith('ka-ge')) {
    return `v104_ka_mkhedruli_v1::${voice}::${cleanText}`;
  }
  if (blockId === 'B02') {
    return `v104_b02_perho_savo_v1::${voice}::${cleanText}`;
  }
  if (blockId === 'FY') {
    return `${FRYSK_CACHE_PREFIX}${voice}::${cleanText}`;
  }
  if (blockId && getNBlockAudioProfile(blockId)) {
    return buildNBlockAudioCacheKey(blockId, voice, cleanText);
  }
  return `${EDGE_TTS_CACHE_PREFIX}${voice}::${cleanText}`;
}

export function cacheKeyForPacket(packet: RenderedBlockPacket): string {
  return makeEdgeCacheKey(packet.voice, packet.edgeTtsInputText, packet.spec.id);
}
