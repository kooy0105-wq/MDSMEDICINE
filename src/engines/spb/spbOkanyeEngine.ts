// MDSMEDICINE · V1.04 — B07 상트페테르부르크 ❄️ 살아숨쉰2 전용 발트 귀족 О 보존 엔진
// - 적용 범위: 오직 ❄️ 살아숨쉰2 (spb_alive_2_ice) 단독 개방
// - 불가침 잠금: 표준 / 강화★ / 극강 / 귀족극강 / 🔥 살아숨쉰1 에는 절대 미적용
// - 3음절 2중 하이픈 오강세(хо-ро-шо -> 호로슈) 원천 차단: 단어당 최대 1회 안전 하이픈 엄수
// - 강세 부호(\u0301) 보존 상태(о́)에서는 강세 о를 절대 절단하지 않음

import okanyePatchRaw from './spb_okanye_patch.json';

export const SPB_OKANYE_PATCH_CONFIG = okanyePatchRaw;

export const EXACT_BALTIC_OKANYE_MAP: Record<string, string> = {
  ...(okanyePatchRaw.exact_baltic_okanye_map as Record<string, string>),
};

// Backwards-compatible map exports (all strictly max 1 hyphen per word)
export const LOANWORD_OKANYE_MAP: Record<string, string> = {
  поэт: 'по-эт',
  поэма: 'по-эма',
  поэзия: 'по-эзия',
  сонет: 'со-нет',
  радио: 'ради-о',
  боа: 'бо-а',
  отель: 'о-тель',
  модель: 'мо-дель',
  рояль: 'ро-яль',
  оазис: 'о-азис',
  какао: 'кака-о',
  трио: 'три-о',
  кооперация: 'ко-операция',
  координация: 'ко-ординация',
};

export const CORE_PRETONIC_OKANYE_MAP: Record<string, string> = {
  ...EXACT_BALTIC_OKANYE_MAP,
};

const RU_VOWEL_GLOBAL_RE = /[АЕЁИОУЫЭЮЯаеёиоуыэюя]/g;
const INITIAL_UNSTRESSED_O_RE =
  /^([Оо])(?!\u0301)([БВГДЖЗЙКЛМНПРСТФХЦЧШЩбвгджзйклмнпрстфхцчшщ])/;
const CONS_UNSTRESSED_O_HIATUS_VOWEL_RE =
  /^([БВГДЖЗЙКЛМНПРСТФХЦЧШЩбвгджзйклмнпрстфхцчшщ]{1,2}[Оо])(?!\u0301)([АЕЁИОУЫЭЮЯаеёиоуыэюя])/;
const CONS_UNSTRESSED_O_CONS_VOWEL_RE =
  /^([БВГДЖЗЙКЛМНПРСТФХЦЧШЩбвгджзйклмнпрстфхцчшщ]{1,2}[Оо])(?!\u0301)([БВГДЖЗЙКЛМНПРСТФХЦЧШЩбвгджзйклмнпрстфхцчшщ][АЕЁИОУЫЭЮЯаеёиоуыэюяЬь\u0301])/;

function preserveInitialCase(orig: string, mapped: string): string {
  if (!orig || !mapped) return mapped;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? mapped[0].toUpperCase() + mapped.slice(1) : mapped;
}

/**
 * 단일 하이픈 템플릿(예: "хо-рошо", "со-нет", "ради-о", "по-ребрик")을
 * 강세 부호(\u0301)나 살아숨쉰2 Е/Я 변환(соньээт, порьээбрик, ройьээль, хо-рошо́)이
 * 반영된 단어 위에 1개의 안전 하이픈으로 정확히 투영합니다.
 */
