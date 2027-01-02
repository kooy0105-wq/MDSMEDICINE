// MDSMEDICINE · 쥐룡기어 V1.05 — MDMEDICINE V1.09 7단계 보이스 DSP + VoiceAudioCoordinator + AudioBufferIntegrityGuard + 50,000자 분할기
// - Layer 3: PCM 5대 무결성 검증 (NaN/Inf, 무음, 클리핑, DC 오프셋, 글리치 파열음)
// - Layer 4: 앞뒤 무음 쿠션(100ms/190ms) → DC 제거 → 4-Tap Catmull-Rom 포먼트 → WSOLA(28ms/10ms/±8ms) → 미세 피치 → Senior Breath → 5-Band RBJ Biquad EQ → Active-Voice RMS(-16dBFS) + Tanh Limiter(-0.5dBFS) → 4ms Fade
// - Layer 5: VoiceAudioCoordinator 싱글톤 (마이크 수음 ↔ 오디오 재생 엄격한 상호배제 + 시퀀스 토큰 중복 차단)

export interface SpeechRecognitionLike {
  stop: () => void;
  abort?: () => void;
}

// ============================================================================
// Module 1: VoiceAudioCoordinator (재생 ↔ 마이크 상호배제 + 시퀀스 토큰)
// ============================================================================
export class VoiceAudioCoordinator {
  private static instance: VoiceAudioCoordinator | null = null;
  private seqToken = 0;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeAudioCtx: AudioContext | null = null;
  private activeRecognition: SpeechRecognitionLike | null = null;
  private listening = false;
  private playing = false;
  private activeResolve: (() => void) | null = null;

  static getInstance(): VoiceAudioCoordinator {
    if (!this.instance) {
      this.instance = new VoiceAudioCoordinator();
    }
    return this.instance;
  }

  getAudioContext(): AudioContext {
    if (!this.activeAudioCtx || this.activeAudioCtx.state === 'closed') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.activeAudioCtx = new Ctx({ sampleRate: 24000 });
    }
    if (this.activeAudioCtx.state === 'suspended') {
      void this.activeAudioCtx.resume().catch(() => undefined);
    }
    return this.activeAudioCtx;
  }

  getCurrentToken(): number {
    return this.seqToken;
  }

  nextToken(): number {
    this.stopPlaybackOnly();
    this.seqToken += 1;
    return this.seqToken;
  }

  isTokenValid(token: number): boolean {
    return token === this.seqToken;
  }

  isMicListening(): boolean {
    return this.listening;
  }

  isAudioPlaying(): boolean {
    return this.playing;
  }

  registerMicSession(rec: SpeechRecognitionLike): number {
    // 마이크 시작 시 진행 중인 모든 오디오 재생 즉시 정지 (상호배제)
    this.stopPlaybackOnly();
    this.seqToken += 1;
    this.stopMicOnly();
    this.activeRecognition = rec;
    this.listening = true;
    return this.seqToken;
  }

  clearMicSession(rec?: SpeechRecognitionLike): void {
    if (!rec || this.activeRecognition === rec) {
      this.activeRecognition = null;
      this.listening = false;
    }
  }

  stopPlaybackOnly(): void {
    if (this.activeSource) {
      const src = this.activeSource;
      this.activeSource = null;
      try {
        src.onended = null;
        src.stop();
      } catch {
        // ignore already stopped
      }
      try {
        src.disconnect();
      } catch {
        // ignore
      }
    }
    if (this.activeResolve) {
      const resolvePrev = this.activeResolve;
      this.activeResolve = null;
      resolvePrev();
    }
    this.playing = false;
    if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  stopMicOnly(): void {
    if (this.activeRecognition) {
      const rec = this.activeRecognition;
      this.activeRecognition = null;
      try {
        rec.stop();
      } catch {
        try {
          rec.abort?.();
        } catch {
          // ignore
        }
      }
    }
    this.listening = false;
  }

  stopAll(): number {
    this.seqToken += 1;
    this.stopPlaybackOnly();
    this.stopMicOnly();
    return this.seqToken;
  }

  async playPcm(
    pcm: Float32Array,
    sampleRate: number,
    token: number,
    onEnded?: () => void,
  ): Promise<boolean> {
    if (!this.isTokenValid(token)) return false;
    // 재생 시작 시 마이크 즉시 종료 (엄격한 상호배제)
    this.stopMicOnly();
    this.stopPlaybackOnly();
    if (!this.isTokenValid(token)) return false;

    const ctx = this.getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => undefined);
    }
    if (!this.isTokenValid(token)) return false;

    const buffer = ctx.createBuffer(1, pcm.length, sampleRate);
    buffer.copyToChannel(pcm, 0);

    return new Promise<boolean>((resolve) => {
      if (!this.isTokenValid(token)) {
        resolve(false);
        return;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      this.activeSource = src;
      this.playing = true;

      let settled = false;
      const finish = (completed: boolean) => {
        if (settled) return;
        settled = true;
        if (this.activeSource === src) {
          this.activeSource = null;
        }
        if (this.activeResolve === cancelFinish) {
          this.activeResolve = null;
        }
        this.playing = false;
        onEnded?.();
        resolve(completed);
      };
      const cancelFinish = () => finish(false);
      this.activeResolve = cancelFinish;

      src.onended = () => finish(this.isTokenValid(token));
      try {
        src.start(0);
      } catch {
        finish(false);
      }
    });
  }
}

