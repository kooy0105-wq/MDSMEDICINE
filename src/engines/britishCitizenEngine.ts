// MDSMEDICINE · 쥐룡기어 V1.02 — B15 영국식 영어: 영국 시민 (Everyday British Citizen / Everyday UK)
// 화자: en-GB-RyanNeural (1순위, 0.98x, preservesPitch=true) / en-GB-SoniaNeural (2순위, 0.98x)
// 과장된 왕실 포쉬(Royal Posh) 표현 전면 제거 · 자연스러운 영국 일상 철자·어휘만 적용

export const B15_UK_CITIZEN_PROFILE = {
  id: 'B15' as const,
  titleKo: '영국식 영어 (영국 시민)',
  subtitleNative: 'British English (Everyday UK)',
  deckTitle: '영국시민',
  deckSubtitle: 'EN-GB',
  primaryVoice: 'en-GB-RyanNeural',
  secondaryVoice: 'en-GB-SoniaNeural',
  playbackRate: 0.98,
  preservesPitch: true,
} as const;

const US_TO_UK_CITIZEN_RULES: Array<[RegExp, string]> = [
  // 철자 영국화
  [/\bdonuts\b/gi, 'doughnuts'],
  [/\bdonut\b/gi, 'doughnut'],
  [/\bcurb\b/gi, 'kerb'],
  [/\bcolors\b/gi, 'colours'],
  [/\bcolor\b/gi, 'colour'],
  [/\bflavors\b/gi, 'flavours'],
  [/\bflavor\b/gi, 'flavour'],
  [/\bfavorites\b/gi, 'favourites'],
  [/\bfavorite\b/gi, 'favourite'],
  [/\bcenter\b/gi, 'centre'],
  [/\btheater\b/gi, 'theatre'],
  [/\bneighborhood\b/gi, 'neighbourhood'],
  // 일상 영국 시민 어휘 (과장된 왕실 문구 일체 금지!)
  [/\bapartment\b/gi, 'flat'],
  [/\belevator\b/gi, 'lift'],
  [/\bpharmacy\b/gi, 'chemist'],
  [/\btruck\b/gi, 'lorry'],
  [/\bfrench fries\b/gi, 'chips'],
  [/\bcookies\b/gi, 'biscuits'],
  [/\btrash\b/gi, 'rubbish'],
  [/\bgarbage\b/gi, 'rubbish'],
  [/\bin line\b/gi, 'in the queue'],
  [/\breally good\b/gi, 'really lovely'],
  [/\bawesome\b/gi, 'brilliant'],
];

function preserveCaseMatch(matched: string, replacement: string): string {
  if (!matched) return replacement;
  if (matched === matched.toUpperCase() && matched !== matched.toLowerCase()) {
    return replacement.toUpperCase();
  }
  if (matched[0] === matched[0].toUpperCase() && matched[0] !== matched[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export function transformToBritishCitizenEnglish(baseEnglish: string): {
  displayText: string;
  edgeTtsInputText: string;
  ipaText: string;
} {
  let out = (baseEnglish || '').trim();
  for (const [rx, rep] of US_TO_UK_CITIZEN_RULES) {
    out = out.replace(rx, (m) => preserveCaseMatch(m, rep));
  }
  return {
    displayText: out,
    edgeTtsInputText: out,
    ipaText: `[Everyday UK · British Citizen · RyanNeural 0.98x] ${out}`,
  };
}

// 대표 예문 B15 영국 시민 버전 (자연스럽고 담백한 일상 영국식)
export const B15_UK_CITIZEN_PRESETS = {
  bakery: 'Right now the warm bread and fresh doughnuts at this bakery taste really lovely.',
  rain: 'Rain is falling on the kerb outside the entrance, yet warm bread and borscht still remain.',
  wisdom: 'In the quiet morning, truth always awakens the mind like clear light.',
  clinic: 'Tomorrow morning I check my schedule at the chemist and take the lift to my flat.',
} as const;
