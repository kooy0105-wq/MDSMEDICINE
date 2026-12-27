// MDSMEDICINE · 쥐룡기어 V1.04 — 핀란드(G02/N42) · 폴란드(G04/G05/G06/G07) · 포모르(N43) 7대 사투리 인터랙티브 컴파일러
// - N38/N39 네덜란드식 5단 사투리 패널 구조(프리셋 3종 · 규칙 토글 4종 · ①표준어/②방언 Display/③TTS Speech · 1:1 단어 칩)와 100% 직결
// - 🔒 G09(B07) 상트페테르부르크 사투리와 N43 포모르 사투리는 100% 독립 격리!

import specRaw from './expanded_dialect_panels_v104.json';
import {
  assertPurePolishGoralUi,
  compilePodhaleGoralSentence,
} from '../goral/podhaleGoralCompiler';

export type ExpandedDialectEngineId = 'B02' | 'N42' | 'B04' | 'B05' | 'N01' | 'N02' | 'N43';

export interface ExpandedDialectFlags {
  rule1: boolean;
  rule2: boolean;
  rule3: boolean;
  rule4: boolean;
}

export type ExpandedDialectFlagsMap = Record<ExpandedDialectEngineId, ExpandedDialectFlags>;

export interface ExpandedDialectPresetSpec {
  id: 'basic' | 'enhanced' | 'max';
  label: string;
  toggles: [boolean, boolean, boolean, boolean];
}

export interface ExpandedDialectToggleSpec {
  key: keyof ExpandedDialectFlags;
  label: string;
  color: string;
}

export interface ExpandedDialectPanelSpec {
  blockId: string;
  engineId: ExpandedDialectEngineId;
  standardRefId: string;
  standardRefLabel: string;
  flag: string;
  langAttr: string;
  ttsLangAttr: string;
  name: string;
  shortTitle: string;
  subtitle: string;
  familyLabel: string;
  voice: string;
  secondaryVoice: string;
  primaryGenderLabel: string;
  secondaryGenderLabel: string;
  baseRate: number;
  presets: ExpandedDialectPresetSpec[];
  toggles: ExpandedDialectToggleSpec[];
}

export interface ExpandedDialectWordChip {
  original: string;
  compiled: string;
  ttsText: string;
  changed: boolean;
  ttsAdjusted: boolean;
  ruleTag: string;
  coachTip: string;
}

export interface ExpandedDialectCompileOutput {
  engineId: ExpandedDialectEngineId;
  standardText: string;
  displayText: string;
  speechText: string;
  effectiveRate: number;
  appliedCount: number;
  ttsAdjustedCount: number;
  chips: ExpandedDialectWordChip[];
}

export const EXPANDED_DIALECT_PANELS_SPEC = specRaw;

const SPEC_BY_ENGINE_ID: Record<ExpandedDialectEngineId, ExpandedDialectPanelSpec> =
  Object.fromEntries(
    (specRaw.expanded_dialect_panels as ExpandedDialectPanelSpec[]).map((p) => [p.engineId, p]),
  ) as Record<ExpandedDialectEngineId, ExpandedDialectPanelSpec>;

export const EXPANDED_DIALECT_ENGINE_IDS: readonly ExpandedDialectEngineId[] = [
  'B02',
  'N42',
  'B04',
  'B05',
  'N01',
  'N02',
  'N43',
];

export function isExpandedDialectEngineId(id: string): id is ExpandedDialectEngineId {
  return (EXPANDED_DIALECT_ENGINE_IDS as readonly string[]).includes(id);
}

export function getExpandedDialectPanelSpec(
  engineId: ExpandedDialectEngineId,
): ExpandedDialectPanelSpec {
  return SPEC_BY_ENGINE_ID[engineId];
}

