// MDSMEDICINE · 쥐룡기어 V1.05 — 핀란드(G02 Perho+🌲사보통합) · 폴란드(G04 비엘코+🌾쿠야비통합 / G05 구랄 / G06 실레시아) · 서프리슬란트(FY) · 포모르(N42) 6대 사투리 인터랙티브 컴파일러
// - N38/N39 네덜란드식 5단 사투리 패널 구조(프리셋 3종 · 규칙 토글 4종 · ①대조원문/②방언 Display/③TTS Speech · 1:1 단어 칩)와 100% 직결
// - G02(B02) 패레포흐욜라(Perho) 패널 내부에 `🌲 사보사투리 ON/OFF` 토글 통합 (OFF: Perho 0.92x ↔ ON: Savolaismurteet 0.95x)
// - G04(B04) 비엘코폴스카 패널 내부에 `🌾 쿠야비사투리 ON/OFF` 토글 통합 (OFF: Marek 1.05x Tej! ↔ ON: Zofia 0.94x Łoj!)
// - FY 서프리슬란트어(Frysk · fy ↔ nl-NL 6대 치환 · Maarten/Fenna 0.95x) 신설
// - 🔒 G09(B07) 상트페테르부르크 사투리와 N42(engineId: N43) 포모르 사투리는 100% 독립 격리!

import specRaw from './expanded_dialect_panels_v104.json';
import {
  assertPurePolishGoralUi,
  compilePodhaleGoralSentence,
} from '../goral/podhaleGoralCompiler';
import {
  analyzeFryskWordForCoach,
  compileFryskHybridSentence,
  deriveFryskPresetFromFlags,
  FRYSK_DEFAULT_RATE,
  FRYSK_PRIMARY_VOICE,
  FRYSK_SECONDARY_VOICE,
  type FryskNuancePreset,
} from '../dutch/fryskDialectEngine';
import {
  derivePomorTierFromFlags,
  getPomorVoiceConfigForEngine,
  POMOR_BG_BORISLAV_VOICE,
  POMOR_BG_KALINA_VOICE,
  POMOR_TIER_SYNTH_PARAMS,
  POMOR_UK_OSTAP_VOICE,
  POMOR_UK_POLINA_VOICE,
  resolvePomorEngine,
  transformPomorOkanyeStressedV105,
  type PomorEngine,
  type PomorTier,
} from './pomorOkanyeSynthEngine';

export type ExpandedDialectEngineId = 'B02' | 'B04' | 'B05' | 'N01' | 'FY' | 'N43';

export type ExpandedDialectRuleKey = 'rule1' | 'rule2' | 'rule3' | 'rule4';

export interface ExpandedDialectFlags {
  rule1: boolean;
  rule2: boolean;
  rule3: boolean;
  rule4: boolean;
  /** G02(B02) 패레포흐욜라(Perho) 전용 — 🌲 사보사투리 ON/OFF (기본값 OFF) */
  savoMode?: boolean;
  /** G04(B04) 비엘코폴스카 전용 — 🌾 쿠야비사투리 ON/OFF (기본값 OFF) */
  kuyaviaMode?: boolean;
  /** N42(N43) 포모르 전용 — 3종 음성 엔진 ('uk' | 'bg' | 'ru', 기본 'uk') */
  pomorEngine?: PomorEngine;
  /** N42(N43) 포모르 전용 — ❄️ 완전 오까니예 (uk-UA Ostap/Polina 정밀 매핑) ON/OFF (기본값 ON) */
  pomorPureOkanyeEnabled?: boolean;
  /** N42(N43) 포모르 전용 — 🎛️ 신떼사이즈 ON/OFF (기본값 OFF) */
  pomorSynthEnabled?: boolean;
  /** N42(N43) 포모르 전용 — ⚡ 매핑강세강화 (о→о́) ON/OFF (기본값 ON) */
  pomorForcedStressEnabled?: boolean;
  /** N42(N43) 포모르 전용 — 3단계 강도 ('basic' | 'enhanced' | 'ultra') */
  pomorTier?: PomorTier;
  /** N42(N43) 포모르 bg-BG 전용 — 형용사 어말 -ий 강세 쏠림 완화 (-ий → -и, 기본값 ON) */
  pomorBgSoftenAdjEnding?: boolean;
}

export type ExpandedDialectFlagsMap = Record<ExpandedDialectEngineId, ExpandedDialectFlags>;

export interface ExpandedDialectPresetSpec {
  id: 'basic' | 'enhanced' | 'max';
  label: string;
  toggles: [boolean, boolean, boolean, boolean];
}

export interface ExpandedDialectToggleSpec {
  key: ExpandedDialectRuleKey;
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
  savoRate?: number;
  kuyaviaRate?: number;
  kuyaviaVoice?: string;
  kuyaviaSecondaryVoice?: string;
  kuyaviaPrimaryGenderLabel?: string;
  kuyaviaSecondaryGenderLabel?: string;
  presets: ExpandedDialectPresetSpec[];
  toggles: ExpandedDialectToggleSpec[];
  savoPresets?: ExpandedDialectPresetSpec[];
  savoToggles?: ExpandedDialectToggleSpec[];
  kuyaviaPresets?: ExpandedDialectPresetSpec[];
  kuyaviaToggles?: ExpandedDialectToggleSpec[];
}

