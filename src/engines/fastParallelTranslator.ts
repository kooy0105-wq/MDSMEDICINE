// MDSMEDICINE · 쥐룡기어 V1.03 — 36블록 10초 이내 초고속 병렬 자유번역 엔진
// - 36회 중복 번역 → 19개 고유 기준 언어(fi, pl, ru, de, ar, en, sa, bn, bo, th, km, la, fr, es, pt, tr, tg, uz, kk)로 절반 축소
// - CONCURRENCY = 10 · 개별 타임아웃 6500ms · 전체 예산 9500ms (2라운드 3~7초 완주)
// - 기준 언어 1회 완료 즉시 짝꿍 사투리 슬롯 전체에 로컬 P2G(0ms) 분배 + 점진적 스트리밍 UI 갱신
// - 동일 문장 재입력 시 메모리 LRU + localStorage LRU 캐시 0ms 즉시 표시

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
  fetchGoogleGtxSingleWithMeta,
  fetchMyMemorySingle,
  inspectBlockContaminationA35,
  type SourceLangCodeA35,
} from './a35TranslationQueueGuard';
import { a35TranslationBundleLru } from '../utils/a35StorageLruGuard';
import { decodeHtmlEntities, hasRawHtmlEntity } from '../utils/htmlEntityDecoder';
import {
  detectInputLanguageInstant,
  normalizeLangCodeForGtx,
  resolveGtxDetectedLanguage,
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
import {
  SLOT_TO_ENGINE_ID_36,
  translateAll36BlocksUnder10s,
} from '../services/fastParallelTranslator10s';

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

export interface TranslateAll25Options {
  onPartialBundle?: (
    bundle: MultilingualSentenceBundle,
    completedSlotCount: number,
    detectedLanguage: DetectedLanguageResult,
  ) => void;
}

// 0ms 즉시 반환용 인메모리 완성 번들 LRU 캐시 (최대 32문장)
const MAX_MEM_BUNDLE_LRU = 32;
const memoryBundleLru = new Map<
  string,
  { bundle: MultilingualSentenceBundle; detectedLanguage: DetectedLanguageResult }
>();

function getMemoryBundleLru(key: string) {
  const hit = memoryBundleLru.get(key);
  if (hit) {
    memoryBundleLru.delete(key);
    memoryBundleLru.set(key, hit);
  }
  return hit ?? null;
}

function setMemoryBundleLru(
  key: string,
  val: { bundle: MultilingualSentenceBundle; detectedLanguage: DetectedLanguageResult },
) {
  if (memoryBundleLru.has(key)) memoryBundleLru.delete(key);
  memoryBundleLru.set(key, val);
  while (memoryBundleLru.size > MAX_MEM_BUNDLE_LRU) {
    const oldest = memoryBundleLru.keys().next().value;
    if (oldest === undefined) break;
    memoryBundleLru.delete(oldest);
  }
}

const ALL_36_ENGINE_IDS = Object.values(SLOT_TO_ENGINE_ID_36);

function createEmptyRawBlockTexts(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const id of ALL_36_ENGINE_IDS) {
    map[id] = '';
  }
  return map;
}

/**
 * 기준 언어 1회 번역 결과를 해당 언어권 사투리 슬롯(G01~G36)에 0ms 로컬 P2G로 즉시 분배
 */
