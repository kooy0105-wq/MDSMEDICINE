import {
  buildSpbStage2RetryText,
  chunkSpbTextForTts,
  compileSingleWordAntiDrift,
  compileSpbP2g,
  compileWordFourTierEkanye,
  compileWordWithBoostedEkanye,
  executeSpbTts3StageDegradation,
  resolveConfirmedSpbStressIndex,
  runSpbAristocratGoldenSelfTest,
  runSpbGoldenSelfTest,
  runStage7TtsSafetySanitizer,
  splitRussianTtsChunksSub85,
  SPB_GOLDEN_TESTS_V1,
  SPB_GOLDEN_TESTS_V2,
  SPB_GOLDEN_TESTS_V3,
  SPB_GOLDEN_TESTS_V4,
  SPB_RULES_V1,
  SPB_RULES_V2,
  SPB_RULES_V3,
  SPB_RULES_V4,
  type EkanyeBoostLevel,
  type Spb3StageTtsExecutionParams,
  type SpbGoldenSelfTestReport,
  type SpbGoldenTestItemResult,
  type SpbJsonCompileOptions,
  type SpbJsonCompileResult,
  type SpbWordStageTrace,
} from './spbJsonRuleEngine';
import {
  applySpbEraDialect,
  normalize1841OrthographyForTts,
  resolveNullWithEraGloss,
  SPB_3500_DICT_COUNT,
  SPB_ERA_META,
  type SpbEraMode,
  type SpbEraSubstitution,
  type SpbEraTransformResult,
} from './spbEraDialectEngine';
import {
  assertUniversalStressCoverage,
  B07_SSOT_MANIFEST,
  enforceUniversalStressCoverage,
  formatWordWithAcuteStress,
  getRussianVowelIndices,
  resolveUniversalRussianStressIndex,
  sanitizeForEdgeTtsFirewall5,
  type UniversalStressSource,
} from './spbUniversalStressCompiler';
import spbFirewall5GoldenJson from './spb_universal_stress_golden_v103.json';
import {
  applySpbAlive2EYaRules,
  applySpbAlive2EYaSafe,
  applySpbAlive2IceRule,
  applySpbAlive2IceToWord,
  compileSpbAlive2Ice,
  dedupeDoubleSoftSignE,
  SPB_ALIVE2_ICE_CONFIG,
  type SpbAlive2IceCompileFlags,
} from './spbAlive2IceCompiler';
import {
  applyLoanwordPartialOkanye,
  applyLoanwordPartialOkanyeToWord,
  applySpbAlive2BalticOkanye,
  applySpbIceOkanyeBoost,
  applySpbIceOkanyeBoostToWord,
  CORE_PRETONIC_OKANYE_MAP,
  EXACT_BALTIC_OKANYE_MAP,
  LOANWORD_OKANYE_MAP,
  SPB_OKANYE_PATCH_CONFIG,
} from './spbOkanyeEngine';
import {
  compileLivingSpbHyperMax,
  getStressedVowelChar,
  injectStrongUnstressedSoftE,
  injectStrongUnstressedSoftEWithMeta,
  LIVING_SPB_HYPER_GOLDEN_V5,
  LIVING_SPB_HYPER_RULES_V5,
  normalizeSpbFlatIntonation,
  runLivingSpbHyperMaxGoldenSelfTest,
  runSpbLivingSoftEV9GoldenSelfTest,
  runSpbLivingSoftEV9_1GoldenSelfTest,
  runSpbYatAristocratV2GoldenSelfTest,
  shouldInjectUnstressedSoftE,
  SPB_LIVING_SOFT_E_GOLDEN_V9,
  SPB_LIVING_SOFT_E_GOLDEN_V9_1,
  SPB_LIVING_SOFT_E_V9_CONFIG,
  SPB_LIVING_SOFT_E_V9_1_CONFIG,
  SPB_LIVING_V9_CACHE_PREFIX,
  SPB_LIVING_V9_1_CACHE_PREFIX,
  splitFlatIntonationChunks,
  type LivingSpbHyperCompileFlags,
  type LivingSpbHyperGoldenItemResult,
  type LivingSpbHyperResult,
  type LivingSpbHyperWordTrace,
  type SoftEInjectionResult,
  type SpbLivingSoftEV9GoldenItemResult,
  type SpbYatGoldenItemResult,
} from './spbLivingHyperMaxCompiler';
import {
  normalizeOldOrthographyYatSafe,
  stripDuplicateAcuteOnYo,
  YAT_ARISTOCRAT_GOLDEN_V2,
  YAT_PROSODY_CONFIG_V2,
} from './spbYatSafeNormalizer';
import {
  applySpbAristocratAudioShaping,
  SPB_ARISTOCRAT_PLAYBACK_RATE,
  SPB_INTER_CHUNK_POISE_MS,
} from './spbAristocratAudioShaper';
import {
  applyUniversalSpbPlaybackProfile,
  buildUniversalSpbFlatChunks,
  splitRussianAristocraticBreath,
  splitRussianBreathSafe,
  SPB_UNIVERSAL_INTER_CHUNK_PAUSE_MS,
  SPB_UNIVERSAL_LIVING_PLAYBACK_RATE,
  SPB_UNIVERSAL_LIVING_PRESERVES_PITCH,
  SPB_UNIVERSAL_LIVING_V8_CONFIG,
  type SpbUniversalCompiledPacket,
  type SpbUniversalWordToken,
} from './spbUniversalLivingEngine';
import type { SpbLexicalHit } from './spbLexicalInflectionAdapter';

