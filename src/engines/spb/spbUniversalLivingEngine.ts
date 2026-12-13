// MDSMEDICINE · 쥐룡기어 V1.03 — 블록 07 (상트페테르부르크 사투리 ★)
// [전 단어 · 전 문장 100% 범용 적용 — 살아숨쉰 상트페테르부르크 초극강모드 V8]
// - 예문 하드코딩 0%: 모든 자유입력 단문·장문·무쉼표 문장·OOV 단어 단일 SSOT 파이프라인 통과
// - buildUniversalSpbFlatChunks: 모든 쉼표 경계 분할 + 45자 초과 무쉼표 장문 접속사/전치사 앞 자동 분할 + 끝 마침표화(IK-1)
// - applyUniversalSpbPlaybackProfile: 초극강모드 0.96x + preservesPitch=false (moz/webkit 포함) + 130ms 귀족 호흡 휴지

import cfgV8 from './spb_universal_living_all_words_v8.json';

export const SPB_UNIVERSAL_LIVING_V8_CONFIG = cfgV8;
export const SPB_UNIVERSAL_LIVING_PLAYBACK_RATE = cfgV8.audioProsodyLock.livingHyperMax.playbackRate; // 0.96
export const SPB_UNIVERSAL_LIVING_PRESERVES_PITCH = cfgV8.audioProsodyLock.livingHyperMax.preservesPitch; // false
export const SPB_UNIVERSAL_INTER_CHUNK_PAUSE_MS = cfgV8.audioProsodyLock.livingHyperMax.interChunkPoisePauseMs; // 130

export interface SpbUniversalWordToken {
  index: number;
  uiWord: string;         // ① 원문 단어
  stressedWord: string;   // ② 강세 표기 단어 (ё 중복 강세 제거)
  ttsWord: string;        // ③ 단일 SSOT TTS 발화 단어 (단어 칩과 100% 동일!)
  ruleApplied: boolean;
}

export interface SpbUniversalCompiledPacket {
  displayText: string;
  stressedText: string;
  ttsP2gText: string;
  ttsChunks: string[];    // 모든 문장에 범용 적용되는 평탄억양 청크 배열
  wordTokens: SpbUniversalWordToken[];
  activeRuleCount: number;
  playbackRate: number;
  preservesPitch: boolean;
  interChunkPauseMs: number;
}

// ── [전 문장 범용] 무쉼표 장문 포함 35~55자 의미구 자동 분할 + 끝 마침표화 ──────
export function buildUniversalSpbFlatChunks(rawTtsText: string): string[] {
  const normalized = rawTtsText
    .replace(/(?:\.{3,}|…)\s*$/g, '.')
    .replace(/!+/g, '.')
    .replace(/\.{3,}|…/g, ',')
    .replace(/\s*[—–;]\s*/g, ', ')
    .replace(/,\s*\./g, '.')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return [];

  // 1) 문장 종결(. ?) 및 쉼표(,) 기준 1차 분할
  const primaryClauses = normalized
    .split(/(?<=[.?,])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const breakWords = new Set(cfgV8.universalFlatChunking.naturalBreakBeforeWords);
  const maxChars = cfgV8.universalFlatChunking.autoSplitNoCommaPhraseAboveChars; // 45자
  const targetMaxChars = cfgV8.universalFlatChunking.targetMaxChars; // 55자
  const hardMaxChars = cfgV8.universalFlatChunking.hardMaxChars; // 85자
  const finalChunks: string[] = [];

  for (const clause of primaryClauses) {
    // 끝 쉼표를 마침표로 바꿔 모스크바식 쉼표 앞 피치 도약(IK-3/IK-6) 원천 차단
    const trimmedPunct = clause.replace(/[,;]+$/, '.');
    const closedClause = /[.?]$/.test(trimmedPunct) ? trimmedPunct : `${trimmedPunct}.`;

    if (closedClause.length <= maxChars) {
      finalChunks.push(closedClause);
      continue;
    }

    // 2) 쉼표가 없는 45자 초과 장문은 접속사·전치사 앞에서 자동 의미구 분할 (35~55자)
    const endPunct = /\?$/.test(closedClause) ? '?' : '.';
    const words = closedClause.replace(/[.?]$/, '').split(/\s+/).filter(Boolean);
    let buf = '';
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const low = w.toLowerCase().replace(/[^а-яё-]/g, '');
      const nextLen = buf ? buf.length + 1 + w.length : w.length;
      const wouldExceedHard = nextLen > targetMaxChars;
      const wouldExceedSoft = nextLen > maxChars;
      const isNaturalBreak = buf.length >= 22 && breakWords.has(low);

      if (buf && (wouldExceedHard || isNaturalBreak || (wouldExceedSoft && buf.length >= 30))) {
        finalChunks.push(buf.replace(/[,;]+$/, '') + '.');
        buf = w;
      } else {
        buf = buf ? `${buf} ${w}` : w;
      }
    }
    if (buf) {
      const cleaned = buf.replace(/[,;]+$/, '');
      finalChunks.push(/[.?]$/.test(cleaned) ? cleaned : `${cleaned}${endPunct}`);
    }
  }

  // 최종 안전망: 어떤 청크도 hardMaxChars(85자)를 초과하지 않도록 보장 (7.5s 워치독 준수)
  const boundedChunks: string[] = [];
  for (const ch of finalChunks) {
    if (ch.length <= hardMaxChars) {
      boundedChunks.push(ch);
      continue;
    }
    const words = ch.replace(/[.?]$/, '').split(/\s+/).filter(Boolean);
    let acc = '';
    for (const w of words) {
      if (!acc) {
        acc = w;
      } else if (acc.length + 1 + w.length <= targetMaxChars) {
        acc += ` ${w}`;
      } else {
        boundedChunks.push(`${acc.replace(/[,;]+$/, '')}.`);
        acc = w;
      }
    }
    if (acc) boundedChunks.push(`${acc.replace(/[,;]+$/, '')}.`);
  }

  return boundedChunks;
}

// ── [오디오 엘리먼트 범용 귀족 피치·속도 적용] ──────────────────────────────────
export function applyUniversalSpbPlaybackProfile(
  audioEl: HTMLAudioElement,
  isLivingHyperMax: boolean,
): void {
  const profile = isLivingHyperMax
    ? cfgV8.audioProsodyLock.livingHyperMax
    : cfgV8.audioProsodyLock.otherSpbModes;

  const apply = () => {
    const anyAudio = audioEl as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    anyAudio.preservesPitch = profile.preservesPitch;
    anyAudio.mozPreservesPitch = profile.preservesPitch;
    anyAudio.webkitPreservesPitch = profile.preservesPitch;
    audioEl.playbackRate = profile.playbackRate;
  };

  apply();
  audioEl.onplaying = apply;
}
