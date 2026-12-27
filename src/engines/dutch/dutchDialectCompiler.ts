import cfg from './dutch_dialects_config_v104.json';

export const DUTCH_DIALECTS_CONFIG = cfg;
export const DUTCH_MIN_CHUNK_SPLIT_CHARS = cfg.chunkConfig.minChunkSplitChars; // 260
export const DUTCH_AVOID_COMMA_BREAK_UNDER_CHARS =
  cfg.chunkConfig.avoidCommaHardBreakUnderChars; // 240

export interface DualTextResult {
  displayText: string;
  speechText: string;
}

export interface LimburgFlags {
  sjPalatalization: boolean; // st/sp/sm/sl/sn -> sjt/sjp/sjm/sjl/sjn
  ichLexicon: boolean;       // 기능어(ich/mich/dich/mit/mer/ouch/neet/ech/good) + 미이중모음화(hoes/boete/tied) + 지역어휘(kalle/bekkerie/broed/höbbe)
  highlandVowels: boolean;   // 고지대 원순화(aa->ao Display / oo Speech, warme->wèrme)
  dropFinalEn: boolean;      // -en -> -e (개음절 장모음 이중 복원 보호)
}

export interface NorthHollandFlags {
  devoiceFricatives: boolean;       // v->f, z->s (verse->ferse, vrienden->friende, Zaan->Saan, zon->son)
  schToSk: boolean;                 // sch -> sk (school->skool, schijnt->skijnt, schone->skone)
  westFrisianAe: boolean;           // aa -> èè(Display)/ee(Speech) (kaas->kèès/kees, water->wèter/weter, smaken->smèke/smaake)
  svarabhaktiAndDropN: boolean;     // 단음절 삽입모음(melk->mellek, kerk->kerrek, warm->warrem) + 안전 -en 탈락
  frisianDiphthongs?: boolean;      // 서프리슬란트 ui/ij 미이중모음화(buiten->buute, huis->huus, kijken->kieke)
  dWeakeningAndDiminutive?: boolean; // 모음 간 -d- 약화(oude->ouwe, goede->goeie, rode->rooie) + -ie 축소사(broodjies, koekies, huisie)
  zaansDialect?: boolean;           // 자안담(Zaans / Zaanstreek) 고유 어휘·역사 코치 층위 활성화
}

export type LimburgPresetId = 'standard_limburg' | 'highland_enhanced' | 'maastricht_max';
export type NorthHollandPresetId =
  | 'west_frisian_rural'
  | 'amsterdam_coastal'
  | 'zaandam_zaans'
  | 'seawall_max';

export interface ZaansPresetMeta {
  id: string;
  label: string;
  subLabel: string;
  region: string;
  voice: string;
  rate: number;
  classification: string;
  frisianSubstrate: string;
  culturalBackground: string;
  phonologicalFeatures: Array<{ id: string; name: string; description: string }>;
  lexicalAndGrammaticalFeatures: string[];
  signatureWords: Array<{ word: string; tts: string; meaningKo: string; note: string }>;
}

export const ZAANS_DIALECT_META: ZaansPresetMeta = {
  id: cfg.new_preset_definition.id,
  label: cfg.new_preset_definition.label,
  subLabel: cfg.new_preset_definition.sub_label,
  region: cfg.new_preset_definition.region,
  voice: cfg.new_preset_definition.voice,
  rate: cfg.new_preset_definition.rate,
  classification: cfg.new_preset_definition.historical_context.classification,
  frisianSubstrate: cfg.new_preset_definition.historical_context.frisian_substrate,
  culturalBackground: cfg.new_preset_definition.historical_context.cultural_background,
  phonologicalFeatures: cfg.new_preset_definition.phonological_features,
  lexicalAndGrammaticalFeatures: cfg.new_preset_definition.lexical_and_grammatical_features,
  signatureWords: [
    { word: 'allegaar', tts: 'allegaar', meaningKo: '모두 / 전부', note: '표준 allemaal에 대응하는 자안담·북홀란드 고유 어휘' },
    { word: 'bar', tts: 'bar', meaningKo: '매우 / 몹시', note: '표준 erg/heel/zeer 대신 쓰이는 자안담 강조 부사' },
    { word: 'krasse', tts: 'krasse', meaningKo: '건강한 / 기운찬', note: '풍차 장인·어르신에게 쓰이는 정정한 활력의 형용사' },
    { word: 'skaft', tts: 'skaft', meaningKo: '식사 시간 / 휴식', note: 'sch→sk 경음화가 반영된 잔스트레이크 산업 노동 어휘' },
    { word: 'opdoffertje', tts: 'opdoffertje', meaningKo: '단장 / 차려입기', note: '축소사 -tje가 결합한 자안담 생활 구어 표현' },
    { word: 'skeep', tts: 'skeep', meaningKo: '양 (schaap)', note: 'sch→sk 경음화 + 서프리슬란트 기층 aa→ee 전설화 결합' },
    { word: 'kèès', tts: 'kees', meaningKo: '치즈 (kaas)', note: 'Display는 kèès, Speech는 2중 방화벽으로 정식 장모음 kees 발화' },
    { word: 'broodjies', tts: 'broodjies', meaningKo: '작은 빵들', note: '북홀란드·자안담 구어 축소사 -jies/-ie 적용' },
    { word: 'mellek', tts: 'mellek', meaningKo: '우유 (melk)', note: '단음절 어말 자음군(lk)에만 허용되는 안전 삽입모음' },
  ],
};