export type SpbDialectEra = SpbEraMode;

export {
  applyLoanwordPartialOkanye,
  applyLoanwordPartialOkanyeToWord,
  applySpbAlive2BalticOkanye,
  applySpbAlive2EYaRules,
  applySpbAlive2EYaSafe,
  applySpbAlive2IceRule,
  applySpbAlive2IceToWord,
  applySpbAristocratAudioShaping,
  applySpbEraDialect,
  applySpbIceOkanyeBoost,
  applySpbIceOkanyeBoostToWord,
  applyUniversalSpbPlaybackProfile,
  assertUniversalStressCoverage,
  compileSpbAlive2Ice,
  CORE_PRETONIC_OKANYE_MAP,
  dedupeDoubleSoftSignE,
  EXACT_BALTIC_OKANYE_MAP,
  LOANWORD_OKANYE_MAP,
  SPB_ALIVE2_ICE_CONFIG,
  SPB_OKANYE_PATCH_CONFIG,
  B07_SSOT_MANIFEST,
  buildSpbStage2RetryText,
  buildUniversalSpbFlatChunks,
  splitRussianAristocraticBreath,
  splitRussianBreathSafe,
  chunkSpbTextForTts,
  compileLivingSpbHyperMax,
  compileSingleWordAntiDrift,
  compileSpbP2g,
  compileWordFourTierEkanye,
  compileWordWithBoostedEkanye,
  enforceUniversalStressCoverage,
  executeSpbTts3StageDegradation,
  formatWordWithAcuteStress,
  getRussianVowelIndices,
  getStressedVowelChar,
  injectStrongUnstressedSoftE,
  injectStrongUnstressedSoftEWithMeta,
  LIVING_SPB_HYPER_GOLDEN_V5,
  LIVING_SPB_HYPER_RULES_V5,
  normalize1841OrthographyForTts,
  normalizeOldOrthographyYatSafe,
  normalizeSpbFlatIntonation,
  resolveConfirmedSpbStressIndex,
  resolveNullWithEraGloss,
  resolveUniversalRussianStressIndex,
  runLivingSpbHyperMaxGoldenSelfTest,
  runSpbAristocratGoldenSelfTest,
  runSpbGoldenSelfTest,
  runSpbLivingSoftEV9GoldenSelfTest,
  runSpbLivingSoftEV9_1GoldenSelfTest,
  runSpbYatAristocratV2GoldenSelfTest,
  runStage7TtsSafetySanitizer,
  sanitizeForEdgeTtsFirewall5,
  shouldInjectUnstressedSoftE,
  SPB_ARISTOCRAT_PLAYBACK_RATE,
  SPB_INTER_CHUNK_POISE_MS,
  SPB_LIVING_SOFT_E_GOLDEN_V9,
  SPB_LIVING_SOFT_E_GOLDEN_V9_1,
  SPB_LIVING_SOFT_E_V9_CONFIG,
  SPB_LIVING_SOFT_E_V9_1_CONFIG,
  SPB_LIVING_V9_CACHE_PREFIX,
  SPB_LIVING_V9_1_CACHE_PREFIX,
  type SoftEInjectionResult,
  SPB_UNIVERSAL_INTER_CHUNK_PAUSE_MS,
  SPB_UNIVERSAL_LIVING_PLAYBACK_RATE,
  SPB_UNIVERSAL_LIVING_PRESERVES_PITCH,
  SPB_UNIVERSAL_LIVING_V8_CONFIG,
  splitFlatIntonationChunks,
  splitRussianTtsChunksSub85,
  SPB_3500_DICT_COUNT,
  SPB_ERA_META,
  SPB_GOLDEN_TESTS_V1,
  SPB_GOLDEN_TESTS_V2,
  SPB_GOLDEN_TESTS_V3,
  SPB_GOLDEN_TESTS_V4,
  SPB_RULES_V1,
  SPB_RULES_V2,
  SPB_RULES_V3,
  SPB_RULES_V4,
  stripDuplicateAcuteOnYo,
  YAT_ARISTOCRAT_GOLDEN_V2,
  YAT_PROSODY_CONFIG_V2,
  type EkanyeBoostLevel,
  type LivingSpbHyperCompileFlags,
  type LivingSpbHyperGoldenItemResult,
  type LivingSpbHyperResult,
  type LivingSpbHyperWordTrace,
  type Spb3StageTtsExecutionParams,
  type SpbAlive2IceCompileFlags,
  type SpbEraMode,
  type SpbEraSubstitution,
  type SpbEraTransformResult,
  type SpbGoldenSelfTestReport,
  type SpbGoldenTestItemResult,
  type SpbJsonCompileOptions,
  type SpbJsonCompileResult,
  type SpbLivingSoftEV9GoldenItemResult,
  type SpbUniversalCompiledPacket,
  type SpbUniversalWordToken,
  type SpbWordStageTrace,
  type SpbYatGoldenItemResult,
  type UniversalStressSource,
};

