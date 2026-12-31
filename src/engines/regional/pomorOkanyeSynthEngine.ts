// MDSMEDICINE · 쥐룡기어 V1.05
// 포모르 사투리(N42 / engineId: N43) 전용 초고속 저음 신떼사이즈 & 음운 엔진:
// 1) 세션 엔진 캐시 (webSpeechDead / dmitryDead) — 실패 경로 재시도 0ms
// 2) 4.5초 하드 타임아웃 + 220자 청크 병합 + 백그라운드 Lookahead Prefetch (문장 간 공백 < 150ms)
// 3) 무거운 AudioContext.decodeAudioData() 제거 → HTMLAudioElement(preservesPitch=false + playbackRate 0.88/0.84/0.80) 즉시 저음 합성
// 4) Display(о́ 강세 표기 · у окна́ 이중강세 차단) ↔ Speech(U+0301 100% 제거 + 비강세 о 정밀 1회 하이픈 + 강세 о 보호 목록) 완전 분리
// 5) 포모르 핵심 무기 초카니예(ч→ц · чтобы→цобы/штобы) Display↔Speech 동시 동기화
// ※ 타 48개 블록 및 G09(B07) 상트페테르부르크 사투리와 100% 독립 격리

import { resolveWorkerUrl } from '../../engine/edgeAudioService';

export type PomorTier = 'basic' | 'enhanced' | 'ultra';

export type PomorSynthRoute = 'web_speech' | 'htmlaudio_dmitry' | 'htmlaudio_svetlana' | 'none';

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
  /** 단어 칩 클릭 시 상단 토스트에 실제 포모르 변환어(예: О́се́йцас / О-сейцас) 표기 */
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
    label: '② 백해 해안 강화 ★',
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

/**
 * 1) 세션 엔진 캐시 (실패 경로 재시도 0ms)
 * - webSpeechDead: ru 보이스 부재 또는 1회 600ms 타임아웃/에러 시 세션 동안 즉시 Worker 직행
 * - dmitryDead: ru-RU-DmitryNeural 1회 실패 시 세션 동안 즉시 ru-RU-SvetlanaNeural 직행
 */
export const pomorEngineCache = {
  webSpeechDead: false,
  dmitryDead: false,
};

export function resetPomorEngineCache(): void {
  pomorEngineCache.webSpeechDead = false;
  pomorEngineCache.dmitryDead = false;
}

const POMOR_PREPOSITIONS = new Set(['о', 'по', 'во', 'со', 'до', 'от', 'про']);

/**
 * 강세 о 보호 & 최소대립쌍 예외 목록 (중간 하이픈 절대 금지)
 */
export const STRESSED_O_PROTECT = new Set([
  'белого',
  'моря',
  'море',
  'добрый',
  'смотрит',
  'долго',
  'просто',
  'очень',
  'лодка',
  'холодно',
  'студёно',
  'студьоно',
  'окна',
  'большого',
  'чтобы',
  'цобы',
  'штобы',
]);

/**
 * 비강세 о 정밀 1회 하이픈 오까니예 매핑 (Speech 전용 — 실제 귀로 오까니예 청취 유도)
 */
const POMOR_UNSTRESSED_O_HYPHEN_MAP: Record<string, string> = {
  порато: 'по-рато',
  молоком: 'мо-локом',
  молоко: 'мо-локо',
  дорогу: 'до-рогу',
  дорога: 'до-рога',
  горяций: 'го-ряций',
  горячий: 'го-рячий',
  спокойно: 'спо-койно',
  вокруг: 'во-круг',
  говорить: 'го-ворить',
  хорошо: 'хо-рошо',
  когды: 'ко-гды',
  когда: 'ко-гда',
  тогды: 'то-гды',
  тогда: 'то-гда',
  осейцас: 'о-сейцас',
  осейчас: 'о-сейчас',
};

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
 * Unicode-safe Cyrillic whole-word replacement (JS \b fails on Cyrillic).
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
 * 2) After any other Cyrillic consonant → ьо́ / ьо
 */
