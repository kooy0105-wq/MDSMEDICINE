// B15 영국 왕실 포쉬(Royal Upper RP) ↔ 표준 미국식 영어·한국어 1:1 정밀 구문 매칭 엔진
// 아무리 긴 영국식 왕실 표현도 표준 영어의 어느 구문에서 확장됐는지 0.1초 만에 1:1 매칭합니다.

import {
  ROYAL_POSH_RULES,
  type PoshComparisonPair,
  type RoyalPoshTransformResult,
} from './royalPoshTransformer';
import { getCachedBatchTokenGloss } from './batchTokenGlossApi';

export interface AlignedPoshPair {
  id: string;
  usSegment: string;       // 표준 미국식 원구 (예: "awakens the mind")
  poshSegment: string;     // 영국 왕실 포쉬 구문 (예: "gracefully rouses one's intellect")
  koMeaning: string;       // 한국어 직역 (예: "지성을 우아하게 일깨우다 (마음을 깨우다)")
  roleId: string;
  roleLabel: string;       // 예: "👑 왕실 서술구"
  isElevated: boolean;     // 왕실 격상 적용 여부
  isFrame?: boolean;       // <2건 자동 왕실 프레임 여부
  conceptKey: string;
  extraConceptKeys?: string[];
}

export interface BidirectionalPoshChunkCapsule {
  id: string;
  row1RoleId: string;
  row1Label: string;
  row2Gloss: string;       // B15: "= [표준영어 원구] · [한국어 직역]" / US: 한국어 직역
  row3Surface: string;
  poshTag?: string;
  conceptKeys: string[];
}

interface RoyalPhraseAlignmentRule {
  id: string;
  usRx: RegExp;
  poshRx: RegExp;
  usLabel: string;
  poshLabel: string;
  koMeaning: string;
  roleId: string;
  roleLabel: string;
  conceptKeys: string[];
  isFrame?: boolean;
}