function projectSingleHyphenOntoWord(
  wordWithStress: string,
  singleHyphenTemplate: string,
): string {
  if (wordWithStress.includes('-')) return wordWithStress;

  const hyphenIdx = singleHyphenTemplate.indexOf('-');
  if (hyphenIdx <= 0) return wordWithStress;

  const leftPart = singleHyphenTemplate.slice(0, hyphenIdx).toLowerCase();
  const rightPart = singleHyphenTemplate.slice(hyphenIdx + 1).toLowerCase();
  const plainWord = wordWithStress.replace(/\u0301/g, '');
  const plainLow = plainWord.toLowerCase();

  // 1) 어말 단일 모음 분절형 (ради-о, кака-о, три-о, бо-а)
  if (rightPart.length === 1 && plainLow.endsWith(rightPart) && plainWord.length > 1) {
    // 마지막 글자(강세 기호 포함 가능) 바로 앞에 하이픈 1회 삽입
    let tailIdx = wordWithStress.length - 1;
    if (wordWithStress[tailIdx] === '\u0301' && tailIdx > 0) {
      tailIdx -= 1;
    }
    if (tailIdx > 0) {
      return `${wordWithStress.slice(0, tailIdx)}-${wordWithStress.slice(tailIdx)}`;
    }
  }

  // 2) 선두 접두 분절형 (хо-рошо́, мо-лочка́, со-ньээт, по-рьээбрик, о-тэль, ро-йьээль)
  if (plainLow.startsWith(leftPart)) {
    let seenLetters = 0;
    let splitPos = -1;
    for (let i = 0; i < wordWithStress.length; i++) {
      if (wordWithStress[i] === '\u0301') continue;
      seenLetters += 1;
      if (seenLetters === leftPart.length) {
        // leftPart의 마지막 'о'에 강세 기호(\u0301)가 붙어 있다면 강세 о́ 보호를 위해 절단 금지!
        if (wordWithStress[i + 1] === '\u0301' && /[Оо]/.test(wordWithStress[i])) {
          return wordWithStress;
        }
        splitPos = wordWithStress[i + 1] === '\u0301' ? i + 2 : i + 1;
        break;
      }
    }
    if (splitPos > 0 && splitPos < wordWithStress.length) {
      return `${wordWithStress.slice(0, splitPos)}-${wordWithStress.slice(splitPos)}`;
    }
  }

  return wordWithStress;
}

/**
 * [V1.04] 상트페테르부르크 ❄️ 살아숨쉰2 전용 발트 귀족 О 보존 (모든 단어 일괄 적용)
 * - 3음절 2중 하이픈 오강세(хо-ро-шо -> 호로슈) 원천 차단: 단어당 최대 1회 안전 하이픈
 * - 오직 살아숨쉰2에서만 호출됨
 */
export function applySpbAlive2BalticOkanye(word: string, baseWord?: string): string {
  // 이미 하이픈이 있거나 'о/О'가 없으면 패스 (단어당 하이픈 최대 1회 절대 준수)
  if (!word || word.includes('-') || !/[Оо]/.test(word)) return word;

  const lower = word.toLowerCase().replace(/\u0301/g, '');
  const baseLower = (baseWord ?? word).toLowerCase().replace(/\u0301/g, '');

  // 1) 외래어·모음 충돌 및 핵심 발트 귀족 어휘 정밀 단일-하이픈 매핑
  const exactMapped = EXACT_BALTIC_OKANYE_MAP[lower] ?? EXACT_BALTIC_OKANYE_MAP[baseLower];
  if (exactMapped) {
    // 원형 그대로 강세 부호 없는 경우 즉시 대소문자 보존 반환, 강세/변형 포함 시 안전 투영
    if (word.toLowerCase() === exactMapped.replace(/-/g, '')) {
      return preserveInitialCase(word, exactMapped);
    }
    return projectSingleHyphenOntoWord(word, exactMapped);
  }

  // 2) 일반 모든 러시아어 단어 대상: 강세 없는 첫 'о' 음절 뒤에만 안전 하이픈 1회 삽입
  // (강세가 붙은 о́는 이미 [о]로 발음되므로 (?!\u0301)로 보호하여 절대 건드리지 않음)
  const vowelCount = (word.match(RU_VOWEL_GLOBAL_RE) || []).length;
  if (vowelCount >= 2) {
    // 어두 비강세 'о'로 시작하는 단어 (예: о-бласть, о-кно, о-ди́н)
    if (INITIAL_UNSTRESSED_O_RE.test(word)) {
      return word.replace(INITIAL_UNSTRESSED_O_RE, '$1-$2');
    }
    // 자음(1~2) + 비강세 'о' + 모음 충돌(hiatus) (예: по-эта, со-автор, во-обще, по-этому)
    if (CONS_UNSTRESSED_O_HIATUS_VOWEL_RE.test(word)) {
      return word.replace(CONS_UNSTRESSED_O_HIATUS_VOWEL_RE, '$1-$2');
    }
    // 자음(1~2) + 비강세 'о' + 자음 + 모음/연음부호 (예: до-рога, во-до́й, го-вори́ть)
    if (CONS_UNSTRESSED_O_CONS_VOWEL_RE.test(word)) {
      return word.replace(CONS_UNSTRESSED_O_CONS_VOWEL_RE, '$1-$2');
    }
  }

  return word;
}

