// MDSMEDICINE · 쥐룡기어 V1.03 — 제2보호층: 49블록 전 구간 Zero-Fallback Edge TTS 스트리밍 재생기 & LRU-12 메모리 가드
// - 시스템 TTS(window.speechSynthesis) 폴백 100% 영구 제거 → playZeroFallbackEdgeTts() 단일 통합
// - 75자 이하(아랍어 65자, 태국·크메르·티베트어 60자) 안전 분할 + 2청크 선행 프리페치 + 3회 재시도(12000ms) + 35자 자동 반갈라치기
// - 🔒 B07(G09) 초극강모드 평탄억양 청크 & 130ms 호흡 휴지, 폴란드 4대 사투리 7중 보호막 100% 무손실 보존

import {
  buildSpbSafeFallbackP2gText,
  buildUniversalSpbFlatChunks,
  SPB_INTER_CHUNK_POISE_MS,
  splitRussianTtsChunksSub85,
} from './spb/spbStressDrivenP2gCompiler';
import { resolveB07EdgeVoice } from './spb/spbVoiceGenderResolver';
import { buildGoralAsciiSafeRetryText } from './goral/podhaleGoralCompiler';
import {
  beginTrackedFetchAbortController,
  getActiveB07BoostLevelForCache,
  makeEdgeCacheKey,
  resolveWorkerUrl,
  type CachedAudioEntry,
} from '../engine/edgeAudioService';
import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';
import {
  buildPolishShield7SafeRetryText,
  getPolishDialectAudioProfile,
  POLISH_SHIELD7_WATCHDOG_MS,
  sanitizePolishTtsShield4,
} from './polish/polishExtremeDialectCompiler';
import {
  getSafeMaxCharsForBlock,
  playZeroFallbackEdgeTts,
  splitTextIntoSafeEdgeChunks,
} from '../services/universalZeroFallbackEdgeTts';
import {
  G34_TAJIK_INTER_CHUNK_PAUSE_MS,
  G34_TAJIK_PRESERVES_PITCH,
} from './tajik/tajikToUzbekIpaCompiler';
import { getBlockSpec } from '../engine/mdsSpecs';
import { getNBlockAudioProfile } from './nBlocks/nBlocksAudioProfile';
import {
  DUTCH_MIN_CHUNK_SPLIT_CHARS,
  splitDutchTextIntoSafeChunks,
} from './dutch/dutchDialectCompiler';
import {
  GEORGIAN_INTER_CHUNK_PAUSE_MS,
  GEORGIAN_MAX_CHUNK_CHARS,
  GEORGIAN_PRESERVES_PITCH,
  splitGeorgianTextIntoSafeChunks,
} from './georgian/georgianMkhedruliCoachEngine';

export const A35_STREAMING_THRESHOLD_CHARS = 75;
export const A35_OBJECT_URL_LRU_MAX = 12;
export const B07_WATCHDOG_MS = 7500;
export const B07_STAGE2_RETRY_DELAY_MS = 250;
export const B07_SAFE_MODE_TOAST_MESSAGE = 'B07 안전 모드로 발화했습니다';
export const B05_WATCHDOG_MS = POLISH_SHIELD7_WATCHDOG_MS;
export const B05_STAGE2_RETRY_DELAY_MS = 300;
export const B05_SAFE_MODE_TOAST_MESSAGE = 'B05 안전 모드로 발화했습니다';

/**
 * 75자 초과 장문을 문장·구두점·어절 경계에서 안전 분할한다 (Zero-Fallback Edge TTS 분할기 위임).
 */
export function splitTextForStreamingTts(
  text: string,
  threshold = A35_STREAMING_THRESHOLD_CHARS,
): string[] {
  const clean = decodeHtmlEntities(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  return splitTextIntoSafeEdgeChunks(clean, threshold);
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

export interface StreamingTtsGuardParams {
  blockId: string;
  blockNameKo: string;
  voice: string;
  fallbackLang: string;
  playbackRate: number;
  useSharpCrispEq: boolean;
  edgeEnabled: boolean;
  workerUrl?: string;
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
 * 36블록 전 구간 Zero-Fallback Edge TTS 메인 실행기:
 * 1) 모든 블록의 장문(500~1000자)을 75자 이하(아랍어 65자, 태국·크메르·티베트어 60자) 안전 청크로 분할
 *    - B07(G09) 초극강모드는 기존 평탄억양 청크(buildUniversalSpbFlatChunks) + 130ms 휴지 그대로 존중
 *    - 폴란드 4대 사투리(B04/B05/N01/N02)는 Shield 4 정제 청크 + 고유 호흡 휴지 그대로 존중
 * 2) 2청크 선행 프리페치(Lookahead Prefetch) + 3회 백오프 재시도(12000ms) + 35자 자동 반갈라치기(Auto-Bisect)
 * 3) 시스템 TTS(window.speechSynthesis) 폴백 0% 영구 제거!
 */
