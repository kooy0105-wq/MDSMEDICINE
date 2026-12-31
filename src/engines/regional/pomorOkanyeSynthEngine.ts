// MDSMEDICINE · 쥐룡기어 V1.05
// 포모르 사투리(N42 / engineId: N43) 전용 엔진:
// 1) ⚡ 매핑강세강화 (о → о́ 강제 주입 + ё 분해/중복차단 + 연속 о́ 하이픈) 3단계 매핑 엔진 (transformPomorOkanyeStressedV105)
// 2) 🎛️ 2단 자동 폴백 신떼사이즈 엔진 (speakPomorSynthesisV105):
//    - [1순위] Web Speech Synthesis (ru-RU · onvoiceschanged 800ms 대기 · 120자 문장 분할 · cancel+60ms · 1200ms onstart 워치독)
//    - [2순위] Web Audio API 물리적 저음 합성 자동 폴백 (Edge TTS Dmitry→Svetlana + AudioContext.decodeAudioData + detune 센트)
//    - [중지] speechSynthesis.cancel() + AudioBufferSourceNode.stop() + AbortController 동시 정리
// ※ 타 48개 블록 및 G09(B07) 상트페테르부르크 사투리와 100% 독립 격리

import { fetchEdgeTtsBytes, resolveWorkerUrl } from '../../engine/edgeAudioService';

export type PomorTier = 'basic' | 'enhanced' | 'ultra';

export type PomorSynthRoute = 'web_speech' | 'webaudio_dmitry' | 'webaudio_svetlana' | 'none';

export interface PomorTierSynthParams {
  tier: PomorTier;
  label: string;
  lang: 'ru-RU';
  pitch: number;
  rate: number;
  formantHz?: number;
}

export interface PomorSynthSpeakOptions {
  tier: PomorTier;
  rateMultiplier?: number;
  workerUrl?: string;
  /** 단어 칩 클릭 시 상단 토스트에 실제 포모르 변환어(예: О́се́йчас) 표기 */
  chipLabel?: string;
  onStatusNotice?: (msg: string) => void;
  onRouteSelected?: (route: PomorSynthRoute) => void;
}

export interface PomorSynthSpeakResult {
  ok: boolean;
  route: PomorSynthRoute;
  aborted: boolean;
}

export const POMOR_TIER_SYNTH_PARAMS: Record<PomorTier, PomorTierSynthParams> = {
  basic: {
    tier: 'basic',
    label: '① 아르한겔스크 기본',
    lang: 'ru-RU',
    pitch: 0.88,
    rate: 0.90,
  },
  enhanced: {
    tier: 'enhanced',
    label: '② 백해 해안 강화',
    lang: 'ru-RU',
    pitch: 0.84,
    rate: 0.86,
    formantHz: 112,
  },
  ultra: {
    tier: 'ultra',
    label: '③ 🔥 포모르 극강',
    lang: 'ru-RU',
    pitch: 0.80,
    rate: 0.82,
    formantHz: 106,
  },
};

const POMOR_PREPOSITIONS = new Set(['о', 'по', 'во', 'со', 'до', 'от', 'про']);

