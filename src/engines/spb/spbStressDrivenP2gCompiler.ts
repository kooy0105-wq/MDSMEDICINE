import {
  buildSpbStage2RetryText,
  chunkSpbTextForTts,
  compileSpbP2g,
  executeSpbTts3StageDegradation,
  resolveConfirmedSpbStressIndex,
  runSpbGoldenSelfTest,
  runStage7TtsSafetySanitizer,
  SPB_GOLDEN_TESTS_V1,
  SPB_RULES_V1,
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
  compileSpbP2g,
  executeSpbTts3StageDegradation,
  resolveConfirmedSpbStressIndex,
  runSpbGoldenSelfTest,
  runStage7TtsSafetySanitizer,
  SPB_GOLDEN_TESTS_V1,
  SPB_RULES_V1,
  type Spb3StageTtsExecutionParams,
  type SpbGoldenSelfTestReport,
  type SpbGoldenTestItemResult,
  type SpbJsonCompileOptions,
  type SpbJsonCompileResult,
  type SpbWordStageTrace,
};

export interface SpbCompilerOptions {
  enableEkanye: boolean;          // 기본 true (stage6 제1 강세전 확정 에까니예)
  enableChnPreservation: boolean; // 기본 true (stage4 чн → ч-н [tɕn] 보존)
  enableShchAffricate: boolean;   // 기본 true (stage3 щ/сч/зч/жч → шч [ɕtɕ])
  enableHardForeignE: boolean;    // 기본 true (stage5 외래어 е → э 경음화)
  enableHardZhzAndZhi: boolean;   // 기본 true (stage4 жж/зж/сж 경음 + свежие→свежые)
  enableClassicalChto: boolean;   // 기본 false (stage4 1920s 보수 옵션 что→ч-то)
  enableArchaicLexicon: boolean;  // 기본 false (stage1 нынче/весьма 고풍체 옵션)
  enableRhythmDash: boolean;      // 기본 false (강제 대시 '—' 삽입 전면 폐기 — Edge TTS 502 방지)
}

export const DEFAULT_SPB_COMPILER_OPTIONS: SpbCompilerOptions = {
  enableEkanye: true,
  enableChnPreservation: true,
  enableShchAffricate: true,
  enableHardForeignE: true,
  enableHardZhzAndZhi: true,
  enableClassicalChto: false,
  enableArchaicLexicon: false,
  enableRhythmDash: false,
};

export interface SpbTriggeredRuleBadge {
  ruleCode: string;  // 예: "A-1 정통 에까니예", "B-③ чн 유지", "B-⑤ жж/зж/сж 경음"
  shortTag: string;  // 칩 배지 텍스트
  detailKo: string;  // 현지인 코치 상세 설명
  pastelHex: string; // 다크잉크(#1A1D24) 호환 파스텔
}

export interface SpbWordCoachBreakdown {
  wordIndex: number;
  displayWord: string;         // 전광판 원문 (예: "Сейчас")
  stressedWord: string;        // 강세 표기 (예: "Сейча́с")
  ttsP2gWord: string;          // P2G 출력 (예: "Сьэйчас")
  syllableCount: number;
  stressSyllableIdx: number;   // 0-based (-1: 미확정/클리틱)
  stressPositionLabel: string; // 예: "2음절 중 2번째 강세 (확정)"
  rulesTriggered: SpbTriggeredRuleBadge[];
  nativeCoachTip: string;      // 피테르 현지인 1:1 발음 코칭 문장
}

export interface SpbCompiledSentencePacket {
  displayText: string;         // ① 번역본 전광판
  stressedText: string;        // ② 강세문장
  ttsP2gText: string;          // ③ TTS읽힘문장
  safeFallbackP2gText: string; // 2차 재시도 안전 폴백 P2G (하이픈 제거 + 정화)
  ipaSummary: string;          // 정밀 SPb JSON 규칙 엔진 요약
  lexicalHits: SpbLexicalHit[];
  wordBreakdowns: SpbWordCoachBreakdown[];
  activeRuleCount: number;
  ttsChunks: string[];         // 85자 이하 문장 단위 분할 청크
}

