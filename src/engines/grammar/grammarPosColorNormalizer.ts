// MDSMEDICINE · 쥐룡기어 V1.03 — 문법 탭(Grammar) 미국식 영어 피벗(B13) 기준
// 10대 표준 품사 · 고정 색상(SSOT) 통합 정규화 엔진

import ssot from './grammar_canonical_pos_color_ssot_v1.json';
import goldenTests from './grammar_pos_color_golden_tests_v1.json';

export type CanonicalPosId =
  | 'NOUN'
  | 'VERB'
  | 'ADJ'
  | 'ADV'
  | 'PREP'
  | 'DET_DEM'
  | 'ART'
  | 'CONJ'
  | 'PRON'
  | 'INTJ';

export interface CanonicalPosPaletteSpec {
  id: CanonicalPosId;
  labelKo: string;
  bgHex: string;
  borderHex: string;
  textHex: string;
  badgeBgHex: string;
  englishExamples: string[];
}

export interface NormalizedGrammarChipStyle {
  canonicalPos: CanonicalPosId;
  displayLabelKo: string;       // 예: "명사", "명사 · 처격", "부사", "형용사", "지시사"
  bgHex: string;                // 미국식 영어 피벗과 100% 동일한 고정 파스텔 배경색
  borderHex: string;            // 고정 테두리색
  textHex: string;              // 고대비 텍스트색 (#0F172A)
  badgeBgHex: string;           // 상단 품사 뱃지 배경색
}

export interface RawGrammarTokenInput {
  conceptId?: string;           // 예: "CONCEPT_THIS", "CONCEPT_DONUT", "CONCEPT_GOOD"
  englishGloss?: string;        // 예: "at bakery", "really/very", "warm", "this"
  rawPosLabel?: string;         // 기존 블록의 파편화된 라벨 ("핵심 명사", "LOC(처격)", "NOM(복수주격)" 등)
  surfaceWord?: string;
  /** 듀얼 피벗 정밀 품사 태거(EN_SVO / KO_SOV)가 확정한 표준 품사 */
  explicitCanonicalPos?: CanonicalPosId;
  /** 현재 문장의 미국식 영어 피벗에서 추출한 실시간 Concept→POS 매핑 (자유입력 문장 동기화용) */
  livePivotPosByConcept?: Record<string, CanonicalPosId>;
}

export const CANONICAL_POS_ORDER: CanonicalPosId[] = [
  'NOUN',
  'VERB',
  'ADJ',
  'ADV',
  'PREP',
  'DET_DEM',
  'ART',
  'CONJ',
  'PRON',
  'INTJ',
];

const PALETTE = ssot.canonicalPalette as Record<CanonicalPosId, CanonicalPosPaletteSpec>;
const CONCEPT_MAP = ssot.conceptToCanonicalPos as Record<string, CanonicalPosId>;
const GLOSS_MAP = ssot.englishGlossToCanonicalPos as Record<string, CanonicalPosId>;
const LEGACY_MAP = ssot.legacyRawLabelFallbackMap as Record<string, CanonicalPosId>;

export const CANONICAL_POS_LEGEND_ITEMS: CanonicalPosPaletteSpec[] = CANONICAL_POS_ORDER.map(
  (id) => PALETTE[id],
);

export function getCanonicalPosSpec(posId: CanonicalPosId): CanonicalPosPaletteSpec {
  return PALETTE[posId];
}

