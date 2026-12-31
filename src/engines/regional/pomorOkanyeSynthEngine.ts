// MDSMEDICINE · 쥐룡기어 V1.05
// 포모르 사투리(N42 / engineId: N43) 전용 초고속 저음 신떼사이즈 & 음운 엔진:
// 1) ru-RU-SvetlanaNeural 0ms 즉시 직행 (DmitryNeural·Web Speech 대기 루프 제거)
// 2) 문장 단위 140자 안전 청크 + 12초(12000ms) 타임아웃 + 300ms 후 1회 자동 재시도
// 3) 프리페치 에러 격리(.catch(() => null) + 실패 시 Fresh Fetch 즉시 복구) + 200ms 자연 문장 간격
// 4) HTMLAudioElement(preservesPitch=false + playbackRate 0.88 / 0.84 / 0.82) 즉시 저음 합성 + Blob URL 전수 정리
// 5) Display(о́ 강세 표기 · у окна́ 이중강세 차단 · идёт 원형 유지) ↔ Speech(U+0301 제거 단 у окна́ 단독 예외 + 비강세 о 정밀 하이픈 + 강세 о 보호 목록)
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
    rate: 0.88,
  },
  enhanced: {
    tier: 'enhanced',
    label: '② 백해 해안 강화 ★',
    lang: 'ru-RU',
    pitch: 0.84,
    rate: 0.84,
    formantHz: 112,
  },
  ultra: {
    tier: 'ultra',
    label: '③ 🔥 포모르 극강',
    lang: 'ru-RU',
    pitch: 0.82,
    rate: 0.82,
    formantHz: 106,
  },
};

/**
 * 세션 엔진 캐시 (호환성 유지 — 신떼사이즈 경로는 즉시 ru-RU-SvetlanaNeural 직행)
 */
export const pomorEngineCache = {
  webSpeechDead: true,
  dmitryDead: true,
};

export function resetPomorEngineCache(): void {
  pomorEngineCache.webSpeechDead = true;
  pomorEngineCache.dmitryDead = true;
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
  'студёное',
  'окна',
  'большого',
  'чтобы',
  'цобы',
  'штобы',
  'идёт',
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

/**
 * [V1.05] TTS 전송 전 U+0301 강세 기호 정규화:
 * - 모든 단어의 결합 강세 부호(U+0301)를 100% 제거하되,
 * - SvetlanaNeural이 복수형 [우 오́크나]로 오독하는 'у окна' 패턴에 한해
 *   단수 생격 강세 'у окна́' (U+0301 단독 예외)를 유지합니다.
 */
export function normalizePomorSpeechStress(text: string): string {
  const trimmed = (text || '').trim();
  if (/^[оО]кна\u0301$/u.test(trimmed)) {
    return trimmed;
  }
  const stripped = (text || '').replace(/\u0301/g, '');
  return stripped.replace(
    /(^|[^\p{L}])([уУ])(\s+)([оО]кна)(?=$|[^\p{L}])/gu,
    '$1$2$3$4\u0301',
  );
}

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
 * [V1.05] 안전한 ё 처리:
 * - 자음 뒤 ё (идёт, студёно, тёплый, ещё 등)는 절대로 йо/ьо로 쪼개지 않고 원형 ё 유지!
 *   (идёт → идйот / идьот 치환 전면 제거 — [이드-욧] 부자연스러운 분절 원천 차단)
 * - 어두/모음 뒤/ь·ъ 직후 ё (пьёт, ёлка 등)만 필요 시 보존/처리
 */
export function decomposeYoForPomor(word: string, _stressed: boolean): string {
  return stripForbiddenAcuteOnYo(word);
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
 * - Any word in STRESSED_O_PROTECT (Белого, моря, море, студёно, окна, чтобы/цобы, идёт 등) is NEVER hyphenated!
 * - Single-о́ words are NEVER hyphenated.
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
 * 1) TTS 전송 직전 모든 단어의 U+0301 제거 — 단, 'у окна́' (단수 생격 오강세 방지) 단독 예외 유지
 * 2) 초카니예(ч → ц) 동기화 (чтобы → цобы/штобы)
 * 3) идёт 원형 100% 보존 (идёт → идйот/идьот 치환 없음)
 * 4) 강세 о 보호 목록(Белого, моря, море, добрый, смотрит, долго, просто, очень, лодка, холодно, студёно, окна, большого, чтобы/цобы) 하이픈 절대 금지
 * 5) 비강세 о 위치에만 정밀 1회 하이픈 삽입 (по-рато, мо-локом, до-рогу, го-ряций, спо-койно, во-круг, го-ворить, хо-рошо, ко-гды, то-гды, о-сейцас)
 */