// ============================================================================
// Module 2: AudioBufferIntegrityGuard (PCM 무결성 5대 검증)
// ============================================================================
export type PcmIntegrityFailureReason =
  | 'EMPTY_BUFFER'
  | 'NAN_OR_INF'
  | 'SILENT_BUFFER'
  | 'EXCESSIVE_CLIPPING'
  | 'DC_OFFSET_ANOMALY'
  | 'GLITCH_SPIKE';

export interface PcmIntegrityResult {
  ok: boolean;
  reason?: PcmIntegrityFailureReason;
  peak: number;
  mean: number;
  clippedRatio: number;
}

export function validatePcmIntegrity(pcm: Float32Array): PcmIntegrityResult {
  if (!pcm || pcm.length < 128) {
    return { ok: false, reason: 'EMPTY_BUFFER', peak: 0, mean: 0, clippedRatio: 0 };
  }

  let peak = 0;
  let sum = 0;
  let clipped = 0;
  let activeSamples = 0;
  let glitchJumps = 0;
  let prev = pcm[0];

  for (let i = 0; i < pcm.length; i++) {
    const v = pcm[i];
    if (!Number.isFinite(v)) {
      return { ok: false, reason: 'NAN_OR_INF', peak, mean: 0, clippedRatio: 1 };
    }
    const av = Math.abs(v);
    if (av > peak) peak = av;
    if (av >= 0.999) clipped += 1;
    if (av > 0.02) activeSamples += 1;
    if (i > 0 && Math.abs(v - prev) > 1.92) {
      glitchJumps += 1;
    }
    prev = v;
    sum += v;
  }

  const mean = sum / pcm.length;
  const clippedRatio = clipped / pcm.length;

  if (peak < 0.0005) {
    return { ok: false, reason: 'SILENT_BUFFER', peak, mean, clippedRatio };
  }
  if (clippedRatio > 0.25) {
    return { ok: false, reason: 'EXCESSIVE_CLIPPING', peak, mean, clippedRatio };
  }
  if (Math.abs(mean) > 0.15) {
    return { ok: false, reason: 'DC_OFFSET_ANOMALY', peak, mean, clippedRatio };
  }
  if (activeSamples > 64 && glitchJumps / activeSamples > 0.15) {
    return { ok: false, reason: 'GLITCH_SPIKE', peak, mean, clippedRatio };
  }

  return { ok: true, peak, mean, clippedRatio };
}

// ============================================================================
// Module 3: 7-Stage MDMEDICINE Voice DSP (Float32 PCM)
// ============================================================================
export interface VoiceDspProfile {
  label: string;
  padHeadMs: number;        // 예: 100
  padTailMs: number;        // 예: 190
  formantScale: number;     // 0.92~1.12 (1.0 = 원본)
  pitchSemitones: number;   // 미세 피치 보정 (기본 0.0)
  seniorBreath: number;     // 0.0 (청년/보예보다/SPb) ~ 0.08 (고령)
  hpfHz: number;            // 예: 85
  mudCutDb: number;         // 예: -1.8 (210Hz)
  highShelfDb: number;      // 예: +0.8 (4500Hz Tilt)
  presenceDb: number;       // 예: +1.5 (3200Hz)
  deHarshDb: number;        // 예: -1.2 (7200Hz)
  targetRmsDbfs: number;    // -16
  fadeMs: number;           // 4
}

