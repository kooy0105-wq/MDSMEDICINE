// MDSMEDICINE · 쥐룡기어 V1.05
// 포모르 사투리(N42 / engineId: N43) 전용 ❄️ 완전 오까니예(uk-UA 정밀 매핑) + 초고속 저음 신떼사이즈 엔진:
// 1) ❄️ 완전 오까니예 ON (기본값 ON):
//    - 신떼사이즈 ON: 1순위 uk-UA-OstapNeural (0.94x / 0.90x / 0.86x, preservesPitch=false),
//                     실패 시 2순위 uk-UA-PolinaNeural (0.88x / 0.84x / 0.82x, preservesPitch=false) 자동 폴백
//    - 엣지(신떼사이즈 OFF): uk-UA-OstapNeural (0.95x, 기본) / 화자 토글 uk-UA-PolinaNeural (0.95x)
//    - 5단 정밀 필터 toPomorPureOkanyeSpeech: 생격(-ого→ово/-его→єво), г→ґ([ɡ] 보호), ё 분해, 경/연모음(ы→и, ж/ш/ц 보호, и→і, е→є, э→е)
// 2) ❄️ 완전 오까니예 OFF: 기존 ru-RU-SvetlanaNeural (0.88x / 0.84x / 0.82x / 0.95x) 경로 100% 보존
// 3) 문장 단위 100~140자 안전 청크 + 12초(12000ms) 타임아웃 + 300ms 후 1회 자동 재시도
// 4) 프리페치 에러 격리(.catch(() => null) + 실패 시 Fresh Fetch 즉시 복구) + 200ms 자연 문장 간격 + Blob URL 전수 정리
// ※ 타 48개 블록 및 G09(B07) 상트페테르부르크 사투리와 100% 독립 격리

import { resolveWorkerUrl } from '../../engine/edgeAudioService';

export type PomorTier = 'basic' | 'enhanced' | 'ultra';
export type PomorEngine = 'uk' | 'bg' | 'ru';

export type PomorSynthRoute =
  | 'web_speech'
  | 'htmlaudio_ostap'
  | 'htmlaudio_polina'
  | 'htmlaudio_borislav'
  | 'htmlaudio_kalina'
  | 'htmlaudio_dmitry'
  | 'htmlaudio_svetlana'
  | 'none';

export interface PomorTierSynthParams {
  tier: PomorTier;
  label: string;
  lang: 'ru-RU';
  pitch: number;
  rate: number;
  ostapRate: number;
  polinaRate: number;
  borislavRate: number;
  kalinaRate: number;
  formantHz?: number;
}

export interface PomorPureOkanyeVoiceConfig {
  voice: string;
  playbackRate: number;
  preservesPitch: boolean;
}

export interface PomorSynthSpeakOptions {
  tier: PomorTier;
  rateMultiplier?: number;
  workerUrl?: string;
  /** 3종 엔진 선택 ('uk' | 'bg' | 'ru') — 지정 시 pureOkanye보다 우선 */
  engine?: PomorEngine;
  /** ❄️ 완전 오까니예 ON(uk-UA Ostap→Polina) / OFF(ru-RU Svetlana) — 기본값 true */
  pureOkanye?: boolean;
  /** 여성 화자 우선 여부 (uk: Polina, bg: Kalina, 기본 false: Ostap / Borislav) */
  useFemale?: boolean;
  /** 단어 칩 클릭 시 상단 토스트에 실제 포모르 변환어(예: О́сейцас / Осєйцас) 표기 */
  chipLabel?: string;
  onStatusNotice?: (msg: string) => void;
  onRouteSelected?: (route: PomorSynthRoute) => void;
}

export interface PomorSynthSpeakResult {
  ok: boolean;
  route: PomorSynthRoute;
  aborted: boolean;
}

export const POMOR_UK_OSTAP_VOICE = 'uk-UA-OstapNeural';
export const POMOR_UK_POLINA_VOICE = 'uk-UA-PolinaNeural';
export const POMOR_BG_BORISLAV_VOICE = 'bg-BG-BorislavNeural';
export const POMOR_BG_KALINA_VOICE = 'bg-BG-KalinaNeural';
export const POMOR_SVETLANA_VOICE = 'ru-RU-SvetlanaNeural';

export function resolvePomorEngine(flags?: {
  pomorEngine?: PomorEngine;
  pomorPureOkanyeEnabled?: boolean;
}): PomorEngine {
  if (flags?.pomorEngine === 'uk' || flags?.pomorEngine === 'bg' || flags?.pomorEngine === 'ru') {
    return flags.pomorEngine;
  }
  return (flags?.pomorPureOkanyeEnabled ?? true) ? 'uk' : 'ru';
}

export const POMOR_TIER_SYNTH_PARAMS: Record<PomorTier, PomorTierSynthParams> = {
  basic: {
    tier: 'basic',
    label: '① 아르한겔스크 기본',
    lang: 'ru-RU',
    pitch: 0.88,
    rate: 0.88,
    ostapRate: 0.94,
    polinaRate: 0.88,
    borislavRate: 0.94,
    kalinaRate: 0.88,
  },
  enhanced: {
    tier: 'enhanced',
    label: '② 백해 해안 강화 ★',
    lang: 'ru-RU',
    pitch: 0.84,
    rate: 0.84,
    ostapRate: 0.90,
    polinaRate: 0.84,
    borislavRate: 0.90,
    kalinaRate: 0.84,
    formantHz: 112,
  },
  ultra: {
    tier: 'ultra',
    label: '③ 🔥 포모르 극강',
    lang: 'ru-RU',
    pitch: 0.82,
    rate: 0.82,
    ostapRate: 0.86,
    polinaRate: 0.82,
    borislavRate: 0.86,
    kalinaRate: 0.82,
    formantHz: 106,
  },
};