export const LIMBURG_PRESETS: Record<
  LimburgPresetId,
  { id: LimburgPresetId; labelKo: string; flags: LimburgFlags }
> = {
  standard_limburg: {
    id: 'standard_limburg',
    labelKo: '표준 림뷔르흐',
    flags: {
      sjPalatalization: true,
      ichLexicon: false,
      highlandVowels: false,
      dropFinalEn: true,
    },
  },
  highland_enhanced: {
    id: 'highland_enhanced',
    labelKo: '고지대 강화 ★',
    flags: {
      sjPalatalization: true,
      ichLexicon: true,
      highlandVowels: true,
      dropFinalEn: false,
    },
  },
  maastricht_max: {
    id: 'maastricht_max',
    labelKo: '🔥 마스트리흐트 극강',
    flags: {
      sjPalatalization: true,
      ichLexicon: true,
      highlandVowels: true,
      dropFinalEn: true,
    },
  },
};

/**
 * N39 북홀란드 4대 프리셋 공식 순서:
 * [서프리슬란트 시골] - [암스테르담 해안 ★] - [자안담 방언] - [🔥 북홀란드 방파제 극강]
 */
export const NORTH_HOLLAND_PRESET_ORDER: NorthHollandPresetId[] = [
  'west_frisian_rural',
  'amsterdam_coastal',
  'zaandam_zaans',
  'seawall_max',
];

export const NORTH_HOLLAND_PRESETS: Record<
  NorthHollandPresetId,
  { id: NorthHollandPresetId; labelKo: string; subLabel?: string; rate?: number; flags: NorthHollandFlags }
> = {
  west_frisian_rural: {
    id: 'west_frisian_rural',
    labelKo: '서프리슬란트 시골',
    rate: 0.96,
    flags: {
      devoiceFricatives: false,
      schToSk: true,
      westFrisianAe: true,
      frisianDiphthongs: true,
      dWeakeningAndDiminutive: false,
      svarabhaktiAndDropN: true,
      zaansDialect: false,
    },
  },
  amsterdam_coastal: {
    id: 'amsterdam_coastal',
    labelKo: '암스테르담 해안 ★',
    rate: 0.96,
    flags: {
      devoiceFricatives: true,
      schToSk: false,
      westFrisianAe: false,
      frisianDiphthongs: false,
      dWeakeningAndDiminutive: true,
      svarabhaktiAndDropN: true,
      zaansDialect: false,
    },
  },
  zaandam_zaans: {
    id: 'zaandam_zaans',
    labelKo: '자안담 방언',
    subLabel: 'Zaans · Zaanstreek',
    rate: 0.95,
    flags: {
      devoiceFricatives: true,
      schToSk: true,
      westFrisianAe: true,
      frisianDiphthongs: true,
      dWeakeningAndDiminutive: true,
      svarabhaktiAndDropN: true,
      zaansDialect: true,
    },
  },
  seawall_max: {
    id: 'seawall_max',
    labelKo: '🔥 북홀란드 방파제 극강',
    rate: 0.96,
    flags: {
      devoiceFricatives: true,
      schToSk: true,
      westFrisianAe: true,
      frisianDiphthongs: true,
      dWeakeningAndDiminutive: true,
      svarabhaktiAndDropN: true,
      zaansDialect: false,
    },
  },
};

export const DEFAULT_LIMBURG_FLAGS: LimburgFlags = {
  ...LIMBURG_PRESETS.maastricht_max.flags,
};

export const DEFAULT_NORTH_HOLLAND_FLAGS: NorthHollandFlags = {
  ...NORTH_HOLLAND_PRESETS.seawall_max.flags,
};

export interface DutchWordChip {
  original: string;
  compiled: string; // 화면 표시용 정통 방언 표기 (displayText)
  ttsText: string;  // 5중 TTS 방화벽 통과 발화용 문자열 (speechText)
  changed: boolean;
  ttsAdjusted: boolean;
  ruleTag?: string;
}