export interface SpbCompilerOptions {
  eraMode: SpbDialectEra;               // V1.03 3대 시대 상호배타 토글 ('era_1841' | 'era_1920' | 'era_2026', 기본 'era_2026')
  enableEkanye: boolean;                // 기본 true (stage6 에까니예 활성화)
  ekanyeBoostLevel: EkanyeBoostLevel;   // 기본 'enhanced' (표준 / 강화★ / 극강 / 귀족극강👑 / 살아숨쉰1🔥 / 살아숨쉰2❄️)
  enableIceOkanyeBoost?: boolean;       // 기본 true (❄️ 살아숨쉰2 전용 🧊 발트 귀족 О 보존 ON/OFF)
  enableUltraLoanwordOkanye?: boolean;  // 기본 true (3번 극강 모드 전용 🧊 외래어 О 보존 ON/OFF)
  enableChnPreservation: boolean;       // 기본 true (stage4 чн → ч-н [tɕn] 보존, OOV 자동 적용)
  enableShchAffricate: boolean;         // 기본 true (stage3 щ/сч/зч/жч → шч [ɕtɕ], OOV 자동 적용)
  enableHardForeignE: boolean;          // 기본 true (stage5 외래어 접미사/어간 е → э 경음화)
  enableHardZhzAndZhi: boolean;         // 기본 true (stage4 зж→жж + 3음절 이상 жи→жы, 2음절 보호)
  enableClassicalChto: boolean;         // 기본 false (era_1920 활성화 시 자동 ON: что→ч-то)
  enableArchaicLexicon: boolean;        // legacy 호환용 (V1.03에서는 eraMode='era_1841'로 제어)
  enableRhythmDash: boolean;            // 기본 false (강제 대시 '—' 삽입 전면 폐기 — Edge TTS 502 방지)
}

export const DEFAULT_SPB_COMPILER_OPTIONS: SpbCompilerOptions = {
  eraMode: 'era_2026',
  enableEkanye: true,
  ekanyeBoostLevel: 'enhanced',
  enableIceOkanyeBoost: true,
  enableUltraLoanwordOkanye: true,
  enableChnPreservation: true,
  enableShchAffricate: true,
  enableHardForeignE: true,
  enableHardZhzAndZhi: true,
  enableClassicalChto: false,
  enableArchaicLexicon: false,
  enableRhythmDash: false,
};

export interface SpbTriggeredRuleBadge {
  ruleCode: string;
  shortTag: string;
  detailKo: string;
  pastelHex: string;
}

export interface SpbWordCoachBreakdown {
  wordIndex: number;
  displayWord: string;
  stressedWord: string;
  ttsP2gWord: string;
  syllableCount: number;
  stressSyllableIdx: number;
  stressPositionLabel: string;
  rulesTriggered: SpbTriggeredRuleBadge[];
  nativeCoachTip: string;
}

export interface SpbCompiledSentencePacket {
  eraMode: SpbDialectEra;
  displayText: string;
  stressedText: string;
  ttsP2gText: string;
  safeFallbackP2gText: string;
  ipaSummary: string;
  lexicalHits: SpbLexicalHit[];
  eraSubstitutions: SpbEraSubstitution[];
  wordBreakdowns: SpbWordCoachBreakdown[];
  wordTokens: SpbUniversalWordToken[];
  activeRuleCount: number;
  ttsChunks: string[];
  boostLevel: EkanyeBoostLevel;
  playbackRate: number;
  preservesPitch: boolean;
  interChunkPauseMs: number;
}