export interface ExpandedDialectWordChip {
  original: string;
  compiled: string;
  ttsText: string;
  changed: boolean;
  ttsAdjusted: boolean;
  ruleTag: string;
  coachTip: string;
  /** FY(서프리슬란트어) 5,000단어 뉘앙스 사전 원형·1~3순위 메타데이터 */
  nlOrigin?: string;
  allNuances?: string[];
  selectedNuanceIndex?: number;
  nuanceMatched?: boolean;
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
  savoModeActive?: boolean;
  kuyaviaModeActive?: boolean;
  fryskNuancePreset?: FryskNuancePreset;
  fryskNuanceMatchedCount?: number;
  fryskNuanceUpgradedCount?: number;
  effectiveVoiceOverride?: {
    primary: string;
    secondary: string;
  };
  /** N42(N43) 포모르 전용 메타데이터 */
  pomorEngine?: PomorEngine;
  pomorTier?: PomorTier;
  pomorPureOkanyeActive?: boolean;
  pomorSynthActive?: boolean;
  pomorForcedStressActive?: boolean;
  pomorPitch?: number;
  pomorSynthRate?: number;
}

export const EXPANDED_DIALECT_PANELS_SPEC = specRaw;

const SPEC_BY_ENGINE_ID: Record<ExpandedDialectEngineId, ExpandedDialectPanelSpec> =
  Object.fromEntries(
    (specRaw.expanded_dialect_panels as ExpandedDialectPanelSpec[]).map((p) => [p.engineId, p]),
  ) as Record<ExpandedDialectEngineId, ExpandedDialectPanelSpec>;

