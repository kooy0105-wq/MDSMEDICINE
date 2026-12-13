// MDSMEDICINE · 쥐룡기어 V1.02 — 제2보호층: Galaxy A35 초저지연 문장 분할 스트리밍 TTS · B07 무음 0% 3단계 복구 · LRU-12 메모리 가드

import {
  buildSpbSafeFallbackP2gText,
  buildUniversalSpbFlatChunks,
  SPB_INTER_CHUNK_POISE_MS,
  splitRussianTtsChunksSub85,
} from './spb/spbStressDrivenP2gCompiler';
import {
  assertPurePolishGoralUi,
  buildGoralAsciiSafeRetryText,
} from './goral/podhaleGoralCompiler';
import {
  getActiveB07BoostLevelForCache,
  type CachedAudioEntry,
} from '../engine/edgeAudioService';
import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';
import {
  buildPolishDialectTtsChunks,
  buildPolishShield7SafeRetryText,
  getPolishDialectAudioProfile,
  POLISH_SHIELD7_WATCHDOG_MS,
  sanitizePolishTtsShield4,
} from './polish/polishExtremeDialectCompiler';

export const A35_STREAMING_THRESHOLD_CHARS = 85;
export const A35_OBJECT_URL_LRU_MAX = 12;
export const B07_WATCHDOG_MS = 7500;
export const B07_STAGE2_RETRY_DELAY_MS = 250;
export const B07_SAFE_MODE_TOAST_MESSAGE = 'B07 안전 모드로 발화했습니다';
export const B05_WATCHDOG_MS = POLISH_SHIELD7_WATCHDOG_MS;
export const B05_STAGE2_RETRY_DELAY_MS = 300;
export const B05_SAFE_MODE_TOAST_MESSAGE = 'B05 안전 모드로 발화했습니다';

/**
 * 85자 초과 장문을 문장 종결부호([.!?।]) 기준으로 안전 분할한다.
 * - 85자 이하는 1개 청크로 그대로 반환하여 단문 요청 횟수를 늘리지 않음.
 * - 장문(예: B06 250자 3문장)은 1번 문장을 ~1초 안에 즉시 재생하고 2·3번 문장은 백그라운드 선행 로드.
 */
