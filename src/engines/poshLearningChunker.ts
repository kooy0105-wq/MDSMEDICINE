import {
  POS_CATEGORIES,
  type GrammarTokenCapsule,
  type PosSpec,
} from '../engine/grammarEngine';

export interface PoshComparisonPair {
  id: string;
  usPhrase: string;
  poshPhrase: string;
  meaningKo: string;
}

/**
 * 5 core US <-> UK Posh (Upper RP) 1:1 contrast pairs rendered in the
 * B15 cheatsheet bar and spoken sequentially via [B13 US -> 450ms -> B15 UK Posh].
 */
export const POSH_CHEATSHEET_PAIRS: PoshComparisonPair[] = [
  {
    id: 'posh_now',
    usPhrase: 'Right now',
    poshPhrase: 'At this very moment',
    meaningKo: '바로 지금',
  },
  {
    id: 'posh_donuts',
    usPhrase: 'fresh donuts',
    poshPhrase: 'freshly baked doughnuts',
    meaningKo: '갓 구운 도넛',
  },
  {
    id: 'posh_bakery',
    usPhrase: 'this bakery',
    poshPhrase: 'this splendid bakery',
    meaningKo: '이 근사한 빵집',
  },
  {
    id: 'posh_good',
    usPhrase: 'really good',
    poshPhrase: 'frightfully good',
    meaningKo: '지독히 훌륭한(정말 맛있는)',
  },
  {
    id: 'posh_marvellous',
    usPhrase: 'amazing',
    poshPhrase: 'rather marvellous indeed',
    meaningKo: '실로 경이롭구나',
  },
];

interface PoshPhraseRule {
  pattern: RegExp;
  pos: PosSpec;
  row1Label: string;
  row2Gloss: string;
  conceptKey: string;
  extraConceptKeys?: string[];
  poshTag?: string;
}

