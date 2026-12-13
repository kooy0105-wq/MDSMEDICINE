// MDSMEDICINE · 쥐룡기어 V1.03 — 신규 11블록(N01~N11) 방언·특수문자 P2G 통합 컴파일러
// - N01 폴란드 실레시아(Ślōnsko godka) · N02 폴란드 쿠야비(Gwara kujawska)
// - N03 독일 바이에른(Bairisch / de-AT) · N04 독일 슈바벤(Schwäbisch)
// - N05 아랍 이집트(Masri / ar-EG) · N06 아랍 카타르(Khaliji / ar-QA)
// - N07 티베트어(Lhasa / ne-NP P2G) · N11 타지키스탄어(Тоҷикӣ / uz-UZ 1:1 IPA P2G)

import newRules from './new_dialects_p2g_rules_v103.json';
import { compileTibetanToNeNpP2g } from './tibetanAndTajikP2gCompiler';
import { compileTajikToUzbekIpaTts } from '../tajik/tajikToUzbekIpaCompiler';

export interface NewDialectPacketResult {
  displayText: string;
  edgeTtsInputText: string;
  safeFallbackP2gText?: string;
}

const LATIN_LETTER_CLASS = 'A-Za-zÀ-ÖØ-öø-ÿĀ-žŁłŃńŚśŹźŻżĆćĘęĄąŌō';

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const firstOrig = orig[0];
  const isUpper = firstOrig === firstOrig.toUpperCase() && firstOrig !== firstOrig.toLowerCase();
  return isUpper ? next[0].toUpperCase() + next.slice(1) : next;
}

function buildUnicodeBoundaryRegex(rawPattern: string): RegExp {
  const safe = rawPattern
    .replace(/^\\b/, `(?<![${LATIN_LETTER_CLASS}])`)
    .replace(/\\b$/, `(?![${LATIN_LETTER_CLASS}])`);
  return new RegExp(safe, 'gi');
}

function applyLexicalPairs(
  text: string,
  pairs: ReadonlyArray<{ match: string; replace: string }>,
): string {
  let out = text;
  for (const pair of pairs) {
    const rx = buildUnicodeBoundaryRegex(pair.match);
    out = out.replace(rx, (m) => preserveCase(m, pair.replace));
  }
  return out;
}

function mapLatinWords(text: string, mapper: (word: string) => string): string {
  return text.replace(new RegExp(`[${LATIN_LETTER_CLASS}]+`, 'g'), mapper);
}

// ── [G06 / N01] 폴란드 실레시아 사투리 (Ślōnsko godka) ─────────────────────────
export function buildPolishSilesianPacket(rawPolish: string): NewDialectPacketResult {
  const clean = (rawPolish || '').trim();
  if (!clean) return { displayText: '', edgeTtsInputText: '' };

  const cfg = newRules.N01_polish_silesian;
  let display = applyLexicalPairs(clean, cfg.lexicalPairs);

  display = mapLatinWords(display, (w) => {
    let next = w;
    if (next.length >= 3 && /ą$/i.test(next)) {
      next = next.replace(/ą$/i, (m) => (m === 'Ą' ? 'ŌM' : 'ōm'));
    } else if (next.length >= 4 && /ę$/i.test(next)) {
      next = next.replace(/ę$/i, (m) => (m === 'Ę' ? 'A' : 'a'));
    } else if (next.length >= 3 && /ej$/i.test(next)) {
      next = next.replace(/ej$/i, (m) => (m[0] === 'E' ? 'Yj' : 'yj'));
    }
    return next;
  });

  // pl-PL-MarekNeural은 비표준 'ō'에서 끊길 수 있으므로 TTS 입력에서만 'o'로 안전 정규화
  const tts = display
    .replace(/ō/g, 'o')
    .replace(/Ō/g, 'O')
    .replace(/\s+/g, ' ')
    .trim();

  return { displayText: display.trim(), edgeTtsInputText: tts };
}

// ── [G07 / N02] 폴란드 쿠야비 사투리 (Gwara kujawska) ─────────────────────────
export function buildPolishKuyavianPacket(rawPolish: string): NewDialectPacketResult {
  const clean = (rawPolish || '').trim();
  if (!clean) return { displayText: '', edgeTtsInputText: '' };

  const cfg = newRules.N02_polish_kuyavian;
  let display = applyLexicalPairs(clean, cfg.lexicalPairs);

  display = mapLatinWords(display, (w) => {
    let next = w;
    // 쿠야비 어두 o- 순음화 (o -> ło, 2글자 이상 일반 단어)
    if (next.length >= 3 && /^o(?=[a-zćęłńśźż])/i.test(next) && !/^o[oó]/i.test(next)) {
      next = next[0] === 'O' ? `Ło${next.slice(1)}` : `ło${next.slice(1)}`;
    }
    if (next.length >= 3 && /ej$/i.test(next)) {
      next = next.replace(/ej$/i, (m) => (m[0] === 'E' ? 'Yj' : 'yj'));
    }
    if (/ą(?=[pb])/i.test(next)) {
      next = next.replace(/ą(?=[pb])/gi, 'om');
    }
    return next;
  });

  const trimmed = display.replace(/\s+/g, ' ').trim();
  return { displayText: trimmed, edgeTtsInputText: trimmed };
}