export const DEFAULT_DSP_PROFILE: VoiceDspProfile = {
  label: 'MDMEDICINE Studio -16dBFS',
  padHeadMs: 100,
  padTailMs: 190,
  formantScale: 1.0,
  pitchSemitones: 0.0,
  seniorBreath: 0.0,
  hpfHz: 85,
  mudCutDb: -1.8,
  highShelfDb: 0.6,
  presenceDb: 1.5,
  deHarshDb: -1.2,
  targetRmsDbfs: -16,
  fadeMs: 4,
};

/**
 * 쥐룡기어 V1.05 49블록 + 표준 한·영·중 VLOG 화자별 7단계 DSP 프로파일 매핑
 */
export function getVoiceDspProfileForBlock(
  blockId: string,
  options?: { pomorEngine?: 'uk' | 'bg' | 'ru'; elderPreset?: boolean },
): VoiceDspProfile {
  const id = blockId.toUpperCase();

  if (id === 'KO' || id === 'EN' || id === 'ZH') {
    return {
      ...DEFAULT_DSP_PROFILE,
      label: `${id} VLOG Studio DSP`,
      padHeadMs: 95,
      padTailMs: 180,
      formantScale: 1.0,
      seniorBreath: 0.0,
      mudCutDb: -1.6,
      highShelfDb: 0.8,
      presenceDb: 1.6,
      deHarshDb: -1.2,
    };
  }

  // 상트페테르부르크 정통 에까니예 (청년/귀족 맑은 틸트, seniorBreath=0.0 고정)
  if (id === 'B07') {
    return {
      ...DEFAULT_DSP_PROFILE,
      label: 'SPb Aristocrat Tilt DSP',
      padHeadMs: 100,
      padTailMs: 190,
      formantScale: 1.04,
      seniorBreath: 0.0,
      hpfHz: 90,
      mudCutDb: -2.4,
      highShelfDb: 1.4,
      presenceDb: 2.0,
      deHarshDb: -1.0,
    };
  }

  // 북부 포모르(N42/N43) 3대 엔진별 보정 (보예보다형: seniorBreath=0.0 고정)
  if (id === 'N43' || id === 'N42') {
    const engine = options?.pomorEngine ?? 'bg';
    if (engine === 'bg') {
      return {
        ...DEFAULT_DSP_PROFILE,
        label: 'Pomor bg-BG Voyevoda DSP',
        padHeadMs: 105,
        padTailMs: 195,
        formantScale: 0.97,
        seniorBreath: 0.0,
        hpfHz: 75,
        mudCutDb: -0.6,
        highShelfDb: 0.4,
        presenceDb: 1.2,
        deHarshDb: -2.0,
      };
    }
    return {
      ...DEFAULT_DSP_PROFILE,
      label: `Pomor ${engine === 'uk' ? 'uk-UA' : 'ru-RU'} DSP`,
      padHeadMs: 100,
      padTailMs: 190,
      formantScale: engine === 'uk' ? 0.98 : 0.99,
      seniorBreath: 0.0,
      hpfHz: 80,
      mudCutDb: -1.2,
      highShelfDb: 0.5,
      presenceDb: 1.4,
      deHarshDb: -1.6,
    };
  }

  // 핀란드어권 (G01 표준 / G02 페래포흐욜라·사보)
  if (id === 'B01' || id === 'B02') {
    const elder = Boolean(options?.elderPreset || id === 'B02');
    return {
      ...DEFAULT_DSP_PROFILE,
      label: elder ? 'Arctic Finnish Elder DSP' : 'Finnish Flat-Arctic DSP',
      padHeadMs: 100,
      padTailMs: 190,
      formantScale: elder ? 0.96 : 1.0,
      seniorBreath: elder ? 0.05 : 0.0,
      hpfHz: 80,
      mudCutDb: -1.5,
      highShelfDb: 0.3,
      presenceDb: 1.2,
      deHarshDb: -1.4,
    };
  }

  // 독일어권 & 저지독일어 & 스위스 발레 (앞 105ms · 뒤 195ms 무음 쿠션 강화)
  if (id === 'B08' || id === 'B09' || id === 'N03' || id === 'N04' || id === 'N45') {
    return {
      ...DEFAULT_DSP_PROFILE,
      label: 'Germanic Cushion DSP',
      padHeadMs: 105,
      padTailMs: 195,
      formantScale: id === 'B09' || id === 'N03' ? 0.97 : 1.0,
      seniorBreath: id === 'B09' ? 0.04 : 0.0,
      hpfHz: 82,
      mudCutDb: -1.8,
      highShelfDb: 0.7,
      presenceDb: 1.5,
      deHarshDb: -1.0,
    };
  }

  // 네덜란드·서프리슬란트어 (Harde G/Ch [χ] 보존 — 7.2kHz 과도 컷 금지)
  if (id === 'N37' || id === 'N38' || id === 'N39' || id === 'FY') {
    return {
      ...DEFAULT_DSP_PROFILE,
      label: 'Dutch/Frysk Harde-G DSP',
      padHeadMs: 105,
      padTailMs: 195,
      formantScale: id === 'FY' ? 0.98 : 1.0,
      seniorBreath: 0.0,
      hpfHz: 85,
      mudCutDb: -1.6,
      highShelfDb: 1.0,
      presenceDb: 1.6,
      deHarshDb: -0.4,
    };
  }

  // 폴란드어권 (구랄 · 비엘코폴스카 · 실레시아 — sz/cz/rz 명료도 유지)
  if (id === 'B03' || id === 'B04' || id === 'B05' || id === 'N01') {
    return {
      ...DEFAULT_DSP_PROFILE,
      label: 'Polish Sibilant Clarity DSP',
      padHeadMs: 100,
      padTailMs: 190,
      formantScale: id === 'B05' ? 0.97 : id === 'B04' ? 1.02 : 1.0,
      seniorBreath: id === 'B05' ? 0.03 : 0.0,
      hpfHz: 85,
      mudCutDb: -1.8,
      highShelfDb: 0.9,
      presenceDb: 1.8,
      deHarshDb: -0.5,
    };
  }

  // 아랍어 6개 권역
  if (id === 'B10' || id === 'B11' || id === 'B12' || id === 'N05' || id === 'N06') {
    return {
      ...DEFAULT_DSP_PROFILE,
      label: 'Arabic Pharyngeal Crisp DSP',
      padHeadMs: 100,
      padTailMs: 185,
      formantScale: 1.0,
      seniorBreath: 0.0,
      hpfHz: 95,
      mudCutDb: -2.0,
      highShelfDb: 1.1,
      presenceDb: 1.9,
      deHarshDb: -0.9,
    };
  }

  return DEFAULT_DSP_PROFILE;
}

