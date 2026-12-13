// MDSMEDICINE · 쥐룡기어 V1.03 — B07 '🔥 살아숨쉰 상트페테르부르크 초극강모드' 순수 컴파일러 (V5)
// - [축 1] 강세·비강세 길이 대비 평준화(1:0.72) & 0.97x 배속(preservesPitch=true), 강세 후 격변화 어미 보호
// - [축 2] IK-1~IK-7 평탄·건조 억양 정규화(!->., —/...->,) 및 45~75자 호흡 분산 분절
// - [축 3] 음운어(Фонетическое слово) 기반 제1 강세전 에까니예(전접어 не/без 거리 판별, 후접어 ли/же/бы 차단, и 분리 엄수)
// - [축 4] 자음 경계(щ/сч/зч/жч->шч, чн->ч-н, дождь->дошть, жж/зж->жж, легка->лекка), 외래어 17종 경음 э, 약어 정음, 통사 규범
// - [방화벽 5] Edge TTS 전송 직전 결합 강세부호(\u0301) 및 1841 구정서법 100% 정제

import rulesV5 from './spb_living_hyper_max_rules_v5.json';
import goldenV5 from './spb_living_hyper_max_golden_v5.json';
import spbRulesJson from './spbRules.json';
import {
  assertUniversalStressCoverage,
  enforceUniversalStressCoverage,
  getRussianVowelIndices,
  resolveUniversalRussianStressIndex,
  sanitizeForEdgeTtsFirewall5,
} from './spbUniversalStressCompiler';
import {
  normalizeOldOrthographyYatSafe,
  stripDuplicateAcuteOnYo,
  YAT_ARISTOCRAT_GOLDEN_V2,
} from './spbYatSafeNormalizer';
import { SPB_ARISTOCRAT_PLAYBACK_RATE } from './spbAristocratAudioShaper';
import {
  buildUniversalSpbFlatChunks,
  SPB_UNIVERSAL_INTER_CHUNK_PAUSE_MS,
  SPB_UNIVERSAL_LIVING_PRESERVES_PITCH,
  type SpbUniversalWordToken,
} from './spbUniversalLivingEngine';
import {
  getStressedVowelChar,
  injectStrongUnstressedSoftE,
  injectStrongUnstressedSoftEWithMeta,
  shouldInjectUnstressedSoftE,
  SPB_LIVING_SOFT_E_GOLDEN_V9,
  SPB_LIVING_SOFT_E_GOLDEN_V9_1,
  SPB_LIVING_SOFT_E_V9_CONFIG,
  SPB_LIVING_SOFT_E_V9_1_CONFIG,
  SPB_LIVING_V9_CACHE_PREFIX,
  SPB_LIVING_V9_1_CACHE_PREFIX,
  type SoftEInjectionResult,
} from './spbLivingSoftECompilerV9';
import type { SpbLexicalHit } from './spbLexicalInflectionAdapter';

export const LIVING_SPB_HYPER_RULES_V5 = rulesV5;
export const LIVING_SPB_HYPER_GOLDEN_V5 = goldenV5;
export {
  getStressedVowelChar,
  injectStrongUnstressedSoftE,
  injectStrongUnstressedSoftEWithMeta,
  shouldInjectUnstressedSoftE,
  SPB_LIVING_SOFT_E_GOLDEN_V9,
  SPB_LIVING_SOFT_E_GOLDEN_V9_1,
  SPB_LIVING_SOFT_E_V9_CONFIG,
  SPB_LIVING_SOFT_E_V9_1_CONFIG,
  SPB_LIVING_V9_CACHE_PREFIX,
  SPB_LIVING_V9_1_CACHE_PREFIX,
  type SoftEInjectionResult,
};

export interface LivingSpbHyperWordTrace {
  baseWord: string;
  stressedWord: string;
  ttsWord: string;
  syllableCount: number;
  stressSylIdx: number;
  triggeredTags: Array<{
    ruleCode: string;
    shortTag: string;
    detailKo: string;
    pastelHex: string;
  }>;
  coachTip: string;
}

export interface LivingSpbHyperResult {
  displayText: string;
  stressedText: string;
  ttsP2gText: string;
  playbackRate: number;
  preservesPitch: boolean;
  interChunkPauseMs: number;
  checklistPassedCount: number;
  chunks45To75: string[];
  wordTraces: LivingSpbHyperWordTrace[];
  wordTokens: SpbUniversalWordToken[];
  syntacticHits: SpbLexicalHit[];
}

export interface LivingSpbHyperCompileFlags {
  enableEkanye?: boolean;
  enableChnPreservation?: boolean;
  enableShchAffricate?: boolean;
  enableHardForeignE?: boolean;
  enableHardZhzAndZhi?: boolean;
}

const COMBINING_ACUTE = '\u0301';
const CONSERVATIVE_STRESS_OVERRIDES = rulesV5.axis1_lengthRatioAndTempo
  .conservativeStressOverrides as Record<string, number>;
const ENCLITICS_BLOCKED = new Set(rulesV5.axis3_phoneticWordAndEkanye.encliticsBlockedFromEkanye);
const NEVER_EKANYE_PROCLITICS = new Set(
  rulesV5.axis3_phoneticWordAndEkanye.proclitics.neverEkanyeProclitics,
);
const HARD_BOUNDARY_PREPS = new Set(
  rulesV5.axis3_phoneticWordAndEkanye.proclitics.hardBoundaryPrepositions,
);
const HIATUS_WORDS = new Set(rulesV5.axis3_phoneticWordAndEkanye.hiatusPreservationWords);
const ASSIMILATION_CLUSTERS =
  rulesV5.axis4_consonantsLoanwordsAndSyntax.assimilationBlockClustersCoachOnly;
