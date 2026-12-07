// MDSMEDICINE · 쥐룡기어 V1.02 — CORS 안전 25블록 실시간 다중 병렬 자유번역 엔진
// 1순위: Google Translate GTX (mode: 'cors', credentials: 'omit')
// 2순위: MyMemory API 폴백 + 2단계 영어 피벗(en -> targetLang) 자동 재시도
// 한국어 원문([가-힣]) 누출 시 방언 접두사 부착 원천 차단 + B10/B11/B12 단모음 + B15 영국 시민(Everyday UK) + B24 우즈벡 키릴화

import { CATCHPHRASE_BANK, type MultilingualSentenceBundle } from '../engine/mdsSpecs';
import {
  adaptArabicToAlgerianDarja,
  adaptArabicToMoroccanDarija,
  enrichArabicTashkeel,
} from './arabicTashkeelEnricher';
import { transformToBritishCitizenEnglish } from './britishCitizenEngine';
import { uzbekLatinToCyrillicDisplay } from './uzbekCyrillicP2gEngine';
import {
  buildArgentineEnhancedPacket,
  buildColombianEnhancedPacket,
  buildPerapohjolaPacket,
  buildPlattdeutschPacket,
  buildWielkopolskaPacket,
} from './v102DialectAccentEngines';
import { buildCanadianLocalizedPacket } from './v102EnglishDialectEngines';
import { sanitizeClassicalFreeTranslation } from './dualLayerProtectionGuard';

const HANGUL_RE = /[가-힣]/;
const CJK_RE = /[\u4E00-\u9FFF]/;

export function hasKoreanHangul(text: string): boolean {
  return HANGUL_RE.test(text);
}

export function detectSourceLangCode(text: string): 'ko' | 'en' | 'zh-CN' | 'auto' {
  if (HANGUL_RE.test(text)) return 'ko';
  if (CJK_RE.test(text)) return 'zh-CN';
  if (/[A-Za-z]/.test(text)) return 'en';
  return 'auto';
}

function isInvalidTranslationOutput(
  output: string,
  targetLang: string,
): boolean {
  const clean = output.trim();
  if (!clean) return true;
  // MyMemory 오류 응답 문자열 차단
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT LANGUAGES|INVALID LANGUAGE PAIR/i.test(clean)) {
    return true;
  }
  // 타깃 언어가 한국어가 아닌데 한글([가-힣])이 그대로 남아있으면 번역 실패로 판정!
  if (targetLang !== 'ko' && HANGUL_RE.test(clean)) {
    return true;
  }
  return false;
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 1순위: Google Translate GTX 엔드포인트 (CORS 안전, credentials: 'omit')
 */
async function translateViaGoogleGtx(
  text: string,
  sourceLang: string,
  targetLang: string,
): Promise<string> {
  const sl = sourceLang || 'auto';
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) throw new Error(`GTX HTTP ${res.status}`);
  const data = (await res.json()) as unknown[];
  const segments = Array.isArray(data[0]) ? (data[0] as unknown[]) : [];
  const joined = segments
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
  if (isInvalidTranslationOutput(joined, targetLang)) {
    throw new Error(`GTX invalid/leaked output for ${targetLang}`);
  }
  return joined;
}

/**
 * 2순위 폴백: MyMemory API (CORS 안전, credentials: 'omit')
 */
async function translateViaMyMemory(
  text: string,
  sourceLang: string,
  targetLang: string,
): Promise<string> {
  const mmSource = sourceLang === 'auto' ? 'en' : sourceLang;
  const mmTarget = targetLang === 'zh-CN' ? 'zh-CN' : targetLang;
  if (mmSource === mmTarget) return text.trim();

  const url =
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(mmSource)}|${encodeURIComponent(mmTarget)}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = (await res.json()) as {
    responseStatus?: number;
    responseData?: { translatedText?: string };
  };
  const translated = (data.responseData?.translatedText ?? '').trim();
  if (isInvalidTranslationOutput(translated, targetLang)) {
    throw new Error(`MyMemory invalid/leaked output for ${targetLang}`);
  }
  return translated;
}

/**
 * 단일 타깃 번역: 1순위 GTX → 실패/누출 시 2순위 MyMemory 자동 전환
 */