export async function playStreamingTtsWithA35Guard(
  params: StreamingTtsGuardParams,
): Promise<StreamingTtsOutcome> {
  const {
    blockId,
    voice,
    playbackRate,
    useSharpCrispEq,
    workerUrl,
    primaryText,
    seqId,
    getCurrentSeqId,
    playUrl,
    onStatusNotice,
  } = params;

  const isCurrent = () => getCurrentSeqId() === seqId;
  const polishProfile = getPolishDialectAudioProfile(blockId);
  const clampedRate = polishProfile ? Math.min(playbackRate, 1.15) : Math.min(playbackRate, 1.0);
  const isB07 = blockId === 'B07';
  const isB05 = blockId === 'B05';
  const isG34Tajik = blockId === 'TAJIK_COMPANION';
  const isGeorgian = blockId === 'KA';
  const nBlockProfile = getNBlockAudioProfile(blockId);
  const resolvedVoice = isB07
    ? resolveB07EdgeVoice(voice.toLowerCase().includes('dmitr') ? 'male' : 'female').voiceId
    : nBlockProfile?.lockedVoiceId ?? voice;
  const activeB07Boost = getActiveB07BoostLevelForCache();
  const isB07LivingHyperMax =
    isB07 &&
    (activeB07Boost === 'living_spb_hyper_max' || activeB07Boost === 'spb_alive_2_ice');

  const isDutchNoOrphanBlock =
    blockId === 'N37' || blockId === 'N38' || blockId === 'N39' || blockId === 'FY';
  const isB04KuyaviaRate = blockId === 'B04' && clampedRate <= 1.0;
  const maxChars = isDutchNoOrphanBlock
    ? DUTCH_MIN_CHUNK_SPLIT_CHARS
    : isGeorgian
      ? GEORGIAN_MAX_CHUNK_CHARS
      : isB07LivingHyperMax
        ? 135
        : (nBlockProfile?.maxCharsOverride ?? getSafeMaxCharsForBlock(blockId, resolvedVoice));

  // 사전 분할 청크: B07 초극강모드 평탄억양 / 폴란드 4대 사투리 Shield 4 / 네덜란드·서프리슬란트 N37~N39·FY 260자 / 조지아어 KA 240자 무끊김 호흡 존중
  const preSplitChunks = isB07LivingHyperMax
    ? buildUniversalSpbFlatChunks(primaryText)
    : isB07
      ? splitRussianTtsChunksSub85(primaryText, maxChars)
      : polishProfile
        ? sanitizePolishTtsShield4(primaryText, polishProfile.dialectKey)
        : isDutchNoOrphanBlock
          ? splitDutchTextIntoSafeChunks(primaryText, DUTCH_MIN_CHUNK_SPLIT_CHARS)
          : isGeorgian
            ? splitGeorgianTextIntoSafeChunks(primaryText, GEORGIAN_MAX_CHUNK_CHARS)
            : undefined;

  const interChunkPauseMs = isB07LivingHyperMax
    ? SPB_INTER_CHUNK_POISE_MS
    : isB04KuyaviaRate
      ? 75
      : polishProfile
        ? polishProfile.interChunkPauseMs
        : blockId === 'FY'
          ? 80
          : isG34Tajik
            ? G34_TAJIK_INTER_CHUNK_PAUSE_MS
            : isGeorgian
              ? GEORGIAN_INTER_CHUNK_PAUSE_MS
              : nBlockProfile
                ? nBlockProfile.interChunkPauseMs
                : 0;

  const safeChunkTransform = isB07
    ? (chunk: string) => stripB07InternalHyphensAndSafeP2g(chunk)
    : isB05
      ? (chunk: string) => buildGoralAsciiSafeRetryText(chunk)
      : polishProfile
        ? (chunk: string) => buildPolishShield7SafeRetryText(chunk, polishProfile.dialectKey)
        : undefined;

  const abortCtrl = beginTrackedFetchAbortController();
  const activeWorkerUrl = workerUrl || resolveWorkerUrl();

  const result = await playZeroFallbackEdgeTts({
    text: primaryText,
    voice: resolvedVoice,
    blockId,
    workerUrl: activeWorkerUrl,
    playbackRate: clampedRate,
    preservesPitch: isB04KuyaviaRate
      ? true
      : polishProfile
        ? polishProfile.preservesPitch
        : blockId === 'FY'
          ? true
          : isG34Tajik
            ? G34_TAJIK_PRESERVES_PITCH
            : isGeorgian
              ? GEORGIAN_PRESERVES_PITCH
              : nBlockProfile
                ? nBlockProfile.preservesPitch
                : !isB07LivingHyperMax,
    interChunkPauseMs,
    maxCharsOverride: maxChars,
    preSplitChunks,
    safeChunkTransform,
    signal: abortCtrl.signal,
    customCacheKey: (chunkText, v) => makeEdgeCacheKey(v, chunkText, blockId),
    onChunkProgress: (current, total) => {
      if (!isCurrent()) {
        abortCtrl.abort();
        return;
      }
      const displaySlot = getBlockSpec(blockId).gridSlot;
      onStatusNotice?.(
        total > 1
          ? `${displaySlot} Edge TTS 스트리밍 (${current}/${total}청크 · ${clampedRate.toFixed(2)}x${
              useSharpCrispEq ? ' · ⚡ 샤프 EQ' : ''
            })`
          : `${displaySlot} Edge TTS 재생 중 (${clampedRate.toFixed(2)}x${
              useSharpCrispEq ? ' · ⚡ 샤프 EQ' : ''
            })`,
      );
    },
    onStatusNotice,
    customPlayUrl: async (objectUrl) => {
      if (!isCurrent()) {
        abortCtrl.abort();
        return;
      }
      await playUrl(
        objectUrl,
        clampedRate,
        seqId,
        useSharpCrispEq,
        polishProfile || isG34Tajik || nBlockProfile ? blockId : undefined,
      );
    },
  });

  return {
    chunksPlayed: result.chunksPlayed,
    usedSafeMode: false,
    aborted: result.aborted || !isCurrent(),
  };
}
