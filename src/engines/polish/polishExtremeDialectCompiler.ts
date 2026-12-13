// MDSMEDICINE · 쥐룡기어 V1.03 — 폴란드 4대 사투리 극한 차별화 & 7중 소프트웨어 보호막(7-Layer Shield) 통합 컴파일러
// - [보호막 1] polish_4dialects_shield7_manifest.json deepFreeze SSOT 불변 잠금
// - [보호막 2] validatePolishDialectInput() 입력 정제 가드
// - [보호막 3] 순수 결정적 OOV 전 단어 범용 음운 컴파일러
// - [보호막 4] sanitizePolishTtsShield4() sk-SK/pl-PL 오독 차단(desc→dysc, barsc→borsc, ō→o) + 85자 서브분할
// - [보호막 5] runPolishShield5GoldenSelfTest() PL01~PL05 골든 회귀 스위트
// - [보호막 6] 🔒 G09(B07) 상트페테르부르크 사투리 및 타 31블록 완전 불가침
// - [보호막 7] buildPolishShield7CacheKey() (pl_4dialects_shield7_v103::) 버전·파라미터 격리 캐시

import goldenShield5 from './polish_4dialects_golden_shield5.json';
import {
  POLISH_SHIELD7_MANIFEST,
  POLISH_SHIELD7_CACHE_PREFIX,
  POLISH_SHIELD7_MAX_CHUNK_CHARS,
  POLISH_SHIELD7_WATCHDOG_MS,
  validatePolishDialectInput,
  sanitizePolishTtsShield4,
  buildPolishShield7CacheKey,
  buildPolishShield7SafeRetryText,
  type PolishDialectKey,
} from './polishShield7Guard';

export {
  POLISH_SHIELD7_MANIFEST,
  POLISH_SHIELD7_CACHE_PREFIX,
  POLISH_SHIELD7_MAX_CHUNK_CHARS,
  POLISH_SHIELD7_WATCHDOG_MS,
  validatePolishDialectInput,
  sanitizePolishTtsShield4,
  buildPolishShield7CacheKey,
  buildPolishShield7SafeRetryText,
  type PolishDialectKey,
};

export interface PolishDialectCompiledPacket {
  dialectKey: PolishDialectKey;
  displayText: string;
  ttsP2gText: string;
  ttsChunks: string[];
  voice: string;
  playbackRate: number;
  preservesPitch: boolean;
  interChunkPauseMs: number;
  cacheKey: string;
}

export interface PolishDialectAudioProfile {
  dialectKey: PolishDialectKey;
  slot: string;
  engineId: string;
  voice: string;
  playbackRate: number;
  preservesPitch: boolean;
  interChunkPauseMs: number;
  splitCommaToPeriod: boolean;
  openerNuance: string;
}

export interface PolishShield5TestCaseResult {
  id: string;
  dialectKey: PolishDialectKey;
  passed: boolean;
  failures: string[];
  displayText: string;
  ttsP2gText: string;
  ttsChunks: string[];
}

export interface PolishShield5SuiteReport {
  suiteName: string;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  results: PolishShield5TestCaseResult[];
}

// [보호막 1 & 7] 단일 불변 SSOT 및 버전 격리 캐시 접두사
export const POLISH_4DIALECTS_CACHE_PREFIX = POLISH_SHIELD7_CACHE_PREFIX;
export const POLISH_4DIALECTS_CONFIG = POLISH_SHIELD7_MANIFEST;

const BLOCK_ID_TO_DIALECT_KEY: Record<string, PolishDialectKey> = {
  B04: 'B04_wielkopolska',
  G04: 'B04_wielkopolska',
  B05: 'B05_podhale_goral',
  G05: 'B05_podhale_goral',
  N01: 'N01_silesian',
  G06: 'N01_silesian',
  N02: 'N02_kuyavian',
  G07: 'N02_kuyavian',
};

export function getPolishDialectKeyForBlockId(blockId?: string): PolishDialectKey | null {
  if (!blockId) return null;
  return BLOCK_ID_TO_DIALECT_KEY[blockId.toUpperCase()] ?? null;
}

export function isPolishExtremeDialectBlock(blockId?: string): boolean {
  return getPolishDialectKeyForBlockId(blockId) !== null;
}

