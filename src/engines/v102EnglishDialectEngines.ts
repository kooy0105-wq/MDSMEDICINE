// B14 Canadian English Localization & B15 British English (Everyday UK) Engines (V1.02)

import { transformToBritishCitizenEnglish } from './britishCitizenEngine';

export interface EnglishDialectPacket {
  displayText: string;
  edgeTtsInputText: string;
  ipaText?: string;
}

/**
 * 1-A. B14 캐나다식 영어 (Canadian Localization 강화)
 * 화자: en-CA-LiamNeural (1순위) / en-CA-ClaraNeural (2순위), 0.99x
 * 핵심: Canadian Raising (/ʌɪ/, /ʌʊ/) + 캐나다 현지 철자/구어 (doughnuts, colour, flavour, super good, eh — real beauty)
 */
export function buildCanadianLocalizedPacket(
  baseEnglish: string,
  isSnippet = false,
): EnglishDialectPacket {
  let out = baseEnglish
    .trim()
    .replace(/\bdonuts\b/gi, 'doughnuts')
    .replace(/\bdonut\b/gi, 'doughnut')
    .replace(/\bcolor\b/gi, 'colour')
    .replace(/\bflavor\b/gi, 'flavour')
    .replace(/\bfavorite\b/gi, 'favourite');

  if (!isSnippet) {
    out = out
      .replace(/\btaste\s+really\s+good\b/gi, 'are super good, eh — real beauty')
      .replace(/\breally\s+good\b/gi, 'super good, eh — real beauty')
      .replace(/\bvery\s+good\b/gi, 'super good, eh')
      .replace(/^Right now\s+(the\b)/i, 'Right now, $1');

    if (out.split(/\s+/).filter(Boolean).length >= 2 && !/\beh\b/i.test(out)) {
      out = /[?]$/.test(out) ? out.replace(/\?$/, ', eh?') : out.replace(/\.?$/, ', eh.');
    }
  }

  return {
    displayText: out,
    edgeTtsInputText: out,
  };
}

/**
 * 1-B. B15 영국식 영어 (영국 시민 · Everyday UK)
 * 화자: en-GB-RyanNeural (1순위, 0.98x) / en-GB-SoniaNeural (2순위, 0.98x)
 */
export function buildBritishCitizenPacket(
  baseEnglish: string,
  isSnippet = false,
): EnglishDialectPacket {
  const transformed = transformToBritishCitizenEnglish(baseEnglish);
  if (isSnippet) {
    return {
      displayText: transformed.displayText,
      edgeTtsInputText: transformed.edgeTtsInputText,
    };
  }
  return transformed;
}
