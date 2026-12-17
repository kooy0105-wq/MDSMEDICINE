import cfg from './dutch_dialects_config_v104.json';

export const DUTCH_DIALECTS_CONFIG = cfg;
export const DUTCH_MIN_CHUNK_SPLIT_CHARS = cfg.chunkConfig.minChunkSplitChars; // 160

export interface LimburgFlags {
  sjPalatalization: boolean; // st/sp/sm/sl -> sjt/sjp/sjm/sjl
  ichLexicon: boolean;       // ik->ich, brood->broed, bakkerij->bekkerie
  highlandVowels: boolean;   // aa->ao, warme->wèrme
  dropFinalEn: boolean;      // -en -> -e (with global long-vowel doubling protection)
}

export interface NorthHollandFlags {
  devoiceFricatives: boolean;   // v->f, z->s
  schToSk: boolean;             // sch -> sk
  westFrisianAe: boolean;       // aa -> èè/ee (smaken->smèke, water->wèter, kaas->kees/kèès)
  svarabhaktiAndDropN: boolean; // monosyllabic melk->mellek/werk->werrek + safe -en -> -e
  zaansDialect?: boolean;       // 자안담(Zaans / Zaanstreek) 고유 어휘·음운 층위 활성화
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
    { word: 'kees', tts: 'kees', meaningKo: '치즈 (kaas)', note: '자안담 특유의 장모음 aa → ee 상승·전설화' },
    { word: 'mellek', tts: 'mellek', meaningKo: '우유 (melk)', note: '단음절 어말 자음군(lk) 안전 삽입모음 적용' },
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
 * N39 북홀란드 프리셋 4종 공식 순서:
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
  { id: NorthHollandPresetId; labelKo: string; subLabel?: string; flags: NorthHollandFlags }
> = {
  west_frisian_rural: {
    id: 'west_frisian_rural',
    labelKo: '서프리슬란트 시골',
    flags: {
      devoiceFricatives: false,
      schToSk: true,
      westFrisianAe: true,
      svarabhaktiAndDropN: true,
      zaansDialect: false,
    },
  },
  amsterdam_coastal: {
    id: 'amsterdam_coastal',
    labelKo: '암스테르담 해안 ★',
    flags: {
      devoiceFricatives: true,
      schToSk: true,
      westFrisianAe: false,
      svarabhaktiAndDropN: true,
      zaansDialect: false,
    },
  },
  zaandam_zaans: {
    id: 'zaandam_zaans',
    labelKo: '자안담 방언',
    subLabel: 'Zaans · Zaanstreek',
    flags: {
      devoiceFricatives: true,
      schToSk: true,
      westFrisianAe: true,
      svarabhaktiAndDropN: true,
      zaansDialect: true,
    },
  },
  seawall_max: {
    id: 'seawall_max',
    labelKo: '🔥 북홀란드 방파제 극강',
    flags: {
      devoiceFricatives: true,
      schToSk: true,
      westFrisianAe: true,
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
  compiled: string; // 화면 표시용 방언 표기 (Display)
  ttsText: string;  // 3대 TTS 버그 차단 안전화 문자열 (Speech)
  changed: boolean;
  ttsAdjusted: boolean;
  ruleTag?: string;
}

export interface DutchCompileOutput {
  standardText: string;
  dialectText: string;
  ttsText: string;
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
// 전역 TTS 발음 버그 3종 차단 파이프라인 (Global Dutch TTS Sanitizer v2.0.0)
// ============================================================================

const N38_TTS_EXCEPTIONS: Record<string, string> = {
  ech: 'echt',
  good: 'goot',
};

const N38_STANDARD_SHORT_CH_SAFE = new Set(['toch', 'noch', 'doch']);

/**
 * [버그 수정 1 — N38 림뷔르흐 nl-BE 전역 차단]
 * 어말 -t 탈락으로 생성된 3~4글자 -ch 단어(ech, nach, lich 등)가 nl-BE에서
 * 알파벳 철자(E-C-H)로 낭독되는 문제와 영어 철자 충돌(good)을 모든 단어에 대해 일괄 보정합니다.
 * - Display(화면 표시): 방언 표기 유지 (ech, nach, lich, good)
 * - Speech(TTS 전송): ech→echt, good→goot, \b([a-zà-ÿ]{1,3})ch\b → $1g
 */
export function sanitizeN38LimburgTtsToken(token: string): string {
  if (!/^[\p{L}]+$/u.test(token)) return token;
  const low = token.toLowerCase();

  // 1) 명시적 예외 보정 (ech -> echt, good -> goot)
  if (low in N38_TTS_EXCEPTIONS) {
    return preserveCase(token, N38_TTS_EXCEPTIONS[low]);
  }

  // 2) 영어 단어 충돌 가능성이 있는 oo+d 형태 안전화 (표준 brood 외 오독 방지)
  if (/^[bcdfghjklmnpqrstvwxz]*ood$/i.test(low) && low !== 'brood' && low !== 'rood' && low !== 'dood' && low !== 'nood' && low !== 'lood') {
    return preserveCase(token, low.replace(/d$/i, 't'));
  }

  // 3) 전역 정규식: \b([a-zà-ÿ]{1,3})ch\b -> $1g (약어 철자 낭독 E-C-H 원천 차단)
  if (!N38_STANDARD_SHORT_CH_SAFE.has(low) && /^[a-zà-ÿ]{1,3}ch$/i.test(low)) {
    const safe = low.replace(/^([a-zà-ÿ]{1,3})ch$/i, '$1g');
    return preserveCase(token, safe);
  }

  return token;
}

export function sanitizeN38LimburgTtsText(text: string): string {
  return text.replace(/[\p{L}]+/gu, (word) => sanitizeN38LimburgTtsToken(word));
}

/**
 * [버그 수정 2 — N39 북홀란드 nl-NL 전역 차단]
 * 삽입모음(Svarabhakti)은 반드시 단음절 어말 자음군
 * (\b([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+[rl])([mkpfgn])\b)에만 엄격 적용합니다.
 * - 단음절 예: melk→mellek, werk→werrek, warm→warrem, arm→arrem, dorp→dorrep
 * - 다음절어(warme, arme, werken, armen 등 -e/-en/-er 모음 어미 결합형)는
 *   열린 음절 오강세(wa-RÉÉ-me)가 발생하지 않도록 원형 보존!
 */
const SINGLE_SHORT_VOWEL_LIQUID_CLUSTER =
  /^([bcdfghjklmnpqrstvwxz]*)([aeiou])([rl])([mkpfgn])$/i;
const GENERAL_MONOSYLLABIC_LIQUID_CLUSTER =
  /^([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+[rl])([mkpfgn])$/i;

export function applySafeNorthHollandSvarabhakti(word: string): {
  result: string;
  applied: boolean;
} {
  if (!/^[\p{L}]+$/u.test(word)) return { result: word, applied: false };
  const low = word.toLowerCase();

  // 명시적 단음절 사전 우선 조회 (전부 단음절 어말 자음군만 수록)
  const dict = cfg.northHollandSvarabhaktiMap as Record<string, string>;
  if (low in dict) {
    return { result: preserveCase(word, dict[low]), applied: true };
  }

  // 모음 핵이 2개 이상인 다음절어(warme, arme, werken, helpen 등)는 절대 삽입모음 미적용
  const vowelClusters = low.match(/[aeiouyà-ÿ]+/gi);
  if (!vowelClusters || vowelClusters.length !== 1) {
    return { result: word, applied: false };
  }

  // 단모음 1글자 + r/l + [mkpfgn] 단음절 어말 자음군: 앞 음절을 닫힌 음절로 유지 (melk -> mellek)
  const shortMatch = low.match(SINGLE_SHORT_VOWEL_LIQUID_CLUSTER);
  if (shortMatch) {
    const [, onset, vowel, liquid, coda] = shortMatch;
    return {
      result: preserveCase(word, `${onset}${vowel}${liquid}${liquid}e${coda}`),
      applied: true,
    };
  }

  // 일반 단음절 어말 자음군 (\b([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+[rl])([mkpfgn])\b -> $1e$2)
  const genMatch = low.match(GENERAL_MONOSYLLABIC_LIQUID_CLUSTER);
  if (genMatch) {
    const [, stem, coda] = genMatch;
    return {
      result: preserveCase(word, `${stem}e${coda}`),
      applied: true,
    };
  }

  return { result: word, applied: false };
}

/**
 * 외부 입력/레거시 문자열에 이미 잘못 삽입된 다음절 삽입모음(warreme, arreme 등)을
 * TTS 송출 직전에 닫힌 음절 슈와(warremme)로 일괄 교정하는 2차 안전망입니다.
 */
export function sanitizePolysyllabicSvarabhaktiTts(text: string): string {
  return text.replace(
    /\b([bcdfghjklmnpqrstvwxz]*[aeiouyà-ÿ]+)(rr|ll)e([mkpfgn])(e[nr]?)\b/gi,
    (_m, head: string, liq: string, coda: string, ending: string) =>
      `${head}${liq}e${coda}${coda}${ending}`,
  );
}

/**
 * [버그 수정 3 — N38 / N39 공통 전역 차단]
 * 어말 -en 탈락 시 개음절 단일 모음(a/o/u/e + 단일 자음 + en)이 영어식 이중모음([eɪ] 등)으로
 * 오독되는 현상(smake → 스메이커, make → 메이크, lope → 로프)을 모든 단어에서 원천 차단합니다.
 * - a+C+en → aa+C+e (smaken→smaake, maken→maake, praten→praate, sjmaken→sjmaake)
 * - o+C+en → oo+C+e (lopen→loope, kopen→koope, komen→koome)
 * - u+C+en → uu+C+e (sturen→stuure, duren→duure)
 * - e+C+en → ee+C+e (eten→eete, geven→geeve, spreken→spreeke)
 */
const OPEN_SYLLABLE_EN_DROP_PIPELINE: Array<{ pattern: RegExp; replace: string }> = [
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])a([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1aa$2e' },
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])o([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1oo$2e' },
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])u([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1uu$2e' },
  { pattern: /(^|[bcdfghjklmnpqrstvwxz])e([bcdfghjklmnpqrstvwxz])en$/i, replace: '$1ee$2e' },
];

export function applySafeFinalEnDrop(word: string): { result: string; applied: boolean } {
  if (!/^[\p{L}]+$/u.test(word)) return { result: word, applied: false };
  if (word.length < 4 || !/[bcdfghjklmnpqrstvwxz]en$/i.test(word)) {
    return { result: word, applied: false };
  }

  const low = word.toLowerCase();

  // 단음절 기능어/명사(ben, een, hen, men, pen, ten, zen, den) 보호
  if (low.length <= 3) return { result: word, applied: false };

  // 1) 개음절 장모음(a/o/u/e + 단일 자음 + en) 이중 표기 복원 파이프라인 일괄 적용
  for (const step of OPEN_SYLLABLE_EN_DROP_PIPELINE) {
    if (step.pattern.test(low)) {
      const restored = low.replace(step.pattern, step.replace);
      return { result: preserveCase(word, restored), applied: true };
    }
  }

  // 2) 폐음절/이중모음/장모음 기표기(-kken, -bben, -rken, -ijken, -rijven 등)는 안전하게 -n만 탈락
  if (low.length > 4) {
    return { result: preserveCase(word, low.replace(/en$/i, 'e')), applied: true };
  }

  return { result: word, applied: false };
}

/**
 * 이미 어말 -n이 탈락된 채 들어온 개음절 장모음(smake, make, lope, kome, prate, ete 등)을
 * TTS 송출 전 장모음 이중 표기로 자동 복원하는 전역 안전망입니다.
 */
const ALREADY_DROPPED_OPEN_VOWEL_SAFE_LIST = new Set([
  'deze', 'dese', 'onze', 'onse', 'hele', 'vele', 'ene', 'tweede', 'derde', 'vierde',
  'warme', 'verse', 'ferse', 'krasse', 'grote', 'kleine', 'nieuwe', 'oude', 'goede',
  'lange', 'korte', 'hoge', 'lage', 'volle', 'lege', 'natte', 'droge', 'hete', 'koude',
  'zoete', 'zure', 'witte', 'zwarte', 'rode', 'groene', 'blauwe', 'gele', 'grijze',
  'bruine', 'dikke', 'dunne', 'snelle', 'trage', 'jonge', 'vrije', 'blije', 'mooie',
  'schone', 'skone', 'schoone', 'dure', 'zware', 'lichte', 'sterke', 'zwakke',
  'zachte', 'harde', 'diepe', 'brede', 'smalle', 'rechte', 'kromme', 'open', 'dichte',
  'alle', 'elke', 'iedere', 'welke', 'zulke', 'enige', 'sommige', 'weinig', 'beide',
  'andere', 'eigen', 'zelfde', 'volgende', 'vorige', 'eerste', 'laatste', 'beste',
  'wèrme', 'vèrse', 'smèke', 'wèter', 'kalle', 'hebbe', 'windmole',
]);

export function sanitizeDroppedEnOpenVowelTtsToken(token: string): string {
  if (!/^[\p{L}]+$/u.test(token)) return token;
  const low = token.toLowerCase();
  if (low.length < 4 || ALREADY_DROPPED_OPEN_VOWEL_SAFE_LIST.has(low)) return token;

  // smake/make/lope/kome/prate/ete 등 단일 개음절 장모음 + 단일 자음 + e 패턴 보정
  if (/(^|[bcdfghjklmnpqrstvwxz])a([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
    return preserveCase(token, low.replace(/(^|[bcdfghjklmnpqrstvwxz])a([bcdfghjklmnpqrstvwxz])e$/i, '$1aa$2e'));
  }
  if (/(^|[bcdfghjklmnpqrstvwxz])o([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
    return preserveCase(token, low.replace(/(^|[bcdfghjklmnpqrstvwxz])o([bcdfghjklmnpqrstvwxz])e$/i, '$1oo$2e'));
  }
  if (/(^|[bcdfghjklmnpqrstvwxz])u([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
    return preserveCase(token, low.replace(/(^|[bcdfghjklmnpqrstvwxz])u([bcdfghjklmnpqrstvwxz])e$/i, '$1uu$2e'));
  }
  if (/^([bcdfghjklmnpqrstvwxz]*)e([bcdfghjklmnpqrstvwxz])e$/i.test(low)) {
    // 2음절 단모음 동사(ete, geve, leze, neme, wete, leve)만 안전 복원
    return preserveCase(token, low.replace(/^([bcdfghjklmnpqrstvwxz]*)e([bcdfghjklmnpqrstvwxz])e$/i, '$1ee$2e'));
  }
  return token;
}

/**
 * N37~N39 네덜란드어 고아 청크 방지 분할기:
 * - 160자 미만 단문은 절대 중간에 쪼개지 않고 단일 청크로 송출 (bakkerij/echt 끊김 0%)
 * - 160자 이상 장문은 문장 종결부호(.!?)를 최우선으로 분할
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
    const clauses = sentence.split(/(?<=[,;:])\s+/).filter(Boolean);
    let cBuf = '';
    for (const clause of clauses) {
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
    if (cBuf) chunks.push(cBuf.trim());
  }

  flushBuf();
  return chunks.length > 0 ? chunks : [clean];
}

/**
 * N38 림뷔르흐 방언★ 인터랙티브 컴파일러 (전 단어 TTS 안전화 파이프라인 v2.0.0 통합)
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

  for (const tok of tokens) {
    if (!/^[\p{L}]+$/u.test(tok)) {
      displayTokens.push(tok);
      speechTokens.push(tok);
      continue;
    }

    let cur = tok;
    const low = tok.toLowerCase();
    const tags: string[] = [];

    if (flags.ichLexicon && low in cfg.limburgLexicon) {
      cur = preserveCase(tok, (cfg.limburgLexicon as Record<string, string>)[low]);
      tags.push('어휘');
    }

    if (flags.highlandVowels && cur.toLowerCase() in cfg.limburgVowelMap) {
      cur = preserveCase(tok, (cfg.limburgVowelMap as Record<string, string>)[cur.toLowerCase()]);
      tags.push('고지대모음');
    }

    if (flags.sjPalatalization && /^s([tplmn])/i.test(cur)) {
      cur = cur.replace(/^(s)([tplmn])/i, '$1j$2');
      tags.push('sj구개음');
    }

    if (flags.dropFinalEn) {
      const dropped = applySafeFinalEnDrop(cur);
      if (dropped.applied) {
        cur = dropped.result;
        tags.push('-en탈락(장모음보호)');
      }
    }

    // TTS 전송용(Speech) 전역 버그 차단: 약어 철자 낭독(E-C-H) + 영어 충돌(good→goot) 차단
    const ttsWord = sanitizeN38LimburgTtsToken(cur);
    const ttsAdjusted = ttsWord !== cur;
    if (ttsAdjusted) {
      ttsSanitizedCount++;
      tags.push('TTS안전보정');
    }

    const changed = cur !== tok;
    if (changed) appliedCount++;

    chips.push({
      original: tok,
      compiled: cur,
      ttsText: ttsWord,
      changed,
      ttsAdjusted,
      ruleTag: tags.join('·'),
    });
    displayTokens.push(cur);
    speechTokens.push(ttsWord);
  }

  const dialectText = displayTokens.join('');
  const ttsText = speechTokens.join('');

  return {
    standardText,
    dialectText,
    ttsText,
    appliedCount,
    ttsSanitizedCount,
    chips,
  };
}

/**
 * N39 북홀란드 방언★ & 자안담 방언(Zaans) 통합 인터랙티브 컴파일러
 * (전 단어 삽입모음 단음절 경계 제한 + 개음절 장모음 이중 표기 복원 v2.0.0 통합)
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

  const zaansDict = cfg.zaansLexicon as Record<string, string>;
  const frisianDict = cfg.northHollandFrisianMap as Record<string, string>;

  for (const tok of tokens) {
    if (!/^[\p{L}]+$/u.test(tok)) {
      displayTokens.push(tok);
      speechTokens.push(tok);
      continue;
    }

    let cur = tok;
    const low = tok.toLowerCase();
    const tags: string[] = [];

    // 1) 자안담 방언(Zaans / Zaanstreek) 전용 고유 어휘·모음층 최우선 적용
    if (flags.zaansDialect && low in zaansDict) {
      cur = preserveCase(tok, zaansDict[low]);
      tags.push('자안담(Zaans)');
    }

    // 2) 서프리슬란트 기층 aa → èè / ee 전설화
    if (flags.westFrisianAe && cur.toLowerCase() in frisianDict) {
      cur = preserveCase(tok, frisianDict[cur.toLowerCase()]);
      tags.push('aa→èè');
    }

    // 3) [버그 수정 2] 삽입모음(Svarabhakti): 단음절 어말 자음군에만 엄격 적용 (warme→warreme 원천 차단)
    if (flags.svarabhaktiAndDropN) {
      const svara = applySafeNorthHollandSvarabhakti(cur);
      if (svara.applied) {
        cur = svara.result;
        tags.push('단음절삽입모음');
      }
    }

    // 4) 북홀란드·자안담 sch → sk 경음화
    if (flags.schToSk && /^sch/i.test(cur)) {
      cur = cur.replace(/^sch/i, (m) => (m[0] === 'S' ? 'Sk' : 'sk'));
      tags.push('sch→sk');
    }

    // 5) 암스테르담·자안담 초성 마찰음 무성화 (v→f, z→s)
    if (flags.devoiceFricatives) {
      if (/^v(?=[aeiouyèé])/i.test(cur)) {
        cur = cur.replace(/^v/i, (m) => (m === 'V' ? 'F' : 'f'));
        tags.push('v→f');
      }
      if (/^z(?=[aeiouyèé])/i.test(cur)) {
        cur = cur.replace(/^z/i, (m) => (m === 'Z' ? 'S' : 's'));
        tags.push('z→s');
      }
      if (cur.toLowerCase() === 'deze') {
        cur = preserveCase(cur, 'dese');
        tags.push('z→s');
      }
    }

    // 6) [버그 수정 3] 어말 -en 탈락 + 개음절 장모음 이중 표기 복원 (smaken→smaake, lopen→loope)
    if (flags.svarabhaktiAndDropN) {
      const dropped = applySafeFinalEnDrop(cur);
      if (dropped.applied) {
        cur = dropped.result;
        tags.push('-en탈락(장모음보호)');
      }
    }

    // TTS 전송용(Speech) 2차 전역 안전망: 다음절 삽입모음 오강세 및 누락 개음절 장모음 차단
    let ttsWord = sanitizePolysyllabicSvarabhaktiTts(cur);
    ttsWord = sanitizeDroppedEnOpenVowelTtsToken(ttsWord);

    const ttsAdjusted = ttsWord !== cur;
    if (ttsAdjusted) {
      ttsSanitizedCount++;
      tags.push('TTS안전보정');
    }

    const changed = cur !== tok;
    if (changed) appliedCount++;

    chips.push({
      original: tok,
      compiled: cur,
      ttsText: ttsWord,
      changed,
      ttsAdjusted,
      ruleTag: tags.join('·'),
    });
    displayTokens.push(cur);
    speechTokens.push(ttsWord);
  }

  const dialectText = displayTokens.join('');
  const ttsText = speechTokens.join('');

  return {
    standardText,
    dialectText,
    ttsText,
    appliedCount,
    ttsSanitizedCount,
    chips,
  };
}
