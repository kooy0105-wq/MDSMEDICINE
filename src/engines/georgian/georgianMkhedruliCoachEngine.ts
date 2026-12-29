// MDSMEDICINE · 쥐룡기어 V1.04 — 🇬🇪 조지아어(ქართული · N47 / KA) 음헤드룰리(Mkhedruli) 방출음·구개수음 코치 & 무끊김 TTS 엔진
// - Primary: ka-GE-GiorgiNeural (♂) / Secondary: ka-GE-EkaNeural (♀), 기본 0.96x, preservesPitch=true
// - 240자 무끊김 청크 정책 + 순수 음헤드룰리(\u10D0-\u10FF) TTS 방화벽
// - 33자 음헤드룰리 완비: 6대 방출음(პ p', ტ t', კ k', წ ts', ჭ ch', ყ q') + 2대 구개수음(ღ gh, ხ kh) 라틴 전사 & 한글 발음 코치

import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';

export const GEORGIAN_PRIMARY_VOICE = 'ka-GE-GiorgiNeural';
export const GEORGIAN_SECONDARY_VOICE = 'ka-GE-EkaNeural';
export const GEORGIAN_TTS_RATE = 0.96;
export const GEORGIAN_PRESERVES_PITCH = true;
export const GEORGIAN_INTER_CHUNK_PAUSE_MS = 85;
export const GEORGIAN_MAX_CHUNK_CHARS = 240;
export const GEORGIAN_CACHE_PREFIX = 'v104_ka_mkhedruli_v1::';

export type MkhedruliCategory =
  | 'ejective'
  | 'uvular'
  | 'ejective_uvular'
  | 'aspirated'
  | 'voiced'
  | 'sonorant'
  | 'vowel';

export interface MkhedruliLetterInfo {
  char: string;
  latin: string;
  ipa: string;
  koInitial: string; // 단독/어두 한글 발음 표기
  koCluster: string; // 자음군 내 음절 표기 (예: 므, 트, 끄)
  category: MkhedruliCategory;
  nameKo: string;
}