/**
 * [V1.04] 살아숨쉰2 컴파일러용 메타 포함 래퍼
 */
export function applySpbIceOkanyeBoostToWord(
  ttsWord: string,
  baseWord: string | undefined,
  enabled: boolean,
): {
  result: string;
  applied: boolean;
  kind?: 'loanword' | 'core' | 'general_baltic';
} {
  if (!enabled || !ttsWord || ttsWord.includes('-') || !/[Оо]/.test(ttsWord)) {
    return { result: ttsWord, applied: false };
  }

  const next = applySpbAlive2BalticOkanye(ttsWord, baseWord);
  if (next === ttsWord) {
    return { result: ttsWord, applied: false };
  }

  const low = (baseWord ?? ttsWord).toLowerCase().replace(/\u0301/g, '');
  const kind: 'loanword' | 'core' | 'general_baltic' =
    low in LOANWORD_OKANYE_MAP
      ? 'loanword'
      : low in EXACT_BALTIC_OKANYE_MAP
        ? 'core'
        : 'general_baltic';

  return { result: next, applied: true, kind };
}

/**
 * 문장 단위 발트 귀족 오까니예 (❄️ 살아숨쉰2 전용)
 */
export function applySpbIceOkanyeBoost(text: string, enabled: boolean): string {
  if (!enabled) return text;
  return text.replace(/[А-Яа-яЁё\u0301]+(?:-[А-Яа-яЁё\u0301]+)*/g, (tok) =>
    applySpbAlive2BalticOkanye(tok),
  );
}

/**
 * 호환 래퍼 (V1.04에서는 외래어 오까니예도 살아숨쉰2에서만 호출)
 */
export function applyLoanwordPartialOkanye(text: string): string {
  return text.replace(/[А-Яа-яЁё\u0301]+/g, (word) => {
    const low = word.toLowerCase().replace(/\u0301/g, '');
    if (LOANWORD_OKANYE_MAP[low]) {
      return projectSingleHyphenOntoWord(word, LOANWORD_OKANYE_MAP[low]);
    }
    return word;
  });
}

export function applyLoanwordPartialOkanyeToWord(
  ttsWord: string,
  baseWord?: string,
): { result: string; applied: boolean; matchedKey?: string } {
  if (!ttsWord || ttsWord.includes('-')) return { result: ttsWord, applied: false };
  const low = ttsWord.toLowerCase().replace(/\u0301/g, '');
  const baseLow = (baseWord ?? ttsWord).toLowerCase().replace(/\u0301/g, '');
  const mapped = LOANWORD_OKANYE_MAP[low] ?? LOANWORD_OKANYE_MAP[baseLow];
  if (!mapped) return { result: ttsWord, applied: false };
  const projected = projectSingleHyphenOntoWord(ttsWord, mapped);
  return {
    result: projected,
    applied: projected !== ttsWord,
    matchedKey: LOANWORD_OKANYE_MAP[low] ? low : baseLow,
  };
}
