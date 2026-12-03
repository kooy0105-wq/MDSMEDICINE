import { CATCHPHRASE_BANK, type MultilingualSentenceBundle } from './mdsSpecs';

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

export async function translateFreeInputToNineBlocks(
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

  const [ko, zh, en, fi, pl, ru, de, ar] = await Promise.all([
    isKorean ? Promise.resolve(query) : translateSingleTarget(query, 'ko').catch(() => query),
    translateSingleTarget(query, 'zh-CN').catch(() => query),
    translateSingleTarget(query, 'en').catch(() => query),
    translateSingleTarget(query, 'fi').catch(() => query),
    translateSingleTarget(query, 'pl').catch(() => query),
    translateSingleTarget(query, 'ru').catch(() => query),
    translateSingleTarget(query, 'de').catch(() => query),
    translateSingleTarget(query, 'ar').catch(() => query),
  ]);

  const uk = adaptUsToUkEnglish(en);

  return {
    id: `custom_${Date.now()}`,
    titleKo: '사용자 자유 번역 문장',
    categoryTag: '자유 번역',
    sourceInput: query,
    koreanText: ko,
    chineseSimplifiedText: zh,
    englishUsText: en,
    englishUkText: uk,
    rawBlockTexts: {
      B1: fi,
      B2: pl,
      B3: pl, // Automatically converted to Góralski display + Slovak P2G in buildAllPackets
      B4: ru,
      B5: ru, // Automatically converted to SPb lexicon + orthoepy P2G in buildAllPackets
      B6: de,
      B7: ar,
      B8: en,
      B9: uk,
    },
    ipaOverrides: {},
  };
}