export const MKHEDRULI_ALPHABET: Record<string, MkhedruliLetterInfo> = {
  ა: { char: 'ა', latin: 'a', ipa: 'ɑ', koInitial: '아', koCluster: '아', category: 'vowel', nameKo: '모음 a' },
  ბ: { char: 'ბ', latin: 'b', ipa: 'b', koInitial: 'ㅂ', koCluster: '브', category: 'voiced', nameKo: '유성 양순음 b' },
  გ: { char: 'გ', latin: 'g', ipa: 'ɡ', koInitial: 'ㄱ', koCluster: '그', category: 'voiced', nameKo: '유성 연구개음 g' },
  დ: { char: 'დ', latin: 'd', ipa: 'd', koInitial: 'ㄷ', koCluster: '드', category: 'voiced', nameKo: '유성 치경음 d' },
  ე: { char: 'ე', latin: 'e', ipa: 'ɛ', koInitial: '에', koCluster: '에', category: 'vowel', nameKo: '모음 e' },
  ვ: { char: 'ვ', latin: 'v', ipa: 'v', koInitial: 'ㅂ', koCluster: '브', category: 'sonorant', nameKo: '순치 마찰음 v' },
  ზ: { char: 'ზ', latin: 'z', ipa: 'z', koInitial: 'ㅈ', koCluster: '즈', category: 'voiced', nameKo: '유성 치경 마찰음 z' },
  თ: { char: 'თ', latin: 't', ipa: 'tʰ', koInitial: 'ㅌ', koCluster: '트', category: 'aspirated', nameKo: '유기 치경음 tʰ' },
  ი: { char: 'ი', latin: 'i', ipa: 'i', koInitial: '이', koCluster: '이', category: 'vowel', nameKo: '모음 i' },
  კ: { char: 'კ', latin: "k'", ipa: 'kʼ', koInitial: 'ㄲ', koCluster: '끄', category: 'ejective', nameKo: "방출음 k' [kʼ]" },
  ლ: { char: 'ლ', latin: 'l', ipa: 'l', koInitial: 'ㄹ', koCluster: '를', category: 'sonorant', nameKo: '설측음 l' },
  მ: { char: 'მ', latin: 'm', ipa: 'm', koInitial: 'ㅁ', koCluster: '므', category: 'sonorant', nameKo: '비음 m' },
  ნ: { char: 'ნ', latin: 'n', ipa: 'n', koInitial: 'ㄴ', koCluster: '느', category: 'sonorant', nameKo: '비음 n' },
  ო: { char: 'ო', latin: 'o', ipa: 'ɔ', koInitial: '오', koCluster: '오', category: 'vowel', nameKo: '모음 o' },
  პ: { char: 'პ', latin: "p'", ipa: 'pʼ', koInitial: 'ㅃ', koCluster: '쁘', category: 'ejective', nameKo: "방출음 p' [pʼ]" },
  ჟ: { char: 'ჟ', latin: 'zh', ipa: 'ʒ', koInitial: 'ㅈ', koCluster: '즈', category: 'voiced', nameKo: '유성 후치경음 ʒ' },
  რ: { char: 'რ', latin: 'r', ipa: 'r', koInitial: 'ㄹ', koCluster: '르', category: 'sonorant', nameKo: '전동음 r' },
  ს: { char: 'ს', latin: 's', ipa: 's', koInitial: 'ㅅ', koCluster: '스', category: 'aspirated', nameKo: '무성 마찰음 s' },
  ტ: { char: 'ტ', latin: "t'", ipa: 'tʼ', koInitial: 'ㄸ', koCluster: '뜨', category: 'ejective', nameKo: "방출음 t' [tʼ]" },
  უ: { char: 'უ', latin: 'u', ipa: 'u', koInitial: '우', koCluster: '우', category: 'vowel', nameKo: '모음 u' },
  ფ: { char: 'ფ', latin: 'p', ipa: 'pʰ', koInitial: 'ㅍ', koCluster: '프', category: 'aspirated', nameKo: '유기 양순음 pʰ' },
  ქ: { char: 'ქ', latin: 'k', ipa: 'kʰ', koInitial: 'ㅋ', koCluster: '크', category: 'aspirated', nameKo: '유기 연구개음 kʰ' },
  ღ: { char: 'ღ', latin: 'gh', ipa: 'ʁ', koInitial: 'ㄱ', koCluster: '그(ღ)', category: 'uvular', nameKo: '유성 구개수음 gh [ʁ]' },
  ყ: { char: 'ყ', latin: "q'", ipa: 'qʼ', koInitial: 'ㄲ', koCluster: "끄(q')", category: 'ejective_uvular', nameKo: "구개수 방출음 q' [qʼ]" },
  შ: { char: 'შ', latin: 'sh', ipa: 'ʃ', koInitial: 'ㅅ', koCluster: '슈', category: 'aspirated', nameKo: '무성 후치경음 ʃ' },
  ჩ: { char: 'ჩ', latin: 'ch', ipa: 'tʃʰ', koInitial: 'ㅊ', koCluster: '츠', category: 'aspirated', nameKo: '유기 파찰음 tʃʰ' },
  ც: { char: 'ც', latin: 'ts', ipa: 'tsʰ', koInitial: 'ㅊ', koCluster: '츠', category: 'aspirated', nameKo: '유기 치경 파찰음 tsʰ' },
  ძ: { char: 'ძ', latin: 'dz', ipa: 'dz', koInitial: 'ㅈ', koCluster: '즈', category: 'voiced', nameKo: '유성 파찰음 dz' },
  წ: { char: 'წ', latin: "ts'", ipa: 'tsʼ', koInitial: 'ㅉ', koCluster: '쯔', category: 'ejective', nameKo: "방출 파찰음 ts' [tsʼ]" },
  ჭ: { char: 'ჭ', latin: "ch'", ipa: 'tʃʼ', koInitial: 'ㅉ', koCluster: '쯔', category: 'ejective', nameKo: "방출 후치경음 ch' [tʃʼ]" },
  ხ: { char: 'ხ', latin: 'kh', ipa: 'χ', koInitial: 'ㅎ', koCluster: '흐(χ)', category: 'uvular', nameKo: '무성 구개수음 kh [χ]' },
  ჯ: { char: 'ჯ', latin: 'j', ipa: 'dʒ', koInitial: 'ㅈ', koCluster: '즈', category: 'voiced', nameKo: '유성 후치경 파찰음 dʒ' },
  ჰ: { char: 'ჰ', latin: 'h', ipa: 'h', koInitial: 'ㅎ', koCluster: '흐', category: 'aspirated', nameKo: '성문 마찰음 h' },
};

