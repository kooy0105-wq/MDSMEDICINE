// MDSMEDICINE · 쥐룡기어 V1.02 — 블록 05 (포드할레 구랄 사투리 ★) V2 빈틈차단 7단계 JSON 음운·첫음절강세 엔진
// - executionOrder 7단계 엄격 준수:
//   stage1_podhale_lexical_and_past_tense → stage2_protect_rz_and_nasals → stage3_mazurzenie_consonants
//   → stage4_podhale_final_ch_to_k_and_vowels → stage5_initial_o_labialization
//   → stage6_initial_stress_map_builder → stage7_sk_tts_precision_phonetics
// - UI(displayText, stressedText)는 100% 순수 폴란드 알파벳(슬로바키아 문자 0% 이중 차단)
// - 오직 내부 TTS 문자열(ttsP2gText)에서만 sk-SK-LukasNeural 정밀 매핑 적용

import goralRules from './podhaleGoralRules.json';
import goralGoldenTests from './podhaleGoralGoldenTests.json';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';

export interface GoralTriggeredRule {
  ruleCode: string;
  shortTag: string;
  detailKo: string;
  pastelHex: string;
}

export interface GoralWordCoachBreakdown {
  wordIndex: number;
  uiWord: string;           // 100% 폴란드 알파벳 구랄 정서법 (슬로바키아 문자 0%)
  stressedWord: string;     // 첫음절 산악 강세 표기 (ˈTeroz, ˈpiekarni)
  ttsP2gWord: string;       // sk-SK-LukasNeural 발화용 정밀 음가 문자열
  syllableCount: number;
  isProcliticShift: boolean;
  rulesTriggered: GoralTriggeredRule[];
  nativeCoachTip: string;
}

export interface GoralCompiledSentencePacket {
  displayText: string;         // ① 포드할레 구랄 전광판 (100% 순수 폴란드 철자)
  stressedText: string;        // ② 첫음절 산악 강세 & 전치사 강세전이 표기
  ttsP2gText: string;          // ③ sk-SK-LukasNeural 정밀 TTS 발화문
  safeAsciiRetryText: string;  // Galaxy A35 2차 재시도용 ASCII 안전 구랄 문자열
  ttsChunks: string[];         // 85자 초과 시 자동 문장 분할 청크
  ipaSummary: string;
  wordBreakdowns: GoralWordCoachBreakdown[];
  activeRuleCount: number;
}

export interface GoralGoldenTestItemResult {
  id: string;
  kind: 'unit' | 'sentence';
  category: string;
  input: string;
  passed: boolean;
  failures: string[];
  actualUi: string;
  actualStress: string;
  actualTts: string;
}

export interface GoralGoldenSelfTestReport {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: GoralGoldenTestItemResult[];
}

const POLISH_VOWELS = /[aeiouyąęó]/gi;
const FORBIDDEN_SLOVAK_UI_RE = new RegExp(goralRules.uiScriptIroncladGuards.forbiddenUiCharRegex);