const ROYAL_PHRASE_ALIGNMENT_RULES: RoyalPhraseAlignmentRule[] = [
  // Preset 1 (Bakery)
  {
    id: 'now',
    usRx: /\bRight now,?\b/i,
    poshRx: /\bAt this very moment,?\b/i,
    usLabel: 'Right now',
    poshLabel: 'At this very moment,',
    koMeaning: '바로 이 순간에 (지금)',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_NOW'],
  },
  {
    id: 'freshly_baked',
    usRx: /\bfresh donuts\b/i,
    poshRx: /\bfreshly baked doughnuts\b/i,
    usLabel: 'fresh donuts',
    poshLabel: 'freshly baked doughnuts',
    koMeaning: '갓 구워낸 도넛 (신선한 도넛)',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_FRESH', 'CONCEPT_DONUT'],
  },
  {
    id: 'splendid_bakery',
    usRx: /\bat this bakery\b/i,
    poshRx: /\bat this most splendid bakery\b/i,
    usLabel: 'at this bakery',
    poshLabel: 'at this most splendid bakery',
    koMeaning: '이 지극히 근사한 빵집에서 (이 빵집에서)',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_AT', 'CONCEPT_THIS', 'CONCEPT_BAKERY'],
  },
  {
    id: 'frightfully_good',
    usRx: /\breally good\.?\b/i,
    poshRx: /\bfrightfully good, rather marvellous indeed\.?\b/i,
    usLabel: 'really good',
    poshLabel: 'frightfully good, rather marvellous indeed.',
    koMeaning: '지독히 훌륭하고 실로 경이로운 (정말 맛있는)',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 극찬구',
    conceptKeys: ['CONCEPT_VERY', 'CONCEPT_GOOD'],
  },

  // Preset 2 (SPb Rain)
  {
    id: 'brisk_rain',
    usRx: /\bRain is falling\b/i,
    poshRx: /\bA rather brisk rain is descending\b/i,
    usLabel: 'Rain is falling',
    poshLabel: 'A rather brisk rain is descending',
    koMeaning: '꽤 거센 비가 내리고 있다 (비가 내리고 있다)',
    roleId: 'SUBJ',
    roleLabel: '👑 왕실 주어·서술구',
    conceptKeys: ['CONCEPT_RAIN', 'CONCEPT_BE', 'CONCEPT_FALL'],
  },
  {
    id: 'grand_entrance',
    usRx: /\boutside the entrance,?\b/i,
    poshRx: /\bjust beyond the grand entrance,?\b/i,
    usLabel: 'outside the entrance',
    poshLabel: 'just beyond the grand entrance,',
    koMeaning: '웅장한 정문 바로 너머에 (현관 밖에)',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_OUTSIDE', 'CONCEPT_ENTRANCE'],
  },
  {
    id: 'happily_remain',
    usRx: /\bstill remain\.?\b/i,
    poshRx: /\bmost happily remain\.?\b/i,
    usLabel: 'still remain',
    poshLabel: 'most happily remain.',
    koMeaning: '참으로 다행히 남아 있다 (여전히 남아 있다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_STILL', 'CONCEPT_REMAIN'],
  },

  // Preset 3 (Wisdom)
  {
    id: 'quiet_morning',
    usRx: /\bIn the quiet morning,?\b/i,
    poshRx: /\bUpon this most tranquil of mornings,?\b/i,
    usLabel: 'In the quiet morning',
    poshLabel: 'Upon this most tranquil of mornings,',
    koMeaning: '이 지극히 평온한 아침에 (고요한 아침에)',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_IN', 'CONCEPT_QUIET', 'CONCEPT_MORNING'],
  },
  {
    id: 'noble_truth',
    usRx: /\btruth\b/i,
    poshRx: /\bnoble truth\b/i,
    usLabel: 'truth',
    poshLabel: 'noble truth',
    koMeaning: '고귀한 진리 (진실)',
    roleId: 'SUBJ',
    roleLabel: '👑 왕실 주어구',
    conceptKeys: ['CONCEPT_TRUTH'],
  },
  {
    id: 'invariably',
    usRx: /\balways\b/i,
    poshRx: /\binvariably\b/i,
    usLabel: 'always',
    poshLabel: 'invariably',
    koMeaning: '변함없이 (언제나)',
    roleId: 'ADV',
    roleLabel: '👑 왕실 부사',
    conceptKeys: ['CONCEPT_ALWAYS'],
  },
  {
    id: 'awakens_intellect',
    usRx: /\bawakens the mind\b/i,
    poshRx: /\bgracefully rouses one's intellect\b/i,
    usLabel: 'awakens the mind',
    poshLabel: "gracefully rouses one's intellect",
    koMeaning: '지성을 우아하게 일깨우다 (마음을 깨우다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_AWAKEN', 'CONCEPT_MIND'],
  },
  {
    id: 'crystalline_radiance',
    usRx: /\blike clear light\.?\b/i,
    poshRx: /\bmuch akin to crystalline radiance\.?\b/i,
    usLabel: 'like clear light',
    poshLabel: 'much akin to crystalline radiance.',
    koMeaning: '수정 같은 광채와 흡사하게 (맑은 빛처럼)',
    roleId: 'PREP',
    roleLabel: '👑 왕실 비유구',
    conceptKeys: ['CONCEPT_LIKE', 'CONCEPT_LIGHT'],
  },

  // Preset 4 (Clinic Schedule)
  {
    id: 'morrow_morning',
    usRx: /\bTomorrow morning\b/i,
    poshRx: /\bUpon the morrow's morning,?\b/i,
    usLabel: 'Tomorrow morning',
    poshLabel: "Upon the morrow's morning,",
    koMeaning: '내일 아침에 (왕실 시간구)',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_TOMORROW', 'CONCEPT_MORNING'],
  },
  {
    id: 'royal_chemist',
    usRx: /\bat the pharmacy\b/i,
    poshRx: /\bat the royal chemist\b/i,
    usLabel: 'at the pharmacy',
    poshLabel: 'at the royal chemist',
    koMeaning: '영국 왕실 약국에서 (약국에서)',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_AT', 'CONCEPT_PHARMACY'],
  },
  {
    id: 'kindly_lift',
    usRx: /\btake the elevator\b/i,
    poshRx: /\bkindly take the lift\b/i,
    usLabel: 'take the elevator',
    poshLabel: 'kindly take the lift',
    koMeaning: '정중히 승강기를 이용하다 (엘리베이터를 타다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_ELEVATOR'],
  },
  {
    id: 'splendid_flat',
    usRx: /\bto my apartment\.?\b/i,
    poshRx: /\bto one's splendid flat\.?\b/i,
    usLabel: 'to my apartment',
    poshLabel: "to one's splendid flat.",
    koMeaning: '근사한 플랫으로 (내 아파트로)',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_TO', 'CONCEPT_APARTMENT'],
  },

  // General free-input Royal Posh phrases
  {
    id: 'one_fancies',
    usRx: /\bI think\b/i,
    poshRx: /\bOne rather fancies\b/i,
    usLabel: 'I think',
    poshLabel: 'One rather fancies',
    koMeaning: '사료되건대 (나는 생각한다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_SELF', 'CONCEPT_THINK'],
  },
  {
    id: 'dearly_wish',
    usRx: /\bwant to\b/i,
    poshRx: /\bshould dearly wish to\b/i,
    usLabel: 'want to',
    poshLabel: 'should dearly wish to',
    koMeaning: '간절히 원하노라 (~하고 싶다)',
    roleId: 'AUX',
    roleLabel: '👑 왕실 조동사구',
    conceptKeys: ['CONCEPT_WANT'],
  },
  {
    id: 'good_day',
    usRx: /\b(hello|hi)\b/i,
    poshRx: /\bGood day to you\b/i,
    usLabel: 'Hello',
    poshLabel: 'Good day to you',
    koMeaning: '고귀한 하루 되시길 (안녕하세요)',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 인사구',
    conceptKeys: ['CONCEPT_HELLO'],
  },
  {
    id: 'terribly_grateful',
    usRx: /\bthank you\b/i,
    poshRx: /\bone is most terribly grateful\b/i,
    usLabel: 'thank you',
    poshLabel: 'one is most terribly grateful',
    koMeaning: '더없이 감사드립니다 (감사합니다)',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 감사구',
    conceptKeys: ['CONCEPT_THANKS'],
  },
  {
    id: 'splendid_day',
    usRx: /\btoday\b/i,
    poshRx: /\bon this splendid day\b/i,
    usLabel: 'today',
    poshLabel: 'on this splendid day',
    koMeaning: '이 근사한 오늘 (오늘)',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_TODAY'],
  },

  // Universal Royal Posh framing (<2 hits)
  {
    id: 'observe_frame_start',
    usRx: /^/i,
    poshRx: /\bOne must observe that\b/i,
    usLabel: '(표준 서술 시작)',
    poshLabel: 'One must observe that',
    koMeaning: '살펴보건대 (왕실 품격 도입구)',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 도입구',
    conceptKeys: ['CONCEPT_ROYAL_FRAME_OPEN'],
    isFrame: true,
  },
  {
    id: 'remarkably_end',
    usRx: /$/i,
    poshRx: /,?\s*quite remarkably indeed\.?$/i,
    usLabel: '(표준 서술 종결)',
    poshLabel: ', quite remarkably indeed.',
    koMeaning: '실로 놀랍게도 (왕실 감탄 종결구)',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 종결구',
    conceptKeys: ['CONCEPT_ROYAL_FRAME_CLOSE'],
    isFrame: true,
  },
];

