// Universal British Royal Posh (Upper RP) Transformer for B15
// Primary Voice: en-GB-ThomasNeural (0.94x, preservesPitch = true)
// Secondary Voice: en-GB-SoniaNeural (0.95x, preservesPitch = true)
// Applies to ALL presets AND every user free-input translation dynamically.

export interface PoshComparisonPair {
  id: string;
  usPhrase: string;
  poshPhrase: string;
  koHint: string;
  /** True when the rule is a synthetic frame (e.g. Royal framing) rather than a verbatim US phrase. */
  isFrame?: boolean;
}

export interface PoshChunkCapsule {
  id: string;
  row1RoleId: string;
  row1Label: string;
  row2Gloss: string;
  row3Surface: string;
  poshTag?: string;
  usEquivalent?: string;
  conceptKeys: string[];
}

export interface RoyalPoshResult {
  displayText: string;
  edgeTtsInputText: string;
  ipaText: string;
  appliedPairs: PoshComparisonPair[];
  chunks: PoshChunkCapsule[];
}

// ── 1) US -> UK Spelling Standardization ──────────────────────────────────────
const US_TO_UK_SPELLING: Array<[RegExp, string]> = [
  [/\bdonuts\b/gi, 'doughnuts'],
  [/\bdonut\b/gi, 'doughnut'],
  [/\bcurb\b/gi, 'kerb'],
  [/\bcolors\b/gi, 'colours'],
  [/\bcolor\b/gi, 'colour'],
  [/\bflavors\b/gi, 'flavours'],
  [/\bflavor\b/gi, 'flavour'],
  [/\bfavorite\b/gi, 'favourite'],
  [/\bcenter\b/gi, 'centre'],
  [/\btheater\b/gi, 'theatre'],
  [/\bneighborhood\b/gi, 'neighbourhood'],
  [/\bhonor\b/gi, 'honour'],
  [/\borganize\b/gi, 'organise'],
  [/\brealize\b/gi, 'realise'],
  [/\btraveling\b/gi, 'travelling'],
  [/\bpharmacy\b/gi, 'chemist'],
  [/\belevator\b/gi, 'lift'],
  [/\bapartment\b/gi, 'flat'],
];

// ── 2) Universal Everyday English -> British Royal Posh Elevation Rules ───────
interface RoyalElevationRule {
  id: string;
  rx: RegExp;
  usLabel: string;
  poshReplacement: string;
  koHint: string;
  roleId: string;
  roleLabel: string;
  conceptKeys: string[];
  tag?: string;
}

