// MDSMEDICINE · 쥐룡기어 V1.02 — 영어탭 Row 3(영단어) ↔ 블록탭 Row 2(영어뜻) 10배 유사도 교차 연결 엔진
// 6단계 유사도 파이프라인:
// 1) 문장부호·괄호 제거 및 소문자 정규화
// 2) 관사·전치사·기능어 자동 박리 (at bakery <-> bakery, to eat <-> eat, the bread <-> bread)
// 3) 경량 영어 어간 추출기 (eating/ate <-> eat, donuts <-> doughnuts, wakes <-> wake, baked <-> bake)
// 4) 양방향 동의어·유의어 클러스터 (delicious/tasty/lovely/good/brilliant, food/dish/meal, enjoy/like/love/gladly, really/very/super/quite/proper, catch/grab, fake/fraud/scammer, curb/kerb 등)
// 5) 편집 거리 유사도 (Levenshtein >= 0.72, 길이 4자 이상) & 어근 포함 매칭
// 6) 영어 토큰을 브리지로 삼아 중단 한국어 카드까지 3단 동시 점등!

export interface CrossTabMatchCandidate {
  id: string;
  tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET';
  row2Gloss: string;
  row3Surface: string;
  conceptKey: string;
  extraConceptKeys?: string[];
}

const ENGLISH_STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'to',
  'in',
  'at',
  'on',
  'of',
  'for',
  'with',
  'from',
  'by',
  'is',
  'are',
  'am',
  'be',
  'it',
  'and',
  'this',
  'that',
]);

// 양방향 동의어·유의어 클러스터 (같은 클러스터에 속하면 100% 교차 점등!)
export const SEMANTIC_SYNONYM_CLUSTERS: string[][] = [
  ['delicious', 'tasty', 'lovely', 'good', 'brilliant', 'yummy', 'savory', 'savoury', 'scrummy', 'awesome', 'great', 'nice', 'sweet'],
  ['food', 'dish', 'meal', 'cuisine', 'fare'],
  ['donut', 'donuts', 'doughnut', 'doughnuts', 'fritter', 'fritters', 'pastry', 'pastries'],
  ['bread', 'loaf', 'bun', 'roll', 'toast'],
  ['bakery', 'bakeshop', 'patisserie', 'oven', 'bake', 'baked'],
  ['warm', 'hot', 'cozy', 'cosy', 'toasty'],
  ['fresh', 'freshly', 'new', 'baked', 'recent'],
  ['now', 'right now', 'presently', 'nowadays', 'moment'],
  ['really', 'very', 'super', 'quite', 'proper', 'extremely', 'truly', 'indeed', 'lot'],
  ['enjoy', 'like', 'love', 'gladly', 'delight', 'pleases', 'fond', 'enjoyably'],
  ['eat', 'eating', 'ate', 'eaten', 'consume', 'consumption', 'dining'],
  ['most', 'more', 'best', 'supreme'],
  ['catch', 'grab', 'nab', 'apprehend', 'capture'],
  ['fake', 'fraud', 'fraudster', 'impostor', 'scammer', 'counterfeit'],
  ['quiet', 'calm', 'still', 'peaceful', 'tranquil', 'silent'],
  ['truth', 'fact', 'reality', 'verity'],
  ['awaken', 'awakens', 'wake', 'wakes', 'rouse', 'rouses'],
  ['mind', 'spirit', 'intellect', 'soul', 'heart'],
  ['clear', 'bright', 'pure', 'clean'],
  ['rain', 'raining', 'shower', 'drizzle'],
  ['curb', 'kerb', 'sidewalk', 'pavement'],
  ['entrance', 'door', 'doorway', 'entry', 'porch'],
  ['remain', 'remains', 'stay', 'left', 'exist'],
  ['apartment', 'flat'],
  ['elevator', 'lift'],
  ['pharmacy', 'chemist', 'drugstore'],
  ['truck', 'lorry'],
  ['fries', 'chips'],
  ['cookies', 'biscuits'],
  ['trash', 'garbage', 'rubbish'],
  ['line', 'queue'],
  ['friend', 'mate', 'pal', 'buddy'],
  ['yet', 'but', 'however'],
  ['taste', 'tastes', 'flavor', 'flavour'],
  ['color', 'colour'],
  ['korean', 'koreans'],
  ['japanese', 'japan'],
  ['always', 'ever', 'constantly'],
  ['often', 'frequently'],
];