// 사투리/고전어/한국어 핵심 어휘 표면형 보조 힌트 (Row 2가 영어 외 언어이거나 개념 ID 누락 시 방어)
const SURFACE_WORD_POS_HINTS: Record<string, CanonicalPosId> = {
  // B02 Peräpohjola
  ny: 'ADV',
  lämmin: 'ADJ',
  leipomosa: 'NOUN',
  // B05 Podhale Goral
  tyj: 'DET_DEM',
  fest: 'ADV',
  barz: 'ADV',
  świyze: 'ADJ',
  świeze: 'ADJ',
  piekarni: 'NOUN',
  // B06 / B07 Russian
  булочной: 'NOUN',
  // B10 Arabic
  'هَذَا': 'DET_DEM',
  'هذا': 'DET_DEM',
  // B16 Sanskrit
  'आपणे': 'NOUN',
  // B18 Latin
  valde: 'ADV',
  pistorio: 'NOUN',
  // Korean core words (MID_KO에서는 Row 2가 중국어이므로 표면형으로 100% 보강)
  지금: 'ADV',
  바로: 'ADV',
  정말: 'ADV',
  매우: 'ADV',
  아주: 'ADV',
  이: 'DET_DEM',
  그: 'DET_DEM',
  저: 'DET_DEM',
  빵집에는: 'NOUN',
  빵집에서: 'NOUN',
  빵집: 'NOUN',
  빵과: 'NOUN',
  빵: 'NOUN',
  도넛이: 'NOUN',
  도넛: 'NOUN',
  따뜻한: 'ADJ',
  신선한: 'ADJ',
  맛있어요: 'ADJ',
  맛있습니다: 'ADJ',
  맛있다: 'ADJ',
  그리고: 'CONJ',
};