export function splitTextForStreamingTts(
  text: string,
  threshold = A35_STREAMING_THRESHOLD_CHARS,
): string[] {
  const clean = decodeHtmlEntities(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= threshold) return [clean];

  const sentenceMatches = clean.match(/[^.!?।]+(?:[.!?।]+["'»”)]*|$)/g);
  const rawSentences = (sentenceMatches ?? [clean])
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (rawSentences.length > 1) {
    // 지나치게 짧은 꼬리 조각(10자 미만)이 생기면 앞 문장에 합쳐 자연스러운 운율 유지
    const merged: string[] = [];
    for (const s of rawSentences) {
      if (merged.length > 0 && s.length < 10 && merged[merged.length - 1].length + s.length < 160) {
        merged[merged.length - 1] = `${merged[merged.length - 1]} ${s}`;
      } else {
        merged.push(s);
      }
    }
    return merged;
  }

  // 마침표 없는 초장문(180자 초과)만 쉼표/세미콜론 기준으로 2분할해 응답 지연 방지
  if (clean.length > 180) {
    const clauses = clean
      .split(/(?<=[,;:])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);
    if (clauses.length >= 2) {
      const grouped: string[] = [];
      let current = '';
      for (const c of clauses) {
        if (current && current.length + c.length + 1 > 120) {
          grouped.push(current);
          current = c;
        } else {
          current = current ? `${current} ${c}` : c;
        }
      }
      if (current) grouped.push(current);
      if (grouped.length > 1) return grouped;
    }
  }

  return [clean];
}

/**
 * B07 2단계 자동 복구용 문자열 정제기:
 * - 강제 대시('—') 제거 (Edge TTS 502 유발 방지)
 * - 내부 하이픈(ч-н → чн, ч-то → что 등) 제거
 * - ьэ/йэ → е 안전 P2G 치환
 */
export function stripB07InternalHyphensAndSafeP2g(text: string): string {
  const withoutDashAndHyphens = text
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/ч-н/gi, (m) => (m[0] === 'Ч' ? 'Чн' : 'чн'))
    .replace(/ч-то/gi, (m) => (m[0] === 'Ч' ? 'Что' : 'что'))
    .replace(/\s+/g, ' ')
    .trim();
  return buildSpbSafeFallbackP2gText(withoutDashAndHyphens);
}

/**
 * Galaxy A35 오디오 메모리 보호용 LRU-12 ObjectURL 캐시:
 * - 최대 12개(A35_OBJECT_URL_LRU_MAX) 초과 시 가장 오래된 항목을 즉시 퇴거하고
 *   URL.revokeObjectURL()을 호출해 WebView RAM 누수를 0%로 억제한다.
 */
export class A35ObjectUrlLruCache {
  private readonly map = new Map<string, CachedAudioEntry>();
  private readonly maxEntries: number;
  private readonly revokeFn: (url: string) => void;

  constructor(
    maxEntries = A35_OBJECT_URL_LRU_MAX,
    revokeFn: (url: string) => void = (url) => {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    },
  ) {
    this.maxEntries = Math.max(1, maxEntries);
    this.revokeFn = revokeFn;
  }

  get size(): number {
    return this.map.size;
  }

  has(key: string): boolean {
    return this.map.has(key);
  }

  get(key: string): CachedAudioEntry | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    // LRU touch: move to MRU tail
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  set(key: string, entry: CachedAudioEntry): void {
    const existing = this.map.get(key);
    if (existing) {
      if (existing.objectUrl !== entry.objectUrl) {
        this.revokeFn(existing.objectUrl);
      }
      this.map.delete(key);
    }
    this.map.set(key, entry);

    while (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldest) {
        this.revokeFn(oldest.objectUrl);
      }
    }
  }

  values(): IterableIterator<CachedAudioEntry> {
    return this.map.values();
  }

  clear(): void {
    for (const entry of this.map.values()) {
      this.revokeFn(entry.objectUrl);
    }
    this.map.clear();
  }
}

function waitWithGeneration(
  ms: number,
  isStillCurrent: () => boolean,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!isStillCurrent()) {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => {
      resolve(isStillCurrent());
    }, ms);
    // Lightweight poll isn't needed; callers re-check isStillCurrent() right after await
    void timer;
  });
}

function withWatchdogTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`B07 Watchdog timeout (${timeoutMs}ms)`);
      err.name = 'WatchdogTimeoutError';
      reject(err);
    }, timeoutMs);

    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export interface StreamingTtsGuardParams {
  blockId: string;
  blockNameKo: string;
  voice: string;
  fallbackLang: string;
  playbackRate: number;
  useSharpCrispEq: boolean;
  edgeEnabled: boolean;
  primaryText: string;
  safeFallbackText?: string;
  displayText: string;
  seqId: number;
  getCurrentSeqId: () => number;
  fetchEntry: (text: string, voice: string, trackAbort: boolean, blockId?: string) => Promise<CachedAudioEntry>;
  playUrl: (
    objectUrl: string,
    rate: number,
    seqId: number,
    useSharpCrispEq: boolean,
    polishDialectBlockId?: string,
  ) => Promise<void>;
  speakBrowser: (text: string, fallbackLang: string, rate: number) => Promise<void>;
  onStatusNotice?: (msg: string) => void;
  onToast?: (msg: string) => void;
  b07WatchdogMs?: number;
  b07Stage2DelayMs?: number;
  b05WatchdogMs?: number;
  b05Stage2DelayMs?: number;
}

export interface StreamingTtsOutcome {
  chunksPlayed: number;
  usedSafeMode: boolean;
  aborted: boolean;
}

/**
 * 제2보호층 메인 실행기:
 * 1) 85자 초과 텍스트(예: B06/B07 장문)는 문장 단위 분할 후 1번 문장 즉시 합성/재생 + 2·3번 문장 백그라운드 프리페치
 * 2) 모든 단계에서 세대 토큰(seqId) 검증 — 정지 또는 다른 버튼 탭 시 즉시 중단
 * 3) B07은 2.5초 워치독 + 3단계 무음 자가복구(1차 SPb P2G → 2차 300ms 후 하이픈 제거 안전 P2G → 3차 원문 강제 발화 + 안전모드 토스트)
 */
