// MDSMEDICINE · 쥐룡기어 V1.03 — B07 3대 시대(1841고어체 / 1920근대체 / 2026현대체) 방언 엔진
// - 3,500개 방언 사전(spb_dialect_1841_1920_modern_3500.json) + NULL 뜻풀이 보강(spb_era_null_gloss_table_v1.json)
//   + 시대별 담화·문체 뉘앙스 강화(spb_era_nuance_rules_v1.json) 통합
// - 1841고어체 UI 구정서법(ѣ, і, ѳ, ѵ, 어말 ъ) 100% 보존 vs Edge TTS(SvetlanaNeural) HTTP 502 원천 차단 현대 키릴 정규화 분리

import vocab3500 from './spb_dialect_1841_1920_modern_3500.json';
import nullGlossTable from './spb_era_null_gloss_table_v1.json';
import eraNuanceRules from './spb_era_nuance_rules_v1.json';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';

export type SpbEraMode = 'era_1841' | 'era_1920' | 'era_2026';

export interface Vocab3500Entry {
  id: number;
  moscow: string;
  spb_1841: string | null;
  spb_1920: string | null;
  spb_modern: string | null;
}

export interface SpbEraSubstitution {
  from: string;
  to: string;
  source: 'dict3500' | 'null_gloss' | 'nuance';
  note?: string;
}

export interface SpbEraTransformResult {
  eraMode: SpbEraMode;
  uiEraText: string;             // 1841일 때는 구정서법(ѣ, ъ, і, ѳ, ѵ) 보존된 UI 전광판 문장
  ttsSafeModernizedText: string; // Edge TTS(SvetlanaNeural) 502 방지를 위해 현대 키릴로 정규화된 P2G 입력 문장
  appliedEraSubstitutions: SpbEraSubstitution[];
}

export const SPB_ERA_META: Record<
  SpbEraMode,
  { id: SpbEraMode; buttonLabel: string; shortLabel: string; subtitle: string }
> = {
  era_1841: {
    id: 'era_1841',
    buttonLabel: eraNuanceRules.eras.era_1841.buttonLabel,
    shortLabel: '1841고어체',
    subtitle: eraNuanceRules.eras.era_1841.subtitle,
  },
  era_1920: {
    id: 'era_1920',
    buttonLabel: eraNuanceRules.eras.era_1920.buttonLabel,
    shortLabel: '1920근대체',
    subtitle: eraNuanceRules.eras.era_1920.subtitle,
  },
  era_2026: {
    id: 'era_2026',
    buttonLabel: eraNuanceRules.eras.era_2026.buttonLabel,
    shortLabel: '2026현대체',
    subtitle: eraNuanceRules.eras.era_2026.subtitle,
  },
};

export const SPB_3500_DICT_COUNT = (vocab3500 as Vocab3500Entry[]).length;

const CYRILLIC_EXT_CLASS = 'А-Яа-яЁёѢѣІіѲѳѴѵ';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * JS RegExp의 \b는 ASCII(\w)에만 동작하므로 키릴 문자(\u0400-\u04FF + 1841 구정서법) 경계로 변환.
 */
function compileCyrillicBoundaryRegex(pattern: string, flags = 'gi'): RegExp {
  let converted = pattern;
  converted = converted.replace(/^\\b/, `(?<![${CYRILLIC_EXT_CLASS}])`);
  converted = converted.replace(/\\b$/g, `(?![${CYRILLIC_EXT_CLASS}])`);
  converted = converted.replace(
    new RegExp(`\\\\b(?=[${CYRILLIC_EXT_CLASS}(])`, 'g'),
    `(?<![${CYRILLIC_EXT_CLASS}])`,
  );
  converted = converted.replace(
    new RegExp(`(?<=[${CYRILLIC_EXT_CLASS})?+*])\\\\b`, 'g'),
    `(?![${CYRILLIC_EXT_CLASS}])`,
  );
  return new RegExp(converted, flags);
}

/**
 * е/ё 표기 차이를 흡수하는 키릴 단어 경계 정규식 생성 (예: самолет / самолёт 모두 매칭)
 */
