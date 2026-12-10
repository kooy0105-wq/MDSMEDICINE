// MDSMEDICINE · 쥐룡기어 V1.03 — B07 '🔥 살아숨쉰 상트페테르부르크 초극강모드' 전용 귀족 오디오 셰이퍼
// - 배속 0.965x (preservesPitch = true, B06 1.00x 대비 3.5% 차분·절제된 귀족 템포)
// - 45~75자 의미구 청크 간 110ms 귀족 호흡 휴지 (SPB_INTER_CHUNK_POISE_MS)
// - Web Audio API 미세 EQ: lowshelf(180Hz, +1.5dB) + peaking(3200Hz, +2.0dB, Q=1.2) — 안전 try/catch 무중단 폴백

import prosodyCfg from './spb_yat_and_aristocrat_prosody_v2.json';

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

export const SPB_ARISTOCRAT_PLAYBACK_RATE = prosodyCfg.aristocratProsodyProfile.playbackRate; // 0.965
export const SPB_INTER_CHUNK_POISE_MS = prosodyCfg.aristocratProsodyProfile.interChunkPoisePauseMs; // 110

// B07 'living_spb_hyper_max' 재생 시 HTMLAudioElement에 귀족 배속(0.965x) 및 미세 EQ 필터 적용
export function applySpbAristocratAudioShaping(
  audioEl: HTMLAudioElement,
  isLivingHyperMax: boolean,
): void {
  const cfg = prosodyCfg.aristocratProsodyProfile;
  const targetRate = isLivingHyperMax ? cfg.playbackRate : 0.98;

  const applyRateAndPitch = () => {
    const pitchAware = audioEl as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    pitchAware.preservesPitch = true;
    pitchAware.mozPreservesPitch = true;
    pitchAware.webkitPreservesPitch = true;
    audioEl.playbackRate = targetRate;
  };

  applyRateAndPitch();
  audioEl.onplaying = applyRateAndPitch;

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