const WORD_ELEVATIONS: Array<{
  rx: RegExp;
  usW: string;
  poshW: string;
  koW: string;
  roleId: string;
  roleLabel: string;
  conceptKey: string;
}> = [
  { rx: /\bexceedingly\b/i, usW: 'very', poshW: 'exceedingly', koW: '지극히/대단히 (매우)', roleId: 'ADV', roleLabel: '👑 왕실 부사', conceptKey: 'CONCEPT_VERY' },
  { rx: /\bfrightfully\b/i, usW: 'really', poshW: 'frightfully', koW: '지독히/참으로 (정말)', roleId: 'ADV', roleLabel: '👑 왕실 부사', conceptKey: 'CONCEPT_VERY' },
  { rx: /\bsplendid\b/i, usW: 'good', poshW: 'splendid', koW: '근사한/훌륭한 (좋은)', roleId: 'ADJ', roleLabel: '👑 왕실 형용사', conceptKey: 'CONCEPT_GOOD' },
  { rx: /\bmarvellous\b/i, usW: 'great', poshW: 'marvellous', koW: '경이로운 (훌륭한)', roleId: 'ADJ', roleLabel: '👑 왕실 형용사', conceptKey: 'CONCEPT_GOOD' },
  { rx: /\bmost delectable\b/i, usW: 'delicious', poshW: 'most delectable', koW: '지극히 감미로운 (맛있는)', roleId: 'ADJ', roleLabel: '👑 왕실 극찬구', conceptKey: 'CONCEPT_GOOD' },
  { rx: /\bmost delighted\b/i, usW: 'happy', poshW: 'most delighted', koW: '더없이 기쁜 (행복한)', roleId: 'ADJ', roleLabel: '👑 왕실 형용사', conceptKey: 'CONCEPT_GOOD' },
];

