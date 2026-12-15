// MDSMEDICINE · 쥐룡기어 V1.03 — 36블록 빈칸 0% 보장 · 5~8초 초고속 병렬 자유번역 어댑터
// - universal36FastTranslator.ts (CONCURRENCY=5, 60ms 스태거링, GTX→Clients5→MyMemory 3중 폴백, bo/sa/tg/la 피벗) 직결
// - 19개 고유 기준 언어 1회 번역 → 36블록(G01~G36) 짝꿍 사투리 슬롯 0ms 로컬 P2G 팬아웃
// - onSlotReady 스트리밍 콜백으로 1~2초 만에 카드 실시간 렌더링 + 빈칸("") 0% 보장
// - 🔒 G09(B07) 상트페테르부르크 V9.1(ьэ·О강세 보호) 및 폴란드 4대 사투리 7중 보호막 100% 보존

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
  SLOT_TO_ENGINE_ID_49_RESILIENT,
  TRANS_49_ZERO_EMPTY_CONFIG,
  translateAll36BlocksResilient,
  translateSingleLanguageResilient,
} from '../services/universal36FastTranslator';
import { compileNBlockDialect } from './nBlocks/nBlocksDialectCompiler';
import { getNBlockDialectIdForBlockId } from './nBlocks/nBlocksAudioProfile';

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

const ALL_49_ENGINE_IDS = Object.values(SLOT_TO_ENGINE_ID_49_RESILIENT);

function hasAll49BlocksPopulated(rawBlockTexts: Record<string, string> | undefined): boolean {
  if (!rawBlockTexts) return false;
  return ALL_49_ENGINE_IDS.every(
    (id) => typeof rawBlockTexts[id] === 'string' && rawBlockTexts[id].trim().length > 0,
  );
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
      // 🔒 G09(B07) 상트페테르부르크 V9.1 불가침 — buildAllPackets/B07SpbNativeCoachCard 자체 컴파일러 전권 위임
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
        text: ensureDialectTextDiffersFromStandard(
          'B11',
          standardSiblingText,
          adaptArabicToMoroccanDarija(clean),
        ).displayText,
      };
    case 'B12':
      return {
        text: ensureDialectTextDiffersFromStandard(
          'B12',
          standardSiblingText,
          adaptArabicToAlgerianDarja(clean),
        ).displayText,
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
      return { text: sanitizeClassicalFreeTranslation('B16', clean) || clean };
    case 'B18':
      return { text: sanitizeClassicalFreeTranslation('B18', clean) || clean };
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
    case 'N38':
    case 'N39':
      // N38 림뷔르흐 / N39 북홀란드 — SPb급 인터랙티브 매핑 컴파일러(buildAllPackets/DutchDialectCoachCard)에 표준 원문 그대로 전달
      return { text: clean };
    default: {
      const nDialectId = getNBlockDialectIdForBlockId(engineId);
      if (nDialectId) {
        const compiled = compileNBlockDialect(nDialectId, clean);
        return { text: compiled.dialectDisplayText || clean };
      }
      return { text: clean };
    }
  }
}