function buildYoTolerantCyrillicTermRegex(term: string): RegExp {
  const escaped = escapeRegExp(term).replace(/[её]/gi, '[её]');
  return new RegExp(`(?<![${CYRILLIC_EXT_CLASS}])${escaped}(?![${CYRILLIC_EXT_CLASS}])`, 'gi');
}

function normalizeYoLower(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е');
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

// 슬래시('/')로 복수 후보가 있을 때 가장 대표적인 1순위 어휘 선택
function pickPrimaryVariant(raw: string): string {
  return raw.split('/')[0].trim();
}

// 사전 계산된 소문자·ё정규화 NULL 뜻풀이 맵
const EXACT_NULL_GLOSS_LOOKUP: Map<string, { spb_1841: string; spb_1920: string }> = new Map(
  Object.entries(
    nullGlossTable.exactNullGlosses as Record<string, { spb_1841: string; spb_1920: string }>,
  ).map(([k, v]) => [normalizeYoLower(k.trim()), v]),
);

const SORTED_EXACT_NULL_KEYS = Object.keys(nullGlossTable.exactNullGlosses).sort(
  (a, b) => b.length - a.length,
);

// ── [핵심 1] NULL 항목 뜻풀이 해석기 ────────────────────────────────────────────
export function resolveNullWithEraGloss(moscowTerm: string, era: SpbEraMode): string | null {
  if (era === 'era_2026') return null;
  const key = moscowTerm.trim();
  const normKey = normalizeYoLower(key);

  const exactHit = EXACT_NULL_GLOSS_LOOKUP.get(normKey);
  if (exactHit) {
    return era === 'era_1841' ? exactHit.spb_1841 : exactHit.spb_1920;
  }

  for (const rule of nullGlossTable.patternNullGlossRules) {
    const rx = new RegExp(rule.matchRegex, 'i');
    if (rx.test(key)) {
      const tpl = era === 'era_1841' ? rule.spb_1841_template : rule.spb_1920_template;
      return key.replace(rx, tpl);
    }
    const normStr = key.replace(/ё/g, 'е').replace(/Ё/g, 'Е');
    if (normStr !== key && rx.test(normStr)) {
      const tpl = era === 'era_1841' ? rule.spb_1841_template : rule.spb_1920_template;
      return normStr.replace(rx, tpl);
    }
  }

  return null;
}

// ── [핵심 2] 1841 구정서법(ѣ, і, ѳ, ѵ, 어말 ъ) → TTS 안전 현대 키릴 변환기 ──────
// UI에서는 1841 고어 원형(парадная лѣстница, поребрикъ, віадукъ)을 100% 살려 보여주되,
// Edge TTS(SvetlanaNeural)로 넘기기 직전에는 502 에러를 막기 위해 현대 키릴로 음가 정규화!
export function normalize1841OrthographyForTts(text: string): string {
  return text
    .replace(/ѣ/g, 'е')
    .replace(/Ѣ/g, 'Е')
    .replace(/і/g, 'и')
    .replace(/І/g, 'И')
    .replace(/ѳ/g, 'ф')
    .replace(/Ѳ/g, 'Ф')
    .replace(/ѵ/g, 'и')
    .replace(/Ѵ/g, 'И')
    // 단어 끝(공백·구두점 직전)의 어말 경음부호(ер, ъ)만 제거 (어중 объезжая의 ъ는 보존!)
    .replace(/ъ(?=$|[\s.,!?;:»”)—–-])/gi, '');
}

// ── [핵심 3] 1841 고어체 UI 어말 경음부호(ъ) 자동 부여 (미등록 단어에도 시대 뉘앙스 부여) ──
const PROTECT_PARTICLES_1841 = new Set(
  eraNuanceRules.eras.era_1841.uiPreReformOrthography.protectParticlesFromFinalHardSign.map((p) =>
    p.toLowerCase(),
  ),
);

export function apply1841FinalHardSignForUi(text: string): string {
  return text.replace(/[А-Яа-яЁёѢѣІіѲѳѴѵ]+/g, (word) => {
    const low = word.toLowerCase();
    if (word.length <= 1 || PROTECT_PARTICLES_1841.has(low)) return word;
    if (/[бвгджзклмнпрстфхцчшщ]$/i.test(word) && !/ъ$/i.test(word)) {
      return word + 'ъ';
    }
    return word;
  });
}

