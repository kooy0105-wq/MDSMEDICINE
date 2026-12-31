import {
  AUX_VOICES,
  type LanguageBlockSpec,
} from '../engine/mdsSpecs';
import {
  beginTrackedFetchAbortController,
  getCurrentPlaybackGeneration,
  makeEdgeCacheKey,
  playAudioUrlWithGeneration,
  resolveWorkerUrl,
  stopAllVoicePlayback,
  type CachedAudioEntry,
} from '../engine/edgeAudioService';
import type { SemanticChunk } from '../engines/polyglotChunker';
import {
  getPolishDialectAudioProfile,
  isPolishExtremeDialectBlock,
} from '../engines/polish/polishExtremeDialectCompiler';
import { resolveB07EdgeVoice } from '../engines/spb/spbVoiceGenderResolver';
import { stripB07InternalHyphensAndSafeP2g } from '../engines/a35StreamingTtsGuard';
import { playZeroFallbackEdgeTts } from './universalZeroFallbackEdgeTts';
import { cancelPomorSynthesis } from '../engines/regional/pomorOkanyeSynthEngine';

export type BlindRecallMode = 'off' | 'hide_target' | 'hide_gloss';
export type EchoSilenceMs = 1000 | 1500 | 2000;

export interface ShadowingProgress {
  active: boolean;
  mode: 'chunk_shadowing' | 'cycle_3step' | 'idle';
  currentChunkIndex: number;
  totalChunks: number;
  phase: 'speaking' | 'echo_wait' | 'ko_intro' | 'slow_target' | 'normal_target';
  echoRemainingMs: number;
  targetBlockId?: string;
}

export const IDLE_SHADOWING_PROGRESS: ShadowingProgress = {
  active: false,
  mode: 'idle',
  currentChunkIndex: -1,
  totalChunks: 0,
  phase: 'speaking',
  echoRemainingMs: 0,
};

// Global session token: stopping or tapping any tab/word immediately terminates in-flight loops
let trainingSessionId = 0;

export function getCurrentTrainingSessionId(): number {
  return trainingSessionId;
}

export function stopPolyglotTraining(): number {
  trainingSessionId += 1;
  stopAllVoicePlayback();
  cancelPomorSynthesis();
  return trainingSessionId;
}

export async function waitEchoSilence(
  durationMs: number,
  mySession: number,
  onTick: (remainingMs: number) => void,
): Promise<boolean> {
  const stepMs = 100;
  let remaining = durationMs;
  while (remaining > 0) {
    if (mySession !== trainingSessionId) return false;
    onTick(remaining);
    await new Promise((r) => setTimeout(r, Math.min(stepMs, remaining)));
    remaining -= stepMs;
  }
  onTick(0);
  return mySession === trainingSessionId;
}

export interface UtterancePlayerParams {
  blockId: string;
  voice: string;
  ttsText: string;
  safeFallbackP2gText?: string;
  displayText: string;
  fallbackLang: string;
  playbackRate: number;
  useSharpCrispEq?: boolean;
  edgeEnabled: boolean;
  getOrFetchEdgeEntry: (text: string, voice: string, trackAbort?: boolean) => Promise<CachedAudioEntry>;
  onNotice?: (msg: string) => void;
  onErrorToast?: (msg: string) => void;
}

async function speakUtteranceInSession(
  mySession: number,
  params: UtterancePlayerParams,
): Promise<boolean> {
  if (mySession !== trainingSessionId) return false;

  const isB07 = params.blockId === 'B07';
  const resolvedVoice = isB07
    ? resolveB07EdgeVoice(params.voice.toLowerCase().includes('dmitr') ? 'male' : 'female').voiceId
    : params.voice;
  const polishProfile = getPolishDialectAudioProfile(params.blockId);
  const upperCap = polishProfile ? 1.15 : 1.0;
  const clampedRate = Math.min(upperCap, Math.max(0.75, params.playbackRate));
  const myGen = getCurrentPlaybackGeneration();
  const abortCtrl = beginTrackedFetchAbortController();

  try {
    await playZeroFallbackEdgeTts({
      text: params.ttsText || params.displayText,
      voice: resolvedVoice,
      blockId: params.blockId,
      workerUrl: resolveWorkerUrl(),
      playbackRate: clampedRate,
      preservesPitch: polishProfile ? polishProfile.preservesPitch : true,
      interChunkPauseMs: polishProfile ? polishProfile.interChunkPauseMs : 0,
      safeChunkTransform: isB07 ? (chunk) => stripB07InternalHyphensAndSafeP2g(chunk) : undefined,
      signal: abortCtrl.signal,
      customCacheKey: (chunkText, v) => makeEdgeCacheKey(v, chunkText, params.blockId),
      onStatusNotice: params.onNotice,
      customPlayUrl: async (objectUrl) => {
        if (mySession !== trainingSessionId) {
          abortCtrl.abort();
          return;
        }
        await playAudioUrlWithGeneration(
          objectUrl,
          clampedRate,
          myGen,
          Boolean(params.useSharpCrispEq),
          false,
          polishProfile ? params.blockId : undefined,
        );
      },
    });
  } catch (err) {
    if (
      mySession !== trainingSessionId ||
      (err instanceof Error && err.name === 'AbortError')
    ) {
      return false;
    }
    const detail = err instanceof Error ? err.message : String(err);
    params.onNotice?.(`[${params.blockId}] Edge TTS 일시 오류(${detail})`);
  }

  return mySession === trainingSessionId;
}

