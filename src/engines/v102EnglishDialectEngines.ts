// B14 Canadian English Localization & B15 British Posh (Upper RP) Dialect Engines (V1.02)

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

    if (out.split(/\s+/).length >= 4 && !/\beh\b/i.test(out)) {
      out = out.replace(/\.?$/, ', eh.');
    }
  }

  return {
    displayText: out,
    edgeTtsInputText: out,
  };
}

import { transformToRoyalPoshEnglish } from './royalPoshTransformer';

/**
 * 1-B. B15 영국식 영어 — 왕실 포쉬(Royal Posh / Upper RP) 범용 엔진
 * 화자: en-GB-ThomasNeural (1순위, 0.94x) / en-GB-SoniaNeural (2순위, 0.95x)
 */
export function buildBritishPoshPacket(
  baseEnglish: string,
  isSnippet = false,
): EnglishDialectPacket {
  const trimmed = (baseEnglish || '').trim();
  if (isSnippet) {
    const snippetOut = trimmed
      .replace(/\bdonuts\b/gi, 'doughnuts')
      .replace(/\bdonut\b/gi, 'doughnut')
      .replace(/\bcurb\b/gi, 'kerb')
      .replace(/\bcolor\b/gi, 'colour')
      .replace(/\bflavor\b/gi, 'flavour')
      .replace(/\bpharmacy\b/gi, 'chemist')
      .replace(/\belevator\b/gi, 'lift')
      .replace(/\bapartment\b/gi, 'flat');
    return {
      displayText: snippetOut,
      edgeTtsInputText: snippetOut,
    };
  }

  // Prevent double-wrapping if input is already Royal Posh elevated
  if (
    /\b(At this very moment|Upon this most tranquil|A rather brisk rain|One must observe that|Upon the morrow's morning)\b/i.test(
      trimmed,
    )
  ) {
    return {
      displayText: trimmed,
      edgeTtsInputText: trimmed,
      ipaText: `[Upper RP · Royal Posh · ThomasNeural 0.94x] ${trimmed}`,
    };
  }

  const royal = transformToRoyalPoshEnglish(trimmed);
  return {
    displayText: royal.displayText,
    edgeTtsInputText: royal.edgeTtsInputText,
    ipaText: royal.ipaText,
  };
}
