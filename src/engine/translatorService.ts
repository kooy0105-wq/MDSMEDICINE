import { CATCHPHRASE_BANK, type MultilingualSentenceBundle } from './mdsSpecs';
import { transformToRoyalPoshEnglish } from '../engines/royalPoshTransformer';

async function translateSingleTarget(text: string, targetLang: string): Promise<string> {
  const endpoint =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(endpoint, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as unknown[];
  const segments = Array.isArray(json[0]) ? (json[0] as unknown[]) : [];
  const joined = segments
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
  if (!joined) throw new Error('Empty translation');
  return joined;
}

function adaptUsToUkEnglish(usText: string): string {
  return usText
    .replace(/\bdonuts\b/gi, 'doughnuts')
    .replace(/\bdonut\b/gi, 'doughnut')
    .replace(/\bpharmacy\b/gi, 'chemist')
    .replace(/\belevator\b/gi, 'lift')
    .replace(/\bapartment\b/gi, 'flat')
    .replace(/\bcurb\b/gi, 'kerb')
    .replace(/\bcolor\b/gi, 'colour')
    .replace(/\bflavor\b/gi, 'flavour')
    .replace(/\bcenter\b/gi, 'centre');
}

function adaptUsToCanadianEnglish(usText: string): string {
  return usText
    .replace(/\bdonuts\b/gi, 'doughnuts')
    .replace(/\bdonut\b/gi, 'doughnut')
    .replace(/\bcolor\b/gi, 'colour')
    .replace(/\bflavor\b/gi, 'flavour')
    .replace(/\bcenter\b/gi, 'centre');
}

export async function translateFreeInputToTwentyFiveBlocks(
  rawInput: string,
): Promise<MultilingualSentenceBundle> {
  const query = rawInput.trim();
  const offlineHit = CATCHPHRASE_BANK.find(
    (b) =>
      b.sourceInput.toLowerCase() === query.toLowerCase() ||
      b.koreanText.toLowerCase() === query.toLowerCase() ||
      b.englishUsText.toLowerCase() === query.toLowerCase(),
  );
  if (offlineHit) return offlineHit;

  const isKorean = /[\uAC00-\uD7A3]/.test(query);

  const [ko, zh, en, fi, pl, ru, de, ar, sa, bn, la, fr, es, pt, uz, kk] = await Promise.all([
    isKorean ? Promise.resolve(query) : translateSingleTarget(query, 'ko').catch(() => query),
    translateSingleTarget(query, 'zh-CN').catch(() => query),
    translateSingleTarget(query, 'en').catch(() => query),
    translateSingleTarget(query, 'fi').catch(() => query),
    translateSingleTarget(query, 'pl').catch(() => query),
    translateSingleTarget(query, 'ru').catch(() => query),
    translateSingleTarget(query, 'de').catch(() => query),
    translateSingleTarget(query, 'ar').catch(() => query),
    translateSingleTarget(query, 'sa').catch(() => query),
    translateSingleTarget(query, 'bn').catch(() => query),
    translateSingleTarget(query, 'la').catch(() => query),
    translateSingleTarget(query, 'fr').catch(() => query),
    translateSingleTarget(query, 'es').catch(() => query),
    translateSingleTarget(query, 'pt').catch(() => query),
    translateSingleTarget(query, 'uz').catch(() => query),
    translateSingleTarget(query, 'kk').catch(() => query),
  ]);

  const royalPosh = transformToRoyalPoshEnglish(en);
  const uk = royalPosh.displayText || adaptUsToUkEnglish(en);
  const ca = adaptUsToCanadianEnglish(en);

  return {
    id: `custom_${Date.now()}`,
    titleKo: '사용자 자유 번역 문장 (25블록)',
    categoryTag: '자유 번역',
    sourceInput: query,
    koreanText: ko,
    chineseSimplifiedText: zh,
    englishUsText: en,
    englishUkText: uk,
    rawBlockTexts: {
      B01: fi,
      B02: fi, // Converted to Peräpohjola dialect in buildAllPackets
      B03: pl,
      B04: pl, // Converted to Wielkopolska (Poznań) dialect in buildAllPackets
      B05: pl, // Converted to Góralski display + sk-SK P2G in buildAllPackets
      B06: ru, // Converted to Moscow [ʂn] / дощь P2G in buildAllPackets
      B07: ru, // Converted to SPb authentic Ekan'ye + ч-н + шч in buildAllPackets
      B08: de,
      B09: de, // Converted to Plattdeutsch in buildAllPackets
      B10: ar, // Normalized MSA Tashkeel + جِدَّنْ P2G in buildAllPackets
      B11: ar, // Moroccan Darija voice (ar-MA)
      B12: ar, // Algerian Sharp Darja voice (ar-DZ + Sharp EQ)
      B13: en, // NYC Non-rhotic & aw-raising P2G in buildAllPackets
      B14: ca,
      B15: uk,
      B16: sa, // Devanagari display + Kannada (+0x0380) P2G in buildAllPackets
      B17: bn,
      B18: la, // Latin display + Italian classical/ecclesiastical P2G in buildAllPackets
      B19: fr,
      B20: es,
      B21: es, // Colombian enhanced dialect in buildAllPackets
      B22: es, // Argentine Rioplatense Voseo/Che enhanced in buildAllPackets
      B23: pt,
      B24: uz,
      B25: kk,
    },
    ipaOverrides: {
      B15: royalPosh.ipaText,
    },
  };
}

export const translateFreeInputToSixteenBlocks = translateFreeInputToTwentyFiveBlocks;