const CHOSEONG_INDEX: Record<string, number> = {
  ㄱ: 0,
  ㄲ: 1,
  ㄴ: 2,
  ㄷ: 3,
  ㄸ: 4,
  ㄹ: 5,
  ㅁ: 6,
  ㅂ: 7,
  ㅃ: 8,
  ㅅ: 9,
  ㅆ: 10,
  ㅇ: 11,
  ㅈ: 12,
  ㅉ: 13,
  ㅊ: 14,
  ㅋ: 15,
  ㅌ: 16,
  ㅍ: 17,
  ㅎ: 18,
};

const VOWEL_TO_JUNGSEONG: Record<string, number> = {
  ა: 0, // ㅏ
  ე: 5, // ㅔ
  ი: 20, // ㅣ
  ო: 8, // ㅗ
  უ: 13, // ㅜ
};

// sh/ch/j/zh + a/o/u 자연 구개음화 한글 모음 보정
const PALATAL_CONSONANTS = new Set(['შ', 'ჟ']);

function composeHangul(cho: string, jungIdx: number, jongIdx = 0): string {
  const choIdx = CHOSEONG_INDEX[cho] ?? 11;
  return String.fromCharCode(0xac00 + choIdx * 21 * 28 + jungIdx * 28 + jongIdx);
}

function isMkhedruliVowel(ch: string): boolean {
  return ch === 'ა' || ch === 'ე' || ch === 'ი' || ch === 'ო' || ch === 'უ';
}

export function transliterateGeorgianWordToLatin(word: string): string {
  let out = '';
  for (const ch of word) {
    const info = MKHEDRULI_ALPHABET[ch];
    out += info ? info.latin : ch;
  }
  return out;
}

