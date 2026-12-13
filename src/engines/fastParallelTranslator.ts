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
import { decodeHtmlEntities, hasRawHtmlEntity } from '../utils/htmlEntityDecoder';
import {
  detectInputLanguageInstant,
  type DetectedLanguageResult,
} from './translate/languageAutoDetector';
import { ensureDialectTextDiffersFromStandard } from './translate/dialectDifferentiationGate';
import {
  buildArabicEgyptianPacket,
  buildArabicQatariPacket,
  buildGermanBavarianPacket,
  buildGermanSwabianPacket,
} from './new_dialects/newDialectsP2gCompiler';
import { compilePolishExtremeDialect } from './polish/polishExtremeDialectCompiler';

const HANGUL_RE = /[가-힣]/;

export function hasKoreanHangul(text: string): boolean {
  return HANGUL_RE.test(text);
}

export function detectSourceLangCode(text: string): SourceLangCodeA35 {
  return detectSourceLangCodeA35(text);
}

export interface TranslateAll25Result {
  bundle: MultilingualSentenceBundle;
  detectedLanguage: DetectedLanguageResult;
  failedBlockIds: string[];
  succeededCount: number;
  allNetworkFailed: boolean;
}

/**
 * 25블록 실시간 병렬 자유번역 메인 엔트리 (Galaxy A35 제1보호층 + 전언어 Any-to-Any + 표준어/사투리 차별화 통합)
 * - 0단계: 오프라인 프리셋 & LRU-15 localStorage 캐시 조회
 * - 1~2단계: Google GTX sl=auto 언어 확정 + 14개 고유 타깃 언어 CONCURRENCY = 4 큐 + 0% 원문 누출 복구
 * - 3단계: 11개 방언 블록 로컬 파생 + 표준어↔사투리 100% 차별화 게이트 + B24 우즈벡 키릴 변환
 */