function mapStageIdToBadge(stageId: string, trace: SpbWordStageTrace): SpbTriggeredRuleBadge | null {
  if (stageId === 'stage2_shchn_pre_rule') {
    return {
      ruleCode: 'Stage2 щн→шн',
      shortTag: 'щн→шн',
      detailKo: '직전 음절 강세가 인접한 щн을 피테르식 [шн]으로 간소화해 발음합니다 (помо́шник).',
      pastelHex: '#FFD8BE',
    };
  }
  if (stageId === 'stage2_shchn_protected') {
    return {
      ruleCode: 'Guard5 강세보호',
      shortTag: 'щн 강세보호',
      detailKo: '강세가 앞선 파생어(беспо́мощный·не́мощный)의 щн 원형을 보호합니다.',
      pastelHex: '#E5D9F2',
    };
  }
  if (stageId === 'stage3_affricate_shch') {
    return {
      ruleCode: 'Stage3 щ→шч',
      shortTag: '[ɕtɕ] шч',
      detailKo: '모스크바 장마찰음 [ɕː] 대신 2단계 파찰음 [шч]로 또박또박 분리 조음합니다.',
      pastelHex: '#C7F2E3',
    };
  }
  if (
    stageId.startsWith('stage4:medial_zzh') ||
    stageId.startsWith('stage4:initial_szhi') ||
    stageId.startsWith('stage4:trisyllabic')
  ) {
    return {
      ruleCode: 'Stage4 경음 ж/жы',
      shortTag: '경음 [ʐː]',
      detailKo: '3음절 이상 경음 ж/зж/сж를 단단한 피테르 경음 [жж/жжы/жы]로 발음합니다 (2음절 어말 보호).',
      pastelHex: '#FFE5B4',
    };
  }
  if (stageId === 'stage4_dozhd_retention') {
    return {
      ruleCode: 'Stage4 дождь',
      shortTag: "до[шт']",
      detailKo: '어말 дождь를 피테르 정음 경음 파열 [дошть]로 끊어 읽습니다.',
      pastelHex: '#D0C4FF',
    };
  }
  if (stageId === 'stage4_gk_assimilation') {
    return {
      ruleCode: 'Stage4 гк→кк',
      shortTag: '[kk] 동화',
      detailKo: '페테르부르크 규범에 따라 гк를 [кк](лекка, мякка)로 동화해 발음합니다.',
      pastelHex: '#E0BBE4',
    };
  }
  if (stageId === 'stage4_chn_retention') {
    return {
      ruleCode: 'Stage4 чн 유지',
      shortTag: '[tɕn] ч-н',
      detailKo: '모스크바처럼 [шн]으로 뭉개지 않고 철자 그대로 [чн]을 선명하게 지킵니다.',
      pastelHex: '#A2D2FF',
    };
  }
  if (stageId === 'stage4_classic_chto') {
    return {
      ruleCode: 'Stage4 고전 что',
      shortTag: '[tɕto] ч-то',
      detailKo: "1920s 보수 지식인체로 [што] 대신 [ч'то]로 발음합니다.",
      pastelHex: '#F4C2C2',
    };
  }
  if (stageId === 'stage5_initial_j_drop') {
    return {
      ruleCode: 'Stage5 어두 э',
      shortTag: 'если→эсли',
      detailKo: '어두 [j] 반모음을 빼고 단호한 [э́сли]로 개시합니다.',
      pastelHex: '#FFD1DC',
    };
  }
  if (stageId.startsWith('stage5_oov_suffix:')) {
    const sufId = stageId.slice('stage5_oov_suffix:'.length).replace('suffix_', '-');
    return {
      ruleCode: 'Stage5 외래어 경음 э',
      shortTag: `외래어 ${sufId}→э`,
      detailKo: `유럽 외래어 접미사는 귀족식 원어 경음 + [э]로 분리 유지합니다 (${trace.baseWord} → ${trace.finalTtsWord}).`,
      pastelHex: '#FFD1DC',
    };
  }
  if (stageId.startsWith('stage5_loanword:')) {
    const stem = stageId.slice('stage5_loanword:'.length);
    return {
      ruleCode: 'Stage5 외래어 경음 э',
      shortTag: `${stem}→э`,
      detailKo: `프랑스·독일 외래어 어간(${stem})은 연음화하지 않고 경음 [э]를 유지합니다.`,
      pastelHex: '#FFD1DC',
    };
  }
  if (stageId === 'stage6:ultra_loanword_okanye') {
    return {
      ruleCode: '🧊 부분 오까니예',
      shortTag: '외래어·문어체 [о] 보존',
      detailKo: `레닌그라드 구세대 원로 규범에 따라 외래어·문어체 어휘에 한해 비강세 [о] 음가를 보존합니다 ("${trace.baseWord}" → "${trace.finalTtsWord}").`,
      pastelHex: '#DBEAFE',
    };
  }
  if (stageId === 'stage6:aristocrat_soft_e') {
    return {
      ruleCode: 'Stage6 귀족극강 ьэ 👑',
      shortTag: 'ьэ 귀족극강',
      detailKo: `제정러시아 상트페테르부르크 궁정 정음에 따라 고유어 연자음 제1 강세전 전체에 'ьэ'를 전면 발현합니다 ("${trace.baseWord}" → "${trace.finalTtsWord}").`,
      pastelHex: '#FFE8A3',
    };
  }
  if (stageId === 'stage6_aristocrat_proclitic_soft_e') {
    return {
      ruleCode: 'Stage6 귀족 전접어 👑',
      shortTag: `${trace.baseWord}→${trace.finalTtsWord}`,
      detailKo: `첫음절 강세어 앞 전접어를 귀족 정음 '${trace.finalTtsWord}'로 전면 발현합니다.`,
      pastelHex: '#FFE8A3',
    };
  }
  if (stageId === 'stage6:boosted_soft_direct_e') {
    return {
      ruleCode: 'Stage6 에까니예 강화 ★',
      shortTag: '직결 э [e]',
      detailKo: `ь 없이 직결 'э'로 치환("${trace.baseWord}" → "${trace.finalTtsWord}")해 음절 분리 없이 열린 상트페테르부르크 [e] 음색을 살립니다.`,
      pastelHex: '#A8E6CF',
    };
  }
  if (stageId === 'stage6_boosted_proclitic_ekanye') {
    return {
      ruleCode: 'Stage6 전접어 강화 ★',
      shortTag: `${trace.baseWord}→${trace.finalTtsWord}`,
      detailKo: `첫음절 강세어 앞 전접어를 ь 없는 직결 '${trace.finalTtsWord}'로 발화합니다.`,
      pastelHex: '#A8E6CF',
    };
  }
  if (stageId === 'stage6_coach_ui_soft_ekanye') {
    return {
      ruleCode: '코치 [eᶦ] 에까니예',
      shortTag: '코치 [eᶦ] · 원형 보호',
      detailKo: `제1 강세전 연자음 뒤를 [eᶦ]로 살짝 열되, 강세 보호를 위해 원형("${trace.finalTtsWord}") 강세를 유지합니다.`,
      pastelHex: '#B8F2E6',
    };
  }
  if (stageId === 'stage6_coach_ui_proclitic_ekanye') {
    return {
      ruleCode: '코치 전접어 [eᶦ]',
      shortTag: '전접어 [eᶦ]',
      detailKo: `뒤 단어 첫음절 강세 앞 전접어("${trace.baseWord}")는 피테르 코치 기준 [eᶦ]로 발음합니다.`,
      pastelHex: '#B8F2E6',
    };
  }
  if (stageId === 'stage6_guard_vowel_i') {
    return {
      ruleCode: 'Stage6 и 분리유지',
      shortTag: 'и [ɪ] 보호',
      detailKo: '제1 강세전 음절의 и는 е/я와 섞지 않고 순수 [ɪ]로 분리 유지합니다.',
      pastelHex: '#D6ECFF',
    };
  }
  if (stageId === 'stage6:word_initial_e_or_ya') {
    return {
      ruleCode: 'Stage6 어두 에까니예',
      shortTag: '제1강세전 йэ',
      detailKo: `어두 '${trace.baseWord}' → '${trace.finalTtsWord}'를 선명한 [je](йэ)로 엽니다.`,
      pastelHex: '#A8E6CF',
    };
  }
  if (stageId === 'stage6:hard_sibilant_or_ch_plus_e') {
    return {
      ruleCode: 'Stage6 경음·ч 에까니예',
      shortTag: '제1강세전 э',
      detailKo: `강세 바로 앞 경음/ч 뒤 '${trace.baseWord}' → '${trace.finalTtsWord}'를 [э]로 엽니다.`,
      pastelHex: '#A8E6CF',
    };
  }
  return null;
}