// ── [보조] 문장 내 격변화·성일치 시대별 보강 (대표 모스크바 어휘의 사격형까지 시대 정밀 반영) ──
interface EraInflectionRule {
  rx: RegExp;
  replace: string;
  note: string;
  source: 'dict3500' | 'null_gloss';
}

const ERA_1841_INFLECTION_RULES: EraInflectionRule[] = [
  {
    rx: compileCyrillicBoundaryRegex('\\bу\\s+подъезда\\b'),
    replace: 'у парадной лѣстницы',
    note: '1841 격변화: у подъезда → у парадной лѣстницы',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bв\\s+подъезде\\b'),
    replace: 'на парадной лѣстницѣ',
    note: '1841 격변화: в подъезде → на парадной лѣстницѣ',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bподъезда\\b'),
    replace: 'парадной лѣстницы',
    note: '1841 생격: подъезда → парадной лѣстницы',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bподъезде\\b'),
    replace: 'парадной лѣстницѣ',
    note: '1841 전치격: подъезде → парадной лѣстницѣ',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bт[её]плый\\s+батон\\b'),
    replace: 'тёплая французская булка',
    note: '1841 성일치: тёплый батон → тёплая французская булка',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bсвежий\\s+батон\\b'),
    replace: 'свежая французская булка',
    note: '1841 성일치: свежий батон → свежая французская булка',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bпончики\\b'),
    replace: 'пышки',
    note: '1841 복수: пончики → пышки',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bбордюра\\b'),
    replace: 'поребрика',
    note: '1841 생격: бордюра → поребрика',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bбордюре\\b'),
    replace: 'поребрикѣ',
    note: '1841 전치격: бордюре → поребрикѣ',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bшаурму\\b'),
    replace: 'жареное мясо въ лепешкѣ',
    note: '1841 NULL 뜻풀이 대격: шаурму → жареное мясо въ лепешкѣ',
    source: 'null_gloss',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bводолазку\\b'),
    replace: 'высокую вязаную фуфайку',
    note: '1841 NULL 뜻풀이 대격: водолазку → высокую вязаную фуфайку',
    source: 'null_gloss',
  },
];

const ERA_1920_INFLECTION_RULES: EraInflectionRule[] = [
  {
    rx: compileCyrillicBoundaryRegex('\\bу\\s+подъезда\\b'),
    replace: 'у парадной',
    note: '1920 생격: у подъезда → у парадной',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bв\\s+подъезде\\b'),
    replace: 'в парадной',
    note: '1920 전치격: в подъезде → в парадной',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bподъезда\\b'),
    replace: 'парадной',
    note: '1920 생격: подъезда → парадной',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bподъезде\\b'),
    replace: 'парадной',
    note: '1920 전치격: подъезде → парадной',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bт[её]плый\\s+батон\\b'),
    replace: 'тёплая булка',
    note: '1920 성일치: тёплый батон → тёплая булка',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bсвежий\\s+батон\\b'),
    replace: 'свежая булка',
    note: '1920 성일치: свежий батон → свежая булка',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bпончики\\b'),
    replace: 'пышки',
    note: '1920 복수: пончики → пышки',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bбордюра\\b'),
    replace: 'поребрика',
    note: '1920 생격: бордюра → поребрика',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bбордюре\\b'),
    replace: 'поребрике',
    note: '1920 전치격: бордюре → поребрике',
    source: 'dict3500',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bшаурму\\b'),
    replace: 'жареное мясо в лепешке',
    note: '1920 NULL 뜻풀이 대격: шаурму → жареное мясо в лепешке',
    source: 'null_gloss',
  },
  {
    rx: compileCyrillicBoundaryRegex('\\bводолазку\\b'),
    replace: 'свитер с высоким воротом',
    note: '1920 NULL 뜻풀이 대격: водолазку → свитер с высоким воротом',
    source: 'null_gloss',
  },
];

// ── [메인] 3500사전 + NULL 뜻풀이 + 시대 뉘앙스 통합 변환기 ─────────────────────
interface Indexed3500Entry {
  raw: Vocab3500Entry;
  moscowClean: string;
  moscowNormLower: string;
}

