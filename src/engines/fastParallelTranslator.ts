// MDSMEDICINE · 쥐룡기어 V1.04 — 49블록 빈칸 0% 보장 · 전 언어 범용(sl=auto 고정) 초고속 병렬 자유번역 어댑터
// - 클라이언트 휴리스틱 자동캐치(detectInputLanguageInstant) 및 sourceLang === targetLang 스킵 로직 완전 삭제
// - universal36FastTranslator.ts (sl=auto 고정, CONCURRENCY=6, 55ms 스태거링, GTX→Clients5→MyMemory 3중 폴백) 직결
// - 27개 고유 기준 언어 1회 번역 → 49블록(G01~G36 + N37~N49) 짝꿍 사투리 슬롯 0ms 로컬 P2G 팬아웃
// - 🔒 G09(B07) 상트페테르부르크 V1.04(살아숨쉰1·2 · 발트 귀족 오까니예 · 4대 핀셋 수정), N38/N39 네덜란드 자안담·5중 방화벽, 폴란드 4대 사투리 7중 보호막 100% 보존

import { CATCHPHRASE_BANK, type MultilingualSentenceBundle } from '../engine/mdsSpecs';
import {
  adaptArabicToAlgerianDarja,
  adaptArabicToMoroccanDarija,
  enrichArabicTashkeel,
} from './arabicTashkeelEnricher';
import { transformToBritishCitizenEnglish } from './britishCitizenEngine';
import { uzbekLatinToCyrillicDisplay } from './uzbekCyrillicP2gEngine';
import { buildChagataiPersoArabicPacket } from './chagatai/chagataiPersoArabicEngine';
import {
  buildArgentineEnhancedPacket,
  buildColombianEnhancedPacket,
  buildPerapohjolaPacket,
  buildPlattdeutschPacket,
} from './v102DialectAccentEngines';
import { buildCanadianLocalizedPacket } from './v102EnglishDialectEngines';
import { sanitizeClassicalFreeTranslation } from './dualLayerProtectionGuard';
import type { SourceLangCodeA35 } from './a35TranslationQueueGuard';
import { a35TranslationBundleLru } from '../utils/a35StorageLruGuard';
import { decodeHtmlEntities, hasRawHtmlEntity } from '../utils/htmlEntityDecoder';
import {
  AUTO_UNIVERSAL_LANGUAGE_MODE,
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

/**
 * [V1.04] 클라이언트 휴리스틱 추측 삭제 — 항상 'auto' 반환
 */
export function detectSourceLangCode(_text: string): SourceLangCodeA35 {
  return 'auto';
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
  ) => void;
}

// 0ms 즉시 반환용 인메모리 완성 번들 LRU 캐시 (최대 32문장)
const MAX_MEM_BUNDLE_LRU = 32;
const memoryBundleLru = new Map<string, MultilingualSentenceBundle>();

function getMemoryBundleLru(key: string): MultilingualSentenceBundle | null {
  const hit = memoryBundleLru.get(key);
  if (hit) {
    memoryBundleLru.delete(key);
    memoryBundleLru.set(key, hit);
  }
  return hit ?? null;
}