export function decomposeYoForPomor(word: string, stressed: boolean): string {
  let w = stripForbiddenAcuteOnYo(word);
  if (!/[ёЁ]/.test(w)) return w;

  const yoAfterSoftOrVowelLower = stressed ? 'йо\u0301' : 'йо';
  const yoAfterSoftOrVowelUpper = stressed ? 'Йо\u0301' : 'Йо';
  const yoAfterConsonantLower = stressed ? 'ьо\u0301' : 'ьо';
  const yoAfterConsonantUpper = stressed ? 'ЬО\u0301' : 'ЬО';

  w = w
    .replace(/^ё/, yoAfterSoftOrVowelLower)
    .replace(/^Ё/, yoAfterSoftOrVowelUpper);

  w = w
    .replace(
      /([аеёиоуыэюяАЕЁИОУЫЭЮЯ]\u0301?|[ьъЬЪ-])ё/g,
      `$1${yoAfterSoftOrVowelLower}`,
    )
    .replace(
      /([аеёиоуыэюяАЕЁИОУЫЭЮЯ]\u0301?|[ьъЬЪ-])Ё/g,
      `$1${yoAfterSoftOrVowelUpper}`,
    );

  w = w
    .replace(
      /([бвгджзйклмнпрстфхцчшщБВГДЖЗЙКЛМНПРСТФХЦЧШЩ])ё/g,
      `$1${yoAfterConsonantLower}`,
    )
    .replace(
      /([бвгджзйклмнпрстфхцчшщБВГДЖЗЙКЛМНПРСТФХЦЧШЩ])Ё/g,
      `$1${yoAfterConsonantUpper}`,
    );

  w = w
    .replace(/ё/g, yoAfterSoftOrVowelLower)
    .replace(/Ё/g, yoAfterSoftOrVowelUpper);

  w = w.replace(/ььо(\u0301?)/gi, 'ьйо$1');

  return stripForbiddenAcuteOnYo(w);
}

/**
 * Unicode-safe 초카니예 (ч → ц) 동기화 변환기:
 * - чтобы는 어색한 Цтобы 대신 Цобы(강화/극강) 또는 Штобы(기본)로 처리
 * - 그 외 ч/Ч → ц/Ц 변환
 */
function applyPomorChokanye(text: string, tier: PomorTier, preserveStressMark: boolean): string {
  const chtobyRepl =
    tier === 'basic'
      ? preserveStressMark
        ? 'што́бы'
        : 'штобы'
      : preserveStressMark
        ? 'цо́бы'
        : 'цобы';

  let out = replaceCyrillicWord(text, 'чтобы', chtobyRepl);
  out = out.replace(/ч/g, 'ц').replace(/Ч/g, 'Ц');
  return out;
}

/**
 * Apply consecutive о́-syllable hyphenation for Tier 3 Display ONLY on non-protected words:
 * - Any word in STRESSED_O_PROTECT (Белого, моря, море, студёно/студьоно, окна, чтобы/цобы 등) is NEVER hyphenated!
 * - Single-о́ words (пьйо́т, идьо́т, йо́лка) are NEVER hyphenated.
 */
function hyphenateConsecutiveStressedOForDisplay(word: string): string {
  const cleanCore = word.toLowerCase().replace(/[\u0301-]/g, '');
  if (STRESSED_O_PROTECT.has(cleanCore)) {
    return word.replace(/-/g, '');
  }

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
    w = w.replace(/(о\u0301)([бвгджзйклмнпрстфхцчшщ])(-о\u0301т)/gi, '$1-$2$3');
    w = w.replace(
      /(о\u0301-[бвгджзйклмнпрстфхцчшщ]{1,2}о\u0301)([бвгджзйклмнпрстфхцчшщ][аяеиуюы])(-т[ау])/gi,
      '$1-$2$3',
    );
  }
  return w.replace(/--+/g, '-');
}