function countPolishSyllables(word: string): number {
  // 'ia, ie, io, iu, ią, ię'의 'i'는 앞 자음 연음 표지이므로 1음절로 계산
  const normalized = word.toLowerCase().replace(/i([aeouyąęó])/g, '$1');
  const matches = normalized.match(POLISH_VOWELS);
  return matches ? matches.length : 0;
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

/**
 * UI 문자계 철칙 가드: 슬로바키아 문자([ťďňľšžôäŕĺ])가 UI 전광판 및 문법·어휘·대조 탭에
 * 단 1글자도 노출되지 않도록 순수 폴란드 정서법으로 즉시 복원한다.
 */
export function sanitizeGoralUiPurePolish(text: string): string {
  return decodeHtmlEntities(text)
    .replace(/ť/g, 'ć')
    .replace(/Ť/g, 'Ć')
    .replace(/ď/g, 'dź')
    .replace(/Ď/g, 'Dź')
    .replace(/ň/g, 'ń')
    .replace(/Ň/g, 'Ń')
    .replace(/ľ/g, 'l')
    .replace(/Ľ/g, 'L')
    .replace(/š/g, 's')
    .replace(/Š/g, 'S')
    .replace(/ž/g, 'rz')
    .replace(/Ž/g, 'Rz')
    .replace(/[ôäŕĺ]/g, 'o')
    .replace(/[ÔÄŔĹ]/g, 'O');
}

export function assertPurePolishGoralUi(text: string): string {
  const cleaned = sanitizeGoralUiPurePolish(text);
  if (FORBIDDEN_SLOVAK_UI_RE.test(cleaned)) {
    return cleaned.replace(new RegExp(goralRules.uiScriptIroncladGuards.forbiddenUiCharRegex, 'g'), '');
  }
  return cleaned;
}

/**
 * Galaxy A35 2차 재시도용 ASCII 안전 구랄 문자열 생성기
 */
export function buildGoralAsciiSafeRetryText(ttsP2gText: string): string {
  return decodeHtmlEntities(ttsP2gText)
    .replace(/ž/g, 'z')
    .replace(/Ž/g, 'Z')
    .replace(/ť/g, 't')
    .replace(/Ť/g, 'T')
    .replace(/ď/g, 'd')
    .replace(/Ď/g, 'D')
    .replace(/ň/g, 'n')
    .replace(/Ň/g, 'N')
    .replace(/š/g, 's')
    .replace(/Š/g, 'S')
    .replace(/č/g, 'c')
    .replace(/Č/g, 'C')
    .replace(/ć/g, 'c')
    .replace(/Ć/g, 'C')
    .replace(/ś/g, 's')
    .replace(/Ś/g, 'S')
    .replace(/ź/g, 'z')
    .replace(/Ź/g, 'Z')
    .replace(/ń/g, 'n')
    .replace(/Ń/g, 'N')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ó/g, 'u')
    .replace(/Ó/g, 'U')
    .replace(/ą/g, 'on')
    .replace(/Ą/g, 'On')
    .replace(/ę/g, 'en')
    .replace(/Ę/g, 'En')
    .replace(/ˈ/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 85자(voiceProfile.maxChunkChars) 초과 장문을 문장 단위로 안전 분할
 */
export function chunkGoralTextForTts(
  text: string,
  maxChunkChars = goralRules.voiceProfile.maxChunkChars,
): string[] {
  const clean = decodeHtmlEntities(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChunkChars) return [clean];

  const matches = clean.match(/[^.!?]+(?:[.!?]+|$)/g);
  if (!matches || matches.length <= 1) return [clean];
  return matches.map((s) => s.trim()).filter(Boolean);
}

/**
 * Stage 7: 오직 sk-SK-LukasNeural TTS 전송 전용 정밀 음가 매핑 (UI에는 절대 사용 금지!)
 */
export function compileGoralWordToSkTts(uiPolishWord: string): string {
  let tts = uiPolishWord;
  for (const m of goralRules.stage7_sk_tts_precision_phonetics.orderedSkMap) {
    const rx = new RegExp(m.pattern, m.flags);
    tts = tts.replace(rx, (match) => preserveCase(match, m.replace));
  }
  return tts;
}

export function compileGoralTextToSkTts(uiPolishText: string): string {
  const cleanUi = assertPurePolishGoralUi(uiPolishText);
  return cleanUi.replace(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+/g, (word) => compileGoralWordToSkTts(word));
}

interface StageWordState {
  orig: string;
  uiWord: string;
  rules: GoralTriggeredRule[];
  sylCount: number;
  preservePolishL: boolean; // 1인칭 과거(-łek/-łak) 및 어두 순음화(ło-)의 ł 보존 플래그
}

function transformSingleWordToGoralUi(
  rawWord: string,
  precededByComma: boolean,
): { uiWord: string; rules: GoralTriggeredRule[]; preservePolishL: boolean } {
  let w = assertPurePolishGoralUi(rawWord);
  const lower = w.toLowerCase();
  const rules: GoralTriggeredRule[] = [];
  let preservePolishL = false;

  // [Stage 1-A] 포드할레 1인칭 단수 과거형 (-łem/-łam → -łek/-łak)
  let lexicalMatched = false;
  for (const p of goralRules.stage1_podhale_lexical_and_past_tense.pastTense1stSgToK) {
    if (new RegExp(p.match, 'i').test(lower)) {
      w = preserveCase(rawWord, p.replace);
      preservePolishL = true;
      lexicalMatched = true;
      rules.push({
        ruleCode: 'D-1 과거 -łek',
        shortTag: `${rawWord}→${w}`,
        detailKo: `포드할레 정통 1인칭 과거형 어말 -ch>-k 규칙으로 "${w}"로 전환했습니다.`,
        pastelHex: '#FFD8BE',
      });
      break;
    }
  }

  // [Stage 1-B] 포드할레 전용 토박이 어휘 & 명사 어말 -ch→-k
  if (!lexicalMatched) {
    const pairs: ReadonlyArray<{ match: string; replace: string; skipAfterComma?: boolean }> =
      goralRules.stage1_podhale_lexical_and_past_tense.modernGoralPairs;
    for (const pair of pairs) {
      if (pair.skipAfterComma && precededByComma) continue;
      if (new RegExp(pair.match, 'i').test(lower)) {
        w = preserveCase(rawWord, pair.replace);
        lexicalMatched = true;
        rules.push({
          ruleCode: 'D-20 구랄어휘',
          shortTag: `${rawWord}→${w}`,
          detailKo: `포드할레 산악 토박이 고유 어휘 "${w}"로 전환했습니다.`,
          pastelHex: '#FFF3B0',
        });
        break;
      }
    }
  }

  // [Stage 2] 역사적 rz 격리 보호(__RZ__) + 비모음 ą/ę 구강모음화
  const rzPlaceholder = goralRules.stage2_protect_rz_and_nasals.rzPlaceholder;
  if (/rz/i.test(w)) {
    w = w.replace(/rz/gi, rzPlaceholder);
    rules.push({
      ruleCode: 'B-5 rz보존',
      shortTag: '역사적 rz 유지',
      detailKo: '일반 ż는 z로 바뀌지만, 역사적 rz는 마주제니에에 합류하지 않고 원음을 지킵니다.',
      pastelHex: '#D6ECFF',
    });
  }

  if (/[ąę]/i.test(w)) {
    for (const nr of goralRules.stage2_protect_rz_and_nasals.nasalDenazalization) {
      w = w.replace(new RegExp(nr.pattern, nr.flags), nr.replace);
    }
    rules.push({
      ruleCode: 'C-5 비모음구강화',
      shortTag: 'ą/ę→on/en/e',
      detailKo: '구랄 구어 음가대로 비모음 ą/ę를 구강모음+비음(on/om/en/em/e)으로 풀어 발음합니다.',
      pastelHex: '#FFD8BE',
    });
  }

  // [Stage 3] 마주제니에 (sz→s, cz→c, dż→dz, ż→z) + 역사적 rz 복원 + 일반 어중 ł→l 구랄 치조화
  const beforeMaz = w;
  for (const mr of goralRules.stage3_mazurzenie_consonants.rules) {
    w = w.replace(new RegExp(mr.pattern, mr.flags), mr.replace);
  }
  w = w.replace(new RegExp(rzPlaceholder, 'g'), goralRules.stage3_mazurzenie_consonants.restoreRzPlaceholderTo);

  if (w.toLowerCase() !== beforeMaz.replace(new RegExp(rzPlaceholder, 'g'), 'rz').toLowerCase()) {
    rules.push({
      ruleCode: 'B-1 마주제니에',
      shortTag: 'sz/cz/ż→s/c/z',
      detailKo: '구랄 방언의 상징인 마주제니에(Mazurzenie)로 권설 치찰음을 치조음(s/c/z)으로 전환합니다.',
      pastelHex: '#A8E6CF',
    });
  }

  // 비-과거형/비-순음화 일반 ł → l (포드할레 산악 구어 정서법: skola, cieply, kaluza, plascu, wysedl)
  if (!preservePolishL && /[łŁ]/.test(w)) {
    w = w.replace(/ł/g, 'l').replace(/Ł/g, 'L');
  }

  // [Stage 4] 포드할레 어말 -ch→-k (복수 처소격 -ach/-ych/-ich OOV 자동) & 어말 모음 변이
  for (const chRule of goralRules.stage4_podhale_final_ch_to_k_and_vowels.oovPodhaleLocativeChToK) {
    const rx = new RegExp(chRule.pattern, 'i');
    if (w.length >= chRule.minLen && rx.test(w)) {
      w = w.replace(rx, chRule.replace);
      rules.push({
        ruleCode: 'B-6 어말 -ch→-k',
        shortTag: `-${chRule.pattern.replace('$', '')}→-${chRule.replace}`,
        detailKo: `포드할레 정통 어말 -ch>-k 규칙으로 복수 처소격 "${w}"를 산악 어미(-k)로 발음합니다.`,
        pastelHex: '#FFE0B5',
      });
      break;
    }
  }

  for (const vRule of goralRules.stage4_podhale_final_ch_to_k_and_vowels.oovSafeMorphologicalVowels) {
    const rx = new RegExp(vRule.pattern, 'i');
    if (w.length >= vRule.minLen && rx.test(w)) {
      w = w.replace(rx, vRule.replace);
      rules.push({
        ruleCode: vRule.id === 'final_aj_to_ej' ? 'C-3 어말 -ej' : 'C-4 생격 -yj',
        shortTag: vRule.id === 'final_aj_to_ej' ? '-aj→-ej' : '-ej→-yj',
        detailKo: `포드할레 구랄 모음 변이 규칙에 따라 "${w}"로 올려 발음합니다.`,
        pastelHex: '#C7F2E3',
      });
      break;
    }
  }

  // [Stage 5] 어두 o- 순음화 Labializacja (ojciec → łojciec, okno → łokno)
  if (
    goralRules.stage5_initial_o_labialization.enabled &&
    goralRules.stage5_initial_o_labialization.targetWordsWhitelist.includes(w.toLowerCase())
  ) {
    w = preserveCase(rawWord, goralRules.stage5_initial_o_labialization.replaceInitialOWith + w.slice(1));
    preservePolishL = true;
    rules.push({
      ruleCode: 'C-6 순음화 ło-',
      shortTag: 'o-→ło-',
      detailKo: '어두 o- 앞에 순음 전이음 ł([w])이 덧생겨 ło-로 발음됩니다.',
      pastelHex: '#FFD1DC',
    });
  }

  const finalUi = assertPurePolishGoralUi(preserveCase(rawWord, w));
  return { uiWord: finalUi, rules, preservePolishL };
}

/**
 * B05 포드할레 구랄 사투리 7단계 순수 컴파일 메인 함수 (프리셋 + 모든 미등록 OOV 문장 100% 실시간 가동)
 */
export function compilePodhaleGoralSentence(polishInput: string): GoralCompiledSentencePacket {
  const decodedInput = decodeHtmlEntities(polishInput || '').trim();
  if (!decodedInput) {
    return {
      displayText: '',
      stressedText: '',
      ttsP2gText: '',
      safeAsciiRetryText: '',
      ttsChunks: [],
      ipaSummary: `[B05 포드할레 구랄 V${goralRules.schemaVersion}]`,
      wordBreakdowns: [],
      activeRuleCount: 0,
    };
  }

  // [Stage 1 구문 선행] w tej → w tyj, w mojej → w mojyj, w naszej → w nasyj
  let preAdapted = assertPurePolishGoralUi(decodedInput);
  for (const pp of goralRules.stage1_podhale_lexical_and_past_tense.phrasePairs) {
    const rx = new RegExp(pp.match, 'gi');
    preAdapted = preAdapted.replace(rx, (m) => preserveCase(m, pp.replace));
  }

  const tokens =
    preAdapted.match(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+|[^A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+/g) ?? [];

  const wordInfos: Array<StageWordState | null> = tokens.map((tok, idx) => {
    if (!/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]/.test(tok)) return null;
    const prevNonWord = idx > 0 ? tokens[idx - 1] : '';
    const precededByComma = /,/.test(prevNonWord);
    const { uiWord, rules, preservePolishL } = transformSingleWordToGoralUi(tok, precededByComma);
    const sylCount = countPolishSyllables(uiWord);
    return { orig: tok, uiWord, rules, sylCount, preservePolishL };
  });

  const displayParts: string[] = [];
  const stressedParts: string[] = [];
  const ttsParts: string[] = [];
  const wordBreakdowns: GoralWordCoachBreakdown[] = [];

  const clitics = new Set(goralRules.stage6_initial_stress_map_builder.unstressedStandaloneClitics);
  const shiftPreps = new Set(
    goralRules.stage6_initial_stress_map_builder.procliticShiftAllowedWhenFollowedByMonosyllable,
  );
  const marker = goralRules.stage6_initial_stress_map_builder.displayMarker;

  let skipNextMonosyllableStress = false;
  let wordSeq = 0;

  // [Stage 6 & Stage 7] 첫음절 산악 강세 맵 생성 + sk-SK 정밀 TTS 매핑 분리 생성
  for (let i = 0; i < tokens.length; i++) {
    const info = wordInfos[i];
    if (!info) {
      displayParts.push(tokens[i]);
      stressedParts.push(tokens[i]);
      ttsParts.push(tokens[i]);
      continue;
    }

    const low = info.uiWord.toLowerCase();
    let nextWordInfo: StageWordState | null = null;
    for (let j = i + 1; j < tokens.length; j++) {
      if (wordInfos[j]) {
        nextWordInfo = wordInfos[j];
        break;
      }
      if (/[,.!?;:]/.test(tokens[j])) break;
    }

    let stressedWord = info.uiWord;
    let isProcliticShift = false;
    const rules = [...info.rules];

    if (skipNextMonosyllableStress) {
      skipNextMonosyllableStress = false;
    } else if (
      shiftPreps.has(low) &&
      nextWordInfo &&
      nextWordInfo.sylCount === 1 &&
      !clitics.has(nextWordInfo.uiWord.toLowerCase())
    ) {
      stressedWord = `${marker}${info.uiWord}`;
      isProcliticShift = true;
      skipNextMonosyllableStress = true;
      rules.unshift({
        ruleCode: 'A-2 강세전이',
        shortTag: `${marker}${info.uiWord} + 단음절`,
        detailKo: `전치사 "${info.uiWord}"가 뒤따르는 단음절어의 강세를 흡수해 앞음절에서 강하게 꺾어 읽습니다.`,
        pastelHex: '#DFD3FF',
      });
    } else if (!clitics.has(low) && info.sylCount >= 1) {
      stressedWord = `${marker}${info.uiWord}`;
      if (info.sylCount >= 2) {
        rules.unshift({
          ruleCode: 'A-1 첫음절강세',
          shortTag: '1음절 산악강세',
          detailKo: `표준 폴란드어는 뒤에서 2번째 음절에 강세를 두지만, 포드할레 구랄은 첫음절("${info.uiWord}")을 강하게 찍습니다!`,
          pastelHex: '#A2D2FF',
        });
      }
    }

    const ttsWord = compileGoralWordToSkTts(info.uiWord);
    displayParts.push(info.uiWord);
    stressedParts.push(stressedWord);
    ttsParts.push(ttsWord);

    wordBreakdowns.push({
      wordIndex: wordSeq++,
      uiWord: info.uiWord,
      stressedWord,
      ttsP2gWord: ttsWord,
      syllableCount: info.sylCount,
      isProcliticShift,
      rulesTriggered: rules,
      nativeCoachTip:
        rules.length > 0
          ? `타트라 구랄 핵심! "${stressedWord}" — 첫음절에 힘을 싣고 ${rules[0].detailKo}`
          : `"${stressedWord}" — 첫음절 강세를 유지하며 단단하고 거친 산악 억양으로 끊어 읽어 보세요.`,
    });
  }

  const displayText = assertPurePolishGoralUi(displayParts.join(''));
  const stressedText = assertPurePolishGoralUi(stressedParts.join(''));
  const ttsP2gText = ttsParts.join('').replace(/\s+/g, ' ').trim();
  const safeAsciiRetryText = buildGoralAsciiSafeRetryText(ttsP2gText);
  const ttsChunks = chunkGoralTextForTts(ttsP2gText);
  const activeRuleCount = wordBreakdowns.reduce((sum, w) => sum + w.rulesTriggered.length, 0);

  return {
    displayText,
    stressedText,
    ttsP2gText,
    safeAsciiRetryText,
    ttsChunks,
    ipaSummary: `[B05 포드할레 구랄 v${goralRules.schemaVersion} · 첫음절 강세 · 규칙 ${activeRuleCount}건 · ${goralRules.voiceProfile.playbackRate}x]`,
    wordBreakdowns,
    activeRuleCount,
  };
}

/**
 * B05 포드할레 구랄 V2 Airtight 골든 테스트 20건 (G01~G18 + GS01~GS02) 자가검증기
 */
export function runPodhaleGoralGoldenSelfTest(): GoralGoldenSelfTestReport {
  const results: GoralGoldenTestItemResult[] = [];

  const unitTests: ReadonlyArray<{
    id: string;
    category: string;
    input: string;
    expectedUi?: string;
    expectedStress?: string;
    expectedTts?: string;
    mustNotMatchUiRegex?: string;
    maxChunkChars?: number;
  }> = goralGoldenTests.unitTests;

  for (const tc of unitTests) {
    const compiled = compilePodhaleGoralSentence(tc.input);
    const failures: string[] = [];

    if (tc.expectedUi !== undefined && compiled.displayText !== tc.expectedUi) {
      failures.push(`UI expected "${tc.expectedUi}" got "${compiled.displayText}"`);
    }
    if (tc.expectedStress !== undefined && compiled.stressedText !== tc.expectedStress) {
      failures.push(`STRESS expected "${tc.expectedStress}" got "${compiled.stressedText}"`);
    }
    if (tc.expectedTts !== undefined && compiled.ttsP2gText !== tc.expectedTts) {
      failures.push(`TTS expected "${tc.expectedTts}" got "${compiled.ttsP2gText}"`);
    }
    if (tc.mustNotMatchUiRegex) {
      const forbid = new RegExp(tc.mustNotMatchUiRegex);
      if (forbid.test(compiled.displayText) || forbid.test(compiled.stressedText)) {
        failures.push(`Forbidden Slovak char leaked in UI: "${compiled.displayText}"`);
      }
    }
    if (tc.maxChunkChars !== undefined) {
      const chunks = chunkGoralTextForTts(compiled.ttsP2gText, tc.maxChunkChars);
      if (chunks.length < 2) {
        failures.push(`Expected multi-chunk split (>85 chars), got ${chunks.length} chunk(s)`);
      }
    }

    results.push({
      id: tc.id,
      kind: 'unit',
      category: tc.category,
      input: tc.input,
      passed: failures.length === 0,
      failures,
      actualUi: compiled.displayText,
      actualStress: compiled.stressedText,
      actualTts: compiled.ttsP2gText,
    });
  }

  const sentenceTests: ReadonlyArray<{
    id: string;
    inputPolishStandard: string;
    expectedUi: string;
    expectedStress: string;
    expectedTts: string;
  }> = goralGoldenTests.sentenceIntegrationTests;

  for (const sc of sentenceTests) {
    const compiled = compilePodhaleGoralSentence(sc.inputPolishStandard);
    const failures: string[] = [];
    if (compiled.displayText !== sc.expectedUi) {
      failures.push(`UI expected "${sc.expectedUi}" got "${compiled.displayText}"`);
    }
    if (compiled.stressedText !== sc.expectedStress) {
      failures.push(`STRESS expected "${sc.expectedStress}" got "${compiled.stressedText}"`);
    }
    if (compiled.ttsP2gText !== sc.expectedTts) {
      failures.push(`TTS expected "${sc.expectedTts}" got "${compiled.ttsP2gText}"`);
    }
    if (FORBIDDEN_SLOVAK_UI_RE.test(compiled.displayText) || FORBIDDEN_SLOVAK_UI_RE.test(compiled.stressedText)) {
      failures.push('Forbidden Slovak char leaked in sentence UI');
    }

    results.push({
      id: sc.id,
      kind: 'sentence',
      category: '문장 통합 검증 (V2 Airtight)',
      input: sc.inputPolishStandard,
      passed: failures.length === 0,
      failures,
      actualUi: compiled.displayText,
      actualStress: compiled.stressedText,
      actualTts: compiled.ttsP2gText,
    });
  }

  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: goralGoldenTests.suiteName,
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    allPassed: passedCount === results.length,
    results,
  };
}

export { goralRules as PODHALE_GORAL_RULES_V2, goralGoldenTests as PODHALE_GORAL_GOLDEN_TESTS_V2 };