// 긴 구문부터 먼저 매칭하도록 moscow 길이 내림차순 사전 정렬 (1회 캐싱)
const SORTED_3500_INDEXED: Indexed3500Entry[] = [...(vocab3500 as Vocab3500Entry[])]
  .map((entry) => {
    const moscowClean = (entry.moscow ?? '').split('(')[0].split('/')[0].trim();
    return {
      raw: entry,
      moscowClean,
      moscowNormLower: normalizeYoLower(moscowClean),
    };
  })
  .filter((item) => item.moscowClean.length > 0)
  .sort((a, b) => b.moscowClean.length - a.moscowClean.length);

// 문장 중간에서도 지하철역/노선 패턴 NULL 뜻풀이가 즉시 작동하도록 인라인 정규식 구성
const INLINE_STATION_METRO_RX = new RegExp(
  `(?<![${CYRILLIC_EXT_CLASS}])Станция\\s+метро\\s+([А-ЯЁA-Z][${CYRILLIC_EXT_CLASS}-]+(?:\\s+[А-ЯЁ][${CYRILLIC_EXT_CLASS}-]+)?)(?![${CYRILLIC_EXT_CLASS}])`,
  'gi',
);
const INLINE_METRO_LINE_RX = new RegExp(
  `(?<![${CYRILLIC_EXT_CLASS}])(Первая|Вторая|Третья|Четв[её]ртая|Пятая)\\s+линия\\s+метро(?![${CYRILLIC_EXT_CLASS}])`,
  'gi',
);