const IRREGULAR_STEM_MAP: Record<string, string> = {
  ate: 'eat',
  eaten: 'eat',
  eating: 'eat',
  eats: 'eat',
  doughnuts: 'donut',
  doughnut: 'donut',
  donuts: 'donut',
  kerb: 'curb',
  colour: 'color',
  colours: 'color',
  flavour: 'flavor',
  flavours: 'flavor',
  favourite: 'favorite',
  favourites: 'favorite',
  centre: 'center',
  theatre: 'theater',
  neighbourhood: 'neighborhood',
  baked: 'bake',
  baking: 'bake',
  bakes: 'bake',
  wakes: 'wake',
  waking: 'wake',
  woke: 'wake',
  woken: 'wake',
  awakens: 'awaken',
  awakened: 'awaken',
  awakening: 'awaken',
  tastes: 'taste',
  tasting: 'taste',
  tasted: 'taste',
  likes: 'like',
  liked: 'like',
  liking: 'like',
  loves: 'love',
  loved: 'love',
  loving: 'love',
  takes: 'take',
  taking: 'take',
  took: 'take',
  taken: 'take',
  makes: 'make',
  making: 'make',
  made: 'make',
  goes: 'go',
  going: 'go',
  went: 'go',
  gone: 'go',
  remains: 'remain',
  remaining: 'remain',
  remained: 'remain',
  enjoys: 'enjoy',
  enjoying: 'enjoy',
  enjoyed: 'enjoy',
  falling: 'fall',
  falls: 'fall',
  fell: 'fall',
  fallen: 'fall',
  raining: 'rain',
  rains: 'rain',
  rained: 'rain',
  koreans: 'korean',
};

/**
 * 경량 영어 어간 추출기 (eating/ate -> eat, baked -> bake, donuts/doughnuts -> donut, wakes -> wake)
 */
export function stemEnglishWord(word: string): string {
  const w = (word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return '';
  if (IRREGULAR_STEM_MAP[w]) return IRREGULAR_STEM_MAP[w];
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('ly')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('es') && /(ches|shes|sses|xes|zes)$/.test(w)) {
    return w.slice(0, -2);
  }
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
    return w.slice(0, -1);
  }
  return w;
}

// Precompute stemmed synonym clusters once for O(1) lookup speed
const STEMMED_SYNONYM_CLUSTERS: Set<string>[] = SEMANTIC_SYNONYM_CLUSTERS.map((cluster) => {
  const set = new Set<string>();
  for (const term of cluster) {
    for (const part of term.split(/\s+/)) {
      const st = stemEnglishWord(part);
      if (st) set.add(st);
    }
  }
  return set;
});

function extractMeaningfulStems(phrase: string): { stems: string[]; onlyStopwords: boolean } {
  const cleaned = (phrase || '')
    .toLowerCase()
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z\s/-]/g, ' ')
    .split(/[\s/-]+/)
    .filter(Boolean);

  if (cleaned.length === 0) return { stems: [], onlyStopwords: false };

  const nonStop = cleaned.filter((w) => !ENGLISH_STOPWORDS.has(w));
  if (nonStop.length > 0) {
    return {
      stems: Array.from(new Set(nonStop.map(stemEnglishWord).filter(Boolean))),
      onlyStopwords: false,
    };
  }
  return {
    stems: Array.from(new Set(cleaned.map(stemEnglishWord).filter(Boolean))),
    onlyStopwords: true,
  };
}

export function levenshteinRatio(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return 1 - dp[m][n] / Math.max(m, n);
}

function areStemsSemanticallySimilar(stemA: string, stemB: string): boolean {
  if (!stemA || !stemB) return false;
  if (stemA === stemB) return true;

  // 1) 접두/포함 유사 (길이 4자 이상: e.g. "bake" <-> "bakery", "delic" <-> "delicious")
  if (stemA.length >= 4 && stemB.length >= 4 && (stemA.includes(stemB) || stemB.includes(stemA))) {
    return true;
  }

  // 2) 양방향 동의어·유의어 클러스터 매칭
  for (const clusterSet of STEMMED_SYNONYM_CLUSTERS) {
    if (clusterSet.has(stemA) && clusterSet.has(stemB)) {
      return true;
    }
  }

  // 3) 편집 거리 유사도 >= 0.72 (길이 4자 이상)
  if (stemA.length >= 4 && stemB.length >= 4 && levenshteinRatio(stemA, stemB) >= 0.72) {
    return true;
  }

  return false;
}

/**
 * [핵심 API] 영어탭 Row 3 영단어 <-> 블록탭 Row 2 영어뜻 10배 유사도 매칭 판정
 */
