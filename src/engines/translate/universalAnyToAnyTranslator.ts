// MDSMEDICINE · 쥐룡기어 V1.02 — 구글 번역기급 전언어(Any-to-Any) 번역 파이프라인 통합 파사드
// - 실시간 로컬 언어 감지(<5ms) + Google GTX sl=auto 실제 감지 코드 확정
// - Galaxy A35 최적 동시성(CONCURRENCY = 4) 14개 고유 기준 언어 번역 + HTML 엔티티 1순위 디코딩
// - 전언어 원문 누출 0% 영어 피벗 자동 복구 + 표준어↔사투리 100% 차별화 강제 게이트

export {
  detectInputLanguageInstant,
  resolveGtxDetectedLanguage,
  normalizeLangCodeForGtx,
  type DetectedLanguageResult,
  type LanguageDetectionProfile,
} from './languageAutoDetector';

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