function mapStageIdToBadge(stageId: string, trace: SpbWordStageTrace): SpbTriggeredRuleBadge | null {
  if (stageId === 'stage2_shchn_pre_rule') {
    return {
      ruleCode: 'Stage2 щн→шн',
      shortTag: 'щн→шн',
      detailKo: '어중 щн을 stage3보다 먼저 간소화해 [шн]으로 발음합니다 (помо́шник, беспо́мошный).',
      pastelHex: '#FFD8BE',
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
  if (stageId === 'stage4_hard_geminate_zh') {
    return {
      ruleCode: 'Stage4 жж/зж/сж',
      shortTag: '경음 [ʐː]',
      detailKo: '모스크바 연음 [ʑː] 대신 жж/зж/сж와 свежие를 단단한 경음 [жж/жжы]로 발음합니다.',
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
      detailKo: '모스크바처럼 [шн]으로 뭉개지 않고 철자 그대로 [чн](булоч-ной)을 선명하게 지킵니다.',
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
  if (stageId.startsWith('stage5_loanword:')) {
    const stem = stageId.slice('stage5_loanword:'.length);
    return {
      ruleCode: 'Stage5 외래어 э',
      shortTag: `${stem}→э`,
      detailKo: `외래어 화이트리스트(${stem})의 е 앞 자음을 연음화하지 않고 경음 + [э]로 발음합니다.`,
      pastelHex: '#FFD1DC',
    };
  }
  if (stageId === 'stage6_proclitic_ekanye') {
    return {
      ruleCode: 'Stage6 전접어 에까니예',
      shortTag: '전접어 [e]',
      detailKo: '뒤 단어 첫음절 강세가 확정되어 전접어 не/без가 제1 강세전 [e]로 열립니다.',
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
  if (stageId === 'stage6:word_initial_e_ya' || stageId === 'stage6:after_hard_or_soft_sign') {
    return {
      ruleCode: 'Stage6 어두/ъ 에까니예',
      shortTag: '제1강세전 йэ',
      detailKo: `확정 강세 바로 앞 1칸 '${trace.baseWord}' → '${trace.finalTtsWord}'를 선명한 [je](йэ)로 엽니다.`,
      pastelHex: '#A8E6CF',
    };
  }
  if (stageId === 'stage6:after_ch_shch' || stageId === 'stage6:after_hard_sibilant') {
    return {
      ruleCode: 'Stage6 치찰음 에까니예',
      shortTag: '제1강세전 э',
      detailKo: `확정 강세 바로 앞 1칸 '${trace.baseWord}' → '${trace.finalTtsWord}'를 명확한 [e/ɛ̈]로 엽니다.`,
      pastelHex: '#A8E6CF',
    };
  }
  if (stageId === 'stage6:after_soft_consonant') {
    return {
      ruleCode: 'Stage6 정통 에까니예',
      shortTag: '제1강세전 ьэ',
      detailKo: `확정 강세 바로 앞 1칸 '${trace.baseWord}' → '${trace.finalTtsWord}'를 모스크바 [ɪ] 대신 정통 피테르 [e]로 엽니다.`,
      pastelHex: '#A8E6CF',
    };
  }
  return null;
}

function buildNativeSpbCoachTip(trace: SpbWordStageTrace, badges: SpbTriggeredRuleBadge[]): string {
  if (trace.confirmedStressSylIdx === null && badges.length === 0) {
    return `"${trace.baseWord}" — 강세 미확정 단어이므로 억지 에까니예를 걸지 않고 안전하게 원형 통과시켰습니다.`;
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
        : `${sylCount}음절 (강세 미확정 · 안전 패스)`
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

/**
 * Edge TTS 2차 재시도 안전 폴백 P2G (내부 하이픈 제거 + stage7 정화)
 */
export function buildSpbSafeFallbackP2gText(ttsP2gText: string): string {
  return buildSpbStage2RetryText(ttsP2gText);
}

/**
 * 전체 문장 컴파일 메인 함수 — spbRules.json 7단계 순수 엔진(compileSpbP2g)에 100% 위임
 */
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
  });

  const wordBreakdowns = compiled.wordTraces.map((trace, idx) => traceToBreakdown(trace, idx));
  const activeRuleCount = wordBreakdowns.reduce((acc, w) => acc + w.rulesTriggered.length, 0);

  return {
    displayText: compiled.displayText,
    stressedText: compiled.stressedText,
    ttsP2gText: compiled.ttsText,
    safeFallbackP2gText: compiled.safeRetryText,
    ipaSummary: `[SPb JSON v${SPB_RULES_V1.schemaVersion} · 7단계 규칙 ${activeRuleCount}건 발동 · ${SPB_RULES_V1.voiceProfile.playbackRate}x]`,
    lexicalHits: compiled.lexicalHits,
    wordBreakdowns,
    activeRuleCount,
    ttsChunks: compiled.chunks,
  };
}