// ── [G12 / N03] 독일 바이에른 사투리 (Bairisch · de-AT-JonasNeural) ────────────
export function buildGermanBavarianPacket(rawGerman: string): NewDialectPacketResult {
  const clean = (rawGerman || '').trim();
  if (!clean) return { displayText: '', edgeTtsInputText: '' };

  const cfg = newRules.N03_german_bavarian;
  let display = applyLexicalPairs(clean, cfg.lexicalPairs);

  const eiWhitelist: Record<string, string> = {
    klein: 'kloa',
    kleine: 'kloane',
    kleinen: 'kloanen',
    stein: 'stoa',
    ein: 'oa',
    eine: 'oane',
    einen: 'oan',
    heim: 'hoam',
    weiss: 'woass',
    weiß: 'woaß',
    zwei: 'zwoa',
  };

  display = mapLatinWords(display, (w) => {
    const low = w.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(eiWhitelist, low)) {
      return preserveCase(w, eiWhitelist[low]);
    }
    // 바이에른 어말 -en -> -a 약화 (6글자 이상, 고유 명사/동사 원형 자연화, Krapfen 보호)
    if (
      w.length >= 6 &&
      /en$/i.test(w) &&
      !/krapfen$/i.test(low) &&
      !/frischen$/i.test(low) &&
      !/guten$/i.test(low)
    ) {
      return w.slice(0, -2) + 'a';
    }
    return w;
  });

  const trimmed = display.replace(/\s+/g, ' ').trim();
  return { displayText: trimmed, edgeTtsInputText: trimmed };
}

// ── [G13 / N04] 독일 슈바벤 사투리 (Schwäbisch) ────────────────────────────────
export function buildGermanSwabianPacket(rawGerman: string): NewDialectPacketResult {
  const clean = (rawGerman || '').trim();
  if (!clean) return { displayText: '', edgeTtsInputText: '' };

  const cfg = newRules.N04_german_swabian;
  let display = applyLexicalPairs(clean, cfg.lexicalPairs);

  // 슈바벤 모든 위치 st -> scht, sp -> schp (이미 scht/schp인 경우 중복 변환 방지)
  display = mapLatinWords(display, (w) => {
    let next = w;
    next = next.replace(/(?<!sch)(?<!Sch)(st)/gi, (m) =>
      m[0] === 'S' ? 'Scht' : 'scht',
    );
    next = next.replace(/(?<!sch)(?<!Sch)(sp)/gi, (m) =>
      m[0] === 'S' ? 'Schp' : 'schp',
    );
    return next;
  });

  const trimmed = display.replace(/\s+/g, ' ').trim();
  return { displayText: trimmed, edgeTtsInputText: trimmed };
}

// ── 아랍어 타쉬킬 무시 패턴 생성기 (MSA 원문에 모음부호가 섞여 있어도 정확 치환) ──
function buildArabicTashkeelInsensitiveRegex(plainArabic: string): RegExp {
  const alts = plainArabic.split('|').map((alt) =>
    alt
      .split('')
      .map((ch) => {
        const escaped = ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (/[\u0621-\u064A]/.test(ch)) {
          return `${escaped}[\u064B-\u065F\u0670]*`;
        }
        return escaped;
      })
      .join(''),
  );
  return new RegExp(`(?<![\\u0621-\\u064A])(?:${alts.join('|')})(?![\\u0621-\\u064A])`, 'g');
}

// ── [G17 / N05] 아랍 이집트 방언 (المصرية / Masri · ar-EG-ShakirNeural) ─────────
export function buildArabicEgyptianPacket(rawArabic: string): NewDialectPacketResult {
  const clean = (rawArabic || '').trim();
  if (!clean) return { displayText: '', edgeTtsInputText: '' };

  let out = clean;
  for (const pair of newRules.N05_arabic_egyptian.lexicalPairs) {
    const rx = buildArabicTashkeelInsensitiveRegex(pair.match);
    out = out.replace(rx, pair.replace);
  }
  const trimmed = out.replace(/\s+/g, ' ').trim();
  return { displayText: trimmed, edgeTtsInputText: trimmed };
}

// ── [G18 / N06] 아랍 카타르 방언 (القطرية / Khaliji · ar-QA-MoazNeural) ──────────
export function buildArabicQatariPacket(rawArabic: string): NewDialectPacketResult {
  const clean = (rawArabic || '').trim();
  if (!clean) return { displayText: '', edgeTtsInputText: '' };

  let out = clean;
  for (const pair of newRules.N06_arabic_qatari.lexicalPairs) {
    const rx = buildArabicTashkeelInsensitiveRegex(pair.match);
    out = out.replace(rx, pair.replace);
  }
  const trimmed = out.replace(/\s+/g, ' ').trim();
  return { displayText: trimmed, edgeTtsInputText: trimmed };
}

// ── [G24 / N07] 티베트어 (བོད་སྐད་ · UI 티베트 문자 유지 / TTS ne-NP 데바나가리) ──
export function buildTibetanNeNpPacket(rawTibetan: string): NewDialectPacketResult {
  const displayText = (rawTibetan || '').trim();
  if (!displayText) return { displayText: '', edgeTtsInputText: '' };
  const edgeTtsInputText = compileTibetanToNeNpP2g(displayText) || displayText;
  return { displayText, edgeTtsInputText };
}

// ── [G34 / N11] 타지키스탄어 (Тоҷикӣ · UI 키릴 유지 / TTS uz-UZ 1:1 IPA) ───────
export function buildTajikUzIpaPacket(rawTajik: string): NewDialectPacketResult {
  const displayText = (rawTajik || '').trim();
  if (!displayText) return { displayText: '', edgeTtsInputText: '' };
  const edgeTtsInputText = compileTajikToUzbekIpaTts(displayText) || displayText;
  return { displayText, edgeTtsInputText };
}

export { compileTibetanToNeNpP2g, compileTajikToUzbekIpaTts };