/**
 * [V1.05] 포모르 Speech 전용 정밀 변환기 (Display ↔ Speech 완전 분리):
 * 1) TTS 전송 직전 모든 U+0301 결합 강세 부호 100% 제거
 * 2) 초카니예(ч → ц) 동기화 (чтобы → цобы/штобы)
 * 3) 강세 о 보호 목록(Белого, моря, море, добрый, смотрит, долго, просто, очень, лодка, холодно, студёно, окна, большого, чтобы/цобы) 하이픈 절대 금지
 * 4) 비강세 о 위치에만 정밀 1회 하이픈 삽입 (по-рато, мо-локом, до-рогу, го-ряций, спо-койно, во-круг, го-ворить, хо-рошо, ко-гды, то-гды, о-сейцас)
 */
export function buildPomorSafeSpeech(
  displayText: string,
  tier: PomorTier,
  chokanyeOn: boolean,
): string {
  if (!displayText) return '';

  // 1) TTS 오파싱/무시 유발 U+0301 100% 제거
  let s = displayText.replace(/\u0301/g, '');

  // 2) 초카니예 (ч → ц) 동기화 (чтобы → цобы/штобы)
  if (chokanyeOn) {
    s = applyPomorChokanye(s, tier, false);
  } else {
    // 초카니예 OFF라도 чтобы → штобы (자연스러운 북부 발음 유지, 하이픈 금지)
    s = replaceCyrillicWord(s, 'чтобы', 'штобы');
  }

  // 3) 백해 해안 강화 / 극강: ё 분해 (U+0301 없이 깔끔한 йо/ьо로 분해해 пьёт→пьйот, идёт→идьот 보장)
  if (tier === 'enhanced' || tier === 'ultra') {
    s = s.replace(/[А-Яа-яЁё-]+/g, (word) => {
      const clean = word.toLowerCase().replace(/-/g, '');
      if (STRESSED_O_PROTECT.has(clean)) {
        return word.replace(/-/g, '');
      }
      return decomposeYoForPomor(word, false);
    });
  }

  // 4) 단어별 강세 о 보호 + 비강세 о 정밀 1회 하이픈 적용
  const postpositionRe = /-(то|от|та|ту)$/i;
  s = s.replace(/[А-Яа-яЁё-]+/g, (word) => {
    const postMatch = word.match(postpositionRe);
    const postSuffix = postMatch ? postMatch[0] : '';
    const stemRaw = postSuffix ? word.slice(0, -postSuffix.length) : word;
    const cleanFull = word.toLowerCase().replace(/-/g, '');
    const cleanStem = stemRaw.toLowerCase().replace(/-/g, '');

    // 강세 о 보호 & 최소대립쌍 예외는 중간 하이픈 전면 제거
    if (STRESSED_O_PROTECT.has(cleanFull) || STRESSED_O_PROTECT.has(cleanStem)) {
      return `${stemRaw.replace(/-/g, '')}${postSuffix}`;
    }

    // 정밀 비강세 о 1회 하이픈 사전 매칭
    if (POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanStem]) {
      const mapped = POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanStem];
      const cased = preserveCyrillicCase(stemRaw, mapped);
      return `${cased}${postSuffix}`;
    }

    // Display 극강에서 들어갔을 수 있는 과도한 다중 하이픈 제거 (후치사 하이픈만 보존)
    return `${stemRaw.replace(/-/g, '')}${postSuffix}`;
  });

  // 최종 안전 보증: U+0301 0건
  return s.replace(/\u0301/g, '');
}

/**
 * [V1.05] 포모르 전용 3단계 Display(о́ 표기) ↔ Speech(무강세부호 + 정밀 비강세 о 하이픈) 통합 엔진
 * - chokanyeOn: 기본값은 tier !== 'basic' (기본 OFF, 백해 해안 강화/포모르 극강 ON)
 */
