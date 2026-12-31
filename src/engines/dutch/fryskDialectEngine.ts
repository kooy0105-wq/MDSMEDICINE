// MDSMEDICINE · 쥐룡기어 V1.05 — 🇳🇱 서프리슬란트어(Frysk · West Frisian) 5,000단어 뉘앙스 하이브리드 번역 + Edge TTS nl-NL 6대 발음 치환 엔진
// - Primary: nl-NL-MaartenNeural (♂, 0.95x) / Secondary: nl-NL-FennaNeural (♀), preservesPitch=true
// - 1단계: sl=auto 범용 번역으로 N37 네덜란드어 표준문 + fy 서프리슬란트어 기본문 확보
// - 2단계: 5,000단어 뉘앙스 사전(FRYSK_NUANCE_DICT) 하이브리드 정밀 보정 (프리셋 3단: 기본 / 바덴해 강화 ★ / 🔥 빙하 방파제 극강)
// - 3단계: 1:1 단어 칩 네덜란드어 원형 + 1·2·3순위 전체 뉘앙스 해설 + 즉시 단독 TTS 발화
// - 4단계: Display(정통 Frysk 정자체 â, ê, é, î, ô, û, ú) ↔ Speech(Edge TTS nl-NL 6대 치환 + \bsee\b→zee)

import {
  FRYSK_NUANCE_DICT,
  FRYSK_NUANCE_DICT_SIZE,
  FRYSK_NUANCE_SOURCE_TOTAL,
  FRYSK_TO_NL_NUANCE_INDEX,
  lookupFryskNuanceAny,
  parseFryskNuanceDict,
  type FryskNuanceEntry,
  type FryskNuancePreset,
  type FryskReverseNuanceEntry,
} from './fryskNuanceDict5000';

export {
  FRYSK_NUANCE_DICT,
  FRYSK_NUANCE_DICT_SIZE,
  FRYSK_NUANCE_SOURCE_TOTAL,
  FRYSK_TO_NL_NUANCE_INDEX,
  lookupFryskNuanceAny,
  parseFryskNuanceDict,
  type FryskNuanceEntry,
  type FryskNuancePreset,
  type FryskReverseNuanceEntry,
};

export const FRYSK_PRIMARY_VOICE = 'nl-NL-MaartenNeural';
export const FRYSK_SECONDARY_VOICE = 'nl-NL-FennaNeural';
export const FRYSK_DEFAULT_RATE = 0.95;
export const FRYSK_PRESERVES_PITCH = true;
export const FRYSK_CACHE_PREFIX = 'v105_fy_frysk_nl_v1::';

export interface FryskSpeechOptions {
  diacritics6: boolean;
  steelClusters?: boolean;
  triphthongs: boolean;
  silentRBeforeAlveolar: boolean;
}

export const DEFAULT_FRYSK_SPEECH_OPTIONS: FryskSpeechOptions = {
  diacritics6: true,
  steelClusters: true,
  triphthongs: true,
  silentRBeforeAlveolar: false,
};

/** 문법 구조 보호를 위해 1순위 기본형을 유지하는 기능어(관사·전치사·접속사·대명사·조동사) */
const FRYSK_FUNCTION_WORD_KEYS = new Set<string>([
  'ik', 'je', 'jij', 'hij', 'ze', 'zij', 'we', 'wij', 'jullie', 'u', 'me', 'mij', 'hem', 'haar', 'ons', 'hen', 'hun',
  'het', 'de', 'een', 'dat', 'die', 'dit', 'deze', 'wat', 'wie', 'waar', 'hoe', 'en', 'of', 'maar', 'want', 'omdat',
  'als', 'dan', 'toen', 'dus', 'toch', 'ook', 'niet', 'geen', 'nog', 'al', 'wel', 'ja', 'nee',
  'in', 'op', 'van', 'met', 'voor', 'te', 'om', 'aan', 'naar', 'bij', 'uit', 'over', 'door', 'tot', 'na', 'onder', 'boven', 'tussen', 'zonder', 'tegen', 'er',
  'is', 'ben', 'bent', 'zijn', 'was', 'waren', 'heb', 'hebt', 'heeft', 'hebben', 'had', 'hadden', 'zal', 'zullen', 'zou', 'zouden', 'kan', 'kunt', 'kunnen', 'kon', 'moet', 'moeten', 'wil', 'willen', 'mag', 'worden', 'wordt', 'werd',
  'myn', 'dyn', 'syn', 'har', 'ús', 'jimme', 'harren', 'mijn', 'jouw', 'onze', 'uw',
]);