function setMemoryBundleLru(key: string, bundle: MultilingualSentenceBundle): void {
  if (memoryBundleLru.has(key)) memoryBundleLru.delete(key);
  memoryBundleLru.set(key, bundle);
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
 * 기준 언어 1회 번역 결과를 해당 언어권 사투리 슬롯(G01~G36 + N37~N49)에 0ms 로컬 P2G로 즉시 분배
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
      // 🔒 G09(B07) 상트페테르부르크 V1.04 불가침 — buildAllPackets/B07SpbNativeCoachCard 자체 컴파일러 전권 위임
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
      // N38 림뷔르흐 / N39 북홀란드(자안담 포함) — SPb급 인터랙티브 매핑 컴파일러(buildAllPackets/DutchDialectCoachCard)에 표준 원문 그대로 전달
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
 * 49블록 빈칸 0% 전 언어 범용(sl=auto 고정) 초고속 병렬 자유번역 메인 엔트리:
 * - 0단계: 오프라인 프리셋 & 메모리 LRU(0ms) & localStorage LRU 캐시 조회
 * - 1단계: universal36FastTranslator (sl=auto 고정, CONCURRENCY=6, 55ms 스태거링, GTX→Clients5→MyMemory 3중 폴백)
 * - 2단계: onSlotReady 콜백 즉시 스트리밍 렌더링 + 49블록 빈칸("") 0% 보장
 */
export async function translateAll25Blocks(
  rawInput: string,
  options?: TranslateAll25Options,
): Promise<TranslateAll25Result> {
  const query = decodeHtmlEntities(rawInput).trim();

  const offlineHit = CATCHPHRASE_BANK.find(
    (b) =>
      b.sourceInput.toLowerCase() === query.toLowerCase() ||
      b.koreanText.toLowerCase() === query.toLowerCase() ||
      b.englishUsText.toLowerCase() === query.toLowerCase(),
  );
  if (offlineHit) {
    return {
      bundle: offlineHit,
      detectedLanguage: AUTO_UNIVERSAL_LANGUAGE_MODE,
      failedBlockIds: [],
      succeededCount: 49,
      allNetworkFailed: false,
    };
  }

  const cacheKey = `${TRANS_49_ZERO_EMPTY_CONFIG.cachePrefix}${query.toLowerCase()}`;

  // 0-a) 메모리 LRU 캐시 히트 → 0ms 즉시 반환!
  const memHit = getMemoryBundleLru(cacheKey);
  if (memHit && hasAll49BlocksPopulated(memHit.rawBlockTexts)) {
    return {
      bundle: memHit,
      detectedLanguage: AUTO_UNIVERSAL_LANGUAGE_MODE,
      failedBlockIds: [],
      succeededCount: 49,
      allNetworkFailed: false,
    };
  }

  // 0-b) localStorage LRU-15 캐시 히트 → 0ms 즉시 반환!
  const cachedEntry = a35TranslationBundleLru.get(cacheKey) as
    | { bundle: MultilingualSentenceBundle }
    | MultilingualSentenceBundle
    | null;
  const cachedBundle =
    cachedEntry && 'bundle' in cachedEntry
      ? cachedEntry.bundle
      : (cachedEntry as MultilingualSentenceBundle | null);

  if (
    cachedBundle &&
    hasAll49BlocksPopulated(cachedBundle.rawBlockTexts) &&
    !hasRawHtmlEntity(JSON.stringify(cachedBundle.rawBlockTexts))
  ) {
    setMemoryBundleLru(cacheKey, cachedBundle);
    return {
      bundle: cachedBundle,
      detectedLanguage: AUTO_UNIVERSAL_LANGUAGE_MODE,
      failedBlockIds: [],
      succeededCount: 49,
      allNetworkFailed: false,
    };
  }

  // ── 1단계: 27개 고유 기준언어 sl=auto 고정 · CONCURRENCY=6 + 3중 폴백 병렬 번역 + onSlotReady 스트리밍 ──
  let enPivot = '';
  let koText = '';
  let zhText = '';
  let tajikCompanionText = '';
  let ukIpaOverride = '';
  let auxNetworkSuccess = 0;

  const bundleId = `custom_${Date.now()}`;
  const rawBlockTexts: Record<string, string> = {};
  const standardTextByBaseLang: Record<string, string> = {};
  const completedEngineIds = new Set<string>();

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
      tajikCompanionText: tajikCompanionText || undefined,
      rawBlockTexts: filledTexts,
      ipaOverrides: ukIpaOverride ? { B15: ukIpaOverride } : {},
    };
  };

  // 헤더용 한국어·중국어(간체) 번역도 클라이언트 추측 스킵 없이 항상 sl=auto로 병렬 실행
  const auxPromise = Promise.all([
    translateSingleLanguageResilient(query, 'auto', 'ko', {
      onNetworkSuccess: () => {
        auxNetworkSuccess++;
      },
    }),
    translateSingleLanguageResilient(query, 'auto', 'zh-CN', {
      onNetworkSuccess: () => {
        auxNetworkSuccess++;
      },
    }),
  ]).then(([koRes, zhRes]) => {
    if (koRes && koRes.trim()) koText = koRes.trim();
    if (zhRes && zhRes.trim()) zhText = zhRes.trim();
  });

  const [, batchResult] = await Promise.all([
    auxPromise,
    translateAll36BlocksResilient({
      sourceText: query,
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
        if (payload.baseLang === 'tg' && textOut) {
          // 우즈벡어(B24/G35) 슬롯의 [🇹🇯 타지키스탄어 ON] 토글용 타지크어(tg) 원문 보존
          tajikCompanionText = textOut;
          if (!rawBlockTexts.N11) {
            rawBlockTexts.N11 = rawBlockTexts.B24
              ? buildChagataiPersoArabicPacket(rawBlockTexts.B24).displayText
              : textOut;
          }
          completedEngineIds.add('N11');
          return;
        }
        rawBlockTexts[engineId] = textOut;
        if (engineId === 'B24') {
          // G34(N11) 차가타이어 슬롯: 우즈벡어(uz) 번역문을 이란문자(페르시아-아랍) 차가타이어로 자동 매핑
          const uzBase = decodeHtmlEntities(payload.baseText).trim() || textOut;
          rawBlockTexts.N11 = buildChagataiPersoArabicPacket(uzBase).displayText;
          completedEngineIds.add('N11');
        }
        completedEngineIds.add(engineId);
      },
      onBaseLangComplete: () => {
        // 기준 언어 1개(및 짝꿍 사투리 슬롯 전체)가 끝날 때마다 즉시 스트리밍 렌더링!
        if (options?.onPartialBundle && completedEngineIds.size > 0) {
          options.onPartialBundle(buildCurrentBundle(false), completedEngineIds.size);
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
  // N11 차가타이어는 항상 B24 우즈벡어 원문에서 매핑되도록 최종 동기화
  if (rawBlockTexts.B24 && rawBlockTexts.B24.trim()) {
    rawBlockTexts.N11 = buildChagataiPersoArabicPacket(rawBlockTexts.B24).displayText;
  }

  const allNetworkFailed = batchResult.networkSuccessCount === 0 && auxNetworkSuccess === 0;
  const finalBundle = buildCurrentBundle(true);

  if (!allNetworkFailed && hasAll49BlocksPopulated(finalBundle.rawBlockTexts)) {
    setMemoryBundleLru(cacheKey, finalBundle);
    a35TranslationBundleLru.set(cacheKey, {
      bundle: finalBundle,
    });
  }

  return {
    bundle: finalBundle,
    detectedLanguage: AUTO_UNIVERSAL_LANGUAGE_MODE,
    failedBlockIds,
    succeededCount: 49 - failedBlockIds.length,
    allNetworkFailed,
  };
}