/**
 * [V1.05] N42 포모르 완전 오까니예(uk-UA) 화자 & 신떼사이즈 배속 설정
 * - !useFemale (1순위): uk-UA-OstapNeural (신떼사이즈 0.94 / 0.90 / 0.86, 엣지 0.95)
 * - useFemale (2순위): uk-UA-PolinaNeural (신떼사이즈 0.88 / 0.84 / 0.82, 엣지 0.95)
 */
export function getPomorPureOkanyeVoiceConfig(
  tier: PomorTier,
  synthOn: boolean,
  useFemale = false,
): PomorPureOkanyeVoiceConfig {
  if (!useFemale) {
    const rate = synthOn
      ? tier === 'basic'
        ? 0.94
        : tier === 'enhanced'
          ? 0.90
          : 0.86
      : 0.95;
    return {
      voice: POMOR_UK_OSTAP_VOICE,
      playbackRate: rate,
      preservesPitch: !synthOn,
    };
  }
  const rate = synthOn
    ? tier === 'basic'
      ? 0.88
      : tier === 'enhanced'
        ? 0.84
        : 0.82
    : 0.95;
  return {
    voice: POMOR_UK_POLINA_VOICE,
    playbackRate: rate,
    preservesPitch: !synthOn,
  };
}

/**
 * [V1.05] N42 포모르 불가리아(bg-BG) 엣지/신떼사이즈 화자 & 배속 설정
 * - !useFemale (기본, 남성): bg-BG-BorislavNeural (신떼사이즈 0.94 / 0.90 / 0.86, 엣지 0.95)
 * - useFemale (여성): bg-BG-KalinaNeural (신떼사이즈 0.88 / 0.84 / 0.82, 엣지 0.95)
 */
export function getPomorBulgarianVoiceConfig(
  tier: PomorTier,
  synthOn: boolean,
  useFemale = false,
): PomorPureOkanyeVoiceConfig {
  if (!useFemale) {
    const rate = synthOn
      ? tier === 'basic'
        ? 0.94
        : tier === 'enhanced'
          ? 0.90
          : 0.86
      : 0.95;
    return {
      voice: POMOR_BG_BORISLAV_VOICE,
      playbackRate: rate,
      preservesPitch: !synthOn,
    };
  }
  const rate = synthOn
    ? tier === 'basic'
      ? 0.88
      : tier === 'enhanced'
        ? 0.84
        : 0.82
    : 0.95;
  return {
    voice: POMOR_BG_KALINA_VOICE,
    playbackRate: rate,
    preservesPitch: !synthOn,
  };
}

/**
 * [V1.05] N42 포모르 3종 엔진(uk / bg / ru) 통합 화자 & 배속 해석기
 */
export function getPomorVoiceConfigForEngine(
  engine: PomorEngine,
  tier: PomorTier,
  synthOn: boolean,
  useFemale = false,
): PomorPureOkanyeVoiceConfig {
  if (engine === 'bg') {
    return getPomorBulgarianVoiceConfig(tier, synthOn, useFemale);
  }
  if (engine === 'uk') {
    return getPomorPureOkanyeVoiceConfig(tier, synthOn, useFemale);
  }
  const rate = synthOn
    ? tier === 'basic'
      ? 0.88
      : tier === 'enhanced'
        ? 0.84
        : 0.82
    : 0.95;
  return {
    voice: synthOn
      ? POMOR_SVETLANA_VOICE
      : useFemale
        ? 'ru-RU-DmitryNeural'
        : POMOR_SVETLANA_VOICE,
    playbackRate: rate,
    preservesPitch: !synthOn,
  };
}

/**
 * 세션 엔진 캐시 (호환성 유지)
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
 * 강세 о 보호 & 최소대립쌍 예외 목록 (완전 오까니예 OFF ru-RU 경로 전용 하이픈 금지)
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
 * 비강세 о 정밀 1회 하이픈 오까니예 매핑 (완전 오까니예 OFF · ru-RU Speech 전용)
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
 * [V1.05] ru-RU(완전 오까니예 OFF) TTS 전송 전 U+0301 강세 기호 정규화:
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
 * 호환성 유지용 헬퍼 (Display에서 자음 뒤 ё 원형 유지)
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
 * [V1.05] N42 포모르 전용 러시아어 -> uk-UA 100% 완전 오까니예 5단 정밀 음운 변환기 (순서 엄수)
 * - 아까니예([아]) 100% 차단, 우크라이나 г→[ɦ] 누수, -ого→[охо] 오독, ё 깨짐 0% 차단
 * - JS \b의 키릴 문자 미매칭 결함을 Unicode 문자 경계((^|[^\p{L}]) / (?=$|[^\p{L}]))로 완전 보정
 */