export function buildPomorSafeSpeech(
  displayText: string,
  tier: PomorTier,
  chokanyeOn: boolean,
): string {
  if (!displayText) return '';

  // 1) U+0301 선행 제거 (최종 단계에서 'у окна́' 단독 예외 복원)
  let s = displayText.replace(/\u0301/g, '');

  // 2) 초카니예 (ч → ц) 동기화 (чтобы → цобы/штобы)
  if (chokanyeOn) {
    s = applyPomorChokanye(s, tier, false);
  } else {
    // 초카니예 OFF라도 чтобы → штобы (자연스러운 북부 발음 유지, 하이픈 금지)
    s = replaceCyrillicWord(s, 'чтобы', 'штобы');
  }

  // 3) 단어별 강세 о 보호 + 비강세 о 정밀 1회 하이픈 적용 (идёт·студёно 원형 ё 그대로 보존)
  const postpositionRe = /-(то|от|та|ту)$/i;
  s = s.replace(/[А-Яа-яЁё-]+/g, (word) => {
    const cleanFull = word.toLowerCase().replace(/-/g, '');

    // 강세 о 보호 & 최소대립쌍 예외는 중간 하이픈 전면 제거 (전체 단어 기준)
    if (STRESSED_O_PROTECT.has(cleanFull)) {
      return word.replace(/-/g, '');
    }

    // 정밀 비강세 о 1회 하이픈 사전 우선 매칭 (ultra 표기 'по-ра-то'가 후치사 '-то'로 오인되어 'пора-то'가 되지 않도록 전체 단어 우선 검사)
    if (POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanFull]) {
      return preserveCyrillicCase(word, POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanFull]);
    }

    const postMatch = word.match(postpositionRe);
    const postSuffix = postMatch ? postMatch[0] : '';
    const stemRaw = postSuffix ? word.slice(0, -postSuffix.length) : word;
    const cleanStem = stemRaw.toLowerCase().replace(/-/g, '');

    // 강세 о 보호 어간 + 후치사
    if (STRESSED_O_PROTECT.has(cleanStem)) {
      return `${stemRaw.replace(/-/g, '')}${postSuffix}`;
    }

    // 정밀 비강세 о 1회 하이픈 사전 매칭 (후치사 결합형: молоко-то → мо-локо-то)
    if (POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanStem]) {
      const mapped = POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanStem];
      const cased = preserveCyrillicCase(stemRaw, mapped);
      return `${cased}${postSuffix}`;
    }

    // Display 극강에서 들어갔을 수 있는 과도한 다중 하이픈 제거 (후치사 하이픈만 보존)
    return `${stemRaw.replace(/-/g, '')}${postSuffix}`;
  });

  // 4) 최종 안전 보증: 다른 단어 U+0301 0건, 'у окна́' 단독 예외 유지
  return normalizePomorSpeechStress(s);
}