export function getPolishDialectAudioProfile(blockId?: string): PolishDialectAudioProfile | null {
  const key = getPolishDialectKeyForBlockId(blockId);
  if (!key) return null;
  const cfg = POLISH_SHIELD7_MANIFEST.dialects[key];
  return {
    dialectKey: key,
    slot: cfg.slot,
    engineId: cfg.engineId,
    voice: cfg.voice,
    playbackRate: cfg.playbackRate,
    preservesPitch: cfg.preservesPitch,
    interChunkPauseMs: cfg.interChunkPauseMs,
    splitCommaToPeriod: cfg.splitCommaToPeriod,
    openerNuance: cfg.openerNuance,
  };
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

/**
 * 단일 폴란드어 토큰 내에서 Unicode 안전한 어두/어말 경계 정규식을 컴파일한다.
 * JS의 `\b`는 ą/ę/ł/ń/ó/ś/ź/ż/ō를 비-단어 문자로 취급하므로,
 * 단일 토큰 내에서는 선두 `\b` → `^`, 후미 `\b` → `$`로 변환해 100% 정확도를 보장한다.
 */
function compileSingleTokenPolishRule(pattern: string): RegExp {
  const unicodeSafe = pattern.replace(/^\\b/, '^').replace(/\\b$/, '$');
  return new RegExp(unicodeSafe, 'gi');
}

const KNOWN_OPENER_RE = /^(tej|hej|słuchej|sluchej|łoj|loj|jo|tera)[,!]\s+/i;

/**
 * [보호막 4] 사투리별 억양 청크 분할기 (전 청크 85자 이하 + 오독 정제 강제 보장):
 * - N01 실레시아(`splitCommaToPeriod: true`): 쉼표(,) → 마침표(.) 청크 분리 + 160ms 단절 휴지 + ō→o
 * - B05 구랄(`interChunkPauseMs: 120`): desc→dysc / barsc→borsc 오독 차단 + 120ms 산악 휴지
 * - N02 쿠야비(`interChunkPauseMs: 80`): 쉼표 유지(노래 억양) + 85자 이하 안전 서브분할
 * - B04 비엘코폴스카(`interChunkPauseMs: 0`): 경쾌한 발화 + 85자 이하 안전 서브분할
 */
export function buildPolishDialectTtsChunks(
  ttsText: string,
  dialectKey: PolishDialectKey,
): string[] {
  return sanitizePolishTtsShield4(ttsText, dialectKey);
}

// ── [보호막 2 · 3 · 4 · 7 통합: 전 단어 OOV 범용 폴란드 사투리 순수 컴파일러] ────────
export function compilePolishExtremeDialect(
  polishInput: string,
  dialectKey: PolishDialectKey,
  options?: { isSnippet?: boolean },
): PolishDialectCompiledPacket {
  const cfg = POLISH_SHIELD7_MANIFEST.dialects[dialectKey];
  // [보호막 2] 입력 정제 (HTML 엔티티 · 제어문자 · 과잉공백 차단)
  const cleanInput = validatePolishDialectInput(polishInput);
  if (!cleanInput) {
    return {
      dialectKey,
      displayText: '',
      ttsP2gText: '',
      ttsChunks: [],
      voice: cfg.voice,
      playbackRate: cfg.playbackRate,
      preservesPitch: cfg.preservesPitch,
      interChunkPauseMs: cfg.interChunkPauseMs,
      cacheKey: buildPolishShield7CacheKey(dialectKey, '', cfg.voice),
    };
  }

  const tokens =
    cleanInput.match(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźżŌō]+|[^A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźżŌō]+/g) ?? [];

  const lexicalMap: Record<string, string> =
    'lexicalMap' in cfg
      ? (cfg.lexicalMap as Record<string, string>)
      : 'skSafeWordOverrides' in cfg
        ? (cfg.skSafeWordOverrides as Record<string, string>)
        : {};

  const compiledRules = cfg.oovRegexRules.map((r) => ({
    rx: compileSingleTokenPolishRule(r.pattern),
    replace: r.replace,
  }));

  const openerWord = cfg.openerNuance.trim().replace(/[,!]+$/, '').toLowerCase();

  const outTokens = tokens.map((tok, idx) => {
    if (!/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźżŌō]/.test(tok)) return tok;
    const low = tok.toLowerCase();

    // 이미 붙은 고유 서두 추임새(Tej, / Hej, / Słuchej, / Łoj,)는 재변환 금지 (멱등성 보장)
    const nextTok = tokens[idx + 1] ?? '';
    if (idx === 0 && openerWord && low === openerWord && /^[,!]/.test(nextTok)) {
      return tok;
    }

    // 1) 사투리 핵심 어휘 우선 치환
    if (Object.prototype.hasOwnProperty.call(lexicalMap, low)) {
      return preserveCase(tok, lexicalMap[low]);
    }

    // 2) 미등록 OOV 전 단어 범용 음운 규칙 순차 적용
    let word = low;
    for (const r of compiledRules) {
      word = word.replace(r.rx, r.replace);
    }
    return preserveCase(tok, word);
  });

  let compiled = outTokens.join('').replace(/\s+/g, ' ').trim();

  // 사투리 고유 서두 뉘앙스 부여 (단어 스니펫이 아니고 이미 추임새가 붙어있지 않을 때)
  if (!options?.isSnippet && cfg.openerNuance) {
    const alreadyHasThisOpener =
      openerWord.length > 0 &&
      (compiled.toLowerCase().startsWith(`${openerWord},`) ||
        compiled.toLowerCase().startsWith(`${openerWord}!`));
    if (!alreadyHasThisOpener && !KNOWN_OPENER_RE.test(compiled)) {
      const loweredFirst =
        compiled.length > 1 ? compiled[0].toLowerCase() + compiled.slice(1) : compiled;
      compiled = `${cfg.openerNuance}${loweredFirst}`;
    } else if (!alreadyHasThisOpener && KNOWN_OPENER_RE.test(compiled)) {
      const body = compiled.replace(KNOWN_OPENER_RE, '').trim();
      if (body) {
        const loweredFirst = body.length > 1 ? body[0].toLowerCase() + body.slice(1) : body;
        compiled = `${cfg.openerNuance}${loweredFirst}`;
      }
    }
  }

  // [보호막 4] sk-SK/pl-PL 오독 차단(desc→dysc, barsc→borsc, ō→o) + 85자 서브분할
  const ttsChunks = sanitizePolishTtsShield4(compiled, dialectKey);
  const ttsP2gText = ttsChunks.join(' ');
  // [보호막 7] 버전·파라미터 격리 캐시 키
  const cacheKey = buildPolishShield7CacheKey(dialectKey, ttsP2gText, cfg.voice);

  return {
    dialectKey,
    displayText: compiled,
    ttsP2gText,
    ttsChunks,
    voice: cfg.voice,
    playbackRate: cfg.playbackRate,
    preservesPitch: cfg.preservesPitch,
    interChunkPauseMs: cfg.interChunkPauseMs,
    cacheKey,
  };
}