function deriveEngineBlockText(
  engineId: string,
  baseText: string,
  standardSiblingText: string,
): { text: string; ukIpa?: string } {
  const clean = baseText.trim();
  if (!clean) return { text: '' };

  switch (engineId) {
    case 'B02':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'B02',
          standardSiblingText,
          buildPerapohjolaPacket(clean).displayText,
        ).displayText,
      };
    case 'B04':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'B04',
          standardSiblingText,
          compilePolishExtremeDialect(clean, 'B04_wielkopolska').displayText,
        ).displayText,
      };
    case 'B05':
      // B05 포드할레 구랄은 buildAllPackets/B05PodhaleGoralCoachCard에서 자체 7중 보호막 컴파일러 실행
      return { text: clean };
    case 'N01':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'N01',
          standardSiblingText,
          compilePolishExtremeDialect(clean, 'N01_silesian').displayText,
        ).displayText,
      };
    case 'N02':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'N02',
          standardSiblingText,
          compilePolishExtremeDialect(clean, 'N02_kuyavian').displayText,
        ).displayText,
      };
    case 'B07':
      // 🔒 G09(B07) 상트페테르부르크 V9 불가침 — buildAllPackets/B07SpbNativeCoachCard 자체 컴파일러 전권 위임
      return { text: clean };
    case 'B09':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'B09',
          standardSiblingText,
          buildPlattdeutschPacket(clean).displayText,
        ).displayText,
      };
    case 'N03':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'N03',
          standardSiblingText,
          buildGermanBavarianPacket(clean).displayText,
        ).displayText,
      };
    case 'N04':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'N04',
          standardSiblingText,
          buildGermanSwabianPacket(clean).displayText,
        ).displayText,
      };
    case 'B10':
      return { text: enrichArabicTashkeel(clean, 'msa') };
    case 'B11':
      return {
        text: ensureDialectTextDiffersFromStandard('B11', standardSiblingText, adaptArabicToMoroccanDarija(clean))
          .displayText,
      };
    case 'B12':
      return {
        text: ensureDialectTextDiffersFromStandard('B12', standardSiblingText, adaptArabicToAlgerianDarja(clean))
          .displayText,
      };
    case 'N05':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'N05',
          standardSiblingText,
          buildArabicEgyptianPacket(clean).displayText,
        ).displayText,
      };
    case 'N06':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'N06',
          standardSiblingText,
          buildArabicQatariPacket(clean).displayText,
        ).displayText,
      };
    case 'B14':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'B14',
          standardSiblingText,
          buildCanadianLocalizedPacket(clean, false).displayText,
        ).displayText,
      };
    case 'B15': {
      const uk = transformToBritishCitizenEnglish(clean);
      return { text: uk.displayText, ukIpa: uk.ipaText };
    }
    case 'B16':
      return { text: sanitizeClassicalFreeTranslation('B16', clean) };
    case 'B18':
      return { text: sanitizeClassicalFreeTranslation('B18', clean) };
    case 'B21':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'B21',
          standardSiblingText,
          buildColombianEnhancedPacket(clean).displayText,
        ).displayText,
      };
    case 'B22':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'B22',
          standardSiblingText,
          buildArgentineEnhancedPacket(clean).displayText,
        ).displayText,
      };
    case 'B24':
      return { text: uzbekLatinToCyrillicDisplay(clean) };
    default:
      return { text: clean };
  }
}

/**
 * 36블록 10초 이내 초고속 병렬 자유번역 메인 엔트리:
 * - 0단계: 오프라인 프리셋 & 메모리 LRU(0ms) & localStorage LRU 캐시 조회
 * - 1단계: 19개 고유 기준 언어 + 헤더(ko/zh-CN) CONCURRENCY=10 병렬 번역 (단 2라운드)
 * - 2단계: 기준 언어 1회 완료 즉시 짝꿍 사투리 슬롯 전체 0ms 로컬 P2G 분배 & 스트리밍 UI 갱신
 */