/**
 * [V1.05] 포모르 전용 3단계 Display(о́ 표기) ↔ Speech(у окна́ 단독 강세 예외 + 정밀 비강세 о 하이픈) 통합 엔진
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
    text = replaceCyrillicWord(text, 'холодное', forcedStressOn ? 'студёно́е' : 'студёное');
    text = replaceCyrillicWord(text, 'холодно', forcedStressOn ? 'студёно́' : 'студёно');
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
  //    - идёт 원형 유지 (ё 분해 금지)!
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

      // ③ 🔥 포모르 극강: 비보호 단어만 연속 о́ 하이픈 (идёт·студёно 원형 ё 유지)
      if (tier === 'ultra') {
        w = hyphenateConsecutiveStressedOForDisplay(w);
      }

      return stripForbiddenAcuteOnYo(w);
    });
  }

  display = stripForbiddenAcuteOnYo(display);

  // 6) ③ Speech 완전 분리 생성: U+0301 제거(у окна́ 단독 예외) + 비강세 о 정밀 하이픈 + 강세 보호 + 초카니예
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
// 초고속 포모르 신떼사이즈 오디오 엔진
// - ru-RU-SvetlanaNeural 0ms 즉시 직행 (DmitryNeural / Web Speech 대기 제거)
// - 문장 단위 최대 140자 안전 청크 + 12000ms(12초) 타임아웃 + 300ms 후 1회 자동 재시도
// - 프리페치 에러 격리(.catch(() => null) → 실패 시 Fresh Fetch 즉시 복구) + 200ms 자연 간격
// - HTMLAudioElement(preservesPitch=false + playbackRate 0.88 / 0.84 / 0.82) + Blob URL 전수 정리
// ============================================================================

let pomorSynthGenId = 0;
let activeFastAudioEl: HTMLAudioElement | null = null;
const activeTrackedBlobUrls = new Set<string>();
let activeSynthAbortCtrl: AbortController | null = null;
let activeSynthCancelResolver: (() => void) | null = null;

export const WORKER_FETCH_HARD_TIMEOUT_MS = 12000;
export const WORKER_FETCH_RETRY_DELAY_MS = 300;
export const POMOR_INTER_CHUNK_PAUSE_MS = 200;
export const POMOR_SVETLANA_VOICE = 'ru-RU-SvetlanaNeural';

function registerTrackedBlobUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob);
  activeTrackedBlobUrls.add(url);
  return url;
}

function revokeTrackedBlobUrl(url: string | null | undefined): void {
  if (!url) return;
  activeTrackedBlobUrls.delete(url);
  try {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  } catch {
    // ignore
  }
}

function revokeAllTrackedBlobUrls(): void {
  const urls = Array.from(activeTrackedBlobUrls);
  activeTrackedBlobUrls.clear();
  for (const url of urls) {
    try {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    } catch {
      // ignore
    }
  }
}

function delayAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0 || signal?.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Legacy no-op export kept for backwards compatibility (HTMLAudioElement needs no AudioContext decode).
 */
export function unlockPomorAudioContext(): void {
  // HTMLAudioElement lightweight playback requires no AudioContext decoding.
}

/**
 * 재생 중지 시 현재 HTMLAudioElement 정지 + AbortController.abort() + 생성된 Blob URL 전수 revokeObjectURL 정리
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

  revokeAllTrackedBlobUrls();

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * [V1.05] 문장 경계(. ! ?) 기준 안전 청크 분할 (기본 최대 140자 — 엣지 모드와 동일한 안정 크기)
 * - 3~5번 문장이 240자 한 덩어리로 묶이지 않도록 100~140자 단위로 분할
 */