export function transformPomorOkanyeStressedV105(
  rawText: string,
  tier: PomorTier,
  forcedStressOn: boolean,
  chokanyeOn: boolean = tier !== 'basic',
): { display: string; speech: string } {
  if (!rawText) return { display: '', speech: '' };

  let text = stripForbiddenAcuteOnYo(rawText);

  // 1) 공통 자음·철자 치환 (что→што́, конечно→ко́не́шно́, чтобы→цо́бы/што́бы)
  text = replaceCyrillicWord(text, 'что', forcedStressOn ? 'што́' : 'што');
  if (chokanyeOn) {
    text = replaceCyrillicWord(
      text,
      'чтобы',
      tier === 'basic'
        ? forcedStressOn
          ? 'што́бы'
          : 'штобы'
        : forcedStressOn
          ? 'цо́бы'
          : 'цобы',
    );
  }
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
    text = replaceCyrillicWord(text, 'когда', forcedStressOn ? 'ко́гды' : 'когды');
    text = replaceCyrillicWord(text, 'тогда', forcedStressOn ? 'то́гды' : 'тогды');
    text = replaceCyrillicWord(text, 'говорить', 'ба́ять');
    text = replaceCyrillicWord(text, 'говорит', 'ба́ет');
    text = replaceCyrillicWord(text, 'говорю', 'ба́ю');
    text = replaceCyrillicWord(
      text,
      'спасибо',
      forcedStressOn ? 'по́ра́то́ благо́да́рствуем' : 'порато благодарствуем',
    );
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
    text = replaceCyrillicWord(text, 'когда', forcedStressOn ? 'ко́гды' : 'когды');
    text = replaceCyrillicWord(text, 'тогда', forcedStressOn ? 'то́гды' : 'тогды');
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
    text = text.replace(/ться(?=$|[^\p{L}\u0301])/giu, 'тса');
    text = text.replace(/тся(?=$|[^\p{L}\u0301])/giu, 'тса');
  }

  // 3) 초카니예 (ч → ц) Display 동기화 (chokanyeOn 시 Display·Speech 양쪽 반영)
  if (chokanyeOn) {
    text = applyPomorChokanye(text, tier, forcedStressOn);
  }

  // 4) 핵심 명사 후치사(-то́, -о́т, -та, -ту) 부착 (보호 목록 море는 하이픈 없이 유지)
  if (tier === 'basic') {
    let basicPostApplied = false;
    text = text.replace(
      /(^|[^\p{L}\u0301])(молоко|слово|батон|хлеб)(?=$|[^\p{L}\u0301])/giu,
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
        /(^|[^\p{L}\u0301])(молоко|слово)(?=$|[^\p{L}\u0301])/giu,
        (_m, p: string, n: string) => `${p}${n}${forcedStressOn ? '-то́' : '-то'}`,
      );
  }

  // 5) [⚡ 매핑강세강화] Display에 v1.00 규격 о́ 강세 표기 주입
  //    - у окна́ 이중 강세(о́кна́) 오타 차단!
  //    - 강세 о 보호 목록(Белого, студёно, окна 등) 하이픈 금지!
  let display = text;
  if (forcedStressOn) {
    display = display.replace(/[А-Яа-яЁё\u0301-]+/g, (word) => {
      const cleanLower = word.toLowerCase().replace(/\u0301/g, '');
      const cleanCore = cleanLower.replace(/-/g, '');

      // 최소대립쌍 'окна' 이중 강세(о́кна́) 원천 차단 → 원형(окна́ / окна) 보존
      if (cleanCore === 'окна') {
        return word.replace(/([оО])\u0301/g, '$1').replace(/-/g, '');
      }

      // ① 아르한겔스크 기본: 단독 전치사는 제외
      if (tier === 'basic' && POMOR_PREPOSITIONS.has(cleanLower)) {
        return stripForbiddenAcuteOnYo(word);
      }

      // 이미 \u0301가 붙어있지 않은 모든 о/О에 \u0301 주입 (ё/Ё는 제외)
      let w = stripForbiddenAcuteOnYo(word).replace(/([оО])(?!\u0301)/g, '$1\u0301');

      // ③ 🔥 포모르 극강: ё 분해 + 비보호 단어만 연속 о́ 하이픈
      if (tier === 'ultra') {
        w = decomposeYoForPomor(w, true);
        w = hyphenateConsecutiveStressedOForDisplay(w);
      }

      return stripForbiddenAcuteOnYo(w);
    });
  } else if (tier === 'ultra') {
    display = display.replace(/[А-Яа-яЁё-]+/g, (word) => {
      const cleanCore = word.toLowerCase().replace(/-/g, '');
      if (STRESSED_O_PROTECT.has(cleanCore)) {
        return word.replace(/-/g, '');
      }
      return decomposeYoForPomor(word, false);
    });
  }

  display = stripForbiddenAcuteOnYo(display);

  // 6) ③ Speech 완전 분리 생성: U+0301 100% 제거 + 비강세 о 정밀 1회 하이픈 + 강세 보호 + 초카니예
  const speech = buildPomorSafeSpeech(display, tier, chokanyeOn);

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
// 초고속 포모르 신떼사이즈 오디오 엔진 (세션 캐시 + 4.5초 타임아웃 + 220자 청크 + Lookahead Prefetch + HTMLAudio preservesPitch=false)
// ============================================================================

