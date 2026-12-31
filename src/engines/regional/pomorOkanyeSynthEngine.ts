// MDSMEDICINE · 쥐룡기어 V1.05
// 포모르 사투리(N42 / engineId: N43) 전용 엔진:
// 1) ⚡ 매핑강세강화 (о → о́ 강제 주입) 3단계 매핑 엔진 (transformPomorOkanyeStressedV105)
// 2) 🎛️ 신떼사이즈 (Web Speech Synthesis · ru-RU 북극해 저음 파라미터) 낭독기 (speakPomorSynthesis)
// ※ 타 48개 블록 및 G09(B07) 상트페테르부르크 사투리와 100% 독립 격리

export type PomorTier = 'basic' | 'enhanced' | 'ultra';

export interface PomorTierSynthParams {
  tier: PomorTier;
  label: string;
  lang: 'ru-RU';
  pitch: number;
  rate: number;
  formantHz?: number;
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
 * Apply consecutive о́-syllable hyphenation for Tier 3 (🔥 포모르 극강):
 * e.g. мо́ло́ко́-то́ -> мо́-ло́-ко́-то́, по́го́да-та -> по́-го́-да-та, го́ло́с-о́т -> го́-ло́-с-о́т
 */
function hyphenateConsecutiveStressedO(word: string): string {
  let w = word;
  // Loop until all adjacent о́...о́ syllables are separated (handles 3+ consecutive о́ syllables like мо́ло́ко́)
  let prev = '';
  while (w !== prev) {
    prev = w;
    w = w.replace(
      /(о\u0301)([бвгджзйклмнпрстфхцчшщ]{1,2})(о\u0301)/gi,
      '$1-$2$3',
    );
    // Also separate vowel+consonant before hyphenated postposition -о́т (го́-ло́с-о́т -> го́-ло́-с-о́т)
    w = w.replace(/(о\u0301)([бвгджзйклмнпрстфхцчшщ])(-о\u0301т)/gi, '$1-$2$3');
    // And separate the open syllable before -та/-ту in consecutive-о́ words (по́-го́да-та -> по́-го́-да-та)
    w = w.replace(
      /(о\u0301-[бвгджзйклмнпрстфхцчшщ]{1,2}о\u0301)([бвгджзйклмнпрстфхцчшщ][аяеиуюы])(-т[ау])/gi,
      '$1-$2$3',
    );
  }
  return w;
}

/**
 * [V1.05] 포모르 전용 3단계 о́ 강세 강제 주입 및 매핑강화 엔진
 */
export function transformPomorOkanyeStressedV105(
  rawText: string,
  tier: PomorTier,
  forcedStressOn: boolean,
): { display: string; speech: string } {
  if (!rawText) return { display: '', speech: '' };

  let text = rawText;

  // 1) 공통 자음·철자 치환 (что→што́, конечно→ко́не́шно́)
  text = replaceCyrillicWord(text, 'что', forcedStressOn ? 'што́' : 'што');
  if (tier === 'ultra') {
    text = replaceCyrillicWord(text, 'конечно', forcedStressOn ? 'ко́-не́-шно́, небо́сь' : 'конечно, небось');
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
    text = replaceCyrillicWord(text, 'хорошо', forcedStressOn ? 'по́ра́то́ ба́ско́' : 'порато баско');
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

  // 4) [⚡ 매핑강세강화] 모든 о/О 뒤에 유니코드 결합 강세 부호(\u0301) 강제 주입
  let display = text;
  if (forcedStressOn) {
    display = display.replace(/[А-Яа-яЁё\u0301-]+/g, (word) => {
      const cleanLower = word.toLowerCase().replace(/\u0301/g, '');
      // ① 아르한겔스크 기본: 단독 전치사는 제외, 일반 단어 내부 о → о́ 강제
      if (tier === 'basic' && POMOR_PREPOSITIONS.has(cleanLower)) {
        return word;
      }

      // 이미 \u0301가 붙어있지 않은 모든 о/О에 \u0301 강제 주입
      let w = word.replace(/([оО])(?!\u0301)/g, '$1\u0301');

      // ③ 🔥 포모르 극강: ё → ьо́/йо́ 분해 및 연속 о́ 음절 사이 하이픈 미세 끊어 읽기
      if (tier === 'ultra') {
        w = w
          .replace(/([бвгджзклмнпрстфхцчшщ])ё/gi, '$1ьо\u0301')
          .replace(/([бвгджзклмнпрстфхцчшщ])Ё/gi, '$1ЬО\u0301')
          .replace(/ё/g, 'йо\u0301')
          .replace(/Ё/g, 'Йо\u0301');
        w = hyphenateConsecutiveStressedO(w);
      }

      return w;
    });
  } else if (tier === 'ultra') {
    // forcedStressOn이 OFF여도 3단계 극강의 ё 분해는 표기 유지
    display = display.replace(/[А-Яа-яЁё-]+/g, (word) =>
      word
        .replace(/([бвгджзклмнпрстфхцчшщ])ё/gi, '$1ьо')
        .replace(/ё/g, 'йо')
        .replace(/Ё/g, 'Йо'),
    );
  }

  // 5) TTS Speech 오디오 쿼리 우회 (②·③ 단계 무약화 철자 치환: ы→и, э→е)
  let speech = display;
  if (tier === 'enhanced' || tier === 'ultra') {
    speech = speech
      .replace(/ы/g, 'и')
      .replace(/Ы/g, 'И')
      .replace(/э/g, 'е')
      .replace(/Э/g, 'Е');
  }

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

/**
 * Cancel any ongoing Web Speech Synthesis utterance for Pomor.
 */
export function cancelPomorSynthesis(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speechSynthesis cancel errors
  }
}

/**
 * [V1.05] 포모르 전용 Web Speech Synthesis (신떼사이즈) 저음 낭독기 (동기 즉시 발화 API)
 */
export function speakPomorSynthesis(
  speechText: string,
  tier: PomorTier,
  rateMultiplier = 1.0,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const clean = speechText.trim();
  if (!clean) return;
  window.speechSynthesis.cancel();

  const params = POMOR_TIER_SYNTH_PARAMS[tier] ?? POMOR_TIER_SYNTH_PARAMS.enhanced;
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'ru-RU';
  utter.pitch = params.pitch;
  utter.rate = Math.max(0.65, Math.min(1.15, Number((params.rate * rateMultiplier).toFixed(2))));

  const voices = window.speechSynthesis.getVoices();
  const ruVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
  if (ruVoice) utter.voice = ruVoice;

  window.speechSynthesis.speak(utter);
}

/**
 * Promise-based wrapper for speakPomorSynthesis used by 3-step cycle, compare, and play state tracking.
 */
export function speakPomorSynthesisAsync(
  speechText: string,
  tier: PomorTier,
  rateMultiplier = 1.0,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve(false);
      return;
    }
    const clean = speechText.trim();
    if (!clean) {
      resolve(false);
      return;
    }

    window.speechSynthesis.cancel();

    const params = POMOR_TIER_SYNTH_PARAMS[tier] ?? POMOR_TIER_SYNTH_PARAMS.enhanced;
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'ru-RU';
    utter.pitch = params.pitch;
    utter.rate = Math.max(0.65, Math.min(1.15, Number((params.rate * rateMultiplier).toFixed(2))));

    const voices = window.speechSynthesis.getVoices();
    const ruVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
    if (ruVoice) utter.voice = ruVoice;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(guardTimer);
      resolve(ok);
    };

    const guardTimer = window.setTimeout(() => finish(true), 22000);
    utter.onend = () => finish(true);
    utter.onerror = () => finish(false);

    try {
      window.speechSynthesis.speak(utter);
    } catch {
      finish(false);
    }
  });
}
