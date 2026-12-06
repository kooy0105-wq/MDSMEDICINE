/**
 * B4 Standard Moscow Russian Contrast P2G Engine (Иканье + [ʂn] orthoepy)
 *
 * Keeps 100% canonical Russian orthography in UI displayText (e.g. булочной, конечно, скучно),
 * while transforming Edge TTS input text ONLY to authentic Moscow [ʂn] orthoepy
 * (булошной, конешно, скушно, прачешной, яишница) so B4 (Moscow) vs B5 (SPb Ekan'ye + [tɕn])
 * creates an unmistakable auditory contrast.
 */

export interface MoscowStandardPacket {
  displayText: string;
  edgeTtsInputText: string;
  appliedRules: string[];
}

function preserveCase(src: string, target: string): string {
  if (!src || !target) return target;
  if (src === src.toUpperCase() && src !== src.toLowerCase()) {
    return target.toUpperCase();
  }
  if (src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

const MOSCOW_SHN_P2G_RULES: Array<[RegExp, string, string]> = [
  [/булочн/gi, 'булошн', '모스크바 [ʂn]: булочн→булошн'],
  [/прачечн/gi, 'прачешн', '모스크바 [ʂn]: прачечн→прачешн'],
  [/скучн/gi, 'скушн', '모스크바 [ʂn]: скучн→скушн'],
  [/конечн/gi, 'конешн', '모스크바 [ʂn]: конечн→конешн'],
  [/яичниц/gi, 'яишниц', '모스크바 [ʂn]: яичниц→яишниц'],
  [/скворечн/gi, 'скворешн', '모스크바 [ʂn]: скворечн→скворешн'],
  [/горчичн/gi, 'горчишн', '모스크바 [ʂn]: горчичн→горчишн'],
  [/пустячн/gi, 'пустяшн', '모스크바 [ʂn]: пустячн→пустяшн'],
  [/нарочн/gi, 'нарошн', '모스크바 [ʂn]: нарочн→нарошн'],
  [/(?<!\p{L})дождь(?!\p{L})/giu, 'дощь', '모스크바 연음 [doɕː]: дождь→дощь'],
];

export function buildMoscowStandardPacket(standardRussian: string): MoscowStandardPacket {
  const displayText = standardRussian.trim();
  if (!displayText) {
    return { displayText: '', edgeTtsInputText: '', appliedRules: [] };
  }

  let edgeTtsInputText = displayText;
  const appliedRules: string[] = [];

  for (const [rx, rep, label] of MOSCOW_SHN_P2G_RULES) {
    if (rx.test(edgeTtsInputText)) {
      edgeTtsInputText = edgeTtsInputText.replace(rx, (m) => preserveCase(m, rep));
      appliedRules.push(label);
    }
  }

  return {
    displayText,
    edgeTtsInputText,
    appliedRules: Array.from(new Set(appliedRules)),
  };
}