export function transliterateGeorgianWordToKorean(word: string): string {
  const chars = Array.from(word);
  let out = '';
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    const info = MKHEDRULI_ALPHABET[ch];

    if (!info) {
      out += ch;
      i += 1;
      continue;
    }

    if (isMkhedruliVowel(ch)) {
      const jung = VOWEL_TO_JUNGSEONG[ch] ?? 0;
      out += composeHangul('ㅇ', jung);
      i += 1;
      continue;
    }

    const next = chars[i + 1];
    if (next && isMkhedruliVowel(next)) {
      let jung = VOWEL_TO_JUNGSEONG[next] ?? 0;
      // შ + ა/ო/უ → 샤/쇼/슈, ჟ + ა/ო/უ → 쟈/죠/쥬
      if (PALATAL_CONSONANTS.has(ch)) {
        if (next === 'ა') jung = 2; // ㅑ
        else if (next === 'ო') jung = 12; // ㅛ
        else if (next === 'უ') jung = 17; // ㅠ
      }
      // 자음+모음 뒤에 단순 비음/유음 받침(ნ, მ, ლ)이 오고 그 뒤가 자음이거나 어말이면 받침으로 결합
      const afterVowel = chars[i + 2];
      const afterAfter = chars[i + 3];
      let jongIdx = 0;
      let consumed = 2;
      if (
        afterVowel &&
        (afterVowel === 'ნ' || afterVowel === 'მ' || afterVowel === 'ლ') &&
        (!afterAfter || !isMkhedruliVowel(afterAfter))
      ) {
        if (afterVowel === 'ნ') jongIdx = 4; // ㄴ
        else if (afterVowel === 'მ') jongIdx = 16; // ㅁ
        else if (afterVowel === 'ლ') jongIdx = 8; // ㄹ
        consumed = 3;
      }

      // 특수 구개수음·방출 파찰음 가독성 보강
      if (ch === 'წ') {
        out += composeHangul('ㅉ', jung, jongIdx);
      } else if (ch === 'ც') {
        out += composeHangul('ㅊ', jung, jongIdx);
      } else if (ch === 'ძ') {
        out += composeHangul('ㅈ', jung, jongIdx);
      } else if (ch === 'ღ') {
        out += composeHangul('ㄱ', jung, jongIdx);
      } else if (ch === 'ხ') {
        out += composeHangul('ㅎ', jung, jongIdx);
      } else if (ch === 'ყ') {
        out += composeHangul('ㄲ', jung, jongIdx);
      } else {
        out += composeHangul(info.koInitial, jung, jongIdx);
      }
      i += consumed;
      continue;
    }

    // 단독 자음 또는 자음군 내부
    if (ch === 'რ') {
      out += '르';
    } else if (ch === 'ღ') {
      out += '그';
    } else if (ch === 'ხ') {
      out += '흐';
    } else if (ch === 'ყ') {
      out += '끄';
    } else {
      out += info.koCluster;
    }
    i += 1;
  }

  return out;
}

/**
 * 조지아어 Edge TTS 전송 전용 정제기:
 * - HTML 엔티티 및 괄호 메모 제거
 * - 순수 조지아어 음헤드룰리(\u10D0-\u10FF), 숫자, 안전 문장부호(.,!?;:-–—)만 통과
 * - 라틴/한글 잔여 문자가 음헤드룰리 문장에 섞여 TTS가 철자 낭독하는 현상 원천 차단
 */