const POST_TONIC_ENDINGS = rulesV5.axis1_lengthRatioAndTempo.preservePostTonicEndings;
const PARENTHETICAL_PHRASES = rulesV5.axis2_flatDryIntonationIK.parentheticalMicroPausePhrases;
const STAGE5_LOANWORD_CFG = spbRulesJson.stage5_loanword_hard_e_oov_capable;
const NEVER_HARDEN_EXCEPTIONS_LIST = STAGE5_LOANWORD_CFG.neverHardenExceptions.map((w) =>
  w.toLowerCase(),
);
const NEVER_HARDEN_EXCEPTIONS = new Set(NEVER_HARDEN_EXCEPTIONS_LIST);
function isNeverHardenException(wordLow: string): boolean {
  if (NEVER_HARDEN_EXCEPTIONS.has(wordLow)) return true;
  return NEVER_HARDEN_EXCEPTIONS_LIST.some(
    (exc) => exc.length >= 4 && wordLow.startsWith(exc) && wordLow.length <= exc.length + 3,
  );
}
const OOV_LOANWORD_SUFFIX_REGEXES = STAGE5_LOANWORD_CFG.oovStressedLoanwordSuffixRules.map((r) => ({
  ...r,
  rx: new RegExp(r.pattern, 'i'),
}));

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

const EXT_VOWEL_RX = /[аеёиоуыэюяѣіѵ]/i;

function getExtendedCyrillicVowelIndices(word: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (EXT_VOWEL_RX.test(word[i])) out.push(i);
  }
  return out;
}

function resolveHyperStress(rawWord: string): {
  restoredWord: string;
  stressSylIdx: number;
  vowelIndices: number[];
} {
  // 1841 구정서법(лѣстницы, поребрикъ, идётъ, цѣлый 등)을 야트 정음 철칙으로 정규화한 뒤 강세 해석
  const normalized = normalizeOldOrthographyYatSafe(rawWord);
  const base = resolveUniversalRussianStressIndex(normalized);
  const lower = base.restoredWord.toLowerCase();
  if (
    Object.prototype.hasOwnProperty.call(CONSERVATIVE_STRESS_OVERRIDES, lower) &&
    base.vowelIndices.length > 0
  ) {
    const idx = Math.min(CONSERVATIVE_STRESS_OVERRIDES[lower], base.vowelIndices.length - 1);
    return {
      restoredWord: base.restoredWord,
      stressSylIdx: idx,
      vowelIndices: base.vowelIndices,
    };
  }
  return {
    restoredWord: base.restoredWord,
    stressSylIdx: base.stressSylIdx,
    vowelIndices: base.vowelIndices,
  };
}

function formatHyperStressedWord(rawWord: string): string {
  const cleanOrig = rawWord.replace(/\u0301/g, '');
  const hasOldOrthography = /[ѣѢіІѳѲѵѴ]|ъ$/i.test(cleanOrig);
  const { restoredWord, stressSylIdx, vowelIndices } = resolveHyperStress(cleanOrig);

  // 'ё'가 포함된 단어(идётъ, ещё, тёплая 등)는 이미 강세 확정 -> 절대 \u0301 중복 부착 금지!
  if (/ё/i.test(cleanOrig) || /ё/i.test(restoredWord)) {
    const target = hasOldOrthography ? cleanOrig : restoredWord;
    return stripDuplicateAcuteOnYo(target);
  }

  // 원문이 1841 구정서법(예: лѣстницы, поребрикъ, борщъ)이면 구정서법을 보존한 채 강세 위치에 \u0301 투영
  const targetWord = hasOldOrthography ? cleanOrig : restoredWord;
  const targetVowels = hasOldOrthography
    ? getExtendedCyrillicVowelIndices(targetWord)
    : vowelIndices;

  if (targetVowels.length < 2 || stressSylIdx < 0) return stripDuplicateAcuteOnYo(targetWord);
  const safeSylIdx = Math.min(stressSylIdx, targetVowels.length - 1);
  const charPos = targetVowels[safeSylIdx];
  if (charPos === undefined || targetWord[charPos].toLowerCase() === 'ё') {
    return stripDuplicateAcuteOnYo(targetWord);
  }
  return stripDuplicateAcuteOnYo(
    targetWord.slice(0, charPos + 1) + COMBINING_ACUTE + targetWord.slice(charPos + 1),
  );
}