/**
 * 36블록 5~8초 이내 빈칸 0% 초고속 병렬 자유번역 메인 엔트리:
 * - 0단계: 오프라인 프리셋 & 메모리 LRU(0ms) & localStorage LRU 캐시 조회
 * - 1단계: universal36FastTranslator (CONCURRENCY=5, 60ms 스태거링, GTX→Clients5→MyMemory 3중 폴백, bo/sa/tg/la 피벗)
 * - 2단계: onSlotReady 콜백 즉시 스트리밍 렌더링 + 36블록 빈칸("") 0% 보장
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
      succeededCount: 49,
      allNetworkFailed: false,
    };
  }

  const cacheKey = `${TRANS_49_ZERO_EMPTY_CONFIG.cachePrefix}${query.toLowerCase()}`;

  // 0-a) 메모리 LRU 캐시 히트 → 0ms 즉시 반환!
  const memHit = getMemoryBundleLru(cacheKey);
  if (memHit && hasAll49BlocksPopulated(memHit.bundle.rawBlockTexts)) {
    return {
      bundle: memHit.bundle,
      detectedLanguage: memHit.detectedLanguage,
      failedBlockIds: [],
      succeededCount: 49,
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
    hasAll49BlocksPopulated(cachedBundle.rawBlockTexts) &&
    !hasRawHtmlEntity(JSON.stringify(cachedBundle.rawBlockTexts))
  ) {
    setMemoryBundleLru(cacheKey, { bundle: cachedBundle, detectedLanguage: cachedDetected });
    return {
      bundle: cachedBundle,
      detectedLanguage: cachedDetected,
      failedBlockIds: [],
      succeededCount: 49,
      allNetworkFailed: false,
    };
  }

  // ── 1단계: 27개 고유 기준언어 CONCURRENCY=6 + 3중 폴백 병렬 번역 + onSlotReady 스트리밍 ──
  let detectedLanguage: DetectedLanguageResult = instantDetected;
  let sourceLang: SourceLangCodeA35 = normalizeLangCodeForGtx(instantDetected.code);
  let enPivot = sourceLang === 'en' ? query : '';
  let koText = sourceLang === 'ko' ? query : '';
  let zhText = sourceLang === 'zh-CN' ? query : '';
  let ukIpaOverride = '';

  const bundleId = `custom_${Date.now()}`;
  const rawBlockTexts: Record<string, string> = {};
  const standardTextByBaseLang: Record<string, string> = {};
  const completedEngineIds = new Set<string>();
  let nonEchoTranslations = 0;

  const buildCurrentBundle = (isFinal: boolean): MultilingualSentenceBundle => {
    const fallbackDisplay = enPivot || query;
    const filledTexts: Record<string, string> = {};
    for (const id of ALL_49_ENGINE_IDS) {
      const existing = rawBlockTexts[id]?.trim();
      filledTexts[id] = existing || (isFinal ? fallbackDisplay : '⏳ 번역 중...');
    }
    return {
      id: bundleId,
      titleKo: isFinal ? '사용자 자유 번역 문장 (49블록)' : '실시간 스트리밍 번역 중 (49블록)...',
      categoryTag: isFinal ? '자유 번역 (49블록 완료)' : '초고속 스트리밍 번역 중',
      sourceInput: query,
      koreanText: koText || query,
      chineseSimplifiedText: zhText || enPivot || query,
      englishUsText: enPivot || filledTexts.B13 || query,
      englishUkText: filledTexts.B15 || enPivot || query,
      rawBlockTexts: filledTexts,
      ipaOverrides: ukIpaOverride ? { B15: ukIpaOverride } : {},
    };
  };

  // 헤더용 한국어·중국어(간체) 번역도 19개 기준언어와 동시에 병렬 실행 (동일 언어면 0ms)
  const auxPromise = Promise.all([
    sourceLang === 'ko'
      ? Promise.resolve(query)
      : translateSingleLanguageResilient(query, sourceLang, 'ko', {
          onDetectedSourceLang: (code) => {
            detectedLanguage = resolveGtxDetectedLanguage(code, detectedLanguage);
            sourceLang = normalizeLangCodeForGtx(detectedLanguage.code);
          },
        }),
    sourceLang === 'zh-CN'
      ? Promise.resolve(query)
      : translateSingleLanguageResilient(query, sourceLang, 'zh-CN'),
  ]).then(([koRes, zhRes]) => {
    if (koRes && koRes.trim()) koText = koRes.trim();
    if (zhRes && zhRes.trim()) zhText = zhRes.trim();
  });

  await Promise.all([
    auxPromise,
    translateAll36BlocksResilient({
      sourceText: query,
      detectedSourceLang: sourceLang,
      onDetectedSourceLang: (code) => {
        detectedLanguage = resolveGtxDetectedLanguage(code, detectedLanguage);
        sourceLang = normalizeLangCodeForGtx(detectedLanguage.code);
      },
      compileSlotDialectAndTts: (slotId, baseLang, baseTranslated) => {
        const engineId = SLOT_TO_ENGINE_ID_49_RESILIENT[slotId];
        const cleanVal = decodeHtmlEntities(baseTranslated).trim();
        if (!engineId || !cleanVal) {
          return { dialectText: cleanVal, ttsText: cleanVal };
        }
        const isStandardSlot =
          !standardTextByBaseLang[baseLang] ||
          engineId === 'B01' ||
          engineId === 'B03' ||
          engineId === 'B06' ||
          engineId === 'B08' ||
          engineId === 'B10' ||
          engineId === 'B13' ||
          engineId === 'B20' ||
          engineId === 'N37';

        const derived = deriveEngineBlockText(
          engineId,
          cleanVal,
          standardTextByBaseLang[baseLang] || cleanVal,
        );
        if (isStandardSlot && derived.text) {
          standardTextByBaseLang[baseLang] = derived.text;
        }
        if (derived.ukIpa) {
          ukIpaOverride = derived.ukIpa;
        }
        return {
          dialectText: derived.text || cleanVal,
          ttsText: derived.text || cleanVal,
        };
      },
      onSlotReady: (payload) => {
        const engineId = SLOT_TO_ENGINE_ID_49_RESILIENT[payload.slotId];
        if (!engineId) return;
        const textOut =
          decodeHtmlEntities(payload.dialectCompiledText).trim() ||
          decodeHtmlEntities(payload.baseText).trim() ||
          enPivot ||
          query;
        if (payload.baseLang === 'en' && payload.baseText.trim()) {
          enPivot = payload.baseText.trim();
        }
        if (textOut !== query || payload.baseLang === sourceLang) {
          nonEchoTranslations++;
        }
        rawBlockTexts[engineId] = textOut;
        completedEngineIds.add(engineId);
      },
      onBaseLangComplete: () => {
        // 기준 언어 1개(및 짝꿍 사투리 슬롯 전체)가 끝날 때마다 즉시 스트리밍 렌더링!
        if (options?.onPartialBundle && completedEngineIds.size > 0) {
          options.onPartialBundle(
            buildCurrentBundle(false),
            completedEngineIds.size,
            detectedLanguage,
          );
        }
      },
    }),
  ]);

  // 최종 무결성 검증: 49블록 중 단 1칸도 빈칸("")이 남지 않도록 100% 보장
  const failedBlockIds: string[] = [];
  const finalFallback = enPivot.trim() || query;
  for (const engineId of ALL_49_ENGINE_IDS) {
    if (!rawBlockTexts[engineId] || !rawBlockTexts[engineId].trim()) {
      rawBlockTexts[engineId] = finalFallback;
      failedBlockIds.push(engineId);
    }
  }

  const allNetworkFailed = nonEchoTranslations === 0 && !enPivot;
  const finalBundle = buildCurrentBundle(true);

  if (!allNetworkFailed && hasAll49BlocksPopulated(finalBundle.rawBlockTexts)) {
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
    succeededCount: 49 - failedBlockIds.length,
    allNetworkFailed,
  };
}