let pomorSynthGenId = 0;
let activeFastAudioEl: HTMLAudioElement | null = null;
let activeFastBlobUrl: string | null = null;
let activeSynthAbortCtrl: AbortController | null = null;
let activeSynthCancelResolver: (() => void) | null = null;

const WORKER_FETCH_HARD_TIMEOUT_MS = 4500;
const WEB_SPEECH_MAX_PROBE_MS = 600;

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined') {
      window.setTimeout(resolve, ms);
    } else {
      setTimeout(resolve, ms);
    }
  });
}

/**
 * Legacy no-op export kept for backwards compatibility (HTMLAudioElement needs no AudioContext decode).
 */
export function unlockPomorAudioContext(): void {
  // HTMLAudioElement lightweight playback requires no AudioContext decoding.
}

/**
 * 재생 중지 시 speechSynthesis.cancel() + HTMLAudioElement.pause() + AbortController 동시 정리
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

  if (activeFastAudioEl) {
    const audio = activeFastAudioEl;
    activeFastAudioEl = null;
    try {
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignore
    }
  }

  if (activeFastBlobUrl) {
    const url = activeFastBlobUrl;
    activeFastBlobUrl = null;
    try {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    } catch {
      // ignore
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * [V1.05] 220자 단위 마침표(. ! ?) 경계 청크 병합 (1~2청크 고속 발화)
 */