export function toPomorPureOkanyeSpeech(pomorDisplayText: string): string {
  if (!pomorDisplayText) return '';

  // 1) U+0301 결합 강세 기호 제거 (후치사 하이픈 -от/-то/-та/-ту는 유지)
  let s = pomorDisplayText.replace(/\u0301/g, '');

  // 2) 러시아어 생격 -ого / -его 선행 치환 ([охо] 오독 방지)
  s = s
    .replace(/(^|[^\p{L}])(его)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'Е' ? 'Єво' : 'єво'}`;
    })
    .replace(/(^|[^\p{L}])(сегодня)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'С' ? 'Сєводня' : 'сєводня'}`;
    })
    .replace(/ого(?=$|[^\p{L}])/giu, (m) => (m[0] === 'О' ? 'ОВО' : 'ово'))
    .replace(/([жшцчщЖШЦЧЩ])его(?=$|[^\p{L}])/giu, '$1ево')
    .replace(/его(?=$|[^\p{L}])/giu, 'єво');

  // 3) 러시아어 파열음 г [ɡ] 보호 (어말 무성화 예외 + 나머지 모든 г/Г -> ґ/Ґ)
  s = s
    .replace(/(^|[^\p{L}])(вокруг)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'В' ? 'Вокрук' : 'вокрук'}`;
    })
    .replace(/(^|[^\p{L}])(снег)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'С' ? 'Снєк' : 'снєк'}`;
    })
    .replace(/(^|[^\p{L}])(друг)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'Д' ? 'Друк' : 'друк'}`;
    })
    .replace(/(^|[^\p{L}])(берег)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'Б' ? 'Бєрєк' : 'бєрєк'}`;
    })
    .replace(/мягк/giu, (m) => (m[0] === 'М' ? 'Мяхк' : 'мяхк'))
    .replace(/г/g, 'ґ')
    .replace(/Г/g, 'Ґ');

  // 4) ё 정밀 분해:
  //   - 순음(п, б, в, м, ф) + ьё -> ійо (пьёт -> пійот, бьёт -> бійот, вьёт -> війот: [삐욧] 자연 연음)
  //   - 그 외 ьё -> ьо, ъё -> йо, 어두/모음 뒤 ё -> йо, 치경음·일반 자음 뒤 ё -> ьо (студьоно, ідьот)
  s = s
    .replace(/([пбвмфПБВМФ])ьё/g, '$1ійо')
    .replace(/([пбвмфПБВМФ])ьЁ/g, '$1іЙо')
    .replace(/([пбвмфПБВМФ])Ьё/g, '$1ійо')
    .replace(/([пбвмфПБВМФ])ЬЁ/g, '$1іЙо')
    .replace(/ьё/g, 'ьо')
    .replace(/ьЁ/g, 'ьО')
    .replace(/Ьё/g, 'Ьо')
    .replace(/ЬЁ/g, 'ЬО')
    .replace(/ъё/g, 'йо')
    .replace(/ъЁ/g, 'Йо')
    .replace(/Ъё/g, 'йо')
    .replace(/ЪЁ/g, 'Йо')
    .replace(/(^|[^\p{L}]|[аеёиоуыэюяАЕЁИОУЫЭЮЯєіЄІ])ё/gu, '$1йо')
    .replace(/(^|[^\p{L}]|[аеёиоуыэюяАЕЁИОУЫЭЮЯєіЄІ])Ё/gu, '$1Йо')
    .replace(/ё/g, 'ьо')
    .replace(/Ё/g, 'Ьо');

  // 5) 러시아어 경/연모음 정밀 매핑 (ы->и, 경자음 ж/ш/ц 뒤 и 유지, ж/ш/ц/ч/щ 뒤 е 유지, 그 외 и->і, е->є, э->е + 어말 вєк->век)
  // 주의: 5단계에서 ы->и 변환된 'и'가 이어지는 и->і에서 다시 і로 바뀌지 않도록 임시 토큰으로 보호!
  s = s
    .replace(/ы/g, '__Y_LOWER__')
    .replace(/Ы/g, '__Y_UPPER__');

  // 경자음(ж, ш, ц) 뒤 원래 и 보호 후 나머지 원래 и -> і
  s = s
    .replace(/([жшцЖШЦ])и/g, '$1__HARD_I__')
    .replace(/и/g, 'і')
    .replace(/И/g, 'І')
    .replace(/__HARD_I__/g, 'и')
    .replace(/__Y_LOWER__/g, 'и')
    .replace(/__Y_UPPER__/g, 'И');

  // 경자음(ж, ш, ц) + ч/щ 뒤 е 유지 후 나머지 е -> є, э -> е + 어말 вєк -> век 잔향 차단
  s = s
    .replace(/([жшцчщЖШЦЧЩ])е/g, '$1__HARD_E__')
    .replace(/е/g, 'є')
    .replace(/Е/g, 'Є')
    .replace(/__HARD_E__/g, 'е')
    .replace(/э/g, 'е')
    .replace(/Э/g, 'Е')
    .replace(/([вВ])єк(?=$|[^\p{L}])/gu, '$1ек')
    .replace(/([вВ])ЄК(?=$|[^\p{L}])/gu, '$1ЕК');

  // 6) 단독 1글자 러시아어 전치사 с/к 알파벳 오독([에스]/[까]) 방지: Speech 전용 뒤 단어 밀착 결합
  s = s
    .replace(/(^|[\s(«„"'\-])([сС])\s+([а-яёіїєґА-ЯЁІЇЄҐ])/g, '$1$2$3')
    .replace(/(^|[\s(«„"'\-])([кК])\s+([а-яёіїєґА-ЯЁІЇЄҐ])/g, '$1$2$3');

  return s;
}

export interface PomorBulgarianOptions {
  /** bg-BG 형용사 어말 -ий(Добрий·старий·северний) 강세 쏠림 완화 (-ий → -и) */
  softenBgAdjectiveEnding?: boolean;
}

/**
 * [V1.05] 어떤 낯선 러시아어/포모르 문장이 와도 100% 정확히 처리하는
 * 🇧🇬 불가리아(bg-BG) TTS 전용 8단계 범용 오까니예 + 파열음 г [ɡ] + 자연 연음 음운 변환기
 * - JS \b의 키릴 문자 미매칭 결함을 Unicode 문자 경계((^|[^\p{L}]) / (?=$|[^\p{L}]))로 완전 보정
 * - 잔여 미세버그 완치: softenBgAdjectiveEnding(-ий→-и), баско 앞 자음 연음화 방지, у окна→у-окна 리듬 보정
 */
export function toPomorBulgarianSpeechUniversal(
  pomorDisplayText: string,
  options?: PomorBulgarianOptions,
): string {
  if (!pomorDisplayText) return '';

  // 1) 결합 강세 기호(U+0301) 제거 (후치사 하이픈 -от/-то/-та/-ту 유지)
  let s = pomorDisplayText.replace(/\u0301/g, '');

  // 2) щ -> шч 전역 치환 (불가리아어 [шт] 오독 원천 차단)
  s = s.replace(/щ/g, 'шч').replace(/Щ/g, 'Шч');

  // 3) 생격 -ого / -его & сегодня 선행 치환 (Unicode 키릴 단어 경계)
  s = s
    .replace(/(^|[^\p{L}])(его)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'Е' ? 'Йево' : 'йево'}`;
    })
    .replace(/(^|[^\p{L}])(сегодня)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'С' ? 'Севодня' : 'севодня'}`;
    })
    .replace(/ого(?=$|[^\p{L}])/giu, (m) => (m[0] === 'О' ? 'ОВО' : 'ово'))
    .replace(/([аеёиоуыэюяАЕЁИОУЫЭЮЯ])его(?=$|[^\p{L}])/gu, '$1йево')
    .replace(/([аеёиоуыэюяАЕЁИОУЫЭЮЯ])ЕГО(?=$|[^\p{L}])/gu, '$1ЙЕВО')
    .replace(/его(?=$|[^\p{L}])/gu, 'ево')
    .replace(/ЕГО(?=$|[^\p{L}])/gu, 'ЕВО');

  // 4) 러시아어 경음부호 ъ 안전 처리 (불가리아어 모음 [어] 오독 방지)
  s = s
    .replace(/[ъЪ]ё/g, 'йо')
    .replace(/[ъЪ]Ё/g, 'Йо')
    .replace(/[ъЪ]е/g, 'йе')
    .replace(/[ъЪ]Е/g, 'Йе')
    .replace(/[ъЪ]я/g, 'я')
    .replace(/[ъЪ]Я/g, 'Я')
    .replace(/[ъЪ]ю/g, 'ю')
    .replace(/[ъЪ]Ю/g, 'Ю')
    .replace(/[ъЪ]/g, '');

  // 5) ё 범용 분해 (치찰음 ж/ш/ч 뒤 -> о, 어두/모음 뒤 -> йо, ьё/일반 자음 뒤 -> ьо)
  s = s
    .replace(/([жшчЖШЧ])ё/g, '$1о')
    .replace(/([жшчЖШЧ])Ё/g, '$1О')
    .replace(/(^|[^\p{L}]|[аеёиоуыэюяАЕЁИОУЫЭЮЯ])ё/gu, '$1йо')
    .replace(/(^|[^\p{L}]|[аеёиоуыэюяАЕЁИОУЫЭЮЯ])Ё/gu, '$1Йо')
    .replace(/[ьЬ]ё/g, 'ьо')
    .replace(/[ьЬ]Ё/g, 'ьо')
    .replace(/ё/g, 'ьо')
    .replace(/Ё/g, 'Ьо');

  // 6) 어두 · 모음 · ь 뒤 е -> йе 보정 (чистое->чистойе, дует->дуйет, кацаетса->кацайетса, если->йесли, семье->семйе)
  s = s
    .replace(/[ьЬ]е/g, 'йе')
    .replace(/[ьЬ]Е/g, 'Йе')
    .replace(/(?<=^|[^\p{L}]|[аеиоуыэюяАЕИОУЫЭЮЯ])е/gu, 'йе')
    .replace(/(?<=^|[^\p{L}]|[аеиоуыэюяАЕИОУЫЭЮЯ])Е/gu, 'Йе');

  // 7) ы -> и, э -> е 치환 + ьо를 제외한 모든 ь 제거
  s = s
    .replace(/ы/g, 'и')
    .replace(/Ы/g, 'И')
    .replace(/э/g, 'е')
    .replace(/Э/g, 'Е')
    .replace(/ь(?![оО])/g, '')
    .replace(/Ь(?![оО])/g, '');

  // 8) 어말 г 무성화 예외 + 단독 전치사 к 밀착 + bg-BG 미세 보정(у окна→у-окна, баско 연음 꺾임 방지, -ий 강세 완화)
  s = s
    .replace(/(^|[^\p{L}])(вокруг)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'В' ? 'Вокрук' : 'вокрук'}`;
    })
    .replace(/(^|[^\p{L}])(снег)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'С' ? 'Снек' : 'снек'}`;
    })
    .replace(/(^|[^\p{L}])(друг)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'Д' ? 'Друк' : 'друк'}`;
    })
    .replace(/(^|[^\p{L}])(берег)(?=$|[^\p{L}])/giu, (_m, p: string, w: string) => {
      return `${p}${w[0] === 'Б' ? 'Берек' : 'берек'}`;
    })
    .replace(/мягк/giu, (m) => (m[0] === 'М' ? 'Мяхк' : 'мяхк'))
    .replace(/(^|[\s(«„"'\-])([кК])\s+([а-яёА-ЯЁ])/gu, '$1$2$3')
    // bg-BG 미세 보정 A: у окна → у-окна 리듬 보정 (단수 생격 강세·호흡 밀착)
    .replace(/(^|[^\p{L}])([уУ])\s+(окна)(?=$|[^\p{L}])/giu, '$1$2-$3')
    // bg-BG 미세 보정 B: 앞 단어 끝 자음/모음에서 баско가 [뱌스꼬]로 연음화되어 꺾이는 현상 방지 (미세 구두점 경계 분리)
    .replace(/([\p{L}])\s+(баско)(?=$|[^\p{L}])/giu, '$1, $2');

  // bg-BG 미세 보정 C (옵션): 형용사 어말 -ий 강세 쏠림 완화 (Добрий→Добри, старий→стари, северний→северни)
  if (options?.softenBgAdjectiveEnding) {
    s = s
      .replace(/(?<=[\p{L}]{2,})ий(?=$|[^\p{L}])/gu, 'и')
      .replace(/(?<=[\p{L}]{2,})ИЙ(?=$|[^\p{L}])/gu, 'И');
  }

  return s;
}

/**
 * [V1.05] 완전 오까니예 OFF (ru-RU-SvetlanaNeural) 전용 Speech 정밀 변환기
 */
export function buildPomorSafeSpeech(
  displayText: string,
  tier: PomorTier,
  chokanyeOn: boolean,
): string {
  if (!displayText) return '';

  let s = displayText.replace(/\u0301/g, '');

  if (chokanyeOn) {
    s = applyPomorChokanye(s, tier, false);
  } else {
    s = replaceCyrillicWord(s, 'чтобы', 'штобы');
  }

  const postpositionRe = /-(то|от|та|ту)$/i;
  s = s.replace(/[А-Яа-яЁё-]+/g, (word) => {
    const cleanFull = word.toLowerCase().replace(/-/g, '');

    if (STRESSED_O_PROTECT.has(cleanFull)) {
      return word.replace(/-/g, '');
    }

    if (POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanFull]) {
      return preserveCyrillicCase(word, POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanFull]);
    }

    const postMatch = word.match(postpositionRe);
    const postSuffix = postMatch ? postMatch[0] : '';
    const stemRaw = postSuffix ? word.slice(0, -postSuffix.length) : word;
    const cleanStem = stemRaw.toLowerCase().replace(/-/g, '');

    if (STRESSED_O_PROTECT.has(cleanStem)) {
      return `${stemRaw.replace(/-/g, '')}${postSuffix}`;
    }

    if (POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanStem]) {
      const mapped = POMOR_UNSTRESSED_O_HYPHEN_MAP[cleanStem];
      const cased = preserveCyrillicCase(stemRaw, mapped);
      return `${cased}${postSuffix}`;
    }

    return `${stemRaw.replace(/-/g, '')}${postSuffix}`;
  });

  return normalizePomorSpeechStress(s);
}

/**
 * [V1.05] 포모르 전용 3단계 Display(러시아 정서법 기반 о́ 강세 표기 · 1단어 2중 강세 금지)
 * ↔ Speech(완전 오까니예 ON: uk-UA 5단 정밀 필터 / OFF: ru-RU 안전 발화문) 통합 엔진
 * - ① 아르한겔스크 기본: 표준 어휘 + порато · баско · штобы · -тса (초카니예 OFF)
 * - ② 백해 해안 강화 ★: Осейцас · Когды · Тогды · баять · Цобы · цай-от (초카니예 ON)
 * - ③ 🔥 포모르 극강: 강화 + студёно · баско да гоже + 연쇄 후치사(цай-от · молоком-то · дорогу-ту · море-то · лодка-та)
 */
export function transformPomorOkanyeStressedV105(
  rawText: string,
  tier: PomorTier,
  forcedStressOn: boolean,
  chokanyeOn: boolean = tier !== 'basic',
  pureOkanyeOrEngine: boolean | PomorEngine = true,
  bgOptions?: PomorBulgarianOptions,
): { display: string; speech: string } {
  if (!rawText) return { display: '', speech: '' };
  const engine: PomorEngine =
    typeof pureOkanyeOrEngine === 'string'
      ? pureOkanyeOrEngine
      : pureOkanyeOrEngine
        ? 'uk'
        : 'ru';

  let text = stripForbiddenAcuteOnYo(rawText);

  // 1) 공통 자음·철자 치환 (что→што, чтобы→цобы/штобы, -ться/-тся→-тса)
  text = replaceCyrillicWord(text, 'что', 'што');
  if (chokanyeOn && tier !== 'basic') {
    text = replaceCyrillicWord(text, 'чтобы', 'цобы');
  } else {
    text = replaceCyrillicWord(text, 'чтобы', 'штобы');
  }
  if (tier === 'ultra') {
    text = replaceCyrillicWord(text, 'конечно', 'конечно, небось');
  } else {
    text = replaceCyrillicWord(text, 'конечно', 'конешно');
  }
  // 재귀어미 -ться / -тся → -тса (3단계 공통 포모르 북부 발음)
  text = text.replace(/ться(?=$|[^\p{L}\u0301])/giu, 'тса');
  text = text.replace(/тся(?=$|[^\p{L}\u0301])/giu, 'тса');

  // 2) 3단계 포모르 어휘 치환
  if (tier === 'basic') {
    text = replaceCyrillicWord(text, 'очень', 'порато');
    text = replaceCyrillicWord(text, 'хорошо', 'баско');
  } else if (tier === 'enhanced') {
    text = replaceCyrillicWord(text, 'очень', 'порато');
    text = replaceCyrillicWord(text, 'хорошо', 'порато баско');
    text = replaceCyrillicWord(text, 'сейчас', 'осейчас');
    text = replaceCyrillicWord(text, 'когда', 'когды');
    text = replaceCyrillicWord(text, 'тогда', 'тогды');
    text = replaceCyrillicWord(text, 'говорить', 'баять');
    text = replaceCyrillicWord(text, 'говорит', 'бает');
    text = replaceCyrillicWord(text, 'говорю', 'баю');
    text = replaceCyrillicWord(text, 'спасибо', 'порато благодарствуем');
  } else if (tier === 'ultra') {
    text = replaceCyrillicWord(text, 'очень', 'порато');
    text = replaceCyrillicWord(text, 'хорошо', 'порато баско да гоже');
    text = replaceCyrillicWord(text, 'сейчас', 'осейчас');
    text = replaceCyrillicWord(text, 'когда', 'когды');
    text = replaceCyrillicWord(text, 'тогда', 'тогды');
    text = replaceCyrillicWord(text, 'вчера', 'вечор');
    text = replaceCyrillicWord(text, 'недавно', 'намедни');
    text = replaceCyrillicWord(text, 'ладно', 'гоже');
    text = replaceCyrillicWord(text, 'метель', 'падера');
    text = replaceCyrillicWord(text, 'сияние', 'сполохи');
    text = replaceCyrillicWord(text, 'говорить', 'баять');
    text = replaceCyrillicWord(text, 'говорит', 'бает');
    text = replaceCyrillicWord(text, 'говорю', 'баю');
    text = replaceCyrillicWord(text, 'спасибо', 'порато благодарствуем');
    text = replaceCyrillicWord(text, 'знает', 'знат');
    text = replaceCyrillicWord(text, 'бывает', 'быват');
    text = replaceCyrillicWord(text, 'белая', 'бела');
    text = replaceCyrillicWord(text, 'красивая', 'баска');
    text = replaceCyrillicWord(text, 'холодное', 'студёное');
    text = replaceCyrillicWord(text, 'холодно', 'студёно');
  }

  // 3) 초카니예 (ч → ц) 동기화 (chokanyeOn 시 Display·Speech 양쪽 반영)
  if (chokanyeOn) {
    text = applyPomorChokanye(text, tier, false);
  }

  // 4) 단계별 북부 후치사 부착 (-от / -то / -та / -ту)
  // - basic: 표준 어휘 유지 (후치사 미부착)
  // - enhanced ★: цай-от (чай-от)
  // - ultra 🔥: 연쇄 후치사 (цай-от · молоком-то · молоко-то · дорогу-ту · море-то · лодка-та 등)
  if (tier === 'enhanced') {
    text = text.replace(
      /(^|[^\p{L}\u0301])(цай|чай)(?=$|[^\p{L}\u0301-])/giu,
      (_m, p: string, n: string) => `${p}${n}-от`,
    );
  } else if (tier === 'ultra') {
    text = text
      .replace(
        /(^|[^\p{L}\u0301])(цай|чай|голос)(?=$|[^\p{L}\u0301-])/giu,
        (_m, p: string, n: string) => `${p}${n}-от`,
      )
      .replace(
        /(^|[^\p{L}\u0301])(молоком|молоко|море|слово)(?=$|[^\p{L}\u0301-])/giu,
        (_m, p: string, n: string) => `${p}${n}-то`,
      )
      .replace(
        /(^|[^\p{L}\u0301])(дорогу|погоду|воду)(?=$|[^\p{L}\u0301-])/giu,
        (_m, p: string, n: string) => `${p}${n}-ту`,
      )
      .replace(
        /(^|[^\p{L}\u0301])(лодка|погода|вода)(?=$|[^\p{L}\u0301-])/giu,
        (_m, p: string, n: string) => `${p}${n}-та`,
      );
  }

  // 5) [⚡ 매핑강세강화] Display에 러시아 정서법 기반 о́ 강세 표기 주입 (1단어 2중 강세 금지!)
  let display = text;
  if (forcedStressOn) {
    display = display.replace(/[А-Яа-яЁё\u0301-]+/g, (word) => {
      const cleanLower = word.toLowerCase().replace(/\u0301/g, '');
      const cleanCore = cleanLower.replace(/-/g, '');

      // 최소대립쌍 'окна'는 о́ 이중강세 원천 차단 (단수 생격 окна́ 또는 원형 окна 유지)
      if (cleanCore === 'окна') {
        return word.replace(/([оО])\u0301/g, '$1');
      }

      // 단독 전치사 (о, по, во, со, до, от, про)는 원형 유지
      if (POMOR_PREPOSITIONS.has(cleanLower)) {
        return stripForbiddenAcuteOnYo(word);
      }

      // ё 포함 단어(идёт, пьёт, студёно)는 ё 자체가 제1강세이므로 추가 \u0301 주입 금지 (2중 강세 차단)
      if (/[ёЁ]/.test(word)) {
        return stripForbiddenAcuteOnYo(word);
      }

      // 이미 \u0301 강세가 찍혀 있는 단어는 2중 강세 금지
      if (word.includes('\u0301')) {
        return stripForbiddenAcuteOnYo(word);
      }

      // 후치사가 붙은 경우 어간과 후치사를 분리해 어간에 최대 1개만 о́ 표기
      const postMatch = word.match(/-(от|то|та|ту)$/i);
      const postSuffix = postMatch ? postMatch[0] : '';
      const stem = postSuffix ? word.slice(0, -postSuffix.length) : word;

      // 어간 첫 번째 о/О에 단 1회만 강세 표기 (1단어 2중 강세 절대 금지)
      if (/[оО]/.test(stem)) {
        const stressedStem = stem.replace(/([оО])/, '$1\u0301');
        return `${stressedStem}${postSuffix}`;
      }
      if (postSuffix && /[оО]/.test(postSuffix)) {
        return `${stem}${postSuffix.replace(/([оО])/, '$1\u0301')}`;
      }
      return word;
    });
  }

  display = stripForbiddenAcuteOnYo(display);

  // 6) ③ Speech 완전 분리 생성
  // - 🇧🇬 불가리아 (bg-BG): toPomorBulgarianSpeechUniversal 8단계 범용 필터 (파열음 г [ɡ] 100% + 완전 오까니예)
  // - 🇺🇦 우크라이나 (uk-UA): toPomorPureOkanyeSpeech 5단 정밀 필터 (Ostap/Polina 직송)
  // - 🇷🇺 러시아 (ru-RU): 기존 ru-RU-SvetlanaNeural 안전 발화문
  const speech =
    engine === 'bg'
      ? toPomorBulgarianSpeechUniversal(display, bgOptions)
      : engine === 'uk'
        ? toPomorPureOkanyeSpeech(display)
        : buildPomorSafeSpeech(display, tier, chokanyeOn);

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
// - ❄️ 완전 오까니예 ON: 1순위 uk-UA-OstapNeural (0.94/0.90/0.86) → 실패 시 2순위 uk-UA-PolinaNeural (0.88/0.84/0.82)
// - ❄️ 완전 오까니예 OFF: ru-RU-SvetlanaNeural (0.88/0.84/0.82) 0ms 직행
// - 문장 단위 최대 140자 안전 청크 + 12000ms(12초) 타임아웃 + 300ms 후 1회 자동 재시도
// - 프리페치 에러 격리(.catch(() => null) → 실패 시 Fresh Fetch 즉시 복구) + 200ms 자연 간격
// - HTMLAudioElement(preservesPitch=false) + Blob URL 전수 정리
// ============================================================================

let pomorSynthGenId = 0;
let activeFastAudioEl: HTMLAudioElement | null = null;
const activeTrackedBlobUrls = new Set<string>();
let activeSynthAbortCtrl: AbortController | null = null;
let activeSynthCancelResolver: (() => void) | null = null;

export const WORKER_FETCH_HARD_TIMEOUT_MS = 12000;
export const WORKER_FETCH_RETRY_DELAY_MS = 300;
export const POMOR_INTER_CHUNK_PAUSE_MS = 200;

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
 */
export function splitPomorChunks140(rawText: string, maxChars = 140): string[] {
  const clean = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
  const chunks: string[] = [];
  let buf = '';

  const pushOversizedSentence = (sent: string) => {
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

export const splitPomorChunks220 = splitPomorChunks140;
export const splitPomorSynthesisChunks = splitPomorChunks140;

async function fetchSinglePomorVoice(
  workerUrl: string,
  cleanText: string,
  voice: string,
  signal?: AbortSignal,
): Promise<{ blobUrl: string; voiceUsed: string }> {
  const maxAttempts = 2; // 최초 1회 + 300ms 대기 후 최대 1회 자동 재시도
  let lastError: unknown = new Error(`FETCH_FAILED_${voice}`);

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
      if (signal?.aborted) {
        throw new Error('ABORTED');
      }
      if (blob.size < 100) {
        throw new Error(`EMPTY_AUDIO (${blob.size}B)`);
      }
      return {
        blobUrl: registerTrackedBlobUrl(blob),
        voiceUsed: voice,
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

  throw lastError instanceof Error ? lastError : new Error(`FETCH_FAILED_${voice}`);
}

/**
 * [V1.05] 포모르 Worker Direct Fetch
 * - pureOkanye === true (기본값):
 *   1순위 uk-UA-OstapNeural (useFemale=true면 PolinaNeural 우선), 실패 시 2순위 uk-UA-PolinaNeural 자동 폴백
 * - pureOkanye === false:
 *   기존 ru-RU-SvetlanaNeural 0ms 즉시 직행 (у окна́ 단독 강세 예외 유지)
 * - 12000ms(12초) AbortController 타임아웃 + 실패 시 300ms 후 최대 1회 자동 재시도
 */
export async function fetchPomorWorkerAudio(
  workerUrl: string,
  rawText: string,
  signal?: AbortSignal,
  opts?: { engine?: PomorEngine; pureOkanye?: boolean; useFemale?: boolean },
): Promise<{ blobUrl: string; voiceUsed: string }> {
  const engine: PomorEngine =
    opts?.engine ?? ((opts?.pureOkanye ?? true) ? 'uk' : 'ru');
  const useFemale = opts?.useFemale ?? false;
  const cleanText =
    engine === 'ru'
      ? normalizePomorSpeechStress(rawText).replace(/\s+/g, ' ').trim()
      : (rawText || '').replace(/\u0301/g, '').replace(/\s+/g, ' ').trim();
  if (!cleanText) throw new Error('EMPTY_POMOR_CHUNK');

  const voiceQueue =
    engine === 'bg'
      ? useFemale
        ? [POMOR_BG_KALINA_VOICE, POMOR_BG_BORISLAV_VOICE]
        : [POMOR_BG_BORISLAV_VOICE, POMOR_BG_KALINA_VOICE]
      : engine === 'uk'
        ? useFemale
          ? [POMOR_UK_POLINA_VOICE, POMOR_UK_OSTAP_VOICE]
          : [POMOR_UK_OSTAP_VOICE, POMOR_UK_POLINA_VOICE]
        : [POMOR_SVETLANA_VOICE];

  let lastErr: unknown = new Error('POMOR_WORKER_FETCH_FAILED');
  for (const voice of voiceQueue) {
    if (signal?.aborted) throw new Error('ABORTED');
    try {
      return await fetchSinglePomorVoice(workerUrl, cleanText, voice, signal);
    } catch (err) {
      if (signal?.aborted) throw new Error('ABORTED');
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('POMOR_WORKER_FETCH_FAILED');
}

function resolveRateForVoice(tier: PomorTier, voiceUsed: string): number {
  if (voiceUsed === POMOR_BG_BORISLAV_VOICE) {
    return getPomorBulgarianVoiceConfig(tier, true, false).playbackRate;
  }
  if (voiceUsed === POMOR_BG_KALINA_VOICE) {
    return getPomorBulgarianVoiceConfig(tier, true, true).playbackRate;
  }
  if (voiceUsed === POMOR_UK_OSTAP_VOICE) {
    return getPomorPureOkanyeVoiceConfig(tier, true, false).playbackRate;
  }
  if (voiceUsed === POMOR_UK_POLINA_VOICE) {
    return getPomorPureOkanyeVoiceConfig(tier, true, true).playbackRate;
  }
  return tier === 'basic' ? 0.88 : tier === 'enhanced' ? 0.84 : 0.82;
}

function resolveRouteForVoice(voiceUsed: string): PomorSynthRoute {
  if (voiceUsed === POMOR_BG_BORISLAV_VOICE) return 'htmlaudio_borislav';
  if (voiceUsed === POMOR_BG_KALINA_VOICE) return 'htmlaudio_kalina';
  if (voiceUsed === POMOR_UK_OSTAP_VOICE) return 'htmlaudio_ostap';
  if (voiceUsed === POMOR_UK_POLINA_VOICE) return 'htmlaudio_polina';
  return 'htmlaudio_svetlana';
}

function resolveShortVoiceLabel(voiceUsed: string): string {
  if (voiceUsed === POMOR_BG_BORISLAV_VOICE) return 'Borislav';
  if (voiceUsed === POMOR_BG_KALINA_VOICE) return 'Kalina';
  if (voiceUsed === POMOR_UK_OSTAP_VOICE) return 'Ostap uk-UA';
  if (voiceUsed === POMOR_UK_POLINA_VOICE) return 'Polina uk-UA';
  return 'Svetlana ru-RU';
}

/**
 * [V1.05] 초고속 포모르 저음 신떼사이즈 재생
 * - 140자 문장 단위 분할 + 12초 타임아웃 + 300ms 1회 자동 재시도
 * - 프리페치 에러 격리(.catch(() => null)): 프리페치 실패 시 에러 중단 없이 즉시 Fresh Fetch 실행
 * - 연속 문장 간격 200ms (1.800s 강제 지연 없음)
 * - HTMLAudioElement + preservesPitch=false + 화자별 정밀 배속 적용
 */
export async function playPomorFastSynthesis(
  speechText: string,
  tier: PomorTier,
  workerUrl: string,
  signal: AbortSignal,
  rateMultiplier = 1.0,
  meta?: {
    engine?: PomorEngine;
    pureOkanye?: boolean;
    useFemale?: boolean;
    chipLabel?: string;
    onStatusNotice?: (msg: string) => void;
    onRouteSelected?: (route: PomorSynthRoute) => void;
  },
): Promise<{ ok: boolean; route: PomorSynthRoute; aborted: boolean }> {
  const engine: PomorEngine =
    meta?.engine ?? ((meta?.pureOkanye ?? true) ? 'uk' : 'ru');
  const useFemale = meta?.useFemale ?? false;
  const chunks = splitPomorChunks140(speechText, 140);
  if (chunks.length === 0) {
    return { ok: false, route: 'none', aborted: false };
  }

  const fetchOpts = { engine, useFemale };
  let nextPromise: Promise<{ blobUrl: string; voiceUsed: string } | null> =
    fetchPomorWorkerAudio(workerUrl, chunks[0], signal, fetchOpts).catch(() => null);

  let chosenRoute: PomorSynthRoute =
    engine === 'bg'
      ? useFemale
        ? 'htmlaudio_kalina'
        : 'htmlaudio_borislav'
      : engine === 'uk'
        ? useFemale
          ? 'htmlaudio_polina'
          : 'htmlaudio_ostap'
        : 'htmlaudio_svetlana';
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
        current = await fetchPomorWorkerAudio(workerUrl, chunks[i], signal, fetchOpts);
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
      nextPromise = fetchPomorWorkerAudio(workerUrl, chunks[i + 1], signal, fetchOpts).catch(
        () => null,
      );
    }

    const basePitchRate = resolveRateForVoice(tier, current.voiceUsed);
    const effectiveRate = Math.max(
      0.72,
      Math.min(1.0, Number((basePitchRate * rateMultiplier).toFixed(2))),
    );
    chosenRoute = resolveRouteForVoice(current.voiceUsed);
    const voiceShort = resolveShortVoiceLabel(current.voiceUsed);

    if (!announced) {
      announced = true;
      meta?.onRouteSelected?.(chosenRoute);
      let notice: string;
      if (engine === 'bg') {
        notice = meta?.chipLabel
          ? `🇧🇬 불가리아 bg-BG (${voiceShort} · ${effectiveRate.toFixed(2)}x · 신떼) · ${meta.chipLabel}`
          : `🇧🇬 불가리아 bg-BG (${voiceShort} · ${effectiveRate.toFixed(2)}x · 🎛️ 신떼저음)`;
      } else {
        const modePrefix = engine === 'uk' ? '❄️ 완전오까니예·신떼' : '🎛️ 신떼사이즈 고속저음';
        notice = meta?.chipLabel
          ? `${modePrefix} · ${meta.chipLabel} → ${voiceShort} (Pitch/Rate ${effectiveRate.toFixed(2)}x)`
          : `${modePrefix} (${voiceShort} · Pitch/Rate ${effectiveRate.toFixed(2)}x)`;
      }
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
 * - pureOkanye ON (기본값): uk-UA-OstapNeural (0.94/0.90/0.86) → 실패 시 uk-UA-PolinaNeural (0.88/0.84/0.82)
 * - pureOkanye OFF: ru-RU-SvetlanaNeural (0.88/0.84/0.82)
 * - 문장 단위 140자 안전 청크 + 12초 타임아웃 + 1회 재시도 + 프리페치 에러 격리(Fresh Fetch 복구) + 200ms 간격
 */
export async function speakPomorSynthesisV105(
  speechText: string,
  options: PomorSynthSpeakOptions,
): Promise<PomorSynthSpeakResult> {
  cancelPomorSynthesis();
  const myGen = pomorSynthGenId;

  const engine: PomorEngine =
    options.engine ?? ((options.pureOkanye ?? true) ? 'uk' : 'ru');
  const clean =
    engine === 'ru'
      ? normalizePomorSpeechStress(speechText).replace(/\s+/g, ' ').trim()
      : (speechText || '').replace(/\u0301/g, '').replace(/\s+/g, ' ').trim();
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
        engine,
        pureOkanye: engine === 'uk',
        useFemale: options.useFemale ?? false,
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
  void speakPomorSynthesisV105(speechText, { tier, rateMultiplier, pureOkanye: true });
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