async function translateWithFallback(
  text: string,
  sourceLang: string,
  targetLang: string,
): Promise<string> {
  const clean = text.trim();
  if (!clean) throw new Error('Empty source text');
  if (sourceLang === targetLang) return clean;

  try {
    return await translateViaGoogleGtx(clean, sourceLang, targetLang);
  } catch {
    return await translateViaMyMemory(clean, sourceLang, targetLang);
  }
}

/**
 * 2단계 영어 피벗 지원 번역:
 * 직접 (source -> target) 시도 후 실패/한글 누출 시 (englishPivot -> target) 자동 재시도
 */
async function translateTargetWithEnglishPivot(
  sourceText: string,
  sourceLang: string,
  englishPivot: string | null,
  targetLang: string,
): Promise<string | null> {
  // 소수 언어(sa, la, uz, kk, bn 등)는 영어 피벗이 있으면 영어 피벗 우선/폴백 결합으로 정확도 극대화
  const preferEnglishFirst =
    Boolean(englishPivot) &&
    sourceLang === 'ko' &&
    (targetLang === 'sa' || targetLang === 'la' || targetLang === 'uz' || targetLang === 'kk' || targetLang === 'bn');

  if (preferEnglishFirst && englishPivot) {
    try {
      return await translateWithFallback(englishPivot, 'en', targetLang);
    } catch {
      // fall through to direct attempt
    }
  }

  try {
    return await translateWithFallback(sourceText, sourceLang, targetLang);
  } catch {
    // 1차 직접 번역 실패 또는 한글 누출 → 영어 피벗으로 2차 자동 재시도
    if (englishPivot && !hasKoreanHangul(englishPivot) && sourceLang !== 'en') {
      try {
        return await translateWithFallback(englishPivot, 'en', targetLang);
      } catch {
        return null;
      }
    }
    return null;
  }
}

export interface TranslateAll25Result {
  bundle: MultilingualSentenceBundle;
  failedBlockIds: string[];
  succeededCount: number;
  allNetworkFailed: boolean;
}

/**
 * 25블록 실시간 병렬 자유번역 메인 엔트리
 * - 1단계: ko / en / zh-CN 확보
 * - 2단계: 13개 타깃 언어 Promise.allSettled 병렬 번역 + 영어 피벗 자동 재시도
 * - 3단계: 25블록 방언·문자계(B02/B04/B05/B07/B09/B10~B12 단모음/B14/B15 왕실 포쉬/B16 hi폴백/B21/B22/B24 우즈벡 키릴) 후처리
 * - 절대 가드: 번역 실패 시 타깃 블록에 한글 원문 + 방언 접두사(`Tej, ` 등) 부착 금지
 */