export interface DutchCompileOutput extends DualTextResult {
  standardText: string;
  dialectText: string; // displayText alias (existing callers compatibility)
  ttsText: string;     // speechText alias (existing callers compatibility)
  appliedCount: number;
  ttsSanitizedCount: number;
  chips: DutchWordChip[];
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isAllUpper =
    orig.length > 1 && orig === orig.toUpperCase() && orig !== orig.toLowerCase();
  if (isAllUpper) return next.toUpperCase();
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

// ============================================================================
// 5중 TTS 오독 방화벽 & 전역 정규식 파이프라인 (V1.04 Reinforced)
// ============================================================================

const N38_FIREWALL1_SAFE_CH_WORDS = new Set([
  'iech',
  'miech',
  'diech',
  'ooch',
  'toch',
  'noch',
  'doch',
]);

const N38_FIREWALL1_EXACT_MAP: Record<string, string> = {
  ig: 'iech',
  ich: 'iech',
  mich: 'miech',
  dich: 'diech',
  mit: 'met',
  mèt: 'met',
  mer: 'maar',
  mèr: 'maar',
  wao: 'woor',
  woo: 'woor',
  ech: 'echt',
  ouch: 'ooch',
  good: 'goot',
  höbbe: 'heubbe',
};

const OPEN_VOWEL_WHITELIST = new Set([
  'deze', 'dese', 'onze', 'onse', 'hele', 'vele', 'ene', 'tweede', 'derde', 'vierde',
  'warme', 'verse', 'ferse', 'krasse', 'grote', 'kleine', 'nieuwe', 'oude', 'ouwe',
  'goede', 'goeie', 'rode', 'rooie', 'koude', 'kouwe', 'lange', 'korte', 'hoge', 'lage',
  'volle', 'lege', 'natte', 'droge', 'hete', 'zoete', 'zure', 'witte', 'zwarte',
  'groene', 'blauwe', 'gele', 'grijze', 'bruine', 'dikke', 'dunne', 'snelle', 'trage',
  'jonge', 'vrije', 'blije', 'mooie', 'schone', 'skone', 'schoone', 'dure', 'zware',
  'lichte', 'sterke', 'zwakke', 'zachte', 'harde', 'diepe', 'brede', 'smalle', 'rechte',
  'kromme', 'alle', 'elke', 'iedere', 'welke', 'zulke', 'enige', 'sommige', 'beide',
  'andere', 'zelfde', 'volgende', 'vorige', 'eerste', 'laatste', 'beste', 'kalme',
  'wèrme', 'vèrse', 'wèter', 'weter', 'kalle', 'hebbe', 'heubbe', 'höbbe', 'windmole',
  'skepe', 'skete', 'skere', 'skeme', 'buute', 'boete', 'houte', 'houwe', 'kieke',
  'rije', 'lache', 'vriende', 'friende', 'blieve', 'sjrieve', 'skrijve',
]);

const SAFE_PLURAL_ENS_EXCLUSIONS = new Set([
  'volgens', 'tijdens', 'namens', 'wegens', 'ergens', 'nergens', 'tevens',
  'eveneens', 'immers', 'althans', 'overigens', 'minstens', 'hoogstens',
  'behalve', 'intussen', 'ondertussen', 'trouwens', 'overeenkomstens',
]);

/**
 * [방화벽 4 보조 — 단음절 어말 자음군 전용 안전 삽입모음]
 * 예: melk -> mellek, kerk -> kerrek, warm -> warrem
 * 2음절 이상 형용사/동사(warme, sterke, werken 등)는 절대 건드리지 않습니다.
 */
export function applySafeMonosyllabicSvarabhakti(text: string): string {
  return text.replace(/[\p{L}]+/gu, (word) => applySafeNorthHollandSvarabhakti(word).result);
}

const MONO_SHORT_VOWEL_LIQUID_RE = /^([bcdfghjklmnpqrstvwxz]*)([aeiou])([rl])([mkpfgn])$/i;
const MONO_GENERAL_LIQUID_RE = /^([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+)([rl])([mkpfgn])$/i;

export function applySafeNorthHollandSvarabhakti(word: string): {
  result: string;
  applied: boolean;
} {
  if (!/^[\p{L}]+$/u.test(word)) return { result: word, applied: false };
  const low = word.toLowerCase();

  // 단음절 어말 자음군만 수록된 사전 우선 매핑
  const dict = cfg.northHollandSvarabhaktiMap as Record<string, string>;
  if (low in dict) {
    return { result: preserveCase(word, dict[low]), applied: true };
  }

  // 모음 핵이 2개 이상인 다음절어(warme, sterke, werken, arme, helpen 등)는 100% 원형 보존
  const vowelClusters = low.match(/[aeiouyà-ÿ]+/gi);
  if (!vowelClusters || vowelClusters.length !== 1) {
    return { result: word, applied: false };
  }

  const shortMatch = low.match(MONO_SHORT_VOWEL_LIQUID_RE);
  if (shortMatch) {
    const [, onset, vowel, liquid, coda] = shortMatch;
    return {
      result: preserveCase(word, `${onset}${vowel}${liquid}${liquid}e${coda}`),
      applied: true,
    };
  }

  const genMatch = low.match(MONO_GENERAL_LIQUID_RE);
  if (genMatch) {
    const [, head, liquid, coda] = genMatch;
    return {
      result: preserveCase(word, `${head}${liquid}${liquid}e${coda}`),
      applied: true,
    };
  }

  return { result: word, applied: false };
}

/**
 * [방화벽 3 보조 — 어말 -en 탈락 시 개음절 장모음 이중 표기 보호 변환]
 * - skepen -> skepe (skeepe 영어식 [iː] 오독 예외 보호)
 * - smaken -> smaake, praten -> praate, lopen -> loope, eten -> eete, sturen -> stuure
 * - 복수형 -molens -> -moles (windmolens -> windmoles)
 */
export function applySafeEnDrop(text: string): string {
  return text.replace(/[\p{L}]+/gu, (word) => applySafeFinalEnDrop(word).result);
}

const OPEN_SYLLABLE_EN_DROP_PIPELINE: Array<{ pattern: RegExp; replace: string }> = [
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])a([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1aa$2e' },
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])o([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1oo$2e' },
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])u([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1uu$2e' },
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])e([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1ee$2e' },
];

export function applySafeFinalEnDrop(word: string): { result: string; applied: boolean } {
  if (!/^[\p{L}]+$/u.test(word)) return { result: word, applied: false };
  const low = word.toLowerCase();

  // 복수형 -molens / -lakens 등 비강세 -ens의 n 탈락 (예: windmolens -> windmoles)
  if (
    low.length >= 6 &&
    !SAFE_PLURAL_ENS_EXCLUSIONS.has(low) &&
    /(molens|lakens|dekens|tekens|keukens|wagens|havens|ovens|torens)$/i.test(low)
  ) {
    return { result: preserveCase(word, low.replace(/ens$/i, 'es')), applied: true };
  }

  if (low.length < 4 || !/[bcdfghjklmnpqrstvwxz]en$/i.test(low)) {
    return { result: word, applied: false };
  }

  // [방화벽 3-1 예외 보호] skepen -> skepe, schepen -> schepe (skeepe/scheepe 금지)
  if (/^(sk|sch)e([ptkmnlrs])en$/i.test(low)) {
    return {
      result: preserveCase(word, low.replace(/^(sk|sch)e([ptkmnlrs])en$/i, '$1e$2e')),
      applied: true,
    };
  }

  // [방화벽 3-2] 개음절 단일 모음(a/o/u/e + 단일 자음 + en) 장모음 이중 표기 복원
  for (const step of OPEN_SYLLABLE_EN_DROP_PIPELINE) {
    if (step.pattern.test(low)) {
      return { result: preserveCase(word, low.replace(step.pattern, step.replace)), applied: true };
    }
  }

  // 폐음절/이중모음/기존 장모음(-houten, -lachen, -vrienden, -hebben 등)은 안전하게 -n 탈락
  if (low.length > 4) {
    return { result: preserveCase(word, low.replace(/en$/i, 'e')), applied: true };
  }

  return { result: word, applied: false };
}

/**
 * [V1.04 핀셋 수정] 네덜란드어 잔여 4단어 TTS 오독 차단 패치
 * - N38 (nl-BE): mèr→maar (M-R 차단), mèt→met (M-T 차단), woo→woor (영어 [wuː] 차단)
 * - N39 (nl-NL): \bsee\b→zee (영어 [siː] 차단)
 */
export function patchDutch4WordBugs(speech: string, block: 'N38' | 'N39'): string {
  let s = speech;
  if (block === 'N38') {
    s = s.replace(/\bmèr\b/gi, (m) => preserveCase(m, 'maar'));
    s = s.replace(/\bmèt\b/gi, (m) => preserveCase(m, 'met'));
    s = s.replace(/\bwoo\b/gi, (m) => preserveCase(m, 'woor'));
  }
  if (block === 'N39') {
    s = s.replace(/\bsee\b/gi, (m) => preserveCase(m, 'zee'));
  }
  return s;
}

/**
 * [5중 TTS 오독 방화벽 — 전역 진입점]
 * displayText를 받아 Edge TTS(nl-BE / nl-NL) 전용 speechText로 안전 변환합니다.
 * - 1중: N38 2~3글자 약어 철자 낭독(E-C-H, M-I-T, M-T, M-R, I-G, M-E-R) 및 good/höbbe/woo 차단
 * - 2중: 이중 악센트(èè -> ee, wèter -> weter) 및 N38 개음절 ao 찢어짐(ao -> oo, wao -> woor) 차단
 * - 3중: N39 영어식 오독(\bsee\b -> zee, skee+C+e -> ske+C+e) 및 개음절 단일 모음(smake -> smaake) 차단
 * - 4중: 2음절 이상 삽입모음 오강세(warreme -> warme, sterreke -> sterke) 안전 복원
 * - 5중: 260자 청크 상향은 splitDutchTextIntoSafeChunks에서 적용
 */
export function sanitizeForDutchTTS(text: string, block: 'N38' | 'N39'): string {
  const tokenized = text.replace(/[\p{L}]+/gu, (tok) => sanitizeDutchWordForTTS(tok, block));
  return patchDutch4WordBugs(tokenized, block);
}

export function sanitizeDutchWordForTTS(token: string, block: 'N38' | 'N39'): string {
  if (!/^[\p{L}]+$/u.test(token)) return token;
  let cur = token;
  let low = cur.toLowerCase();

  // [방화벽 1] N38 림뷔르흐 nl-BE 약어 철자 낭독 차단
  if (block === 'N38') {
    if (low in N38_FIREWALL1_EXACT_MAP) {
      cur = preserveCase(token, N38_FIREWALL1_EXACT_MAP[low]);
      low = cur.toLowerCase();
    } else if (/^[bcdfghjklmnpqrstvwxz]*ood$/i.test(low) && !['brood', 'rood', 'dood', 'nood', 'lood'].includes(low)) {
      cur = preserveCase(token, low.replace(/d$/i, 't'));
      low = cur.toLowerCase();
    } else if (!N38_FIREWALL1_SAFE_CH_WORDS.has(low) && /^[a-zà-ÿ]{1,3}ch$/i.test(low)) {
      cur = preserveCase(token, low.replace(/^([a-zà-ÿ]{1,3})ch$/i, '$1g'));
      low = cur.toLowerCase();
    }
  }

  // [방화벽 2] 이중 악센트(èè) 철자 낭독(K-S) 및 N38 개음절 ao 찢어짐(와오터) 전면 차단
  if (block === 'N39') {
    if (low === 'smèke') {
      cur = preserveCase(token, 'smaake');
      low = cur.toLowerCase();
    } else {
      if (/èè/i.test(low)) {
        cur = preserveCase(token, low.replace(/èè/gi, 'ee'));
        low = cur.toLowerCase();
      }
      if (/è/i.test(low)) {
        cur = preserveCase(token, low.replace(/è/gi, 'e'));
        low = cur.toLowerCase();
      }
    }
  } else {
    // N38: ao -> oo (waoter->wooter, kaos->koos, daor->door, naor->noor, sjtraot->sjtroot, gaon->goon)
    if (/èè/i.test(low)) {
      cur = preserveCase(token, low.replace(/èè/gi, 'ee'));
      low = cur.toLowerCase();
    }
    if (/ao/i.test(low)) {
      cur = preserveCase(token, low.replace(/ao/gi, 'oo'));
      low = cur.toLowerCase();
    }
    // [V1.04 잔여 버그 차단] wao→woo가 영어 [wuː]로 읽히는 오독 방지 → woor
    if (low === 'woo') {
      cur = preserveCase(token, 'woor');
      low = cur.toLowerCase();
    }
  }

  // [방화벽 3] 영어식 오독 차단
  // 3-0) N39 \bsee\b -> zee 예외 보호 (zee→see 무성화 시 영어 [siː] 오독 원천 차단)
  if (block === 'N39' && low === 'see') {
    cur = preserveCase(token, 'zee');
    low = cur.toLowerCase();
  }
  // 3-1) N39 sk + ee + C + e (skeepe -> 스키퍼) 차단 -> ske + C + e (skepe)
  if (block === 'N39' && /^skee([ptkmnlrs]e)$/i.test(low)) {
    cur = preserveCase(token, low.replace(/^skee([ptkmnlrs]e)$/i, 'ske$1'));
    low = cur.toLowerCase();
  }

  // 3-2) 어말 -en 탈락 후 개음절 단일 모음(smake, make, lope, prate, ete) 영어식 오독 차단
  if (low.length >= 4 && !OPEN_VOWEL_WHITELIST.has(low) && !/^ske[ptkmnlrs]e$/i.test(low)) {
    if (/(^|[bcdfghjklmnpqrstvwxz])a([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
      cur = preserveCase(
        token,
        low.replace(/(^|[bcdfghjklmnpqrstvwxz])a([bcdfghjklmnpqrstvwxz])e$/i, '$1aa$2e'),
      );
      low = cur.toLowerCase();
    } else if (/(^|[bcdfghjklmnpqrstvwxz])o([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
      cur = preserveCase(
        token,
        low.replace(/(^|[bcdfghjklmnpqrstvwxz])o([bcdfghjklmnpqrstvwxz])e$/i, '$1oo$2e'),
      );
      low = cur.toLowerCase();
    } else if (/(^|[bcdfghjklmnpqrstvwxz])u([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
      cur = preserveCase(
        token,
        low.replace(/(^|[bcdfghjklmnpqrstvwxz])u([bcdfghjklmnpqrstvwxz])e$/i, '$1uu$2e'),
      );
      low = cur.toLowerCase();
    } else if (/^([bcdfghjklmnpqrstvwxz]*)e([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
      cur = preserveCase(
        token,
        low.replace(/^([bcdfghjklmnpqrstvwxz]*)e([bcdfghjklmnpqrstvwxz])e$/i, '$1ee$2e'),
      );
      low = cur.toLowerCase();
    }
  }

  // [방화벽 4] 2음절 이상 삽입모음 오강세(warreme -> warme, sterreke -> sterke, arreme -> arme) 안전 복원
  if (block === 'N39') {
    if (/^([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+)([rl])\2e([mkpfgn]e[nr]?)$/i.test(low)) {
      cur = preserveCase(
        token,
        low.replace(/^([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+)([rl])\2e([mkpfgn]e[nr]?)$/i, '$1$2$3'),
      );
    } else if (/^([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+[rl])e([mkpfgn]e[nr]?)$/i.test(low)) {
      cur = preserveCase(
        token,
        low.replace(/^([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+[rl])e([mkpfgn]e[nr]?)$/i, '$1$2'),
      );
    }
  }

  return cur;
}

// Legacy compatibility helpers (delegating directly to 5-layer firewall)
export function sanitizeN38LimburgTtsToken(token: string): string {
  return sanitizeDutchWordForTTS(token, 'N38');
}
export function sanitizeN38LimburgTtsText(text: string): string {
  return sanitizeForDutchTTS(text, 'N38');
}
export function sanitizePolysyllabicSvarabhaktiTts(text: string): string {
  return sanitizeForDutchTTS(text, 'N39');
}
export function sanitizeDroppedEnOpenVowelTtsToken(token: string): string {
  return sanitizeDutchWordForTTS(token, 'N39');
}

/**
 * [방화벽 5] N37~N39 네덜란드어 260자 장문 무끊김 청크 분할기:
 * - 260자 미만 단문·복문(200자 내외 쉼표 복문 포함)은 절대 쪼개지 않고 1회 호흡으로 송출
 * - 260자 이상 장문은 문장 종결부호(.!?)를 최우선, 세미콜론/콜론(;)을 차선으로 분할
 * - 240자 이하 구간에서는 쉼표(,) 강제 끊김 원천 차단
 */
export function splitDutchTextIntoSafeChunks(
  rawText: string,
  maxChars = DUTCH_MIN_CHUNK_SPLIT_CHARS,
): string[] {
  const clean = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let buf = '';

  const flushBuf = () => {
    if (buf.trim()) {
      chunks.push(buf.trim());
      buf = '';
    }
  };

  for (const sentence of sentences) {
    if (sentence.length <= maxChars) {
      if (buf && buf.length + 1 + sentence.length > maxChars) {
        flushBuf();
      }
      buf = buf ? `${buf} ${sentence}` : sentence;
      continue;
    }

    flushBuf();
    // 240자 이하에서는 쉼표 강제 분할을 피하고 ; / : 를 우선 분할
    const primaryClauses = sentence.split(/(?<=[;:])\s+/).filter(Boolean);
    let cBuf = '';
    for (const pClause of primaryClauses) {
      const subClauses =
        pClause.length > maxChars
          ? pClause.split(/(?<=,)\s+/).filter(Boolean)
          : [pClause];
      for (const clause of subClauses) {
        if (clause.length <= maxChars) {
          if (cBuf && cBuf.length + 1 + clause.length > maxChars) {
            chunks.push(cBuf.trim());
            cBuf = clause;
          } else {
            cBuf = cBuf ? `${cBuf} ${clause}` : clause;
          }
        } else {
          if (cBuf) {
            chunks.push(cBuf.trim());
            cBuf = '';
          }
          const words = clause.split(/\s+/).filter(Boolean);
          let wBuf = '';
          for (const w of words) {
            if (wBuf && wBuf.length + 1 + w.length > maxChars) {
              chunks.push(wBuf.trim());
              wBuf = w;
            } else {
              wBuf = wBuf ? `${wBuf} ${w}` : w;
            }
          }
          if (wBuf) chunks.push(wBuf.trim());
        }
      }
    }
    if (cBuf) chunks.push(cBuf.trim());
  }

  flushBuf();
  return chunks.length > 0 ? chunks : [clean];
}

// ============================================================================
// N38 림뷔르흐 / N39 북홀란드·자안담 2단 파이프라인(Display ↔ Speech) 컴파일러
// ============================================================================

type DualMapEntry = { display: string; speech: string; category?: string };

/**
 * N38 림뷔르흐 방언★ 2단 파이프라인 컴파일러 (5중 TTS 방화벽 통합)
 */
export function compileN38LimburgInteractive(
  standardText: string,
  flags: LimburgFlags,
): DutchCompileOutput {
  const tokens = standardText.match(/[\p{L}]+|[^\p{L}]+/gu) || [];
  const chips: DutchWordChip[] = [];
  let appliedCount = 0;
  let ttsSanitizedCount = 0;

  const displayTokens: string[] = [];
  const speechTokens: string[] = [];

  const n38LexMap = cfg.blocks.N38.lexical_map as Record<string, DualMapEntry>;

  for (const tok of tokens) {
    if (!/^[\p{L}]+$/u.test(tok)) {
      displayTokens.push(tok);
      speechTokens.push(tok);
      continue;
    }

    let disp = tok;
    let spch = tok;
    const low = tok.toLowerCase();
    const tags: string[] = [];

    const entry = n38LexMap[low];
    let matchedExplicitDual = false;

    if (entry) {
      const isVowelCat = entry.category === 'vowel';
      if ((!isVowelCat && flags.ichLexicon) || (isVowelCat && flags.highlandVowels)) {
        disp = preserveCase(tok, entry.display);
        spch = preserveCase(tok, entry.speech);
        matchedExplicitDual = true;
        tags.push(
          entry.category === 'vowel'
            ? '고지대원순화'
            : entry.category === 'diphthong'
              ? '미이중모음화'
              : entry.category === 'function'
                ? '고빈도기능어'
                : '림뷔르흐어휘',
        );
      }
    }

    // sC -> sjC 구개음화 (이미 sj-로 시작하거나 sch-인 경우 제외)
    if (flags.sjPalatalization && /^s([tplmn])/i.test(disp)) {
      disp = disp.replace(/^(s)([tplmn])/i, '$1j$2');
      spch = spch.replace(/^(s)([tplmn])/i, '$1j$2');
      tags.push('sC→sjC');
    }

    // 어말 -en 탈락 (명시적 사전에서 이미 어말이 완성된 경우 중복 적용 방지)
    if (flags.dropFinalEn && !matchedExplicitDual) {
      const droppedDisp = applySafeFinalEnDrop(disp);
      if (droppedDisp.applied) {
        disp = droppedDisp.result;
        spch = applySafeFinalEnDrop(spch).result;
        tags.push('-en탈락(장모음보호)');
      }
    }

    // [5중 TTS 방화벽 전역 적용] Display는 방언 표기 유지, Speech는 100% TTS 안전화
    const safeSpeech = sanitizeDutchWordForTTS(spch, 'N38');
    const ttsAdjusted = safeSpeech !== disp;
    if (ttsAdjusted) {
      ttsSanitizedCount++;
      tags.push('5중TTS방화벽');
    }

    const changed = disp !== tok;
    if (changed) appliedCount++;

    chips.push({
      original: tok,
      compiled: disp,
      ttsText: safeSpeech,
      changed,
      ttsAdjusted,
      ruleTag: tags.join('·'),
    });
    displayTokens.push(disp);
    speechTokens.push(safeSpeech);
  }

  const displayText = displayTokens.join('');
  const speechText = speechTokens.join('');

  return {
    standardText,
    displayText,
    speechText,
    dialectText: displayText,
    ttsText: speechText,
    appliedCount,
    ttsSanitizedCount,
    chips,
  };
}

/**
 * N39 북홀란드 4대 프리셋 & 자안담 방언(Zaans) 2단 파이프라인 컴파일러 (5중 TTS 방화벽 통합)
 */
export function compileN39NorthHollandInteractive(
  standardText: string,
  flags: NorthHollandFlags,
): DutchCompileOutput {
  const tokens = standardText.match(/[\p{L}]+|[^\p{L}]+/gu) || [];
  const chips: DutchWordChip[] = [];
  let appliedCount = 0;
  let ttsSanitizedCount = 0;

  const displayTokens: string[] = [];
  const speechTokens: string[] = [];

  const aaToEeMap = cfg.blocks.N39.aa_to_ee_map as Record<string, { display: string; speech: string }>;
  const dWeakMap = cfg.blocks.N39.d_weakening_map as Record<string, string>;
  const dimIeMap = cfg.blocks.N39.diminutive_ie_map as Record<string, string>;
  const frisianUiIjMap = cfg.blocks.N39.ui_ij_frisian_map as Record<string, string>;
  const zaansDict = cfg.zaansLexicon as Record<string, string>;

  for (const tok of tokens) {
    if (!/^[\p{L}]+$/u.test(tok)) {
      displayTokens.push(tok);
      speechTokens.push(tok);
      continue;
    }

    let disp = tok;
    let spch = tok;
    const low = tok.toLowerCase();
    const tags: string[] = [];
    let lockedFromEnDrop = false;

    // 1) 서프리슬란트 ui/ij 미이중모음화 (buiten->buute, huis->huus, kijken->kieke)
    if (flags.frisianDiphthongs && low in frisianUiIjMap) {
      const mapped = preserveCase(tok, frisianUiIjMap[low]);
      disp = mapped;
      spch = mapped;
      lockedFromEnDrop = true;
      tags.push('ui/ij기층');
    }

    // 2) 모음 간 -d- 약화 (oude->ouwe, goede->goeie, rode->rooie, koude->kouwe, houden->houwe, rijden->rije)
    if (flags.dWeakeningAndDiminutive && disp.toLowerCase() in dWeakMap) {
      const mapped = preserveCase(tok, dWeakMap[disp.toLowerCase()]);
      disp = mapped;
      spch = mapped;
      lockedFromEnDrop = true;
      tags.push('-d-약화');
    }

    // 3) -ie 축소사 (broodjes->broodjies, koekjes->koekies, huisje->huisie/huusie)
    if (flags.dWeakeningAndDiminutive && disp.toLowerCase() in dimIeMap) {
      let mapped = dimIeMap[disp.toLowerCase()];
      if (flags.frisianDiphthongs && mapped.startsWith('huisi')) {
        mapped = mapped.replace(/^huisi/, 'huusi');
      }
      disp = preserveCase(tok, mapped);
      spch = preserveCase(tok, mapped);
      lockedFromEnDrop = true;
      tags.push('-ie축소사');
    }

    // 4) 자안담(Zaans) 고유 어휘 (allegaar, bar, krasse, skaft, windmoles 등)
    if (flags.zaansDialect && disp.toLowerCase() in zaansDict) {
      const mapped = preserveCase(tok, zaansDict[disp.toLowerCase()]);
      disp = mapped;
      spch = mapped;
      if (/(allegaar|bar|krasse|skaft|skeep|windmole|windmoles|skrijve)$/i.test(mapped)) {
        lockedFromEnDrop = true;
      }
      tags.push('자안담(Zaans)');
    }

    // 5) 장모음 aa -> èè(Display) / ee(Speech) 전설화 (kèès/kees, dèèr/deer, wèter/weter, smèke/smaake)
    if (flags.westFrisianAe && disp.toLowerCase() in aaToEeMap) {
      const dual = aaToEeMap[disp.toLowerCase()];
      disp = preserveCase(tok, dual.display);
      spch = preserveCase(tok, dual.speech);
      lockedFromEnDrop = true;
      tags.push('aa→èè/ee');
    }

    // 6) [방화벽 4] 단음절 어말 자음군 안전 삽입모음 (melk->mellek, kerk->kerrek, warm->warrem / warme 원형 보존)
    if (flags.svarabhaktiAndDropN) {
      const svara = applySafeNorthHollandSvarabhakti(disp);
      if (svara.applied) {
        disp = svara.result;
        spch = applySafeNorthHollandSvarabhakti(spch).result;
        tags.push('단음절삽입모음');
      }
    }

    // 7) sch -> sk 경음화 (school->skool, schijnt->skijnt, schone->skone, schepen->skepen)
    if (flags.schToSk && /^sch/i.test(disp)) {
      disp = disp.replace(/^sch/i, (m) => (m[0] === 'S' ? 'Sk' : 'sk'));
      spch = spch.replace(/^sch/i, (m) => (m[0] === 'S' ? 'Sk' : 'sk'));
      tags.push('sch→sk');
    }

    // 8) 초성 마찰음 무성화 v->f / z->s (반드시 flags.devoiceFricatives === true 일 때만 적용!)
    //    서프리슬란트 시골(devoiceFricatives: false)에서는 Vandaag→Vandeeg(Fandeeg 금지) 엄격 유지
    if (flags.devoiceFricatives) {
      if (/^v(?=[aeiouyèér])/i.test(disp)) {
        disp = disp.replace(/^v/i, (m) => (m === 'V' ? 'F' : 'f'));
        spch = spch.replace(/^v/i, (m) => (m === 'V' ? 'F' : 'f'));
        tags.push('v→f');
      }
      if (/^z(?=[aeiouyèé])/i.test(disp)) {
        disp = disp.replace(/^z/i, (m) => (m === 'Z' ? 'S' : 's'));
        spch = spch.replace(/^z/i, (m) => (m === 'Z' ? 'S' : 's'));
        tags.push('z→s');
      }
      if (disp.toLowerCase() === 'deze') {
        disp = preserveCase(disp, 'dese');
        spch = preserveCase(spch, 'dese');
        tags.push('z→s');
      }
    } else if (low === 'vandaag' && /^f/i.test(disp)) {
      // 무성화 OFF 안전 복원 가드: Vandaag는 절대 Fandeeg/Fandèèg로 변하지 않고 V- 유지
      disp = disp.replace(/^f/i, (m) => (m === 'F' ? 'V' : 'v'));
      spch = spch.replace(/^f/i, (m) => (m === 'F' ? 'V' : 'v'));
    }

    // 9) [방화벽 3] 어말 -en 탈락 + 개음절 장모음 보호 (smaken->smaake, praten->praate, eten->eete, skepen->skepe)
    if (flags.svarabhaktiAndDropN && !lockedFromEnDrop) {
      const droppedDisp = applySafeFinalEnDrop(disp);
      if (droppedDisp.applied) {
        disp = droppedDisp.result;
        spch = applySafeFinalEnDrop(spch).result;
        tags.push('-en탈락(장모음보호)');
      }
    }

    // [5중 TTS 방화벽 전역 적용] Display는 정통 방언 표기 유지, Speech는 100% TTS 안전화
    const safeSpeech = sanitizeDutchWordForTTS(spch, 'N39');
    const ttsAdjusted = safeSpeech !== disp;
    if (ttsAdjusted) {
      ttsSanitizedCount++;
      tags.push('5중TTS방화벽');
    }

    const changed = disp !== tok;
    if (changed) appliedCount++;

    chips.push({
      original: tok,
      compiled: disp,
      ttsText: safeSpeech,
      changed,
      ttsAdjusted,
      ruleTag: tags.join('·'),
    });
    displayTokens.push(disp);
    speechTokens.push(safeSpeech);
  }

  const displayText = displayTokens.join('');
  const speechText = speechTokens.join('');

  return {
    standardText,
    displayText,
    speechText,
    dialectText: displayText,
    ttsText: speechText,
    appliedCount,
    ttsSanitizedCount,
    chips,
  };
}