export function sanitizeForGeorgianTTS(rawText: string): string {
  const decoded = decodeHtmlEntities(rawText || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!decoded) return '';

  const hasMkhedruli = /[\u10D0-\u10FF]/.test(decoded);
  if (!hasMkhedruli) {
    return decoded;
  }

  const pure = decoded
    .replace(/[^\u10D0-\u10FF0-9\s.,!?;:\-–—'"«»]/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  return pure || decoded;
}

/**
 * 조지아어 240자 무끊김 청크 분할기:
 * - 240자 이하 문장은 절대로 쪼개지 않고 단일 Edge TTS 요청으로 자연 호흡 완주
 */
export function splitGeorgianTextIntoSafeChunks(
  rawText: string,
  maxChars = GEORGIAN_MAX_CHUNK_CHARS,
): string[] {
  const clean = sanitizeForGeorgianTTS(rawText);
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let buf = '';

  for (const s of sentences) {
    if (s.length > maxChars) {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      const words = s.split(/\s+/).filter(Boolean);
      let wBuf = '';
      for (const w of words) {
        if (wBuf && wBuf.length + 1 + w.length > maxChars) {
          chunks.push(wBuf);
          wBuf = w;
        } else {
          wBuf = wBuf ? `${wBuf} ${w}` : w;
        }
      }
      if (wBuf) chunks.push(wBuf);
    } else if (buf && buf.length + 1 + s.length > maxChars) {
      chunks.push(buf);
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

export interface GeorgianWordChip {
  original: string;
  latin: string;
  korean: string;
  ttsText: string;
  ejectives: string[];
  uvulars: string[];
  hasSpecialConsonant: boolean;
  coachTip: string;
}

export interface GeorgianCoachPacket {
  rawMkhedruli: string;
  latinTranscription: string;
  koreanPronunciation: string;
  speechText: string;
  ejectiveCount: number;
  uvularCount: number;
  effectiveRate: number;
  maxChunkChars: number;
  chips: GeorgianWordChip[];
}

export function compileGeorgianCoachPacket(rawText: string): GeorgianCoachPacket {
  const rawMkhedruli = decodeHtmlEntities(rawText || '').replace(/\s+/g, ' ').trim();
  const speechText = sanitizeForGeorgianTTS(rawMkhedruli);

  if (!rawMkhedruli) {
    return {
      rawMkhedruli: '',
      latinTranscription: '',
      koreanPronunciation: '',
      speechText: '',
      ejectiveCount: 0,
      uvularCount: 0,
      effectiveRate: GEORGIAN_TTS_RATE,
      maxChunkChars: GEORGIAN_MAX_CHUNK_CHARS,
      chips: [],
    };
  }

  const tokens = rawMkhedruli.split(/\s+/).filter(Boolean);
  const latinWords: string[] = [];
  const koreanWords: string[] = [];
  const chips: GeorgianWordChip[] = [];
  let ejectiveCount = 0;
  let uvularCount = 0;

  for (const token of tokens) {
    const cleanWord = token.replace(/^[^\u10D0-\u10FF]+|[^\u10D0-\u10FF]+$/g, '');
    const latin = transliterateGeorgianWordToLatin(token);
    const korean = transliterateGeorgianWordToKorean(token);
    latinWords.push(latin);
    koreanWords.push(korean);

    const ejectives: string[] = [];
    const uvulars: string[] = [];
    for (const ch of cleanWord) {
      const info = MKHEDRULI_ALPHABET[ch];
      if (!info) continue;
      if (info.category === 'ejective') {
        ejectives.push(`${ch}(${info.latin})`);
        ejectiveCount += 1;
      } else if (info.category === 'uvular') {
        uvulars.push(`${ch}(${info.latin})`);
        uvularCount += 1;
      } else if (info.category === 'ejective_uvular') {
        ejectives.push(`${ch}(${info.latin})`);
        uvulars.push(`${ch}(${info.latin})`);
        ejectiveCount += 1;
        uvularCount += 1;
      }
    }

    const hasSpecialConsonant = ejectives.length > 0 || uvulars.length > 0;
    const tipParts: string[] = [];
    if (ejectives.length > 0) {
      tipParts.push(
        `방출음 ${Array.from(new Set(ejectives)).join(', ')} — 성문을 순간 닫았다가 공기압으로 또렷하게 터뜨려 발음하세요.`,
      );
    }
    if (uvulars.length > 0) {
      tipParts.push(
        `구개수음 ${Array.from(new Set(uvulars)).join(', ')} — 목젖 깊은 곳을 울리며 마찰시켜(gh [ʁ] / kh [χ]) 조지아 특유의 울림을 살리세요.`,
      );
    }
    if (tipParts.length === 0) {
      tipParts.push(
        '조지아어는 음헤드룰리 1자 1음 규칙이며 모든 모음(ა/ე/ი/ო/უ)을 약화 없이 또렷하게 발음합니다.',
      );
    }

    chips.push({
      original: token,
      latin,
      korean,
      ttsText: sanitizeForGeorgianTTS(cleanWord || token),
      ejectives: Array.from(new Set(ejectives)),
      uvulars: Array.from(new Set(uvulars)),
      hasSpecialConsonant,
      coachTip: tipParts.join(' '),
    });
  }

  return {
    rawMkhedruli,
    latinTranscription: latinWords.join(' '),
    koreanPronunciation: koreanWords.join(' '),
    speechText,
    ejectiveCount,
    uvularCount,
    effectiveRate: GEORGIAN_TTS_RATE,
    maxChunkChars: GEORGIAN_MAX_CHUNK_CHARS,
    chips,
  };
}
