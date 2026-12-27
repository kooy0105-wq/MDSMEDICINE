// MDSMEDICINE · 쥐룡기어 V1.04 — 전 언어 범용(sl=auto 고정) 번역 파이프라인 통합 파사드
// - 클라이언트 휴리스틱 자동캐치 완전 삭제 + 모든 언어(네덜란드어·조지아어·한국어·영어·러시아어·아랍어 등) sl=auto 직접 번역
// - 표준어↔사투리 100% 차별화 게이트 + 49블록 빈칸 0% 보장

export {
  AUTO_UNIVERSAL_LANGUAGE_MODE,
  normalizeLangCodeForGtx,
  type DetectedLanguageResult,
} from './languageAutoDetector';

export {
  translateUniversal,
  normalizeTargetLang,
} from '../../services/universal36FastTranslator';

export {
  DIALECT_DIFFERENTIATION_MATRIX,
  ensureDialectTextDiffersFromStandard,
  auditDialectDifferentiation,
  type DialectPairEntry,
  type DialectFamilyEntry,
  type DialectAuditRow,
} from './dialectDifferentiationGate';

export {
  A35_TRANSLATION_CONCURRENCY,
  UNIQUE_TARGET_LANGS_14,
  fetchGoogleGtxSingle,
  fetchGoogleGtxSingleWithMeta,
  fetchMyMemorySingle,
  inspectBlockContaminationA35,
  translate14UniqueLanguagesWithA35Guard,
  type A35Batch14TranslationResult,
  type GtxSingleMetaResponse,
} from '../a35TranslationQueueGuard';

export {
  translateAll25Blocks as translateAnyToAny25Blocks,
  type TranslateAll25Result,
} from '../fastParallelTranslator';