export function applySpbEraDialect(
  russianInput: string,
  eraMode: SpbEraMode = 'era_2026',
): SpbEraTransformResult {
  let text = decodeHtmlEntities(russianInput);
  const applied: SpbEraSubstitution[] = [];

  // 1) 시대별 뉘앙스 담화·접속사·인사말 강화 먼저 적용
  const eraConfig = eraNuanceRules.eras[eraMode];
  for (const enh of eraConfig.discourseEnhancements) {
    const rx = compileCyrillicBoundaryRegex(enh.match, 'gi');
    if (rx.test(text)) {
      rx.lastIndex = 0;
      text = text.replace(rx, (m) => {
        const rep = preserveCase(m, enh.replace);
        applied.push({ from: m, to: rep, source: 'nuance', note: enh.note });
        return rep;
      });
    }
  }

  // 2) 1841 / 1920 문장 내 패턴형 NULL 뜻풀이(지하철역/노선) 선행 적용 (길이가 가장 긴 구문 우선)
  if (eraMode === 'era_1841' || eraMode === 'era_1920') {
    INLINE_STATION_METRO_RX.lastIndex = 0;
    if (INLINE_STATION_METRO_RX.test(text)) {
      INLINE_STATION_METRO_RX.lastIndex = 0;
      text = text.replace(INLINE_STATION_METRO_RX, (m, stationName: string) => {
        const rep =
          eraMode === 'era_1841'
            ? `подземная станція у мѣста «${stationName}»`
            : `станция подземки «${stationName}»`;
        const cased = preserveCase(m, rep);
        applied.push({
          from: m,
          to: cased,
          source: 'null_gloss',
          note: `${SPB_ERA_META[eraMode].shortLabel} 지하철역 패턴 뜻풀이`,
        });
        return cased;
      });
    }

    INLINE_METRO_LINE_RX.lastIndex = 0;
    if (INLINE_METRO_LINE_RX.test(text)) {
      INLINE_METRO_LINE_RX.lastIndex = 0;
      text = text.replace(INLINE_METRO_LINE_RX, (m, ordinal: string) => {
        const rep =
          eraMode === 'era_1841'
            ? `${ordinal} линія подземной чугунки`
            : `${ordinal} линия подземки`;
        const cased = preserveCase(m, rep);
        applied.push({
          from: m,
          to: cased,
          source: 'null_gloss',
          note: `${SPB_ERA_META[eraMode].shortLabel} 노선 패턴 뜻풀이`,
        });
        return cased;
      });
    }
  }

  // 3) 1841 / 1920 주요 사격형·성일치 구문 보강 (тёплый батон, у подъезда 등)
  if (eraMode === 'era_1841' || eraMode === 'era_1920') {
    const inflectionRules =
      eraMode === 'era_1841' ? ERA_1841_INFLECTION_RULES : ERA_1920_INFLECTION_RULES;
    for (const r of inflectionRules) {
      r.rx.lastIndex = 0;
      if (r.rx.test(text)) {
        r.rx.lastIndex = 0;
        text = text.replace(r.rx, (m) => {
          const rep = preserveCase(m, r.replace);
          applied.push({ from: m, to: rep, source: r.source, note: r.note });
          return rep;
        });
      }
    }
  }

  // 4) spb_dialect_1841_1920_modern_3500.json 3,500개 사전 + NULL 뜻풀이 보강 적용
  let textNormLower = normalizeYoLower(text);
  for (const item of SORTED_3500_INDEXED) {
    // 빠른 포함 사전 검사로 모바일(A35) 성능 최적화 (< 5ms)
    if (!textNormLower.includes(item.moscowNormLower)) {
      continue;
    }

    const entry = item.raw;
    let targetRaw: string | null =
      eraMode === 'era_1841'
        ? entry.spb_1841
        : eraMode === 'era_1920'
          ? entry.spb_1920
          : entry.spb_modern;

    let source: 'dict3500' | 'null_gloss' = 'dict3500';

    // NULL인 경우 모스크바 원어 뜻풀이 기반 고어/근대체로 정확히 대체!
    if (!targetRaw) {
      targetRaw =
        resolveNullWithEraGloss(entry.moscow, eraMode) ??
        resolveNullWithEraGloss(item.moscowClean, eraMode);
      source = 'null_gloss';
    }

    if (!targetRaw) continue;
    const replacement = pickPrimaryVariant(targetRaw);
    if (normalizeYoLower(replacement) === item.moscowNormLower) continue;

    const rx = buildYoTolerantCyrillicTermRegex(item.moscowClean);
    if (rx.test(text)) {
      rx.lastIndex = 0;
      text = text.replace(rx, (m) => {
        const rep = preserveCase(m, replacement);
        applied.push({
          from: m,
          to: rep,
          source,
          note:
            source === 'null_gloss'
              ? `${SPB_ERA_META[eraMode].shortLabel} NULL 뜻풀이 대체`
              : `${SPB_ERA_META[eraMode].shortLabel} 3500사전 (#${entry.id})`,
        });
        return rep;
      });
      textNormLower = normalizeYoLower(text);
    }
  }

  // 5) 3500사전에 없거나 표기 변형된 exactNullGlosses 직접 보완 패스 (1841 / 1920)
  if (eraMode === 'era_1841' || eraMode === 'era_1920') {
    for (const key of SORTED_EXACT_NULL_KEYS) {
      const normKey = normalizeYoLower(key);
      if (!textNormLower.includes(normKey)) continue;
      const gloss = resolveNullWithEraGloss(key, eraMode);
      if (!gloss || normalizeYoLower(gloss) === normKey) continue;
      const rx = buildYoTolerantCyrillicTermRegex(key);
      if (rx.test(text)) {
        rx.lastIndex = 0;
        text = text.replace(rx, (m) => {
          const rep = preserveCase(m, gloss);
          applied.push({
            from: m,
            to: rep,
            source: 'null_gloss',
            note: `${SPB_ERA_META[eraMode].shortLabel} NULL 뜻풀이 직접 보강`,
          });
          return rep;
        });
        textNormLower = normalizeYoLower(text);
      }
    }
  }

  // 6) 1841고어체 UI 전광판용 구정서법 어말 ъ 완성 vs TTS 안전 현대 키릴 분리
  const uiEraText = eraMode === 'era_1841' ? apply1841FinalHardSignForUi(text) : text;
  const ttsSafeModernizedText =
    eraMode === 'era_1841' ? normalize1841OrthographyForTts(uiEraText) : uiEraText;

  return {
    eraMode,
    uiEraText,
    ttsSafeModernizedText,
    appliedEraSubstitutions: applied,
  };
}
