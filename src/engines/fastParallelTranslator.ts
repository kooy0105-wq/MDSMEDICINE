// MDSMEDICINE · 쥐룡기어 V1.02 — Galaxy A35 제1보호층 25블록 실시간 병렬 자유번역 엔진
// - 14개 고유 타깃 언어만 CONCURRENCY = 4 큐로 번역 (A35 WebView 소켓 제한 & GTX 429 차단 방지)
// - 11개 방언 블록(B02/B04/B05/B07/B09/B11/B12/B14/B15/B21/B22)은 로컬 파생 변환
// - 문장 단위([.!?।]) 키릴/한글/러시아어 25%+ 중복/산스크리트 데바나가리 50% 미만 오염 차단 + 2/3차 자동 복구
// - B24 우즈벡어는 비-러시아어 검증 통과 시에만 키릴 변환 실행 + LRU-15 localStorage 캐시 연동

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
import {
  detectSourceLangCodeA35,
  fetchGoogleGtxSingle,
  fetchMyMemorySingle,
  inspectBlockContaminationA35,
  translate14UniqueLanguagesWithA35Guard,
  type SourceLangCodeA35,
} from './a35TranslationQueueGuard';
import { a35TranslationBundleLru } from '../utils/a35StorageLruGuard';
import { hasRawHtmlEntity } from '../utils/htmlEntityDecoder';

const HANGUL_RE = /[가-힣]/;

export function hasKoreanHangul(text: string): boolean {
  return HANGUL_RE.test(text);
}

export function detectSourceLangCode(text: string): SourceLangCodeA35 {
  return detectSourceLangCodeA35(text);
}

export interface TranslateAll25Result {
  bundle: MultilingualSentenceBundle;
  failedBlockIds: string[];
  succeededCount: number;
  allNetworkFailed: boolean;
}

