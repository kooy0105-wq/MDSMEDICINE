// MDSMEDICINE · B07 상트페테르부르크 V1.05 오까니예(Оканье) 강화 엔진
// - [에까니예: 극강 (ultra_classic / 1020x Ultra)]: 외래어·문어체 한정 부분 오까니예 자동 적용
// - [❄️ 살아숨쉰2 (spb_alive_2_ice) + 🧊 오까니예 강화 ON]: 외래어 + 핵심 고빈도 о + 3음절 이상 일반 첫 о 음절 경량 하이픈 보호
// - [불가침 잠금]: 🔥 살아숨쉰1(living_spb_hyper_max), 표준, 강화★, 귀족극강에는 절대 미적용

import okanyePatchRaw from './spb_okanye_patch.json';

export const SPB_OKANYE_PATCH_CONFIG = okanyePatchRaw;

export const LOANWORD_OKANYE_MAP: Record<string, string> = {
  ...(okanyePatchRaw.loanword_okanye_map as Record<string, string>),
};

export const CORE_PRETONIC_OKANYE_MAP: Record<string, string> = {
  ...(okanyePatchRaw.core_pretonic_okanye_map as Record<string, string>),
};

const RU_VOWEL_GLOBAL_RE = /[АЕЁИОУЫЭЮЯаеёиоуыэюя]/g;
const GENERAL_3SYL_FIRST_O_RE =
  /^([БВГДЖЗЙКЛМНПРСТФХЦЧШЩбвгджзйклмнпрстфхцчшщ]{1,2}[Оо])([БВГДЖЗЙКЛМНПРСТФХЦЧШЩбвгджзйклмнпрстфхцчшщ])/;

function preserveInitialCase(orig: string, mapped: string): string {
  if (!orig || !mapped) return mapped;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? mapped[0].toUpperCase() + mapped.slice(1) : mapped;
}

/**
 * 사전 하이픈 패턴(예: "со-нет", "ко-о-перация", "ради-о", "по-ребрик")을
 * 이미 살아숨쉰1/2 음운 변환을 거친 단어(예: "соньээт", "коопьэрациьэ", "о-тэль", "порьээбрик")에도
 * 음운 변환을 훼손하지 않고 정확히 투영합니다.
 */
function projectHyphenPatternOntoWord(
  ttsWord: string,
  hyphenatedTemplate: string,
): string {
  const ttsLow = ttsWord.toLowerCase();
  const plainTemplate = hyphenatedTemplate.replace(/-/g, '').toLowerCase();

  // 1) 변형 없이 원형 그대로 일치하면 템플릿 직접 적용
  if (ttsLow === plainTemplate) {
    return preserveInitialCase(ttsWord, hyphenatedTemplate);
  }

  // 2) 어말 -о 분절형 (ради-о, кака-о, три-о, бо-а) 처리
  const parts = hyphenatedTemplate.toLowerCase().split('-');
  if (parts.length === 2 && parts[1].length === 1) {
    const suffix = parts[1];
    if (ttsLow.endsWith(suffix) && ttsWord.length > 1) {
      return `${ttsWord.slice(0, -1)}-${ttsWord.slice(-1)}`;
    }
  }

  // 3) 선두 접두 분절형 (со-нет -> со-ньээт, о-тель -> о-тэль, ко-о-перация -> ко-о-пьэрациьэ, по-ребрик -> по-рьээбрик)
  const prefixSegments = parts.slice(0, -1);
  const combinedPrefix = prefixSegments.join('');
  if (combinedPrefix.length > 0 && ttsLow.startsWith(combinedPrefix)) {
    let cursor = 0;
    const rebuilt: string[] = [];
    for (const seg of prefixSegments) {
      rebuilt.push(ttsWord.slice(cursor, cursor + seg.length));
      cursor += seg.length;
    }
    const remainder = ttsWord.slice(cursor);
    if (remainder.length > 0) {
      rebuilt.push(remainder);
      return rebuilt.join('-');
    }
  }

  return ttsWord;
}

/**
 * 단일 단어에 외래어·문어체 한정 부분 오까니예 적용 (원형 baseWord 병행 지원)
 */
export function applyLoanwordPartialOkanyeToWord(
  ttsWord: string,
  baseWord?: string,
): { result: string; applied: boolean; matchedKey?: string } {
  if (!ttsWord || ttsWord.includes('-')) {
    return { result: ttsWord, applied: false };
  }

  const ttsLow = ttsWord.replace(/\u0301/g, '').toLowerCase();
  const baseLow = (baseWord ?? ttsWord).replace(/\u0301/g, '').toLowerCase();

  const mapped = LOANWORD_OKANYE_MAP[ttsLow] ?? LOANWORD_OKANYE_MAP[baseLow];
  if (!mapped) {
    return { result: ttsWord, applied: false };
  }

  const projected = projectHyphenPatternOntoWord(ttsWord, mapped);
  return {
    result: projected,
    applied: projected !== ttsWord,
    matchedKey: LOANWORD_OKANYE_MAP[ttsLow] ? ttsLow : baseLow,
  };
}