/**
 * Feature 2: Hands-free Semantic Chunk Auto-Shadowing Runner
 * - Highlights chunk tokens + corresponding concept keys across all 3 tiers
 * - Converts chunk text via block P2G engine and speaks via Edge TTS
 * - Runs echo silence countdown (1.0s / 1.5s / 2.0s) for active speaking practice
 */
export async function runChunkAutoShadowing(params: {
  block: LanguageBlockSpec;
  voiceId: string;
  playbackRate: number;
  edgeEnabled: boolean;
  chunks: SemanticChunk[];
  echoSilenceMs: EchoSilenceMs;
  convertChunkToP2g: (chunkDisplay: string) => { primary: string; safeFallback?: string };
  getOrFetchEdgeEntry: (text: string, voice: string, trackAbort?: boolean) => Promise<CachedAudioEntry>;
  onHighlightChunk: (chunk: SemanticChunk | null) => void;
  onProgress: (p: ShadowingProgress) => void;
  onNotice?: (msg: string) => void;
  onErrorToast?: (msg: string) => void;
}): Promise<void> {
  const mySession = stopPolyglotTraining();
  const { block, voiceId, playbackRate, edgeEnabled, chunks, echoSilenceMs } = params;

  if (!chunks.length) {
    params.onProgress(IDLE_SHADOWING_PROGRESS);
    return;
  }

  for (let i = 0; i < chunks.length; i++) {
    if (mySession !== trainingSessionId) break;
    const chunk = chunks[i];
    const p2g = params.convertChunkToP2g(chunk.displayText);

    params.onHighlightChunk(chunk);
    params.onProgress({
      active: true,
      mode: 'chunk_shadowing',
      currentChunkIndex: i,
      totalChunks: chunks.length,
      phase: 'speaking',
      echoRemainingMs: 0,
      targetBlockId: block.id,
    });
    params.onNotice?.(
      `🎙️ ${block.id} 구절 섀도잉 ${i + 1}/${chunks.length}: "${chunk.displayText}"`,
    );

    const spokeOk = await speakUtteranceInSession(mySession, {
      blockId: block.id,
      voice: voiceId,
      ttsText: p2g.primary,
      safeFallbackP2gText: p2g.safeFallback,
      displayText: chunk.displayText,
      fallbackLang: block.fallbackLang,
      playbackRate: Math.min(1.0, playbackRate),
      useSharpCrispEq: Boolean(block.useSharpCrispEq),
      edgeEnabled,
      getOrFetchEdgeEntry: params.getOrFetchEdgeEntry,
      onNotice: params.onNotice,
      onErrorToast: params.onErrorToast,
    });
    if (!spokeOk || mySession !== trainingSessionId) break;

    const waitedOk = await waitEchoSilence(echoSilenceMs, mySession, (rem) => {
      params.onProgress({
        active: true,
        mode: 'chunk_shadowing',
        currentChunkIndex: i,
        totalChunks: chunks.length,
        phase: 'echo_wait',
        echoRemainingMs: rem,
        targetBlockId: block.id,
      });
    });
    if (!waitedOk) break;
  }

  if (mySession === trainingSessionId) {
    params.onHighlightChunk(null);
    params.onProgress(IDLE_SHADOWING_PROGRESS);
    params.onNotice?.(`✅ ${block.id} 구절 자동 섀도잉 완료 (${chunks.length}구절)`);
  }
}

/**
 * Feature 3: 3-Step Audio Internalization Cycle Runner
 * 1) Korean source 1x (ko-KR-SunHiNeural, 1.00x) -> 0.45s pause
 * 2) Target block slow 1x (playbackRate = 0.85, preservesPitch = true, block P2G)
 * 3) Echo silence (default 1.5s, synced with user echoSilenceMs)
 * 4) Target block normal speed 1x (block playbackRate <= 1.00, preservesPitch = true)
 */
