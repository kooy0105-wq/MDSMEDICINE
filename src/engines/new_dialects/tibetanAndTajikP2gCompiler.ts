// MDSMEDICINE · 쥐룡기어 V1.03 — 티베트어(G24/N07 → ne-NP 데바나가리 P2G) & 타지키스탄어(G34/N11 → fa-IR 페르시아 P2G) 컴파일러

import newRules from './new_dialects_p2g_rules_v103.json';

// 티베트 하부결합 자음(Subjoined Consonants U+0F90~U+0FBC)을 데바나가리 안전 음가로 매핑
const TIBETAN_SUBJOINED_TO_DEVANAGARI: Record<string, string> = {
  '\u0F90': 'क',
  '\u0F91': 'ख',
  '\u0F92': 'ग',
  '\u0F94': 'ङ',
  '\u0F95': 'च',
  '\u0F96': 'छ',
  '\u0F97': 'ज',
  '\u0F99': 'ञ',
  '\u0F9F': 'त',
  '\u0FA0': 'थ',
  '\u0FA1': 'द',
  '\u0FA3': 'न',
  '\u0FA4': 'प',
  '\u0FA5': 'फ',
  '\u0FA6': 'ब',
  '\u0FA8': 'म',
  '\u0FA9': 'च',
  '\u0FAA': 'छ',
  '\u0FAB': 'ज',
  '\u0FAD': 'व',
  '\u0FB1': '्य',
  '\u0FB2': '्र',
  '\u0FB3': 'ल',
  '\u0FB4': 'श',
  '\u0FB5': 'ष',
  '\u0FB6': 'स',
  '\u0FB7': 'ह',
};

// ── [G24 / N07] 티베트어(བོད་སྐད་) → ne-NP-SagarNeural 데바나가리 P2G ──────────
export function compileTibetanToNeNpP2g(tibetanUnicode: string): string {
  let text = (tibetanUnicode || '').trim();
  if (!text) return '';

  const overrides = newRules.N07_tibetan_lhasa_ne_np_p2g.lhasaPhraseOverrides as Record<
    string,
    string
  >;

  // 1) 라싸 티베트어 핵심 관용어·어휘 발음 우선 치환 (긴 구절 우선 정렬)
  const sortedEntries = Object.entries(overrides).sort((a, b) => b[0].length - a[0].length);
  for (const [boPhrase, devanagari] of sortedEntries) {
    if (text.includes(boPhrase)) {
      text = text.split(boPhrase).join(` ${devanagari} `);
    }
  }

  // 2) 미등록 티베트어 음절 데바나가리 1:1 음가 매핑
  const charMap = newRules.N07_tibetan_lhasa_ne_np_p2g.syllableMapTibetanToDevanagari as Record<
    string,
    string
  >;
  let out = '';
  for (const ch of text) {
    if (Object.prototype.hasOwnProperty.call(charMap, ch)) {
      out += charMap[ch];
    } else if (Object.prototype.hasOwnProperty.call(TIBETAN_SUBJOINED_TO_DEVANAGARI, ch)) {
      out += TIBETAN_SUBJOINED_TO_DEVANAGARI[ch];
    } else if (/[\u0F00-\u0FFF]/.test(ch)) {
      // 티베트 특수 결합자/기호는 안전 생략해 ne-NP TTS HTTP 502 원천 차단
      continue;
    } else {
      out += ch;
    }
  }

  // 3) 데바나가리 중복 공백·문장부호 정돈 (고립 모음부호 제거)
  return out
    .replace(/(^|\s)[िुेो]+/g, '$1अ')
    .replace(/\s+([।,.!?])/g, '$1')
    .replace(/।+/g, '।')
    .replace(/\s+/g, ' ')
    .trim();
}

// ── [G34 / N11] 타지키스탄어(Тоҷикӣ) → fa-IR-FaridNeural 페르시아어 P2G ────────
export function compileTajikToFaIrP2g(tajikCyrillic: string): string {
  const raw = (tajikCyrillic || '').trim();
  if (!raw) return '';

  const map = newRules.N11_tajik_fa_ir_p2g.cyrillicToPersianMap as Record<string, string>;
  const lower = raw.toLowerCase();
  let out = '';
  for (const ch of lower) {
    if (Object.prototype.hasOwnProperty.call(map, ch)) {
      out += map[ch];
    } else if (/[а-яёҷқғҳӯӣ]/i.test(ch)) {
      continue;
    } else {
      out += ch;
    }
  }

  return out
    .replace(/\s+([.,!?؟،])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