export function createDefaultExpandedDialectFlagsMap(): ExpandedDialectFlagsMap {
  return {
    B02: { rule1: true, rule2: true, rule3: true, rule4: true },
    N42: { rule1: true, rule2: true, rule3: true, rule4: true },
    B04: { rule1: true, rule2: true, rule3: true, rule4: true },
    B05: { rule1: true, rule2: true, rule3: true, rule4: true },
    N01: { rule1: true, rule2: true, rule3: true, rule4: true },
    N02: { rule1: true, rule2: true, rule3: true, rule4: true },
    N43: { rule1: true, rule2: true, rule3: true, rule4: true },
  };
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isAllUpper =
    orig.length > 1 && orig === orig.toUpperCase() && orig !== orig.toLowerCase();
  if (isAllUpper) return next.toUpperCase();
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

function isWordToken(tok: string): boolean {
  return /^[\p{L}]+$/u.test(tok);
}

// ── 1. G02 (B02) 페래포흐욜라 사투리 (핀란드 북부) ────────────────────────────
const B02_MEDIAL_H_LEX: Record<string, string> = {
  saunaan: 'saunhaan',
  metsään: 'methän',
  leipomoon: 'leipomhon',
  tänään: 'tänhän',
  menee: 'menhee',
  tulee: 'tulhee',
  sanoo: 'sanhoo',
  sisäänkäynnin: 'sisähäkäynnin',
  kotiin: 'kothiin',
  veteen: 'vetheen',
};

const B02_FINAL_DROP_LEX: Record<string, string> = {
  tässä: 'täsä',
  missä: 'misä',
  leipomossa: 'leipomosa',
  kanssa: 'kans',
  nyt: 'ny',
  paljon: 'paljo',
  mutta: 'mut',
  että: 'et',
};

const B02_DIPHTHONG_D_LEX: Record<string, string> = {
  todella: 'toella',
  meidän: 'meän',
  edessä: 'eessä',
  sydän: 'syän',
  tehdä: 'tehä',
  nähdä: 'nähä',
  veden: 'veen',
  uuden: 'uuen',
  tuoreet: 'tuareet',
  tuore: 'tuare',
  pieni: 'piäni',
  vielä: 'viälä',
  hieno: 'hiäno',
  nuori: 'nuari',
  juon: 'juan',
  siellä: 'siälä',
};

const B02_NORTH_LEX: Record<string, string> = {
  minä: 'mie',
  sinä: 'sie',
  minun: 'mun',
  sinun: 'sun',
  hyvää: 'hyvvää',
  hyviltä: 'hyvältä',
  maistuvat: 'maistuu',
  täällä: 'täälä',
};

function compileB02Word(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let cur = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  if (flags.rule4 && low in B02_NORTH_LEX) {
    cur = preserveCase(tok, B02_NORTH_LEX[low]);
    tags.push('북부고유어');
  }
  if (flags.rule3 && cur.toLowerCase() in B02_DIPHTHONG_D_LEX) {
    cur = preserveCase(tok, B02_DIPHTHONG_D_LEX[cur.toLowerCase()]);
    tags.push('이중모음/d탈락');
  }
  if (flags.rule1) {
    const cLow = cur.toLowerCase();
    if (cLow in B02_MEDIAL_H_LEX) {
      cur = preserveCase(tok, B02_MEDIAL_H_LEX[cLow]);
      tags.push('어중h삽입');
    } else if (/^[a-zäö]{2,}[bcdfghjklmnpqrstvwxz]([aäoö])\1n$/i.test(cLow)) {
      cur = preserveCase(
        tok,
        cLow.replace(/^([a-zäö]{2,}[bcdfghjklmnpqrstvwxz])([aäoö])\2n$/i, '$1h$2$2n'),
      );
      tags.push('어중h삽입');
    }
  }
  if (flags.rule2) {
    const cLow = cur.toLowerCase();
    if (cLow in B02_FINAL_DROP_LEX) {
      cur = preserveCase(tok, B02_FINAL_DROP_LEX[cLow]);
      tags.push('어말탈락');
    } else if (/^[a-zäö]{3,}ss([aä])$/i.test(cLow)) {
      cur = preserveCase(tok, cLow.replace(/ss([aä])$/i, 's$1'));
      tags.push('어말탈락');
    }
  }

  const changed = cur !== tok;
  const coachTip = !changed
    ? '표준 핀란드어 형태를 유지하며 라플란드 북부의 차분한 저속(0.92x) 억양으로 발화합니다.'
    : tags.includes('어중h삽입')
      ? '페래포흐욜라 핵심 특징인 입격·어중 h 음위전환(saunaan→saunhaan, metsään→methän, menee→menhee)이 반영되었습니다.'
      : tags.includes('이중모음/d탈락')
        ? '북부 핀란드어 특유의 이중모음 열림(tuore→tuare, pieni→piäni) 및 어중 d 탈락(todella→toella, meidän→meän)이 적용되었습니다.'
        : tags.includes('어말탈락')
          ? '내격 -ssa/-ssä 단축(-sa/-sä) 및 어말 모음·자음 탈락(kanssa→kans, nyt→ny)으로 생생한 북부 구어 리듬을 구현했습니다.'
          : '라플란드·토르니오 북부 고유 대명사·구어 어휘(mie/sie/mun/hyvvää)로 치환되었습니다.';

  return {
    original: tok,
    compiled: cur,
    ttsText: cur,
    changed,
    ttsAdjusted: false,
    ruleTag: tags.join('·'),
    coachTip,
  };
}

// ── 2. N42 핀란드 사보 사투리 (Savolaismurteet) ──────────────────────────────
const N42_SVARA_LEX: Record<string, string> = {
  ilma: 'ilima',
  kylmä: 'kylymä',
  jalka: 'jalaka',
  silmä: 'silimä',
  vanha: 'vanaha',
  paljon: 'palijo',
  kalja: 'kalija',
  neljä: 'nelijä',
};

const N42_GEM_LEX: Record<string, string> = {
  puhua: 'puhhuu',
  hyvä: 'hyvvää',
  hyvää: 'hyvvää',
  tulee: 'tullee',
  menee: 'mennee',
  sanoo: 'sannoo',
  tekee: 'tekkee',
  näkee: 'näkkee',
  kiva: 'kivvaa',
};

const N42_WEAK_LEX: Record<string, string> = {
  minä: 'miä',
  sinä: 'siä',
  me: 'myö',
  te: 'työ',
  he: 'hyö',
  minun: 'miun',
  sinun: 'siun',
  minulle: 'miulle',
  sinulle: 'siulle',
  tämä: 'tää',
  vesi: 'ves',
  mutta: 'mut',
  että: 'et',
  kanssa: 'kans',
  nyt: 'nytten',
  todella: 'toella',
  veden: 'veen',
  meidän: 'meijän',
  tehdä: 'tehä',
  nähdä: 'nähä',
  sydän: 'syän',
};

const N42_DIPH_LEX: Record<string, string> = {
  maa: 'moa',
  pää: 'peä',
  tuo: 'tua',
  nuo: 'nua',
  työ: 'tyä',
  yö: 'yä',
  tie: 'tiä',
  täällä: 'teällä',
};

function compileN42Word(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let cur = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  if (flags.rule4 && low in N42_WEAK_LEX) {
    cur = preserveCase(tok, N42_WEAK_LEX[low]);
    tags.push('t→0약화·사보대명사');
  }
  if (flags.rule2) {
    const cLow = cur.toLowerCase();
    if (cLow in N42_SVARA_LEX) {
      cur = preserveCase(tok, N42_SVARA_LEX[cLow]);
      tags.push('삽입모음');
    } else if (/([aou])lk/i.test(cLow)) {
      cur = preserveCase(tok, cLow.replace(/([aou])lk/gi, '$1l$1k'));
      tags.push('삽입모음');
    } else if (/([äöy])lm/i.test(cLow)) {
      cur = preserveCase(tok, cLow.replace(/([äöy])lm/gi, '$1l$1m'));
      tags.push('삽입모음');
    }
  }
  if (flags.rule3) {
    const cLow = cur.toLowerCase();
    if (cLow in N42_GEM_LEX) {
      cur = preserveCase(tok, N42_GEM_LEX[cLow]);
      tags.push('자음중복(geminaatio)');
    } else if (/^[a-zäö]?[aeiouyäö]([klmnpstv])([aäoöeiu])\2$/i.test(cLow)) {
      cur = preserveCase(
        tok,
        cLow.replace(/^([a-zäö]?[aeiouyäö])([klmnpstv])([aäoöeiu])\3$/i, '$1$2$2$3$3'),
      );
      tags.push('자음중복(geminaatio)');
    }
  }
  if (flags.rule1) {
    const cLow = cur.toLowerCase();
    if (cLow in N42_DIPH_LEX) {
      cur = preserveCase(tok, N42_DIPH_LEX[cLow]);
      tags.push('aa→oa/ää→eä');
    } else if (/(aa|ää|uo|yö)/i.test(cLow)) {
      const shifted = cLow
        .replace(/aa/g, 'oa')
        .replace(/ää/g, 'eä')
        .replace(/uo/g, 'ua')
        .replace(/yö/g, 'yä');
      if (shifted !== cLow) {
        cur = preserveCase(tok, shifted);
        tags.push('aa→oa/ää→eä');
      }
    }
  }

  const changed = cur !== tok;
  const coachTip = !changed
    ? '사보 방언에서도 원형을 유지하되 쿠오피오 호수 지방 특유의 유연하고 느긋한 0.95x 리듬으로 발화합니다.'
    : tags.includes('aa→oa/ää→eä')
      ? '사보 방언의 대표 표지인 장모음 이중모음화(aa→oa, ää→eä, uo→ua, yö→yä)가 적용되었습니다.'
      : tags.includes('삽입모음')
        ? '동부 핀란드어 특유의 유음 자음군 삽입모음(Svarabhakti: ilma→ilima, kylmä→kylymä, jalka→jalaka)이 발동했습니다.'
        : tags.includes('자음중복(geminaatio)')
          ? '강세 단모음 뒤 장모음 앞 자음이 겹쳐지는 사보 일반 중복(yleisgeminaatio: puhua→puhhuu, tulee→tullee)이 적용되었습니다.'
          : '어중 치음(d/t) 약화 및 사보 고유 인칭대명사(miä/siä/myö/työ/hyö)로 치환되었습니다.';

  return {
    original: tok,
    compiled: cur,
    ttsText: cur,
    changed,
    ttsAdjusted: false,
    ruleTag: tags.join('·'),
    coachTip,
  };
}

// ── 3. G04 (B04) 비엘코폴스카 사투리 (폴란드 서부 · 포즈난) ──────────────────
const B04_LEX: Record<string, string> = {
  teraz: 'tera',
  bardzo: 'fest',
  wszystko: 'wszytko',
  tylko: 'ino',
  ziemniaki: 'pyry',
  chleb: 'chlyb',
  ciepły: 'cieplutki',
  świeże: 'świeżutkie',
  dzisiaj: 'dzisiej',
  tutaj: 'tukej',
  szybko: 'gibko',
  pieniądze: 'bejmy',
  buty: 'laczki',
  dobrze: 'dobrze',
  woda: 'wuoda',
  okno: 'uokno',
};

function compileB04Word(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let cur = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  if (flags.rule2) {
    if (low in B04_LEX && B04_LEX[low] !== low) {
      cur = preserveCase(tok, B04_LEX[low]);
      tags.push('포즈난어휘·이중모음');
    } else {
      let w = low;
      if (/ej$/i.test(w) && w.length >= 4) {
        w = w.replace(/ej$/i, 'yj');
        tags.push('ej→yj');
      } else if (/^o(?=[bcdfghjklłmnprsśtwzźż])/i.test(w) && w.length >= 3) {
        w = w.replace(/^o/i, 'uo');
        tags.push('o→uo');
      }
      if (w !== low) cur = preserveCase(tok, w);
    }
  }

  if (flags.rule3) {
    const cLow = cur.toLowerCase();
    if (/ą$/i.test(cLow) && cLow.length >= 3) {
      cur = preserveCase(tok, cLow.replace(/ą$/i, 'om'));
      tags.push('어말ą→om');
    } else if (/ę$/i.test(cLow) && cLow.length >= 4) {
      cur = preserveCase(tok, cLow.replace(/ę$/i, 'e'));
      tags.push('어말ę→e');
    }
  }

  const changed = cur !== tok;
  const coachTip = !changed
    ? '표준 폴란드어 철자를 유지하며 포즈난 특유의 명쾌하고 경쾌한 서부 억양으로 발화합니다.'
    : tags.includes('어말ą→om') || tags.includes('어말ę→e')
      ? '비엘코폴스카 구어 핵심인 어말 비모음 분해(ą→om, ę→e)가 적용되어 포즈난 현지 발음에 근접합니다.'
      : '포즈난·비엘코폴스카 고유 어휘(tera/fest/ino/pyry/chlyb) 및 ej→yj / 어두 o→uo 이중모음화가 반영되었습니다.';

  return {
    original: tok,
    compiled: cur,
    ttsText: cur,
    changed,
    ttsAdjusted: false,
    ruleTag: tags.join('·'),
    coachTip,
  };
}

// ── 4. G05 (B05) 폴란드 구랄 사투리 (Gwara podhalańska) ──────────────────────
const B05_LEX: Record<string, string> = {
  bardzo: 'barz',
  tutaj: 'haw',
  wszystko: 'syćko',
  teraz: 'teroz',
  przecież: 'dyć',
  dzisiaj: 'dzisio',
  chleb: 'chlyb',
  dobrze: 'dobze',
  tak: 'ino',
  tylko: 'ino',
  gdzie: 'ka',
  jest: 'je',
  woda: 'woda',
};

function sanitizeGoralSpeechToken(word: string): string {
  return word
    .replace(/^desc$/i, (m) => preserveCase(m, 'dysc'))
    .replace(/^barsc$/i, (m) => preserveCase(m, 'borsc'))
    .replace(/^barscz$/i, (m) => preserveCase(m, 'borsc'));
}

function compileB05Word(
  tok: string,
  flags: ExpandedDialectFlags,
  goralBaseMap: Map<string, { tts: string; tip: string }>,
): ExpandedDialectWordChip {
  let disp = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  // 4) 구랄 고유어
  if (flags.rule4 && low in B05_LEX && B05_LEX[low] !== low) {
    disp = preserveCase(tok, B05_LEX[low]);
    tags.push('구랄고유어');
  }

  // 1) 마주레니예 (sz/cz/ż/dż -> s/c/z/dz)
  if (flags.rule1) {
    const before = disp;
    disp = disp
      .replace(/dż/gi, (m) => preserveCase(m, 'dz'))
      .replace(/cz/gi, (m) => preserveCase(m, 'c'))
      .replace(/sz/gi, (m) => preserveCase(m, 's'))
      .replace(/ż/gi, (m) => preserveCase(m, 'z'));
    if (disp !== before) tags.push('마주레니예');
  }

  // 3) 어말 ch -> k
  if (flags.rule3 && disp.length >= 3 && /ch$/i.test(disp)) {
    disp = disp.replace(/ch$/i, (m) => (m[0] === 'C' ? 'K' : 'k'));
    tags.push('어말ch→k');
  }

  disp = assertPurePolishGoralUi(disp);

  // 2) 첫음절 강세 고정 (sk-SK P2G 매핑 연동)
  const baseInfo = goralBaseMap.get(low);
  let speech = sanitizeGoralSpeechToken(disp);
  if (flags.rule2 && baseInfo) {
    // 첫음절 강세 모드 ON일 때 sk-SK 오독 방지 P2G 적용 (토글 OFF 시에는 disp를 sk-safe 정규화)
    if (flags.rule1 && flags.rule3 && flags.rule4) {
      speech = baseInfo.tts;
    } else {
      speech = sanitizeGoralSpeechToken(
        disp
          .replace(/ł/g, 'l')
          .replace(/Ł/g, 'L')
          .replace(/ą/g, 'om')
          .replace(/ę/g, 'e')
          .replace(/ć/g, 'č')
          .replace(/ś/g, 'š')
          .replace(/ź/g, 'ž')
          .replace(/ń/g, 'ň')
          .replace(/ó/g, 'u'),
      );
    }
    tags.push('첫음절강세');
  }

  const changed = disp !== tok;
  const ttsAdjusted = speech !== disp;
  const coachTip =
    baseInfo?.tip && flags.rule2
      ? baseInfo.tip
      : tags.includes('마주레니예')
        ? '타트라 산악 구랄 방언의 핵심 마주레니예(sz/cz/ż→s/c/z)가 적용되어 치찰음이 맑고 날카롭게 발음됩니다.'
        : tags.includes('어말ch→k')
          ? '포드할레 특유의 어말 마찰음 폐쇄화(-ch→-k: na nogach→na nogak, tych→tyk)가 반영되었습니다.'
          : tags.includes('구랄고유어')
            ? '자코파네·포드할레 산악 고유 어휘(hej, dyć, syćko, haw, barz)로 변환되었습니다.'
            : '포드할레 산악 방언 특유의 첫음절 강세(sk-SK P2G)로 또렷하게 발화합니다.';

  return {
    original: tok,
    compiled: disp,
    ttsText: speech,
    changed,
    ttsAdjusted,
    ruleTag: tags.join('·'),
    coachTip,
  };
}

// ── 5. G06 (N01) 폴란드 실레시아 사투리 (Ślōnsko godka) ──────────────────────
const N01_LEX: Record<string, string> = {
  mówić: 'godać',
  mówi: 'godo',
  rozmawiać: 'godać',
  tutaj: 'tukej',
  teraz: 'tero',
  bardzo: 'fest',
  chleb: 'chlyb',
  wszystko: 'wszyjsko',
  dzisiaj: 'dzisiej',
  tak: 'jo',
  nie: 'niy',
  jest: 'je',
  dobrze: 'dobrze',
  tylko: 'ino',
  woda: 'wōda',
  dom: 'dōm',
  rano: 'ranō',
};

function compileN01Word(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let disp = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  if (flags.rule2) {
    if (low in N01_LEX && N01_LEX[low] !== low) {
      disp = preserveCase(tok, N01_LEX[low]);
      tags.push('실레시아어휘·ō폐음화');
    } else {
      let w = low;
      if (/^o(?=[bcdfghjklłmnprsśtwzźż])/i.test(w) && w.length >= 3) {
        w = w.replace(/^o/i, 'ło');
        tags.push('어두o→ło');
      }
      if (/ó/i.test(w)) {
        w = w.replace(/ó/gi, 'u');
        tags.push('ó→u');
      }
      if (/o(?=[mnrł])$/i.test(w) || /o(?=[mn][a-ząćęłńóśźż]*$)/i.test(w)) {
        w = w.replace(/o(?=[mnrł])/i, 'ō');
        tags.push('o→ō폐음화');
      }
      if (w !== low) disp = preserveCase(tok, w);
    }
  }

  if (flags.rule3) {
    const cLow = disp.toLowerCase();
    if (/ą$/i.test(cLow) && cLow.length >= 3) {
      disp = preserveCase(tok, cLow.replace(/ą$/i, 'ōm'));
      tags.push('어말ą→ōm');
    } else if (/ę$/i.test(cLow) && cLow.length >= 4) {
      disp = preserveCase(tok, cLow.replace(/ę$/i, 'a'));
      tags.push('어말ę→a');
    }
  }

  // TTS 보호막: 화면 Display에는 정통 실레시아 ō 유지, pl-PL Edge TTS Speech에서는 ō→o 치환으로 오독 차단
  const speech = disp.replace(/ō/g, 'o').replace(/Ō/g, 'O');
  const ttsAdjusted = speech !== disp;
  if (ttsAdjusted) tags.push('TTS보호(ō→o)');

  const changed = disp !== tok;
  const coachTip = !changed
    ? '표준 철자를 유지하며 카토비체 실레시아 특유의 묵직하고 중후한 저속(0.88x) 호흡으로 발화합니다.'
    : ttsAdjusted
      ? `화면 표기(Display)에는 실레시아 정서법 ō(${disp})를 살리되, pl-PL TTS 오독 방지를 위해 Speech에서는 o(${speech})로 안전 전송합니다.`
      : tags.includes('어말ę→a') || tags.includes('어말ą→ōm')
        ? '실레시아어(Ślōnsko godka)의 대표 어말 비모음 변화(ę→a, ą→ōm)가 적용되었습니다.'
        : '카토비체·상실레시아 고유 어휘(godać/fest/jo/niy) 및 o→ō / ó→u 폐음화가 반영되었습니다.';

  return {
    original: tok,
    compiled: disp,
    ttsText: speech,
    changed,
    ttsAdjusted,
    ruleTag: tags.join('·'),
    coachTip,
  };
}

// ── 6. G07 (N02) 폴란드 쿠야비 사투리 (Gwara kujawska) ───────────────────────
const N02_LEX: Record<string, string> = {
  teraz: 'teroz',
  dzisiaj: 'dzisiej',
  bardzo: 'fest',
  tutaj: 'tuw',
  wszystko: 'wszytko',
  chleb: 'chlyb',
  okno: 'łokno',
  ojciec: 'łojciec',
  on: 'łon',
  ona: 'łona',
  one: 'łone',
  od: 'łod',
  woda: 'włuda',
  kawa: 'kawa',
};

function compileN02Word(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let cur = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  if (flags.rule2) {
    if (low in N02_LEX && N02_LEX[low] !== low) {
      cur = preserveCase(tok, N02_LEX[low]);
      tags.push('복합o→łu/ło');
    } else {
      let w = low;
      if (/^o(?=[bcdfghjklłmnprsśtwzźż])/i.test(w) && w.length >= 2) {
        w = w.replace(/^o/i, 'łu');
        tags.push('복합o→łu');
      } else if (/ie(?=[bcdfghjklłmnprsśtwzźż])/i.test(w) && w.length >= 4) {
        w = w.replace(/ie/i, 'iy');
        tags.push('ie→iy');
      }
      if (w !== low) cur = preserveCase(tok, w);
    }
  }

  if (flags.rule3) {
    const cLow = cur.toLowerCase();
    if (/ą$/i.test(cLow) && cLow.length >= 3) {
      cur = preserveCase(tok, cLow.replace(/ą$/i, 'om'));
      tags.push('비모음ą→om');
    } else if (/ę$/i.test(cLow) && cLow.length >= 4) {
      cur = preserveCase(tok, cLow.replace(/ę$/i, 'em'));
      tags.push('비모음ę→em');
    }
  }

  const changed = cur !== tok;
  const coachTip = !changed
    ? '표준 철자를 유지하며 토룬·비드고슈치 쿠야비 중부 특유의 구수한 0.94x 억양으로 발화합니다.'
    : tags.includes('비모음ą→om') || tags.includes('비모음ę→em')
      ? '쿠야비 중부 방언의 비모음 비자음화(ą→om, ę→em)가 적용되었습니다.'
      : '쿠야비 방언의 상징인 어두·복합 순음화(o→łu/ło: łokno, łon, włuda) 및 ie→iy 폐모음화가 반영되었습니다.';

  return {
    original: tok,
    compiled: cur,
    ttsText: cur,
    changed,
    ttsAdjusted: false,
    ruleTag: tags.join('·'),
    coachTip,
  };
}

// ── 7. N43 러시아 북부 포모르 사투리 (Поморская говоря) — G09(B07)와 100% 독립 ─
const N43_POMOR_LEX: Record<string, string> = {
  что: 'што',
  чтобы: 'штобы',
  где: 'де',
  когда: 'когды',
  тогда: 'тогды',
  сюда: 'сюды',
  туда: 'туды',
  очень: 'баско',
  красиво: 'баско',
  хорошо: 'ладно',
  говорить: 'баять',
  разговаривать: 'баять',
  сейчас: 'нынце',
  теперь: 'нынце',
  вечер: 'вецер',
  чай: 'цай',
  человек: 'целовек',
  чистый: 'цистый',
  море: 'морё',
  ветер: 'погодьё',
  холодно: 'студёно',
};

const RU_VOWELS = /[аеёиоуыэюя]/gi;

/**
 * N43 포모르 전용 완전 오까니예(Оканье) TTS 유도 분절기 (G09 SPb와 완전 별도 구현)
 * 2음절 이상 러시아어 단어의 첫 비강세 о 음절 뒤에 가벼운 하이픈을 넣어 ru-RU의 아까니예([а])를 억제하고 또렷한 [о] 발음을 유도합니다.
 */
function applyPomorFullOkanyeSpeech(word: string): { speech: string; applied: boolean } {
  const low = word.toLowerCase();
  const vowels = low.match(RU_VOWELS) ?? [];
  if (vowels.length < 2 || !low.includes('о')) {
    return { speech: word, applied: false };
  }
  // 어두/첫음절 о 또는 자음+о 뒤에 아직 모음이 더 남아있을 때 경량 분절 (хо-рошо, во-да, по-года, мо-локо)
  const m = word.match(/^([бвгджзйклмнпрстфхцчшщъь]*[Оо])([бвгджзйклмнпрстфхцчшщ]+[аеёиоуыэюя].*)$/i);
  if (m && m[1].length >= 1 && m[2].length >= 2) {
    return { speech: `${m[1]}-${m[2]}`, applied: true };
  }
  return { speech: word, applied: false };
}

function compileN43Word(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let disp = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  // 4) 북부 고유어 (што/баско/баять/ладно/нынце/морё)
  if (flags.rule4 && low in N43_POMOR_LEX) {
    disp = preserveCase(tok, N43_POMOR_LEX[low]);
    tags.push('북부고유어');
  }

  // 3) 생격 어미 -ого → -ово, -его → -ево
  if (flags.rule3) {
    const cLow = disp.toLowerCase();
    if (/ого$/i.test(cLow) && cLow.length >= 5) {
      disp = preserveCase(tok, cLow.replace(/ого$/i, 'ово'));
      tags.push('-ого→-ово');
    } else if (/его$/i.test(cLow) && cLow.length >= 5) {
      disp = preserveCase(tok, cLow.replace(/его$/i, 'ево'));
      tags.push('-его→-ево');
    }
  }

  // 2) 초까니예 (ч → ц)
  if (flags.rule2 && /ч/i.test(disp)) {
    const next = disp.replace(/ч/g, 'ц').replace(/Ч/g, 'Ц');
    if (next !== disp) {
      disp = next;
      tags.push('초까니예(ч→ц)');
    }
  }

  // 1) 완전 오까니예 (о → о 보존: Display는 정통 키릴 유지, Speech는 경량 하이픈 분절)
  let speech = disp;
  if (flags.rule1) {
    const ok = applyPomorFullOkanyeSpeech(disp);
    if (ok.applied) {
      speech = ok.speech;
      tags.push('완전오까니예(о→о)');
    }
  }

  const changed = disp !== tok;
  const ttsAdjusted = speech !== disp;
  const coachTip = !changed && !ttsAdjusted
    ? '표준 철자를 유지하며 백해·아르한겔스크 북부 포모르 특유의 맑고 또렷한 0.95x 억양으로 발화합니다.'
    : tags.includes('초까니예(ч→ц)')
      ? '러시아 북부 백해 포모르 방언의 상징인 초까니예(Цоканье: ч→ц, чай→цай, вечер→вецер)가 적용되었습니다.'
      : tags.includes('완전오까니예(о→о)')
        ? `화면에는 정통 표기(${disp})를 유지하되, TTS Speech(${speech})에서 비강세 о가 모스크바식 [а]로 무너지지 않고 백해 북부식 [о]로 또렷하게 울리도록 유도합니다.`
        : tags.includes('-ого→-ово') || tags.includes('-его→-ево')
          ? '북부 포모르 구어의 생격 어미(-ого→-ово, -его→-ево) 발음 표기가 반영되었습니다.'
          : '아르한겔스크·백해 해안 고유 포모르 어휘(што, баско, баять, ладно, нынце, студёно)로 변환되었습니다.';

  return {
    original: tok,
    compiled: disp,
    ttsText: speech,
    changed,
    ttsAdjusted,
    ruleTag: tags.join('·'),
    coachTip,
  };
}

function prependOpenerIfNeeded(
  opener: string,
  displayText: string,
  speechText: string,
): { displayText: string; speechText: string; added: boolean } {
  const cleanD = displayText.trim();
  const cleanS = speechText.trim();
  if (!cleanD) return { displayText: cleanD, speechText: cleanS, added: false };
  const wordCount = cleanD.split(/\s+/).filter(Boolean).length;
  const openerHead = opener.replace(/[,!\s]+$/, '').toLowerCase();
  if (wordCount < 2 || cleanD.toLowerCase().startsWith(openerHead)) {
    return { displayText: cleanD, speechText: cleanS, added: false };
  }
  const lowerFirst = (s: string) =>
    s.length > 1 && s[0] === s[0].toUpperCase() && s[0] !== s[0].toLowerCase()
      ? s[0].toLowerCase() + s.slice(1)
      : s;
  return {
    displayText: `${opener} ${lowerFirst(cleanD)}`,
    speechText: `${opener} ${lowerFirst(cleanS)}`,
    added: true,
  };
}

/**
 * [V1.04 통합 진입점] 7개 확장 사투리 블록(G02/N42/G04/G05/G06/G07/N43) 인터랙티브 2단 컴파일러
 */
export function compileExpandedDialectInteractive(
  engineId: ExpandedDialectEngineId,
  standardText: string,
  flags: ExpandedDialectFlags,
): ExpandedDialectCompileOutput {
  const cleanStandard = (standardText || '').trim();
  const spec = getExpandedDialectPanelSpec(engineId);

  if (!cleanStandard) {
    return {
      engineId,
      standardText: '',
      displayText: '',
      speechText: '',
      effectiveRate: spec.baseRate,
      appliedCount: 0,
      ttsAdjustedCount: 0,
      chips: [],
    };
  }

  // B05(G05) 구랄: 기존 7중 보호막 포드할레 컴파일러 단어별 sk-SK P2G 맵을 사전 확보
  const goralBaseMap = new Map<string, { tts: string; tip: string }>();
  if (engineId === 'B05') {
    const goralPacket = compilePodhaleGoralSentence(cleanStandard);
    const stdWords = cleanStandard.match(/[\p{L}]+/gu) ?? [];
    goralPacket.wordBreakdowns.forEach((wb, idx) => {
      const key = (stdWords[idx] ?? wb.uiWord).toLowerCase();
      goralBaseMap.set(key, { tts: wb.ttsP2gWord, tip: wb.nativeCoachTip });
    });
  }

  const tokens = cleanStandard.match(/[\p{L}]+|[^\p{L}]+/gu) ?? [];
  const chips: ExpandedDialectWordChip[] = [];
  const dispParts: string[] = [];
  const speechParts: string[] = [];
  let appliedCount = 0;
  let ttsAdjustedCount = 0;

  for (const tok of tokens) {
    if (!isWordToken(tok)) {
      dispParts.push(tok);
      speechParts.push(tok);
      continue;
    }

    let chip: ExpandedDialectWordChip;
    switch (engineId) {
      case 'B02':
        chip = compileB02Word(tok, flags);
        break;
      case 'N42':
        chip = compileN42Word(tok, flags);
        break;
      case 'B04':
        chip = compileB04Word(tok, flags);
        break;
      case 'B05':
        chip = compileB05Word(tok, flags, goralBaseMap);
        break;
      case 'N01':
        chip = compileN01Word(tok, flags);
        break;
      case 'N02':
        chip = compileN02Word(tok, flags);
        break;
      case 'N43':
        chip = compileN43Word(tok, flags);
        break;
    }

    if (chip.changed) appliedCount++;
    if (chip.ttsAdjusted) ttsAdjustedCount++;
    chips.push(chip);
    dispParts.push(chip.compiled);
    speechParts.push(chip.ttsText);
  }

  let displayText = dispParts.join('').replace(/\s+/g, ' ').trim();
  let speechText = speechParts.join('').replace(/\s+/g, ' ').trim();

  // 문두 고유 감탄사 / 도입어 토글 반영
  if (engineId === 'B04' && flags.rule1) {
    const p = prependOpenerIfNeeded('Tej,', displayText, speechText);
    displayText = p.displayText;
    speechText = p.speechText;
    if (p.added) appliedCount++;
  } else if (engineId === 'B05' && flags.rule4) {
    const p = prependOpenerIfNeeded('Hej,', displayText, speechText);
    displayText = p.displayText;
    speechText = p.speechText;
    if (p.added) appliedCount++;
  } else if (engineId === 'N01' && flags.rule1) {
    const p = prependOpenerIfNeeded('Słuchej,', displayText, speechText);
    displayText = p.displayText;
    speechText = p.speechText;
    if (p.added) appliedCount++;
  } else if (engineId === 'N02' && flags.rule1) {
    const p = prependOpenerIfNeeded('Łoj,', displayText, speechText);
    displayText = p.displayText;
    speechText = p.speechText;
    if (p.added) appliedCount++;
  }

  // 실레시아(N01) 중후 저속(0.88x) ON 시 쉼표 휴지 강화, 포모르(N43) 완전 오까니예 ON 시 호흡 정리
  if (engineId === 'N01' && flags.rule4) {
    speechText = speechText.replace(/,\s*/g, '. ');
  }
  if (engineId === 'N43' && flags.rule1) {
    speechText = speechText.replace(/,\s*/g, '. ');
  }

  // 억양 속도 토글 연동
  let effectiveRate = spec.baseRate;
  if (engineId === 'B04') effectiveRate = flags.rule4 ? 1.05 : 1.0;
  if (engineId === 'N01') effectiveRate = flags.rule4 ? 0.88 : 0.96;
  if (engineId === 'N02') effectiveRate = flags.rule4 ? 0.94 : 1.0;

  return {
    engineId,
    standardText: cleanStandard,
    displayText,
    speechText,
    effectiveRate,
    appliedCount,
    ttsAdjustedCount,
    chips,
  };
}
