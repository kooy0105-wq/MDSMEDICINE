// MDSMEDICINE · 쥐룡기어 V1.03 — 폴란드 4대 사투리 7중 소프트웨어 보호막(7-Layer Shield) 런타임 가드
// - [보호막 1] SSOT 깊은 불변 잠금 (deepFreeze(Object.freeze))
// - [보호막 2] 입력·스키마 런타임 정제 (validatePolishDialectInput)
// - [보호막 4] sk-SK/pl-PL TTS 오독(desc→dysc, barsc→borsc, ō→o) 차단 + 85자 서브분할 (sanitizePolishTtsShield4)
// - [보호막 7] 버전·파라미터 격리 캐시 키 (pl_4dialects_shield7_v103::) & 안전 폴백 문자열 정제

import manifestRaw from './polish_4dialects_shield7_manifest.json';

function deepFreeze<T>(obj: T): Readonly<T> {
  if (obj && typeof obj === 'object') {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      if (val && typeof val === 'object' && !Object.isFrozen(val)) {
        deepFreeze(val);
      }
    }
  }
  return obj;
}

// [보호막 1] SSOT 런타임 불변 잠금 (Object.freeze 재귀 적용)
export const POLISH_SHIELD7_MANIFEST = deepFreeze(manifestRaw);

export type PolishDialectKey = keyof typeof manifestRaw.dialects;

export const POLISH_SHIELD7_CACHE_PREFIX =
  POLISH_SHIELD7_MANIFEST.shieldPolicy.layer7_cachePrefix;

export const POLISH_SHIELD7_MAX_CHUNK_CHARS =
  POLISH_SHIELD7_MANIFEST.shieldPolicy.ttsWorkerLock.maxChunkChars;

export const POLISH_SHIELD7_WATCHDOG_MS =
  POLISH_SHIELD7_MANIFEST.shieldPolicy.ttsWorkerLock.watchdogTimeoutMs;

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

// [보호막 2] 입력 문자열 정제 가드 (HTML 엔티티 · 제어문자 · 과잉공백 차단)
export function validatePolishDialectInput(raw: string): string {
  return (raw || '')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitChunkWithinLimit(chunk: string, maxLen: number): string[] {
  const trimmed = chunk.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxLen) return [trimmed];

  // 1차: 구두점 경계 분할
  const parts = trimmed.split(/(?<=[.,;!?])\s+/).filter(Boolean);
  if (parts.length > 1) {
    const grouped: string[] = [];
    let buf = '';
    for (const p of parts) {
      if (!buf) {
        buf = p;
      } else if (buf.length + 1 + p.length <= maxLen) {
        buf += ' ' + p;
      } else {
        grouped.push(...(buf.length > maxLen ? splitChunkWithinLimit(buf, maxLen) : [buf]));
        buf = p;
      }
    }
    if (buf) {
      grouped.push(...(buf.length > maxLen ? splitChunkWithinLimit(buf, maxLen) : [buf]));
    }
    if (grouped.length > 0) return grouped;
  }

  // 2차: 구두점 없는 초장문은 단어 공백 기준으로 85자 이하 안전 분할
  const words = trimmed.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxLen) {
      cur += ' ' + w;
    } else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  return out;
}

// [보호막 4] sk-SK / pl-PL TTS 오독(desc→dysc, barsc→borsc, ō→o) 및 502 방지 정제기 + 85자 안전 서브분할
export function sanitizePolishTtsShield4(text: string, dialectKey: PolishDialectKey): string[] {
  let clean = validatePolishDialectInput(text)
    .replace(/ō/g, 'o')
    .replace(/Ō/g, 'O')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return [];

  if (dialectKey === 'B05_podhale_goral') {
    clean = clean
      .replace(/(?<![A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż])desc(?![A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż])/gi, (m) =>
        preserveCase(m, 'dysc'),
      )
      .replace(/(?<![A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż])barsc(?![A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż])/gi, (m) =>
        preserveCase(m, 'borsc'),
      );
  }

  const cfg = POLISH_SHIELD7_MANIFEST.dialects[dialectKey];
  const maxLen = POLISH_SHIELD7_MAX_CHUNK_CHARS; // 85자

  // G06(N01) 실레시아: 쉼표→마침표 단절 청크 분리 + 모든 청크 85자 이하 강제 보장
  if (cfg.splitCommaToPeriod) {
    const rawClauses = clean
      .replace(/!+/g, '.')
      .split(/(?<=[.?,])\s+/)
      .map((c) => c.trim().replace(/,+$/, '.'))
      .filter(Boolean)
      .map((c) => (/[.?]$/.test(c) ? c : `${c}.`));

    return rawClauses.flatMap((clause) => splitChunkWithinLimit(clause, maxLen));
  }

  // G05(B05) 구랄: 산악 호흡 청크 분할 + 85자 이하 강제 보장
  if (dialectKey === 'B05_podhale_goral') {
    const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
    const clauses = sentences.flatMap((s) =>
      s.length > 48 && /,\s+/.test(s) ? s.split(/(?<=,)\s+/) : [s],
    );
    return clauses.flatMap((c) => splitChunkWithinLimit(c, maxLen));
  }

  // G04(B04) 비엘코폴스카 & G07(N02) 쿠야비: 85자 이하 안전 서브분할
  return splitChunkWithinLimit(clean, maxLen);
}

// [보호막 7] TTS 2차 재시도용 하이픈·특수구두점 정제 안전 문자열 생성기
export function buildPolishShield7SafeRetryText(
  ttsText: string,
  dialectKey: PolishDialectKey,
): string {
  const sanitized = sanitizePolishTtsShield4(ttsText, dialectKey).join(' ');
  return sanitized
    .replace(/[—–\-/\\"'«»“”()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// [보호막 7] 버전·파라미터 격리 캐시 키 생성기 (pl_4dialects_shield7_v103::)
export function buildPolishShield7CacheKey(
  dialectKey: PolishDialectKey,
  ttsText: string,
  voiceOverride?: string,
): string {
  const cfg = POLISH_SHIELD7_MANIFEST.dialects[dialectKey];
  const prefix = POLISH_SHIELD7_MANIFEST.shieldPolicy.layer7_cachePrefix;
  const activeVoice = (voiceOverride || cfg.voice).trim();
  const normalizedTts = sanitizePolishTtsShield4(ttsText, dialectKey).join(' ');
  return `${prefix}${dialectKey}::${activeVoice}::r${cfg.playbackRate}::pp${cfg.preservesPitch ? 1 : 0}::${normalizedTts}`;
}