const ROYAL_POSH_RULES: RoyalElevationRule[] = [
  // Time & setting adverbials
  {
    id: 'right_now',
    rx: /\bRight now,?/gi,
    usLabel: 'Right now',
    poshReplacement: 'At this very moment,',
    koHint: '바로 이 순간에(지금)',
    roleId: 'ADV',
    roleLabel: '왕실 시간구 ≈ Right now',
    conceptKeys: ['CONCEPT_NOW'],
  },
  {
    id: 'quiet_morning',
    rx: /\bIn the quiet morning,?/gi,
    usLabel: 'In the quiet morning',
    poshReplacement: 'Upon this most tranquil of mornings,',
    koHint: '이 지극히 평온한 아침에',
    roleId: 'ADV',
    roleLabel: '왕실 시간구 ≈ In the quiet morning',
    conceptKeys: ['CONCEPT_IN', 'CONCEPT_QUIET', 'CONCEPT_MORNING'],
  },
  {
    id: 'tomorrow_morning',
    rx: /\bTomorrow morning,?/gi,
    usLabel: 'Tomorrow morning',
    poshReplacement: "Upon the morrow's morning,",
    koHint: '내일 아침에(왕실체)',
    roleId: 'ADV',
    roleLabel: '왕실 시간구 ≈ Tomorrow morning',
    conceptKeys: ['CONCEPT_TOMORROW', 'CONCEPT_MORNING'],
  },
  {
    id: 'always',
    rx: /\balways\b/gi,
    usLabel: 'always',
    poshReplacement: 'invariably',
    koHint: '변함없이(언제나)',
    roleId: 'ADV',
    roleLabel: '왕실 부사 ≈ always',
    conceptKeys: ['CONCEPT_ALWAYS'],
  },
  {
    id: 'today',
    rx: /\btoday\b/gi,
    usLabel: 'today',
    poshReplacement: 'on this splendid day',
    koHint: '이 근사한 날에(오늘)',
    roleId: 'ADV',
    roleLabel: '왕실 시간구 ≈ today',
    conceptKeys: ['CONCEPT_NOW'],
  },

  // Multi-word Preset 1, 2, 3, 4 Royal Elevations (ordered longest-first to avoid collisions)
  {
    id: 'awakens_mind',
    rx: /\bawakens the mind\b/gi,
    usLabel: 'awakens the mind',
    poshReplacement: "gracefully rouses one's intellect",
    koHint: '지성을 우아하게 일깨우다',
    roleId: 'VERB',
    roleLabel: '왕실 서술구 ≈ awakens the mind',
    conceptKeys: ['CONCEPT_AWAKEN', 'CONCEPT_MIND'],
  },
  {
    id: 'clear_light',
    rx: /\blike clear light\b/gi,
    usLabel: 'like clear light',
    poshReplacement: 'much akin to crystalline radiance',
    koHint: '수정 같은 광채와 흡사하게',
    roleId: 'PREP',
    roleLabel: '왕실 비유구 ≈ like clear light',
    conceptKeys: ['CONCEPT_LIKE', 'CONCEPT_LIGHT'],
  },
  {
    id: 'truth',
    rx: /\btruth\b/gi,
    usLabel: 'truth',
    poshReplacement: 'noble truth',
    koHint: '고귀한 진리(진실)',
    roleId: 'SUBJ',
    roleLabel: '왕실 주어 ≈ truth',
    conceptKeys: ['CONCEPT_TRUTH'],
  },
  {
    id: 'fresh_donuts',
    rx: /\bfresh doughnuts?\b/gi,
    usLabel: 'fresh donuts',
    poshReplacement: 'freshly baked doughnuts',
    koHint: '갓 구워낸 도넛(UK)',
    roleId: 'OBJ',
    roleLabel: '왕실 명사구 ≈ fresh donuts',
    conceptKeys: ['CONCEPT_FRESH', 'CONCEPT_DONUT'],
  },
  {
    id: 'this_bakery',
    rx: /\bat this bakery\b/gi,
    usLabel: 'at this bakery',
    poshReplacement: 'at this most splendid bakery',
    koHint: '이 지극히 근사한 빵집에서',
    roleId: 'PREP',
    roleLabel: '왕실 장소구 ≈ at this bakery',
    conceptKeys: ['CONCEPT_AT', 'CONCEPT_THIS', 'CONCEPT_BAKERY'],
  },
  {
    id: 'really_good',
    rx: /\breally (good|lovely|nice|tasty|delicious)\b/gi,
    usLabel: 'really good',
    poshReplacement: 'frightfully good, rather marvellous indeed',
    koHint: '지독히 훌륭하고 실로 경이로운',
    roleId: 'ADJ',
    roleLabel: '왕실 극찬구 ≈ really good',
    conceptKeys: ['CONCEPT_VERY', 'CONCEPT_GOOD'],
  },
  {
    id: 'rain_falling',
    rx: /\bRain is falling\b/gi,
    usLabel: 'Rain is falling',
    poshReplacement: 'A rather brisk rain is descending',
    koHint: '꽤 거센 비가 내리고 있다',
    roleId: 'SUBJ',
    roleLabel: '왕실 주어·동사 ≈ Rain is falling',
    conceptKeys: ['CONCEPT_RAIN', 'CONCEPT_BE', 'CONCEPT_FALL'],
  },
  {
    id: 'outside_entrance',
    rx: /\boutside the entrance\b/gi,
    usLabel: 'outside the entrance',
    poshReplacement: 'just beyond the grand entrance',
    koHint: '웅장한 정문 바로 너머에',
    roleId: 'PREP',
    roleLabel: '왕실 장소구 ≈ outside the entrance',
    conceptKeys: ['CONCEPT_OUTSIDE', 'CONCEPT_ENTRANCE'],
  },
  {
    id: 'still_remain',
    rx: /\bstill remain\b/gi,
    usLabel: 'still remain',
    poshReplacement: 'most happily remain',
    koHint: '참으로 다행히 남아 있다',
    roleId: 'VERB',
    roleLabel: '왕실 동사구 ≈ still remain',
    conceptKeys: ['CONCEPT_STILL', 'CONCEPT_REMAIN'],
  },
  {
    id: 'at_chemist',
    rx: /\bat the chemist\b/gi,
    usLabel: 'at the pharmacy',
    poshReplacement: 'at the royal chemist',
    koHint: '영국 약국에서(chemist)',
    roleId: 'PREP',
    roleLabel: '영국 장소구 ≈ at the pharmacy',
    conceptKeys: ['CONCEPT_AT', 'CONCEPT_PHARMACY'],
    tag: '🇬🇧 UK',
  },
  {
    id: 'take_lift',
    rx: /\btake the lift\b/gi,
    usLabel: 'take the elevator',
    poshReplacement: 'kindly take the lift',
    koHint: '승강기를 이용하다(lift)',
    roleId: 'VERB',
    roleLabel: '영국 동사구 ≈ take the elevator',
    conceptKeys: ['CONCEPT_ELEVATOR'],
    tag: '🇬🇧 UK',
  },
  {
    id: 'to_flat',
    rx: /\bto my flat\b/gi,
    usLabel: 'to my apartment',
    poshReplacement: "to one's splendid flat",
    koHint: '근사한 플랫(아파트)으로',
    roleId: 'PREP',
    roleLabel: '영국 주거구 ≈ to my apartment',
    conceptKeys: ['CONCEPT_TO', 'CONCEPT_APARTMENT'],
    tag: '🇬🇧 UK',
  },

  // General free-input Royal Posh elevation vocabulary
  {
    id: 'want_to',
    rx: /\bwant to\b/gi,
    usLabel: 'want to',
    poshReplacement: 'should dearly wish to',
    koHint: '간절히 원하노라(~하고 싶다)',
    roleId: 'VERB',
    roleLabel: '왕실 조동사구 ≈ want to',
    conceptKeys: ['CONCEPT_BE'],
  },
  {
    id: 'think_gen',
    rx: /\bI think\b/gi,
    usLabel: 'I think',
    poshReplacement: 'One rather fancies',
    koHint: '사료되건대(나는 생각한다)',
    roleId: 'VERB',
    roleLabel: '왕실 동사구 ≈ I think',
    conceptKeys: ['CONCEPT_SELF'],
  },
  {
    id: 'thank_you',
    rx: /\bthank you\b/gi,
    usLabel: 'thank you',
    poshReplacement: 'one is most terribly grateful',
    koHint: '더없이 감사드립니다',
    roleId: 'FILLER',
    roleLabel: '왕실 감사구 ≈ thank you',
    conceptKeys: ['CONCEPT_FILLER'],
  },
  {
    id: 'hello_gen',
    rx: /\b(hello|hi)\b/gi,
    usLabel: 'hello/hi',
    poshReplacement: 'Good day to you',
    koHint: '고귀한 하루 되시길(안녕)',
    roleId: 'FILLER',
    roleLabel: '왕실 인사 ≈ hello/hi',
    conceptKeys: ['CONCEPT_FILLER'],
  },
  {
    id: 'very_gen',
    rx: /\bvery\b/gi,
    usLabel: 'very',
    poshReplacement: 'exceedingly',
    koHint: '지극히/대단히(매우)',
    roleId: 'ADV',
    roleLabel: '왕실 부사 ≈ very',
    conceptKeys: ['CONCEPT_VERY'],
  },
  {
    id: 'really_gen',
    rx: /\breally\b/gi,
    usLabel: 'really',
    poshReplacement: 'frightfully',
    koHint: '지독히/참으로(정말)',
    roleId: 'ADV',
    roleLabel: '왕실 부사 ≈ really',
    conceptKeys: ['CONCEPT_VERY'],
  },
  {
    id: 'delicious_gen',
    rx: /\bdelicious\b/gi,
    usLabel: 'delicious',
    poshReplacement: 'most delectable',
    koHint: '지극히 감미로운(맛있는)',
    roleId: 'ADJ',
    roleLabel: '왕실 형용사 ≈ delicious',
    conceptKeys: ['CONCEPT_GOOD'],
  },
  {
    id: 'great_gen',
    rx: /\b(great|awesome|amazing)\b/gi,
    usLabel: 'great/awesome',
    poshReplacement: 'marvellous',
    koHint: '경이로운(멋진)',
    roleId: 'ADJ',
    roleLabel: '왕실 형용사 ≈ great',
    conceptKeys: ['CONCEPT_GOOD'],
  },
  {
    id: 'good_gen',
    rx: /\bgood\b/gi,
    usLabel: 'good',
    poshReplacement: 'splendid',
    koHint: '근사한/훌륭한(좋은)',
    roleId: 'ADJ',
    roleLabel: '왕실 형용사 ≈ good',
    conceptKeys: ['CONCEPT_GOOD'],
  },
  {
    id: 'happy_gen',
    rx: /\bhappy\b/gi,
    usLabel: 'happy',
    poshReplacement: 'most delighted',
    koHint: '더없이 기쁜(행복한)',
    roleId: 'ADJ',
    roleLabel: '왕실 형용사 ≈ happy',
    conceptKeys: ['CONCEPT_GOOD'],
  },
];