export function splitPomorChunks220(rawText: string, maxChars = 220): string[] {
  const clean = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
  const chunks: string[] = [];
  let buf = '';

  for (const sent of sentences) {
    const trimmed = sent.trim();
    if (!trimmed) continue;

    if (trimmed.length > maxChars) {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      const words = trimmed.split(/\s+/).filter(Boolean);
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
    } else if ((buf ? `${buf} ${trimmed}` : trimmed).length <= maxChars) {
      buf = buf ? `${buf} ${trimmed}` : trimmed;
    } else {
      if (buf) chunks.push(buf);
      buf = trimmed;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

// Keep alias for any existing imports
export const splitPomorSynthesisChunks = splitPomorChunks220;

function findRussianSpeechVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  return (
    voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ru')) ?? null
  );
}

/**
 * 최대 600ms 내 ru 보이스 탐색 (부재 시 즉시 null 반환 → webSpeechDead=true 캐싱)
 */
async function probeRussianVoiceFast(timeoutMs = WEB_SPEECH_MAX_PROBE_MS): Promise<SpeechSynthesisVoice | null> {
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
 * Web Speech 1회 시도 (최대 600ms onstart 워치독 — 실패 시 세션 동안 webSpeechDead = true 고정)
 */
async function speakSingleWebSpeechChunkFast(
  chunkText: string,
  ruVoice: SpeechSynthesisVoice,
  pitch: number,
  rate: number,
  myGen: number,
  onStarted?: () => void,
): Promise<'ok' | 'aborted' | 'dead'> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return 'dead';
  if (pomorSynthGenId !== myGen) return 'aborted';

  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) {
    try {
      synth.cancel();
    } catch {
      // ignore
    }
    await delayMs(40);
    if (pomorSynthGenId !== myGen) return 'aborted';
  }

  return new Promise<'ok' | 'aborted' | 'dead'>((resolve) => {
    let settled = false;
    let started = false;

    const finish = (status: 'ok' | 'aborted' | 'dead') => {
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

    // 최대 600ms 내 onstart 미도달 시 즉시 webSpeechDead = true 고정하고 Worker 직행
    const startWatchdog = window.setTimeout(() => {
      if (!started && !settled) {
        try {
          synth.cancel();
        } catch {
          // ignore
        }
        finish('dead');
      }
    }, WEB_SPEECH_MAX_PROBE_MS);

    const endGuardTimer = window.setTimeout(() => {
      finish(started ? 'ok' : 'dead');
    }, 15000);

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
      finish('dead');
    };

    try {
      synth.speak(utter);
    } catch {
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      finish('dead');
    }
  });
}

/**
 * [V1.05] 4.5초 하드 타임아웃 Edge TTS Worker Fetch
 * - dmitryDead === true면 Dmitry 재시도 없이 즉시 ru-RU-SvetlanaNeural 직행
 * - 전송 직전 U+0301 100% 제거 보장
 */
export async function fetchPomorWorkerAudio(
  workerUrl: string,
  rawText: string,
  signal?: AbortSignal,
): Promise<{ blobUrl: string; voiceUsed: string }> {
  const cleanText = rawText.replace(/\u0301/g, '').replace(/\s+/g, ' ').trim();
  if (!cleanText) throw new Error('EMPTY_POMOR_CHUNK');

  const voices = pomorEngineCache.dmitryDead
    ? ['ru-RU-SvetlanaNeural']
    : ['ru-RU-DmitryNeural', 'ru-RU-SvetlanaNeural'];

  for (const voice of voices) {
    if (signal?.aborted) throw new Error('ABORTED');

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), WORKER_FETCH_HARD_TIMEOUT_MS);
    const onExternalAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(workerUrl, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, voice }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);

      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || contentType.includes('application/json') || contentType.includes('text/')) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      if (blob.size < 100) {
        throw new Error(`EMPTY_AUDIO (${blob.size}B)`);
      }
      return { blobUrl: URL.createObjectURL(blob), voiceUsed: voice };
    } catch {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
      if (signal?.aborted) throw new Error('ABORTED');
      if (voice === 'ru-RU-DmitryNeural') {
        pomorEngineCache.dmitryDead = true;
      }
    }
  }
  throw new Error('ALL_VOICES_FAILED');
}

/**
 * [V1.05] 초고속 포모르 저음 신떼사이즈 재생
 * - 220자 청크 병합 + 백그라운드 Lookahead Prefetch (문장 간 공백 < 150ms)
 * - HTMLAudioElement + preservesPitch=false + playbackRate(0.88 / 0.84 / 0.80) — 디코딩 지연 0ms
 */