export async function translateAll25Blocks(
  rawInput: string,
  options?: TranslateAll25Options,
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

  const cacheKey = `v103_6x6_36block_fast10s_v2::${query.toLowerCase()}`;

  // 0-a) 메모리 LRU 캐시 히트 → 0ms 즉시 반환!
  const memHit = getMemoryBundleLru(cacheKey);
  if (memHit) {
    return {
      bundle: memHit.bundle,
      detectedLanguage: memHit.detectedLanguage,
      failedBlockIds: [],
      succeededCount: 36,
      allNetworkFailed: false,
    };
  }

  // 0-b) localStorage LRU-15 캐시 히트 → 0ms 즉시 반환!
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
    setMemoryBundleLru(cacheKey, { bundle: cachedBundle, detectedLanguage: cachedDetected });
    return {
      bundle: cachedBundle,
      detectedLanguage: cachedDetected,
      failedBlockIds: [],
      succeededCount: 36,
      allNetworkFailed: false,
    };
  }

  // ── 1단계: 19개 고유 기준 언어 CONCURRENCY = 10 병렬 번역 + 0ms 사투리 팬아웃 ──
  let detectedLanguage: DetectedLanguageResult = instantDetected;
  let sourceLang: SourceLangCodeA35 = normalizeLangCodeForGtx(instantDetected.code);
  let enPivot = sourceLang === 'en' ? query : '';
  let koText = sourceLang === 'ko' ? query : '';
  let zhText = sourceLang === 'zh-CN' ? query : '';
  let anyNetworkSuccess = sourceLang === 'en' || sourceLang === 'ko';
  let ukIpaOverride = '';

  const bundleId = `custom_${Date.now()}`;
  const rawBlockTexts = createEmptyRawBlockTexts();
  const standardTextByBaseLang: Record<string, string> = {};
  const completedEngineIds = new Set<string>();

  const buildCurrentBundle = (isFinal: boolean, failedCount: number): MultilingualSentenceBundle => ({
    id: bundleId,
    titleKo: isFinal ? '사용자 자유 번역 문장 (36블록)' : '실시간 스트리밍 번역 중 (36블록)...',
    categoryTag: !isFinal
      ? '초고속 스트리밍 번역 중'
      : failedCount > 0
        ? '자유 번역 (부분 폴백)'
        : '자유 번역',
    sourceInput: query,
    koreanText: koText || query,
    chineseSimplifiedText: zhText || enPivot || '',
    englishUsText: enPivot || rawBlockTexts.B13 || '',
    englishUkText: rawBlockTexts.B15 || '',
    rawBlockTexts: { ...rawBlockTexts },
    ipaOverrides: ukIpaOverride ? { B15: ukIpaOverride } : {},
  });

  const translateSingleBaseLang = async (
    text: string,
    targetLang: string,
    timeoutMs: number,
  ): Promise<string> => {
    const normTl = normalizeLangCodeForGtx(targetLang);

    // 입력 언어와 기준 언어가 같으면 네트워크 호출 0회 직통 통과! (단, en 추정 시 GTX 언어 확인은 ko 워커에서 수행)
    if (sourceLang !== 'auto' && sourceLang === normTl && (sourceLang !== 'en' || !/[À-ÿ]/.test(text))) {
      return text;
    }

    const useSl = sourceLang === 'en' && normTl === 'ko' ? 'auto' : sourceLang || 'auto';

    // 1차: Google GTX (6500ms 타임아웃)
    const meta = await fetchGoogleGtxSingleWithMeta(text, useSl, normTl, timeoutMs);
    if (meta) {
      anyNetworkSuccess = true;
      if (meta.detectedSourceLang && (normTl === 'en' || normTl === 'ko')) {
        detectedLanguage = resolveGtxDetectedLanguage(meta.detectedSourceLang, detectedLanguage);
        sourceLang = normalizeLangCodeForGtx(detectedLanguage.code);
      }
      if (!inspectBlockContaminationA35(meta.text, normTl, text, sourceLang).contaminated) {
        if (normTl === 'en') enPivot = meta.text;
        if (normTl === 'ko') koText = meta.text;
        if (normTl === 'zh-CN') zhText = meta.text;
        return meta.text;
      }
    }

    // 2차: 영어 피벗이 확보된 경우 en → targetLang 빠른 GTX 재시도 (소수어·고전어 오염 복구)
    const pivot = enPivot || rawBlockTexts.B13;
    if (pivot && normTl !== 'en') {
      const viaEn = await fetchGoogleGtxSingle(pivot, 'en', normTl, Math.min(4500, timeoutMs));
      if (viaEn) {
        anyNetworkSuccess = true;
        if (!inspectBlockContaminationA35(viaEn, normTl, text, sourceLang).contaminated) {
          if (normTl === 'ko') koText = viaEn;
          if (normTl === 'zh-CN') zhText = viaEn;
          return viaEn;
        }
      }

      // B16 산스크리트어(sa) 데바나가리 50% 미만 오염 시 즉시 힌디어(hi) 피벗 폴백
      if (normTl === 'sa') {
        const hiGtx = await fetchGoogleGtxSingle(pivot, 'en', 'hi', Math.min(3500, timeoutMs));
        if (hiGtx && !inspectBlockContaminationA35(hiGtx, 'sa', text, sourceLang).contaminated) {
          anyNetworkSuccess = true;
          return hiGtx;
        }
      }

      // 3차: MyMemory 백업 (오직 1·2차 실패 시에만)
      const mm = await fetchMyMemorySingle(pivot, 'en', normTl, Math.min(3500, timeoutMs));
      if (mm && !inspectBlockContaminationA35(mm, normTl, text, sourceLang).contaminated) {
        anyNetworkSuccess = true;
        return mm;
      }
    }

    return meta?.text ?? '';
  };

  await translateAll36BlocksUnder10s(query, {
    extraAuxLangs: ['ko', 'zh-CN'],
    // 핵심 다중 사투리 언어군(en, pl, de, ar, ru, es, fi, ko)을 1라운드(동시 10개)에 우선 투입!
    prioritizeLangs: ['en', 'ko', 'pl', 'ru', 'de', 'ar', 'es', 'fi', 'fr', 'zh-CN'],
    translateSingleBaseLang,
    onSlotTranslated: (slotId, baseLang, translatedText) => {
      const engineId = SLOT_TO_ENGINE_ID_36[slotId];
      if (!engineId) return;
      const cleanVal = decodeHtmlEntities(translatedText).trim();
      if (!cleanVal) return;

      // 첫 번째 슬롯(표준어)이 항상 먼저 들어오므로 표준어 형제 텍스트를 기록
      const isStandardSlot =
        !standardTextByBaseLang[baseLang] ||
        engineId === 'B01' ||
        engineId === 'B03' ||
        engineId === 'B06' ||
        engineId === 'B08' ||
        engineId === 'B10' ||
        engineId === 'B13' ||
        engineId === 'B20';

      const derived = deriveEngineBlockText(
        engineId,
        cleanVal,
        standardTextByBaseLang[baseLang] || cleanVal,
      );
      if (isStandardSlot) {
        standardTextByBaseLang[baseLang] = derived.text;
      }
      if (derived.ukIpa) {
        ukIpaOverride = derived.ukIpa;
      }
      rawBlockTexts[engineId] = derived.text;
      completedEngineIds.add(engineId);
    },
    onBaseLangFinished: (baseLang, targetSlots, translatedText) => {
      if (baseLang === 'ko' && translatedText) koText = translatedText;
      if (baseLang === 'zh-CN' && translatedText) zhText = translatedText;
      if (baseLang === 'en' && translatedText) enPivot = translatedText;

      // 기준 언어 1개가 끝날 때마다 즉시 UI에 점진적 스트리밍 반영!
      if (options?.onPartialBundle && targetSlots.length > 0) {
        options.onPartialBundle(
          buildCurrentBundle(false, 0),
          completedEngineIds.size,
          detectedLanguage,
        );
      }
    },
  });

  // 최종 무결성 검증 & 미완료 블록 안전 격리 (원문 누출 0% 차단)
  const failedBlockIds: string[] = [];
  const safeEnFallback =
    enPivot && !inspectBlockContaminationA35(enPivot, 'en', query, sourceLang).contaminated
      ? enPivot.trim()
      : '';

  for (const engineId of ALL_36_ENGINE_IDS) {
    if (!rawBlockTexts[engineId] || !rawBlockTexts[engineId].trim()) {
      failedBlockIds.push(engineId);
      rawBlockTexts[engineId] = safeEnFallback;
    }
  }

  const succeededCount = 36 - failedBlockIds.length;
  const allNetworkFailed = !anyNetworkSuccess && !safeEnFallback && succeededCount === 0;
  const finalBundle = buildCurrentBundle(true, failedBlockIds.length);

  if (!allNetworkFailed && failedBlockIds.length === 0) {
    setMemoryBundleLru(cacheKey, { bundle: finalBundle, detectedLanguage });
    a35TranslationBundleLru.set(cacheKey, {
      bundle: finalBundle,
      detectedLanguage,
    });
  }

  return {
    bundle: finalBundle,
    detectedLanguage,
    failedBlockIds,
    succeededCount,
    allNetworkFailed,
  };
}