const GENERIC_POSH_PHRASE_RULES: PoshPhraseRule[] = [
  {
    pattern: /^At this very moment[,;]?/i,
    pos: POS_CATEGORIES.ADV,
    row1Label: '포쉬 시간구 ≈ Right now',
    row2Gloss: '바로 이 순간에(지금)',
    conceptKey: 'CONCEPT_NOW',
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^freshly baked\b/i,
    pos: POS_CATEGORIES.ADJ,
    row1Label: '포쉬 분사구 ≈ fresh',
    row2Gloss: '갓 구워낸',
    conceptKey: 'CONCEPT_FRESH',
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^at this splendid bakery\b/i,
    pos: POS_CATEGORIES.PREP,
    row1Label: '포쉬 장소구 ≈ at this bakery',
    row2Gloss: '이 근사한 빵집에서',
    conceptKey: 'CONCEPT_BAKERY',
    extraConceptKeys: ['CONCEPT_AT', 'CONCEPT_THIS'],
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^this splendid bakery\b/i,
    pos: POS_CATEGORIES.OBJ,
    row1Label: '포쉬 명사구 ≈ this bakery',
    row2Gloss: '이 근사한 빵집',
    conceptKey: 'CONCEPT_BAKERY',
    extraConceptKeys: ['CONCEPT_THIS'],
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^frightfully good[,;.]?/i,
    pos: POS_CATEGORIES.ADJ,
    row1Label: '포쉬 강조구 ≈ really good',
    row2Gloss: '지독히 훌륭한(정말 맛있는)',
    conceptKey: 'CONCEPT_GOOD',
    extraConceptKeys: ['CONCEPT_VERY'],
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^rather marvellous indeed[.!]?/i,
    pos: POS_CATEGORIES.FILLER,
    row1Label: '포쉬 감탄종결',
    row2Gloss: '실로 경이롭구나',
    conceptKey: 'CONCEPT_GOOD',
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^rather marvellous[,;.]?/i,
    pos: POS_CATEGORIES.ADJ,
    row1Label: '포쉬 감탄구',
    row2Gloss: '실로 경이로운',
    conceptKey: 'CONCEPT_GOOD',
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^rather splendid[,;.]?/i,
    pos: POS_CATEGORIES.ADJ,
    row1Label: '포쉬 형용사구',
    row2Gloss: '매우 근사한',
    conceptKey: 'CONCEPT_GOOD',
    poshTag: '🎩 Posh',
  },
  {
    pattern: /^on the kerb\b/i,
    pos: POS_CATEGORIES.PREP,
    row1Label: '영국 장소구 (kerb=curb)',
    row2Gloss: '연석 위에(UK)',
    conceptKey: 'CONCEPT_CURB',
    extraConceptKeys: ['CONCEPT_ON', 'CONCEPT_DET'],
    poshTag: '🇬🇧 UK',
  },
  {
    pattern: /^outside the entrance[,;]?/i,
    pos: POS_CATEGORIES.PREP,
    row1Label: '장소 전치사구',
    row2Gloss: '현관 바깥에',
    conceptKey: 'CONCEPT_ENTRANCE',
    extraConceptKeys: ['CONCEPT_OUTSIDE', 'CONCEPT_DET'],
  },
  {
    pattern: /^at the chemist(?:['’]s)?\b/i,
    pos: POS_CATEGORIES.PREP,
    row1Label: '영국 약국 표현 ≈ drugstore',
    row2Gloss: '약국에서(UK)',
    conceptKey: 'CONCEPT_PHARMACY',
    extraConceptKeys: ['CONCEPT_AT', 'CONCEPT_DET'],
    poshTag: '🇬🇧 UK',
  },
  {
    pattern: /^take the lift\b/i,
    pos: POS_CATEGORIES.VERB,
    row1Label: '영국 구문 ≈ take the elevator',
    row2Gloss: '엘리베이터를 타다(UK)',
    conceptKey: 'CONCEPT_ELEVATOR',
    extraConceptKeys: ['CONCEPT_TAKE', 'CONCEPT_DET'],
    poshTag: '🇬🇧 UK',
  },
  {
    pattern: /^to my flat[.!?]?/i,
    pos: POS_CATEGORIES.PREP,
    row1Label: '영국 주거 표현 ≈ apartment',
    row2Gloss: '내 아파트로(UK)',
    conceptKey: 'CONCEPT_APARTMENT',
    extraConceptKeys: ['CONCEPT_TO', 'CONCEPT_MY'],
    poshTag: '🇬🇧 UK',
  },
  {
    pattern: /^the warm\b/i,
    pos: POS_CATEGORIES.ADJ,
    row1Label: '관사+형용사',
    row2Gloss: '그 따뜻한',
    conceptKey: 'CONCEPT_WARM',
    extraConceptKeys: ['CONCEPT_DET'],
  },
];

/**
 * Builds semantic Posh chunk capsules for B15 (UK Posh / Upper RP).
 * - Preset 1 returns the exact 10 high-learning-efficiency semantic chunks with
 *   multi-concept keys so clicking ANY chunk lights up every corresponding US/KO token
 *   and clicking ANY US/KO token lights up its matching Posh chunk.
 * - Other presets / free inputs merge recognizable Posh/UK multi-word idioms while
 *   preserving individual tokens for remaining words (returns null if no multi-word
 *   Posh chunk applies, allowing caller to keep standard tokenization).
 */
export function buildB15PoshChunkCapsules(
  displayText: string,
  fallbackTokens: GrammarTokenCapsule[],
): GrammarTokenCapsule[] | null {
  const normalized = displayText.trim();
  const lower = normalized.toLowerCase();

  // Exact Preset 1 Posh bakery showcase -> 10 semantic chunks
  if (
    lower.includes('at this very moment') &&
    lower.includes('splendid bakery') &&
    lower.includes('frightfully good')
  ) {
    const specs: Array<{
      pos: PosSpec;
      row1Label: string;
      row2Gloss: string;
      row3Surface: string;
      conceptKey: string;
      extraConceptKeys?: string[];
      poshTag?: string;
    }> = [
      {
        pos: POS_CATEGORIES.ADV,
        row1Label: '포쉬 시간구 ≈ Right now',
        row2Gloss: '바로 이 순간에(지금)',
        row3Surface: 'At this very moment,',
        conceptKey: 'CONCEPT_NOW',
        poshTag: '🎩 Posh',
      },
      {
        pos: POS_CATEGORIES.ADJ,
        row1Label: '관사+형용사',
        row2Gloss: '그 따뜻한',
        row3Surface: 'the warm',
        conceptKey: 'CONCEPT_WARM',
        extraConceptKeys: ['CONCEPT_DET'],
      },
      {
        pos: POS_CATEGORIES.OBJ,
        row1Label: '명사',
        row2Gloss: '빵',
        row3Surface: 'bread',
        conceptKey: 'CONCEPT_BREAD',
      },
      {
        pos: POS_CATEGORIES.CONJ,
        row1Label: '접속사',
        row2Gloss: '그리고/와',
        row3Surface: 'and',
        conceptKey: 'CONCEPT_AND',
      },
      {
        pos: POS_CATEGORIES.ADJ,
        row1Label: '포쉬 분사구 ≈ fresh',
        row2Gloss: '갓 구워낸',
        row3Surface: 'freshly baked',
        conceptKey: 'CONCEPT_FRESH',
        poshTag: '🎩 Posh',
      },
      {
        pos: POS_CATEGORIES.OBJ,
        row1Label: '영국 철자',
        row2Gloss: '도넛(UK)',
        row3Surface: 'doughnuts',
        conceptKey: 'CONCEPT_DONUT',
        poshTag: '🇬🇧 UK',
      },
      {
        pos: POS_CATEGORIES.PREP,
        row1Label: '포쉬 장소구 ≈ at this bakery',
        row2Gloss: '이 근사한 빵집에서',
        row3Surface: 'at this splendid bakery',
        conceptKey: 'CONCEPT_BAKERY',
        extraConceptKeys: ['CONCEPT_AT', 'CONCEPT_THIS'],
        poshTag: '🎩 Posh',
      },
      {
        pos: POS_CATEGORIES.VERB,
        row1Label: '동사',
        row2Gloss: '맛이 나다',
        row3Surface: 'taste',
        conceptKey: 'CONCEPT_TASTE',
      },
      {
        pos: POS_CATEGORIES.ADJ,
        row1Label: '포쉬 강조구 ≈ really good',
        row2Gloss: '지독히 훌륭한(정말 맛있는)',
        row3Surface: 'frightfully good,',
        conceptKey: 'CONCEPT_GOOD',
        extraConceptKeys: ['CONCEPT_VERY'],
        poshTag: '🎩 Posh',
      },
      {
        pos: POS_CATEGORIES.FILLER,
        row1Label: '포쉬 감탄종결',
        row2Gloss: '실로 경이롭구나',
        row3Surface: 'rather marvellous indeed.',
        conceptKey: 'CONCEPT_GOOD',
        poshTag: '🎩 Posh',
      },
    ];

    return specs.map((item, idx) => ({
      id: `BOT_TARGET_POSH_${idx}_${item.row3Surface}`,
      tierId: 'BOT_TARGET',
      pos: item.pos,
      row1Label: item.row1Label,
      row2Gloss: item.row2Gloss,
      row3Surface: item.row3Surface,
      conceptKey: item.conceptKey,
      extraConceptKeys: item.extraConceptKeys,
      poshTag: item.poshTag,
      isRtl: false,
    }));
  }

  // Generic Posh / UK phrase chunker for Presets 2-4 and free input
  const merged: GrammarTokenCapsule[] = [];
  let cursor = 0;
  let mergedAny = false;

  while (cursor < fallbackTokens.length) {
    const remainingText = fallbackTokens
      .slice(cursor)
      .map((t) => t.row3Surface)
      .join(' ');

    let matchedRule: PoshPhraseRule | null = null;
    let matchedText = '';
    for (const rule of GENERIC_POSH_PHRASE_RULES) {
      const m = remainingText.match(rule.pattern);
      if (m && m[0]) {
        matchedRule = rule;
        matchedText = m[0].trim();
        break;
      }
    }

    if (matchedRule && matchedText) {
      const wordCount = matchedText.split(/\s+/).filter(Boolean).length;
      if (wordCount >= 2 && cursor + wordCount <= fallbackTokens.length) {
        const slice = fallbackTokens.slice(cursor, cursor + wordCount);
        const surface = slice.map((t) => t.row3Surface).join(' ');
        const combinedExtra = Array.from(
          new Set([
            ...(matchedRule.extraConceptKeys ?? []),
            ...slice
              .map((t) => t.conceptKey)
              .filter(
                (k) =>
                  Boolean(k) &&
                  k !== matchedRule!.conceptKey &&
                  !k.startsWith('CONCEPT_IDX_'),
              ),
          ]),
        );
        merged.push({
          id: `BOT_TARGET_POSH_${merged.length}_${surface}`,
          tierId: 'BOT_TARGET',
          pos: matchedRule.pos,
          row1Label: matchedRule.row1Label,
          row2Gloss: matchedRule.row2Gloss,
          row3Surface: surface,
          conceptKey: matchedRule.conceptKey,
          extraConceptKeys: combinedExtra.length > 0 ? combinedExtra : undefined,
          poshTag: matchedRule.poshTag,
          isRtl: false,
        });
        cursor += wordCount;
        mergedAny = true;
        continue;
      }
    }

    const tok = fallbackTokens[cursor];
    const cleanTok = tok.row3Surface.toLowerCase().replace(/[^a-z]/g, '');
    const ukTag =
      cleanTok === 'doughnuts' ||
      cleanTok === 'kerb' ||
      cleanTok === 'chemist' ||
      cleanTok === 'lift' ||
      cleanTok === 'flat' ||
      cleanTok === 'marvellous'
        ? '🇬🇧 UK'
        : undefined;
    merged.push(ukTag ? { ...tok, poshTag: ukTag } : tok);
    cursor += 1;
  }

  return mergedAny || merged.some((t) => Boolean(t.poshTag)) ? merged : null;
}