export async function playStreamingTtsWithA35Guard(
  params: StreamingTtsGuardParams,
): Promise<StreamingTtsOutcome> {
  const {
    blockId,
    voice,
    fallbackLang,
    playbackRate,
    useSharpCrispEq,
    edgeEnabled,
    primaryText,
    safeFallbackText,
    displayText,
    seqId,
    getCurrentSeqId,
    fetchEntry,
    playUrl,
    speakBrowser,
    onStatusNotice,
    onToast,
    b07WatchdogMs = B07_WATCHDOG_MS,
    b07Stage2DelayMs = B07_STAGE2_RETRY_DELAY_MS,
    b05WatchdogMs = B05_WATCHDOG_MS,
    b05Stage2DelayMs = B05_STAGE2_RETRY_DELAY_MS,
  } = params;

  const isCurrent = () => getCurrentSeqId() === seqId;
  const polishProfile = getPolishDialectAudioProfile(blockId);
  const clampedRate = polishProfile ? Math.min(playbackRate, 1.15) : Math.min(playbackRate, 1.0);
  const isB07 = blockId === 'B07';
  const isB05 = blockId === 'B05';
  const isB07LivingHyperMax =
    isB07 && getActiveB07BoostLevelForCache() === 'living_spb_hyper_max';

  // B07 초극강모드는 전 문장 범용 평탄억양 분할(buildUniversalSpbFlatChunks: 모든 쉼표 + 45자 초과 무쉼표 자동 분할 + 끝 마침표화)
  // 폴란드 4대 사투리(B04/B05/N01/N02)는 사투리 전용 억양 청크 분할기(N01 쉼표→마침표 분리 + 160ms, B05 120ms, N02 80ms)
  const primaryChunks = isB07LivingHyperMax
    ? buildUniversalSpbFlatChunks(primaryText)
    : isB07
      ? splitRussianTtsChunksSub85(primaryText, A35_STREAMING_THRESHOLD_CHARS)
      : polishProfile
        ? sanitizePolishTtsShield4(primaryText, polishProfile.dialectKey)
        : splitTextForStreamingTts(primaryText);
  if (primaryChunks.length === 0) {
    return { chunksPlayed: 0, usedSafeMode: false, aborted: false };
  }

  const displayChunks = isB07LivingHyperMax
    ? buildUniversalSpbFlatChunks(displayText)
    : isB07
      ? splitRussianTtsChunksSub85(displayText, A35_STREAMING_THRESHOLD_CHARS)
      : polishProfile
        ? buildPolishDialectTtsChunks(displayText, polishProfile.dialectKey)
        : splitTextForStreamingTts(displayText);
  const safeChunks = safeFallbackText
    ? isB07LivingHyperMax
      ? buildUniversalSpbFlatChunks(safeFallbackText)
      : isB07
        ? splitRussianTtsChunksSub85(safeFallbackText, A35_STREAMING_THRESHOLD_CHARS)
        : polishProfile
          ? sanitizePolishTtsShield4(safeFallbackText, polishProfile.dialectKey)
          : splitTextForStreamingTts(safeFallbackText)
    : [];

  const resolveChunk = async (
    idx: number,
    isPrefetch: boolean,
  ): Promise<{ entry: CachedAudioEntry | null; displayFallback: string; usedSafeMode: boolean; lastError?: string }> => {
    if (!isCurrent()) {
      return { entry: null, displayFallback: '', usedSafeMode: false };
    }

    const pChunk = primaryChunks[idx] ?? primaryText;
    const dChunk =
      displayChunks.length === primaryChunks.length
        ? displayChunks[idx]
        : primaryChunks.length === 1
          ? displayText
          : pChunk;
    const sChunk =
      safeChunks.length === primaryChunks.length
        ? safeChunks[idx]
        : isB07
          ? stripB07InternalHyphensAndSafeP2g(pChunk)
          : polishProfile && !isB05
            ? buildPolishShield7SafeRetryText(pChunk, polishProfile.dialectKey)
            : safeFallbackText && primaryChunks.length === 1
              ? safeFallbackText
              : undefined;

    if (!edgeEnabled) {
      return { entry: null, displayFallback: dChunk, usedSafeMode: false };
    }

    if (isB07) {
      // === B07 무음 0% 3단계 자가복구 + 2.5초 워치독 ===
      let lastError = '알 수 없는 오류';

      // 1단계: 85자 쉼표 서브분할된 에까니예 강화 SPb P2G + 7.5초 워치독 (청크별 독립 실행)
      try {
        const entry = await withWatchdogTimeout(
          fetchEntry(pChunk, voice, !isPrefetch, 'B07'),
          b07WatchdogMs,
        );
        return { entry, displayFallback: dChunk, usedSafeMode: false };
      } catch (err) {
        if (!isCurrent() || (err instanceof Error && err.name === 'AbortError')) {
          return { entry: null, displayFallback: '', usedSafeMode: false };
        }
        if (err instanceof Error && err.name === 'ScriptMismatchError') {
          throw err;
        }
        lastError = err instanceof Error ? err.message : String(err);
      }

      // 2단계: 250ms 대기 후 내부 하이픈(ч-н/ч-то) 제거 + 7.5초 워치독 자동 재시도
      const stillAlive = await waitWithGeneration(b07Stage2DelayMs, isCurrent);
      if (!stillAlive) {
        return { entry: null, displayFallback: '', usedSafeMode: false };
      }
      const stage2Text = stripB07InternalHyphensAndSafeP2g(pChunk);
      if (stage2Text && stage2Text !== pChunk) {
        try {
          if (!isPrefetch) {
            onStatusNotice?.(`[B07] 1차 지연/오류(${lastError}) → 2차 안전 SPb P2G 자동 재시도`);
          }
          const entry = await withWatchdogTimeout(
            fetchEntry(stage2Text, voice, !isPrefetch, 'B07'),
            Math.max(b07WatchdogMs, 7500),
          );
          return { entry, displayFallback: dChunk, usedSafeMode: false };
        } catch (err) {
          if (!isCurrent() || (err instanceof Error && err.name === 'AbortError')) {
            return { entry: null, displayFallback: '', usedSafeMode: false };
          }
          if (err instanceof Error && err.name === 'ScriptMismatchError') {
            throw err;
          }
          lastError = err instanceof Error ? err.message : String(err);
        }
      }

      // 3단계 최후 안전망: B07 원문 displayText 강제 발화 (Edge TTS → 실패 시 시스템 TTS) + 토스트 알림
      try {
        const entry = await fetchEntry(dChunk, voice, !isPrefetch, 'B07');
        return { entry, displayFallback: dChunk, usedSafeMode: true };
      } catch (err) {
        if (!isCurrent() || (err instanceof Error && err.name === 'AbortError')) {
          return { entry: null, displayFallback: '', usedSafeMode: false };
        }
        if (err instanceof Error && err.name === 'ScriptMismatchError') {
          throw err;
        }
        lastError = err instanceof Error ? err.message : String(err);
        return { entry: null, displayFallback: dChunk, usedSafeMode: true, lastError };
      }
    }

    if (isB05) {
      // === B05 포드할레 구랄 무음 0% 3단계 자가복구 + 2.5초 워치독 ===
      let lastError = '알 수 없는 오류';
      const safePurePolishDisplay = assertPurePolishGoralUi(dChunk);

      // 1단계: 85자 문장 분할된 sk-SK 정밀 구랄 P2G + 2.5초 워치독
      try {
        const entry = await withWatchdogTimeout(
          fetchEntry(pChunk, voice, !isPrefetch, 'B05'),
          b05WatchdogMs,
        );
        return { entry, displayFallback: safePurePolishDisplay, usedSafeMode: false };
      } catch (err) {
        if (!isCurrent() || (err instanceof Error && err.name === 'AbortError')) {
          return { entry: null, displayFallback: '', usedSafeMode: false };
        }
        if (err instanceof Error && err.name === 'ScriptMismatchError') {
          throw err;
        }
        lastError = err instanceof Error ? err.message : String(err);
      }

      // 2단계: 300ms 대기 후 ASCII 안전 구랄 P2G 자동 재시도
      const stillAlive = await waitWithGeneration(b05Stage2DelayMs, isCurrent);
      if (!stillAlive) {
        return { entry: null, displayFallback: '', usedSafeMode: false };
      }
      const stage2Text = buildGoralAsciiSafeRetryText(pChunk);
      if (stage2Text && stage2Text !== pChunk) {
        try {
          if (!isPrefetch) {
            onStatusNotice?.(`[B05] 1차 지연/오류(${lastError}) → 2차 ASCII 안전 구랄 P2G 자동 재시도`);
          }
          const entry = await withWatchdogTimeout(
            fetchEntry(stage2Text, voice, !isPrefetch, 'B05'),
            Math.max(b05WatchdogMs, 4000),
          );
          return { entry, displayFallback: safePurePolishDisplay, usedSafeMode: false };
        } catch (err) {
          if (!isCurrent() || (err instanceof Error && err.name === 'AbortError')) {
            return { entry: null, displayFallback: '', usedSafeMode: false };
          }
          if (err instanceof Error && err.name === 'ScriptMismatchError') {
            throw err;
          }
          lastError = err instanceof Error ? err.message : String(err);
        }
      }

      // 3단계 최후 안전망: 순수 폴란드 정서법 UI 원문 강제 발화 + 안전모드 토스트
      try {
        const entry = await fetchEntry(safePurePolishDisplay, voice, !isPrefetch, 'B05');
        return { entry, displayFallback: safePurePolishDisplay, usedSafeMode: true };
      } catch (err) {
        if (!isCurrent() || (err instanceof Error && err.name === 'AbortError')) {
          return { entry: null, displayFallback: '', usedSafeMode: false };
        }
        if (err instanceof Error && err.name === 'ScriptMismatchError') {
          throw err;
        }
        lastError = err instanceof Error ? err.message : String(err);
        return { entry: null, displayFallback: safePurePolishDisplay, usedSafeMode: true, lastError };
      }
    }

    // === 비-B07 블록(B06 장문 스트리밍 포함) 표준 3단계 복구 ===
    const candidates: Array<{ label: string; text: string }> = [
      { label: '1차 정통 P2G', text: pChunk },
    ];
    if (sChunk && sChunk !== pChunk) {
      candidates.push({ label: '2차 안전 P2G', text: sChunk });
    }
    if (dChunk && !candidates.some((c) => c.text === dChunk)) {
      candidates.push({ label: '3차 원문 Edge TTS', text: dChunk });
    }

    let lastError = '알 수 없는 오류';
    for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
      if (!isCurrent()) {
        return { entry: null, displayFallback: '', usedSafeMode: false };
      }
      const step = candidates[cIdx];
      try {
        if (!isPrefetch && cIdx > 0) {
          const retryNote = `[${blockId}] 이전 단계 오류(${lastError}) → ${step.label} 자동 재시도`;
          onStatusNotice?.(retryNote);
          onToast?.(retryNote);
        }
        const fetchPromise = fetchEntry(step.text, voice, !isPrefetch, blockId);
        const entry = polishProfile
          ? await withWatchdogTimeout(fetchPromise, POLISH_SHIELD7_WATCHDOG_MS)
          : await fetchPromise;
        return { entry, displayFallback: dChunk, usedSafeMode: cIdx === candidates.length - 1 && cIdx > 0 };
      } catch (err) {
        if (!isCurrent() || (err instanceof Error && err.name === 'AbortError')) {
          return { entry: null, displayFallback: '', usedSafeMode: false };
        }
        if (err instanceof Error && err.name === 'ScriptMismatchError') {
          throw err;
        }
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    return { entry: null, displayFallback: dChunk, usedSafeMode: true, lastError };
  };

  // 문장별 프리페치 Promise 풀 (1번 문장 재생 즉시 2·3번 문장 백그라운드 선행 로드)
  const chunkPromises = new Map<
    number,
    Promise<{ entry: CachedAudioEntry | null; displayFallback: string; usedSafeMode: boolean; lastError?: string }>
  >();

  const ensureChunkPromise = (idx: number, isPrefetch: boolean) => {
    let p = chunkPromises.get(idx);
    if (!p) {
      p = resolveChunk(idx, isPrefetch);
      chunkPromises.set(idx, p);
    }
    return p;
  };

  let chunksPlayed = 0;
  let anySafeMode = false;
  let safeToastShown = false;

  for (let i = 0; i < primaryChunks.length; i++) {
    if (!isCurrent()) {
      return { chunksPlayed, usedSafeMode: anySafeMode, aborted: true };
    }

    if (edgeEnabled && i === 0) {
      onStatusNotice?.(
        primaryChunks.length > 1
          ? `${blockId} 스트리밍 TTS 1/${primaryChunks.length}문장 즉시 합성 중 (${voice})...`
          : `${blockId} Edge TTS 합성 중 (${voice})...`,
      );
    }

    // 현재 문장(i) 확보
    const resolved = await ensureChunkPromise(i, false);
    if (!isCurrent()) {
      return { chunksPlayed, usedSafeMode: anySafeMode, aborted: true };
    }

    // 1번 문장이 준비되자마자 다음 문장(i+1, i+2)을 백그라운드에서 즉시 프리페치 시작!
    if (edgeEnabled && i + 1 < primaryChunks.length) {
      void ensureChunkPromise(i + 1, true).catch(() => undefined);
    }
    if (edgeEnabled && i + 2 < primaryChunks.length) {
      void ensureChunkPromise(i + 2, true).catch(() => undefined);
    }

    if (resolved.usedSafeMode) {
      anySafeMode = true;
      if (isB07 && !safeToastShown) {
        safeToastShown = true;
        onToast?.(B07_SAFE_MODE_TOAST_MESSAGE);
      } else if (isB05 && !safeToastShown) {
        safeToastShown = true;
        onToast?.(B05_SAFE_MODE_TOAST_MESSAGE);
      }
    }

    if (resolved.entry) {
      onStatusNotice?.(
        primaryChunks.length > 1
          ? `${blockId} 스트리밍 재생 중 (${i + 1}/${primaryChunks.length}문장 · ${clampedRate.toFixed(2)}x${
              useSharpCrispEq ? ' · ⚡ 샤프 EQ' : ''
            })`
          : `${blockId} 재생 중 (${clampedRate.toFixed(2)}x · ${
              useSharpCrispEq ? '⚡ 샤프 EQ' : '원음'
            })`,
      );
      await playUrl(
        resolved.entry.objectUrl,
        clampedRate,
        seqId,
        useSharpCrispEq,
        polishProfile ? blockId : undefined,
      );
      if (!isCurrent()) {
        return { chunksPlayed, usedSafeMode: anySafeMode, aborted: true };
      }
      chunksPlayed += 1;

      // B07 살아숨쉰 초극강모드: 45~75자 의미구 청크 사이에 110ms 귀족 호흡 휴지 삽입 (IK 평탄 억양 정돈)
      if (isB07LivingHyperMax && i + 1 < primaryChunks.length) {
        const aliveAfterPoise = await waitWithGeneration(SPB_INTER_CHUNK_POISE_MS, isCurrent);
        if (!aliveAfterPoise) {
          return { chunksPlayed, usedSafeMode: anySafeMode, aborted: true };
        }
      } else if (polishProfile && polishProfile.interChunkPauseMs > 0 && i + 1 < primaryChunks.length) {
        // 폴란드 4대 사투리 고유 호흡 휴지 (B05 구랄 120ms · N01 실레시아 160ms · N02 쿠야비 80ms)
        const aliveAfterPlPause = await waitWithGeneration(polishProfile.interChunkPauseMs, isCurrent);
        if (!aliveAfterPlPause) {
          return { chunksPlayed, usedSafeMode: anySafeMode, aborted: true };
        }
      }
    } else {
      // Edge TTS 비활성화 또는 모든 Edge 단계 실패 → 시스템 TTS 최후 폴백 (무음 0%!)
      if (edgeEnabled) {
        if (isB07) {
          anySafeMode = true;
          onStatusNotice?.(B07_SAFE_MODE_TOAST_MESSAGE);
          if (!safeToastShown) {
            safeToastShown = true;
            onToast?.(B07_SAFE_MODE_TOAST_MESSAGE);
          }
        } else if (isB05) {
          anySafeMode = true;
          onStatusNotice?.(B05_SAFE_MODE_TOAST_MESSAGE);
          if (!safeToastShown) {
            safeToastShown = true;
            onToast?.(B05_SAFE_MODE_TOAST_MESSAGE);
          }
        } else {
          const failMsg = `[${blockId}] Edge TTS 실패(${resolved.lastError ?? '오류'}) → 시스템 TTS 폴백`;
          onStatusNotice?.(failMsg);
          onToast?.(failMsg);
        }
      }
      await speakBrowser(resolved.displayFallback || primaryChunks[i], fallbackLang, clampedRate);
      if (!isCurrent()) {
        return { chunksPlayed, usedSafeMode: anySafeMode, aborted: true };
      }
      chunksPlayed += 1;
    }
  }

  return { chunksPlayed, usedSafeMode: anySafeMode, aborted: false };
}