function buildNativeSpbCoachTip(trace: SpbWordStageTrace, badges: SpbTriggeredRuleBadge[]): string {
  if (trace.coachUiSoftEkanyeHint) {
    return `"${trace.stressedWord}" → "${trace.finalTtsWord}": ${trace.coachUiSoftEkanyeHint}`;
  }
  if (trace.confirmedStressSylIdx === null && badges.length === 0) {
    return `"${trace.baseWord}" — 미등록(OOV) 단어 강세 이탈을 막기 위해 원형 강세를 100% 보존했습니다.`;
  }
  if (badges.length === 0) {
    return `"${trace.stressedWord}" — 강세 음절을 늘이지 말고 건조하고 또박또박하게, 어말까지 깔끔히 닫아 주세요.`;
  }
  const primary = badges[0];
  return `"${trace.stressedWord}" → "${trace.finalTtsWord}": ${primary.detailKo}`;
}

function traceToBreakdown(trace: SpbWordStageTrace, wordIndex: number): SpbWordCoachBreakdown {
  const badges: SpbTriggeredRuleBadge[] = [];
  for (const stageId of trace.triggeredStageIds) {
    const b = mapStageIdToBadge(stageId, trace);
    if (b) badges.push(b);
  }

  const sylCount = trace.vowelIndices.length;
  const stressIdx = trace.confirmedStressSylIdx ?? -1;
  const stressPositionLabel =
    trace.confirmedStressSylIdx === null
      ? sylCount <= 1
        ? '단음절·기능어 (원형 통과)'
        : `${sylCount}음절 (OOV 강세보호 패스)`
      : `${sylCount}음절 중 ${trace.confirmedStressSylIdx + 1}번째 강세`;

  return {
    wordIndex,
    displayWord: trace.baseWord,
    stressedWord: trace.stressedWord,
    ttsP2gWord: trace.finalTtsWord,
    syllableCount: sylCount,
    stressSyllableIdx: stressIdx,
    stressPositionLabel,
    rulesTriggered: badges,
    nativeCoachTip: buildNativeSpbCoachTip(trace, badges),
  };
}

const COMBINING_ACUTE_1841 = '\u0301';
const EXT_CYRILLIC_VOWEL_SET = new Set([
  'а', 'е', 'ё', 'и', 'о', 'у', 'ы', 'э', 'ю', 'я',
  'ѣ', 'і', 'ѵ',
]);

function insertAcuteOn1841Word(uiWord: string, stressSylIdx: number | null): string {
  // 'ё' 포함 단어(идётъ, ещё, тёплая 등)는 강세가 이미 확정 -> 절대 \u0301 중복 부착 금지!
  if (/ё/i.test(uiWord)) return stripDuplicateAcuteOnYo(uiWord);
  const vowelPositions: number[] = [];
  for (let i = 0; i < uiWord.length; i++) {
    if (EXT_CYRILLIC_VOWEL_SET.has(uiWord[i].toLowerCase())) {
      vowelPositions.push(i);
    }
  }
  if (vowelPositions.length < 2) return stripDuplicateAcuteOnYo(uiWord);
  const effectiveIdx =
    stressSylIdx !== null && stressSylIdx >= 0 && stressSylIdx < vowelPositions.length
      ? stressSylIdx
      : vowelPositions.length === 2
        ? 0
        : Math.max(0, vowelPositions.length - 2);
  const charIdx = vowelPositions[effectiveIdx];
  if (charIdx === undefined) return stripDuplicateAcuteOnYo(uiWord);
  const ch = uiWord[charIdx];
  if (ch === 'ё' || ch === 'Ё') return stripDuplicateAcuteOnYo(uiWord);
  return stripDuplicateAcuteOnYo(
    uiWord.slice(0, charIdx + 1) + COMBINING_ACUTE_1841 + uiWord.slice(charIdx + 1),
  );
}