/**
 * 현재 표준 영어 문장과 왕실 포쉬 문장을 1:1 구문 쌍으로 정밀 정렬합니다.
 * 상단 `🇺🇸 미국식 ↔ 👑 영국 왕실 포쉬 1:1 치트시트 바`에서 동적 렌더링됩니다.
 */
export function buildAlignedPoshComparison(
  standardUsSentence: string,
  royalPoshSentence: string,
  appliedPairs?: PoshComparisonPair[],
): AlignedPoshPair[] {
  const pairs: AlignedPoshPair[] = [];
  const matchedPoshFragments: string[] = [];

  for (const rule of ROYAL_PHRASE_ALIGNMENT_RULES) {
    if (rule.poshRx.test(royalPoshSentence)) {
      pairs.push({
        id: rule.id,
        usSegment: rule.usLabel,
        poshSegment: rule.poshLabel,
        koMeaning: rule.koMeaning,
        roleId: rule.roleId,
        roleLabel: rule.roleLabel,
        isElevated: true,
        isFrame: rule.isFrame,
        conceptKey: rule.conceptKeys[0],
        extraConceptKeys: rule.conceptKeys.slice(1),
      });
      matchedPoshFragments.push(rule.poshLabel.toLowerCase());
    }
  }

  // 자유입력 60+ 규칙으로 치환된 appliedPairs도 치트시트 바에 100% 반영
  if (appliedPairs && appliedPairs.length > 0) {
    for (const p of appliedPairs) {
      const normPosh = p.poshPhrase.replace(/[.,!?]+$/g, '').trim().toLowerCase();
      if (!normPosh) continue;
      const alreadyIncluded = matchedPoshFragments.some(
        (frag) => frag.includes(normPosh) || normPosh.includes(frag.replace(/[.,!?]+$/g, '').trim()),
      );
      if (alreadyIncluded) continue;
      pairs.push({
        id: `dyn_${p.id}`,
        usSegment: p.usPhrase,
        poshSegment: p.poshPhrase,
        koMeaning: p.koHint,
        roleId: p.roleId || 'ADV',
        roleLabel: p.roleLabel || '👑 왕실 표현',
        isElevated: true,
        isFrame: p.isFrame,
        conceptKey: p.conceptKeys?.[0] ?? `CONCEPT_POSH_${p.id.toUpperCase()}`,
        extraConceptKeys: p.conceptKeys && p.conceptKeys.length > 1 ? p.conceptKeys.slice(1) : undefined,
      });
      matchedPoshFragments.push(normPosh);
    }
  }

  for (const w of WORD_ELEVATIONS) {
    if (
      w.rx.test(royalPoshSentence) &&
      !matchedPoshFragments.some((frag) => frag.includes(w.poshW.toLowerCase()))
    ) {
      pairs.push({
        id: `word_${w.usW}`,
        usSegment: w.usW,
        poshSegment: w.poshW,
        koMeaning: w.koW,
        roleId: w.roleId,
        roleLabel: w.roleLabel,
        isElevated: true,
        conceptKey: w.conceptKey,
      });
    }
  }

  // 철자 대조(kerb/curb, colour/color, flavour/flavor)도 치트시트에서 놓치지 않게 포착
  const UK_SPELLINGS: Array<[RegExp, string, string, string]> = [
    [/\bkerb\b/i, 'curb', 'kerb', '연석 (영국식 철자)'],
    [/\bcolour\b/i, 'color', 'colour', '색상 (영국식 철자)'],
    [/\bflavour\b/i, 'flavor', 'flavour', '풍미 (영국식 철자)'],
  ];
  for (const [rx, usW, ukW, koW] of UK_SPELLINGS) {
    if (rx.test(royalPoshSentence) && new RegExp(`\\b${usW}\\b`, 'i').test(standardUsSentence)) {
      pairs.push({
        id: `spell_${ukW}`,
        usSegment: usW,
        poshSegment: ukW,
        koMeaning: koW,
        roleId: 'OBJ',
        roleLabel: '🇬🇧 영국 철자',
        isElevated: true,
        conceptKey: `CONCEPT_${usW.toUpperCase()}`,
      });
    }
  }

  return pairs;
}

