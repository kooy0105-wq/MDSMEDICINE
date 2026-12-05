/**
 * B11 Latin -> Italian (it-IT-DiegoNeural / ElsaNeural) Dual-Mode (Classical / Ecclesiastical) P2G Engine.
 *
 * - UI displayText ALWAYS preserves authentic Latin orthography.
 * - Default mode ('classical'): Restored Classical Latin pronunciation via Italian grapheme remapping:
 *   * Strip macrons
 *   * Antepenult stress accents (pòpulus, càlidus, pistòrio, Chìchero, Càesar, schièntia, etc.)
 *   * ph->p, th->t, ch+(a/o/u)->c
 *   * Hard velars before front vowels: sce/sci->sche/schi, ce/ci->che/chi, ge/gi->ghe/ghi
 *   * gn->ngn (blocks Italian palatal /ɲː/)
 *   * Semivowel v before vowel -> u (/w/), j/y -> i
 * - Optional mode ('ecclesiastical'): Church Latin (ae/oe->e, ph->f, y->i).
 */

export type LatinPronunciationMode = 'classical' | 'ecclesiastical';

// Anti-English loanword /a/ misreading guard for it-IT TTS (edgeTtsInputText ONLY — never shown in UI displayText)
const LATIN_ANTI_ENGLISH_U_GUARD: Array<[RegExp, string]> = [
  [/\bsunt\b/gi, 'sùnt'],
  [/\bnunc\b/gi, 'nùnc'],
  [/\bhunc\b/gi, 'hùnc'],
  [/\btunc\b/gi, 'tùnc'],
  [/\bsum\b/gi, 'sùm'],
  [/\bcum\b/gi, 'cùm'],
  [/\bdum\b/gi, 'dùm'],
  [/\btum\b/gi, 'tùm'],
  [/\blux\b/gi, 'lùx'],
  [/\bcrux\b/gi, 'crùx'],
  [/\bcrustula\b/gi, 'crùstula'],
  [/\bdulcia\b/gi, 'dùlcia'],
  [/\bmultum\b/gi, 'mùltum'],
  [/\bmundus\b/gi, 'mùndus'],
  [/\bunus\b/gi, 'ùnus'],
  [/\bplus\b/gi, 'plùs'],
];

const CLASSICAL_ANTEPENULT_STRESS_LEXICON: Array<[RegExp, string]> = [
  [/\bpopulus\b/gi, 'pòpulus'],
  [/\bhomines\b/gi, 'hòmines'],
  [/\bfacilis\b/gi, 'fàcilis'],
  [/\bdifficilis\b/gi, 'diffìcilis'],
  [/\bCaesar\b/g, 'Càesar'],
  [/\bCicero\b/g, 'Chìchero'],
  [/\bgloria\b/gi, 'glòria'],
  [/\bscientia\b/gi, 'schièntia'],
  [/\bhistoria\b/gi, 'història'],
  [/\bmemoria\b/gi, 'memòria'],
  [/\bpistorio\b/gi, 'pistòrio'],
  [/\bcalidus\b/gi, 'càlidus'],
  [/\boptimus\b/gi, 'òptimus'],
  [/\bmaximus\b/gi, 'màximus'],
  [/\btempore\b/gi, 'tèmpore'],
  [/\bnomine\b/gi, 'nòmine'],
  [/\bsapientia\b/gi, 'sapièntia'],
  [/\bphilosophia\b/gi, 'philosophìa'],
];

function preserveInitialCase(source: string, target: string): string {
  if (!source || !target) return target;
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

function stripMacrons(text: string): string {
  return text
    .replace(/ā/g, 'a')
    .replace(/Ā/g, 'A')
    .replace(/ē/g, 'e')
    .replace(/Ē/g, 'E')
    .replace(/ī/g, 'i')
    .replace(/Ī/g, 'I')
    .replace(/ō/g, 'o')
    .replace(/Ō/g, 'O')
    .replace(/ū/g, 'u')
    .replace(/Ū/g, 'U')
    .replace(/ȳ/g, 'y')
    .replace(/Ȳ/g, 'Y');
}

export function latinDisplayToItalianP2g(
  latinText: string,
  mode: LatinPronunciationMode = 'classical',
): string {
  let s = stripMacrons(latinText.trim());
  if (!s) return '';

  // 0) Guard Latin closed-u words against Italian TTS English-loanword /a/ misreading
  for (const [rx, rep] of LATIN_ANTI_ENGLISH_U_GUARD) {
    s = s.replace(rx, (m) => preserveInitialCase(m, rep));
  }

  if (mode === 'ecclesiastical') {
    return s
      .replace(/ae/gi, 'e')
      .replace(/oe/gi, 'e')
      .replace(/ph/gi, 'f')
      .replace(/y/gi, 'i')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // 1) Antepenult stress lexicon first
  for (const [rx, rep] of CLASSICAL_ANTEPENULT_STRESS_LEXICON) {
    s = s.replace(rx, (m) => preserveInitialCase(m, rep));
  }

  // 2) Greek loanword aspirates
  s = s
    .replace(/ph/g, 'p')
    .replace(/Ph/g, 'P')
    .replace(/th/g, 't')
    .replace(/Th/g, 'T')
    .replace(/ch(?=[aouàòù])/g, 'c')
    .replace(/Ch(?=[aouàòù])/g, 'C');

  // 3) Prevent Italian palatalization before front vowels (e, i)
  s = s
    .replace(/sc(?=[eièìéí])/g, 'sch')
    .replace(/Sc(?=[eièìéí])/g, 'Sch')
    .replace(/(?<!s)c(?=[eièìéí])/g, 'ch')
    .replace(/(?<!s)C(?=[eièìéí])/g, 'Ch')
    .replace(/g(?=[eièìéí])/g, 'gh')
    .replace(/G(?=[eièìéí])/g, 'Gh');

  // 4) gn -> ngn
  s = s.replace(/gn/g, 'ngn').replace(/Gn/g, 'Ngn');

  // 5) Semivowel v before vowel -> u (/w/), j/y -> i
  s = s
    .replace(/v(?=[aeiouyàèìòùáéíóú])/g, 'u')
    .replace(/V(?=[aeiouyàèìòùáéíóú])/g, 'U')
    .replace(/j/g, 'i')
    .replace(/J/g, 'I')
    .replace(/y/g, 'i')
    .replace(/Y/g, 'I');

  // Collapse accidental chh / ghh from lexicon + rule overlap
  s = s.replace(/chh/gi, 'ch').replace(/ghh/gi, 'gh');
  return s.replace(/\s+/g, ' ').trim();
}

export function buildLatinPacket(
  latinText: string,
  mode: LatinPronunciationMode = 'classical',
): { displayText: string; edgeTtsInputText: string } {
  const displayText = latinText.trim();
  const edgeTtsInputText = latinDisplayToItalianP2g(displayText, mode);
  return { displayText, edgeTtsInputText };
}