/**
 * 1841 고어체 UI 문장(구정서법 ѣ, і, ѳ, ѵ, 어말 ъ 보존)에 현대화 단어 강세 인덱스를 1:1 투영하여
 * ② 강세문장에서도 구정서법과 강세 부호(́)를 동시에 표시한다.
 */
function projectStressOnto1841UiText(
  uiEraText: string,
  wordTraces: SpbWordStageTrace[],
): { stressedUiText: string; uiWords: string[]; stressedUiWords: string[] } {
  const parts = uiEraText.match(/[А-Яа-яЁёѢѣІіѲѳѴѵ\u0301]+|[^А-Яа-яЁёѢѣІіѲѳѴѵ\u0301]+/g) ?? [];
  let wordCursor = 0;
  const uiWords: string[] = [];
  const stressedUiWords: string[] = [];

  const rebuilt = parts
    .map((part) => {
      if (!/[А-Яа-яЁёѢѣІіѲѳѴѵ]/.test(part)) return part;
      const cleanUiWord = part.replace(/\u0301/g, '');
      const trace = wordTraces[wordCursor];
      wordCursor += 1;
      const stressed = insertAcuteOn1841Word(
        cleanUiWord,
        trace ? trace.confirmedStressSylIdx : null,
      );
      uiWords.push(cleanUiWord);
      stressedUiWords.push(stressed);
      return stressed;
    })
    .join('');

  return { stressedUiText: rebuilt, uiWords, stressedUiWords };
}

function eraSubToLexicalHit(
  sub: SpbEraSubstitution,
  eraMode: SpbDialectEra,
): SpbLexicalHit {
  const eraShort = SPB_ERA_META[eraMode].shortLabel;
  const category =
    sub.source === 'null_gloss'
      ? `${eraShort} · NULL 뜻풀이`
      : sub.source === 'nuance'
        ? `${eraShort} · 시대 뉘앙스`
        : `${eraShort} · 3500사전`;
  return {
    moscowForm: sub.from,
    spbForm: sub.to,
    category,
    noteKo: sub.note || `${eraShort} 시대 어휘 치환 (${sub.from} → ${sub.to})`,
  };
}

export function buildSpbSafeFallbackP2gText(ttsP2gText: string): string {
  return sanitizeForEdgeTtsFirewall5(buildSpbStage2RetryText(ttsP2gText));
}