export const EXPANDED_DIALECT_ENGINE_IDS: readonly ExpandedDialectEngineId[] = [
  'B02',
  'B04',
  'B05',
  'N01',
  'FY',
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
    B02: { rule1: true, rule2: true, rule3: true, rule4: true, savoMode: false },
    B04: { rule1: true, rule2: true, rule3: true, rule4: true, kuyaviaMode: false },
    B05: { rule1: true, rule2: true, rule3: true, rule4: true },
    N01: { rule1: true, rule2: true, rule3: true, rule4: true },
    FY: { rule1: true, rule2: true, rule3: true, rule4: false },
    N43: {
      rule1: true,
      rule2: true,
      rule3: true,
      rule4: false,
      pomorEngine: 'uk',
      pomorPureOkanyeEnabled: true,
      pomorSynthEnabled: false,
      pomorForcedStressEnabled: true,
      pomorTier: 'enhanced',
    },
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

// ── 1A. G02 (B02) 페래포흐욜라 / 패레호올레나(Perho) 사투리 (핀란드 북부 · savoMode=OFF) ──
const B02_MEDIAL_H_LEX: Record<string, string> = {
  saunaan: 'saunhaan',
  leipomoon: 'leipomhon',
  tänään: 'tänhän',
  menee: 'menhee',
  tulee: 'tulhee',
  sanoo: 'sanhoo',
  sisäänkäynnin: 'sisähäkäynnin',
  kotiin: 'kothiin',
  veteen: 'vetheen',
};

const B02_FINAL_DROP_TS_LEX: Record<string, string> = {
  metsä: 'mettä',
  metsään: 'mettään',
  katsoa: 'kattoa',
  katso: 'katto',
  itse: 'itte',
  tässä: 'täsä',
  missä: 'misä',
  leipomossa: 'leipomosa',
  kanssa: 'kans',
  nyt: 'ny',
  paljon: 'paljo',
  mutta: 'mut',
  että: 'et',
};

const B02_PERHO_D_TO_R_LEX: Record<string, string> = {
  todella: 'torella',
  meidän: 'meirän',
  veden: 'veren',
  kädet: 'käret',
  vuoden: 'vuoren',
  saada: 'saara',
  edessä: 'eessä',
  sydän: 'syän',
  tehdä: 'tehä',
  nähdä: 'nähä',
  uuden: 'uuren',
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

function compileB02PerhoWord(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let cur = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  if (flags.rule4 && low in B02_NORTH_LEX) {
    cur = preserveCase(tok, B02_NORTH_LEX[low]);
    tags.push('북부고유어');
  }
  if (flags.rule3) {
    const cLow = cur.toLowerCase();
    if (cLow in B02_PERHO_D_TO_R_LEX) {
      cur = preserveCase(tok, B02_PERHO_D_TO_R_LEX[cLow]);
      tags.push('d→r/북부탈락');
    } else if (/^[a-zäö]+[aeiouyäö]d[aeiouyäö][a-zäö]*$/i.test(cLow)) {
      cur = preserveCase(tok, cLow.replace(/([aeiouyäö])d([aeiouyäö])/i, '$1r$2'));
      tags.push('d→r');
    }
  }
  if (flags.rule2) {
    const cLow = cur.toLowerCase();
    if (cLow in B02_FINAL_DROP_TS_LEX) {
      cur = preserveCase(tok, B02_FINAL_DROP_TS_LEX[cLow]);
      tags.push(cLow.includes('ts') ? 'ts→tt' : '어말탈락');
    } else if (/ts/i.test(cLow)) {
      cur = preserveCase(tok, cLow.replace(/ts/gi, 'tt'));
      tags.push('ts→tt');
    } else if (/^[a-zäö]{3,}ss([aä])$/i.test(cLow)) {
      cur = preserveCase(tok, cLow.replace(/ss([aä])$/i, 's$1'));
      tags.push('어말탈락');
    }
  }
  if (flags.rule1) {
    const cLow = cur.toLowerCase();
    if (cLow in B02_MEDIAL_H_LEX) {
      cur = preserveCase(tok, B02_MEDIAL_H_LEX[cLow]);
      tags.push('어중h삽입');
    } else if (
      !tags.includes('ts→tt') &&
      /^[a-zäö]{2,}[bcdfghjklmnpqrstvwxz]([aäoö])\1n$/i.test(cLow)
    ) {
      cur = preserveCase(
        tok,
        cLow.replace(/^([a-zäö]{2,}[bcdfghjklmnpqrstvwxz])([aäoö])\2n$/i, '$1h$2$2n'),
      );
      tags.push('어중h삽입');
    }
  }

  const changed = cur !== tok;
  const coachTip = !changed
    ? '패레호올레나(Perho) 방언에서 장모음(aa/ää)을 유지하며 차분한 저속(0.92x) 억양으로 발화합니다.'
    : tags.includes('ts→tt')
      ? '서·북부 핀란드어 핵심 규칙 ts → tt(metsä→mettä, katsoa→kattoa, itse→itte)가 적용되었습니다.'
      : tags.includes('d→r/북부탈락') || tags.includes('d→r')
        ? '패레호올레나(Perho) 특유의 d → r 탄음화 및 북부 d 탈락(meidän→meirän, veden→veren, kädet→käret)이 반영되었습니다.'
        : tags.includes('어중h삽입')
          ? '페래포흐욜라 핵심 특징인 입격·어중 h 음위전환(saunaan→saunhaan, menee→menhee)이 반영되었습니다.'
          : tags.includes('어말탈락')
            ? '내격 -ssa/-ssä 단축(-sa/-sä) 및 어말 탈락(kanssa→kans, nyt→ny)으로 생생한 북부 구어 리듬을 구현했습니다.'
            : '북부 고유 대명사·구어 어휘(mie/sie/mun/hyvvää)로 치환되었습니다.';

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

// ── 1B. G02 (B02) 내부 통합 🌲 사보 사투리 (Savolaismurteet · savoMode=ON · 0.95x) ──
const SAVO_SVARA_LEX: Record<string, string> = {
  kolme: 'kolome',
  kylmä: 'kylymä',
  silmä: 'silimä',
  jalka: 'jalaka',
  vanha: 'vanaha',
  ilma: 'ilima',
  paljon: 'palijo',
  kalja: 'kalija',
  neljä: 'nelijä',
};

const SAVO_GEM_LEX: Record<string, string> = {
  sanoo: 'sannoo',
  menee: 'mennee',
  tulee: 'tulloo',
  kalaa: 'kalloo',
  puhuu: 'puhhuu',
  puhua: 'puhhuu',
  hyvä: 'hyvvää',
  hyvää: 'hyvvää',
  tekee: 'tekkee',
  näkee: 'näkkee',
  kiva: 'kivvaa',
};

const SAVO_D_TS_PRONOUN_LEX: Record<string, { out: string; tag: string }> = {
  // 3) d 탈락 및 반모음화
  meidän: { out: 'meijän', tag: 'd탈락·반모음' },
  veden: { out: 'veen', tag: 'd탈락' },
  kädet: { out: 'käet', tag: 'd탈락' },
  vuoden: { out: 'vuojen', tag: 'd탈락·반모음' },
  todella: { out: 'toella', tag: 'd탈락' },
  tehdä: { out: 'tehä', tag: 'd탈락' },
  nähdä: { out: 'nähä', tag: 'd탈락' },
  sydän: { out: 'syän', tag: 'd탈락' },
  uuden: { out: 'uuen', tag: 'd탈락' },
  // 4) ts → ht
  metsä: { out: 'mehtä', tag: 'ts→ht' },
  metsään: { out: 'mehtään', tag: 'ts→ht' },
  katsoa: { out: 'kahtoo', tag: 'ts→ht' },
  katso: { out: 'kahto', tag: 'ts→ht' },
  itse: { out: 'ihtee', tag: 'ts→ht' },
  // 6) 사보 인칭대명사·구어
  minä: { out: 'mie', tag: '사보대명사' },
  sinä: { out: 'sie', tag: '사보대명사' },
  minun: { out: 'miun', tag: '사보대명사' },
  sinun: { out: 'siun', tag: '사보대명사' },
  me: { out: 'myö', tag: '사보대명사' },
  te: { out: 'työ', tag: '사보대명사' },
  he: { out: 'hyö', tag: '사보대명사' },
  minulle: { out: 'miulle', tag: '사보대명사' },
  sinulle: { out: 'siulle', tag: '사보대명사' },
  tämä: { out: 'tää', tag: '사보구어' },
  vesi: { out: 'ves', tag: '사보구어' },
  mutta: { out: 'mut', tag: '사보구어' },
  että: { out: 'et', tag: '사보구어' },
  kanssa: { out: 'kans', tag: '사보구어' },
  nyt: { out: 'nytten', tag: '사보구어' },
};

const SAVO_DIPH_LEX: Record<string, string> = {
  maa: 'moa',
  pää: 'peä',
  täällä: 'teällä',
  tuo: 'tua',
  nuo: 'nua',
  työ: 'tyä',
  yö: 'yä',
  tie: 'tiä',
};

function compileB02SavoWord(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  let cur = tok;
  const tags: string[] = [];
  const low = tok.toLowerCase();

  // 특수 복합어: saada → soaha (aa→oa + d→h)
  if (low === 'saada') {
    if (flags.rule1 && flags.rule4) {
      cur = preserveCase(tok, 'soaha');
      tags.push('aa→oa', 'd탈락');
    } else if (flags.rule1) {
      cur = preserveCase(tok, 'soada');
      tags.push('aa→oa');
    } else if (flags.rule4) {
      cur = preserveCase(tok, 'saaha');
      tags.push('d탈락');
    }
  } else {
    // 4) d 탈락·반모음화 / ts → ht / 사보 대명사·구어
    if (flags.rule4) {
      if (low in SAVO_D_TS_PRONOUN_LEX) {
        const hit = SAVO_D_TS_PRONOUN_LEX[low];
        cur = preserveCase(tok, hit.out);
        tags.push(hit.tag);
      } else if (/ts/i.test(low)) {
        cur = preserveCase(tok, low.replace(/ts/gi, 'ht'));
        tags.push('ts→ht');
      }
    }

    // 2) 삽입모음 Švaa (Svarabhakti: kolme→kolome, kylmä→kylymä, silmä→silimä, jalka→jalaka, vanha→vanaha, ilma→ilima)
    if (flags.rule2) {
      const cLow = cur.toLowerCase();
      if (cLow in SAVO_SVARA_LEX) {
        cur = preserveCase(tok, SAVO_SVARA_LEX[cLow]);
        tags.push('삽입모음(Švaa)');
      } else if (/([aou])l([kmvp])/i.test(cLow)) {
        cur = preserveCase(tok, cLow.replace(/([aou])l([kmvp])/gi, '$1l$1$2'));
        tags.push('삽입모음(Švaa)');
      } else if (/([äöyie])l([kmvp])/i.test(cLow)) {
        cur = preserveCase(tok, cLow.replace(/([äöyie])l([kmvp])/gi, '$1l$1$2'));
        tags.push('삽입모음(Švaa)');
      } else if (/([aouäöy])nh([aäoö])/i.test(cLow)) {
        cur = preserveCase(tok, cLow.replace(/([aouäöy])nh([aäoö])/gi, '$1n$1h$2'));
        tags.push('삽입모음(Švaa)');
      }
    }

    // 3) 자음 중첩 (Yleisgeminaatio: sanoo→sannoo, menee→mennee, tulee→tulloo, kalaa→kalloo, puhuu→puhhuu)
    let skipDiphAfterExactGem = false;
    if (flags.rule3) {
      const cLow = cur.toLowerCase();
      if (cLow in SAVO_GEM_LEX) {
        cur = preserveCase(tok, SAVO_GEM_LEX[cLow]);
        tags.push('자음중첩(Yleisgeminaatio)');
        if (cLow === 'kalaa' || cLow === 'hyvää' || cLow === 'hyvä') {
          skipDiphAfterExactGem = true;
        }
      } else if (/^[a-zäö]?[aeiouyäö]([hklmnpstv])([aäoöeiu])\2$/i.test(cLow)) {
        cur = preserveCase(
          tok,
          cLow.replace(/^([a-zäö]?[aeiouyäö])([hklmnpstv])([aäoöeiu])\3$/i, '$1$2$2$3$3'),
        );
        tags.push('자음중첩(Yleisgeminaatio)');
      }
    }

    // 1) 장모음 이중모음화 (aa→oa, ää→eä, uo→ua, yö→yä)
    if (flags.rule1 && !skipDiphAfterExactGem) {
      const cLow = cur.toLowerCase();
      if (cLow in SAVO_DIPH_LEX) {
        cur = preserveCase(tok, SAVO_DIPH_LEX[cLow]);
        tags.push('장모음이중모음화(aa→oa/ää→eä)');
      } else if (
        /(aa|ää|uo|yö)/i.test(cLow) &&
        !tags.includes('ts→ht') &&
        !tags.includes('d탈락·반모음') &&
        !tags.includes('사보대명사')
      ) {
        const shifted = cLow
          .replace(/aa/g, 'oa')
          .replace(/ää/g, 'eä')
          .replace(/uo/g, 'ua')
          .replace(/yö/g, 'yä');
        if (shifted !== cLow) {
          cur = preserveCase(tok, shifted);
          tags.push('장모음이중모음화(aa→oa/ää→eä)');
        }
      }
    }
  }

  const changed = cur !== tok;
  const coachTip = !changed
    ? '동부 사보(Savolaismurteet) 방언에서 원형을 유지하되 쿠오피오 특유의 느긋한 0.95x 억양으로 발화합니다.'
    : tags.some((t) => t.includes('aa→oa'))
      ? '사보 방언의 대표 표지인 장모음 이중모음화(aa→oa, ää→eä: maa→moa, pää→peä, täällä→teällä, saada→soaha)가 적용되었습니다.'
      : tags.includes('삽입모음(Švaa)')
        ? '사보 유음·비음 자음군 삽입모음(Švaa: kolme→kolome, kylmä→kylymä, silmä→silimä, jalka→jalaka, vanha→vanaha, ilma→ilima)이 발동했습니다.'
        : tags.includes('자음중첩(Yleisgeminaatio)')
          ? '사보 일반 자음 중첩(Yleisgeminaatio: sanoo→sannoo, menee→mennee, tulee→tulloo, kalaa→kalloo, puhuu→puhhuu)이 적용되었습니다.'
          : tags.includes('ts→ht')
            ? '동부 핀란드어 치찰음 전이(ts→ht: metsä→mehtä, katsoa→kahtoo, itse→ihtee)가 반영되었습니다.'
            : tags.some((t) => t.includes('d탈락'))
              ? '사보 어중 d 탈락 및 반모음화(meidän→meijän, veden→veen, kädet→käet, vuoden→vuojen, saada→soaha)가 적용되었습니다.'
              : '사보 고유 인칭대명사·구어(minä→mie, sinä→sie, minun→miun, sinun→siun, ei ole→ee oo)로 치환되었습니다.';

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

// ── 6B. FY 서프리슬란트어 (West Frisian · Frysk · fy ↔ nl-NL 6대 치환 · 0.95x) ──
function compileFryskWord(tok: string, flags: ExpandedDialectFlags): ExpandedDialectWordChip {
  const analyzed = analyzeFryskWordForCoach(tok, {
    diacritics6: flags.rule1,
    steelClusters: flags.rule2,
    triphthongs: flags.rule3,
    silentRBeforeAlveolar: flags.rule4,
  });
  return {
    original: tok,
    compiled: analyzed.displayWord,
    ttsText: analyzed.speechWord,
    changed: analyzed.changed,
    ttsAdjusted: analyzed.ttsAdjusted,
    ruleTag: analyzed.ruleTags.join('·'),
    coachTip: analyzed.coachTip,
  };
}

/**
 * [V1.05 통합 진입점] 6개 확장 사투리 블록(G02[Perho+🌲사보] / G04[비엘코+🌾쿠야비] / G05[구랄] / G06[실레시아] / FY[서프리슬란트·5,000단어 뉘앙스] / N42[포모르]) 인터랙티브 2단 컴파일러
 */
export function compileExpandedDialectInteractive(
  engineId: ExpandedDialectEngineId,
  standardText: string,
  flags: ExpandedDialectFlags,
  standardReferenceText?: string,
): ExpandedDialectCompileOutput {
  const cleanStandard = (standardText || '').trim();
  const cleanRef = (standardReferenceText || '').trim();
  const spec = getExpandedDialectPanelSpec(engineId);
  const isB02Savo = engineId === 'B02' && Boolean(flags.savoMode);
  const isB04Kuyavia = engineId === 'B04' && Boolean(flags.kuyaviaMode);
  const effectiveVoiceOverride = isB04Kuyavia
    ? {
        primary: spec.kuyaviaVoice ?? 'pl-PL-ZofiaNeural',
        secondary: spec.kuyaviaSecondaryVoice ?? 'pl-PL-MarekNeural',
      }
    : engineId === 'FY'
      ? {
          primary: FRYSK_PRIMARY_VOICE,
          secondary: FRYSK_SECONDARY_VOICE,
        }
      : undefined;

  // FY(서프리슬란트어): 5,000단어 뉘앙스 사전 하이브리드 번역 + 6대 nl-NL Edge TTS 치환 직결
  if (engineId === 'FY' && (cleanStandard || cleanRef)) {
    const fryskPreset = deriveFryskPresetFromFlags(flags);
    const hybrid = compileFryskHybridSentence(cleanStandard, cleanRef, fryskPreset, {
      diacritics6: flags.rule1,
      steelClusters: flags.rule2,
      triphthongs: flags.rule3,
      silentRBeforeAlveolar: flags.rule4,
    });
    const fyChips: ExpandedDialectWordChip[] = hybrid.wordAnalyses.map((wa) => ({
      original: wa.original,
      compiled: wa.displayWord,
      ttsText: wa.speechWord,
      changed: wa.changed,
      ttsAdjusted: wa.ttsAdjusted,
      ruleTag: wa.ruleTags.join('·'),
      coachTip: wa.coachTip,
      nlOrigin: wa.nlOrigin,
      allNuances: wa.allNuances,
      selectedNuanceIndex: wa.selectedNuanceIndex,
      nuanceMatched: wa.nuanceMatched,
    }));
    const fyAppliedCount = fyChips.filter((c) => c.changed || c.nuanceMatched).length;
    const fyTtsAdjustedCount = fyChips.filter((c) => c.ttsAdjusted).length;

    return {
      engineId: 'FY',
      standardText: cleanStandard || cleanRef,
      displayText: hybrid.displayText,
      speechText: hybrid.speechText,
      effectiveRate: FRYSK_DEFAULT_RATE,
      appliedCount: fyAppliedCount,
      ttsAdjustedCount: fyTtsAdjustedCount,
      chips: fyChips,
      fryskNuancePreset: hybrid.preset,
      fryskNuanceMatchedCount: hybrid.nuanceMatchedCount,
      fryskNuanceUpgradedCount: hybrid.nuanceUpgradedCount,
      effectiveVoiceOverride,
    };
  }

  // N42(engineId: N43) 포모르 사투리 전용: 🇺🇦 uk-UA | 🇧🇬 bg-BG | 🇷🇺 ru-RU 3종 엔진 + ⚡ 매핑강세강화(о→о́) + 🎛️ 신떼사이즈
  // (타 48개 블록 및 G09 상트페테르부르크와 100% 독립)
  if (engineId === 'N43') {
    const pomorTier = derivePomorTierFromFlags(flags);
    const pomorEngine = resolvePomorEngine(flags);
    const pomorPureOkanyeActive = pomorEngine === 'uk';
    const pomorBulgarianActive = pomorEngine === 'bg';
    const pomorSynthActive = Boolean(flags.pomorSynthEnabled);
    const pomorForcedStressActive = flags.pomorForcedStressEnabled ?? true;
    const pomorChokanyeActive = Boolean(flags.rule2);
    const synthParams = POMOR_TIER_SYNTH_PARAMS[pomorTier];
    const activeVoiceCfg = getPomorVoiceConfigForEngine(
      pomorEngine,
      pomorTier,
      pomorSynthActive,
      false,
    );
    const pomorEffectiveRate = activeVoiceCfg.playbackRate;
    const effectiveVoiceOverride = pomorBulgarianActive
      ? {
          primary: POMOR_BG_BORISLAV_VOICE,
          secondary: POMOR_BG_KALINA_VOICE,
        }
      : pomorPureOkanyeActive
        ? {
            primary: POMOR_UK_OSTAP_VOICE,
            secondary: POMOR_UK_POLINA_VOICE,
          }
        : {
            primary: spec.voice,
            secondary: spec.secondaryVoice,
          };

    if (!cleanStandard) {
      return {
        engineId: 'N43',
        standardText: '',
        displayText: '',
        speechText: '',
        effectiveRate: pomorEffectiveRate,
        appliedCount: 0,
        ttsAdjustedCount: 0,
        chips: [],
        effectiveVoiceOverride,
        pomorEngine,
        pomorTier,
        pomorPureOkanyeActive,
        pomorSynthActive,
        pomorForcedStressActive,
        pomorPitch: activeVoiceCfg.playbackRate,
        pomorSynthRate: pomorEffectiveRate,
      };
    }

    const pomorBgOptions = {
      softenBgAdjectiveEnding: flags.pomorBgSoftenAdjEnding ?? true,
    };

    const sentenceMapped = transformPomorOkanyeStressedV105(
      cleanStandard,
      pomorTier,
      pomorForcedStressActive,
      pomorChokanyeActive,
      pomorEngine,
      pomorBgOptions,
    );

    const rawWords = cleanStandard.match(/[\p{L}\u0301]+/gu) ?? [];

    const pomorChips: ExpandedDialectWordChip[] = rawWords.map((tok, idx) => {
      const low = tok.toLowerCase().replace(/\u0301/g, '');
      const prevLow = idx > 0 ? rawWords[idx - 1].toLowerCase().replace(/\u0301/g, '') : '';
      let wordMapped = transformPomorOkanyeStressedV105(
        tok,
        pomorTier,
        pomorForcedStressActive,
        pomorChokanyeActive,
        pomorEngine,
        pomorBgOptions,
      );
      // ru-RU 모드에서만 'у окна' 뒤의 'окна' 단독 칩 클릭 시 단수 생격 강세 'окна́' 유지
      if (pomorEngine === 'ru' && low === 'окна' && prevLow === 'у') {
        wordMapped = {
          display: wordMapped.display,
          speech: `${tok.replace(/\u0301/g, '')}\u0301`,
        };
      }

      const changed = wordMapped.display !== tok;
      const ttsAdjusted = wordMapped.speech !== wordMapped.display;
      const tags: string[] = [];
      const tips: string[] = [];

      if (pomorChokanyeActive && /[чЧ]/.test(tok) && /[цЦ]/.test(wordMapped.display)) {
        tags.push('초카니예(ч→ц)');
        tips.push('포모르 핵심 음운 초카니예(ч→ц)가 Display와 Speech에 동시 동기화되었습니다.');
      }
      if (pomorBulgarianActive && /[оОгГёЁщЩъЪ]/.test(wordMapped.display)) {
        tags.push('🇧🇬불가리아(bg-BG)');
        tips.push(
          `불가리아 8단계 범용 매핑('${wordMapped.speech}')으로 파열음 г [ɡ] 100% 보존 + 완전 오까니예 [오] + 자연 연음을 발화합니다.`,
        );
      } else if (pomorPureOkanyeActive && /[оО]/.test(wordMapped.speech)) {
        tags.push('❄️완전오까니예(uk-UA)');
        tips.push(
          `uk-UA 정밀 매핑('${wordMapped.speech}')으로 비강세 о를 아까니예 약화 없이 100% [오]로 발화합니다.`,
        );
      } else if (pomorForcedStressActive && /о\u0301/i.test(wordMapped.display)) {
        tags.push('⚡о→о́ 표기');
        tips.push('Display에는 о́ 강세 표기를 유지하고, Speech에서 오까니예 발화로 변환합니다.');
      }
      if (pomorBulgarianActive && /[гГ]/.test(wordMapped.speech)) {
        tags.push('파열음 г[ɡ] 100%');
        tips.push('불가리아어 고유 파열음 г [ɡ]로 어중 [ɦ] 누수 없이 단단하게 발화합니다.');
      }
      if (pomorPureOkanyeActive && /[ґҐ]/.test(wordMapped.speech)) {
        tags.push('파열음 ґ[ɡ]');
        tips.push('우크라이나 [ɦ] 누수를 막기 위해 г→ґ 치환으로 러시아어 파열음 [ɡ]를 보호했습니다.');
      }
      if ((pomorPureOkanyeActive || pomorBulgarianActive) && /ого$/i.test(low)) {
        tags.push('생격 -ово');
        tips.push(`생격 어미(-ого→-ово) 선행 치환('${wordMapped.speech}')으로 [охо] 오독을 차단했습니다.`);
      }
      if (pomorEngine === 'ru' && low === 'окна' && prevLow === 'у') {
        tags.push('단수생격 강세보호');
        tips.push('SvetlanaNeural의 복수형 [о́кна] 오독을 막기 위해 у окна́ 단수 생격 강세 기호를 단독 예외 유지합니다.');
      }
      if (/-(то\u0301?|о\u0301?т|та|ту)$/i.test(wordMapped.display)) {
        tags.push('북부 후치사');
        tips.push('포모르 방언 특유의 명사 후치사(-от/-то/-та/-ту)를 부착해 백해 연안 어감을 살렸습니다.');
      }
      if (changed && tags.length === 0) {
        tags.push('포모르 어휘·음운');
        tips.push(`포모르 ${synthParams.label} 규칙에 따라 '${tok}' → '${wordMapped.display}'로 변환되었습니다.`);
      }

      return {
        original: tok,
        compiled: wordMapped.display,
        ttsText: wordMapped.speech,
        changed,
        ttsAdjusted,
        ruleTag: tags.join('·'),
        coachTip:
          tips.join(' ') ||
          (pomorBulgarianActive
            ? `🇧🇬 불가리아 bg-BG (Borislav/Kalina · ${pomorEffectiveRate.toFixed(2)}x) 파열음 г [ɡ] 100% + 오까니예 발화 대기 단어입니다.`
            : pomorPureOkanyeActive
              ? `❄️ 완전 오까니예 (uk-UA Ostap/Polina · ${pomorEffectiveRate.toFixed(2)}x) 정밀 발화 대기 단어입니다.`
              : pomorSynthActive
                ? `🎛️ 신떼사이즈 고속저음 (Svetlana · Pitch/Rate ${synthParams.rate.toFixed(2)}x) 즉시 발화 대기 단어입니다.`
                : '표준 철자를 유지하며 포모르 오까니예(Оканье) 억양으로 발화합니다.'),
      };
    });

    const pomorAppliedCount = pomorChips.filter((c) => c.changed).length;
    const pomorTtsAdjustedCount = pomorChips.filter((c) => c.ttsAdjusted).length;

    return {
      engineId: 'N43',
      standardText: cleanStandard,
      displayText: sentenceMapped.display,
      speechText: sentenceMapped.speech,
      effectiveRate: pomorEffectiveRate,
      appliedCount: pomorAppliedCount,
      ttsAdjustedCount: pomorTtsAdjustedCount,
      chips: pomorChips,
      effectiveVoiceOverride,
      pomorEngine,
      pomorTier,
      pomorPureOkanyeActive,
      pomorSynthActive,
      pomorForcedStressActive,
      pomorPitch: activeVoiceCfg.playbackRate,
      pomorSynthRate: pomorEffectiveRate,
    };
  }

  if (!cleanStandard) {
    return {
      engineId,
      standardText: '',
      displayText: '',
      speechText: '',
      effectiveRate: isB02Savo
        ? (spec.savoRate ?? 0.95)
        : isB04Kuyavia
          ? (spec.kuyaviaRate ?? 0.94)
          : spec.baseRate,
      appliedCount: 0,
      ttsAdjustedCount: 0,
      chips: [],
      savoModeActive: isB02Savo,
      kuyaviaModeActive: isB04Kuyavia,
      effectiveVoiceOverride,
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

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!isWordToken(tok)) {
      dispParts.push(tok);
      speechParts.push(tok);
      continue;
    }

    // 🌲 사보 사투리(B02 + savoMode ON) 전용 2어절 구어 축약:
    // "ei ole" -> Display: "ee oo", TTS Speech: "eij oo" (약어 철자 오독 방지)
    if (
      isB02Savo &&
      flags.rule4 &&
      tok.toLowerCase() === 'ei' &&
      i + 2 < tokens.length &&
      /^\s+$/.test(tokens[i + 1]) &&
      tokens[i + 2].toLowerCase() === 'ole'
    ) {
      const spaceSep = tokens[i + 1];
      const nextTok = tokens[i + 2];
      const origPhrase = `${tok}${spaceSep}${nextTok}`;
      const dispPhrase = `${preserveCase(tok, 'ee')} ${preserveCase(nextTok, 'oo')}`;
      const speechPhrase = `${preserveCase(tok, 'eij')} ${preserveCase(nextTok, 'oo')}`;
      const phraseChip: ExpandedDialectWordChip = {
        original: origPhrase,
        compiled: dispPhrase,
        ttsText: speechPhrase,
        changed: true,
        ttsAdjusted: true,
        ruleTag: '사보구어(ei ole→ee oo)·TTS방화벽(eij oo)',
        coachTip:
          '동부 사보 구어 "ei ole → ee oo" 변환입니다. 화면 표기(Display)에는 정통 "ee oo"를 표시하되, Edge TTS가 약어로 오독하지 않도록 발화문(Speech)에서는 "eij oo"로 안전 치환합니다.',
      };
      appliedCount++;
      ttsAdjustedCount++;
      chips.push(phraseChip);
      dispParts.push(dispPhrase);
      speechParts.push(speechPhrase);
      i += 2;
      continue;
    }

    let chip: ExpandedDialectWordChip;
    switch (engineId) {
      case 'B02':
        chip = isB02Savo ? compileB02SavoWord(tok, flags) : compileB02PerhoWord(tok, flags);
        break;
      case 'B04':
        chip = isB04Kuyavia ? compileN02Word(tok, flags) : compileB04Word(tok, flags);
        break;
      case 'B05':
        chip = compileB05Word(tok, flags, goralBaseMap);
        break;
      case 'N01':
        chip = compileN01Word(tok, flags);
        break;
      case 'FY':
        chip = compileFryskWord(tok, flags);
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
    const opener = isB04Kuyavia ? 'Łoj,' : 'Tej,';
    const p = prependOpenerIfNeeded(opener, displayText, speechText);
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
  }

  // 실레시아(N01) 중후 저속(0.88x) ON 시 쉼표 휴지 강화
  if (engineId === 'N01' && flags.rule4) {
    speechText = speechText.replace(/,\s*/g, '. ');
  }

  // 억양 속도 토글 연동
  let effectiveRate = isB02Savo ? (spec.savoRate ?? 0.95) : spec.baseRate;
  if (engineId === 'B04') {
    effectiveRate = isB04Kuyavia
      ? (flags.rule4 ? (spec.kuyaviaRate ?? 0.94) : 1.0)
      : (flags.rule4 ? 1.05 : 1.0);
  }
  if (engineId === 'N01') effectiveRate = flags.rule4 ? 0.88 : 0.96;
  if (engineId === 'FY') effectiveRate = FRYSK_DEFAULT_RATE;

  return {
    engineId,
    standardText: cleanStandard,
    displayText,
    speechText,
    effectiveRate,
    appliedCount,
    ttsAdjustedCount,
    chips,
    savoModeActive: isB02Savo,
    kuyaviaModeActive: isB04Kuyavia,
    effectiveVoiceOverride,
  };
}