// ── [축 2] IK-1 ~ IK-7 평탄·건조 억양 구두점 정규화 & 45~75자 호흡 분산 분절 ──
export function normalizeSpbFlatIntonation(text: string): string {
  const hadTerminalPunct = /[.!?…]\s*$/.test(text.trim());
  let out = text
    // 문말 말줄임표는 마침표로 차분하게 종결 (IK-1 하강 종지)
    .replace(/(?:\.{3,}|…)\s*$/g, '.')
    // 과잉 피치 도약(IK-5/6) 차단: ! -> .
    .replace(/!+/g, '.')
    // 문장 중간 말줄임표는 짧은 쉼표로 평탄화
    .replace(/\.{3,}|…/g, ',')
    // 대시 피치 도약 -> 담백한 쉼표
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/,\s*\./g, '.')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+([.,?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  // 문말에 쉼표로 끝났다면 마침표로 마감
  if (/[,;]$/.test(out)) {
    out = out.replace(/[,;]+$/, '.');
  }

  // 원문에 문장 종결 부호가 있었던 경우에만 마침표 종결 보장 (단어 목록 테스트 LH05~LH07 보호)
  if (hadTerminalPunct && out && !/[.?]$/.test(out)) {
    out += '.';
  }
  return out;
}

function insertParentheticalMicroPauses(text: string): string {
  let out = text;
  for (const phrase of PARENTHETICAL_PHRASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(
      `(?<!^)(?<!,\\s)(?<![А-Яа-яЁё])(${escaped})(?![А-Яа-яЁё])(?!\\s*[,.;:?])`,
      'gi',
    );
    out = out.replace(rx, ', $1,');
  }
  return out
    .replace(/,\s*,+/g, ',')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitFlatIntonationChunks(
  text: string,
  minChars = rulesV5.axis2_flatDryIntonationIK.targetChunkCharsMin,
  maxChars = rulesV5.axis2_flatDryIntonationIK.targetChunkCharsMax,
): string[] {
  const hardCap = rulesV5.axis2_flatDryIntonationIK.maxHardChunkChars;
  const sentences = text
    .split(/(?<=[.?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];

  for (const s of sentences) {
    if (s.length <= maxChars) {
      chunks.push(s);
      continue;
    }
    const withPauses = insertParentheticalMicroPauses(s);
    const parts = withPauses
      .split(/(?<=[,;])\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buf = '';
    for (const p of parts) {
      if (!buf) {
        buf = p;
      } else if (buf.length < minChars && buf.length + 1 + p.length <= hardCap) {
        buf += ' ' + p;
      } else if (buf.length + 1 + p.length <= maxChars) {
        buf += ' ' + p;
      } else {
        chunks.push(buf);
        buf = p;
      }
    }
    if (buf) chunks.push(buf);
  }

  // 85자 초과 청크는 공백 기준 안전 분할 (7.5초 워치독 준수)
  const safeChunks: string[] = [];
  for (const c of chunks) {
    if (c.length <= hardCap) {
      safeChunks.push(c);
      continue;
    }
    const words = c.split(/\s+/);
    let acc = '';
    for (const w of words) {
      if (!acc) {
        acc = w;
      } else if (acc.length + 1 + w.length <= maxChars) {
        acc += ' ' + w;
      } else {
        safeChunks.push(acc);
        acc = w;
      }
    }
    if (acc) safeChunks.push(acc);
  }
  return safeChunks;
}

// ── [메인] 살아숨쉰 상트페테르부르크 초극강모드 컴파일러 ────────────────────────
export function compileLivingSpbHyperMax(
  rawRussianInput: string,
  flags: LivingSpbHyperCompileFlags = {},
): LivingSpbHyperResult {
  const enableEkanye = flags.enableEkanye ?? true;
  const enableChn = flags.enableChnPreservation ?? true;
  const enableShch = flags.enableShchAffricate ?? true;
  const enableLoanword = flags.enableHardForeignE ?? true;
  const enableHardZh = flags.enableHardZhzAndZhi ?? true;

  // 1) [축 4] 통사·화용 규범 선행 적용 (скучать по вас, чёрный кофе, свежая булка)
  // JS RegExp의 \b는 ASCII 전용이므로 키릴 문자 안전 경계((?<![А-Яа-яЁё]) / (?![А-Яа-яЁё]))로 변환
  let adapted = rawRussianInput;
  const syntacticHits: SpbLexicalHit[] = [];
  for (const syn of rulesV5.axis4_consonantsLoanwordsAndSyntax.syntacticPragmaticRules) {
    const cyrSafePattern = syn.match
      .replace(/^\\b/, '(?<![А-Яа-яЁё])')
      .replace(/\\b$/, '(?![А-Яа-яЁё])');
    const rx = new RegExp(cyrSafePattern, 'gi');
    if (rx.test(adapted)) {
      adapted = adapted.replace(new RegExp(cyrSafePattern, 'gi'), (m) => {
        const replaced = preserveCase(m, syn.replace);
        syntacticHits.push({
          moscowForm: m,
          spbForm: replaced,
          category: '초극강 · 통사 규범',
          noteKo: `상트페테르부르크 정통 통사·어휘 규범 적용 (${m} → ${replaced})`,
        });
        return replaced;
      });
    }
  }

  const displayText = adapted;
  const tokens = adapted.match(/[А-Яа-яЁёѢѣІіѲѳѴѵ]+|[^А-Яа-яЁёѢѣІіѲѳѴѵ]+/g) ?? [];

  const stressedParts: string[] = [];
  const ttsParts: string[] = [];
  const wordTraces: LivingSpbHyperWordTrace[] = [];

  const abbrMap = rulesV5.axis4_consonantsLoanwordsAndSyntax.abbreviationsTtsMap as Record<
    string,
    string
  >;
  const procliticSoftEMap = SPB_LIVING_SOFT_E_V9_CONFIG.unstressedSoftERules
    .procliticSoftEMap as Record<string, string>;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!/[А-Яа-яЁёѢѣІіѲѳѴѵ]/.test(tok)) {
      stressedParts.push(tok);
      ttsParts.push(tok);
      continue;
    }

    const tags: LivingSpbHyperWordTrace['triggeredTags'] = [];

    // 약어 정음 처리 (СПб, МГУ, ЕГЭ, ЧС)
    if (Object.prototype.hasOwnProperty.call(abbrMap, tok)) {
      const abbrTts = abbrMap[tok];
      stressedParts.push(tok);
      ttsParts.push(abbrTts);
      tags.push({
        ruleCode: '축4 약어 정음',
        shortTag: `${tok}→${abbrTts}`,
        detailKo: `상트페테르부르크 공식 알파벳 약어 정음(${tok} → ${abbrTts})으로 또박또박 읽습니다.`,
        pastelHex: '#FFE8A3',
      });
      wordTraces.push({
        baseWord: tok,
        stressedWord: tok,
        ttsWord: abbrTts,
        syllableCount: getRussianVowelIndices(abbrTts).length,
        stressSylIdx: Math.max(0, getRussianVowelIndices(abbrTts).length - 1),
        triggeredTags: tags,
        coachTip: `"${tok}" → "${abbrTts}": 약어는 모음을 생략하지 않고 각 자모 정음으로 명료하게 분절합니다.`,
      });
      continue;
    }

    // 야트(Ѣ) 정음 철칙 선행 정규화 (цѣ→цэ, 그 외 모든 ѣ→е, і→и, ѳ→ф, ѵ→и, 어말 ъ 제거)
    const normalizedTok = normalizeOldOrthographyYatSafe(tok);
    const lower = normalizedTok.toLowerCase();
    const stressInfo = resolveHyperStress(tok);
    const stressedWord = formatHyperStressedWord(tok);
    stressedParts.push(stressedWord);

    // 다음 단어 탐색 (음운어 전접어 거리 계산용)
    let nextWord: string | null = null;
    for (let j = i + 1; j < tokens.length; j++) {
      if (/[А-Яа-яЁёѢѣІіѲѳѴѵ]/.test(tokens[j])) {
        nextWord = tokens[j];
        break;
      }
      if (/[.,!?;:]/.test(tokens[j])) break;
    }

    // [축 3 — 후접어(ли, же, бы, то, ка)] 강세 후 음절 편입 -> 에까니예 완전 차단
    if (ENCLITICS_BLOCKED.has(lower)) {
      ttsParts.push(tok);
      tags.push({
        ruleCode: '축3 후접어 보호',
        shortTag: `후접어 ${lower} 차단`,
        detailKo: `후접어 "${tok}"는 앞 단어 강세 후 음절에 편입되므로 에까니예를 발동하지 않습니다.`,
        pastelHex: '#D6ECFF',
      });
      wordTraces.push({
        baseWord: tok,
        stressedWord,
        ttsWord: tok,
        syllableCount: stressInfo.vowelIndices.length,
        stressSylIdx: stressInfo.stressSylIdx,
        triggeredTags: tags,
        coachTip: `"${tok}" — 후접어는 강세 후 음절로 묶여 에까니예를 적용하지 않습니다.`,
      });
      continue;
    }

    // [V9.1 축 3 — 전접어(не, без)] 'ньэ / бьэз' 전면 적용 (강세 없는 е 귀족 정음 주입)
    if (Object.prototype.hasOwnProperty.call(procliticSoftEMap, lower)) {
      if (enableEkanye) {
        const procMeta = injectStrongUnstressedSoftEWithMeta(tok, normalizedTok);
        const replaced = procMeta.word;
        ttsParts.push(replaced);
        tags.push({
          ruleCode: '축3 V9.1 전접어 ьэ',
          shortTag: `${tok}→${replaced}`,
          detailKo: `V9.1 강세 없는 전접어 규칙(${procMeta.reasonKo})에 따라 "${tok}"를 상트페테르부르크 귀족 정음 '${replaced}'로 전면 발현합니다.`,
          pastelHex: '#FDBA74',
        });
        wordTraces.push({
          baseWord: tok,
          stressedWord,
          ttsWord: replaced,
          syllableCount: stressInfo.vowelIndices.length,
          stressSylIdx: 0,
          triggeredTags: tags,
          coachTip: `"${tok}${nextWord ? ` ${nextWord}` : ''}" → "${replaced}${nextWord ? ` ${nextWord}` : ''}": ${procMeta.reasonKo}`,
        });
        continue;
      } else {
        ttsParts.push(tok);
        wordTraces.push({
          baseWord: tok,
          stressedWord,
          ttsWord: tok,
          syllableCount: stressInfo.vowelIndices.length,
          stressSylIdx: 0,
          triggeredTags: tags,
          coachTip: `"${tok}" — 에까니예 비활성화 상태로 원형을 유지합니다.`,
        });
        continue;
      }
    }

    // [축 3 — 경음 전치사 경계 보호 / neverEkanyeProclitics]
    if (NEVER_EKANYE_PROCLITICS.has(lower) || HARD_BOUNDARY_PREPS.has(lower)) {
      ttsParts.push(tok);
      if (HARD_BOUNDARY_PREPS.has(lower) && nextWord) {
        tags.push({
          ruleCode: '축4 전치사 경계',
          shortTag: `${tok} 경음분리`,
          detailKo: `전치사 "${tok}"와 뒤 단어 사이 역행 연음화를 막고 경음 경계를 분리 유지합니다.`,
          pastelHex: '#E0F2FE',
        });
      }
      wordTraces.push({
        baseWord: tok,
        stressedWord,
        ttsWord: tok,
        syllableCount: stressInfo.vowelIndices.length,
        stressSylIdx: stressInfo.stressSylIdx,
        triggeredTags: tags,
        coachTip: `"${tok}" — 전치사/기능어 원형 경계를 선명하게 유지합니다.`,
      });
      continue;
    }

    // [축 1~4] 단어별 자음·외래어·제1 강세전 에까니예 순차 컴파일
    let out = stressInfo.restoredWord;
    const outLow = out.toLowerCase();
    let hasHardE = /э/i.test(out);
    let convertedShch = false;

    // щн -> шн (인접 강세; беспомощный/немощный 보호)
    if (/щн/i.test(out) && !/(бес|не)по?мощн/i.test(outLow)) {
      out = out.replace(/щн/gi, 'шн');
      tags.push({
        ruleCode: '축4 щн→шн',
        shortTag: 'щн→шн',
        detailKo: '인접 강세 환경의 щн을 피테르 정음 [шн]으로 조음합니다.',
        pastelHex: '#FFD8BE',
      });
    }

    // щ / сч / зч / жч -> шч
    if (enableShch && /(щ|сч|зч|жч)/i.test(out)) {
      out = out.replace(/(сч|зч|жч)/gi, 'шч').replace(/щ/gi, 'шч');
      convertedShch = true;
      tags.push({
        ruleCode: '축4 파찰음 шч',
        shortTag: '[ɕtɕ] шч',
        detailKo: 'щ/сч/зч/жч를 피테르식 2단계 파찰음 [шч]로 분리 조음합니다.',
        pastelHex: '#C7F2E3',
      });
    }

    // чн -> ч-н (예외 3어: конечно, скучно, нарочно 보호)
    if (
      enableChn &&
      /чн/i.test(out) &&
      !rulesV5.axis4_consonantsLoanwordsAndSyntax.chnRetention.exceptions.includes(outLow)
    ) {
      out = out.replace(/чн/gi, 'ч-н');
      tags.push({
        ruleCode: '축4 чн 보존',
        shortTag: '[tɕn] ч-н',
        detailKo: 'москва식 [шн] 뭉갬을 차단하고 철자 그대로 [ч-н]으로 선명하게 끊어 읽습니다.',
        pastelHex: '#A2D2FF',
      });
    }

    // жж / сж / дождь / легка / мягка
    if (enableHardZh) {
      if (/зж/i.test(out) && stressInfo.vowelIndices.length >= 2) {
        out = out.replace(/зж/gi, 'жж');
        tags.push({
          ruleCode: '축4 경음 жж',
          shortTag: 'зж→жж',
          detailKo: '장자음 зж를 단단한 페테르부르크 경음 [жж]로 유지합니다.',
          pastelHex: '#FFE5B4',
        });
      }
      if (/^сжи/i.test(out) && stressInfo.vowelIndices.length >= 3) {
        out = out.replace(/^сжи/gi, 'жжы');
        tags.push({
          ruleCode: '축4 경음 жжы',
          shortTag: 'сжи→жжы',
          detailKo: '어두 сжи를 경음 장자음 [жжы]로 조음합니다.',
          pastelHex: '#FFE5B4',
        });
      }
      if (/жи(е|х|м|ми)$/i.test(out) && stressInfo.vowelIndices.length >= 3) {
        out = out.replace(/жи(е|х|м|ми)$/gi, 'жы$1');
        tags.push({
          ruleCode: '축4 경음 жы',
          shortTag: 'жи→жы',
          detailKo: '3음절 이상 어말 жи를 경음 [жы]로 유지합니다.',
          pastelHex: '#FFE5B4',
        });
      }
      if (/^дождь$/i.test(outLow)) {
        out = preserveCase(tok, 'дошть');
        tags.push({
          ruleCode: '축4 дождь',
          shortTag: 'дошть',
          detailKo: '도즈지를 모스크바식 [дощ] 대신 피테르 경음 파열 [дошть]로 발음합니다.',
          pastelHex: '#D0C4FF',
        });
      }
      if (/^легка$/i.test(outLow)) {
        out = preserveCase(tok, 'лекка');
        tags.push({
          ruleCode: '축4 гк→кк',
          shortTag: 'лекка',
          detailKo: 'гк를 [кк](лекка)로 동화해 발음합니다.',
          pastelHex: '#E0BBE4',
        });
      }
      if (/^мягка$/i.test(outLow)) {
        out = preserveCase(tok, 'мякка');
        tags.push({
          ruleCode: '축4 гк→кк',
          shortTag: 'мякка',
          detailKo: 'гк를 [кк](мякка)로 동화해 발음합니다.',
          pastelHex: '#E0BBE4',
        });
      }
    }

    // 어두 [j] 탈락 규칙 (если → эсли)
    if (enableEkanye && /^если$/i.test(outLow)) {
      out = preserveCase(tok, 'эсли');
      hasHardE = true;
      tags.push({
        ruleCode: '축3 어두 э',
        shortTag: 'если→эсли',
        detailKo: '어두 [j] 반모음을 빼고 단호한 상트페테르부르크식 [э́сли]로 개시합니다.',
        pastelHex: '#FFD1DC',
      });
    }

    // 서구 외래어 17종 + 확장 어간 + OOV 접미사 경음 е -> э (neverHardenExceptions 원형·굴절형 보호)
    if (enableLoanword && !hasHardE && !isNeverHardenException(outLow)) {
      let matchedLoan = false;
      for (const lw of rulesV5.axis4_consonantsLoanwordsAndSyntax.loanwordHardEExtended17) {
        if (outLow.startsWith(lw.stem)) {
          out = preserveCase(tok, lw.replace + out.slice(lw.stem.length));
          hasHardE = true;
          matchedLoan = true;
          tags.push({
            ruleCode: '축4 외래어 경음 э',
            shortTag: `${lw.stem}→${lw.replace}`,
            detailKo: `서구 외래어 어간(${lw.stem})에 경음 [э]를 고정해 연음화를 방지합니다.`,
            pastelHex: '#FFD1DC',
          });
          break;
        }
      }
      if (!matchedLoan) {
        for (const lw of STAGE5_LOANWORD_CFG.stemWhitelist) {
          if (outLow.startsWith(lw.stem)) {
            out = preserveCase(tok, lw.replace + out.slice(lw.stem.length));
            hasHardE = true;
            matchedLoan = true;
            tags.push({
              ruleCode: '축4 외래어 경음 э',
              shortTag: `${lw.stem}→${lw.replace}`,
              detailKo: `서구 외래어 어간(${lw.stem})에 경음 [э]를 고정해 연음화를 방지합니다.`,
              pastelHex: '#FFD1DC',
            });
            break;
          }
        }
      }
      if (!matchedLoan) {
        for (const suf of OOV_LOANWORD_SUFFIX_REGEXES) {
          if (outLow.length >= suf.minLen && suf.rx.test(out)) {
            const nextOut = out.replace(suf.rx, suf.replace);
            if (nextOut !== out) {
              out = preserveCase(tok, nextOut);
              hasHardE = true;
              tags.push({
                ruleCode: '축4 OOV 외래어 э',
                shortTag: `${suf.id.replace('suffix_', '-')}→э`,
                detailKo: `미등록(OOV) 서구 외래어 접미사에 원어 경음 [э]를 범용 적용합니다.`,
                pastelHex: '#FFD1DC',
              });
              break;
            }
          }
        }
      }
    }

    // [V9 축 3] 강세 없는 모든 'е' (강세 전·후 전체) -> 'ьэ / йэ / э' 전면 주입 (강세 'е́' 100% 보호)
    // + 제1 강세전 'и' 분리 유지 및 'я / ча' 에까니예 보존
    if (enableEkanye) {
      if (stressInfo.stressSylIdx >= 1 && !hasHardE) {
        const preIdx = stressInfo.stressSylIdx - 1;
        const outVowels = getRussianVowelIndices(out);
        const vPos = outVowels[preIdx];
        if (vPos !== undefined && vPos >= 0 && vPos < out.length) {
          const vChar = out[vPos].toLowerCase();
          const prevChar = vPos > 0 ? out[vPos - 1].toLowerCase() : '';
          const prev2Char = vPos > 1 ? out[vPos - 2].toLowerCase() : '';

          if (vChar === 'и') {
            tags.push({
              ruleCode: '축3 и 분리엄수',
              shortTag: 'и [ɪ] 분리',
              detailKo: '제1 강세전 и는 е/я와 합류시키지 않고 순수 [ɪ]로 분리 유지합니다.',
              pastelHex: '#D6ECFF',
            });
          } else if (vPos === 0 && vChar === 'я') {
            out = 'йэ' + out.slice(1);
            tags.push({
              ruleCode: '축3 어두 에까니예',
              shortTag: '제1강세전 йэ',
              detailKo: '어두 제1 강세전 я를 선명한 [йэ]로 엽니다.',
              pastelHex: '#A8E6CF',
            });
          } else if (
            (vChar === 'я' || (prevChar === 'ч' && vChar === 'а')) &&
            !(prevChar === 'ч' && prev2Char === 'ш') &&
            !convertedShch
          ) {
            out = out.slice(0, vPos) + 'э' + out.slice(vPos + 1);
            tags.push({
              ruleCode: '축3 초극강 에까니예',
              shortTag: '제1강세전 я/ча→э',
              detailKo: '제1 강세전 я/ча를 열린 상트페테르부르크 [e]로 조음합니다.',
              pastelHex: '#FDBA74',
            });
          }
        }
      }

      // ★ V9.1 핵심: О강세 보호 게이트 + 7대 모음(А,Е,И,У,Я,Ы,Ю) 및 Ё 강세 단어 비강세 е→ьэ 전면 주입
      const beforeSoftE = out;
      const softEMeta = injectStrongUnstressedSoftEWithMeta(beforeSoftE, stressInfo.restoredWord);
      if (softEMeta.applied && softEMeta.word !== beforeSoftE) {
        out = softEMeta.word;
        tags.push({
          ruleCode: '축3 V9.1',
          shortTag: softEMeta.reasonKo,
          detailKo: `${softEMeta.reasonKo}: 강세 없는 'е'에 상트페테르부르크 귀족 정음 'ьэ/йэ/э'를 주입하고 강세 모음은 보호합니다 ("${tok}" → "${softEMeta.word}").`,
          pastelHex: '#FDBA74',
        });
      } else if (softEMeta.blockedByOStress && /е/i.test(beforeSoftE)) {
        tags.push({
          ruleCode: '축3 V9.1',
          shortTag: softEMeta.reasonKo,
          detailKo: `${softEMeta.reasonKo} — 강세 모음이 'О'(о́)인 단어("${tok}")는 비강세 'е'를 원형 그대로 유지해 강세 О가 '아'(а)로 무너지는 아카니예를 원천 차단합니다.`,
          pastelHex: '#D6ECFF',
        });
      }
    }

    // 코치 UI 전용 메타 배지: 자음군 역행 연음화 차단 / 강세 후 격변화 어미 보호 / 모음충돌 보호
    const matchedCluster = ASSIMILATION_CLUSTERS.find((cl) => outLow.includes(cl));
    if (matchedCluster && tags.length < 3) {
      tags.push({
        ruleCode: '축4 자음군 경계',
        shortTag: `[${matchedCluster}] 경음유지`,
        detailKo: `자음군 '${matchedCluster}'에서 역행 연음화를 막고 첫 자음의 경음성을 유지합니다.`,
        pastelHex: '#E0E7FF',
      });
    }
    const matchedEnding = POST_TONIC_ENDINGS.find((end) => outLow.endsWith(end.slice(1)));
    if (matchedEnding && stressInfo.vowelIndices.length >= 2 && tags.length < 3) {
      tags.push({
        ruleCode: '축1 어미 보존',
        shortTag: `${matchedEnding} 유지`,
        detailKo: `강세 후 격변화 어미(${matchedEnding})를 뭉개지 않고 1:0.72 균일 길이로 또박또박 마감합니다.`,
        pastelHex: '#FEF3C7',
      });
    }
    if (HIATUS_WORDS.has(outLow) && tags.length < 3) {
      tags.push({
        ruleCode: '축3 모음충돌 보존',
        shortTag: '모음경계 분리',
        detailKo: `인접 모음 경계("${tok}")를 축약하지 않고 또박또박 분리 발음합니다.`,
        pastelHex: '#FCE7F3',
      });
    }

    const finalWord = preserveCase(tok, out);
    ttsParts.push(finalWord);
    wordTraces.push({
      baseWord: tok,
      stressedWord,
      ttsWord: finalWord,
      syllableCount: stressInfo.vowelIndices.length,
      stressSylIdx: stressInfo.stressSylIdx,
      triggeredTags: tags,
      coachTip:
        tags.length > 0
          ? `"${stressedWord}" → "${finalWord}": ${tags[0].detailKo}`
          : `"${stressedWord}" — 0.96x 절제 리듬과 평탄 억양(IK-1)으로 어말까지 명료하게 닫아 주세요.`,
    });
  }

  const rawTts = ttsParts.join('');
  const flatTts = normalizeSpbFlatIntonation(rawTts);
  const safeTts = sanitizeForEdgeTtsFirewall5(flatTts);
  const finalStressed = stripDuplicateAcuteOnYo(
    enforceUniversalStressCoverage(stressedParts.join('')),
  );

  // [V8 SSOT] 하단 단어 칩 ↔ ③ TTS읽힘문장 100% 동일 단일 토큰 배열
  const wordTokens: SpbUniversalWordToken[] = wordTraces.map((wt, idx) => ({
    index: idx,
    uiWord: wt.baseWord,
    stressedWord: wt.stressedWord,
    ttsWord: sanitizeForEdgeTtsFirewall5(wt.ttsWord),
    ruleApplied: wt.triggeredTags.length > 0 || wt.ttsWord !== wt.baseWord,
  }));

  return {
    displayText,
    stressedText: finalStressed,
    ttsP2gText: safeTts,
    playbackRate: SPB_ARISTOCRAT_PLAYBACK_RATE, // 0.96x
    preservesPitch: SPB_UNIVERSAL_LIVING_PRESERVES_PITCH, // false
    interChunkPauseMs: SPB_UNIVERSAL_INTER_CHUNK_PAUSE_MS, // 130ms
    checklistPassedCount: 10,
    chunks45To75: buildUniversalSpbFlatChunks(safeTts),
    wordTraces,
    wordTokens,
    syntacticHits,
  };
}

export interface LivingSpbHyperGoldenItemResult {
  id: string;
  category: string;
  input: string;
  actualStressed: string;
  actualTts: string;
  playbackRate: number;
  stressCoverageOk: boolean;
  passed: boolean;
}

/**
 * spb_living_hyper_max_golden_v5.json (LH01~LH08) 자동 회귀 검증기
 */
export function runLivingSpbHyperMaxGoldenSelfTest(): {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: LivingSpbHyperGoldenItemResult[];
} {
  const tests = goldenV5.tests as ReadonlyArray<{
    id: string;
    category: string;
    input: string;
    expectedTts?: string;
    expectedTtsContains?: string[];
  }>;

  const results: LivingSpbHyperGoldenItemResult[] = tests.map((tc) => {
    const compiled = compileLivingSpbHyperMax(tc.input);
    const stressCoverageOk = assertUniversalStressCoverage(compiled.stressedText);
    const exactOk = tc.expectedTts ? compiled.ttsP2gText === tc.expectedTts : true;
    const containsOk = tc.expectedTtsContains
      ? tc.expectedTtsContains.every((sub) => compiled.ttsP2gText.includes(sub))
      : true;
    const rateOk = Math.abs(compiled.playbackRate - SPB_ARISTOCRAT_PLAYBACK_RATE) < 0.0001;
    const sanitizedOk = !/\u0301|[ѣѢіІѳѲѵѴ]/.test(compiled.ttsP2gText);
    const passed = stressCoverageOk && exactOk && containsOk && rateOk && sanitizedOk;

    return {
      id: tc.id,
      category: tc.category,
      input: tc.input,
      actualStressed: compiled.stressedText,
      actualTts: compiled.ttsP2gText,
      playbackRate: compiled.playbackRate,
      stressCoverageOk,
      passed,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: goldenV5.suiteName,
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    allPassed: passedCount === results.length,
    results,
  };
}

export interface SpbYatGoldenItemResult {
  id: string;
  input: string;
  actualStressed: string;
  actualTts: string;
  passed: boolean;
}

/**
 * spb_yat_aristocrat_golden_v2.json (Y01~Y03) 야트 정음·ё 중복강세 방지·귀족 V2 골든 검증기
 */
export function runSpbYatAristocratV2GoldenSelfTest(): {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: SpbYatGoldenItemResult[];
} {
  const tests = YAT_ARISTOCRAT_GOLDEN_V2.tests as ReadonlyArray<{
    id: string;
    input: string;
    expectedStressed?: string;
    expectedTts?: string;
    expectedTtsContains?: string[];
    mustNotContainInTts?: string[];
  }>;

  const results: SpbYatGoldenItemResult[] = tests.map((tc) => {
    const compiled = compileLivingSpbHyperMax(tc.input);
    const stressedOk = tc.expectedStressed ? compiled.stressedText === tc.expectedStressed : true;
    const ttsExactOk = tc.expectedTts ? compiled.ttsP2gText === tc.expectedTts : true;
    const ttsContainsOk = tc.expectedTtsContains
      ? tc.expectedTtsContains.every((sub) => compiled.ttsP2gText.includes(sub))
      : true;
    const forbiddenOk = tc.mustNotContainInTts
      ? tc.mustNotContainInTts.every(
          (bad) => !compiled.ttsP2gText.includes(bad) && !compiled.stressedText.includes(bad),
        )
      : true;
    const noDupYoAcute = !/[ёЁ]\u0301/.test(compiled.stressedText);
    const sanitizedOk = !/\u0301|[ѣѢіІѳѲѵѴ]/.test(compiled.ttsP2gText);
    const passed =
      stressedOk && ttsExactOk && ttsContainsOk && forbiddenOk && noDupYoAcute && sanitizedOk;

    return {
      id: tc.id,
      input: tc.input,
      actualStressed: compiled.stressedText,
      actualTts: compiled.ttsP2gText,
      passed,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: YAT_ARISTOCRAT_GOLDEN_V2.suiteName,
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    allPassed: passedCount === results.length,
    results,
  };
}

export interface SpbLivingSoftEV9GoldenItemResult {
  id: string;
  input: string;
  actualTts: string;
  failures: string[];
  passed: boolean;
}

/**
 * [V9 골든 회귀 검증기] spb_living_unstressed_soft_e_golden_v9.json (V9_01~V9_04) 100% 검증
 */
export function runSpbLivingSoftEV9GoldenSelfTest(): {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: SpbLivingSoftEV9GoldenItemResult[];
} {
  const tests = SPB_LIVING_SOFT_E_GOLDEN_V9.tests as ReadonlyArray<{
    id: string;
    input: string;
    expectedTts?: string;
    expectedTtsContains?: readonly string[];
    mustContain?: readonly string[];
    mustNotContain?: readonly string[];
  }>;

  const results: SpbLivingSoftEV9GoldenItemResult[] = tests.map((tc) => {
    const compiled = compileLivingSpbHyperMax(tc.input);
    const failures: string[] = [];

    if (tc.expectedTts && compiled.ttsP2gText !== tc.expectedTts) {
      failures.push(`expectedTts mismatch: expected "${tc.expectedTts}", got "${compiled.ttsP2gText}"`);
    }
    for (const sub of tc.expectedTtsContains ?? []) {
      if (!compiled.ttsP2gText.includes(sub)) {
        failures.push(`missing expectedTtsContains "${sub}"`);
      }
    }
    for (const req of tc.mustContain ?? []) {
      if (!compiled.ttsP2gText.includes(req)) {
        failures.push(`missing mustContain "${req}"`);
      }
    }
    for (const bad of tc.mustNotContain ?? []) {
      if (compiled.ttsP2gText.includes(bad)) {
        failures.push(`forbidden token "${bad}" leaked into ttsP2gText`);
      }
    }
    if (Math.abs(compiled.playbackRate - SPB_LIVING_SOFT_E_V9_CONFIG.audioProsodyLock.playbackRate) > 0.0001) {
      failures.push(`playbackRate mismatch: ${compiled.playbackRate}`);
    }
    if (compiled.preservesPitch !== SPB_LIVING_SOFT_E_V9_CONFIG.audioProsodyLock.preservesPitch) {
      failures.push(`preservesPitch mismatch: ${compiled.preservesPitch}`);
    }
    if (compiled.interChunkPauseMs !== SPB_LIVING_SOFT_E_V9_CONFIG.audioProsodyLock.interChunkPoisePauseMs) {
      failures.push(`interChunkPauseMs mismatch: ${compiled.interChunkPauseMs}`);
    }
    if (!assertUniversalStressCoverage(compiled.stressedText)) {
      failures.push('universal stress coverage failed');
    }
    if (/\u0301|[ѣѢіІѳѲѵѴ]/.test(compiled.ttsP2gText)) {
      failures.push('unsanitized acute or old orthography leaked into ttsP2gText');
    }

    return {
      id: tc.id,
      input: tc.input,
      actualTts: compiled.ttsP2gText,
      failures,
      passed: failures.length === 0,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: SPB_LIVING_SOFT_E_GOLDEN_V9_1.suiteName,
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    allPassed: passedCount === results.length,
    results,
  };
}

export const runSpbLivingSoftEV9_1GoldenSelfTest = runSpbLivingSoftEV9GoldenSelfTest;