export async function runPolyglot3StepCycle(params: {
  koreanText: string;
  block: LanguageBlockSpec;
  voiceId: string;
  normalPlaybackRate: number;
  displayText: string;
  p2gText: string;
  safeFallbackP2gText?: string;
  echoSilenceMs: EchoSilenceMs;
  edgeEnabled: boolean;
  customSpeakTarget?: (text: string, rateMultiplier: number) => Promise<boolean>;
  getOrFetchEdgeEntry: (text: string, voice: string, trackAbort?: boolean) => Promise<CachedAudioEntry>;
  onProgress: (p: ShadowingProgress) => void;
  onNotice?: (msg: string) => void;
  onErrorToast?: (msg: string) => void;
}): Promise<void> {
  const mySession = stopPolyglotTraining();
  const {
    koreanText,
    block,
    voiceId,
    normalPlaybackRate,
    displayText,
    p2gText,
    safeFallbackP2gText,
    echoSilenceMs,
    edgeEnabled,
  } = params;

  // Step 1: Korean meaning imprint (ko-KR-SunHiNeural, 1.00x)
  params.onProgress({
    active: true,
    mode: 'cycle_3step',
    currentChunkIndex: 0,
    totalChunks: 3,
    phase: 'ko_intro',
    echoRemainingMs: 0,
    targetBlockId: block.id,
  });
  params.onNotice?.(`🧠 [${block.id} 3단 체화 1/3] 한국어 의미 각인 (1.00x)...`);

  const koOk = await speakUtteranceInSession(mySession, {
    blockId: 'KO',
    voice: AUX_VOICES.koPrimary,
    ttsText: koreanText,
    displayText: koreanText,
    fallbackLang: 'ko-KR',
    playbackRate: 1.0,
    edgeEnabled,
    getOrFetchEdgeEntry: params.getOrFetchEdgeEntry,
    onNotice: params.onNotice,
    onErrorToast: params.onErrorToast,
  });
  if (!koOk || mySession !== trainingSessionId) return;

  // 0.45s crisp pause before slow target
  if (!(await waitEchoSilence(450, mySession, () => {}))) return;

  // Step 2: Target slow 0.85x (preservesPitch = true, block P2G applied)
  params.onProgress({
    active: true,
    mode: 'cycle_3step',
    currentChunkIndex: 1,
    totalChunks: 3,
    phase: 'slow_target',
    echoRemainingMs: 0,
    targetBlockId: block.id,
  });
  params.onNotice?.(`🧠 [${block.id} 3단 체화 2/3] 타깃 느림 해부 (0.85x · 원음 유지)...`);

  const slowOk = params.customSpeakTarget
    ? (await params.customSpeakTarget(p2gText, 0.85)) && mySession === trainingSessionId
    : await speakUtteranceInSession(mySession, {
        blockId: block.id,
        voice: voiceId,
        ttsText: p2gText,
        safeFallbackP2gText,
        displayText,
        fallbackLang: block.fallbackLang,
        playbackRate: 0.85,
        useSharpCrispEq: Boolean(block.useSharpCrispEq),
        edgeEnabled,
        getOrFetchEdgeEntry: params.getOrFetchEdgeEntry,
        onNotice: params.onNotice,
        onErrorToast: params.onErrorToast,
      });
  if (!slowOk || mySession !== trainingSessionId) return;

  // Step 3: Echo silence for active oral repetition
  const echoOk = await waitEchoSilence(echoSilenceMs, mySession, (rem) => {
    params.onProgress({
      active: true,
      mode: 'cycle_3step',
      currentChunkIndex: 1,
      totalChunks: 3,
      phase: 'echo_wait',
      echoRemainingMs: rem,
      targetBlockId: block.id,
    });
  });
  if (!echoOk || mySession !== trainingSessionId) return;

  // Step 4: Target normal speed (block native rate <= 1.00, preservesPitch = true)
  const finalRate = Math.min(1.0, normalPlaybackRate);
  params.onProgress({
    active: true,
    mode: 'cycle_3step',
    currentChunkIndex: 2,
    totalChunks: 3,
    phase: 'normal_target',
    echoRemainingMs: 0,
    targetBlockId: block.id,
  });
  params.onNotice?.(
    `🧠 [${block.id} 3단 체화 3/3] 타깃 원속도 리듬 고정 (${finalRate.toFixed(2)}x)...`,
  );

  const normalOk = params.customSpeakTarget
    ? (await params.customSpeakTarget(p2gText, 1.0)) && mySession === trainingSessionId
    : await speakUtteranceInSession(mySession, {
        blockId: block.id,
        voice: voiceId,
        ttsText: p2gText,
        safeFallbackP2gText,
        displayText,
        fallbackLang: block.fallbackLang,
        playbackRate: finalRate,
        useSharpCrispEq: Boolean(block.useSharpCrispEq),
        edgeEnabled,
        getOrFetchEdgeEntry: params.getOrFetchEdgeEntry,
        onNotice: params.onNotice,
        onErrorToast: params.onErrorToast,
      });
  if (!normalOk || mySession !== trainingSessionId) return;

  if (mySession === trainingSessionId) {
    params.onProgress(IDLE_SHADOWING_PROGRESS);
    params.onNotice?.(`✅ ${block.id} 3단 체화 사이클 완료`);
  }
}