export async function translateAll25Blocks(
  rawInput: string,
): Promise<TranslateAll25Result> {
  const query = rawInput.trim();
  const offlineHit = CATCHPHRASE_BANK.find(
    (b) =>
      b.sourceInput.toLowerCase() === query.toLowerCase() ||
      b.koreanText.toLowerCase() === query.toLowerCase() ||
      b.englishUsText.toLowerCase() === query.toLowerCase(),
  );
  if (offlineHit) {
    return {
      bundle: offlineHit,
      failedBlockIds: [],
      succeededCount: 25,
      allNetworkFailed: false,
    };
  }

  const srcLang = detectSourceLangCode(query);

  // ── 1단계: 핵심 3피벗 (ko / en / zh-CN) 확보 ───────────────────────────────
  const [koRes, enRes, zhRes] = await Promise.allSettled([
    srcLang === 'ko'
      ? Promise.resolve(query)
      : translateWithFallback(query, srcLang, 'ko'),
    srcLang === 'en'
      ? Promise.resolve(query)
      : translateWithFallback(query, srcLang, 'en'),
    srcLang === 'zh-CN'
      ? Promise.resolve(query)
      : translateWithFallback(query, srcLang, 'zh-CN'),
  ]);

  const koText =
    koRes.status === 'fulfilled' && koRes.value.trim() ? koRes.value.trim() : query;
  const enPivot =
    enRes.status === 'fulfilled' && !isInvalidTranslationOutput(enRes.value, 'en')
      ? enRes.value.trim()
      : null;

  // zh-CN이 직접 번역 실패했으면 영어 피벗으로 재시도
  let zhText =
    zhRes.status === 'fulfilled' && !isInvalidTranslationOutput(zhRes.value, 'zh-CN')
      ? zhRes.value.trim()
      : null;
  if (!zhText && enPivot) {
    try {
      zhText = await translateWithFallback(enPivot, 'en', 'zh-CN');
    } catch {
      zhText = null;
    }
  }

  // ── 2단계: 나머지 13개 언어 병렬 호출 (Promise.allSettled + 영어 피벗 재시도) ─
  const targetLangs = [
    'fi', 'pl', 'ru', 'de', 'ar', 'sa', 'bn', 'la', 'fr', 'es', 'pt', 'uz', 'kk',
  ] as const;

  const settled = await Promise.allSettled(
    targetLangs.map((tl) =>
      translateTargetWithEnglishPivot(query, srcLang, enPivot, tl),
    ),
  );

  const translatedMap: Record<string, string | null> = {};
  targetLangs.forEach((tl, idx) => {
    const item = settled[idx];
    const val = item.status === 'fulfilled' ? item.value : null;
    translatedMap[tl] = val && !isInvalidTranslationOutput(val, tl) ? val.trim() : null;
  });

  // B16 산스크리트어(sa) 실패 시 힌디어(hi) 자동 폴백 (데바나가리 → 칸나다 +0x0380 P2G 보존)
  if (!translatedMap.sa) {
    const hiFallback = await translateTargetWithEnglishPivot(query, srcLang, enPivot, 'hi');
    if (hiFallback && !isInvalidTranslationOutput(hiFallback, 'hi')) {
      translatedMap.sa = hiFallback.trim();
    }
  }

  // ── 3단계: 25블록 방언·문자계 후처리 + 한국어 누출 절대 차단 가드 ─────────────
  const failedBlockIds: string[] = [];
  const safeOrFail = (blockId: string, val: string | null): string => {
    if (val && !hasKoreanHangul(val)) {
      return val;
    }
    failedBlockIds.push(blockId);
    // 한국어 원문을 외국어 블록에 누출시키지 않고, 영어 피벗이 있으면 영어, 아니면 빈 실패 마커 유지
    return enPivot ?? '';
  };

  const fiRaw = translatedMap.fi;
  const plRaw = translatedMap.pl;
  const ruRaw = translatedMap.ru;
  const deRaw = translatedMap.de;
  const arRaw = translatedMap.ar;
  const saRaw = translatedMap.sa;
  const bnRaw = translatedMap.bn;
  const laRaw = translatedMap.la;
  const frRaw = translatedMap.fr;
  const esRaw = translatedMap.es;
  const ptRaw = translatedMap.pt;
  const uzRaw = translatedMap.uz;
  const kkRaw = translatedMap.kk;

  // 방언 변환은 오직 정상 번역된 텍스트(한글 누출 0%)에만 적용!
  const b01 = safeOrFail('B01', fiRaw);
  const b02 = fiRaw && !hasKoreanHangul(fiRaw)
    ? buildPerapohjolaPacket(fiRaw).displayText
    : safeOrFail('B02', null);

  const b03 = safeOrFail('B03', plRaw);
  const b04 = plRaw && !hasKoreanHangul(plRaw)
    ? buildWielkopolskaPacket(plRaw, true).displayText
    : safeOrFail('B04', null);
  const b05 = safeOrFail('B05', plRaw); // buildAllPackets에서 Góralski display + sk-SK P2G 처리

  const b06 = safeOrFail('B06', ruRaw);
  const b07 = safeOrFail('B07', ruRaw); // buildAllPackets에서 SPb 정통 에까니예(23세 ♀ 원음) 처리

  const b08 = safeOrFail('B08', deRaw);
  const b09 = deRaw && !hasKoreanHangul(deRaw)
    ? buildPlattdeutschPacket(deRaw).displayText
    : safeOrFail('B09', null);

  // B10·B11·B12 아랍어: 표준어·모로코 다리자·알제리 다르자 분기 + 자동 단모음(Tashkeel) 보강
  const b10 = arRaw && !hasKoreanHangul(arRaw)
    ? enrichArabicTashkeel(arRaw, 'msa')
    : safeOrFail('B10', null);
  const b11 = arRaw && !hasKoreanHangul(arRaw)
    ? adaptArabicToMoroccanDarija(arRaw)
    : safeOrFail('B11', null);
  const b12 = arRaw && !hasKoreanHangul(arRaw)
    ? adaptArabicToAlgerianDarja(arRaw)
    : safeOrFail('B12', null);

  // B13·B14·B15 영미 3종: B15는 영국 시민(Everyday UK) 일상 철자·어휘 변환
  const b13 = safeOrFail('B13', enPivot);
  const b14 = enPivot && !hasKoreanHangul(enPivot)
    ? buildCanadianLocalizedPacket(enPivot, false).displayText
    : safeOrFail('B14', null);
  const ukCitizen = enPivot && !hasKoreanHangul(enPivot)
    ? transformToBritishCitizenEnglish(enPivot)
    : null;
  const b15 = ukCitizen ? ukCitizen.displayText : safeOrFail('B15', null);

  const b16Safe = safeOrFail('B16', saRaw);
  const b16 = saRaw && !hasKoreanHangul(saRaw)
    ? sanitizeClassicalFreeTranslation('B16', b16Safe)
    : b16Safe; // buildAllPackets에서 데바나가리→칸나다(+0x0380) P2G 처리
  const b17 = safeOrFail('B17', bnRaw);
  const b18Safe = safeOrFail('B18', laRaw);
  const b18 = laRaw && !hasKoreanHangul(laRaw)
    ? sanitizeClassicalFreeTranslation('B18', b18Safe)
    : b18Safe; // buildAllPackets에서 latinItalianP2g 처리
  const b19 = safeOrFail('B19', frRaw);

  const b20 = safeOrFail('B20', esRaw);
  const b21 = esRaw && !hasKoreanHangul(esRaw)
    ? buildColombianEnhancedPacket(esRaw).displayText
    : safeOrFail('B21', null);
  const b22 = esRaw && !hasKoreanHangul(esRaw)
    ? buildArgentineEnhancedPacket(esRaw).displayText
    : safeOrFail('B22', null);

  const b23 = safeOrFail('B23', ptRaw);

  // B24 우즈벡어: 번역된 라틴 우즈벡어를 반드시 키릴문자(Ўзбек тили)로 변환해 Display!
  // (buildAllPackets의 buildUzbekCyrillicPacket이 키릴→라틴 1:1 무손실 P2G로 Edge TTS 전송)
  const b24 = uzRaw && !hasKoreanHangul(uzRaw)
    ? uzbekLatinToCyrillicDisplay(uzRaw)
    : safeOrFail('B24', null);

  const b25 = safeOrFail('B25', kkRaw);

  const succeededCount = 25 - failedBlockIds.length;
  const allNetworkFailed = !enPivot && succeededCount === 0;

  const bundle: MultilingualSentenceBundle = {
    id: `custom_${Date.now()}`,
    titleKo: '사용자 자유 번역 문장 (25블록)',
    categoryTag: failedBlockIds.length > 0 ? '자유 번역 (부분 폴백)' : '자유 번역',
    sourceInput: query,
    koreanText: koText,
    chineseSimplifiedText: zhText ?? (enPivot ?? ''),
    englishUsText: enPivot ?? '',
    englishUkText: b15,
    rawBlockTexts: {
      B01: b01,
      B02: b02,
      B03: b03,
      B04: b04,
      B05: b05,
      B06: b06,
      B07: b07,
      B08: b08,
      B09: b09,
      B10: b10,
      B11: b11,
      B12: b12,
      B13: b13,
      B14: b14,
      B15: b15,
      B16: b16,
      B17: b17,
      B18: b18,
      B19: b19,
      B20: b20,
      B21: b21,
      B22: b22,
      B23: b23,
      B24: b24,
      B25: b25,
    },
    ipaOverrides: ukCitizen ? { B15: ukCitizen.ipaText } : {},
  };

  return {
    bundle,
    failedBlockIds,
    succeededCount,
    allNetworkFailed,
  };
}
