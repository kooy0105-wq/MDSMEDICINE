import cfg from './dutch_dialects_config_v104.json';

export const DUTCH_DIALECTS_CONFIG = cfg;
export const DUTCH_MIN_CHUNK_SPLIT_CHARS = cfg.chunkConfig.minChunkSplitChars; // 160

export interface LimburgFlags {
  sjPalatalization: boolean; // st/sp/sm/sl -> sjt/sjp/sjm/sjl
  ichLexicon: boolean;       // ik->ich, brood->broed, bakkerij->bekkerie
  highlandVowels: boolean;   // aa->ao, warme->wèrme
  dropFinalEn: boolean;      // -en -> -e
}

export interface NorthHollandFlags {
  devoiceFricatives: boolean;   // v->f, z->s
  schToSk: boolean;             // sch -> sk
  westFrisianAe: boolean;       // aa -> èè (smaken->smèke, water->wèter)
  svarabhaktiAndDropN: boolean; // warme->warreme, -en -> -e
}

export type LimburgPresetId = 'standard_limburg' | 'highland_enhanced' | 'maastricht_max';
export type NorthHollandPresetId = 'west_frisian_rural' | 'amsterdam_coastal' | 'seawall_max';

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

export const NORTH_HOLLAND_PRESETS: Record<
  NorthHollandPresetId,
  { id: NorthHollandPresetId; labelKo: string; flags: NorthHollandFlags }
> = {
  west_frisian_rural: {
    id: 'west_frisian_rural',
    labelKo: '서프리슬란트 시골',
    flags: {
      devoiceFricatives: false,
      schToSk: true,
      westFrisianAe: true,
      svarabhaktiAndDropN: true,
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
  compiled: string;
  changed: boolean;
  ruleTag?: string;
}

export interface DutchCompileOutput {
  standardText: string;
  dialectText: string;
  ttsText: string;
  appliedCount: number;
  chips: DutchWordChip[];
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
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
 * N38 림뷔르흐 방언★ 인터랙티브 컴파일러 (4대 매핑 버튼 실시간 반영)
 */
export function compileN38LimburgInteractive(
  standardText: string,
  flags: LimburgFlags
): DutchCompileOutput {
  const tokens = standardText.match(/[\p{L}]+|[^\p{L}]+/gu) || [];
  const chips: DutchWordChip[] = [];
  let appliedCount = 0;

  const outTokens = tokens.map((tok) => {
    if (!/^[\p{L}]+$/u.test(tok)) return tok;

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

    if (flags.dropFinalEn && cur.length > 4 && /[bcdfghjklmnpqrstvwxz]en$/i.test(cur)) {
      cur = cur.replace(/en$/i, 'e');
      tags.push('-en탈락');
    }

    const changed = cur !== tok;
    if (changed) appliedCount++;
    chips.push({ original: tok, compiled: cur, changed, ruleTag: tags.join('·') });
    return cur;
  });

  const dialectText = outTokens.join('');
  return {
    standardText,
    dialectText,
    ttsText: dialectText,
    appliedCount,
    chips,
  };
}

/**
 * N39 북홀란드 방언★ 인터랙티브 컴파일러 (4대 매핑 버튼 실시간 반영 · goed->goud 영구 제거)
 */
export function compileN39NorthHollandInteractive(
  standardText: string,
  flags: NorthHollandFlags
): DutchCompileOutput {
  const tokens = standardText.match(/[\p{L}]+|[^\p{L}]+/gu) || [];
  const chips: DutchWordChip[] = [];
  let appliedCount = 0;

  const outTokens = tokens.map((tok) => {
    if (!/^[\p{L}]+$/u.test(tok)) return tok;

    let cur = tok;
    const low = tok.toLowerCase();
    const tags: string[] = [];

    if (flags.westFrisianAe && low in cfg.northHollandFrisianMap) {
      cur = preserveCase(tok, (cfg.northHollandFrisianMap as Record<string, string>)[low]);
      tags.push('aa→èè');
    }

    if (flags.svarabhaktiAndDropN && cur.toLowerCase() in cfg.northHollandSvarabhaktiMap) {
      cur = preserveCase(tok, (cfg.northHollandSvarabhaktiMap as Record<string, string>)[cur.toLowerCase()]);
      tags.push('삽입모음');
    }

    if (flags.schToSk && /^sch/i.test(cur)) {
      cur = cur.replace(/^sch/i, (m) => (m[0] === 'S' ? 'Sk' : 'sk'));
      tags.push('sch→sk');
    }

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

    if (flags.svarabhaktiAndDropN && cur.length > 4 && /[bcdfghjklmnpqrstvwxz]en$/i.test(cur)) {
      cur = cur.replace(/en$/i, 'e');
      tags.push('-en탈락');
    }

    const changed = cur !== tok;
    if (changed) appliedCount++;
    chips.push({ original: tok, compiled: cur, changed, ruleTag: tags.join('·') });
    return cur;
  });

  const dialectText = outTokens.join('');
  return {
    standardText,
    dialectText,
    ttsText: dialectText,
    appliedCount,
    chips,
  };
}