export function compileSpbDialectSentence(
  rawRussianInput: string,
  options: Partial<SpbCompilerOptions> = {},
): SpbCompiledSentencePacket {
  const opts: SpbCompilerOptions = { ...DEFAULT_SPB_COMPILER_OPTIONS, ...options };
  const activeEra: SpbDialectEra = opts.eraMode ?? 'era_2026';

  // 1단계: V1.03 3대 시대(1841고어체 / 1920근대체 / 2026현대체) 3500사전 + NULL 뜻풀이 + 시대 뉘앙스 변환
  const eraResult = applySpbEraDialect(rawRussianInput, activeEra);
  const eraShortLabel = SPB_ERA_META[activeEra].shortLabel;

  // [신설 5~6단계] 🔥 살아숨쉰1 (living_spb_hyper_max) & ❄️ 살아숨쉰2 얼음버튼 (spb_alive_2_ice)
  if (
    opts.ekanyeBoostLevel === 'living_spb_hyper_max' ||
    opts.ekanyeBoostLevel === 'spb_alive_2_ice'
  ) {
    const isAlive2Ice = opts.ekanyeBoostLevel === 'spb_alive_2_ice';
    const iceOkanyeActive = isAlive2Ice && (opts.enableIceOkanyeBoost ?? true);
    const livingFlags = {
      enableEkanye: opts.enableEkanye,
      enableChnPreservation: opts.enableChnPreservation,
      enableShchAffricate: opts.enableShchAffricate,
      enableHardForeignE: opts.enableHardForeignE,
      enableHardZhzAndZhi: opts.enableHardZhzAndZhi,
    };
    const hyper = isAlive2Ice
      ? compileSpbAlive2Ice(eraResult.ttsSafeModernizedText, {
          ...livingFlags,
          enableIceOkanyeBoost: iceOkanyeActive,
        })
      : compileLivingSpbHyperMax(eraResult.ttsSafeModernizedText, livingFlags);

    const safeTtsText = sanitizeForEdgeTtsFirewall5(hyper.ttsP2gText);
    const safeRetryText = sanitizeForEdgeTtsFirewall5(buildSpbStage2RetryText(safeTtsText));

    let finalDisplayText = hyper.displayText;
    let finalStressedText = enforceUniversalStressCoverage(hyper.stressedText);
    let wordBreakdowns: SpbWordCoachBreakdown[] = hyper.wordTraces.map((wt, idx) => ({
      wordIndex: idx,
      displayWord: wt.baseWord,
      stressedWord: wt.stressedWord,
      ttsP2gWord: wt.ttsWord,
      syllableCount: wt.syllableCount,
      stressSyllableIdx: wt.stressSylIdx,
      stressPositionLabel:
        wt.syllableCount <= 1
          ? '단음절·기능어'
          : `${wt.syllableCount}음절 중 ${wt.stressSylIdx + 1}번째 강세`,
      rulesTriggered: wt.triggeredTags,
      nativeCoachTip: wt.coachTip,
    }));

    if (activeEra === 'era_1841') {
      finalDisplayText = eraResult.uiEraText.replace(/\u0301/g, '');
      const syntheticTraces: SpbWordStageTrace[] = hyper.wordTraces.map((wt) => ({
        baseWord: wt.baseWord,
        baseLower: wt.baseWord.toLowerCase(),
        stressedWord: wt.stressedWord,
        finalTtsWord: wt.ttsWord,
        vowelIndices: getRussianVowelIndices(wt.baseWord),
        confirmedStressSylIdx: wt.stressSylIdx,
        stressSource: 'confirmed_dict',
        triggeredStageIds: [],
        hadGkAssimilation: false,
      }));
      const projected = projectStressOnto1841UiText(eraResult.uiEraText, syntheticTraces);
      finalStressedText = stripDuplicateAcuteOnYo(projected.stressedUiText);
      wordBreakdowns = wordBreakdowns.map((wb, idx) => ({
        ...wb,
        displayWord: projected.uiWords[idx] ?? wb.displayWord,
        stressedWord: stripDuplicateAcuteOnYo(projected.stressedUiWords[idx] ?? wb.stressedWord),
        ttsP2gWord: sanitizeForEdgeTtsFirewall5(wb.ttsP2gWord),
      }));
    }

    const mergedLexicalHits: SpbLexicalHit[] = [];
    const seenPair = new Set<string>();
    for (const sub of eraResult.appliedEraSubstitutions) {
      const key = `${sub.from.toLowerCase()}::${sub.to.toLowerCase()}`;
      if (!seenPair.has(key)) {
        seenPair.add(key);
        mergedLexicalHits.push(eraSubToLexicalHit(sub, activeEra));
      }
    }
    for (const hit of hyper.syntacticHits) {
      const key = `${hit.moscowForm.toLowerCase()}::${hit.spbForm.toLowerCase()}`;
      if (!seenPair.has(key)) {
        seenPair.add(key);
        mergedLexicalHits.push(hit);
      }
    }

    const activeRuleCount = wordBreakdowns.reduce((acc, w) => acc + w.rulesTriggered.length, 0);
    const ssotWordTokens: SpbUniversalWordToken[] = wordBreakdowns.map((wb, idx) => ({
      index: idx,
      uiWord: wb.displayWord,
      stressedWord: wb.stressedWord,
      ttsWord: wb.ttsP2gWord,
      ruleApplied: wb.rulesTriggered.length > 0 || wb.ttsP2gWord !== wb.displayWord,
    }));

    return {
      eraMode: activeEra,
      displayText: finalDisplayText,
      stressedText: stripDuplicateAcuteOnYo(finalStressedText),
      ttsP2gText: safeTtsText,
      safeFallbackP2gText: safeRetryText,
      ipaSummary: isAlive2Ice
        ? `[SPb ❄️ 살아숨쉰2 · ${eraShortLabel} · Е→ЬЭЭ/ЬЭ · Я→ЬЙЭЭ/ЬЙЭ · 모음뒤·어두ЙЭ · 🧊발트 귀족 О 보존 ${
            iceOkanyeActive ? 'ON' : 'OFF'
          } · 0.96x · 규칙 ${activeRuleCount}건]`
        : `[SPb 🔥 살아숨쉰1 · ${eraShortLabel} · 0.96x·130ms·О잠금·80~110자호흡 · 규칙 ${activeRuleCount}건]`,
      lexicalHits: mergedLexicalHits,
      eraSubstitutions: eraResult.appliedEraSubstitutions,
      wordBreakdowns,
      wordTokens: ssotWordTokens,
      activeRuleCount,
      ttsChunks: hyper.chunks45To75,
      boostLevel: opts.ekanyeBoostLevel,
      playbackRate: hyper.playbackRate,
      preservesPitch: hyper.preservesPitch,
      interChunkPauseMs: hyper.interChunkPauseMs,
    };
  }

  // 2단계: TTS 안전 현대화 텍스트로 B07 범용 강세·4단계 에까니예 컴파일 실행
  const compiled = compileSpbP2g(eraResult.ttsSafeModernizedText, {
    enableLexical: activeEra === 'era_2026',
    enableArchaicLexicon: false,
    enableShchnPreRule: true,
    enableShchAffricate: opts.enableShchAffricate,
    enableHardZhzAndZhi: opts.enableHardZhzAndZhi,
    enableChnPreservation: opts.enableChnPreservation,
    enableClassicalChto: activeEra === 'era_1920' ? true : opts.enableClassicalChto,
    enableHardForeignE: opts.enableHardForeignE,
    enableUltraLoanwordOkanye: opts.enableUltraLoanwordOkanye ?? true,
    enableEkanye: opts.enableEkanye,
    ekanyeBoostLevel: opts.ekanyeBoostLevel,
  });

  // 3단계: [방화벽 5] Edge TTS 전송 텍스트에서 \u0301 및 1841 구정서법 100% 정제
  const safeTtsText = sanitizeForEdgeTtsFirewall5(compiled.ttsText);
  const safeRetryText = sanitizeForEdgeTtsFirewall5(compiled.safeRetryText);

  let finalDisplayText = compiled.displayText;
  let finalStressedText = enforceUniversalStressCoverage(compiled.stressedText);
  let wordBreakdowns = compiled.wordTraces.map((trace, idx) => traceToBreakdown(trace, idx));

  if (activeEra === 'era_1841') {
    finalDisplayText = eraResult.uiEraText.replace(/\u0301/g, '');
    const projected = projectStressOnto1841UiText(eraResult.uiEraText, compiled.wordTraces);
    finalStressedText = projected.stressedUiText;
    wordBreakdowns = wordBreakdowns.map((wb, idx) => ({
      ...wb,
      displayWord: projected.uiWords[idx] ?? wb.displayWord,
      stressedWord: projected.stressedUiWords[idx] ?? wb.stressedWord,
      ttsP2gWord: sanitizeForEdgeTtsFirewall5(wb.ttsP2gWord),
    }));
  }

  // 시대 치환 히트 + stage1 어휘 히트 병합 (중복 제거)
  const mergedLexicalHits: SpbLexicalHit[] = [];
  const seenPair = new Set<string>();
  for (const sub of eraResult.appliedEraSubstitutions) {
    const key = `${sub.from.toLowerCase()}::${sub.to.toLowerCase()}`;
    if (!seenPair.has(key)) {
      seenPair.add(key);
      mergedLexicalHits.push(eraSubToLexicalHit(sub, activeEra));
    }
  }
  for (const hit of compiled.lexicalHits) {
    const key = `${hit.moscowForm.toLowerCase()}::${hit.spbForm.toLowerCase()}`;
    if (!seenPair.has(key)) {
      seenPair.add(key);
      mergedLexicalHits.push(hit);
    }
  }

  const activeRuleCount = wordBreakdowns.reduce((acc, w) => acc + w.rulesTriggered.length, 0);
  const boostLabel =
    opts.ekanyeBoostLevel === 'aristocrat_soft_e'
      ? '모든 ьэ 귀족극강 👑'
      : opts.ekanyeBoostLevel === 'ultra_classic'
        ? '극강 1920s'
        : opts.ekanyeBoostLevel === 'enhanced'
          ? '강화 ★'
          : '표준';

  const ssotWordTokens: SpbUniversalWordToken[] = wordBreakdowns.map((wb, idx) => ({
    index: idx,
    uiWord: wb.displayWord,
    stressedWord: wb.stressedWord,
    ttsWord: wb.ttsP2gWord,
    ruleApplied: wb.rulesTriggered.length > 0 || wb.ttsP2gWord !== wb.displayWord,
  }));

  const resolvedPlaybackRate =
    opts.enableEkanye && opts.ekanyeBoostLevel === 'enhanced'
      ? 0.97
      : SPB_RULES_V4.voiceProfile.playbackRate;

  return {
    eraMode: activeEra,
    displayText: finalDisplayText,
    stressedText: stripDuplicateAcuteOnYo(finalStressedText),
    ttsP2gText: safeTtsText,
    safeFallbackP2gText: safeRetryText,
    ipaSummary: `[SPb ${B07_SSOT_MANIFEST.firewallVersion} · ${eraShortLabel} · ${boostLabel} · 규칙 ${activeRuleCount}건 · ${resolvedPlaybackRate}x]`,
    lexicalHits: mergedLexicalHits,
    eraSubstitutions: eraResult.appliedEraSubstitutions,
    wordBreakdowns,
    wordTokens: ssotWordTokens,
    activeRuleCount,
    ttsChunks: splitRussianTtsChunksSub85(safeTtsText),
    boostLevel: compiled.boostLevel,
    playbackRate: resolvedPlaybackRate,
    preservesPitch: true,
    interChunkPauseMs: 0,
  };
}