// Simple Korean gloss helpers for non-elevated connector/base segments in chunk mode
const PLAIN_SEGMENT_HINTS: Array<{
  rx: RegExp;
  roleId: string;
  roleLabel: string;
  gloss: string;
  conceptKeys: string[];
  tag?: string;
}> = [
  {
    rx: /^the warm bread$/i,
    roleId: 'OBJ',
    roleLabel: '명사구',
    gloss: '그 따뜻한 빵',
    conceptKeys: ['CONCEPT_DET', 'CONCEPT_WARM', 'CONCEPT_BREAD'],
  },
  {
    rx: /^warm bread$/i,
    roleId: 'OBJ',
    roleLabel: '명사구',
    gloss: '따뜻한 빵',
    conceptKeys: ['CONCEPT_WARM', 'CONCEPT_BREAD'],
  },
  {
    rx: /^and borscht$/i,
    roleId: 'OBJ',
    roleLabel: '접속+명사',
    gloss: '그리고 보르시치',
    conceptKeys: ['CONCEPT_AND', 'CONCEPT_BORSCHT'],
  },
  {
    rx: /^borscht$/i,
    roleId: 'OBJ',
    roleLabel: '명사',
    gloss: '보르시치(수프)',
    conceptKeys: ['CONCEPT_BORSCHT'],
  },
  {
    rx: /^on the kerb$/i,
    roleId: 'PREP',
    roleLabel: '영국 장소구 (kerb=curb)',
    gloss: '연석 위에(UK)',
    conceptKeys: ['CONCEPT_ON', 'CONCEPT_DET', 'CONCEPT_CURB'],
    tag: '🇬🇧 UK',
  },
  {
    rx: /^I check my schedule$/i,
    roleId: 'VERB',
    roleLabel: '주어+동사구',
    gloss: '내 일정을 확인하다',
    conceptKeys: ['CONCEPT_SELF', 'CONCEPT_SCHEDULE'],
  },
  {
    rx: /^taste$/i,
    roleId: 'VERB',
    roleLabel: '동사',
    gloss: '맛이 나다',
    conceptKeys: ['CONCEPT_TASTE'],
  },
  {
    rx: /^and$/i,
    roleId: 'CONJ',
    roleLabel: '접속사',
    gloss: '그리고/와',
    conceptKeys: ['CONCEPT_AND'],
  },
  {
    rx: /^yet$/i,
    roleId: 'CONJ',
    roleLabel: '접속사',
    gloss: '하지만/그런데도',
    conceptKeys: ['CONCEPT_YET'],
  },
  {
    rx: /^but$/i,
    roleId: 'CONJ',
    roleLabel: '접속사',
    gloss: '하지만',
    conceptKeys: ['CONCEPT_YET'],
  },
];