function cleanSurfaceForHint(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/^[\s.,!?;:()"'«»„“،؟।॥—–-]+|[\s.,!?;:()"'«»„“،؟।॥—–-]+$/g, '')
    .trim();
}

export function resolveCanonicalGrammarChipStyle(
  token: RawGrammarTokenInput,
): NormalizedGrammarChipStyle {
  let canonicalPos: CanonicalPosId | undefined;

  // 0순위: 듀얼 피벗 정밀 품사 태거(EN_SVO / KO_SOV)가 확정한 표준 품사
  if (token.explicitCanonicalPos && PALETTE[token.explicitCanonicalPos]) {
    canonicalPos = token.explicitCanonicalPos;
  }

  // 1순위: Concept ID 상속 (미국식 영어 피벗과 100% 강제 동기화)
  if (!canonicalPos && token.conceptId) {
    const cleanConcept = token.conceptId.replace(/[\[\]\s]/g, '').toUpperCase();
    if (CONCEPT_MAP[cleanConcept]) {
      canonicalPos = CONCEPT_MAP[cleanConcept];
    } else if (token.livePivotPosByConcept && token.livePivotPosByConcept[cleanConcept]) {
      canonicalPos = token.livePivotPosByConcept[cleanConcept];
    }
  }

  // 2순위: 영어 뜻(Row 2 English Gloss) 기반 정밀 판정 (B02 ny/lämmin, B05 tyj/fest/świyze, B18 valde 완치!)
  if (!canonicalPos && token.englishGloss) {
    const normGloss = token.englishGloss
      .toLowerCase()
      .replace(/[.,!?;:()]/g, '')
      .trim();
    if (GLOSS_MAP[normGloss]) {
      canonicalPos = GLOSS_MAP[normGloss];
    } else if (/^(at|in|on|of)\s+/.test(normGloss) && /bakery|shop|store|pharmacy|place/.test(normGloss)) {
      canonicalPos = 'NOUN';
    } else if (/^(really|very|right|now|just|super|always|often|quickly|slowly|here|there)\b/.test(normGloss)) {
      canonicalPos = 'ADV';
    } else if (/\b(warm|fresh|good|delicious|lovely|hot|cozy|tasty|sweet|soft|crisp|cold|new|old)\b/.test(normGloss)) {
      canonicalPos = 'ADJ';
    } else if (/\b(bread|donut|donuts|bakery|loaf|pastries|pharmacy|elevator|apartment|flat|coffee|water|rain)\b/.test(normGloss)) {
      canonicalPos = 'NOUN';
    } else if (/\b(this|that|these|those)\b/.test(normGloss)) {
      canonicalPos = 'DET_DEM';
    } else if (/^(is|are|was|were|taste|tastes|be|eat|buy|go|come|see|have|has)\b/.test(normGloss)) {
      canonicalPos = 'VERB';
    } else if (/^(and|but|or|because|if|so|while|although)\b/.test(normGloss)) {
      canonicalPos = 'CONJ';
    } else if (/^(at|in|on|to|from|with|by|for|about|into|near|under|over)\b$/.test(normGloss)) {
      canonicalPos = 'PREP';
    } else if (/^(the|a|an)$/.test(normGloss)) {
      canonicalPos = 'ART';
    } else if (/^(everything|everyone|something|it|they|we|you|he|she|i|me|us|them)$/.test(normGloss)) {
      canonicalPos = 'PRON';
    }
  }

  // 2.5순위: 표면형 보강 (한국어 카드 등 Row 2가 중국어/한국어인 경우 + 알려진 사투리/고전어 오표기 방어)
  if (!canonicalPos && token.surfaceWord) {
    const cleanSurf = cleanSurfaceForHint(token.surfaceWord);
    const hit = SURFACE_WORD_POS_HINTS[cleanSurf] ?? SURFACE_WORD_POS_HINTS[cleanSurf.toLowerCase()];
    if (hit) {
      canonicalPos = hit;
    }
  }

  // 3순위: 레거시 라벨 정규화 폴백 (자유입력 동적 문장용)
  if (!canonicalPos && token.rawPosLabel) {
    const raw = token.rawPosLabel.trim();
    if (LEGACY_MAP[raw]) {
      canonicalPos = LEGACY_MAP[raw];
    } else if (/VERB|동사|서술어/i.test(raw)) {
      canonicalPos = 'VERB';
    } else if (/ADJ|형용사|관형사|최상급/i.test(raw)) {
      canonicalPos = 'ADJ';
    } else if (/ADV|부사/i.test(raw) && !/^부사어$/i.test(raw)) {
      canonicalPos = 'ADV';
    } else if (/DET|지시/i.test(raw)) {
      canonicalPos = 'DET_DEM';
    } else if (/PREP|전치사/i.test(raw) && !/전치격/i.test(raw)) {
      canonicalPos = 'PREP';
    } else if (/CONJ|접속/i.test(raw)) {
      canonicalPos = 'CONJ';
    } else if (/PRON|대명사/i.test(raw)) {
      canonicalPos = 'PRON';
    } else if (/ART|관사/i.test(raw)) {
      canonicalPos = 'ART';
    } else if (/INTJ|감탄|추임새/i.test(raw)) {
      canonicalPos = 'INTJ';
    } else {
      canonicalPos = 'NOUN';
    }
  }

  const finalPos: CanonicalPosId = canonicalPos ?? 'NOUN';
  const style = PALETTE[finalPos];

  // 격(Case) 보조 배지 추출 (색상은 절대 바꾸지 않고 라벨 뒤에만 ' · 처격' 등으로 표시)
  let subBadge = '';
  if (token.rawPosLabel && (finalPos === 'NOUN' || finalPos === 'DET_DEM')) {
    for (const ext of ssot.caseSubBadgeExtractors) {
      if (new RegExp(ext.regex, 'i').test(token.rawPosLabel)) {
        subBadge = ` · ${ext.subBadgeKo}`;
        break;
      }
    }
  }

  return {
    canonicalPos: finalPos,
    displayLabelKo: `${style.labelKo}${subBadge}`,
    bgHex: style.bgHex,
    borderHex: style.borderHex,
    textHex: style.textHex,
    badgeBgHex: style.badgeBgHex,
  };
}

export interface GrammarPosColorGoldenTestResult {
  id: string;
  block: string;
  surfaceWord: string;
  expectedPos: CanonicalPosId;
  actualPos: CanonicalPosId;
  expectedBg: string;
  actualBg: string;
  displayLabelKo: string;
  passed: boolean;
}

export function runGrammarPosColorGoldenSelfTest(): {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: GrammarPosColorGoldenTestResult[];
} {
  const results: GrammarPosColorGoldenTestResult[] = goldenTests.tests.map((tc) => {
    const resolved = resolveCanonicalGrammarChipStyle({
      surfaceWord: tc.surfaceWord,
      englishGloss: tc.englishGloss,
      rawPosLabel: tc.rawPosLabel,
    });
    const passed =
      resolved.canonicalPos === tc.expectedPos &&
      resolved.bgHex.toUpperCase() === tc.expectedBg.toUpperCase();
    return {
      id: tc.id,
      block: tc.block,
      surfaceWord: tc.surfaceWord,
      expectedPos: tc.expectedPos as CanonicalPosId,
      actualPos: resolved.canonicalPos,
      expectedBg: tc.expectedBg,
      actualBg: resolved.bgHex,
      displayLabelKo: resolved.displayLabelKo,
      passed,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: goldenTests.suiteName,
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    allPassed: passedCount === results.length,
    results,
  };
}
