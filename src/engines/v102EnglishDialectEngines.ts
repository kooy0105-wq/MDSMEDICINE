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

/**
 * 1-B. B15 영국식 영어 — 포쉬(Posh / Upper RP) 대폭 강화
 * 화자: en-GB-ThomasNeural (1순위) / en-GB-SoniaNeural (2순위), 0.95x
 * 핵심: 미국식과 완전히 분리된 상류층 Upper RP 어휘·호흡
 */
export function buildBritishPoshPacket(
  baseEnglish: string,
  isSnippet = false,
): EnglishDialectPacket {
  let displayText = baseEnglish
    .trim()
    .replace(/\bdonuts\b/gi, 'doughnuts')
    .replace(/\bdonut\b/gi, 'doughnut')
    .replace(/\bcurb\b/gi, 'kerb')
    .replace(/\bcolor\b/gi, 'colour')
    .replace(/\bflavor\b/gi, 'flavour')
    .replace(/\bpharmacy\b/gi, 'chemist')
    .replace(/\belevator\b/gi, 'lift')
    .replace(/\bapartment\b/gi, 'flat');

  if (!isSnippet) {
    displayText = displayText
      .replace(/\bRight now,?\b/gi, 'At this very moment,')
      .replace(/\bfresh doughnuts\b/gi, 'freshly baked doughnuts')
      .replace(/\bthis bakery\b/gi, 'this splendid bakery')
      .replace(/\breally good\b/gi, 'frightfully good, rather marvellous indeed')
      .replace(/\breally lovely\b/gi, 'frightfully good, rather marvellous indeed')
      .replace(/\bawesome\b/gi, 'splendid');

    if (!/\bfrightfully\b/i.test(displayText) && !/\bAt this very moment\b/i.test(displayText)) {
      displayText = displayText.replace(/\bvery\b/gi, 'frightfully');
    }
  }

  return {
    displayText,
    edgeTtsInputText: displayText,
  };
}
