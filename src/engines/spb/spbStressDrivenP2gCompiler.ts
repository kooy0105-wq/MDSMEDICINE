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
import type { SpbLexicalHit } from './spbLexicalInflectionAdapter';

export {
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
};

export interface SpbCompilerOptions {
  enableEkanye: boolean;                // 기본 true (stage6 에까니예 활성화)
  ekanyeBoostLevel: EkanyeBoostLevel;   // 기본 'enhanced' (표준 / 강화★ / 극강 / 모든 ьэ 귀족극강👑)
  enableChnPreservation: boolean;       // 기본 true (stage4 чн → ч-н [tɕn] 보존, OOV 자동 적용)
  enableShchAffricate: boolean;         // 기본 true (stage3 щ/сч/зч/жч → шч [ɕtɕ], OOV 자동 적용)
  enableHardForeignE: boolean;          // 기본 true (stage5 외래어 접미사/어간 е → э 경음화)
  enableHardZhzAndZhi: boolean;         // 기본 true (stage4 зж→жж + 3음절 이상 жи→жы, 2음절 보호)
  enableClassicalChto: boolean;         // 기본 false (stage4 1920s 보수 옵션 что→ч-то)
  enableArchaicLexicon: boolean;        // 기본 false (stage1 нынче/весьма 고풍체 옵션)
  enableRhythmDash: boolean;            // 기본 false (강제 대시 '—' 삽입 전면 폐기 — Edge TTS 502 방지)
}

export const DEFAULT_SPB_COMPILER_OPTIONS: SpbCompilerOptions = {
  enableEkanye: true,
  ekanyeBoostLevel: 'enhanced',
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
  displayText: string;
  stressedText: string;
  ttsP2gText: string;
  safeFallbackP2gText: string;
  ipaSummary: string;
  lexicalHits: SpbLexicalHit[];
  wordBreakdowns: SpbWordCoachBreakdown[];
  activeRuleCount: number;
  ttsChunks: string[];
  boostLevel: EkanyeBoostLevel;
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

export function buildSpbSafeFallbackP2gText(ttsP2gText: string): string {
  return buildSpbStage2RetryText(ttsP2gText);
}

export function compileSpbDialectSentence(
  rawRussianInput: string,
  options: Partial<SpbCompilerOptions> = {},
): SpbCompiledSentencePacket {
  const opts: SpbCompilerOptions = { ...DEFAULT_SPB_COMPILER_OPTIONS, ...options };
  const compiled = compileSpbP2g(rawRussianInput, {
    enableLexical: true,
    enableArchaicLexicon: opts.enableArchaicLexicon,
    enableShchnPreRule: true,
    enableShchAffricate: opts.enableShchAffricate,
    enableHardZhzAndZhi: opts.enableHardZhzAndZhi,
    enableChnPreservation: opts.enableChnPreservation,
    enableClassicalChto: opts.enableClassicalChto,
    enableHardForeignE: opts.enableHardForeignE,
    enableEkanye: opts.enableEkanye,
    ekanyeBoostLevel: opts.ekanyeBoostLevel,
  });

  const wordBreakdowns = compiled.wordTraces.map((trace, idx) => traceToBreakdown(trace, idx));
  const activeRuleCount = wordBreakdowns.reduce((acc, w) => acc + w.rulesTriggered.length, 0);
  const boostLabel =
    opts.ekanyeBoostLevel === 'aristocrat_soft_e'
      ? '모든 ьэ 귀족극강 👑'
      : opts.ekanyeBoostLevel === 'ultra_classic'
        ? '극강 1920s'
        : opts.ekanyeBoostLevel === 'enhanced'
          ? '강화 ★'
          : '표준';

  return {
    displayText: compiled.displayText,
    stressedText: compiled.stressedText,
    ttsP2gText: compiled.ttsText,
    safeFallbackP2gText: compiled.safeRetryText,
    ipaSummary: `[SPb v${SPB_RULES_V4.schemaVersion} · ${boostLabel} · 규칙 ${activeRuleCount}건 · ${SPB_RULES_V4.voiceProfile.playbackRate}x]`,
    lexicalHits: compiled.lexicalHits,
    wordBreakdowns,
    activeRuleCount,
    ttsChunks: compiled.chunks,
    boostLevel: compiled.boostLevel,
  };
}
