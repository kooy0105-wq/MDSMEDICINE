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
 * [V1.04 Bug 2 해결] 구두점 전용 러시아어 안전 호흡 분절기
 * - 쉼표/마침표/세미콜론/콜론/물음표/느낌표(, . ; : ! ?) 경계에서만 분할
 * - 전치사·접속사(в, во, с, со, у, о, об, по, на, к, ко, и, но, а, из, от, до, за, под, при, над) 뒤
 *   강제 절단("читает по | ради-о") 원천 금지
 * - 1~2단어짜리 짧은 조각은 앞 청크에 자연스럽게 병합
 */
export function splitRussianBreathSafe(rawTtsText: string, extremeHardMaxChars = 120): string[] {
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

  // 1) 오직 구두점(, . ; : ! ?) 경계에서만 1차 분할
  const rawClauses = normalized
    .split(/(?<=[,.;:!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // 2) 1~2단어짜리 짧은 조각 또는 전치사/접속사로 끝나는 조각은 인접 청크와 병합
  const mergedClauses: string[] = [];
  for (const clause of rawClauses) {
    const words = clause.split(/\s+/).filter(Boolean);
    const prev = mergedClauses.length > 0 ? mergedClauses[mergedClauses.length - 1] : '';
    const prevWords = prev ? prev.split(/\s+/).filter(Boolean) : [];
    const prevEndsWithFunction =
      prevWords.length > 0 && isNonSplitTrailingFunctionWord(prevWords[prevWords.length - 1]);

    if (
      mergedClauses.length > 0 &&
      (words.length <= 2 || prevEndsWithFunction) &&
      prev.length + 1 + clause.length <= extremeHardMaxChars + 25
    ) {
      mergedClauses[mergedClauses.length - 1] = `${prev} ${clause}`;
    } else {
      mergedClauses.push(clause);
    }
  }

  // 3) 구두점 없는 초장문(> 120자)에 한해서만 7.5s 워치독 방어용 안전 분할 수행
  //    (단, 전치사·접속사 바로 뒤에서는 절대 자르지 않음!)
  const boundedChunks: string[] = [];
  for (const clause of mergedClauses) {
    const trimmedPunct = clause.replace(/[,;:]+$/, '.');
    const closedClause = /[.?]$/.test(trimmedPunct) ? trimmedPunct : `${trimmedPunct}.`;

    if (closedClause.length <= extremeHardMaxChars) {
      boundedChunks.push(closedClause);
      continue;
    }

    const endPunct = /\?$/.test(closedClause) ? '?' : '.';
    const words = closedClause.replace(/[.?]$/, '').split(/\s+/).filter(Boolean);
    let bufWords: string[] = [];
    let bufLen = 0;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const projectedLen = bufLen === 0 ? w.length : bufLen + 1 + w.length;
      const lastWord = bufWords.length > 0 ? bufWords[bufWords.length - 1] : '';
      const canBreakHere =
        bufWords.length >= 3 && !isNonSplitTrailingFunctionWord(lastWord);

      if (projectedLen > extremeHardMaxChars && canBreakHere) {
        boundedChunks.push(`${bufWords.join(' ').replace(/[,;:]+$/, '')}.`);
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
        boundedChunks.length > 0 &&
        boundedChunks[boundedChunks.length - 1].length + 1 + tail.length <= extremeHardMaxChars + 30
      ) {
        const prev = boundedChunks[boundedChunks.length - 1].replace(/\.$/, '');
        boundedChunks[boundedChunks.length - 1] = `${prev} ${tail}${endPunct}`;
      } else {
        boundedChunks.push(/[.?]$/.test(tail) ? tail : `${tail}${endPunct}`);
      }
    }
  }

  return boundedChunks;
}

// ── [전 문장 범용] 살아숨쉰1·2 공용 평탄억양 청크 분할기 (Bug 2 해결: 구두점 전용) ──
export function buildUniversalSpbFlatChunks(rawTtsText: string): string[] {
  return splitRussianBreathSafe(rawTtsText, 120);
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