// ── 3) Universal Royal Posh Transformer Main Function ─────────────────────────
export function transformToRoyalPoshEnglish(baseEnglish: string): RoyalPoshResult {
  const trimmedInput = (baseEnglish || '').trim();
  if (!trimmedInput) {
    return {
      displayText: '',
      edgeTtsInputText: '',
      ipaText: '',
      appliedPairs: [],
      chunks: [],
    };
  }

  let out = trimmedInput;
  const appliedPairs: PoshComparisonPair[] = [];
  const appliedRulesByPlaceholder = new Map<string, RoyalElevationRule>();

  // Step 1: US -> UK Spelling
  for (const [rx, rep] of US_TO_UK_SPELLING) {
    out = out.replace(rx, rep);
  }

  // Step 2: Royal Posh elevation using atomic placeholders so later rules never mangle earlier replacements
  let placeholderIdx = 0;
  for (const rule of ROYAL_POSH_RULES) {
    rule.rx.lastIndex = 0;
    if (rule.rx.test(out)) {
      rule.rx.lastIndex = 0;
      const token = `@@ROYAL_${placeholderIdx++}@@`;
      out = out.replace(rule.rx, token);
      appliedRulesByPlaceholder.set(token, rule);
      appliedPairs.push({
        id: rule.id,
        usPhrase: rule.usLabel,
        poshPhrase: rule.poshReplacement,
        koHint: rule.koHint,
      });
    }
  }

  // Step 3: Expand placeholders back to Royal Posh surface phrases
  let expanded = out;
  for (const [token, rule] of appliedRulesByPlaceholder.entries()) {
    expanded = expanded.split(token).join(rule.poshReplacement);
  }

  // Step 4: Guarantee Royal Posh flavour on ANY free-input sentence (< 2 rules matched)
  let framedStart = false;
  let framedEnd = false;
  const alreadyFramed = /^One must observe that\b/i.test(expanded);
  if (appliedPairs.length < 2 && expanded.length > 0 && !alreadyFramed) {
    const cleanedBody = expanded.replace(/[.!?]+$/, '').trim();
    const lowerStart =
      cleanedBody.length > 0 && !/^I\b/.test(cleanedBody)
        ? cleanedBody.charAt(0).toLowerCase() + cleanedBody.slice(1)
        : cleanedBody;
    expanded = `One must observe that ${lowerStart}, quite remarkably indeed.`;
    framedStart = true;
    framedEnd = true;
    appliedPairs.unshift({
      id: 'royal_frame_start',
      usPhrase: '(일반 서술)',
      poshPhrase: 'One must observe that ...',
      koHint: '왕실 품격 도입 (살펴보건대)',
      isFrame: true,
    });
    appliedPairs.push({
      id: 'royal_frame_end',
      usPhrase: '(일반 종결)',
      poshPhrase: '..., quite remarkably indeed.',
      koHint: '왕실 감탄 종결 (실로 놀랍게도)',
      isFrame: true,
    });
  }

  // Punctuation cleanup
  const finalText = expanded
    .replace(/,\s*,/g, ',')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Step 5: Build dynamic Royal Posh semantic chunks aligned to the exact applied rules
  const chunks = buildDynamicRoyalPoshChunks(
    finalText,
    appliedRulesByPlaceholder,
    out,
    framedStart,
    framedEnd,
  );

  const ipaText = `[Upper RP · Royal Posh · ThomasNeural 0.94x] ${finalText}`;

  return {
    displayText: finalText,
    edgeTtsInputText: finalText,
    ipaText,
    appliedPairs,
    chunks,
  };
}