export async function translateAll25Blocks(
  rawInput: string,
): Promise<TranslateAll25Result> {
  const query = decodeHtmlEntities(rawInput).trim();
  const instantDetected = detectInputLanguageInstant(query);

  const offlineHit = CATCHPHRASE_BANK.find(
    (b) =>
      b.sourceInput.toLowerCase() === query.toLowerCase() ||
      b.koreanText.toLowerCase() === query.toLowerCase() ||
      b.englishUsText.toLowerCase() === query.toLowerCase(),
  );
  if (offlineHit) {
    return {
      bundle: offlineHit,
      detectedLanguage: { ...instantDetected, confidence: 100, source: 'gtx_confirmed' },
      failedBlockIds: [],
      succeededCount: 36,
      allNetworkFailed: false,
    };
  }

  // LRU-15 localStorage 번역 캐시 히트 (재입력 시 즉시 반환, 네트워크 0회)
  const cacheKey = `v103_6x6_36block_pl4ext_v1::${query.toLowerCase()}`;
  const cachedEntry = a35TranslationBundleLru.get(cacheKey) as
    | { bundle: MultilingualSentenceBundle; detectedLanguage?: DetectedLanguageResult }
    | MultilingualSentenceBundle
    | null;

  const cachedBundle =
    cachedEntry && 'bundle' in cachedEntry
      ? cachedEntry.bundle
      : (cachedEntry as MultilingualSentenceBundle | null);
  const cachedDetected =
    cachedEntry && 'bundle' in cachedEntry && cachedEntry.detectedLanguage
      ? cachedEntry.detectedLanguage
      : { ...instantDetected, source: 'gtx_confirmed' as const, confidence: 100 };

  if (
    cachedBundle &&
    cachedBundle.rawBlockTexts &&
    cachedBundle.rawBlockTexts.B06 &&
    cachedBundle.rawBlockTexts.N11 &&
    !hasRawHtmlEntity(JSON.stringify(cachedBundle.rawBlockTexts))
  ) {
    return {
      bundle: cachedBundle,
      detectedLanguage: cachedDetected,
      failedBlockIds: [],
      succeededCount: 36,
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

  // ── 3단계: 14개 고유 번역본 검증 + 11개 방언 블록 로컬 파생 & 표준어↔사투리 100% 차별화 게이트 ──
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
    // 원문 누출 절대 차단: 정상 영어 피벗이 있으면 영어로 안전 격리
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
  const boClean = isCleanTarget(langTexts.bo, 'bo') ? langTexts.bo.trim() : null;
  const thClean = isCleanTarget(langTexts.th, 'th') ? langTexts.th.trim() : null;
  const kmClean = isCleanTarget(langTexts.km, 'km') ? langTexts.km.trim() : null;
  const trClean = isCleanTarget(langTexts.tr, 'tr') ? langTexts.tr.trim() : null;
  const tgClean = isCleanTarget(langTexts.tg, 'tg') ? langTexts.tg.trim() : null;

  // 방언 17블록은 오직 오염 0% 검증을 통과한 베이스 언어에서만 로컬 파생 + 차별화 게이트 통과!
  const b01 = safeOrFail('B01', fiClean, 'fi');
  const b02 = fiClean
    ? ensureDialectTextDiffersFromStandard('B02', b01, buildPerapohjolaPacket(fiClean).displayText)
        .displayText
    : safeOrFail('B02', null, 'fi');

  const b03 = safeOrFail('B03', plClean, 'pl');
  const b04 = plClean
    ? ensureDialectTextDiffersFromStandard(
        'B04',
        b03,
        compilePolishExtremeDialect(plClean, 'B04_wielkopolska').displayText,
      ).displayText
    : safeOrFail('B04', null, 'pl');
  // B05 포드할레 구랄 V2는 buildAllPackets/B05PodhaleGoralCoachCard에서 자체 V2 컴파일러 실행
  const b05 = safeOrFail('B05', plClean, 'pl');
  const n01 = plClean
    ? ensureDialectTextDiffersFromStandard(
        'N01',
        b03,
        compilePolishExtremeDialect(plClean, 'N01_silesian').displayText,
      ).displayText
    : safeOrFail('N01', null, 'pl');
  const n02 = plClean
    ? ensureDialectTextDiffersFromStandard(
        'N02',
        b03,
        compilePolishExtremeDialect(plClean, 'N02_kuyavian').displayText,
      ).displayText
    : safeOrFail('N02', null, 'pl');

  const b06 = safeOrFail('B06', ruClean, 'ru');
  // B07 상트페테르부르크(G09)는 6중 불가침 방화벽 적용 — buildAllPackets/B07SpbNativeCoachCard 자체 컴파일러 전권 위임
  const b07 = safeOrFail('B07', ruClean, 'ru');

  const b08 = safeOrFail('B08', deClean, 'de');
  const b09 = deClean
    ? ensureDialectTextDiffersFromStandard('B09', b08, buildPlattdeutschPacket(deClean).displayText)
        .displayText
    : safeOrFail('B09', null, 'de');
  const n03 = deClean
    ? ensureDialectTextDiffersFromStandard(
        'N03',
        b08,
        buildGermanBavarianPacket(deClean).displayText,
      ).displayText
    : safeOrFail('N03', null, 'de');
  const n04 = deClean
    ? ensureDialectTextDiffersFromStandard(
        'N04',
        b08,
        buildGermanSwabianPacket(deClean).displayText,
      ).displayText
    : safeOrFail('N04', null, 'de');

  const b10 = arClean ? enrichArabicTashkeel(arClean, 'msa') : safeOrFail('B10', null, 'ar');
  const b11 = arClean
    ? ensureDialectTextDiffersFromStandard('B11', b10, adaptArabicToMoroccanDarija(arClean))
        .displayText
    : safeOrFail('B11', null, 'ar');
  const b12 = arClean
    ? ensureDialectTextDiffersFromStandard('B12', b10, adaptArabicToAlgerianDarja(arClean))
        .displayText
    : safeOrFail('B12', null, 'ar');
  const n05 = arClean
    ? ensureDialectTextDiffersFromStandard(
        'N05',
        b10,
        buildArabicEgyptianPacket(arClean).displayText,
      ).displayText
    : safeOrFail('N05', null, 'ar');
  const n06 = arClean
    ? ensureDialectTextDiffersFromStandard(
        'N06',
        b10,
        buildArabicQatariPacket(arClean).displayText,
      ).displayText
    : safeOrFail('N06', null, 'ar');

  const b13 = safeOrFail('B13', enPivot, 'en');
  const b14 = enPivot
    ? ensureDialectTextDiffersFromStandard(
        'B14',
        b13,
        buildCanadianLocalizedPacket(enPivot, false).displayText,
      ).displayText
    : safeOrFail('B14', null, 'en');
  const ukCitizen = enPivot ? transformToBritishCitizenEnglish(enPivot) : null;
  const b15 = ukCitizen ? ukCitizen.displayText : safeOrFail('B15', null, 'en');

  const b16 = saClean
    ? sanitizeClassicalFreeTranslation('B16', saClean)
    : safeOrFail('B16', null, 'sa');
  const b17 = safeOrFail('B17', bnClean, 'bn');
  const n07 = safeOrFail('N07', boClean, 'bo');
  const n08 = safeOrFail('N08', thClean, 'th');
  const n09 = safeOrFail('N09', kmClean, 'km');

  const b18 = laClean
    ? sanitizeClassicalFreeTranslation('B18', laClean)
    : safeOrFail('B18', null, 'la');
  const b19 = safeOrFail('B19', frClean, 'fr');

  const b20 = safeOrFail('B20', esClean, 'es');
  const b21 = esClean
    ? ensureDialectTextDiffersFromStandard(
        'B21',
        b20,
        buildColombianEnhancedPacket(esClean).displayText,
      ).displayText
    : safeOrFail('B21', null, 'es');
  const b22 = esClean
    ? ensureDialectTextDiffersFromStandard(
        'B22',
        b20,
        buildArgentineEnhancedPacket(esClean).displayText,
      ).displayText
    : safeOrFail('B22', null, 'es');

  const b23 = safeOrFail('B23', ptClean, 'pt');

  const n10 = safeOrFail('N10', trClean, 'tr');
  const n11 = safeOrFail('N11', tgClean, 'tg');

  // B24 우즈벡어 보호: 비-러시아어 오염 검증(uzClean)을 완전 통과한 경우에만 키릴 변환 실행!
  const b24 = uzClean ? uzbekLatinToCyrillicDisplay(uzClean) : safeOrFail('B24', null, 'uz');
  const b25 = safeOrFail('B25', kkClean, 'kk');

  const succeededCount = 36 - failedBlockIds.length;
  const allNetworkFailed = batch.allNetworkFailed && !enPivot && succeededCount === 0;

  const bundle: MultilingualSentenceBundle = {
    id: `custom_${Date.now()}`,
    titleKo: '사용자 자유 번역 문장 (36블록)',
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
      N01: n01,
      N02: n02,
      B06: b06,
      B07: b07,
      B08: b08,
      B09: b09,
      N03: n03,
      N04: n04,
      B10: b10,
      B11: b11,
      B12: b12,
      N05: n05,
      N06: n06,
      B13: b13,
      B14: b14,
      B15: b15,
      B16: b16,
      B17: b17,
      N07: n07,
      N08: n08,
      N09: n09,
      B18: b18,
      B19: b19,
      B20: b20,
      B21: b21,
      B22: b22,
      B23: b23,
      N10: n10,
      N11: n11,
      B24: b24,
      B25: b25,
    },
    ipaOverrides: ukCitizen ? { B15: ukCitizen.ipaText } : {},
  };

  if (!allNetworkFailed && failedBlockIds.length === 0) {
    a35TranslationBundleLru.set(cacheKey, {
      bundle,
      detectedLanguage: batch.detectedLanguage,
    });
  }

  return {
    bundle,
    detectedLanguage: batch.detectedLanguage,
    failedBlockIds,
    succeededCount,
    allNetworkFailed,
  };
}