/**
 * MDMEDICINE 7단계 보이스 DSP 파이프라인 (Float32 Mono PCM)
 */
export function processSevenStageDsp(
  input: Float32Array,
  sampleRate: number,
  profile: VoiceDspProfile = DEFAULT_DSP_PROFILE,
): Float32Array {
  // Pre-stage) 앞뒤 무음 쿠션 선삽입 (앞 95~110ms · 뒤 180~200ms)
  const head = Math.max(0, Math.floor((profile.padHeadMs / 1000) * sampleRate));
  const tail = Math.max(0, Math.floor((profile.padTailMs / 1000) * sampleRate));
  let buf = new Float32Array(head + input.length + tail);
  buf.set(input, head);

  // Step 0) DC Offset 제거
  let mean = 0;
  for (let i = 0; i < buf.length; i++) mean += buf[i];
  mean /= buf.length || 1;
  for (let i = 0; i < buf.length; i++) buf[i] -= mean;

  // Step 1 & Step 2) 4-Tap Catmull-Rom 큐빅 리샘플링(포먼트) + WSOLA 시간 복원(28ms/10ms/±8ms)
  if (Math.abs(profile.formantScale - 1.0) > 0.005) {
    buf = resampleCatmullRom(buf, profile.formantScale);
    buf = wsolaTimeScale(buf, profile.formantScale, sampleRate);
  }

  // Step 3) 미세 피치 보정 (±0.5~1.0 semitone, 필요 블록만)
  if (Math.abs(profile.pitchSemitones) > 0.05) {
    const pitchRatio = Math.pow(2, profile.pitchSemitones / 12);
    buf = resampleCatmullRom(buf, pitchRatio);
  }

  // Step 4) Senior Breath Texture (고령 블록 전용; 청년·SPb·포모르는 0.0f)
  if (profile.seniorBreath > 0.001) {
    // 결정적 PRNG로 테스트 재현성 유지
    let seed = 0x9e3779b9;
    for (let i = 0; i < buf.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      const env = Math.min(1, Math.abs(buf[i]) * 4);
      buf[i] += white * profile.seniorBreath * 0.015 * env;
    }
  }

  // Step 5) 5-Band RBJ Biquad EQ (HPF + Mud 컷 + Highshelf Tilt + Presence + 7.2kHz De-Harsh)
  buf = applyBiquad(buf, sampleRate, 'highpass', profile.hpfHz, 0.707, 0);
  if (Math.abs(profile.mudCutDb) > 0.05) {
    buf = applyBiquad(buf, sampleRate, 'peaking', 210, 1.1, profile.mudCutDb);
  }
  if (Math.abs(profile.highShelfDb) > 0.05) {
    buf = applyBiquad(buf, sampleRate, 'highshelf', 4500, 0.707, profile.highShelfDb);
  }
  if (Math.abs(profile.presenceDb) > 0.05) {
    buf = applyBiquad(buf, sampleRate, 'peaking', 3200, 1.0, profile.presenceDb);
  }
  if (Math.abs(profile.deHarshDb) > 0.05) {
    buf = applyBiquad(buf, sampleRate, 'peaking', 7200, 1.4, profile.deHarshDb);
  }

  // Step 6) Active-Voice RMS 정규화 (-16dBFS) + Tanh Soft-Knee Limiter (-0.5dBFS)
  let activeSumSq = 0;
  let activeCount = 0;
  for (let i = 0; i < buf.length; i++) {
    const av = Math.abs(buf[i]);
    if (av > 0.01) {
      activeSumSq += buf[i] * buf[i];
      activeCount += 1;
    }
  }
  const rms = activeCount > 0 ? Math.sqrt(activeSumSq / activeCount) : 0.001;
  const targetLinear = Math.pow(10, profile.targetRmsDbfs / 20);
  const gain = Math.min(6.0, targetLinear / Math.max(rms, 0.001));
  const limitCeil = Math.pow(10, -0.5 / 20); // -0.5dBFS ≈ 0.944

  for (let i = 0; i < buf.length; i++) {
    const x = buf[i] * gain;
    buf[i] = Math.tanh(x / limitCeil) * limitCeil;
  }

  // Step 7) 4ms Edge Fade-In / Fade-Out (청크 간 클릭음 0% 제거)
  const fadeSamples = Math.min(
    Math.floor((profile.fadeMs / 1000) * sampleRate),
    Math.floor(buf.length / 4),
  );
  for (let i = 0; i < fadeSamples; i++) {
    const w = i / Math.max(1, fadeSamples);
    buf[i] *= w;
    buf[buf.length - 1 - i] *= w;
  }

  return buf;
}

