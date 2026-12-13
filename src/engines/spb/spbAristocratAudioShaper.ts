// MDSMEDICINE · 쥐룡기어 V1.03 — B07 '🔥 살아숨쉰 상트페테르부르크 초극강모드' V8 귀족 오디오 셰이퍼
// - 전 문장·전 단어 칩 범용 귀족 피치·속도: playbackRate = 0.96, preservesPitch = false (moz/webkit 포함)
// - 청크 간 130ms 귀족 호흡 휴지 (SPB_INTER_CHUNK_POISE_MS)
// - Web Audio API 미세 EQ: lowshelf(180Hz, +1.5dB) + peaking(3200Hz, +2.0dB, Q=1.2) — 안전 try/catch 무중단 폴백

import prosodyCfg from './spb_yat_and_aristocrat_prosody_v2.json';
import {
  applyUniversalSpbPlaybackProfile,
  SPB_UNIVERSAL_INTER_CHUNK_PAUSE_MS,
  SPB_UNIVERSAL_LIVING_PLAYBACK_RATE,
} from './spbUniversalLivingEngine';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContextSafe(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export const SPB_ARISTOCRAT_PLAYBACK_RATE = SPB_UNIVERSAL_LIVING_PLAYBACK_RATE; // 0.96
export const SPB_INTER_CHUNK_POISE_MS = SPB_UNIVERSAL_INTER_CHUNK_PAUSE_MS; // 130

// B07 'living_spb_hyper_max' 재생 시(문장·단어 칩 모두) 0.96x + preservesPitch=false + 미세 EQ 필터 일괄 적용
export function applySpbAristocratAudioShaping(
  audioEl: HTMLAudioElement,
  isLivingHyperMax: boolean,
): void {
  const cfg = prosodyCfg.aristocratProsodyProfile;
  applyUniversalSpbPlaybackProfile(audioEl, isLivingHyperMax);

  if (!isLivingHyperMax || !cfg.webAudioEqFilter.enabled) return;

  try {
    const ctx = getAudioContextSafe();
    if (!ctx || (audioEl as unknown as { __spbEqAttached?: boolean }).__spbEqAttached) return;

    const source = ctx.createMediaElementSource(audioEl);

    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = cfg.webAudioEqFilter.lowShelfHz;
    lowShelf.gain.value = cfg.webAudioEqFilter.lowShelfGainDb;

    const clarityPeak = ctx.createBiquadFilter();
    clarityPeak.type = 'peaking';
    clarityPeak.frequency.value = cfg.webAudioEqFilter.consonantClarityHz;
    clarityPeak.Q.value = cfg.webAudioEqFilter.consonantClarityQ;
    clarityPeak.gain.value = cfg.webAudioEqFilter.consonantClarityGainDb;

    source.connect(lowShelf);
    lowShelf.connect(clarityPeak);
    clarityPeak.connect(ctx.destination);
    (audioEl as unknown as { __spbEqAttached?: boolean }).__spbEqAttached = true;
  } catch {
    // 일부 모바일 웹뷰에서 CORS MediaElementSource 제한 시 기본 오디오로 무중단 재생
  }
}