/** Preserve initial capitalization when replacing a Cyrillic word. */
function preserveCyrillicCase(original: string, replacement: string): string {
  if (!original || !replacement) return replacement;
  const first = original[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Unicode-safe Cyrillic whole-word replacement (since JS \b only handles ASCII [A-Za-z0-9_]).
 */
function replaceCyrillicWord(
  input: string,
  targetWord: string,
  replacement: string,
): string {
  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^\\p{L}\\u0301])(${escaped})(?=$|[^\\p{L}\\u0301])`, 'giu');
  return input.replace(re, (_match, prefix: string, matched: string) => {
    return `${prefix}${preserveCyrillicCase(matched, replacement)}`;
  });
}

/**
 * Strip any forbidden combining acute accent directly attached to ё/Ё (ё́ / Ё́ 금지).
 */
export function stripForbiddenAcuteOnYo(text: string): string {
  return text.replace(/([ёЁ])\u0301+/g, '$1');
}

/**
 * Strict ё decomposition for Pomor (prevents пьёт → пььо́т and пьё́т):
 * 1) Word-initial, after vowel (with optional \u0301), or right after ь / ъ → йо́ / йо
 *    (e.g. пьёт → пьйо́т, моё → мо́йо́/мойо́, ёлка → йо́лка, объём → о́бъйо́м)
 * 2) After any other Cyrillic consonant → ьо́ / ьо
 *    (e.g. студёно → студьо́но́, идёт → идьо́т, тёплый → тьо́плый)
 */
export function decomposeYoForPomor(word: string, stressed: boolean): string {
  let w = stripForbiddenAcuteOnYo(word);
  if (!/[ёЁ]/.test(w)) return w;

  const yoAfterSoftOrVowelLower = stressed ? 'йо\u0301' : 'йо';
  const yoAfterSoftOrVowelUpper = stressed ? 'Йо\u0301' : 'Йо';
  const yoAfterConsonantLower = stressed ? 'ьо\u0301' : 'ьо';
  const yoAfterConsonantUpper = stressed ? 'ЬО\u0301' : 'ЬО';

  // 1) Word-initial ё/Ё
  w = w
    .replace(/^ё/, yoAfterSoftOrVowelLower)
    .replace(/^Ё/, yoAfterSoftOrVowelUpper);

  // 2) After ь / ъ or after any vowel (+ optional combining acute \u0301) or hyphen
  w = w
    .replace(
      /([аеёиоуыэюяАЕЁИОУЫЭЮЯ]\u0301?|[ьъЬЪ-])ё/g,
      `$1${yoAfterSoftOrVowelLower}`,
    )
    .replace(
      /([аеёиоуыэюяАЕЁИОУЫЭЮЯ]\u0301?|[ьъЬЪ-])Ё/g,
      `$1${yoAfterSoftOrVowelUpper}`,
    );

  // 3) After any other Cyrillic consonant (explicitly excluding ь, ъ, vowels)
  w = w
    .replace(
      /([бвгджзйклмнпрстфхцчшщБВГДЖЗЙКЛМНПРСТФХЦЧШЩ])ё/g,
      `$1${yoAfterConsonantLower}`,
    )
    .replace(
      /([бвгджзйклмнпрстфхцчшщБВГДЖЗЙКЛМНПРСТФХЦЧШЩ])Ё/g,
      `$1${yoAfterConsonantUpper}`,
    );

  // Final safety: clean any residual ё/Ё (e.g. after non-Cyrillic char)
  w = w
    .replace(/ё/g, yoAfterSoftOrVowelLower)
    .replace(/Ё/g, yoAfterSoftOrVowelUpper);

  // Guard against any accidental duplicate soft sign (ььо -> ьйо)
  w = w.replace(/ььо(\u0301?)/gi, 'ьйо$1');

  return stripForbiddenAcuteOnYo(w);
}

/**
 * Apply consecutive о́-syllable hyphenation for Tier 3 (🔥 포모르 극강):
 * - Single-о́ words (e.g., пьйо́т, идьо́т, йо́лка, што́) NEVER get any hyphen.
 * - Multi-о́ words split cleanly between consecutive о́ syllables:
 *   мо́ло́ко́ → мо́-ло́-ко́, мо́ло́ко́м → мо́-ло́-ко́м, мо́ло́ко́-то́ → мо́-ло́-ко́-то́,
 *   по́го́да-та → по́-го́-да-та, го́ло́с-о́т → го́-ло́-с-о́т, студьо́но́ → студьо́-но́.
 */
function hyphenateConsecutiveStressedO(word: string): string {
  const stressedOCount = (word.match(/о\u0301/gi) ?? []).length;
  if (stressedOCount < 2) {
    return word;
  }

  let w = word;
  let prev = '';
  while (w !== prev) {
    prev = w;
    w = w.replace(
      /(о\u0301)([бвгджзйклмнпрстфхцчшщ]{1,2})(о\u0301)/gi,
      '$1-$2$3',
    );
    // Separate vowel+consonant before hyphenated postposition -о́т (го́-ло́с-о́т -> го́-ло́-с-о́т)
    w = w.replace(/(о\u0301)([бвгджзйклмнпрстфхцчшщ])(-о\u0301т)/gi, '$1-$2$3');
    // Separate the open syllable before -та/-ту in consecutive-о́ words (по́-го́да-та -> по́-го́-да-та)
    w = w.replace(
      /(о\u0301-[бвгджзйклмнпрстфхцчшщ]{1,2}о\u0301)([бвгджзйклмнпрстфхцчшщ][аяеиуюы])(-т[ау])/gi,
      '$1-$2$3',
    );
  }
  // Clean any accidental double hyphens
  return w.replace(/--+/g, '-');
}

/**
 * [V1.05] 포모르 전용 3단계 о́ 강세 강제 주입 및 매핑강화 엔진
 * - Bug 3 수정: ё́ 중복 강세 금지 + пьёт→пьйо́т (пььо́т 차단) + 단일 о́ 음절 불필요 하이픈 차단
 */
export function transformPomorOkanyeStressedV105(
  rawText: string,
  tier: PomorTier,
  forcedStressOn: boolean,
): { display: string; speech: string } {
  if (!rawText) return { display: '', speech: '' };

  let text = stripForbiddenAcuteOnYo(rawText);

  // 1) 공통 자음·철자 치환 (что→што́, конечно→ко́не́шно́)
  text = replaceCyrillicWord(text, 'что', forcedStressOn ? 'што́' : 'што');
  if (tier === 'ultra') {
    text = replaceCyrillicWord(
      text,
      'конечно',
      forcedStressOn ? 'ко́-не́-шно́, небо́сь' : 'конечно, небось',
    );
  } else {
    text = replaceCyrillicWord(text, 'конечно', forcedStressOn ? 'ко́не́шно́' : 'конешно');
  }

  // 2) 단계별 포모르 어휘 치환
  if (tier === 'basic') {
    text = replaceCyrillicWord(text, 'очень', forcedStressOn ? 'по́ра́то́' : 'порато');
    text = replaceCyrillicWord(text, 'хорошо', forcedStressOn ? 'ба́ско́' : 'баско');
    text = replaceCyrillicWord(text, 'сегодня', 'нынче');
  } else if (tier === 'enhanced') {
    text = replaceCyrillicWord(text, 'очень', forcedStressOn ? 'по́ра́то́' : 'порато');
    text = replaceCyrillicWord(
      text,
      'хорошо',
      forcedStressOn ? 'по́ра́то́ ба́ско́' : 'порато баско',
    );
    text = replaceCyrillicWord(text, 'сегодня', 'ны́нче');
    text = replaceCyrillicWord(text, 'сейчас', forcedStressOn ? 'о́се́йчас' : 'осейчас');
    text = replaceCyrillicWord(text, 'говорить', 'ба́ять');
    text = replaceCyrillicWord(text, 'говорит', 'ба́ет');
    text = replaceCyrillicWord(text, 'говорю', 'ба́ю');
    text = replaceCyrillicWord(
      text,
      'спасибо',
      forcedStressOn ? 'по́ра́то́ благо́да́рствуем' : 'порато благодарствуем',
    );
    // 재귀어미 경음화 (-ться/-тся → -тса)
    text = text.replace(/ться(?=$|[^\p{L}\u0301])/giu, 'тса');
    text = text.replace(/тся(?=$|[^\p{L}\u0301])/giu, 'тса');
  } else if (tier === 'ultra') {
    text = replaceCyrillicWord(text, 'очень', forcedStressOn ? 'по́-ра́-то́' : 'порато');
    text = replaceCyrillicWord(
      text,
      'хорошо',
      forcedStressOn ? 'по́-ра́-то́ ба́ско́ да го́же' : 'порато баско да гоже',
    );
    text = replaceCyrillicWord(text, 'сегодня', 'ны́нче');
    text = replaceCyrillicWord(text, 'сейчас', forcedStressOn ? 'о́се́йчас' : 'осейчас');
    text = replaceCyrillicWord(text, 'вчера', forcedStressOn ? 'вечо́р' : 'вечор');
    text = replaceCyrillicWord(text, 'недавно', 'наме́дни');
    text = replaceCyrillicWord(text, 'ладно', forcedStressOn ? 'го́же' : 'гоже');
    text = replaceCyrillicWord(text, 'метель', 'па́дера');
    text = replaceCyrillicWord(text, 'сияние', forcedStressOn ? 'спо́ло́хи' : 'сполохи');
    text = replaceCyrillicWord(text, 'говорить', 'ба́ять');
    text = replaceCyrillicWord(text, 'говорит', 'ба́ет');
    text = replaceCyrillicWord(text, 'говорю', 'ба́ю');
    text = replaceCyrillicWord(
      text,
      'спасибо',
      forcedStressOn ? 'по́-ра́-то́ благо́-да́рствуем' : 'порато благодарствуем',
    );
    text = replaceCyrillicWord(text, 'знает', 'зна́т');
    text = replaceCyrillicWord(text, 'бывает', 'быва́т');
    text = replaceCyrillicWord(text, 'белая', 'бе́ла');
    text = replaceCyrillicWord(text, 'красивая', 'ба́ска');
    text = replaceCyrillicWord(text, 'холодное', forcedStressOn ? 'студьо́но́е' : 'студьоное');
    text = replaceCyrillicWord(text, 'холодно', forcedStressOn ? 'студьо́но́' : 'студьоно');
    // 재귀어미 경음화 (-ться/-тся → -тса)
    text = text.replace(/ться(?=$|[^\p{L}\u0301])/giu, 'тса');
    text = text.replace(/тся(?=$|[^\p{L}\u0301])/giu, 'тса');
  }

  // 3) 핵심 명사 후치사(-то́, -о́т, -та, -ту) 부착
  if (tier === 'basic') {
    let basicPostApplied = false;
    text = text.replace(
      /(^|[^\p{L}\u0301])(молоко|слово|батон|хлеб|море)(?=$|[^\p{L}\u0301])/giu,
      (full, prefix: string, noun: string) => {
        if (basicPostApplied) return full;
        basicPostApplied = true;
        return `${prefix}${noun}${forcedStressOn ? '-то́' : '-то'}`;
      },
    );
  } else {
    text = text
      .replace(
        /(^|[^\p{L}\u0301])(голос)(?=$|[^\p{L}\u0301])/giu,
        (_m, p: string, n: string) => `${p}${n}${forcedStressOn ? '-о́т' : '-от'}`,
      )
      .replace(
        /(^|[^\p{L}\u0301])(погода|вода)(?=$|[^\p{L}\u0301])/giu,
        (_m, p: string, n: string) => `${p}${n}-та`,
      )
      .replace(
        /(^|[^\p{L}\u0301])(погоду|воду)(?=$|[^\p{L}\u0301])/giu,
        (_m, p: string, n: string) => `${p}${n}-ту`,
      )
      .replace(
        /(^|[^\p{L}\u0301])(молоко|слово|море)(?=$|[^\p{L}\u0301])/giu,
        (_m, p: string, n: string) => `${p}${n}${forcedStressOn ? '-то́' : '-то'}`,
      );
  }

  // 4) [⚡ 매핑강세강화] 모든 о/О 뒤에 유니코드 결합 강세 부호(\u0301) 강제 주입 (ё́ 절대 금지)
  let display = text;
  if (forcedStressOn) {
    display = display.replace(/[А-Яа-яЁё\u0301-]+/g, (word) => {
      const cleanLower = word.toLowerCase().replace(/\u0301/g, '');
      // ① 아르한겔스크 기본: 단독 전치사는 제외, 일반 단어 내부 о → о́ 강제
      if (tier === 'basic' && POMOR_PREPOSITIONS.has(cleanLower)) {
        return stripForbiddenAcuteOnYo(word);
      }

      // 이미 \u0301가 붙어있지 않은 모든 о/О에 \u0301 강제 주입 (ё/Ё는 절대 건드리지 않음)
      let w = stripForbiddenAcuteOnYo(word).replace(/([оО])(?!\u0301)/g, '$1\u0301');

      // ③ 🔥 포모르 극강: 엄격한 ё → йо́/ьо́ 분해 및 연속 о́ 음절 사이 하이픈 미세 끊어 읽기
      if (tier === 'ultra') {
        w = decomposeYoForPomor(w, true);
        w = hyphenateConsecutiveStressedO(w);
      }

      return stripForbiddenAcuteOnYo(w);
    });
  } else if (tier === 'ultra') {
    // forcedStressOn이 OFF여도 3단계 극강의 ё 분해는 표기 유지 (ь 중복 차단)
    display = display.replace(/[А-Яа-яЁё-]+/g, (word) => decomposeYoForPomor(word, false));
  }

  display = stripForbiddenAcuteOnYo(display);

  // 5) TTS Speech 오디오 쿼리 우회:
  //    - ② 백해 해안 강화 / ③ 포모르 극강: 엄격한 ё → йо́/ьо́ 분해 + 무약화 철자 치환 (ы→и, э→е)
  let speech = display;
  if (tier === 'enhanced' || tier === 'ultra') {
    speech = speech.replace(/[А-Яа-яЁё\u0301-]+/g, (word) =>
      decomposeYoForPomor(word, forcedStressOn),
    );
    speech = speech
      .replace(/ы/g, 'и')
      .replace(/Ы/g, 'И')
      .replace(/э/g, 'е')
      .replace(/Э/g, 'Е');
  }

  speech = stripForbiddenAcuteOnYo(speech);

  return { display, speech };
}

/**
 * Derive PomorTier ('basic' | 'enhanced' | 'ultra') from ExpandedDialectFlags.
 */
export function derivePomorTierFromFlags(flags?: {
  rule1?: boolean;
  rule2?: boolean;
  rule3?: boolean;
  rule4?: boolean;
  pomorTier?: PomorTier;
}): PomorTier {
  if (flags?.pomorTier) return flags.pomorTier;
  if (flags?.rule4) return 'ultra';
  if (flags?.rule2) return 'enhanced';
  return 'basic';
}

// ============================================================================
// 2단 자동 폴백 신떼사이즈 오디오 엔진 (Web Speech ru-RU 1순위 → Web Audio API 저음합성 2순위)
// ============================================================================

let pomorSynthGenId = 0;
let pomorAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeSynthAbortCtrl: AbortController | null = null;
let activeSynthCancelResolver: (() => void) | null = null;

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined') {
      window.setTimeout(resolve, ms);
    } else {
      setTimeout(resolve, ms);
    }
  });
}

function getOrCreatePomorAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (pomorAudioCtx && pomorAudioCtx.state !== 'closed') {
    return pomorAudioCtx;
  }
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  const AudioCtxCtor = window.AudioContext || win.webkitAudioContext;
  if (!AudioCtxCtor) return null;
  try {
    pomorAudioCtx = new AudioCtxCtor();
    return pomorAudioCtx;
  } catch {
    return null;
  }
}

/**
 * 사용자 클릭 제스처 직후 동기 호출하여 안드로이드 크롬 AudioContext 잠금을 선제 해제한다.
 */
export function unlockPomorAudioContext(): void {
  const ctx = getOrCreatePomorAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
}

/**
 * [C] 재생 중지 시 speechSynthesis.cancel() + AudioBufferSourceNode.stop() + AbortController 동시 정리
 */
export function cancelPomorSynthesis(): void {
  pomorSynthGenId += 1;

  if (activeSynthCancelResolver) {
    const resolvePrev = activeSynthCancelResolver;
    activeSynthCancelResolver = null;
    resolvePrev();
  }

  if (activeSynthAbortCtrl) {
    const ctrl = activeSynthAbortCtrl;
    activeSynthAbortCtrl = null;
    try {
      ctrl.abort();
    } catch {
      // ignore
    }
  }

  if (activeBufferSource) {
    const src = activeBufferSource;
    activeBufferSource = null;
    try {
      src.onended = null;
      src.stop();
      src.disconnect();
    } catch {
      // ignore already-stopped node errors
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore browser speechSynthesis cancel errors
    }
  }
}

/**
 * 발화 텍스트를 마침표/느낌표/물음표 기준 120자 이하 문장 청크로 안전 분할
 */
export function splitPomorSynthesisChunks(rawText: string, maxChars = 120): string[] {
  const clean = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const chunks: string[] = [];

  for (const sentence of sentences) {
    if (sentence.length <= maxChars) {
      chunks.push(sentence);
      continue;
    }
    const clauses = sentence.split(/(?<=[,;:])\s+/).filter(Boolean);
    let buf = '';
    for (const clause of clauses) {
      if (clause.length > maxChars) {
        if (buf) {
          chunks.push(buf);
          buf = '';
        }
        const words = clause.split(/\s+/).filter(Boolean);
        let wBuf = '';
        for (const w of words) {
          if (wBuf && wBuf.length + 1 + w.length > maxChars) {
            chunks.push(wBuf);
            wBuf = w;
          } else {
            wBuf = wBuf ? `${wBuf} ${w}` : w;
          }
        }
        if (wBuf) chunks.push(wBuf);
      } else if (buf && buf.length + 1 + clause.length > maxChars) {
        chunks.push(buf);
        buf = clause;
      } else {
        buf = buf ? `${buf} ${clause}` : clause;
      }
    }
    if (buf) chunks.push(buf);
  }

  return chunks;
}

function findRussianSpeechVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  return (
    voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ru')) ?? null
  );
}

/**
 * [A-1] getVoices() 미로드 시 onvoiceschanged 이벤트 최대 800ms 대기 후 ru-RU 보이스 탐색
 */
async function waitForRussianVoice(timeoutMs = 800): Promise<SpeechSynthesisVoice | null> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const synth = window.speechSynthesis;
  const immediate = synth.getVoices();
  if (immediate.length > 0) {
    return findRussianSpeechVoice(immediate);
  }

  return new Promise<SpeechSynthesisVoice | null>((resolve) => {
    let settled = false;
    const finish = (voice: SpeechSynthesisVoice | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        synth.removeEventListener?.('voiceschanged', onVoicesChanged);
      } catch {
        // ignore
      }
      resolve(voice);
    };

    const onVoicesChanged = () => {
      const list = synth.getVoices();
      if (list.length > 0) {
        finish(findRussianSpeechVoice(list));
      }
    };

    const timer = window.setTimeout(() => {
      finish(findRussianSpeechVoice(synth.getVoices()));
    }, timeoutMs);

    try {
      synth.addEventListener?.('voiceschanged', onVoicesChanged);
    } catch {
      const prev = synth.onvoiceschanged;
      synth.onvoiceschanged = (ev) => {
        if (typeof prev === 'function') prev.call(synth, ev);
        onVoicesChanged();
      };
    }
  });
}

/**
 * [A] 1순위: Web Speech Synthesis (ru-RU) 단일 청크 발화 + 1200ms onstart 워치독 & 에러 감지
 */
async function speakSingleWebSpeechChunk(
  chunkText: string,
  ruVoice: SpeechSynthesisVoice,
  pitch: number,
  rate: number,
  myGen: number,
  onStarted?: () => void,
): Promise<'ok' | 'aborted' | 'fallback'> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return 'fallback';
  if (pomorSynthGenId !== myGen) return 'aborted';

  const synth = window.speechSynthesis;
  // [A-3] speaking || pending일 때만 cancel() 실행 후 반드시 60ms 대기 (안드로이드 크롬 큐 충돌 방지)
  if (synth.speaking || synth.pending) {
    try {
      synth.cancel();
    } catch {
      // ignore
    }
    await delayMs(60);
    if (pomorSynthGenId !== myGen) return 'aborted';
  }

  return new Promise<'ok' | 'aborted' | 'fallback'>((resolve) => {
    let settled = false;
    let started = false;

    const finish = (status: 'ok' | 'aborted' | 'fallback') => {
      if (settled) return;
      settled = true;
      window.clearTimeout(startWatchdog);
      window.clearTimeout(endGuardTimer);
      if (activeSynthCancelResolver === cancelHandler) {
        activeSynthCancelResolver = null;
      }
      resolve(status);
    };

    const cancelHandler = () => finish('aborted');
    activeSynthCancelResolver = cancelHandler;

    const utter = new SpeechSynthesisUtterance(chunkText);
    utter.lang = 'ru-RU';
    utter.voice = ruVoice;
    utter.pitch = pitch;
    utter.rate = rate;

    // [A-5] 1200ms 안에 onstart가 호출되지 않으면 즉시 cancel 후 [B] Web Audio 폴백 전환
    const startWatchdog = window.setTimeout(() => {
      if (!started && !settled) {
        try {
          synth.cancel();
        } catch {
          // ignore
        }
        finish('fallback');
      }
    }, 1200);

    const endGuardTimer = window.setTimeout(() => {
      finish(started ? 'ok' : 'fallback');
    }, 20000);

    utter.onstart = () => {
      if (pomorSynthGenId !== myGen) {
        try {
          synth.cancel();
        } catch {
          // ignore
        }
        finish('aborted');
        return;
      }
      started = true;
      window.clearTimeout(startWatchdog);
      onStarted?.();
    };

    utter.onend = () => {
      finish(pomorSynthGenId === myGen ? 'ok' : 'aborted');
    };

    utter.onerror = () => {
      if (pomorSynthGenId !== myGen) {
        finish('aborted');
        return;
      }
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      finish('fallback');
    };

    try {
      synth.speak(utter);
    } catch {
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      finish('fallback');
    }
  });
}

/**
 * [B] 2순위: Web Audio API 물리적 저음 신떼사이즈 자동 폴백
 * - Edge TTS Worker(POST { text, voice })에서 ru-RU-DmitryNeural (실패 시 ru-RU-SvetlanaNeural) 수신
 * - AudioContext.resume() + decodeAudioData() + AudioBufferSourceNode
 * - detune = Math.round(1200 * Math.log2(pitch)) 센트 적용해 묵직한 북극해 저음 출력
 */
async function speakPomorWebAudioFallback(
  chunks: string[],
  params: PomorTierSynthParams,
  effectiveRate: number,
  rateMultiplier: number,
  workerUrl: string,
  myGen: number,
  chipLabel: string | undefined,
  onStatusNotice?: (msg: string) => void,
  onRouteSelected?: (route: PomorSynthRoute) => void,
): Promise<PomorSynthSpeakResult> {
  const ctx = getOrCreatePomorAudioContext();
  if (!ctx) {
    return { ok: false, route: 'none', aborted: pomorSynthGenId !== myGen };
  }

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    // proceed to try playback
  }
  if (pomorSynthGenId !== myGen) {
    return { ok: false, route: 'none', aborted: true };
  }

  const abortCtrl = new AbortController();
  activeSynthAbortCtrl = abortCtrl;

  // detune 센트 계산: pitch 0.88 → -221¢, 0.84 → -302¢, 0.80 → -386¢
  const detuneCents = Math.round(1200 * Math.log2(params.pitch));
  const clampedMult = Math.max(0.75, Math.min(1.15, rateMultiplier));

  let chosenRoute: PomorSynthRoute = 'webaudio_dmitry';
  let announced = false;

  try {
    for (const chunk of chunks) {
      if (pomorSynthGenId !== myGen || abortCtrl.signal.aborted) {
        return { ok: false, route: chosenRoute, aborted: true };
      }

      // 1차 남성 저음 화자 Dmitry, 실패 시 여성 화자 Svetlana 폴백
      let bytes: Uint8Array;
      let voiceShort = 'Dmitry';
      try {
        bytes = await fetchEdgeTtsBytes(
          workerUrl,
          chunk,
          'ru-RU-DmitryNeural',
          abortCtrl.signal,
        );
        chosenRoute = 'webaudio_dmitry';
        voiceShort = 'Dmitry';
      } catch (dmitryErr) {
        if (
          pomorSynthGenId !== myGen ||
          abortCtrl.signal.aborted ||
          (dmitryErr instanceof Error && dmitryErr.name === 'AbortError')
        ) {
          return { ok: false, route: 'none', aborted: true };
        }
        bytes = await fetchEdgeTtsBytes(
          workerUrl,
          chunk,
          'ru-RU-SvetlanaNeural',
          abortCtrl.signal,
        );
        chosenRoute = 'webaudio_svetlana';
        voiceShort = 'Svetlana';
      }

      if (pomorSynthGenId !== myGen || abortCtrl.signal.aborted) {
        return { ok: false, route: chosenRoute, aborted: true };
      }

      // Slice exact ArrayBuffer region so decodeAudioData never sees extraneous view padding
      const arrayBuf = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => undefined);
      }

      const audioBuffer = await ctx.decodeAudioData(arrayBuf);
      if (pomorSynthGenId !== myGen || abortCtrl.signal.aborted) {
        return { ok: false, route: chosenRoute, aborted: true };
      }

      if (!announced) {
        announced = true;
        onRouteSelected?.(chosenRoute);
        const notice = chipLabel
          ? `🎛️ ${chipLabel} → Synth TTS (WebAudio ${voiceShort} · Pitch ${params.pitch.toFixed(2)} · Rate ${effectiveRate.toFixed(2)})`
          : `🎛️ 신떼사이즈 저음합성 (WebAudio ${voiceShort} · Pitch ${params.pitch.toFixed(2)} · Rate ${effectiveRate.toFixed(2)})`;
        onStatusNotice?.(notice);
      }

      await new Promise<void>((resolve) => {
        if (pomorSynthGenId !== myGen) {
          resolve();
          return;
        }
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;

        // detune 지원 시 센트로 저음 피치 하강(0.88/0.84/0.80) 적용, 미지원 시 playbackRate 직접 적용
        if (source.detune && typeof source.detune.value === 'number') {
          source.detune.value = detuneCents;
          source.playbackRate.value = clampedMult;
        } else {
          source.playbackRate.value = Math.max(
            0.70,
            Math.min(1.10, Number((params.pitch * clampedMult).toFixed(3))),
          );
        }

        source.connect(ctx.destination);
        activeBufferSource = source;

        let done = false;
        const finishNode = () => {
          if (done) return;
          done = true;
          if (activeBufferSource === source) {
            activeBufferSource = null;
          }
          if (activeSynthCancelResolver === cancelNode) {
            activeSynthCancelResolver = null;
          }
          try {
            source.onended = null;
            source.disconnect();
          } catch {
            // ignore
          }
          resolve();
        };

        const cancelNode = () => {
          try {
            source.stop();
          } catch {
            // ignore
          }
          finishNode();
        };

        activeSynthCancelResolver = cancelNode;
        source.onended = finishNode;

        try {
          source.start(0);
        } catch {
          finishNode();
        }
      });
    }

    return {
      ok: pomorSynthGenId === myGen,
      route: chosenRoute,
      aborted: pomorSynthGenId !== myGen,
    };
  } catch (err) {
    if (
      pomorSynthGenId !== myGen ||
      (err instanceof Error && err.name === 'AbortError')
    ) {
      return { ok: false, route: chosenRoute, aborted: true };
    }
    const detail = err instanceof Error ? err.message : String(err);
    onStatusNotice?.(`⚠️ N42 신떼사이즈 오디오 오류(${detail})`);
    return { ok: false, route: 'none', aborted: false };
  } finally {
    if (activeSynthAbortCtrl === abortCtrl) {
      activeSynthAbortCtrl = null;
    }
  }
}

/**
 * [V1.05] 포모르(N42) 전용 2단 자동 폴백 신떼사이즈 엔진
 * - [A] 1순위: Web Speech Synthesis (ru-RU · 800ms 보이스 로드 대기 · 120자 분할 · 1200ms onstart 워치독)
 * - [B] 2순위: Web Audio API 물리적 저음 합성 (Dmitry→Svetlana · detune 센트 적용)
 */
export async function speakPomorSynthesisV105(
  speechText: string,
  options: PomorSynthSpeakOptions,
): Promise<PomorSynthSpeakResult> {
  // 클릭 제스처 안에서 AudioContext 잠금 선제 해제
  unlockPomorAudioContext();
  cancelPomorSynthesis();
  const myGen = pomorSynthGenId;

  const clean = (speechText || '').trim();
  if (!clean) {
    return { ok: false, route: 'none', aborted: false };
  }

  const params = POMOR_TIER_SYNTH_PARAMS[options.tier] ?? POMOR_TIER_SYNTH_PARAMS.enhanced;
  const rateMultiplier = options.rateMultiplier ?? 1.0;
  const effectiveRate = Math.max(
    0.65,
    Math.min(1.15, Number((params.rate * rateMultiplier).toFixed(2))),
  );
  const chunks = splitPomorSynthesisChunks(clean, 120);
  if (chunks.length === 0) {
    return { ok: false, route: 'none', aborted: false };
  }

  const activeWorkerUrl = options.workerUrl?.trim() || resolveWorkerUrl();

  // [A] 1순위: Web Speech Synthesis (ru-RU) 시도
  const ruVoice = await waitForRussianVoice(800);
  if (pomorSynthGenId !== myGen) {
    return { ok: false, route: 'none', aborted: true };
  }

  if (ruVoice) {
    let webSpeechFailed = false;
    let webSpeechAnnounced = false;

    for (const chunk of chunks) {
      if (pomorSynthGenId !== myGen) {
        return { ok: false, route: 'web_speech', aborted: true };
      }

      const status = await speakSingleWebSpeechChunk(
        chunk,
        ruVoice,
        params.pitch,
        effectiveRate,
        myGen,
        () => {
          if (!webSpeechAnnounced) {
            webSpeechAnnounced = true;
            options.onRouteSelected?.('web_speech');
            const notice = options.chipLabel
              ? `🎛️ ${options.chipLabel} → Synth TTS (Web Speech ru-RU · Pitch ${params.pitch.toFixed(2)} · Rate ${effectiveRate.toFixed(2)})`
              : `🎛️ 신떼사이즈 (Web Speech ru-RU · Pitch ${params.pitch.toFixed(2)} · Rate ${effectiveRate.toFixed(2)})`;
            options.onStatusNotice?.(notice);
          }
        },
      );

      if (status === 'aborted') {
        return { ok: false, route: 'web_speech', aborted: true };
      }
      if (status === 'fallback') {
        webSpeechFailed = true;
        break;
      }
    }

    if (!webSpeechFailed) {
      return { ok: true, route: 'web_speech', aborted: false };
    }
  }

  if (pomorSynthGenId !== myGen) {
    return { ok: false, route: 'none', aborted: true };
  }

  // [B] 2순위: ru-RU 보이스 부재 / 1200ms onstart 타임아웃 / onerror 시 Web Audio API 물리적 저음 합성으로 자동 전환
  return speakPomorWebAudioFallback(
    chunks,
    params,
    effectiveRate,
    rateMultiplier,
    activeWorkerUrl,
    myGen,
    options.chipLabel,
    options.onStatusNotice,
    options.onRouteSelected,
  );
}

/**
 * Legacy wrapper: delegates straight into speakPomorSynthesisV105 so all callers get 2-stage fallback.
 */
export function speakPomorSynthesis(
  speechText: string,
  tier: PomorTier,
  rateMultiplier = 1.0,
): void {
  void speakPomorSynthesisV105(speechText, { tier, rateMultiplier });
}

/**
 * Promise<boolean> wrapper backed by speakPomorSynthesisV105 (used by 3-step cycle, compare, play, chips).
 */
export async function speakPomorSynthesisAsync(
  speechText: string,
  tier: PomorTier,
  rateMultiplier = 1.0,
  extra?: Omit<PomorSynthSpeakOptions, 'tier' | 'rateMultiplier'>,
): Promise<boolean> {
  const res = await speakPomorSynthesisV105(speechText, {
    tier,
    rateMultiplier,
    ...(extra ?? {}),
  });
  return res.ok && !res.aborted;
}