export async function playPomorFastSynthesis(
  speechText: string,
  tier: PomorTier,
  workerUrl: string,
  signal: AbortSignal,
  rateMultiplier = 1.0,
  meta?: {
    chipLabel?: string;
    onStatusNotice?: (msg: string) => void;
    onRouteSelected?: (route: PomorSynthRoute) => void;
  },
): Promise<{ ok: boolean; route: PomorSynthRoute; aborted: boolean }> {
  const basePitchRate = tier === 'basic' ? 0.88 : tier === 'enhanced' ? 0.84 : 0.80;
  const effectiveRate = Math.max(
    0.72,
    Math.min(1.0, Number((basePitchRate * rateMultiplier).toFixed(2))),
  );
  const chunks = splitPomorChunks220(speechText, 220);
  if (chunks.length === 0) {
    return { ok: false, route: 'none', aborted: false };
  }

  let nextPromise: Promise<{ blobUrl: string; voiceUsed: string }> = fetchPomorWorkerAudio(
    workerUrl,
    chunks[0],
    signal,
  );
  // Prevent unhandled rejections if user aborts while prefetch is in-flight
  nextPromise.catch(() => undefined);

  let chosenRoute: PomorSynthRoute = 'htmlaudio_dmitry';
  let announced = false;

  for (let i = 0; i < chunks.length; i++) {
    if (signal.aborted) {
      return { ok: false, route: chosenRoute, aborted: true };
    }

    let current: { blobUrl: string; voiceUsed: string };
    try {
      current = await nextPromise;
    } catch {
      if (signal.aborted) {
        return { ok: false, route: chosenRoute, aborted: true };
      }
      meta?.onStatusNotice?.('⚠️ N42 포모르 TTS 일시 지연 (4.5초 타임아웃 보호)');
      return { ok: false, route: 'none', aborted: false };
    }

    if (signal.aborted) {
      try {
        URL.revokeObjectURL(current.blobUrl);
      } catch {
        // ignore
      }
      return { ok: false, route: chosenRoute, aborted: true };
    }

    // 청크 i 재생 직전 청크 i+1 백그라운드 선행 프리페치 개시 (문장 간 공백 < 150ms)
    if (i + 1 < chunks.length) {
      nextPromise = fetchPomorWorkerAudio(workerUrl, chunks[i + 1], signal);
      nextPromise.catch(() => undefined);
    }

    const isDmitry = current.voiceUsed.toLowerCase().includes('dmitry');
    chosenRoute = isDmitry ? 'htmlaudio_dmitry' : 'htmlaudio_svetlana';
    const voiceShort = isDmitry ? 'Dmitry' : 'Svetlana';

    if (!announced) {
      announced = true;
      meta?.onRouteSelected?.(chosenRoute);
      const notice = meta?.chipLabel
        ? `🎛️ ${meta.chipLabel} → Synth TTS (${voiceShort} · Pitch/Rate ${effectiveRate.toFixed(2)}x)`
        : `🎛️ 신떼사이즈 고속저음 (${voiceShort} · Pitch/Rate ${effectiveRate.toFixed(2)}x)`;
      meta?.onStatusNotice?.(notice);
    }

    await new Promise<void>((resolve) => {
      if (signal.aborted) {
        try {
          URL.revokeObjectURL(current.blobUrl);
        } catch {
          // ignore
        }
        resolve();
        return;
      }

      const audio = new Audio(current.blobUrl);
      const pitchAudio = audio as HTMLAudioElement & {
        preservesPitch?: boolean;
        mozPreservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
      };
      const applyBassProfile = () => {
        pitchAudio.preservesPitch = false;
        pitchAudio.mozPreservesPitch = false;
        pitchAudio.webkitPreservesPitch = false;
        audio.playbackRate = effectiveRate;
      };
      applyBassProfile();
      audio.onplaying = applyBassProfile;

      activeFastAudioEl = audio;
      activeFastBlobUrl = current.blobUrl;

      let done = false;
      const cleanup = () => {
        if (done) return;
        done = true;
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        signal.removeEventListener('abort', cleanup);
        try {
          audio.pause();
        } catch {
          // ignore
        }
        if (activeFastAudioEl === audio) activeFastAudioEl = null;
        if (activeFastBlobUrl === current.blobUrl) activeFastBlobUrl = null;
        try {
          URL.revokeObjectURL(current.blobUrl);
        } catch {
          // ignore
        }
        if (activeSynthCancelResolver === cleanup) {
          activeSynthCancelResolver = null;
        }
        resolve();
      };

      activeSynthCancelResolver = cleanup;
      signal.addEventListener('abort', cleanup, { once: true });
      audio.onended = cleanup;
      audio.onerror = cleanup;
      audio.play().catch(cleanup);
    });
  }

  return {
    ok: !signal.aborted,
    route: chosenRoute,
    aborted: signal.aborted,
  };
}

/**
 * [V1.05] 포모르(N42) 통합 고속 신떼사이즈 진입점:
 * 1) webSpeechDead === false일 때만 ru 보이스 존재 확인(최대 600ms) 후 1회 시도
 *    - ru 보이스 부재 / 600ms 무응답 / 에러 시 webSpeechDead = true 세션 캐시 고정
 * 2) 즉시 playPomorFastSynthesis (4.5초 타임아웃 + 220자 청크 + Lookahead Prefetch + HTMLAudio preservesPitch=false)
 */