/**
 * 25블록 실시간 병렬 자유번역 메인 엔트리 (Galaxy A35 제1보호층 통합)
 * - 0단계: 오프라인 프리셋 & LRU-15 localStorage 캐시 조회
 * - 1~2단계: 14개 고유 타깃 언어만 CONCURRENCY = 4 스로틀링 큐 + 문장 단위 오염 복구
 * - 3단계: 11개 방언 블록 로컬 파생 + B24 우즈벡 비-러시아어 검증 후 키릴 변환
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

  // LRU-15 localStorage 번역 캐시 히트 (재입력 시 즉시 반환, 네트워크 0회)
  const cacheKey = `v102_a35::${query.toLowerCase()}`;
  const cachedBundle = a35TranslationBundleLru.get(cacheKey) as MultilingualSentenceBundle | null;
  if (
    cachedBundle &&
    cachedBundle.rawBlockTexts &&
    cachedBundle.rawBlockTexts.B06 &&
    !hasRawHtmlEntity(JSON.stringify(cachedBundle.rawBlockTexts))
  ) {
    return {
      bundle: cachedBundle,
      failedBlockIds: [],
      succeededCount: 25,
      allNetworkFailed: false,
    };
  }

  const batch = await translate14UniqueLanguagesWithA35Guard(query);
  const srcLang = batch.sourceLang;
  const enPivot =
    batch.englishPivot &&
    !inspectBlockContaminationA35(batch.englishPivot, 'en', query, srcLang).contaminated
      ? batch.englishPivot.trim()
      : null;
  const koText = batch.koreanPivot.trim() || query;
  const zhText = batch.chinesePivot.trim() || enPivot || '';

  const langTexts = { ...batch.langTexts };

  // B16 산스크리트어(sa) 데바나가리 50% 미만 오염/실패 시 힌디어(hi) 영어 피벗 자동 폴백 (칸나다 P2G 0% 누출 방지)
  if (inspectBlockContaminationA35(langTexts.sa, 'sa', query, srcLang).contaminated && enPivot) {
    const hiGtx = await fetchGoogleGtxSingle(enPivot, 'en', 'hi');
    if (hiGtx && !inspectBlockContaminationA35(hiGtx, 'sa', query, srcLang).contaminated) {
      langTexts.sa = hiGtx.trim();
    } else {
      const hiMm = await fetchMyMemorySingle(enPivot, 'en', 'hi');
      if (hiMm && !inspectBlockContaminationA35(hiMm, 'sa', query, srcLang).contaminated) {
        langTexts.sa = hiMm.trim();
      }
    }
  }

  // ── 3단계: 14개 고유 번역본 검증 + 11개 방언 블록 로컬 파생 ────────────────
  const failedBlockIds: string[] = [];

  const isCleanTarget = (val: string | undefined | null, targetLang: string): val is string => {
    if (!val || !val.trim()) return false;
    return !inspectBlockContaminationA35(val, targetLang, query, srcLang).contaminated;
  };

  const safeOrFail = (
    blockId: string,
    val: string | null | undefined,
    targetLang: string,
  ): string => {
    if (isCleanTarget(val, targetLang)) {
      return val.trim();
    }
    failedBlockIds.push(blockId);
    // 러시아어/한글 원문 누출 절대 차단: 정상 영어 피벗이 있으면 영어로 안전 격리
    return enPivot ?? '';
  };

  const fiClean = isCleanTarget(langTexts.fi, 'fi') ? langTexts.fi.trim() : null;
  const plClean = isCleanTarget(langTexts.pl, 'pl') ? langTexts.pl.trim() : null;
  const ruClean = isCleanTarget(langTexts.ru, 'ru') ? langTexts.ru.trim() : null;
  const deClean = isCleanTarget(langTexts.de, 'de') ? langTexts.de.trim() : null;
  const arClean = isCleanTarget(langTexts.ar, 'ar') ? langTexts.ar.trim() : null;
  const saClean = isCleanTarget(langTexts.sa, 'sa') ? langTexts.sa.trim() : null;
  const bnClean = isCleanTarget(langTexts.bn, 'bn') ? langTexts.bn.trim() : null;
  const laClean = isCleanTarget(langTexts.la, 'la') ? langTexts.la.trim() : null;
  const frClean = isCleanTarget(langTexts.fr, 'fr') ? langTexts.fr.trim() : null;
  const esClean = isCleanTarget(langTexts.es, 'es') ? langTexts.es.trim() : null;
  const ptClean = isCleanTarget(langTexts.pt, 'pt') ? langTexts.pt.trim() : null;
  const uzClean = isCleanTarget(langTexts.uz, 'uz') ? langTexts.uz.trim() : null;
  const kkClean = isCleanTarget(langTexts.kk, 'kk') ? langTexts.kk.trim() : null;

  // 방언 11블록은 오직 오염 0% 검증을 통과한 베이스 언어에서만 로컬 파생!
  const b01 = safeOrFail('B01', fiClean, 'fi');
  const b02 = fiClean ? buildPerapohjolaPacket(fiClean).displayText : safeOrFail('B02', null, 'fi');

  const b03 = safeOrFail('B03', plClean, 'pl');
  const b04 = plClean
    ? buildWielkopolskaPacket(plClean, true).displayText
    : safeOrFail('B04', null, 'pl');
  const b05 = safeOrFail('B05', plClean, 'pl');

  const b06 = safeOrFail('B06', ruClean, 'ru');
  const b07 = safeOrFail('B07', ruClean, 'ru');

  const b08 = safeOrFail('B08', deClean, 'de');
  const b09 = deClean
    ? buildPlattdeutschPacket(deClean).displayText
    : safeOrFail('B09', null, 'de');

  const b10 = arClean ? enrichArabicTashkeel(arClean, 'msa') : safeOrFail('B10', null, 'ar');
  const b11 = arClean ? adaptArabicToMoroccanDarija(arClean) : safeOrFail('B11', null, 'ar');
  const b12 = arClean ? adaptArabicToAlgerianDarja(arClean) : safeOrFail('B12', null, 'ar');

  const b13 = safeOrFail('B13', enPivot, 'en');
  const b14 = enPivot
    ? buildCanadianLocalizedPacket(enPivot, false).displayText
    : safeOrFail('B14', null, 'en');
  const ukCitizen = enPivot ? transformToBritishCitizenEnglish(enPivot) : null;
  const b15 = ukCitizen ? ukCitizen.displayText : safeOrFail('B15', null, 'en');

  const b16 = saClean
    ? sanitizeClassicalFreeTranslation('B16', saClean)
    : safeOrFail('B16', null, 'sa');
  const b17 = safeOrFail('B17', bnClean, 'bn');
  const b18 = laClean
    ? sanitizeClassicalFreeTranslation('B18', laClean)
    : safeOrFail('B18', null, 'la');
  const b19 = safeOrFail('B19', frClean, 'fr');

  const b20 = safeOrFail('B20', esClean, 'es');
  const b21 = esClean
    ? buildColombianEnhancedPacket(esClean).displayText
    : safeOrFail('B21', null, 'es');
  const b22 = esClean
    ? buildArgentineEnhancedPacket(esClean).displayText
    : safeOrFail('B22', null, 'es');

  const b23 = safeOrFail('B23', ptClean, 'pt');

  // B24 우즈벡어 보호: 비-러시아어 오염 검증(uzClean)을 완전 통과한 경우에만 키릴 변환 실행!
  const b24 = uzClean ? uzbekLatinToCyrillicDisplay(uzClean) : safeOrFail('B24', null, 'uz');
  const b25 = safeOrFail('B25', kkClean, 'kk');

  const succeededCount = 25 - failedBlockIds.length;
  const allNetworkFailed = batch.allNetworkFailed && !enPivot && succeededCount === 0;

  const bundle: MultilingualSentenceBundle = {
    id: `custom_${Date.now()}`,
    titleKo: '사용자 자유 번역 문장 (25블록)',
    categoryTag: failedBlockIds.length > 0 ? '자유 번역 (부분 폴백)' : '자유 번역',
    sourceInput: query,
    koreanText: koText,
    chineseSimplifiedText: zhText,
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

  if (!allNetworkFailed && failedBlockIds.length === 0) {
    a35TranslationBundleLru.set(cacheKey, bundle);
  }

  return {
    bundle,
    failedBlockIds,
    succeededCount,
    allNetworkFailed,
  };
}
