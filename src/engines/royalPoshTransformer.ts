// Universal British Royal Posh (Upper RP) Transformer for B15
// Primary Voice: en-GB-ThomasNeural (0.94x, preservesPitch = true)
// Secondary Voice: en-GB-SoniaNeural (0.95x, preservesPitch = true)
// Applies to ALL presets AND every user free-input translation dynamically (60+ elevation rules).

export interface PoshComparisonPair {
  id: string;
  usPhrase: string;
  poshPhrase: string;
  koHint: string;
  roleId: string;
  roleLabel: string;
  conceptKeys: string[];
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

export type RoyalPoshTransformResult = RoyalPoshResult;

export interface EnPivotTokenHint {
  row3Surface: string;
  row2Gloss: string;
  row1Label?: string;
  conceptKey?: string;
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
];

// ── 2) Universal Everyday English -> British Royal Posh Elevation Rules (60+) ─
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

export const ROYAL_POSH_RULES: RoyalElevationRule[] = [
  // [A. 프리셋 1·2·3·4 최장 구문 우선 매칭]
  {
    id: 'right_now',
    rx: /\bRight now,?/gi,
    usLabel: 'Right now',
    poshReplacement: 'At this very moment,',
    koHint: '지금 → 바로 이 순간에',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_NOW'],
  },
  {
    id: 'quiet_morning',
    rx: /\bIn the quiet morning,?/gi,
    usLabel: 'In the quiet morning',
    poshReplacement: 'Upon this most tranquil of mornings,',
    koHint: '고요한 아침에 → 이 지극히 평온한 아침에',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_IN', 'CONCEPT_QUIET', 'CONCEPT_MORNING'],
  },
  {
    id: 'tomorrow_morning',
    rx: /\bTomorrow morning,?/gi,
    usLabel: 'Tomorrow morning',
    poshReplacement: "Upon the morrow's morning,",
    koHint: '내일 아침에 → 명일 아침에(왕실체)',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_TOMORROW', 'CONCEPT_MORNING'],
  },
  {
    id: 'awakens_mind',
    rx: /\bawakens the mind\b/gi,
    usLabel: 'awakens the mind',
    poshReplacement: "gracefully rouses one's intellect",
    koHint: '마음을 깨우다 → 지성을 우아하게 일깨우다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_AWAKEN', 'CONCEPT_MIND'],
  },
  {
    id: 'clear_light',
    rx: /\blike clear light\b/gi,
    usLabel: 'like clear light',
    poshReplacement: 'much akin to crystalline radiance',
    koHint: '맑은 빛처럼 → 수정 같은 광채와 흡사하게',
    roleId: 'PREP',
    roleLabel: '👑 왕실 비유구',
    conceptKeys: ['CONCEPT_LIKE', 'CONCEPT_LIGHT'],
  },
  {
    id: 'fresh_donuts',
    rx: /\bfresh doughnuts?\b/gi,
    usLabel: 'fresh donuts',
    poshReplacement: 'freshly baked doughnuts',
    koHint: '신선한 도넛 → 갓 구워낸 도넛(UK)',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_FRESH', 'CONCEPT_DONUT'],
  },
  {
    id: 'this_bakery',
    rx: /\bat this bakery\b/gi,
    usLabel: 'at this bakery',
    poshReplacement: 'at this most splendid bakery',
    koHint: '이 빵집에서 → 이 지극히 근사한 빵집에서',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_AT', 'CONCEPT_THIS', 'CONCEPT_BAKERY'],
  },
  {
    id: 'really_good',
    rx: /\breally (good|lovely|nice|tasty|delicious)\b/gi,
    usLabel: 'really good',
    poshReplacement: 'frightfully good, rather marvellous indeed',
    koHint: '정말 맛있는 → 지독히 훌륭하고 실로 경이로운',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 극찬구',
    conceptKeys: ['CONCEPT_VERY', 'CONCEPT_GOOD'],
  },
  {
    id: 'rain_falling',
    rx: /\bRain is falling\b/gi,
    usLabel: 'Rain is falling',
    poshReplacement: 'A rather brisk rain is descending',
    koHint: '비가 내리고 있다 → 꽤 거센 비가 내리고 있다',
    roleId: 'SUBJ',
    roleLabel: '👑 왕실 주어·서술구',
    conceptKeys: ['CONCEPT_RAIN', 'CONCEPT_BE', 'CONCEPT_FALL'],
  },
  {
    id: 'outside_entrance',
    rx: /\boutside the entrance\b/gi,
    usLabel: 'outside the entrance',
    poshReplacement: 'just beyond the grand entrance',
    koHint: '현관 밖에 → 웅장한 정문 바로 너머에',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_OUTSIDE', 'CONCEPT_ENTRANCE'],
  },
  {
    id: 'still_remain',
    rx: /\bstill remain\b/gi,
    usLabel: 'still remain',
    poshReplacement: 'most happily remain',
    koHint: '여전히 남아 있다 → 참으로 다행히 남아 있다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_STILL', 'CONCEPT_REMAIN'],
  },
  {
    id: 'at_chemist',
    rx: /\bat the chemist\b/gi,
    usLabel: 'at the pharmacy',
    poshReplacement: 'at the royal chemist',
    koHint: '약국에서 → 영국 왕실 약국에서(chemist)',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_AT', 'CONCEPT_PHARMACY'],
    tag: '🇬🇧 UK',
  },
  {
    id: 'take_lift',
    rx: /\btake the lift\b/gi,
    usLabel: 'take the elevator',
    poshReplacement: 'kindly take the lift',
    koHint: '엘리베이터를 타다 → 정중히 승강기를 이용하다(lift)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_ELEVATOR'],
    tag: '🇬🇧 UK',
  },
  {
    id: 'to_flat',
    rx: /\bto my (apartment|flat)\b/gi,
    usLabel: 'to my apartment',
    poshReplacement: "to one's splendid flat",
    koHint: '내 아파트로 → 근사한 플랫으로(UK)',
    roleId: 'JOSA',
    roleLabel: '👑 왕실 장소구',
    conceptKeys: ['CONCEPT_TO', 'CONCEPT_APARTMENT'],
    tag: '🇬🇧 UK',
  },

  // [B. 자유입력 핵심 생활 구문·절 60+ 왕실 격상 규칙 (최장 구문 우선)]
  {
    id: 'how_can',
    rx: /\bHow can (I|we|one)\b/gi,
    usLabel: 'How can I/we',
    poshReplacement: 'By what means might one',
    koHint: '어떻게 ~할 수 있을까 → 어떠한 방도로 ~할 수 있겠는가',
    roleId: 'ADV',
    roleLabel: '👑 왕실 의문구',
    conceptKeys: ['CONCEPT_HOW', 'CONCEPT_CAN'],
  },
  {
    id: 'catch_fake',
    rx: /\bcatch (a |the )?(fake|fraud|scam|scammer|impostor)\b/gi,
    usLabel: 'catch a fake',
    poshReplacement: 'apprehend an impostor',
    koHint: '가짜를 잡다 → 사기꾼(위조자)을 검거하다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사·목적구',
    conceptKeys: ['CONCEPT_CATCH', 'CONCEPT_FAKE'],
  },
  {
    id: 'supermarket',
    rx: /\b(big |large )?(supermarket|grocery store|mart)\b/gi,
    usLabel: 'big supermarket',
    poshReplacement: 'rather grand provisioning emporium',
    koHint: '큰 슈퍼마켓 → 제법 웅장한 식료품 백화점',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_SUPERMARKET'],
  },
  {
    id: 'just_visited',
    rx: /\b(I |we )?just visited\b/gi,
    usLabel: 'I just visited',
    poshReplacement: 'which one has just frequented',
    koHint: '방금 방문한 → 방금 왕림했던(방문한)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 관계절',
    conceptKeys: ['CONCEPT_VISIT'],
  },
  {
    id: 'having_sale',
    rx: /\b(is |are )?(having a sale|on sale)\b/gi,
    usLabel: 'is having a sale',
    poshReplacement: 'is presently holding a most splendid sale',
    koHint: '세일 중이다 → 현재 지극히 근사한 할인 행사를 열고 있다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_SALE'],
  },
  {
    id: 'so_i_can',
    rx: /\bso (I|we) can\b/gi,
    usLabel: 'so I can',
    poshReplacement: 'so that one might',
    koHint: '내가 ~할 수 있도록 → ~할 수 있도록(목적절)',
    roleId: 'CONJ',
    roleLabel: '👑 왕실 목적절',
    conceptKeys: ['CONCEPT_SO', 'CONCEPT_CAN'],
  },
  {
    id: 'a_lot_of',
    rx: /\b(a lot of|lots of|plenty of)\b/gi,
    usLabel: 'a lot of',
    poshReplacement: 'a most generous abundance of',
    koHint: '많은 → 지극히 풍성한 양의',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 수량구',
    conceptKeys: ['CONCEPT_MANY'],
  },
  {
    id: 'want_to',
    rx: /\bwant to\b/gi,
    usLabel: 'want to',
    poshReplacement: 'should dearly wish to',
    koHint: '~하고 싶다 → 간절히 원하노라',
    roleId: 'AUX',
    roleLabel: '👑 왕실 조동사구',
    conceptKeys: ['CONCEPT_WANT'],
  },
  {
    id: 'need_to',
    rx: /\bneed to\b/gi,
    usLabel: 'need to',
    poshReplacement: 'find it most necessary to',
    koHint: '~해야 한다 → 지극히 필요하다고 여기다',
    roleId: 'AUX',
    roleLabel: '👑 왕실 조동사구',
    conceptKeys: ['CONCEPT_NEED'],
  },
  {
    id: 'have_to',
    rx: /\bhave to\b/gi,
    usLabel: 'have to',
    poshReplacement: 'are most obliged to',
    koHint: '~해야 한다 → 마땅히 ~할 의무가 있다',
    roleId: 'AUX',
    roleLabel: '👑 왕실 조동사구',
    conceptKeys: ['CONCEPT_MUST'],
  },
  {
    id: 'i_think',
    rx: /\bI think\b/gi,
    usLabel: 'I think',
    poshReplacement: 'One rather fancies',
    koHint: '나는 생각한다 → 사료되건대',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_SELF', 'CONCEPT_THINK'],
  },
  {
    id: 'i_know',
    rx: /\bI know\b/gi,
    usLabel: 'I know',
    poshReplacement: 'One is most well aware',
    koHint: '나는 안다 → 소인은 익히 인지하고 있다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_SELF', 'CONCEPT_KNOW'],
  },
  {
    id: 'i_like',
    rx: /\bI (really )?like\b/gi,
    usLabel: 'I like',
    poshReplacement: 'One is exceedingly fond of',
    koHint: '나는 좋아한다 → 지극히 애호한다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_SELF', 'CONCEPT_LIKE_VERB'],
  },
  {
    id: 'i_love',
    rx: /\bI love\b/gi,
    usLabel: 'I love',
    poshReplacement: 'One most dearly adores',
    koHint: '나는 사랑한다 → 지극히 흠모한다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 서술구',
    conceptKeys: ['CONCEPT_SELF', 'CONCEPT_LOVE'],
  },
  {
    id: 'thank_you',
    rx: /\bthank you\b/gi,
    usLabel: 'thank you',
    poshReplacement: 'one is most terribly grateful',
    koHint: '감사합니다 → 더없이 감사드립니다',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 감사구',
    conceptKeys: ['CONCEPT_THANKS'],
  },
  {
    id: 'sorry_excuse',
    rx: /\b(I'?m sorry|sorry|excuse me)\b/gi,
    usLabel: 'sorry / excuse me',
    poshReplacement: 'one begs your most gracious pardon',
    koHint: '죄송합니다 → 정중히 용서를 구합니다',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 사과구',
    conceptKeys: ['CONCEPT_SORRY'],
  },
  {
    id: 'hello_gen',
    rx: /\b(hello|hi|hey)\b/gi,
    usLabel: 'hello/hi',
    poshReplacement: 'Good day to you',
    koHint: '안녕 → 고귀한 하루 되시길',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 인사구',
    conceptKeys: ['CONCEPT_HELLO'],
  },
  {
    id: 'goodbye_gen',
    rx: /\b(goodbye|bye|see you)\b/gi,
    usLabel: 'goodbye',
    poshReplacement: 'fare thee most splendidly well',
    koHint: '안녕히 가세요 → 평안히 행차하시길',
    roleId: 'FILLER',
    roleLabel: '👑 왕실 작별구',
    conceptKeys: ['CONCEPT_GOODBYE'],
  },
  {
    id: 'go_to',
    rx: /\b(go to|went to)\b/gi,
    usLabel: 'go/went to',
    poshReplacement: 'proceed to',
    koHint: '~에 가다 → ~로 행차하다(나아가다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사구',
    conceptKeys: ['CONCEPT_GO'],
  },
  {
    id: 'have_meal',
    rx: /\b(have lunch|have dinner|have breakfast)\b/gi,
    usLabel: 'have a meal',
    poshReplacement: 'partake of a most civilised repast',
    koHint: '식사하다 → 품격 있는 성찬을 들다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사구',
    conceptKeys: ['CONCEPT_EAT'],
  },

  // [C. 범용 일상 단어 → 영국 왕실 어휘 대거 격상]
  {
    id: 'store_shop',
    rx: /\b(stores?|shops?)\b/gi,
    usLabel: 'store/shop',
    poshReplacement: 'fine establishment',
    koHint: '가게 → 품격 있는 상점',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_SHOP'],
  },
  {
    id: 'restaurant_cafe',
    rx: /\b(restaurant|cafe|coffee shop)\b/gi,
    usLabel: 'restaurant/cafe',
    poshReplacement: 'distinguished dining parlour',
    koHint: '식당/카페 → 격조 높은 다이닝 살롱',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_RESTAURANT'],
  },
  {
    id: 'visited',
    rx: /\bvisited\b/gi,
    usLabel: 'visited',
    poshReplacement: 'paid a visit to',
    koHint: '방문했다 → 방문을 행했다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사구',
    conceptKeys: ['CONCEPT_VISIT'],
  },
  {
    id: 'buy',
    rx: /\b(buy|purchase)\b/gi,
    usLabel: 'buy',
    poshReplacement: 'procure',
    koHint: '사다 → 조달하다(구매하다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사',
    conceptKeys: ['CONCEPT_BUY'],
  },
  {
    id: 'bought',
    rx: /\b(bought|purchased)\b/gi,
    usLabel: 'bought',
    poshReplacement: 'procured',
    koHint: '샀다 → 조달했다(구매했다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사',
    conceptKeys: ['CONCEPT_BUY'],
  },
  {
    id: 'coffee',
    rx: /\bcoffee\b/gi,
    usLabel: 'coffee',
    poshReplacement: 'finest roasted coffee',
    koHint: '커피 → 최상급 원두 커피',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_COFFEE'],
  },
  {
    id: 'tea',
    rx: /\btea\b/gi,
    usLabel: 'tea',
    poshReplacement: 'finest afternoon tea',
    koHint: '차 → 최상급 애프터눈 티',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_TEA'],
  },
  {
    id: 'water',
    rx: /\bwater\b/gi,
    usLabel: 'water',
    poshReplacement: 'purest spring water',
    koHint: '물 → 맑은 샘물',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_WATER'],
  },
  {
    id: 'food',
    rx: /\bfood\b/gi,
    usLabel: 'food',
    poshReplacement: 'exquisite fare',
    koHint: '음식 → 정갈한 성찬',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_FOOD'],
  },
  {
    id: 'eat',
    rx: /\beat\b/gi,
    usLabel: 'eat',
    poshReplacement: 'partake of',
    koHint: '먹다 → 들다(섭취하다)',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사구',
    conceptKeys: ['CONCEPT_EAT'],
  },
  {
    id: 'drink',
    rx: /\bdrink\b/gi,
    usLabel: 'drink',
    poshReplacement: 'imbibe',
    koHint: '마시다 → 음미하다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사',
    conceptKeys: ['CONCEPT_DRINK'],
  },
  {
    id: 'friend',
    rx: /\bfriends?\b/gi,
    usLabel: 'friend(s)',
    poshReplacement: 'dear companion',
    koHint: '친구 → 친애하는 벗',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_FRIEND'],
  },
  {
    id: 'house_home',
    rx: /\b(house|home|apartment)\b/gi,
    usLabel: 'house/home',
    poshReplacement: 'country residence',
    koHint: '집 → 저택(거처)',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_HOME'],
  },
  {
    id: 'money',
    rx: /\bmoney\b/gi,
    usLabel: 'money',
    poshReplacement: 'funds',
    koHint: '돈 → 자금',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사',
    conceptKeys: ['CONCEPT_MONEY'],
  },
  {
    id: 'weather',
    rx: /\bweather\b/gi,
    usLabel: 'weather',
    poshReplacement: 'climate',
    koHint: '날씨 → 기후(일기)',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사',
    conceptKeys: ['CONCEPT_WEATHER'],
  },
  {
    id: 'car',
    rx: /\bcar\b/gi,
    usLabel: 'car',
    poshReplacement: 'motorcar',
    koHint: '자동차 → 고급 승용차',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사',
    conceptKeys: ['CONCEPT_CAR'],
  },
  {
    id: 'phone',
    rx: /\b(phone|cellphone|smartphone)\b/gi,
    usLabel: 'phone',
    poshReplacement: 'telephone',
    koHint: '전화기 → 텔레폰',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사',
    conceptKeys: ['CONCEPT_PHONE'],
  },
  {
    id: 'movie',
    rx: /\bmovies?\b/gi,
    usLabel: 'movie',
    poshReplacement: 'cinema picture',
    koHint: '영화 → 시네마 작품',
    roleId: 'OBJ',
    roleLabel: '👑 왕실 명사구',
    conceptKeys: ['CONCEPT_MOVIE'],
  },
  {
    id: 'truth',
    rx: /\btruth\b/gi,
    usLabel: 'truth',
    poshReplacement: 'noble truth',
    koHint: '진실 → 고귀한 진리',
    roleId: 'SUBJ',
    roleLabel: '👑 왕실 주어구',
    conceptKeys: ['CONCEPT_TRUTH'],
  },
  {
    id: 'always',
    rx: /\balways\b/gi,
    usLabel: 'always',
    poshReplacement: 'invariably',
    koHint: '언제나 → 변함없이',
    roleId: 'ADV',
    roleLabel: '👑 왕실 부사',
    conceptKeys: ['CONCEPT_ALWAYS'],
  },
  {
    id: 'today',
    rx: /\btoday\b/gi,
    usLabel: 'today',
    poshReplacement: 'on this splendid day',
    koHint: '오늘 → 이 근사한 날에',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_TODAY'],
  },
  {
    id: 'tomorrow',
    rx: /\btomorrow\b/gi,
    usLabel: 'tomorrow',
    poshReplacement: 'upon the morrow',
    koHint: '내일 → 명일(내일)',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_TOMORROW'],
  },
  {
    id: 'yesterday',
    rx: /\byesterday\b/gi,
    usLabel: 'yesterday',
    poshReplacement: 'only yesterday',
    koHint: '어제 → 바로 어제',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_YESTERDAY'],
  },
  {
    id: 'now_gen',
    rx: /\bnow\b/gi,
    usLabel: 'now',
    poshReplacement: 'at present',
    koHint: '지금 → 현재로서는',
    roleId: 'ADV',
    roleLabel: '👑 왕실 시간구',
    conceptKeys: ['CONCEPT_NOW'],
  },
  {
    id: 'very_gen',
    rx: /\bvery\b/gi,
    usLabel: 'very',
    poshReplacement: 'exceedingly',
    koHint: '매우 → 지극히/대단히',
    roleId: 'ADV',
    roleLabel: '👑 왕실 부사',
    conceptKeys: ['CONCEPT_VERY'],
  },
  {
    id: 'really_gen',
    rx: /\breally\b/gi,
    usLabel: 'really',
    poshReplacement: 'frightfully',
    koHint: '정말 → 지독히/참으로',
    roleId: 'ADV',
    roleLabel: '👑 왕실 부사',
    conceptKeys: ['CONCEPT_VERY'],
  },
  {
    id: 'delicious_gen',
    rx: /\b(delicious|tasty|yummy)\b/gi,
    usLabel: 'delicious',
    poshReplacement: 'most delectable',
    koHint: '맛있는 → 지극히 감미로운',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_GOOD'],
  },
  {
    id: 'great_gen',
    rx: /\b(great|awesome|amazing|wonderful)\b/gi,
    usLabel: 'great/awesome',
    poshReplacement: 'marvellous',
    koHint: '멋진/훌륭한 → 경이로운',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_GOOD'],
  },
  {
    id: 'good_gen',
    rx: /\bgood\b/gi,
    usLabel: 'good',
    poshReplacement: 'splendid',
    koHint: '좋은 → 근사한/훌륭한',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_GOOD'],
  },
  {
    id: 'happy_gen',
    rx: /\b(happy|glad)\b/gi,
    usLabel: 'happy',
    poshReplacement: 'most delighted',
    koHint: '기쁜 → 더없이 기쁜',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_GOOD'],
  },
  {
    id: 'big_large_gen',
    rx: /\b(big|large|huge)\b/gi,
    usLabel: 'big/large',
    poshReplacement: 'rather grand',
    koHint: '큰 → 제법 웅장한',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_BIG'],
  },
  {
    id: 'small_little_gen',
    rx: /\b(small|little|tiny)\b/gi,
    usLabel: 'small',
    poshReplacement: 'rather modest',
    koHint: '작은 → 제법 아담한',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_SMALL'],
  },
  {
    id: 'beautiful_gen',
    rx: /\b(beautiful|pretty|cute)\b/gi,
    usLabel: 'beautiful',
    poshReplacement: 'positively radiant',
    koHint: '아름다운 → 실로 찬란한',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_BEAUTIFUL'],
  },
  {
    id: 'bad_gen',
    rx: /\b(bad|terrible|awful)\b/gi,
    usLabel: 'bad',
    poshReplacement: 'most dreadful',
    koHint: '나쁜 → 지극히 유감스러운',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_BAD'],
  },
  {
    id: 'tired_gen',
    rx: /\btired\b/gi,
    usLabel: 'tired',
    poshReplacement: 'terribly fatigued',
    koHint: '피곤한 → 몹시 고단한',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_TIRED'],
  },
  {
    id: 'hungry_gen',
    rx: /\bhungry\b/gi,
    usLabel: 'hungry',
    poshReplacement: 'rather famished',
    koHint: '배고픈 → 꽤 시장한',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_HUNGRY'],
  },
  {
    id: 'cold_gen',
    rx: /\bcold\b/gi,
    usLabel: 'cold',
    poshReplacement: 'rather brisk and chilly',
    koHint: '추운 → 꽤 쌀쌀한',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_COLD'],
  },
  {
    id: 'hot_gen',
    rx: /\bhot\b/gi,
    usLabel: 'hot',
    poshReplacement: 'positively sweltering',
    koHint: '더운 → 실로 무더운',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 형용사',
    conceptKeys: ['CONCEPT_HOT'],
  },
  {
    id: 'fast_gen',
    rx: /\b(fast|quick|quickly)\b/gi,
    usLabel: 'fast/quickly',
    poshReplacement: 'with utmost swiftness',
    koHint: '빠르게 → 지극히 신속하게',
    roleId: 'ADV',
    roleLabel: '👑 왕실 부사구',
    conceptKeys: ['CONCEPT_FAST'],
  },
  {
    id: 'help_gen',
    rx: /\bhelp\b/gi,
    usLabel: 'help',
    poshReplacement: 'render assistance',
    koHint: '돕다 → 조력을 베풀다',
    roleId: 'VERB',
    roleLabel: '👑 왕실 동사구',
    conceptKeys: ['CONCEPT_HELP'],
  },
  {
    id: 'many_much_gen',
    rx: /\b(many|much)\b/gi,
    usLabel: 'many/much',
    poshReplacement: 'a considerable measure of',
    koHint: '많은 → 상당한 양의',
    roleId: 'ADJ',
    roleLabel: '👑 왕실 수량구',
    conceptKeys: ['CONCEPT_MANY'],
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
    rx: /^the$/i,
    roleId: 'DET',
    roleLabel: '정관사',
    gloss: '그(특정 대상)',
    conceptKeys: ['CONCEPT_DET'],
  },
  {
    rx: /^(a|an)$/i,
    roleId: 'DET',
    roleLabel: '부정관사',
    gloss: '하나의',
    conceptKeys: ['CONCEPT_DET'],
  },
  {
    rx: /^(this|that|these|those)$/i,
    roleId: 'DET',
    roleLabel: '지시사',
    gloss: '이/그',
    conceptKeys: ['CONCEPT_THIS'],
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
  {
    rx: /^(so|because|while|when|if)$/i,
    roleId: 'CONJ',
    roleLabel: '종속 접속사',
    gloss: '그래서/때문에/때',
    conceptKeys: ['CONCEPT_CONJ'],
  },
  {
    rx: /^(is|are|was|were|am)$/i,
    roleId: 'VERB',
    roleLabel: 'be동사',
    gloss: '~이다/있다',
    conceptKeys: ['CONCEPT_BE'],
  },
  {
    rx: /^(in|on|at|to|for|with|from|of|by)$/i,
    roleId: 'PREP',
    roleLabel: '전치사',
    gloss: '~에/~의/~로',
    conceptKeys: ['CONCEPT_AT'],
  },
];

// Fallback word-level Korean gloss map for free-input non-elevated words
const QUICK_EN_TO_KO_WORD: Record<string, string> = {
  the: '그',
  a: '하나의',
  an: '하나의',
  this: '이',
  that: '그',
  my: '나의',
  your: '당신의',
  our: '우리의',
  his: '그의',
  her: '그녀의',
  their: '그들의',
  i: '나는',
  we: '우리는',
  you: '당신은',
  he: '그는',
  she: '그녀는',
  they: '그들은',
  it: '그것은',
  one: '사람은',
  is: '~이다',
  are: '~이다',
  was: '~였다',
  were: '~였다',
  be: '되다',
  have: '가지다',
  has: '가지다',
  had: '가졌다',
  can: '~할 수 있다',
  could: '~할 수 있다',
  will: '~할 것이다',
  would: '~일 것이다',
  should: '~해야 한다',
  might: '~할지도 모른다',
  not: '아니다',
  no: '아니다',
  in: '~안에',
  on: '~위에',
  at: '~에서',
  to: '~로',
  for: '~위해',
  with: '~함께',
  from: '~로부터',
  of: '~의',
  by: '~에 의해',
  about: '~관해',
  under: '~아래에',
  over: '~너머에',
  across: '~가로질러',
  and: '그리고',
  but: '하지만',
  or: '또는',
  so: '그래서',
  because: '때문에',
  when: '~할 때',
  where: '어디서',
  if: '만약',
  who: '누가',
  which: '어느/그',
  what: '무엇',
  how: '어떻게',
  why: '왜',
  cat: '고양이',
  dog: '강아지',
  sleeps: '잠을 잔다',
  sleep: '자다',
  sofa: '소파',
  book: '책',
  read: '읽다',
  write: '쓰다',
  work: '일하다',
  school: '학교',
  station: '역',
  train: '기차',
  bus: '버스',
  airport: '공항',
  hotel: '호텔',
  price: '가격',
  time: '시간',
  people: '사람들',
  person: '사람',
  world: '세상',
  day: '날',
  night: '밤',
  morning: '아침',
  evening: '저녁',
  week: '주',
  year: '년',
  here: '여기',
  there: '거기',
  just: '방금/단지',
  only: '오직',
  also: '또한',
  too: '역시',
  more: '더',
  most: '가장',
};

const PROPER_NOUN_KEEP_CAP_RX =
  /^(I|London|Britain|British|England|English|Korea|Korean|Seoul|Busan|Moscow|Petersburg|Paris|Rome|Berlin|Tokyo|America|American|Canada|Canadian|Europe|European|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)$/;

// ── 3) Universal Royal Posh Transformer Main Function ─────────────────────────
export function transformToRoyalPoshEnglish(
  baseEnglish: string,
  koreanSentence?: string,
  enPivotTokens?: EnPivotTokenHint[],
): RoyalPoshResult {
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
        roleId: rule.roleId,
        roleLabel: rule.roleLabel,
        conceptKeys: rule.conceptKeys,
      });
    }
  }

  // Step 3: Expand placeholders back to Royal Posh surface phrases
  let expanded = out;
  for (const [token, rule] of appliedRulesByPlaceholder.entries()) {
    expanded = expanded.split(token).join(rule.poshReplacement);
  }

  // Step 4: Only when 0 lexical/phrase rules fired, wrap with Royal Posh frame
  // and lowercase the first letter unless the first word is a proper noun (I, London, etc.)
  let framedStart = false;
  let framedEnd = false;
  const alreadyFramed = /^One must observe that\b/i.test(expanded);
  if (appliedPairs.length === 0 && expanded.length > 0 && !alreadyFramed) {
    const cleanedBody = expanded.replace(/[.!?]+$/, '').trim();
    const firstWord = cleanedBody.split(/\s+/)[0]?.replace(/[^A-Za-z]/g, '') ?? '';
    const keepCap = PROPER_NOUN_KEEP_CAP_RX.test(firstWord);
    const bodyFixed =
      cleanedBody.length > 0 && !keepCap
        ? cleanedBody.charAt(0).toLowerCase() + cleanedBody.slice(1)
        : cleanedBody;
    expanded = `One must observe that ${bodyFixed}, quite remarkably indeed.`;
    framedStart = true;
    framedEnd = true;
    appliedPairs.unshift({
      id: 'royal_frame_start',
      usPhrase: '(일반 서술)',
      poshPhrase: 'One must observe that ...',
      koHint: '왕실 품격 도입 (살펴보건대)',
      roleId: 'FILLER',
      roleLabel: '👑 왕실 도입구',
      conceptKeys: ['CONCEPT_ROYAL_FRAME_OPEN'],
      isFrame: true,
    });
    appliedPairs.push({
      id: 'royal_frame_end',
      usPhrase: '(일반 종결)',
      poshPhrase: '..., quite remarkably indeed.',
      koHint: '왕실 감탄 종결 (실로 놀랍게도)',
      roleId: 'FILLER',
      roleLabel: '👑 왕실 종결구',
      conceptKeys: ['CONCEPT_ROYAL_FRAME_CLOSE'],
      isFrame: true,
    });
  }

  // Punctuation & leading capitalization cleanup
  let finalText = expanded
    .replace(/,\s*,/g, ',')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\s+\?/g, '?')
    .replace(/\s+!/g, '!')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (finalText.length > 0 && /^[a-z]/.test(finalText)) {
    finalText = finalText.charAt(0).toUpperCase() + finalText.slice(1);
  }

  // Step 5: Build dynamic Royal Posh semantic chunks with REAL Korean meanings (ZERO placeholder leaks!)
  const chunks = buildAlignedPoshChunks(
    finalText,
    appliedRulesByPlaceholder,
    out,
    framedStart,
    framedEnd,
    koreanSentence,
    enPivotTokens,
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

/**
 * Resolve real Korean gloss & grammatical role for any non-elevated free-input English segment
 * using top English pivot tokens, Korean sentence clauses, and quick English->Korean lexicon.
 * NEVER emits "의미 구절" or "기본 구절(원문 참조)".
 */
function resolveRealGlossForPlainSegment(
  segmentSurface: string,
  segmentIdx: number,
  koClauses: string[],
  enPivotTokens?: EnPivotTokenHint[],
): { roleId: string; roleLabel: string; row2Gloss: string; conceptKeys: string[] } {
  const bare = segmentSurface.replace(/[.,!?;:]+$/g, '').trim();
  const bareLower = bare.toLowerCase();

  // 1) Match words in this segment against top English pivot tokens (which already have dynamic Korean glosses!)
  const words = bareLower.replace(/[^a-z'\s]/g, '').split(/\s+/).filter(Boolean);
  const matchedEnGlosses: string[] = [];
  const matchedConcepts: string[] = [];

  if (enPivotTokens && enPivotTokens.length > 0) {
    for (const w of words) {
      const hit = enPivotTokens.find(
        (t) => t.row3Surface.toLowerCase().replace(/[^a-z']/g, '') === w,
      );
      if (hit && hit.row2Gloss && hit.row2Gloss.trim() !== '' && hit.row2Gloss.toLowerCase() !== w) {
        if (!matchedEnGlosses.includes(hit.row2Gloss)) {
          matchedEnGlosses.push(hit.row2Gloss);
        }
        if (hit.conceptKey && !matchedConcepts.includes(hit.conceptKey)) {
          matchedConcepts.push(hit.conceptKey);
        }
      }
    }
  }

  // 2) Supplement any remaining words from QUICK_EN_TO_KO_WORD
  let fromQuickFallback = false;
  if (matchedEnGlosses.length === 0) {
    for (const w of words) {
      const ko = QUICK_EN_TO_KO_WORD[w];
      if (ko && !matchedEnGlosses.includes(ko)) {
        matchedEnGlosses.push(ko);
        fromQuickFallback = true;
      }
    }
  }

  // 3) Fallback to aligned Korean clause from currentBundle.koreanText, or surface text itself (never placeholder)
  const clauseFallback =
    koClauses.length > 0
      ? koClauses[Math.min(segmentIdx, koClauses.length - 1)]
      : '';

  const sparseQuickOnly =
    fromQuickFallback && words.length >= 3 && matchedEnGlosses.length * 2 < words.length;

  const realKoGloss =
    matchedEnGlosses.length > 0 && !sparseQuickOnly
      ? matchedEnGlosses.join(' ')
      : clauseFallback || (matchedEnGlosses.length > 0 ? matchedEnGlosses.join(' ') : bare);

  const isSubordinate =
    /^(so that|so|which|who|that|because|when|while|if|although|though)\b/i.test(bare);
  const isPrepPhrase =
    /^(in|on|at|to|for|with|from|by|under|over|across|beyond|between|through)\b/i.test(bare);
  const isDetOnly = words.length === 1 && /^(the|a|an|this|that|these|those|my|your|our|his|her)$/.test(words[0]);

  const roleId = isSubordinate
    ? 'CONJ'
    : isPrepPhrase
      ? 'PREP'
      : isDetOnly
        ? 'DET'
        : 'VERB';

  const roleLabel = isSubordinate
    ? '종속·목적 구절'
    : isPrepPhrase
      ? '전치사·장소 구절'
      : isDetOnly
        ? '관사·지시어'
        : '핵심 서술 구절';

  return {
    roleId,
    roleLabel,
    row2Gloss: realKoGloss,
    conceptKeys:
      matchedConcepts.length > 0 ? matchedConcepts : [`CONCEPT_ROYAL_SEG_${segmentIdx}`],
  };
}

export function buildAlignedPoshChunks(
  finalText: string,
  appliedRulesByPlaceholder: Map<string, RoyalElevationRule>,
  placeholderTemplate: string,
  framedStart: boolean,
  framedEnd: boolean,
  koreanSentence?: string,
  enPivotTokens?: EnPivotTokenHint[],
): PoshChunkCapsule[] {
  const chunks: PoshChunkCapsule[] = [];

  const koClauses = (koreanSentence ?? '')
    .split(/[,，]|(?<=(?:라서|여서|도록|위해|지만|고|며|는데))\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const pushPlainText = (rawText: string) => {
    const cleaned = rawText
      .replace(/^[,;\s]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || /^[.,!?;:]+$/.test(cleaned)) return;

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
        const resolved = resolveRealGlossForPlainSegment(
          part,
          framedStart ? 0 : chunks.length,
          framedStart && koreanSentence?.trim() ? [koreanSentence.trim()] : koClauses,
          enPivotTokens,
        );
        chunks.push({
          id: `royal_chunk_${chunks.length}_${part}`,
          row1RoleId: resolved.roleId,
          row1Label: resolved.roleLabel,
          row2Gloss: resolved.row2Gloss,
          row3Surface: part,
          conceptKeys: resolved.conceptKeys,
        });
      }
    }
  };

  if (framedStart) {
    chunks.push({
      id: `royal_chunk_${chunks.length}_frame_start`,
      row1RoleId: 'FILLER',
      row1Label: '👑 왕실 도입구',
      row2Gloss: '= (표준 서술 시작) · 살펴보건대 (왕실 품격 도입구)',
      row3Surface: 'One must observe that',
      poshTag: '👑 Royal Posh',
      usEquivalent: '(표준 서술 시작)',
      conceptKeys: ['CONCEPT_ROYAL_FRAME_OPEN'],
    });
  }

  // Tokenize placeholderTemplate into alternating plain segments and @@ROYAL_N@@ elevated phrases
  let templateClean = framedStart
    ? placeholderTemplate.replace(/[.!?]+$/, '').trim()
    : placeholderTemplate;

  // Lowercase first letter of template body if framedStart lowercased it
  if (framedStart && templateClean.length > 0 && !templateClean.startsWith('@@ROYAL_')) {
    const firstWord = templateClean.split(/\s+/)[0]?.replace(/[^A-Za-z]/g, '') ?? '';
    if (!PROPER_NOUN_KEEP_CAP_RX.test(firstWord)) {
      templateClean = templateClean.charAt(0).toLowerCase() + templateClean.slice(1);
    }
  }

  const parts = templateClean.split(/(@@ROYAL_\d+@@)/g);

  for (let i = 0; i < parts.length; i++) {
    const piece = parts[i];
    if (!piece) continue;

    const rule = appliedRulesByPlaceholder.get(piece);
    if (rule) {
      let surface = rule.poshReplacement;
      // Capitalize first chunk if it opens the sentence
      if (chunks.length === 0 && /^[a-z]/.test(surface)) {
        surface = surface.charAt(0).toUpperCase() + surface.slice(1);
      }
      // Attach trailing punctuation directly to this elevated chunk
      const nextPiece = parts[i + 1];
      if (nextPiece && /^\s*[.,!?;:]+\s*$/.test(nextPiece)) {
        const punct = nextPiece.trim();
        if (!surface.endsWith(punct)) surface += punct;
        i += 1;
      }
      const cleanKo = rule.koHint.includes('→')
        ? rule.koHint.split('→').pop()?.trim() ?? rule.koHint
        : rule.koHint;
      chunks.push({
        id: `royal_chunk_${chunks.length}_${rule.id}`,
        row1RoleId: rule.roleId,
        row1Label: rule.roleLabel,
        row2Gloss: `= ${rule.usLabel} · ${cleanKo}`,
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
      row1Label: '👑 왕실 종결구',
      row2Gloss: '= (표준 서술 종결) · 실로 놀랍게도 (왕실 감탄 종결구)',
      row3Surface: 'quite remarkably indeed.',
      poshTag: '👑 Royal Posh',
      usEquivalent: '(표준 서술 종결)',
      conceptKeys: ['CONCEPT_ROYAL_FRAME_CLOSE'],
    });
  }

  // Fallback safeguard if chunks ever ended up empty
  if (chunks.length === 0 && finalText) {
    chunks.push({
      id: 'royal_chunk_0_full',
      row1RoleId: 'VERB',
      row1Label: '핵심 서술 구절',
      row2Gloss: (koreanSentence ?? '').trim() || finalText,
      row3Surface: finalText,
      poshTag: '👑 Royal Posh',
      conceptKeys: ['CONCEPT_IDX_ROYAL_0'],
    });
  }

  return chunks;
}
