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

// ── [V1.04 Bug 2 해결] 전치사·접속사 뒤 강제 절단 원천 차단 안전 목록 ──────────────
const RU_NON_SPLIT_TRAILING_WORDS = new Set([
  'в', 'во', 'с', 'со', 'у', 'о', 'об', 'обо', 'по', 'на', 'к', 'ко',
  'и', 'но', 'а', 'из', 'от', 'до', 'за', 'под', 'при', 'над',
  'не', 'ни', 'без', 'для', 'про', 'через', 'перед', 'между',
  'как', 'что', 'чтобы', 'если', 'или', 'да', 'же',
  // P2G 변환 후 형태 보호 (ньэ, бьэз, ч-то, эсли 등)
  'нэ', 'ньэ', 'бэз', 'бьэз', 'ч-то', 'эсли', 'йэсли', 'ьэсли', 'по-д',
]);

function normalizeTrailingTokenKey(word: string): string {
  return word
    .toLowerCase()
    .replace(/[\u0301]/g, '')
    .replace(/^[^а-яё-]+|[^а-яё-]+$/g, '')
    .replace(/-/g, '');
}

function isNonSplitTrailingFunctionWord(word: string): boolean {
  const rawLow = word.toLowerCase().replace(/[\u0301.,!?;:()"'«»]/g, '');
  if (RU_NON_SPLIT_TRAILING_WORDS.has(rawLow)) return true;
  const compact = normalizeTrailingTokenKey(word);
  return RU_NON_SPLIT_TRAILING_WORDS.has(compact);
}

/**
 * [V1.04 핀셋 수정] 살아숨쉰1·2 전용 80~110자 안전 호흡 병합기
 * - 구두점(, . ; : ! ?) 경계에서만 분할하고 전치사·접속사(о, в, с, у, по, на, к, и, но, а 등) 뒤
 *   강제 절단("со-ньээт о | зьэмлеэ")을 원천 차단
 * - 짧은 쉼표 조각(30~40자)마다 별도 TTS 요청을 보내 2.5~4초 공백이 생기는 문제를 해결하기 위해
 *   80~110자 단위로 쉼표 2~3개 절을 자연스럽게 묶어 병합 발화
 */
export function splitRussianAristocraticBreath(
  rawTtsText: string,
  maxMergedChars = 110,
  extremeHardMaxChars = 135,
): string[] {
  const normalized = rawTtsText
    .replace(/(?:\.{3,}|…)\s*$/g, '.')
    .replace(/!+/g, '.')
    .replace(/\.{3,}|…/g, ',')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/,\s*\./g, '.')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return [];

  // 1) 문장 종결 구두점(. ! ?) 기준 1차 분할
  const sentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const mergedChunks: string[] = [];

  for (const sent of sentences) {
    // 2) 문장 내부 구두점(, ; :) 기준 절 분리 후 80~110자 단위로 2~3개 절 병합
    const clauses = sent
      .split(/(?<=[,;:])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);

    let buffer = '';
    for (const clause of clauses) {
      if (!buffer) {
        buffer = clause;
        continue;
      }

      const bufWords = buffer.split(/\s+/).filter(Boolean);
      const clauseWords = clause.split(/\s+/).filter(Boolean);
      const bufEndsWithFunction =
        bufWords.length > 0 && isNonSplitTrailingFunctionWord(bufWords[bufWords.length - 1]);
      const combined = `${buffer} ${clause}`;

      if (
        combined.length <= maxMergedChars ||
        ((clauseWords.length <= 2 || bufEndsWithFunction) &&
          combined.length <= extremeHardMaxChars)
      ) {
        buffer = combined;
      } else {
        mergedChunks.push(buffer);
        buffer = clause;
      }
    }
    if (buffer) {
      mergedChunks.push(buffer);
    }
  }

  // 3) 짧은 연속 문장(합계 <= 110자)도 3~4초 공백 제거를 위해 80~110자 호흡 단위로 병합
  const breathChunks: string[] = [];
  for (const ch of mergedChunks) {
    const prev = breathChunks.length > 0 ? breathChunks[breathChunks.length - 1] : '';
    const prevWords = prev ? prev.split(/\s+/).filter(Boolean) : [];
    const prevEndsWithFunction =
      prevWords.length > 0 && isNonSplitTrailingFunctionWord(prevWords[prevWords.length - 1]);

    if (
      prev &&
      (prev.length < 80 || prevEndsWithFunction) &&
      prev.length + 1 + ch.length <= maxMergedChars
    ) {
      breathChunks[breathChunks.length - 1] = `${prev} ${ch}`;
    } else {
      breathChunks.push(ch);
    }
  }

  // 4) 구두점 없는 초장문(> 135자)에 한해서만 7.5s 워치독 방어용 안전 분할 수행
  //    (단, 전치사·접속사 о, в, с, у, по, на, к, и, но, а 바로 뒤에서는 절대 분할 금지!)
  const finalChunks: string[] = [];
  for (const chunk of breathChunks) {
    const trimmedPunct = chunk.replace(/[,;:]+$/, '.');
    const closedChunk = /[.?]$/.test(trimmedPunct) ? trimmedPunct : `${trimmedPunct}.`;

    if (closedChunk.length <= extremeHardMaxChars) {
      finalChunks.push(closedChunk);
      continue;
    }

    const endPunct = /\?$/.test(closedChunk) ? '?' : '.';
    const words = closedChunk.replace(/[.?]$/, '').split(/\s+/).filter(Boolean);
    let bufWords: string[] = [];
    let bufLen = 0;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const projectedLen = bufLen === 0 ? w.length : bufLen + 1 + w.length;
      const lastWord = bufWords.length > 0 ? bufWords[bufWords.length - 1] : '';
      const canBreakHere =
        bufWords.length >= 3 && !isNonSplitTrailingFunctionWord(lastWord);

      if (projectedLen > maxMergedChars && canBreakHere) {
        finalChunks.push(`${bufWords.join(' ').replace(/[,;:]+$/, '')}.`);
        bufWords = [w];
        bufLen = w.length;
      } else {
        bufWords.push(w);
        bufLen = projectedLen;
      }
    }

    if (bufWords.length > 0) {
      const tail = bufWords.join(' ').replace(/[,;:]+$/, '');
      if (
        bufWords.length <= 2 &&
        finalChunks.length > 0 &&
        finalChunks[finalChunks.length - 1].length + 1 + tail.length <= extremeHardMaxChars + 20
      ) {
        const prev = finalChunks[finalChunks.length - 1].replace(/\.$/, '');
        finalChunks[finalChunks.length - 1] = `${prev} ${tail}${endPunct}`;
      } else {
        finalChunks.push(/[.?]$/.test(tail) ? tail : `${tail}${endPunct}`);
      }
    }
  }

  return finalChunks;
}

export function splitRussianBreathSafe(rawTtsText: string, maxMergedChars = 110): string[] {
  return splitRussianAristocraticBreath(rawTtsText, maxMergedChars, Math.max(135, maxMergedChars + 25));
}

// ── [전 문장 범용] 살아숨쉰1·2 공용 80~110자 호흡 병합 평탄억양 청크 분할기 ──────
export function buildUniversalSpbFlatChunks(rawTtsText: string): string[] {
  return splitRussianAristocraticBreath(rawTtsText, 110, 135);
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