// ── [보호막 5] 폴란드 4대 사투리 골든 회귀 테스트 실행기 (PL01~PL05) ─────────────────
export function runPolishShield5GoldenSelfTest(): PolishShield5SuiteReport {
  const results: PolishShield5TestCaseResult[] = goldenShield5.tests.map((tc) => {
    const dialectKey = tc.dialectKey as PolishDialectKey;
    const packet = compilePolishExtremeDialect(tc.input, dialectKey);
    const failures: string[] = [];

    if ('expectedVoice' in tc && tc.expectedVoice && packet.voice !== tc.expectedVoice) {
      failures.push(`voice mismatch: expected ${tc.expectedVoice}, got ${packet.voice}`);
    }
    if ('expectedRate' in tc && typeof tc.expectedRate === 'number' && packet.playbackRate !== tc.expectedRate) {
      failures.push(`rate mismatch: expected ${tc.expectedRate}, got ${packet.playbackRate}`);
    }
    if (
      'expectedMinChunks' in tc &&
      typeof tc.expectedMinChunks === 'number' &&
      packet.ttsChunks.length < tc.expectedMinChunks
    ) {
      failures.push(
        `chunk count mismatch: expected >= ${tc.expectedMinChunks}, got ${packet.ttsChunks.length}`,
      );
    }

    const oversized = packet.ttsChunks.find((c) => c.length > POLISH_SHIELD7_MAX_CHUNK_CHARS);
    if (oversized) {
      failures.push(`chunk exceeded ${POLISH_SHIELD7_MAX_CHUNK_CHARS} chars (${oversized.length})`);
    }

    const combinedLower = `${packet.displayText} ${packet.ttsP2gText}`.toLowerCase();
    for (const req of tc.mustContain ?? []) {
      if (!combinedLower.includes(req.toLowerCase())) {
        failures.push(`missing required token "${req}"`);
      }
    }

    if ('mustNotContain' in tc && Array.isArray(tc.mustNotContain)) {
      const ttsLower = packet.ttsP2gText.toLowerCase();
      for (const bad of tc.mustNotContain) {
        if (ttsLower.includes(bad.toLowerCase())) {
          failures.push(`forbidden token "${bad}" leaked into ttsP2gText`);
        }
      }
    }

    if (!packet.cacheKey.startsWith(POLISH_SHIELD7_CACHE_PREFIX)) {
      failures.push(`cacheKey missing prefix ${POLISH_SHIELD7_CACHE_PREFIX}`);
    }

    return {
      id: tc.id,
      dialectKey,
      passed: failures.length === 0,
      failures,
      displayText: packet.displayText,
      ttsP2gText: packet.ttsP2gText,
      ttsChunks: packet.ttsChunks,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: goldenShield5.suiteName,
    passedCount,
    totalCount: results.length,
    allPassed: passedCount === results.length,
    results,
  };
}

// ── [오디오 재생기 피치·속도 극한 차별화 적용] ──────────────────────────────────
export function applyPolishDialectAudioProfile(
  audioEl: HTMLAudioElement,
  packet: Pick<PolishDialectCompiledPacket, 'playbackRate' | 'preservesPitch'>,
): void {
  const clamped = Math.min(1.15, Math.max(0.75, packet.playbackRate));
  const apply = () => {
    const anyAudio = audioEl as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    anyAudio.preservesPitch = packet.preservesPitch;
    anyAudio.mozPreservesPitch = packet.preservesPitch;
    anyAudio.webkitPreservesPitch = packet.preservesPitch;
    audioEl.playbackRate = clamped;
  };
  apply();
  audioEl.onplaying = apply;
}