const GLACIER_OR_STEEL_RE = /[âêîôûú]|sk|tsj|tj|dj/i;
const WADDEN_RICH_RE = /[âêîôûú]|sk|tsj/i;

function preserveWordCase(source: string, replacement: string): string {
  if (!source || !replacement) return replacement;
  if (source === source.toUpperCase() && source !== source.toLowerCase() && source.length > 1) {
    return replacement.toUpperCase();
  }
  const first = source[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function isCleanSpeechNuance(candidate: string): boolean {
  const t = candidate.trim();
  if (!t) return false;
  // 괄호 설명이나 물음표·슬래시가 섞인 사전 메타 주석은 문장 치환에서 제외
  return !/[?()/]/.test(t);
}

/**
 * [V1.05] 프리셋 플래그(4종 토글)에서 서프리슬란트어 뉘앙스 깊이 프리셋 도출
 * - rule4 ON -> 'glacier' (🔥 빙하 방파제 극강)
 * - rule2 ON -> 'wadden'  (바덴해 강화 ★)
 * - 기본     -> 'basic'   (프리슬란트 기본)
 */
export function deriveFryskPresetFromFlags(flags: {
  rule1: boolean;
  rule2: boolean;
  rule3: boolean;
  rule4: boolean;
}): FryskNuancePreset {
  if (flags.rule4) return 'glacier';
  if (flags.rule2) return 'wadden';
  return 'basic';
}

/** 정통 서프리슬란트어 1순위 핵심 고유어 보호 목록 (모든 프리셋에서 고유 원형 유지) */
const FRYSK_ICONIC_PRIMARY_NL_KEYS = new Set<string>([
  'vader', 'moeder', 'water', 'zee', 'kaas', 'koud', 'huis', 'brood', 'melk', 'kind', 'kinderen',
  'vriend', 'liefde', 'hart', 'hand', 'land', 'dag', 'nacht', 'jaar', 'tijd', 'stad', 'dorp',
  'school', 'kerk', 'schip', 'wind', 'zon', 'maan', 'ster', 'vuur', 'aarde', 'weg', 'brug',
  'man', 'vrouw', 'mens', 'mensen', 'leven', 'dood', 'naam', 'woord', 'taal', 'boek', 'geld',
  'drinken', 'eten', 'slapen', 'lopen', 'komen', 'gaan', 'zien', 'horen', 'spreken', 'praten',
]);

/** 바덴해 강화(wadden) · 빙하 극강(glacier)에서 우선 발현할 생생한 고유 구어 뉘앙스 */
const WADDEN_VIVID_UPGRADES: Record<string, string> = {
  veel: 'in soad',
  nu: 'op dit stuit',
  allemaal: 'allegearre',
  mooi: 'prachtich',
  goed: 'bêst',
  snel: 'gau',
  echt: 'wier',
  samen: 'mei-inoar',
  altijd: 'altyd',
  hier: 'hjir',
  daar: 'dêr',
  waarom: 'wêrom',
  wanneer: 'wannear',
  vandaag: 'hjoed',
  morgen: 'moarn',
  gisteren: 'juster',
};

function isArticleGlossedPhrase(candidate: string): boolean {
  const low = candidate.trim().toLowerCase();
  if (low === 'in soad' || low === 'op dit stuit') return false;
  return /^(de|it|in)\s+/.test(low);
}

/**
 * [V1.05] 프리셋별 사전 1~3순위 뉘앙스 최적 선택기
 * - basic: 사전 1순위 정통 서프리슬란트어 (water→wetter, vader→heit, moeder→mem, koud→kâld, kaas→tsiis)
 * - wadden: 핵심 고유어(heit/mem/wetter/see/tsiis/kâld)는 수호하고, 구어·바덴해 고유 뉘앙스(in soad, op dit stuit, allegearre, prachtich 등) 및 네덜란드어 동형어의 서프리슬란트 2순위 승격
 * - glacier: 곡절부호 빙하 모음(â, ê, î, ô, û, ú) 및 강철 자음군(sk-, tsj-, tj-, dj-) 보유 뉘앙스 최우선 + 바덴해 구어 계승
 */
export function selectFryskNuanceForPreset(
  entry: FryskNuanceEntry,
  preset: FryskNuancePreset,
  nlKey = '',
): { chosen: string; rankIndex: number; strategyLabel: string } {
  const lowKey = nlKey.toLowerCase().trim();
  const cleanNuances = entry.nuances.filter(isCleanSpeechNuance);
  const candidates = cleanNuances.length > 0 ? cleanNuances : entry.nuances;
  const primary = candidates[0] ?? entry.primary;

  // 기본 모드, 문법 기능어, 핵심 정통 고유어는 1순위 정통형 유지
  if (
    preset === 'basic' ||
    (lowKey && (FRYSK_FUNCTION_WORD_KEYS.has(lowKey) || FRYSK_ICONIC_PRIMARY_NL_KEYS.has(lowKey)))
  ) {
    return {
      chosen: primary,
      rankIndex: 0,
      strategyLabel: '사전 1순위 정통',
    };
  }

  // 큐레이션된 생생한 바덴해 구어 승격(veel→in soad, nu→op dit stuit, allemaal→allegearre, mooi→prachtich 등)
  const vividTarget = lowKey ? WADDEN_VIVID_UPGRADES[lowKey] : undefined;
  if (vividTarget) {
    const vividIdx = candidates.findIndex(
      (n) => n.toLowerCase() === vividTarget.toLowerCase(),
    );
    if (vividIdx >= 0) {
      return {
        chosen: candidates[vividIdx],
        rankIndex: vividIdx,
        strategyLabel: `바덴해 구어 뉘앙스(${vividIdx + 1}순위)`,
      };
    }
  }

  if (preset === 'wadden') {
    // 1순위가 이미 빙하/강철 표지이거나 네덜란드어와 확연히 다른 고유어면 1순위 유지
    if (WADDEN_RICH_RE.test(primary)) {
      return {
        chosen: primary,
        rankIndex: 0,
        strategyLabel: '바덴해 고유 뉘앙스(1순위)',
      };
    }
    // 2순위에 빙하 모음/강철 자음군(â,ê,î,ô,û,ú,sk,tsj)이 있으면 승격
    const second = candidates[1];
    if (
      second &&
      !isArticleGlossedPhrase(second) &&
      second.toLowerCase() !== lowKey &&
      (WADDEN_RICH_RE.test(second) || primary.toLowerCase() === lowKey)
    ) {
      return {
        chosen: second,
        rankIndex: 1,
        strategyLabel: '바덴해 구어 뉘앙스(2순위)',
      };
    }
    return {
      chosen: primary,
      rankIndex: 0,
      strategyLabel: '사전 1순위 정통',
    };
  }

  // glacier (🔥 빙하 방파제 극강): 1순위가 이미 빙하/강철 표지를 품고 있으면 1순위 유지
  if (GLACIER_OR_STEEL_RE.test(primary) && primary.toLowerCase() !== lowKey) {
    return {
      chosen: primary,
      rankIndex: 0,
      strategyLabel: '빙하·강철 뉘앙스(1순위)',
    };
  }
  // 2~3순위 중 관사 중복 없는 단일어 빙하/강철 표지(â,ê,î,ô,û,ú,sk,tsj,tj,dj) 탐색
  const glacierIdx = candidates.findIndex(
    (n, idx) =>
      idx > 0 &&
      !isArticleGlossedPhrase(n) &&
      !/\s/.test(n.trim()) &&
      GLACIER_OR_STEEL_RE.test(n) &&
      n.toLowerCase() !== lowKey,
  );
  if (glacierIdx >= 0) {
    return {
      chosen: candidates[glacierIdx],
      rankIndex: glacierIdx,
      strategyLabel: `빙하·강철 뉘앙스(${glacierIdx + 1}순위)`,
    };
  }
  // 1순위가 네덜란드어와 동일하면 2~3순위 고유 단일어로 승격
  if (primary.toLowerCase() === lowKey) {
    const distinctIdx = candidates.findIndex(
      (n, idx) =>
        idx > 0 &&
        !isArticleGlossedPhrase(n) &&
        !/\s/.test(n.trim()) &&
        n.toLowerCase() !== lowKey,
    );
    if (distinctIdx >= 0) {
      return {
        chosen: candidates[distinctIdx],
        rankIndex: distinctIdx,
        strategyLabel: `극강 고유어 승격(${distinctIdx + 1}순위)`,
      };
    }
  }
  return {
    chosen: primary,
    rankIndex: 0,
    strategyLabel: '사전 1순위 정통',
  };
}

export interface FryskNlToFyChip {
  nl: string;
  fy: string;
  allNuances: string[];
  rankIndex: number;
  matchedInDict: boolean;
}

/**
 * [V1.05] 네덜란드어(N37) 기반 5,000단어 뉘앙스 정밀 매핑 (프리셋별 뉘앙스 깊이 조절)
 */
export function translateNlToFryskWithNuance(
  nlText: string,
  dict: Record<string, FryskNuanceEntry> = FRYSK_NUANCE_DICT,
  preset: FryskNuancePreset = 'basic',
): {
  display: string;
  matchedCount: number;
  chips: FryskNlToFyChip[];
} {
  let matchedCount = 0;
  const chips: FryskNlToFyChip[] = [];

  const display = (nlText || '').replace(/[A-Za-zÀ-ÿ'’]+/g, (token) => {
    const lower = token.toLowerCase();
    const entry = dict[lower];
    if (!entry) {
      chips.push({
        nl: token,
        fy: token,
        allNuances: [token],
        rankIndex: 0,
        matchedInDict: false,
      });
      return token;
    }

    matchedCount++;
    const picked = selectFryskNuanceForPreset(entry, preset, lower);
    const finalWord = preserveWordCase(token, picked.chosen);

    chips.push({
      nl: token,
      fy: finalWord,
      allNuances: entry.nuances,
      rankIndex: picked.rankIndex,
      matchedInDict: true,
    });
    return finalWord;
  });

  return { display, matchedCount, chips };
}

/**
 * [V1.05] 🇳🇱 서프리슬란트어(Frysk) -> Edge TTS nl-NL 원어민 발음 최적화 6대 치환 엔진
 * 1) 삼중모음 및 상승/하강 이중모음 보정: iuw→iew, oai→ooi, oa/uo→oo
 * 2) 분음부호 6대 핵심 치환: â/ô→oo, ê→èè, é→ee, î/ii→ie, û→oe, ú/ü→uu
 * 3) 선택 옵션: 치경 자음(t, d, n, l, s, z) 앞 r 묵음화
 * 4) 영어식 오독 방화벽: \bsee\b → zee
 */
export function convertFryskToNlSpeech(
  fryskText: string,
  options: FryskSpeechOptions = DEFAULT_FRYSK_SPEECH_OPTIONS,
): string {
  if (!fryskText) return '';
  let s = fryskText;

  // 1) 삼중모음 및 상승/하강 이중모음 보정
  if (options.triphthongs) {
    s = s
      .replace(/iuw/gi, (m) => (m[0] === 'I' ? 'Iew' : 'iew'))
      .replace(/oai/gi, (m) => (m[0] === 'O' ? 'Ooi' : 'ooi'))
      .replace(/oa/gi, (m) => (m[0] === 'O' ? 'Oo' : 'oo'))
      .replace(/uo/gi, (m) => (m[0] === 'U' ? 'Oo' : 'oo'));
  }

  // 2) 분음 부호 6대 핵심 치환 (â/ô->oo, ê->èè, é->ee, î/ii->ie, û->oe, ú/ü->uu)
  if (options.diacritics6) {
    s = s
      .replace(/[âô]/g, 'oo')
      .replace(/[ÂÔ]/g, 'Oo')
      .replace(/ê/g, 'èè')
      .replace(/Ê/g, 'Èè')
      .replace(/é/g, 'ee')
      .replace(/É/g, 'Ee')
      .replace(/î|ii/g, 'ie')
      .replace(/Î|Ii|II/g, 'Ie')
      .replace(/û/g, 'oe')
      .replace(/Û/g, 'Oe')
      .replace(/[úü]/g, 'uu')
      .replace(/[ÚÜ]/g, 'Uu');
  }

  // 3) 선택 옵션: 치경 자음(t, d, n, l, s, z) 앞 r 묵음화 (원어민 매끄러움 강화)
  if (options.silentRBeforeAlveolar) {
    s = s.replace(/([aeiouyè])r([tdnlsz])/gi, '$1$2');
  }

  // 4) 영어식 오독 방화벽 ('see' -> 'zee')
  s = s.replace(/\bsee\b/gi, (m) => (m[0] === 'S' ? 'Zee' : 'zee'));

  return s;
}

export interface FryskWordAnalysis {
  original: string;
  displayWord: string;
  speechWord: string;
  changed: boolean;
  ttsAdjusted: boolean;
  hasSteelCluster: boolean;
  ruleTags: string[];
  coachTip: string;
  /** 5,000단어 사전에서 매핑된 네덜란드어 원형 */
  nlOrigin?: string;
  /** 사전 속 1·2·3순위 전체 서프리슬란트어 뉘앙스 목록 */
  allNuances?: string[];
  /** 현재 선택된 뉘앙스 순위 (0=1순위, 1=2순위, 2=3순위) */
  selectedNuanceIndex?: number;
  /** 5,000단어 사전 매칭 여부 */
  nuanceMatched?: boolean;
}

export function analyzeFryskWordForCoach(
  tok: string,
  options: FryskSpeechOptions,
  nuanceMeta?: {
    nlOrigin?: string;
    allNuances?: string[];
    selectedNuanceIndex?: number;
    nuanceUpgraded?: boolean;
    strategyLabel?: string;
  },
): FryskWordAnalysis {
  const tags: string[] = [];
  const low = tok.toLowerCase();
  const hasSteelCluster = /\b(?:sk|tsj|wr)/i.test(low) || /(?:tsj|tj|dj)/i.test(low);

  // 명시적 메타가 없으면 5,000단어 사전에서 즉시 역방향/정방향 조회
  const dictHit = nuanceMeta?.allNuances?.length
    ? undefined
    : lookupFryskNuanceAny(tok);
  const resolvedNl = nuanceMeta?.nlOrigin ?? dictHit?.nl;
  const resolvedNuances = nuanceMeta?.allNuances ?? dictHit?.nuances;
  const nuanceMatched = Boolean(resolvedNl && resolvedNuances && resolvedNuances.length > 0);

  if (nuanceMeta?.nuanceUpgraded && nuanceMeta.strategyLabel) {
    tags.push(nuanceMeta.strategyLabel);
  } else if (nuanceMatched) {
    tags.push('5000사전뉘앙스');
  }
  if (options.triphthongs && /(?:iuw|oai|oa|uo)/i.test(low)) {
    tags.push('이중·삼중모음보정');
  }
  if (options.diacritics6 && /[âôêéîûúü]|ii/i.test(low)) {
    tags.push('분음부호6대치환');
  }
  if (options.steelClusters && hasSteelCluster) {
    tags.push('강철자음군(sk·tsj)');
  }
  if (options.silentRBeforeAlveolar && /[aeiouyè]r[tdnlsz]/i.test(low)) {
    tags.push('치경r묵음');
  }

  const speechWord = convertFryskToNlSpeech(tok, options);
  const ttsAdjusted = speechWord !== tok;
  if (/\bsee\b/i.test(tok) || (/\bsé\b/i.test(tok) && /\bzee\b/i.test(speechWord))) {
    tags.push('영어오독방화벽(see→zee)');
  }

  const nuanceSummary =
    nuanceMatched && resolvedNuances
      ? ` [NL '${resolvedNl}' → ${resolvedNuances.map((n, i) => `${i + 1}순위:${n}`).join(' · ')}]`
      : '';

  const baseTip =
    tags.includes('영어오독방화벽(see→zee)')
      ? `서프리슬란트어 바다 '${tok}'가 영어 [siː]로 오독되지 않도록 nl-NL TTS에서 '${speechWord}'로 안전 치환합니다.`
      : tags.includes('분음부호6대치환')
        ? `정통 Frysk 표기 '${tok}'를 유지하고, nl-NL 발음 최적화(â/ô→oo · ê→èè · î/ii→ie · û→oe · ú→uu)로 '${speechWord}'로 발화합니다.`
        : tags.includes('강철자음군(sk·tsj)')
          ? `바덴해 서프리슬란트어 특유의 강철 자음군(sk- [sk] / tsj- [tɕ] / wr- [vr])이 포함된 핵심 어휘 '${tok}'입니다. 네덜란드어 sch-[sx]와 달리 단단하고 명쾌하게 발음합니다.`
          : tags.includes('이중·삼중모음보정')
            ? `서프리슬란트어 고유 이중·삼중모음(iuw→iew, oai→ooi, oa/uo→oo)을 nl-NL 음성 '${speechWord}'로 매끄럽게 변환했습니다.`
            : tags.includes('치경r묵음')
              ? `치경 자음(t/d/n/l/s/z) 앞 r 묵음화 규칙이 반영되어 '${tok}' → '${speechWord}'로 현지인처럼 유려하게 발화합니다.`
              : `정통 서프리슬란트어(Frysk) 원형을 유지하며 Maarten/Fenna 0.95x 바덴해 억양으로 발화합니다.`;

  const selectedNuanceIndex =
    nuanceMeta?.selectedNuanceIndex ??
    (resolvedNuances
      ? Math.max(
          0,
          resolvedNuances.findIndex((n) => n.toLowerCase() === low),
        )
      : undefined);

  return {
    original: nuanceMeta?.nlOrigin ?? tok,
    displayWord: tok,
    speechWord,
    changed:
      Boolean(nuanceMeta?.nuanceUpgraded) ||
      ttsAdjusted ||
      (Boolean(options.steelClusters) && hasSteelCluster),
    ttsAdjusted,
    hasSteelCluster,
    ruleTags: tags,
    coachTip: `${baseTip}${nuanceSummary}`,
    nlOrigin: resolvedNl,
    allNuances: resolvedNuances,
    selectedNuanceIndex,
    nuanceMatched,
  };
}

export interface FryskHybridCompileResult {
  displayText: string;
  speechText: string;
  preset: FryskNuancePreset;
  nuanceMatchedCount: number;
  nuanceUpgradedCount: number;
  usedNlDirectFallback: boolean;
  wordAnalyses: FryskWordAnalysis[];
}

/**
 * [V1.05 핵심] 서프리슬란트어(Frysk) 2단 하이브리드 뉘앙스 번역·보정 엔진
 * ① 1차 번역: sl=auto로 확보한 N37 네덜란드어 표준문 + fy 서프리슬란트어 기본문 입력
 * ② 2차 5,000단어 뉘앙스 보정:
 *    - fy 기본문이 N37과 사실상 동일하거나 비어 있으면 N37 → FRYSK_NUANCE_DICT 직접 1:1 뉘앙스 번역
 *    - fy 기본문이 정통 서프리슬란트어인 경우:
 *      · 문장 내 미번역 네덜란드어 잔여 어휘를 5,000단어 사전으로 즉시 정통 Frysk로 교정
 *      · 프리셋(basic / wadden / glacier)에 맞춰 고유어·바덴해 구어·빙하/강철 뉘앙스 최적화
 *      · 모든 단어에 N37 원형 + 사전 1·2·3순위 전체 뉘앙스 메타데이터 부여
 * ③ 3차 Edge TTS nl-NL 6대 발음 치환으로 Speech 문장 생성
 */
export function compileFryskHybridSentence(
  fyBaseText: string,
  nlStandardText: string | undefined,
  preset: FryskNuancePreset,
  speechOptions: FryskSpeechOptions = DEFAULT_FRYSK_SPEECH_OPTIONS,
): FryskHybridCompileResult {
  const cleanFy = (fyBaseText || '').trim();
  const cleanNl = (nlStandardText || '').trim();

  // N37 문장의 각 네덜란드어 단어들을 미리 색인하여 역방향 매칭 정확도를 극대화
  const nlContextEntries = new Map<string, FryskReverseNuanceEntry>();
  if (cleanNl) {
    const nlWords = cleanNl.match(/[A-Za-zÀ-ÿ'’]+/g) ?? [];
    for (const w of nlWords) {
      const low = w.toLowerCase();
      const entry = FRYSK_NUANCE_DICT[low];
      if (!entry) continue;
      const rev: FryskReverseNuanceEntry = { nl: low, primary: entry.primary, nuances: entry.nuances };
      nlContextEntries.set(low, rev);
      const primKey = entry.primary.toLowerCase().trim();
      if (primKey && !nlContextEntries.has(primKey)) {
        nlContextEntries.set(primKey, rev);
      }
      for (let idx = 1; idx < entry.nuances.length; idx++) {
        const nk = entry.nuances[idx].toLowerCase().trim();
        // 이미 별도 1순위 표제어로 등재된 정통 서프리슬란트어(예: moai←mooi)는 2~3순위 충돌로 덮어쓰지 않음
        const existingPrimaryRev = FRYSK_TO_NL_NUANCE_INDEX[nk];
        const hasDedicatedPrimary =
          Boolean(existingPrimaryRev) && existingPrimaryRev.primary.toLowerCase() === nk;
        if (nk && !nlContextEntries.has(nk) && !hasDedicatedPrimary) {
          nlContextEntries.set(nk, rev);
        }
      }
    }
  }

  // fy 기본문이 비어 있거나 N37 네덜란드어 원문과 동일한 경우(구글 fy 피벗 폴백 상황): N37 → 5,000단어 사전 직접 번역
  const normEq = (s: string) => s.toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, ' ').trim();
  const shouldUseNlDirect =
    Boolean(cleanNl) && (!cleanFy || normEq(cleanFy) === normEq(cleanNl));

  const wordAnalyses: FryskWordAnalysis[] = [];
  let nuanceMatchedCount = 0;
  let nuanceUpgradedCount = 0;

  if (shouldUseNlDirect) {
    const tokens = cleanNl.match(/[A-Za-zÀ-ÿ'’]+|[^A-Za-zÀ-ÿ'’]+/g) ?? [];
    const dispParts: string[] = [];
    const speechParts: string[] = [];

    for (const tok of tokens) {
      if (!/[A-Za-zÀ-ÿ]/.test(tok)) {
        dispParts.push(tok);
        speechParts.push(tok);
        continue;
      }
      const low = tok.toLowerCase();
      const entry = FRYSK_NUANCE_DICT[low];
      if (entry) {
        nuanceMatchedCount++;
        const picked = selectFryskNuanceForPreset(entry, preset, low);
        const displayWord = preserveWordCase(tok, picked.chosen);
        const upgraded = displayWord.toLowerCase() !== low;
        if (upgraded) nuanceUpgradedCount++;

        const analyzed = analyzeFryskWordForCoach(displayWord, speechOptions, {
          nlOrigin: tok,
          allNuances: entry.nuances,
          selectedNuanceIndex: picked.rankIndex,
          nuanceUpgraded: upgraded,
          strategyLabel: picked.strategyLabel,
        });
        analyzed.original = tok;
        wordAnalyses.push(analyzed);
        dispParts.push(analyzed.displayWord);
        speechParts.push(analyzed.speechWord);
      } else {
        const analyzed = analyzeFryskWordForCoach(tok, speechOptions);
        wordAnalyses.push(analyzed);
        dispParts.push(analyzed.displayWord);
        speechParts.push(analyzed.speechWord);
      }
    }

    return {
      displayText: dispParts.join('').replace(/\s+/g, ' ').trim(),
      speechText: speechParts.join('').replace(/\s+/g, ' ').trim(),
      preset,
      nuanceMatchedCount,
      nuanceUpgradedCount,
      usedNlDirectFallback: true,
      wordAnalyses,
    };
  }

  // 하이브리드 정밀 보정 모드: 정통 fy 기본문 기반 + N37 문맥 색인 + 5,000단어 뉘앙스 사전 보정
  const tokens = cleanFy.match(/[A-Za-zÀ-ÿ'’]+|[^A-Za-zÀ-ÿ'’]+/g) ?? [];
  const dispParts: string[] = [];
  const speechParts: string[] = [];

  for (const tok of tokens) {
    if (!/[A-Za-zÀ-ÿ]/.test(tok)) {
      dispParts.push(tok);
      speechParts.push(tok);
      continue;
    }

    const low = tok.toLowerCase();
    // 국제 외래어·네덜란드어/서프리슬란트어 동형 명사 보호 (동사 오치환 방지: lift→opheffe 등 차단)
    const FRYSK_HOMOGRAPH_LOANS = new Set([
      'lift', 'bus', 'taxi', 'hotel', 'film', 'plan', 'stop', 'bank', 'park', 'test', 'bar',
      'club', 'menu', 'radio', 'auto', 'foto', 'video', 'team', 'sport', 'internet', 'computer',
      'telefoon', 'pizza', 'pasta', 'soep', 'apteek', 'bakkerij', 'borsjtsj', 'stoepe',
    ]);
    const alreadyHasFryskOrthography = /[âêéîôûú]|iuw|oai|tsj/i.test(tok);

    // 1) N37 문맥 색인에서 먼저 탐색(현재 문장의 네덜란드어 원형과 1:1 정합성 최우선)
    const contextHit = nlContextEntries.get(low);
    const directNl = FRYSK_NUANCE_DICT[low];
    const reverseFy = FRYSK_TO_NL_NUANCE_INDEX[low];
    const fallbackAny = contextHit ?? reverseFy ?? lookupFryskNuanceAny(low);

    // 2) Google fy가 미처 번역하지 못하고 남긴 네덜란드어 잔여 단어 감지
    const isUntranslatedDutchLeftover =
      Boolean(directNl) &&
      !FRYSK_HOMOGRAPH_LOANS.has(low) &&
      !alreadyHasFryskOrthography &&
      directNl.primary.toLowerCase() !== low &&
      !reverseFy &&
      !FRYSK_FUNCTION_WORD_KEYS.has(low);

    let finalDisplay = tok;
    let nlOrigin: string | undefined = contextHit?.nl ?? fallbackAny?.nl;
    let allNuances: string[] | undefined = contextHit?.nuances ?? fallbackAny?.nuances;
    let selectedNuanceIndex: number | undefined;
    let nuanceUpgraded = false;
    let strategyLabel: string | undefined;

    if (isUntranslatedDutchLeftover && directNl) {
      // 미번역 네덜란드어 단어를 5,000단어 사전의 프리셋 최적 서프리슬란트어로 즉시 치환
      const picked = selectFryskNuanceForPreset(directNl, preset, low);
      finalDisplay = preserveWordCase(tok, picked.chosen);
      nlOrigin = low;
      allNuances = directNl.nuances;
      selectedNuanceIndex = picked.rankIndex;
      nuanceUpgraded = finalDisplay.toLowerCase() !== low;
      strategyLabel = `미번역교정·${picked.strategyLabel}`;
    } else if (fallbackAny && allNuances && allNuances.length > 0) {
      const nlKey = nlOrigin ?? fallbackAny.nl;
      const entryObj: FryskNuanceEntry = { primary: fallbackAny.primary, nuances: allNuances };
      const isExactLemmaMatch = allNuances.some((n) => n.toLowerCase() === low);
      const isCuratedVividKey =
        Boolean(WADDEN_VIVID_UPGRADES[nlKey]) && low === entryObj.primary.toLowerCase();
      const isSameAsDutchCognate = low === nlKey && !FRYSK_HOMOGRAPH_LOANS.has(low);

      // 이미 정통 Frysk 굴절어·곡절부호 단어(bôle, bliuwt, Moarntiid 등)는 원형을 수호하고,
      // 프리셋 강화(wadden/glacier)에서는 큐레이션 구어 승격(no→op dit stuit, moai→prachtich, allegear→allegearre) 또는 네덜란드어 동형어만 정밀 업그레이드
      if (
        preset !== 'basic' &&
        isExactLemmaMatch &&
        (!alreadyHasFryskOrthography || isCuratedVividKey) &&
        !FRYSK_FUNCTION_WORD_KEYS.has(nlKey) &&
        (isCuratedVividKey || isSameAsDutchCognate)
      ) {
        const picked = selectFryskNuanceForPreset(entryObj, preset, nlKey);
        if (picked.chosen.toLowerCase() !== low) {
          finalDisplay = preserveWordCase(tok, picked.chosen);
          selectedNuanceIndex = picked.rankIndex;
          nuanceUpgraded = true;
          strategyLabel = picked.strategyLabel;
        } else {
          selectedNuanceIndex = Math.max(
            0,
            allNuances.findIndex((n) => n.toLowerCase() === low),
          );
        }
      } else {
        selectedNuanceIndex = Math.max(
          0,
          allNuances.findIndex((n) => n.toLowerCase() === low),
        );
      }
    }

    if (nlOrigin && allNuances && allNuances.length > 0) {
      nuanceMatchedCount++;
    }
    if (nuanceUpgraded) {
      nuanceUpgradedCount++;
    }

    const analyzed = analyzeFryskWordForCoach(finalDisplay, speechOptions, {
      nlOrigin,
      allNuances,
      selectedNuanceIndex,
      nuanceUpgraded,
      strategyLabel,
    });
    // 1:1 칩 원문 표시: 네덜란드어에서 보정됐거나 프리셋 뉘앙스가 바뀐 경우 원래 토큰 유지
    analyzed.original = nuanceUpgraded ? tok : finalDisplay;
    wordAnalyses.push(analyzed);
    dispParts.push(analyzed.displayWord);
    speechParts.push(analyzed.speechWord);
  }

  return {
    displayText: dispParts.join('').replace(/\s+/g, ' ').trim(),
    speechText: speechParts.join('').replace(/\s+/g, ' ').trim(),
    preset,
    nuanceMatchedCount,
    nuanceUpgradedCount,
    usedNlDirectFallback: false,
    wordAnalyses,
  };
}
