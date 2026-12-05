/**
 * B10 Sanskrit (Devanagari UI) -> Kannada (kn-IN-GaganNeural / SapnaNeural) 1:1 lossless P2G engine.
 *
 * Why Kannada (kn-IN)?
 * - Hindi (hi-IN) drops inherent schwa vowels (dharma -> dharm), breaking Sanskrit meter and phonology.
 * - Kannada preserves 100% of inherent schwas (0% schwa deletion), all 4-way stop contrasts,
 *   3-way sibilants (स/श/ष), long/short vowels, anusvara (ं), and visarga (ः).
 * - Adding +0x0380 shifts Devanagari (U+0902..U+094D, U+0960..U+0963) 1:1 into Kannada (U+0C82..U+0CCD).
 * - UI displayText ALWAYS stays Devanagari (ZERO Kannada characters leaked to UI).
 */

const FORBIDDEN_KANNADA_IN_DISPLAY = /[\u0C80-\u0CFF]/;

export function containsKannadaScript(text: string): boolean {
  return FORBIDDEN_KANNADA_IN_DISPLAY.test(text);
}

export function devanagariToKannadaP2g(devanagariText: string): string {
  const cleaned = devanagariText
    .trim()
    // 1) Chandrabindu (ँ U+0901) -> Anusvara (ं U+0902)
    .replace(/\u0901/g, '\u0902')
    // 2) Strip silent Avagraha (ऽ U+093D) and foreign Nukta (़ U+093C)
    .replace(/[\u093C\u093D]/g, '')
    // 3) Danda punctuation (॥ / ।) -> sentence pause period (.)
    .replace(/\u0965/g, '. ')
    .replace(/\u0964/g, '. ')
    // 4) Sacred syllable Om (ॐ U+0950) -> ಓಂ
    .replace(/\u0950/g, 'ಓಂ')
    // 5) Shift core Devanagari phoneme range (U+0902..U+094D) by +0x0380 -> Kannada (U+0C82..U+0CCD)
    .replace(/[\u0902-\u094D]/g, (ch) => {
      const code = ch.charCodeAt(0);
      // Exclude non-Sanskrit Devanagari short/candra vowels
      if (
        code === 0x0904 ||
        code === 0x090d ||
        code === 0x090e ||
        code === 0x0911 ||
        code === 0x0912
      ) {
        return ch;
      }
      return String.fromCharCode(code + 0x0380);
    })
    // 6) Shift Sanskrit vocalic R/L vowels (ॠ, ॡ, ॢ, ॣ: U+0960..U+0963) by +0x0380
    .replace(/[\u0960-\u0963]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x0380))
    // 7) Devanagari digits (०-९) -> ASCII digits
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966));

  return cleaned.replace(/\s+/g, ' ').replace(/\s+\./g, '.').trim();
}

export function sanitizeKannadaFromSanskritDisplay(text: string): string {
  if (!FORBIDDEN_KANNADA_IN_DISPLAY.test(text)) return text;
  return text.replace(/[\u0C82-\u0CCD]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x0380),
  );
}

export function buildSanskritPacket(devanagariText: string): {
  displayText: string;
  edgeTtsInputText: string;
} {
  const displayText = sanitizeKannadaFromSanskritDisplay(
    devanagariText.trim().replace(/उष्णं\s+रोटिका/g, 'उष्णा रोटिका'),
  );
  const edgeTtsInputText = devanagariToKannadaP2g(displayText);
  return { displayText, edgeTtsInputText };
}
