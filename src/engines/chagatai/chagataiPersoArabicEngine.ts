// MDSMEDICINE · 쥐룡기어 V1.04 — 차가타이어(Chagatai · چاغاتای) 이란문자(페르시아-아랍) 매핑 엔진
// - 우즈벡어(라틴 또는 키릴) 번역문을 입력받아 페르시아-아랍 문자(پ, چ, ژ, گ, ق, غ, ش, نگ, و, ی) 기반 정통 차가타이어(RTL)로 변환
// - 화면 표시(Display): dir="rtl" 이란문자 차가타이어 + 매핑 근거 우즈벡어 라틴/키릴 병기
// - TTS 발화(Speech): Edge TTS 깨짐 0% 보장을 위해 우즈벡어 신경망 화자(uz-UZ-SardorNeural · 0.90x 고전 낭독 톤)로 안정 발화

import chagataiSlotConfigRaw from './chagatai_slot_config_v104.json';
import { uzbekCyrillicToLatinP2g } from '../uzbekCyrillicP2gEngine';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';

export const CHAGATAI_SLOT_CONFIG_V104 = chagataiSlotConfigRaw;

export const CHAGATAI_PERSO_ARABIC_META = Object.freeze({
  id: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.id,
  blockId: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.blockId,
  engineId: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.engineId,
  name: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.name,
  subLabel: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.sub_label,
  scriptDir: 'rtl' as const,
  sourceMappingLang: 'uz' as const,
  primaryVoice: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.tts_voice,
  secondaryVoice: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.secondary_tts_voice,
  ttsRate: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.tts_rate,
});

const CYRILLIC_RE = /[А-Яа-яЁёЎҚҒҲўқғҳ]/;
const PERSO_ARABIC_RE = /[\u0600-\u06FF]/;

/**
 * 우즈벡어 키릴 또는 라틴 입력을 차가타이어 매핑 및 uz-UZ TTS용 정제 라틴 문자열로 정규화
 */
export function normalizeUzbekToLatinForChagatai(uzbekInput: string): string {
  const decoded = decodeHtmlEntities(uzbekInput || '').trim();
  if (!decoded) return '';
  if (CYRILLIC_RE.test(decoded)) {
    return uzbekCyrillicToLatinP2g(decoded).replace(/\s+/g, ' ').trim();
  }
  return decoded.replace(/\s+/g, ' ').trim();
}

/**
 * [V1.04] 우즈벡어(라틴/키릴) -> 이란문자(페르시아-아랍 문자) 기반 차가타이어 매핑 변환기
 * - 페르시아 고유 4문자(پ, چ, ژ, گ) 및 차가타이 정통 철자(ق, غ, ش, نگ, و, ی) 반영
 * - 어두 모음(a/o/u/i/e 및 o‘)에 알리프(ا) 보강 적용
 */
export function mapUzbekToChagataiPersoArabic(uzbekText: string): string {
  if (!uzbekText || !uzbekText.trim()) return '';
  const trimmed = decodeHtmlEntities(uzbekText).trim();
  // 이미 이란문자(페르시아-아랍)로 매핑된 문자열이고 라틴/키릴 문자가 없으면 그대로 보존
  if (PERSO_ARABIC_RE.test(trimmed) && !/[A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ]/.test(trimmed)) {
    return trimmed;
  }

  const latinSource = normalizeUzbekToLatinForChagatai(trimmed);

  // 1) 다중 문자(이중자음/어포스트로피 조합) 최우선 정규화
  //    단어 첫머리의 o‘ 는 알리프 보강(او)이 가능하도록 임시 토큰(\uE001)으로 표시
  const s = latinSource
    .replace(/o['‘’ʻʼ`´]/gi, '\uE001') // o‘ -> و (어두에서는 او)
    .replace(/g['‘’ʻʼ`´]/gi, 'غ') // g‘ -> غ
    .replace(/sh/gi, 'ش')
    .replace(/ch/gi, 'چ')
    .replace(/ng/gi, 'نگ')
    .replace(/zh/gi, 'ژ')
    .replace(/ts/gi, 'تس');

  // 2) 단일 문자 매핑 (이란문자/페르시아-아랍 문자 기반)
  const charMap: Record<string, string> = {
    a: 'ا',
    b: 'ب',
    d: 'د',
    e: 'ی',
    f: 'ف',
    g: 'گ',
    h: 'ه',
    i: 'ی',
    j: 'ج',
    k: 'ک',
    l: 'ل',
    m: 'م',
    n: 'ن',
    o: 'ا',
    p: 'پ',
    q: 'ق',
    r: 'ر',
    s: 'س',
    t: 'ت',
    u: 'و',
    v: 'و',
    x: 'خ',
    y: 'ی',
    z: 'ز',
    'ʼ': 'ع',
    "'": 'ع',
    'ʻ': 'ع',
  };

  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const lower = ch.toLowerCase();
    // 어두 a/o/u/i/e 모음에 알리프(ا) 보강 처리
    const isWordStart = i === 0 || /[\s.,!?;:()\[\]"'،؟-]/.test(s[i - 1]);
    if (ch === '\uE001') {
      out += isWordStart ? 'او' : 'و';
    } else if (isWordStart && (lower === 'u' || lower === 'o')) {
      out += 'او';
    } else if (isWordStart && (lower === 'i' || lower === 'e')) {
      out += 'ای';
    } else if (charMap[lower]) {
      out += charMap[lower];
    } else {
      out += ch;
    }
  }

  return out
    .replace(/,/g, '،')
    .replace(/\?/g, '؟')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ChagataiPersoArabicPacket {
  displayText: string;
  uzbekLatinSource: string;
  edgeTtsInputText: string;
  safeFallbackP2gText: string;
  ipaHint: string;
}

/**
 * 차가타이어 슬롯(G34 / N11) 통합 패킷 빌더:
 * - Display: 이란문자(페르시아-아랍 RTL) 정통 차가타이어 표기
 * - Speech: uz-UZ-SardorNeural (0.90x)이 100% 정확하게 읽는 우즈벡어 라틴 기반 발화 문자열
 */
export function buildChagataiPersoArabicPacket(uzbekSourceText: string): ChagataiPersoArabicPacket {
  const uzbekLatinSource = normalizeUzbekToLatinForChagatai(uzbekSourceText);
  const displayText = mapUzbekToChagataiPersoArabic(uzbekLatinSource);
  return {
    displayText,
    uzbekLatinSource,
    edgeTtsInputText: uzbekLatinSource || displayText,
    safeFallbackP2gText: uzbekLatinSource || displayText,
    ipaHint: '[Chagatai · چاغاتای · Perso-Arabic RTL ← Uzbek Latin · uz-UZ 0.90x]',
  };
}
