// MDSMEDICINE · 쥐룡기어 V1.03 — 블록 G34 (engineId: N11 타지키스탄어 ★ Тоҷикӣ)
// 페르시아어(fa-IR) 완전 제거 ➔ uz-UZ-MadinaNeural 기반 타지크어 1:1 IPA & 두샨베 억양 P2G 컴파일러

import manifestRaw from './g34_tajik_uz_ipa_manifest.json';
import goldenRaw from './g34_tajik_uz_ipa_golden.json';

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

export const G34_TAJIK_UZ_IPA_MANIFEST = deepFreeze(manifestRaw);
export const G34_TAJIK_UZ_IPA_GOLDEN = deepFreeze(goldenRaw);
export const G34_TAJIK_CACHE_PREFIX = G34_TAJIK_UZ_IPA_MANIFEST.cachePrefix;
export const G34_TAJIK_PLAYBACK_RATE = G34_TAJIK_UZ_IPA_MANIFEST.ttsConfig.playbackRate; // 0.94
export const G34_TAJIK_PRESERVES_PITCH = G34_TAJIK_UZ_IPA_MANIFEST.ttsConfig.preservesPitch; // false
export const G34_TAJIK_INTER_CHUNK_PAUSE_MS =
  G34_TAJIK_UZ_IPA_MANIFEST.ttsConfig.interChunkPauseMs; // 90

const TAJIK_VOWELS = new Set(['а', 'е', 'ё', 'и', 'ӣ', 'о', 'у', 'ӯ', 'э', 'ю', 'я']);

const TAJIK_CYRILLIC_TO_UZ_LATIN: Record<string, string> = {
  'а': 'a',
  'б': 'b',
  'в': 'v',
  'г': 'g',
  'ғ': 'gʻ',
  'д': 'd',
  'ё': 'yo',
  'ж': 'j',
  'з': 'z',
  'и': 'i',
  'ӣ': 'i',
  'й': 'y',
  'к': 'k',
  'қ': 'q',
  'л': 'l',
  'м': 'm',
  'н': 'n',
  'о': 'o',
  'п': 'p',
  'р': 'r',
  'с': 's',
  'т': 't',
  'у': 'u',
  'ӯ': 'oʻ',
  'ф': 'f',
  'х': 'x',
  'ҳ': 'h',
  'ц': 'ts',
  'ч': 'ch',
  'ҷ': 'j',
  'ш': 'sh',
  'щ': 'shch',
  'ъ': 'ʼ',
  'ы': 'i',
  'ь': '',
  'э': 'e',
  'ю': 'yu',
  'я': 'ya',
};

function preserveWordCase(orig: string, mapped: string): string {
  if (!orig || !mapped) return mapped;
  const isFirstUpper = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isFirstUpper ? mapped[0].toUpperCase() + mapped.slice(1) : mapped;
}

/**
 * 단일 타지크어 키릴 단어를 우즈베크어 TTS(uz-UZ)가 타지크어 IPA로 정확히 발화하도록 변환
 */
export function convertTajikWordToUzbekIpa(word: string): string {
  const lower = word.toLowerCase();
  let out = '';

  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    const prev = i > 0 ? lower[i - 1] : '';

    if (ch === 'е') {
      // 어두, 모음 뒤, ъ/ь 뒤의 е는 'ye', 자음 뒤의 е는 'e' (타지크 정음 [je]/[e])
      if (i === 0 || TAJIK_VOWELS.has(prev) || prev === 'ъ' || prev === 'ь') {
        out += 'ye';
      } else {
        out += 'e';
      }
      continue;
    }

    if (ch in TAJIK_CYRILLIC_TO_UZ_LATIN) {
      out += TAJIK_CYRILLIC_TO_UZ_LATIN[ch];
    } else {
      out += ch;
    }
  }

  // 타지크어 억양·발음 미세 보정 (성문 파열음 중복 및 비정상 모음 연쇄 정리)
  out = out
    .replace(/ʼʼ+/g, 'ʼ')
    .replace(/oʻoʻ/g, 'oʻ');

  return preserveWordCase(word, out);
}

/**
 * 타지크어 전체 문장 ➔ uz-UZ-MadinaNeural용 타지크 IPA & 두샨베 억양 P2G 컴파일러
 */
export function compileTajikToUzbekIpaTts(tajikCyrillicText: string): string {
  const clean = (tajikCyrillicText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  // 키릴 단어 토큰만 1:1 치환하고 구두점·공백은 그대로 유지해 타지크 문장 호흡 보존
  return clean.replace(/[А-Яа-яЁёҒғӢӣҚқӮӯҲҳҶҷ]+/g, (token) =>
    convertTajikWordToUzbekIpa(token),
  );
}

/**
 * G34(N11) 타지크어 두샨베 억양 오디오 프로파일 적용 (playbackRate=0.94, preservesPitch=false)
 */
export function applyTajikDushanbeAudioProfile(
  audio: HTMLAudioElement,
  rate = G34_TAJIK_PLAYBACK_RATE,
): void {
  const ext = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    mozPreservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
  };
  ext.preservesPitch = G34_TAJIK_PRESERVES_PITCH;
  ext.mozPreservesPitch = G34_TAJIK_PRESERVES_PITCH;
  ext.webkitPreservesPitch = G34_TAJIK_PRESERVES_PITCH;
  audio.playbackRate = rate;
  audio.defaultPlaybackRate = rate;
}

export function buildG34TajikCacheKey(voice: string, ttsText: string): string {
  return `${G34_TAJIK_CACHE_PREFIX}${voice}::${ttsText.trim()}`;
}

export interface G34TajikGoldenTestResult {
  id: string;
  input: string;
  expectedTts: string;
  actualTts: string;
  passed: boolean;
}

/**
 * [G34 골든 검증기] g34_tajik_uz_ipa_golden.json (TJ01~TJ03) 100% 검증
 */
export function runG34TajikUzIpaGoldenSelfTest(): {
  suiteName: string;
  total: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  results: G34TajikGoldenTestResult[];
} {
  const results: G34TajikGoldenTestResult[] = G34_TAJIK_UZ_IPA_GOLDEN.tests.map((tc) => {
    const actualTts = compileTajikToUzbekIpaTts(tc.input);
    return {
      id: tc.id,
      input: tc.input,
      expectedTts: tc.expectedTts,
      actualTts,
      passed: actualTts === tc.expectedTts,
    };
  });
  const passedCount = results.filter((r) => r.passed).length;
  return {
    suiteName: G34_TAJIK_UZ_IPA_GOLDEN.suiteName,
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    allPassed: passedCount === results.length,
    results,
  };
}