function buildDynamicRoyalPoshChunks(
  finalText: string,
  appliedRulesByPlaceholder: Map<string, RoyalElevationRule>,
  placeholderTemplate: string,
  framedStart: boolean,
  framedEnd: boolean,
): PoshChunkCapsule[] {
  const chunks: PoshChunkCapsule[] = [];

  const pushPlainText = (rawText: string) => {
    const cleaned = rawText
      .replace(/^[,;\s]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || /^[.,!?;:]+$/.test(cleaned)) return;

    // Split plain text around conjunctions/commas so capsules stay compact and meaningful
    const subParts = cleaned
      .split(/(?<=,)\s+|\s+(?=\b(?:and|yet|but|on the kerb|taste)\b)|(?<=\b(?:and|yet|but|taste))\s+/i)
      .map((s) => s.trim())
      .filter((s) => s && !/^[.,!?;:]+$/.test(s));

    for (const part of subParts) {
      const bare = part.replace(/[.,!?;:]+$/g, '').trim();
      const matchedPlain = PLAIN_SEGMENT_HINTS.find((h) => h.rx.test(bare));
      if (matchedPlain) {
        chunks.push({
          id: `royal_chunk_${chunks.length}_${part}`,
          row1RoleId: matchedPlain.roleId,
          row1Label: matchedPlain.roleLabel,
          row2Gloss: matchedPlain.gloss,
          row3Surface: part,
          poshTag: matchedPlain.tag,
          conceptKeys: matchedPlain.conceptKeys,
        });
      } else {
        chunks.push({
          id: `royal_chunk_${chunks.length}_${part}`,
          row1RoleId: 'OBJ',
          row1Label: '의미 구절',
          row2Gloss: '기본 구절(원문 참조)',
          row3Surface: part,
          conceptKeys: [`CONCEPT_IDX_ROYAL_${chunks.length}`],
        });
      }
    }
  };

  if (framedStart) {
    chunks.push({
      id: `royal_chunk_${chunks.length}_frame_start`,
      row1RoleId: 'FILLER',
      row1Label: '왕실 도입구',
      row2Gloss: '살펴보건대(왕실 품격 도입)',
      row3Surface: 'One must observe that',
      poshTag: '👑 Royal Posh',
      usEquivalent: '(일반 서술)',
      conceptKeys: ['CONCEPT_FILLER'],
    });
  }

  // Tokenize placeholderTemplate into alternating plain segments and @@ROYAL_N@@ elevated phrases
  const templateClean = framedStart
    ? placeholderTemplate.replace(/[.!?]+$/, '').trim()
    : placeholderTemplate;
  const parts = templateClean.split(/(@@ROYAL_\d+@@)/g);

  for (let i = 0; i < parts.length; i++) {
    const piece = parts[i];
    if (!piece) continue;

    const rule = appliedRulesByPlaceholder.get(piece);
    if (rule) {
      // Attach trailing punctuation (e.g., "." or ",") directly to this elevated chunk if the next piece is pure punctuation
      let surface = rule.poshReplacement;
      const nextPiece = parts[i + 1];
      if (nextPiece && /^\s*[.,!?;:]+\s*$/.test(nextPiece)) {
        const punct = nextPiece.trim();
        if (!surface.endsWith(punct)) surface += punct;
        i += 1;
      }
      chunks.push({
        id: `royal_chunk_${chunks.length}_${rule.id}`,
        row1RoleId: rule.roleId,
        row1Label: rule.roleLabel,
        row2Gloss: rule.koHint,
        row3Surface: surface,
        poshTag: rule.tag ?? '👑 Royal Posh',
        usEquivalent: rule.usLabel,
        conceptKeys: rule.conceptKeys,
      });
    } else {
      pushPlainText(piece);
    }
  }

  if (framedEnd) {
    chunks.push({
      id: `royal_chunk_${chunks.length}_frame_end`,
      row1RoleId: 'FILLER',
      row1Label: '왕실 감탄 종결',
      row2Gloss: '실로 놀랍게도',
      row3Surface: 'quite remarkably indeed.',
      poshTag: '👑 Royal Posh',
      usEquivalent: '(일반 종결)',
      conceptKeys: ['CONCEPT_VERY'],
    });
  }

  // Fallback safeguard if chunks ever ended up empty
  if (chunks.length === 0 && finalText) {
    chunks.push({
      id: 'royal_chunk_0_full',
      row1RoleId: 'OBJ',
      row1Label: '왕실 문장',
      row2Gloss: '영국 왕실 포쉬 표현',
      row3Surface: finalText,
      poshTag: '👑 Royal Posh',
      conceptKeys: ['CONCEPT_IDX_ROYAL_0'],
    });
  }

  return chunks;
}