export async function speakPomorSynthesisV105(
  speechText: string,
  options: PomorSynthSpeakOptions,
): Promise<PomorSynthSpeakResult> {
  cancelPomorSynthesis();
  const myGen = pomorSynthGenId;

  // 전송 직전 U+0301 안전 제거
  const clean = (speechText || '').replace(/\u0301/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) {
    return { ok: false, route: 'none', aborted: false };
  }

  const params = POMOR_TIER_SYNTH_PARAMS[options.tier] ?? POMOR_TIER_SYNTH_PARAMS.enhanced;
  const rateMultiplier = options.rateMultiplier ?? 1.0;
  const effectiveWebSpeechRate = Math.max(
    0.65,
    Math.min(1.15, Number((params.rate * rateMultiplier).toFixed(2))),
  );
  const activeWorkerUrl = options.workerUrl?.trim() || resolveWorkerUrl();

  // [1순위] 세션 캐시가 살아있을 때만 Web Speech 1회(최대 600ms) 탐색 및 시도
  if (!pomorEngineCache.webSpeechDead) {
    const ruVoice = await probeRussianVoiceFast(WEB_SPEECH_MAX_PROBE_MS);
    if (pomorSynthGenId !== myGen) {
      return { ok: false, route: 'none', aborted: true };
    }

    if (!ruVoice) {
      pomorEngineCache.webSpeechDead = true;
    } else {
      const wsChunks = splitPomorChunks220(clean, 220);
      let wsFailed = false;
      let wsAnnounced = false;

      for (const chunk of wsChunks) {
        if (pomorSynthGenId !== myGen) {
          return { ok: false, route: 'web_speech', aborted: true };
        }
        const status = await speakSingleWebSpeechChunkFast(
          chunk,
          ruVoice,
          params.pitch,
          effectiveWebSpeechRate,
          myGen,
          () => {
            if (!wsAnnounced) {
              wsAnnounced = true;
              options.onRouteSelected?.('web_speech');
              const notice = options.chipLabel
                ? `🎛️ ${options.chipLabel} → Synth TTS (Web Speech ru-RU · Pitch ${params.pitch.toFixed(2)} · Rate ${effectiveWebSpeechRate.toFixed(2)})`
                : `🎛️ 신떼사이즈 (Web Speech ru-RU · Pitch ${params.pitch.toFixed(2)} · Rate ${effectiveWebSpeechRate.toFixed(2)})`;
              options.onStatusNotice?.(notice);
            }
          },
        );
        if (status === 'aborted') {
          return { ok: false, route: 'web_speech', aborted: true };
        }
        if (status === 'dead') {
          pomorEngineCache.webSpeechDead = true;
          wsFailed = true;
          break;
        }
      }

      if (!wsFailed) {
        return { ok: true, route: 'web_speech', aborted: false };
      }
    }
  }

  if (pomorSynthGenId !== myGen) {
    return { ok: false, route: 'none', aborted: true };
  }

  // [2순위] 초고속 HTMLAudio 저음 합성 (디코딩 0ms + 4.5초 타임아웃 + 220자 프리페치)
  const abortCtrl = new AbortController();
  activeSynthAbortCtrl = abortCtrl;
  try {
    return await playPomorFastSynthesis(
      clean,
      options.tier,
      activeWorkerUrl,
      abortCtrl.signal,
      rateMultiplier,
      {
        chipLabel: options.chipLabel,
        onStatusNotice: options.onStatusNotice,
        onRouteSelected: options.onRouteSelected,
      },
    );
  } finally {
    if (activeSynthAbortCtrl === abortCtrl) {
      activeSynthAbortCtrl = null;
    }
  }
}

export function speakPomorSynthesis(
  speechText: string,
  tier: PomorTier,
  rateMultiplier = 1.0,
): void {
  void speakPomorSynthesisV105(speechText, { tier, rateMultiplier });
}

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