export function isEnglishRow3MatchedWithBlockRow2(
  englishTabRow3Word: string,
  blockTabRow2Gloss: string,
): boolean {
  const enInfo = extractMeaningfulStems(englishTabRow3Word);
  const blockInfo = extractMeaningfulStems(blockTabRow2Gloss);
  if (enInfo.stems.length === 0 || blockInfo.stems.length === 0) return false;

  // 기능어(stopword) 단독 토큰은 기능어끼리만 일치 허용 (내용어 구절과 오매칭 방지)
  if (enInfo.onlyStopwords !== blockInfo.onlyStopwords) {
    return false;
  }

  for (const sA of enInfo.stems) {
    for (const sB of blockInfo.stems) {
      if (enInfo.onlyStopwords) {
        if (sA === sB) return true;
      } else if (areStemsSemanticallySimilar(sA, sB)) {
        return true;
      }
    }
  }
  return false;
}

// ── 한국어 어간 추출 & 영어 Row 2(한국어뜻) <-> 한국어 Row 3(원문) 브리지 매칭 ──
const KO_SKIP_TOKENS = new Set(['그', '이', '저', '것', '이다', '하다', '있다', '있는', '하는', '의', '에', '에서', '로', '으로', '와', '과', '은', '는', '이', '가', '을', '를']);