export interface SpbFirewall5GoldenResultItem {
  id: string;
  input: string;
  boostLevel: EkanyeBoostLevel;
  actualStressed: string;
  actualTts: string;
  stressCoverageOk: boolean;
  passed: boolean;
}

/**
 * [방화벽 4] spb_universal_stress_golden_v103.json (FW01~FW03) 자동 회귀 검증기
 */
export function runSpbFirewall5GoldenSelfTest(): {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: SpbFirewall5GoldenResultItem[];
} {
  const tests = spbFirewall5GoldenJson.tests as ReadonlyArray<{
    id: string;
    boostLevel: EkanyeBoostLevel;
    input: string;
    expectedStressed?: string;
    expectedTtsContains?: string[];
    mustPassStressCoverage: boolean;
  }>;

  const results: SpbFirewall5GoldenResultItem[] = tests.map((tc) => {
    const compiled = compileSpbDialectSentence(tc.input, {
      eraMode: 'era_2026',
      ekanyeBoostLevel: tc.boostLevel,
    });
    const coverageOk = assertUniversalStressCoverage(compiled.stressedText);
    const stressedMatch = tc.expectedStressed ? compiled.stressedText === tc.expectedStressed : true;
    const ttsContainsOk = tc.expectedTtsContains
      ? tc.expectedTtsContains.every((sub) => compiled.ttsP2gText.includes(sub))
      : true;
    const ttsSanitizedOk = !/\u0301|[ѣѢіІѳѲѵѴ]/.test(compiled.ttsP2gText);
    const passed =
      (!tc.mustPassStressCoverage || coverageOk) && stressedMatch && ttsContainsOk && ttsSanitizedOk;

    return {
      id: tc.id,
      input: tc.input,
      boostLevel: tc.boostLevel,
      actualStressed: compiled.stressedText,
      actualTts: compiled.ttsP2gText,
      stressCoverageOk: coverageOk,
      passed,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: spbFirewall5GoldenJson.suiteName,
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    allPassed: passedCount === results.length,
    results,
  };
}