export function resampleCatmullRom(input: Float32Array, scale: number): Float32Array {
  const outLen = Math.max(16, Math.floor(input.length / scale));
  const out = new Float32Array(outLen);
  const maxIdx = input.length - 1;
  for (let i = 0; i < outLen; i++) {
    const pos = i * scale;
    const idx = Math.floor(pos);
    const t = pos - idx;
    const p0 = input[Math.max(0, idx - 1)];
    const p1 = input[Math.min(maxIdx, idx)];
    const p2 = input[Math.min(maxIdx, idx + 1)];
    const p3 = input[Math.min(maxIdx, idx + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    out[i] =
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  return out;
}

/**
 * WSOLA (Waveform Similarity Overlap-Add) 시간 복원:
 * - 28ms 윈도우 / 10ms 오버랩(홉) / ±8ms 교차상관 탐색
 */
export function wsolaTimeScale(
  input: Float32Array,
  stretch: number,
  sampleRate: number,
): Float32Array {
  const winSize = Math.max(64, Math.floor(0.028 * sampleRate)); // 28ms
  const hopOut = Math.max(32, Math.floor(0.010 * sampleRate));  // 10ms overlap
  const searchRadius = Math.max(16, Math.floor(0.008 * sampleRate)); // ±8ms search
  const hopIn = Math.max(1, Math.floor(hopOut / Math.max(0.5, stretch)));
  const outLen = Math.max(winSize, Math.floor(input.length * stretch));
  const out = new Float32Array(outLen);
  const norm = new Float32Array(outLen);

  // Hann window lookup table
  const hann = new Float32Array(winSize);
  for (let j = 0; j < winSize; j++) {
    hann[j] = 0.5 * (1 - Math.cos((2 * Math.PI * j) / Math.max(1, winSize - 1)));
  }

  let prevNaturalEnd = 0;
  for (
    let outPos = 0, nominalIn = 0;
    outPos + winSize <= outLen && nominalIn + winSize <= input.length;
    outPos += hopOut, nominalIn += hopIn
  ) {
    let bestIn = nominalIn;
    if (outPos > 0 && prevNaturalEnd + hopOut < input.length) {
      let bestCorr = -Infinity;
      const minCand = Math.max(0, nominalIn - searchRadius);
      const maxCand = Math.min(input.length - winSize, nominalIn + searchRadius);
      const step = Math.max(2, Math.floor(searchRadius / 16));
      for (let cand = minCand; cand <= maxCand; cand += step) {
        let corr = 0;
        const probeLen = Math.min(hopOut, winSize);
        for (let k = 0; k < probeLen; k += 2) {
          corr += out[outPos + k] * input[cand + k];
        }
        if (corr > bestCorr) {
          bestCorr = corr;
          bestIn = cand;
        }
      }
    }

    for (let j = 0; j < winSize; j++) {
      const w = hann[j];
      out[outPos + j] += input[bestIn + j] * w;
      norm[outPos + j] += w;
    }
    prevNaturalEnd = bestIn + hopOut;
  }

  for (let i = 0; i < outLen; i++) {
    if (norm[i] > 1e-5) {
      out[i] /= norm[i];
    }
  }
  return out;
}

function applyBiquad(
  input: Float32Array,
  sr: number,
  type: 'highpass' | 'peaking' | 'highshelf',
  freq: number,
  q: number,
  gainDb: number,
): Float32Array {
  const clampedFreq = Math.min(sr * 0.45, Math.max(20, freq));
  const w0 = (2 * Math.PI * clampedFreq) / sr;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * Math.max(0.1, q));
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (type === 'highpass') {
    b0 = (1 + cosW0) / 2;
    b1 = -(1 + cosW0);
    b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (type === 'highshelf') {
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha);
    b1 = -2 * A * (A - 1 + (A + 1) * cosW0);
    b2 = A * (A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha);
    a0 = A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha;
    a1 = 2 * (A - 1 - (A + 1) * cosW0);
    a2 = A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha;
  } else {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / A;
  }

  b0 /= a0;
  b1 /= a0;
  b2 /= a0;
  a1 /= a0;
  a2 /= a0;

  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

// ============================================================================
// Module 4: 50,000자 안전 청크 분할기 (120~140자 문장 경계 보존)
// ============================================================================
export function splitSafeTtsChunks(text: string, maxLen = 135): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
  if (!cleaned) return [];
  const safeMax = Math.max(40, Math.min(140, maxLen));

  const sentences = cleaned
    .split(/(?<=[.!?。！？])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];

  for (const s of sentences) {
    if (s.length <= safeMax) {
      chunks.push(s);
      continue;
    }
    const subParts = s
      .split(/(?<=[,;:\u060C\u061B])\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    let acc = '';
    for (const p of subParts) {
      if (p.length > safeMax) {
        if (acc) {
          chunks.push(acc);
          acc = '';
        }
        const words = p.split(/\s+/).filter(Boolean);
        let wAcc = '';
        for (const w of words) {
          if (w.length > safeMax) {
            if (wAcc) {
              chunks.push(wAcc);
              wAcc = '';
            }
            for (let off = 0; off < w.length; off += safeMax) {
              chunks.push(w.slice(off, off + safeMax));
            }
          } else if (!wAcc) {
            wAcc = w;
          } else if (wAcc.length + 1 + w.length <= safeMax) {
            wAcc = `${wAcc} ${w}`;
          } else {
            chunks.push(wAcc);
            wAcc = w;
          }
        }
        if (wAcc) chunks.push(wAcc);
      } else if (!acc) {
        acc = p;
      } else if (acc.length + 1 + p.length <= safeMax) {
        acc = `${acc} ${p}`;
      } else {
        chunks.push(acc);
        acc = p;
      }
    }
    if (acc) chunks.push(acc);
  }

  return chunks;
}

/**
 * Mono Float32 PCM → 16-bit WAV Blob (디버그/무손실 추출용)
 */
export function encodeFloat32ToWavBlob(samples: Float32Array, sampleRate = 24000): Blob {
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
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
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