function stripKoreanEnding(word: string): string {
  const w = word.replace(/[~·(),.?!'"\s]/g, '');
  if (w.length <= 1) return w;
  const stripped = w.replace(
    /(입니다|습니다|ㅂ니다|에서는|에게는|에는|에서|에게|한테|처럼|보다|까지|부터|으로|들은|들이|들을|이다|었다|았다|한다|는다|어요|아요|해요|했다|하고|지만|하는|되는|은|는|이|가|을|를|에|로|와|과|의|도|만|다|요)$/,
    '',
  );
  return stripped.length >= 1 ? stripped : w;
}

function extractKoreanStems(text: string): string[] {
  const parts = (text || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[~·]/g, ' ')
    .split(/[\s/,]+/)
    .map((p) => p.replace(/[^가-힣]/g, '').trim())
    .filter(Boolean);

  const stems: string[] = [];
  for (const p of parts) {
    if (KO_SKIP_TOKENS.has(p)) continue;
    stems.push(p);
    const st = stripKoreanEnding(p);
    if (st && st !== p && !KO_SKIP_TOKENS.has(st)) {
      stems.push(st);
    }
  }
  return Array.from(new Set(stems));
}

export function isEnglishRow2KoreanMatchedWithKoreanRow3(
  englishRow2KoGloss: string,
  koreanRow3Surface: string,
): boolean {
  const enKoStems = extractKoreanStems(englishRow2KoGloss);
  const koSurfStems = extractKoreanStems(koreanRow3Surface);
  if (enKoStems.length === 0 || koSurfStems.length === 0) return false;

  for (const a of enKoStems) {
    for (const b of koSurfStems) {
      if (a === b) return true;
      if (a.length >= 2 && b.length >= 2 && (a.includes(b) || b.includes(a))) {
        return true;
      }
    }
  }
  return false;
}

function collectExplicitKeys(token: CrossTabMatchCandidate): string[] {
  const keys: string[] = [];
  if (token.conceptKey && !token.conceptKey.startsWith('CONCEPT_IDX_')) {
    keys.push(token.conceptKey);
  }
  if (token.extraConceptKeys) {
    for (const k of token.extraConceptKeys) {
      if (k && !k.startsWith('CONCEPT_IDX_') && !keys.includes(k)) {
        keys.push(k);
      }
    }
  }
  return keys;
}

function shareExplicitConceptKey(
  a: CrossTabMatchCandidate,
  b: CrossTabMatchCandidate,
): boolean {
  const keysA = collectExplicitKeys(a);
  if (keysA.length === 0) return false;
  const setA = new Set(keysA);
  return collectExplicitKeys(b).some((k) => setA.has(k));
}

function isEnTokenMatchedWithBotToken(
  enTok: CrossTabMatchCandidate,
  botTok: CrossTabMatchCandidate,
): boolean {
  if (shareExplicitConceptKey(enTok, botTok)) return true;
  // 비영어 블록: 영어 Row 3 ↔ 블록 Row 2(영어 뜻풀이)
  if (isEnglishRow3MatchedWithBlockRow2(enTok.row3Surface, botTok.row2Gloss)) return true;
  // 영미 블록(B13/B14/B15): 영어 Row 3 ↔ 블록 Row 3(영단어: donuts <-> doughnuts, curb <-> kerb, lovely <-> good)
  if (
    /[a-z]/i.test(botTok.row3Surface) &&
    !/[\u0400-\u04FF\u0600-\u06FF\u0900-\u09FF가-힣]/.test(botTok.row3Surface) &&
    isEnglishRow3MatchedWithBlockRow2(enTok.row3Surface, botTok.row3Surface)
  ) {
    return true;
  }
  return false;
}

function isEnTokenMatchedWithKoToken(
  enTok: CrossTabMatchCandidate,
  koTok: CrossTabMatchCandidate,
): boolean {
  if (shareExplicitConceptKey(enTok, koTok)) return true;
  return isEnglishRow2KoreanMatchedWithKoreanRow3(enTok.row2Gloss, koTok.row3Surface);
}

/**
 * 3단 9줄(영어 피벗 TOP_EN ↔ 한국어 MID_KO ↔ 25블록 BOT_TARGET) 10배 유사도 교차 점등 엔진
 * - 영어 탭 Row 3과 블록 탭 Row 2가 유사하기만 해도 즉시 연결
 * - 연결된 영어 토큰을 브리지(Bridge)로 삼아 중단 한국어 카드의 대응 단어까지 3개 카드 동시 점등!
 */
export function findCrossTab10xMatchedIds<T extends CrossTabMatchCandidate>(
  selected: T | null,
  allTabTokens: T[],
): Set<string> {
  if (!selected) return new Set<string>();

  const matchedIds = new Set<string>([selected.id]);
  const topEnTokens = allTabTokens.filter((t) => t.tierId === 'TOP_EN');
  const midKoTokens = allTabTokens.filter((t) => t.tierId === 'MID_KO');
  const botTargetTokens = allTabTokens.filter((t) => t.tierId === 'BOT_TARGET');

  // 1) Explicit conceptKey matches across ALL tiers immediately
  for (const tok of allTabTokens) {
    if (shareExplicitConceptKey(selected, tok)) {
      matchedIds.add(tok.id);
    }
  }

  // 2) Tier-directed 10x similarity matching + 3-tier bridge propagation through TOP_EN
  const bridgedEnTokens: T[] = [];

  if (selected.tierId === 'BOT_TARGET') {
    // BOT_TARGET -> TOP_EN (Row 2 영어뜻 <-> 영어 Row 3 10배 유사 매칭)
    for (const enTok of topEnTokens) {
      if (isEnTokenMatchedWithBotToken(enTok, selected)) {
        matchedIds.add(enTok.id);
        bridgedEnTokens.push(enTok);
      }
    }
    // 영미 블록(B13~B15)은 Row 2가 한국어 뜻이므로 MID_KO와도 직접 연결
    if (/[가-힣]/.test(selected.row2Gloss)) {
      for (const koTok of midKoTokens) {
        if (isEnglishRow2KoreanMatchedWithKoreanRow3(selected.row2Gloss, koTok.row3Surface)) {
          matchedIds.add(koTok.id);
        }
      }
    }
    // 3단 브리지: 연결된 TOP_EN 토큰을 통해 MID_KO 한국어 카드까지 동시 점등!
    for (const enTok of bridgedEnTokens) {
      for (const koTok of midKoTokens) {
        if (isEnTokenMatchedWithKoToken(enTok, koTok)) {
          matchedIds.add(koTok.id);
        }
      }
    }
  } else if (selected.tierId === 'TOP_EN') {
    // TOP_EN -> BOT_TARGET (영어 Row 3 <-> 블록 Row 2 10배 유사 매칭)
    for (const botTok of botTargetTokens) {
      if (isEnTokenMatchedWithBotToken(selected, botTok)) {
        matchedIds.add(botTok.id);
      }
    }
    // TOP_EN -> MID_KO (영어 Row 2 한국어뜻 <-> 한국어 Row 3)
    for (const koTok of midKoTokens) {
      if (isEnTokenMatchedWithKoToken(selected, koTok)) {
        matchedIds.add(koTok.id);
      }
    }
  } else if (selected.tierId === 'MID_KO') {
    // MID_KO -> TOP_EN (한국어 Row 3 <-> 영어 Row 2 한국어뜻)
    for (const enTok of topEnTokens) {
      if (isEnTokenMatchedWithKoToken(enTok, selected)) {
        matchedIds.add(enTok.id);
        bridgedEnTokens.push(enTok);
      }
    }
    // 영미 블록(B13~B15) 직접 매칭
    for (const botTok of botTargetTokens) {
      if (
        /[가-힣]/.test(botTok.row2Gloss) &&
        isEnglishRow2KoreanMatchedWithKoreanRow3(botTok.row2Gloss, selected.row3Surface)
      ) {
        matchedIds.add(botTok.id);
      }
    }
    // 3단 브리지: 연결된 TOP_EN 토큰을 통해 BOT_TARGET 블록 카드까지 동시 점등!
    for (const enTok of bridgedEnTokens) {
      for (const botTok of botTargetTokens) {
        if (isEnTokenMatchedWithBotToken(enTok, botTok)) {
          matchedIds.add(botTok.id);
        }
      }
    }
  }

  return matchedIds;
}