/**
 * B15 구문 묶기 모드에서:
 * 1) 하단 B15 왕실 포쉬 카드의 각 포쉬 구문 캡슐을
 *    Row 1: `👑 왕실 시간구 / 👑 왕실 서술구 / 👑 왕실 비유구 / 👑 왕실 극찬구`
 *    Row 2: `= [표준영어 원구] · [한국어 직역]`
 *    Row 3: 왕실 포쉬 원문 구절
 *    형태로 정밀 보강합니다.
 * 2) 상단 US Contrast Pivot 카드도 동일한 구문 경계(Chunk Boundary)로 병렬 정렬하여
 *    긴 왕실 포쉬 구문을 탭하면 상단 표준 미국식 원구와 1:1 동시 하이라이트됩니다!
 */
export function buildBidirectionalPoshChunks(
  standardUsSentence: string,
  royalPoshInfo: RoyalPoshTransformResult,
): {
  alignedPairs: AlignedPoshPair[];
  b15PoshChunks: BidirectionalPoshChunkCapsule[];
  usAlignedChunks: BidirectionalPoshChunkCapsule[] | null;
} {
  const alignedPairs = buildAlignedPoshComparison(
    standardUsSentence,
    royalPoshInfo.displayText,
    royalPoshInfo.appliedPairs,
  );

  const b15PoshChunks: BidirectionalPoshChunkCapsule[] = royalPoshInfo.chunks.map((chunk) => {
    const matchedRule = ROYAL_PHRASE_ALIGNMENT_RULES.find((r) =>
      r.poshRx.test(chunk.row3Surface),
    );
    const matchedWord =
      !matchedRule && !chunk.row2Gloss.startsWith('= ')
        ? WORD_ELEVATIONS.find((w) => w.rx.test(chunk.row3Surface))
        : undefined;

    if (matchedRule) {
      return {
        id: chunk.id,
        row1RoleId: matchedRule.roleId,
        row1Label: matchedRule.roleLabel,
        row2Gloss: `= ${matchedRule.usLabel} · ${matchedRule.koMeaning}`,
        row3Surface: chunk.row3Surface,
        poshTag: '👑 Royal Posh',
        conceptKeys: Array.from(new Set([...matchedRule.conceptKeys, ...chunk.conceptKeys])),
      };
    }

    if (matchedWord) {
      return {
        id: chunk.id,
        row1RoleId: matchedWord.roleId,
        row1Label: matchedWord.roleLabel,
        row2Gloss: `= ${matchedWord.usW} · ${matchedWord.koW}`,
        row3Surface: chunk.row3Surface,
        poshTag: '👑 Royal Posh',
        conceptKeys: Array.from(new Set([matchedWord.conceptKey, ...chunk.conceptKeys])),
      };
    }

    // royalPoshTransformer에서 이미 "= [US] · [KO]" 형태로 생성된 60+ 자유입력 왕실 구절은 중복 접두 방지
    const alreadyAligned = chunk.row2Gloss.startsWith('= ');
    const usEq =
      !alreadyAligned && chunk.usEquivalent && chunk.usEquivalent !== chunk.row3Surface
        ? `= ${chunk.usEquivalent} · ${chunk.row2Gloss}`
        : chunk.row2Gloss;

    return {
      id: chunk.id,
      row1RoleId: chunk.row1RoleId,
      row1Label: chunk.row1Label,
      row2Gloss: usEq,
      row3Surface: chunk.row3Surface,
      poshTag: chunk.poshTag,
      conceptKeys: chunk.conceptKeys,
    };
  });

  // 상단 US Contrast Pivot도 동일한 구문 경계로 동시 정렬 (프리셋 + 자유입력 60+ 규칙 모두 지원)
  const usChunks: BidirectionalPoshChunkCapsule[] = [];
  const remainingUs = standardUsSentence.trim();
  const nonFrameRules = ROYAL_PHRASE_ALIGNMENT_RULES.filter((r) => !r.isFrame);

  interface UsMatchHit {
    start: number;
    end: number;
    surface: string;
    id: string;
    roleId: string;
    koMeaning: string;
    poshLabel: string;
    conceptKeys: string[];
  }
  const hits: UsMatchHit[] = [];

  for (const rule of nonFrameRules) {
    if (!rule.poshRx.test(royalPoshInfo.displayText)) continue;
    const m = rule.usRx.exec(remainingUs);
    if (m && m[0].trim().length > 0) {
      const start = m.index;
      const end = start + m[0].length;
      if (!hits.some((h) => !(end <= h.start || start >= h.end))) {
        hits.push({
          start,
          end,
          surface: m[0].trim(),
          id: rule.id,
          roleId: rule.roleId,
          koMeaning: rule.koMeaning,
          poshLabel: rule.poshLabel,
          conceptKeys: rule.conceptKeys,
        });
      }
    }
  }

  // 자유입력 60+ 규칙에서 매칭된 항목도 상단 US 카드에 1:1 구문 경계로 정렬
  for (const dynRule of ROYAL_POSH_RULES) {
    if (!royalPoshInfo.appliedPairs.some((p) => p.id === dynRule.id)) continue;
    const rxClone = new RegExp(dynRule.rx.source, 'i');
    const m = rxClone.exec(remainingUs);
    if (m && m[0].trim().length > 0) {
      const start = m.index;
      const end = start + m[0].length;
      if (!hits.some((h) => !(end <= h.start || start >= h.end))) {
        const cleanKo = dynRule.koHint.includes('→')
          ? dynRule.koHint.split('→')[0].trim()
          : dynRule.koHint;
        hits.push({
          start,
          end,
          surface: m[0].trim(),
          id: dynRule.id,
          roleId: dynRule.roleId,
          koMeaning: cleanKo,
          poshLabel: dynRule.poshReplacement,
          conceptKeys: dynRule.conceptKeys,
        });
      }
    }
  }

  hits.sort((a, b) => a.start - b.start);

  if (hits.length >= 2) {
    let cursor = 0;
    let seq = 0;
    const pushPlainUs = (raw: string) => {
      const cleaned = raw.trim().replace(/^,\s*/, '');
      if (!cleaned || /^[.,!?;:]+$/.test(cleaned)) return;
      const plainMap: Record<string, { roleId: string; roleLabel: string; gloss: string; keys: string[] }> = {
        'the warm bread': { roleId: 'OBJ', roleLabel: '명사구', gloss: '따뜻한 빵', keys: ['CONCEPT_DET', 'CONCEPT_WARM', 'CONCEPT_BREAD'] },
        'warm bread': { roleId: 'OBJ', roleLabel: '명사구', gloss: '따뜻한 빵', keys: ['CONCEPT_WARM', 'CONCEPT_BREAD'] },
        'on the curb': { roleId: 'PREP', roleLabel: '미국 장소구 (curb)', gloss: '연석 위에 (US)', keys: ['CONCEPT_ON', 'CONCEPT_DET', 'CONCEPT_CURB'] },
        'i check my schedule': { roleId: 'VERB', roleLabel: '주어+동사구', gloss: '내 일정을 확인하다', keys: ['CONCEPT_SELF', 'CONCEPT_SCHEDULE'] },
        'the': { roleId: 'DET', roleLabel: '정관사', gloss: '그', keys: ['CONCEPT_DET'] },
        'a': { roleId: 'DET', roleLabel: '부정관사', gloss: '하나의', keys: ['CONCEPT_DET'] },
        'an': { roleId: 'DET', roleLabel: '부정관사', gloss: '하나의', keys: ['CONCEPT_DET'] },
        'and': { roleId: 'CONJ', roleLabel: '접속사', gloss: '그리고/와', keys: ['CONCEPT_AND'] },
        'yet': { roleId: 'CONJ', roleLabel: '접속사', gloss: '하지만', keys: ['CONCEPT_YET'] },
        'taste': { roleId: 'VERB', roleLabel: '동사', gloss: '맛이 나다', keys: ['CONCEPT_TASTE'] },
        'borscht': { roleId: 'OBJ', roleLabel: '명사', gloss: '보르시치(수프)', keys: ['CONCEPT_BORSCHT'] },
      };
      const subParts = cleaned.split(/\b(and|yet)\b/i).map((s) => s.trim()).filter((s) => s && !/^[.,!?;:]+$/.test(s));
      for (const sp of subParts) {
        const key = sp.toLowerCase().replace(/[.,!?]+$/g, '');
        const hit = plainMap[key];
        const cachedKo = !hit ? getCachedBatchTokenGloss(sp, 'en', 'ko') : null;
        usChunks.push({
          id: `us_align_plain_${seq++}`,
          row1RoleId: hit?.roleId ?? 'OBJ',
          row1Label: hit?.roleLabel ?? '표준 어구',
          row2Gloss: hit?.gloss ?? cachedKo ?? sp,
          row3Surface: sp,
          conceptKeys: hit?.keys ?? [`US_PLAIN_${seq}`],
        });
      }
    };

    for (const h of hits) {
      if (h.start > cursor) {
        pushPlainUs(remainingUs.slice(cursor, h.start));
      }
      usChunks.push({
        id: `us_align_${h.id}_${seq++}`,
        row1RoleId: h.roleId,
        row1Label: '🇺🇸 표준 대응구',
        row2Gloss: `${h.koMeaning} → 👑 ${h.poshLabel}`,
        row3Surface: h.surface,
        conceptKeys: h.conceptKeys,
      });
      cursor = h.end;
    }
    if (cursor < remainingUs.length) {
      pushPlainUs(remainingUs.slice(cursor));
    }
  }

  return {
    alignedPairs,
    b15PoshChunks,
    usAlignedChunks: usChunks.length >= 2 ? usChunks : null,
  };
}