export function splitPomorChunks140(rawText: string, maxChars = 140): string[] {
  const clean = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
  const chunks: string[] = [];
  let buf = '';

  const pushOversizedSentence = (sent: string) => {
    // 쉼표·세미콜론·대시 절 경계 우선 분할 후 공백 분할
    const clauses = sent.match(/[^,;:—]+[,;:—]*/g) || [sent];
    let cBuf = '';
    for (const clause of clauses) {
      const ct = clause.trim();
      if (!ct) continue;
      if (ct.length > maxChars) {
        if (cBuf) {
          chunks.push(cBuf);
          cBuf = '';
        }
        const words = ct.split(/\s+/).filter(Boolean);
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
      } else if ((cBuf ? `${cBuf} ${ct}` : ct).length <= maxChars) {
        cBuf = cBuf ? `${cBuf} ${ct}` : ct;
      } else {
        if (cBuf) chunks.push(cBuf);
        cBuf = ct;
      }
    }
    if (cBuf) chunks.push(cBuf);
  };

  for (const sent of sentences) {
    const trimmed = sent.trim();
    if (!trimmed) continue;

    if (trimmed.length > maxChars) {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      pushOversizedSentence(trimmed);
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

// 호환성 별칭 유지 (기본 140자 안전 분할)
export const splitPomorChunks220 = splitPomorChunks140;
export const splitPomorSynthesisChunks = splitPomorChunks140;

/**
 * [V1.05] ru-RU-SvetlanaNeural 0ms 즉시 직행 Worker Fetch
 * - DmitryNeural·Web Speech 대기 루프 완전 제거
 * - 12000ms(12초) AbortController 타임아웃 + 실패 시 300ms 후 최대 1회 자동 재시도
 * - 전송 직전 normalizePomorSpeechStress 적용 (다른 단어 U+0301 제거, 'у окна́' 단독 예외 유지)
 */
export async function fetchPomorWorkerAudio(
  workerUrl: string,
  rawText: string,
  signal?: AbortSignal,
): Promise<{ blobUrl: string; voiceUsed: string }> {
  const cleanText = normalizePomorSpeechStress(rawText).replace(/\s+/g, ' ').trim();
  if (!cleanText) throw new Error('EMPTY_POMOR_CHUNK');

  const maxAttempts = 2; // 최초 1회 + 300ms 대기 후 최대 1회 자동 재시도
  let lastError: unknown = new Error('SVETLANA_FETCH_FAILED');

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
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
        body: JSON.stringify({ text: cleanText, voice: POMOR_SVETLANA_VOICE }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);

      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || contentType.includes('application/json') || contentType.includes('text/')) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      if (signal?.aborted) {
        throw new Error('ABORTED');
      }
      if (blob.size < 100) {
        throw new Error(`EMPTY_AUDIO (${blob.size}B)`);
      }
      return {
        blobUrl: registerTrackedBlobUrl(blob),
        voiceUsed: POMOR_SVETLANA_VOICE,
      };
    } catch (err) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
      if (signal?.aborted) throw new Error('ABORTED');
      lastError = err;
      if (attempt + 1 < maxAttempts) {
        await delayAbortable(WORKER_FETCH_RETRY_DELAY_MS, signal);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('SVETLANA_FETCH_FAILED');
}

/**
 * [V1.05] 초고속 포모르 저음 신떼사이즈 재생
 * - 140자 문장 단위 분할 + ru-RU-SvetlanaNeural 0ms 직행
 * - 프리페치 에러 격리(.catch(() => null)): 프리페치 실패 시 에러 중단 없이 즉시 Fresh Fetch(12초 + 1회 재시도) 실행
 * - 연속 문장 간격 200ms (1.800s 강제 지연 없음)
 * - HTMLAudioElement + preservesPitch=false + playbackRate(basic 0.88 / enhanced 0.84 / ultra 0.82)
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
  const basePitchRate = tier === 'basic' ? 0.88 : tier === 'enhanced' ? 0.84 : 0.82;
  const effectiveRate = Math.max(
    0.72,
    Math.min(1.0, Number((basePitchRate * rateMultiplier).toFixed(2))),
  );
  const chunks = splitPomorChunks140(speechText, 140);
  if (chunks.length === 0) {
    return { ok: false, route: 'none', aborted: false };
  }

  let nextPromise: Promise<{ blobUrl: string; voiceUsed: string } | null> =
    fetchPomorWorkerAudio(workerUrl, chunks[0], signal).catch(() => null);

  const chosenRoute: PomorSynthRoute = 'htmlaudio_svetlana';
  let announced = false;

  for (let i = 0; i < chunks.length; i++) {
    if (signal.aborted) {
      return { ok: false, route: chosenRoute, aborted: true };
    }

    // 프리페치 결과 수신 (에러는 null로 격리되어 Stale Rejection 절대 발생 안 함)
    let current = await nextPromise;

    if (signal.aborted) {
      revokeTrackedBlobUrl(current?.blobUrl);
      return { ok: false, route: chosenRoute, aborted: true };
    }

    // 프리페치가 null(실패)이면 중단하지 않고 그 자리에서 즉시 Fresh Fetch(12초 타임아웃 + 1회 재시도) 실행
    if (!current) {
      try {
        current = await fetchPomorWorkerAudio(workerUrl, chunks[i], signal);
      } catch {
        if (signal.aborted) {
          return { ok: false, route: chosenRoute, aborted: true };
        }
        meta?.onStatusNotice?.('⚠️ N42 포모르 TTS 일시 네트워크 지연 (재시도 완료 후 중단)');
        return { ok: false, route: 'none', aborted: false };
      }
    }

    if (signal.aborted) {
      revokeTrackedBlobUrl(current.blobUrl);
      return { ok: false, route: chosenRoute, aborted: true };
    }

    // 청크 i 재생 직전 청크 i+1 백그라운드 프리페치 개시 (에러 격리: .catch(() => null))
    if (i + 1 < chunks.length) {
      nextPromise = fetchPomorWorkerAudio(workerUrl, chunks[i + 1], signal).catch(() => null);
    }

    if (!announced) {
      announced = true;
      meta?.onRouteSelected?.(chosenRoute);
      const notice = meta?.chipLabel
        ? `🎛️ ${meta.chipLabel} → Synth TTS (Svetlana · Pitch/Rate ${effectiveRate.toFixed(2)}x)`
        : `🎛️ 신떼사이즈 고속저음 (Svetlana · Pitch/Rate ${effectiveRate.toFixed(2)}x)`;
      meta?.onStatusNotice?.(notice);
    }

    const currentBlobUrl = current.blobUrl;

    await new Promise<void>((resolve) => {
      if (signal.aborted) {
        revokeTrackedBlobUrl(currentBlobUrl);
        resolve();
        return;
      }

      const audio = new Audio(currentBlobUrl);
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
        revokeTrackedBlobUrl(currentBlobUrl);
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

    // 연속 문장 사이 자연스러운 200ms 간격 (1.800s 강제 지연 금지)
    if (i + 1 < chunks.length && !signal.aborted) {
      await delayAbortable(POMOR_INTER_CHUNK_PAUSE_MS, signal);
    }
  }

  return {
    ok: !signal.aborted,
    route: chosenRoute,
    aborted: signal.aborted,
  };
}

/**
 * [V1.05] 포모르(N42) 통합 고속 신떼사이즈 진입점:
 * - DmitryNeural / Web Speech 대기 루프 완전 제거 → ru-RU-SvetlanaNeural 0ms 즉시 직행
 * - 문장 단위 140자 안전 청크 + 12초 타임아웃 + 1회 재시도 + 프리페치 에러 격리(Fresh Fetch 복구) + 200ms 간격
 */
export async function speakPomorSynthesisV105(
  speechText: string,
  options: PomorSynthSpeakOptions,
): Promise<PomorSynthSpeakResult> {
  cancelPomorSynthesis();
  const myGen = pomorSynthGenId;

  // 전송 직전 U+0301 정규화 (모든 단어 제거, 단 'у окна́' 단독 예외 유지)
  const clean = normalizePomorSpeechStress(speechText).replace(/\s+/g, ' ').trim();
  if (!clean) {
    return { ok: false, route: 'none', aborted: false };
  }

  const rateMultiplier = options.rateMultiplier ?? 1.0;
  const activeWorkerUrl = options.workerUrl?.trim() || resolveWorkerUrl();

  if (pomorSynthGenId !== myGen) {
    return { ok: false, route: 'none', aborted: true };
  }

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