/**
 * [에까니예: 극강 (1020x / 1920s Ultra)] 전용 — 외래어·문어체 한정 부분 오까니예
 */
export function applyLoanwordPartialOkanye(text: string): string {
  return text.replace(/[А-Яа-яЁё]+/g, (word) => {
    const lower = word.toLowerCase();
    if (LOANWORD_OKANYE_MAP[lower]) {
      return preserveInitialCase(word, LOANWORD_OKANYE_MAP[lower]);
    }
    return word;
  });
}

/**
 * 단일 단어에 [❄️ 살아숨쉰2] 전용 🧊 오까니예 강화 적용
 * - 1단계: 외래어·모음 충돌 어휘 (по-эт, со-нет, ради-о, ко-о-перация, о-тель 등)
 * - 2단계: 핵심 고빈도 о 어휘 (во-да, го-род, мо-ло-ко, хо-ро-шо, по-ребрик, по-дъезда 등)
 * - 3단계: 기타 3음절 이상 일반 단어의 첫 자음+о 음절 뒤 하이픈 최대 1회 경량 삽입
 */
export function applySpbIceOkanyeBoostToWord(
  ttsWord: string,
  baseWord: string | undefined,
  enabled: boolean,
): {
  result: string;
  applied: boolean;
  kind?: 'loanword' | 'core' | 'general_3syl';
} {
  if (!enabled || !ttsWord || ttsWord.includes('-')) {
    return { result: ttsWord, applied: false };
  }

  // 1단계: 외래어 부분 오까니예
  const loanRes = applyLoanwordPartialOkanyeToWord(ttsWord, baseWord);
  if (loanRes.applied) {
    return { result: loanRes.result, applied: true, kind: 'loanword' };
  }

  // 2단계: 핵심 고빈도 о 어휘
  const ttsLow = ttsWord.replace(/\u0301/g, '').toLowerCase();
  const baseLow = (baseWord ?? ttsWord).replace(/\u0301/g, '').toLowerCase();
  const coreMapped =
    CORE_PRETONIC_OKANYE_MAP[ttsLow] ?? CORE_PRETONIC_OKANYE_MAP[baseLow];
  if (coreMapped) {
    const projected = projectHyphenPatternOntoWord(ttsWord, coreMapped);
    if (projected !== ttsWord) {
      return { result: projected, applied: true, kind: 'core' };
    }
  }

  // 3단계: 3음절 이상 일반 단어의 첫 자음(1~2자)+о 음절 뒤에 하이픈 최대 1회 경량 삽입
  const vowelCount = (ttsWord.match(RU_VOWEL_GLOBAL_RE) || []).length;
  if (vowelCount >= 3 && !ttsWord.includes('-')) {
    const next = ttsWord.replace(GENERAL_3SYL_FIRST_O_RE, '$1-$2');
    if (next !== ttsWord) {
      return { result: next, applied: true, kind: 'general_3syl' };
    }
  }

  return { result: ttsWord, applied: false };
}

/**
 * [❄️ 살아숨쉰2] 전용 — 🧊 오까니예 강화 (명세 표준 문장 진입점)
 * 주의: 반드시 살아숨쉰2의 Е/Я -> ЬЭЭ/ЬЭ 변환과 충돌하지 않도록 TTS Speech 단계에서 적용
 */
export function applySpbIceOkanyeBoost(text: string, enabled: boolean): string {
  if (!enabled) return text;

  // 1단계: 외래어 부분 오까니예 적용
  let result = applyLoanwordPartialOkanye(text);

  // 2단계: 핵심 고빈도 о 어휘 및 일반 다중음절 첫 о 음절 경량 하이픈 보호
  // 하이픈이 이미 들어간 외래어(по-эт 등)는 건드리지 않도록 하이픈 포함 토큰 단위로 순회
  result = result.replace(/[А-Яа-яЁё]+(?:-[А-Яа-яЁё]+)*/g, (word) => {
    if (word.includes('-')) return word;
    const lower = word.toLowerCase();
    if (CORE_PRETONIC_OKANYE_MAP[lower]) {
      return preserveInitialCase(word, CORE_PRETONIC_OKANYE_MAP[lower]);
    }

    const vowelCount = (word.match(RU_VOWEL_GLOBAL_RE) || []).length;
    if (vowelCount >= 3) {
      return word.replace(GENERAL_3SYL_FIRST_O_RE, '$1-$2');
    }

    return word;
  });

  return result;
}
