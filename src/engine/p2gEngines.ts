import {
  type GenderSlot,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
  MDS_BLOCKS,
  assertMonolingualEdgeVoice,
  normalizeLegacyBlockId,
} from './mdsSpecs';
import { buildSanskritPacket } from './sanskritKannadaP2gEngine';
import {
  buildLatinPacket,
  type LatinPronunciationMode,
} from './latinItalianP2gEngine';
import { buildMoscowStandardPacket } from './moscowStandardP2gEngine';
import {
  applySpbEkanyeDisplay,
  toSpbEkanyeEdgeTtsVariants,
  type EkanyeIntensity,
  type SpbEraMode,
} from './spbEkanyeP2gEngine';
import {
  compileSpbDialectSentence,
  DEFAULT_SPB_COMPILER_OPTIONS,
  type SpbCompilerOptions,
} from '../engines/spb/spbStressDrivenP2gCompiler';
import {
  buildAlgerianSharpPacket,
  buildArgentineEnhancedPacket,
  buildColombianEnhancedPacket,
  buildNewYorkEnglishPacket,
  buildPerapohjolaPacket,
  buildPlattdeutschPacket,
  buildWielkopolskaPacket,
} from '../engines/v102DialectAccentEngines';
import {
  buildBritishCitizenPacket,
  buildCanadianLocalizedPacket,
} from '../engines/v102EnglishDialectEngines';
import { transformToBritishCitizenEnglish } from '../engines/britishCitizenEngine';
import { buildUzbekCyrillicPacket } from '../engines/uzbekCyrillicP2gEngine';
import {
  adaptArabicToAlgerianDarja,
  adaptArabicToMoroccanDarija,
  enrichArabicTashkeel,
} from '../engines/arabicTashkeelEnricher';
import {
  guardBlockScriptIntegrity,
  sanitizeClassicalFreeTranslation,
} from '../engines/dualLayerProtectionGuard';

const FORBIDDEN_SLOVAK_DISPLAY_RE = /[ľĽôÔäÄŕŔťŤďĎžŽšŠňŇ]/;

function preserveCase(source: string, target: string): string {
  if (!source || !target) return target;
  if (source === source.toUpperCase() && source !== source.toLowerCase()) {
    return target.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

function unicodeWordRegex(word: string): RegExp {
  return new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'giu');
}

export function sanitizeSlovakFromDisplay(text: string): string {
  if (!FORBIDDEN_SLOVAK_DISPLAY_RE.test(text)) return text;
  return text
    .replace(/ľ/g, 'l')
    .replace(/Ľ/g, 'L')
    .replace(/ô/g, 'ó')
    .replace(/Ô/g, 'Ó')
    .replace(/ä/g, 'a')
    .replace(/Ä/g, 'A')
    .replace(/ŕ/g, 'r')
    .replace(/Ŕ/g, 'R')
    .replace(/ť/g, 'ć')
    .replace(/Ť/g, 'Ć')
    .replace(/ď/g, 'dź')
    .replace(/Ď/g, 'Dź')
    .replace(/ž/g, 'rz')
    .replace(/Ž/g, 'Rz')
    .replace(/š/g, 's')
    .replace(/Š/g, 'S')
    .replace(/ň/g, 'ń')
    .replace(/Ň/g, 'Ń');
}

const GORALSKI_LEXICON: Array<[RegExp, string]> = [
  [unicodeWordRegex('nie\\s+ma'), 'nima'],
  [unicodeWordRegex('wszystko'), 'syćko'],
  [unicodeWordRegex('wszyscy'), 'syćcy'],
  [unicodeWordRegex('bardzo'), 'barz'],
  [unicodeWordRegex('teraz'), 'teroz'],
  [unicodeWordRegex('kiedy'), 'kie'],
  [unicodeWordRegex('tutaj'), 'tukej'],
  [unicodeWordRegex('tu'), 'tukej'],
  [unicodeWordRegex('jestem'), 'jestech'],
  [unicodeWordRegex('pan'), 'pon'],
  [unicodeWordRegex('pani'), 'poni'],
  [unicodeWordRegex('mam'), 'mom'],
  [unicodeWordRegex('są'), 'som'],
  [unicodeWordRegex('chleb'), 'chlyb'],
  [unicodeWordRegex('chleba'), 'chlyba'],
  [unicodeWordRegex('świeże'), 'świeze'],
  [unicodeWordRegex('świeży'), 'świezy'],
  [unicodeWordRegex('pączki'), 'poncki'],
  [unicodeWordRegex('pączek'), 'poncek'],
  [unicodeWordRegex('pyszne'), 'pysne'],
  [unicodeWordRegex('pyszny'), 'pysny'],
  [unicodeWordRegex('smaczne'), 'smacne'],
  [unicodeWordRegex('smaczny'), 'smacny'],
  [unicodeWordRegex('oko'), 'łoko'],
  [unicodeWordRegex('ojciec'), 'łojciec'],
  [unicodeWordRegex('dom'), 'dóm'],
  [unicodeWordRegex('dziękuję'), 'dziękujem'],
  [unicodeWordRegex('proszę'), 'prosem'],
  [unicodeWordRegex('tych'), 'tyk'],
  [unicodeWordRegex('nogach'), 'nogak'],
];

function applyWordGoralskiPhonology(word: string): string {
  let w = word;
  w = w.replace(/Rz/g, '\uE002').replace(/RZ/g, '\uE002').replace(/rz/g, '\uE001');

  w = w
    .replace(/Dż/g, 'Dz')
    .replace(/DŻ/g, 'DZ')
    .replace(/dż/g, 'dz')
    .replace(/Sz/g, 'S')
    .replace(/SZ/g, 'S')
    .replace(/sz/g, 's')
    .replace(/Cz/g, 'C')
    .replace(/CZ/g, 'C')
    .replace(/cz/g, 'c')
    .replace(/Ż/g, 'Z')
    .replace(/ż/g, 'z');

  w = w.replace(/\uE002/g, 'Rz').replace(/\uE001/g, 'rz');

  if (w.length >= 4 && /^[oO]/.test(w) && !w.toLowerCase().startsWith('od')) {
    w = (w[0] === 'O' ? 'Ło' : 'ło') + w.slice(1);
  }

  if (w.length >= 4 && w.toLowerCase().endsWith('ch') && w.toLowerCase() !== 'jestech') {
    w = w.slice(0, -2) + 'k';
  }

  if (w.endsWith('ą')) w = w.slice(0, -1) + 'om';
  else if (w.endsWith('ę')) w = w.slice(0, -1) + 'e';
  w = w
    .replace(/ą([bpBP])/g, 'om$1')
    .replace(/ą/g, 'on')
    .replace(/ę([bpBP])/g, 'em$1')
    .replace(/ę/g, 'en');

  return w;
}

export function polishToGoralskiDisplay(polishInput: string): string {
  if (!polishInput.trim()) return '';
  let text = sanitizeSlovakFromDisplay(polishInput);
  for (const [pattern, replacement] of GORALSKI_LEXICON) {
    text = text.replace(pattern, (m) => preserveCase(m, replacement));
  }
  text = text.replace(/\p{L}+/gu, (w) => applyWordGoralskiPhonology(w));
  return sanitizeSlovakFromDisplay(text);
}

const SLOVAK_VOWELS = 'aąeęiouyóáéíú';

function transliterateWordToSlovakP2g(word: string): string {
  const lower = word.toLowerCase();
  if (lower === 'w') return word[0] === 'W' ? 'V' : 'v';
  if (lower === 'barz') return preserveCase(word, 'barz');

  let out = '';
  let i = 0;
  while (i < lower.length) {
    if (lower.startsWith('świe', i)) {
      out += 'svje';
      i += 4;
      continue;
    }
    if (lower.startsWith('świa', i)) {
      out += 'svja';
      i += 4;
      continue;
    }
    if (lower.startsWith('pie', i)) {
      out += 'pje';
      i += 3;
      continue;
    }
    if (lower.startsWith('dzi', i)) {
      const nextVowel = i + 3 < lower.length && SLOVAK_VOWELS.includes(lower[i + 3]);
      out += nextVowel ? 'ď' : 'ďi';
      i += 3;
      continue;
    }

    const pair = lower.slice(i, i + 2);
    if (pair === 'ch') {
      out += 'ch';
      i += 2;
      continue;
    }
    if (pair === 'rz') {
      const prev = i > 0 ? lower[i - 1] : ' ';
      const prevTwo = i >= 2 ? lower.slice(i - 2, i) : '';
      const voiceless = prev === 'p' || prev === 't' || prev === 'k' || prevTwo === 'ch';
      out += voiceless ? 'š' : 'ž';
      i += 2;
      continue;
    }
    if (pair === 'sz') {
      out += 's';
      i += 2;
      continue;
    }
    if (pair === 'cz') {
      out += 'c';
      i += 2;
      continue;
    }
    if (pair === 'św') {
      out += 'sv';
      i += 2;
      continue;
    }
    if (pair === 'źw') {
      out += 'zv';
      i += 2;
      continue;
    }
    if (pair === 'dź') {
      out += 'ď';
      i += 2;
      continue;
    }
    if (pair === 'ły') {
      out += 'ly';
      i += 2;
      continue;
    }
    if (pair === 'ło' && i === 0) {
      out += 'uo';
      i += 2;
      continue;
    }
    if (pair === 'ci') {
      const nextVowel = i + 2 < lower.length && SLOVAK_VOWELS.includes(lower[i + 2]);
      out += nextVowel ? 'ť' : 'ťi';
      i += 2;
      continue;
    }
    if (pair === 'si') {
      const nextVowel = i + 2 < lower.length && SLOVAK_VOWELS.includes(lower[i + 2]);
      out += nextVowel ? 'sj' : 'si';
      i += 2;
      continue;
    }
    if (pair === 'zi') {
      const nextVowel = i + 2 < lower.length && SLOVAK_VOWELS.includes(lower[i + 2]);
      out += nextVowel ? 'zj' : 'zi';
      i += 2;
      continue;
    }
    if (pair === 'ni') {
      const nextVowel = i + 2 < lower.length && SLOVAK_VOWELS.includes(lower[i + 2]);
      out += nextVowel ? 'ň' : 'ni';
      i += 2;
      continue;
    }

    const ch = lower[i];
    switch (ch) {
      case 'w':
        out += 'v';
        break;
      case 'ł':
        out += i === lower.length - 1 ? 'u' : 'l';
        break;
      case 'ó':
        out += 'u';
        break;
      case 'ć':
        out += 'ť';
        break;
      case 'ś':
        out += 's';
        break;
      case 'ź':
      case 'ż':
        out += 'z';
        break;
      case 'ń':
        out += 'ň';
        break;
      case 'h':
        out += 'ch';
        break;
      case 'ą':
        out += i + 1 < lower.length && (lower[i + 1] === 'b' || lower[i + 1] === 'p') ? 'om' : 'on';
        break;
      case 'ę':
        out += i + 1 < lower.length && (lower[i + 1] === 'b' || lower[i + 1] === 'p') ? 'em' : 'en';
        break;
      default:
        out += ch;
        break;
    }
    i += 1;
  }

  out = out.replace(/jj+/g, 'j');
  if (word && word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase() && out) {
    return out[0].toUpperCase() + out.slice(1);
  }
  return out;
}

export function patchGoralskiResidualSibilant(p2gText: string): string {
  return p2gText
    .replace(/ś(?=[bcdfghklmnprstwzłćńťďňšž])/g, 's')
    .replace(/Ś(?=[bcdfghklmnprstwzłćńťďňšž])/g, 'S')
    .replace(/ź(?=[bcdfghklmnprstwzłćńťďňšž])/g, 'z')
    .replace(/Ź(?=[bcdfghklmnprstwzłćńťďňšž])/g, 'Z')
    .replace(/ś/g, 's')
    .replace(/Ś/g, 'S')
    .replace(/ź/g, 'z')
    .replace(/Ź/g, 'Z');
}

export function goralskiDisplayToSlovakP2g(displayText: string): string {
  if (!displayText.trim()) return '';
  const converted = displayText.replace(/\p{L}+/gu, (w) => transliterateWordToSlovakP2g(w));
  return patchGoralskiResidualSibilant(converted);
}

// --- B06 Moscow Standard & B07 Saint Petersburg Authentic Ekan'ye Engine ---

export { buildMoscowStandardPacket } from './moscowStandardP2gEngine';

export function applySpbLexiconDisplay(
  standardRussian: string,
  eraMode: SpbEraMode = 'classic1920',
): string {
  return applySpbEkanyeDisplay(standardRussian, eraMode).displayText;
}

export function toSpbEdgeTtsInput(
  spbDisplayText: string,
  classicShchEnabled: boolean,
  eraMode: SpbEraMode = 'classic1920',
  ekanyeEnabled = true,
): string {
  const intensity: EkanyeIntensity = ekanyeEnabled ? 'authentic' : 'mild';
  return toSpbEkanyeEdgeTtsVariants(spbDisplayText, eraMode, classicShchEnabled, intensity)
    .edgeTtsInputText;
}

// --- B08 German, B10 Arabic MSA, B22 Argentine Rioplatense ---

export function normalizeGermanHochdeutsch(raw: string): string {
  return raw
    .trim()
    .replace(/\bKrapfen\b/g, 'Berliner')
    .replace(/\bSemmeln?\b/g, 'Brötchen')
    .replace(/\bServus\b/g, 'Hallo');
}

export function normalizeArabicMsa(raw: string): string {
  let out = raw.trim().replace(/([\u0621-\u064A]\u0651?)\u0627\u064B/g, '$1\u064B\u0627');
  out = out.replace(/\u0627\u064B/g, '\u064B\u0627');
  out = out.replace(/جدّاً|جدا/g, 'جِدًّا');
  return out;
}

/**
 * B10 Arabic MSA P2G:
 * - UI displayText keeps authentic Fus'ha orthography (جِدًّا, دائِمًا).
 * - edgeTtsInputText replaces word-final Tanwin-Fatha (-an) with explicit Nun+Sukun (نْ)
 *   to prevent ar-SA-HamedNeural from stretching sentence-final جِدًّا into "-an-na".
 */
export function buildArabicMsaPacket(rawArabic: string): {
  displayText: string;
  edgeTtsInputText: string;
} {
  const displayText = normalizeArabicMsa(rawArabic);
  const edgeTtsInputText = displayText
    .replace(/\u062C\u0650?\u062F(?:\u0651\u064B|\u064B\u0651|\u0651|\u064B)?\u0627\u064B?/g, 'جِدَّنْ')
    .replace(/دائِمًا|دائِماً|دائمًا|دائماً/g, 'دائِمَنْ')
    .replace(/شُكْرًا|شُكْراً|شكرًا|شكراً/g, 'شُكْرَنْ')
    .replace(/أَيْضًا|أَيْضاً|أيضًا|أيضاً/g, 'أَيْضَنْ')
    .replace(/\u062D\u064E?\u0642(?:\u0651\u064B|\u064B\u0651|\u0651|\u064B)?\u0627\u064B?/g, 'حَقَّنْ')
    .replace(/كَثِيرًا|كَثِيراً|كثيرًا|كثيراً/g, 'كَثِيرَنْ')
    .replace(
      /([\u0621-\u064A])(?:\u0651\u064B|\u064B\u0651)\u0627(?=\s*[.!?؟،]?(\s|$))/g,
      '$1\u064E\u0651\u0646\u0652',
    )
    .replace(/([\u0621-\u064A])\u064B\u0627(?=\s*[.!?؟،]?(\s|$))/g, '$1\u064E\u0646\u0652');
  return { displayText, edgeTtsInputText };
}

export function refineArgentineRioplatense(spanishText: string): {
  displayText: string;
  edgeTtsInputText: string;
} {
  return buildArgentineEnhancedPacket(spanishText);
}

export function isolateRtlCapsule(token: string): string {
  return `\u2067${token}\u2069`;
}

export interface BlockP2gRuntimeOptions {
  spbEraMode: SpbEraMode;
  spbClassicShchEnabled: boolean;
  spbEkanyeEnabled: boolean;
  spbCompilerOptions?: Partial<SpbCompilerOptions>;
  latinMode: LatinPronunciationMode;
  /** True when converting an isolated word or short chunk (avoid adding sentence-level prefixes). */
  isSnippet?: boolean;
}

/**
 * Single source of truth for converting any block's display text / chunk / word into Edge TTS P2G text
 * across all 25 blocks (B01–B25).
 */
export function convertTextForBlockP2g(
  blockId: string,
  text: string,
  opts: BlockP2gRuntimeOptions,
): { primary: string; safeFallback?: string } {
  const resolvedId = normalizeLegacyBlockId(blockId);
  if (resolvedId === 'B02') {
    return { primary: buildPerapohjolaPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B04') {
    return { primary: buildWielkopolskaPacket(text, !opts.isSnippet).edgeTtsInputText };
  }
  if (resolvedId === 'B05') {
    const display = opts.isSnippet ? text : polishToGoralskiDisplay(text);
    return { primary: goralskiDisplayToSlovakP2g(display) };
  }
  if (resolvedId === 'B06') {
    return { primary: buildMoscowStandardPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B07') {
    const spbOpts: SpbCompilerOptions = {
      ...DEFAULT_SPB_COMPILER_OPTIONS,
      enableEkanye: opts.spbEkanyeEnabled,
      enableShchAffricate: opts.spbClassicShchEnabled,
      ...(opts.spbCompilerOptions ?? {}),
      ...(opts.isSnippet ? { enableRhythmDash: false } : {}),
    };
    const compiled = compileSpbDialectSentence(text, spbOpts);
    return {
      primary: compiled.ttsP2gText,
      safeFallback: compiled.safeFallbackP2gText,
    };
  }
  if (resolvedId === 'B08') {
    return { primary: normalizeGermanHochdeutsch(text) };
  }
  if (resolvedId === 'B09') {
    return { primary: buildPlattdeutschPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B10') {
    return { primary: buildArabicMsaPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B12') {
    return { primary: buildAlgerianSharpPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B13') {
    return { primary: buildNewYorkEnglishPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B14') {
    return { primary: buildCanadianLocalizedPacket(text, Boolean(opts.isSnippet)).edgeTtsInputText };
  }
  if (resolvedId === 'B15') {
    return { primary: buildBritishCitizenPacket(text, Boolean(opts.isSnippet)).edgeTtsInputText };
  }
  if (resolvedId === 'B16') {
    return { primary: buildSanskritPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B18') {
    return { primary: buildLatinPacket(text, opts.latinMode).edgeTtsInputText };
  }
  if (resolvedId === 'B21') {
    return { primary: buildColombianEnhancedPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B22') {
    return { primary: buildArgentineEnhancedPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'B24') {
    return { primary: buildUzbekCyrillicPacket(text).edgeTtsInputText };
  }
  return { primary: text.trim() };
}

export function buildAllPackets(
  bundle: MultilingualSentenceBundle,
  genders: Record<string, GenderSlot>,
  rateOffsetPercent: number,
  spbClassicShchEnabled: boolean,
  latinMode: LatinPronunciationMode = 'classical',
  spbEraMode: SpbEraMode = 'modernSpb',
  spbEkanyeEnabled = true,
  spbCompilerOptions?: Partial<SpbCompilerOptions>,
): Record<string, RenderedBlockPacket> {
  const result: Record<string, RenderedBlockPacket> = {};
  const resolvedSpbOptions: SpbCompilerOptions = {
    ...DEFAULT_SPB_COMPILER_OPTIONS,
    enableEkanye: spbEkanyeEnabled,
    enableShchAffricate: spbClassicShchEnabled,
    enableArchaicLexicon: spbEraMode === 'classic1920',
    ...(spbCompilerOptions ?? {}),
  };

  for (const spec of MDS_BLOCKS) {
    const raw = bundle.rawBlockTexts[spec.id] ?? bundle.englishUsText;
    const slot = genders[spec.id] ?? 'primary';

    let displayText = raw.trim();
    let stressedText: string | undefined;
    let edgeTtsInputText = displayText;
    let safeFallbackP2gText: string | undefined;
    let ipaText = bundle.ipaOverrides[spec.id] ?? '';

    if (spec.id === 'B02') {
      const fiNorth = buildPerapohjolaPacket(raw);
      displayText = fiNorth.displayText;
      edgeTtsInputText = fiNorth.edgeTtsInputText;
    } else if (spec.id === 'B04') {
      const wlkp = buildWielkopolskaPacket(raw, true);
      displayText = wlkp.displayText;
      edgeTtsInputText = wlkp.edgeTtsInputText;
    } else if (spec.id === 'B05') {
      displayText = polishToGoralskiDisplay(raw);
      edgeTtsInputText = goralskiDisplayToSlovakP2g(displayText);
    } else if (spec.id === 'B06') {
      const moscow = buildMoscowStandardPacket(raw);
      displayText = moscow.displayText;
      edgeTtsInputText = moscow.edgeTtsInputText;
    } else if (spec.id === 'B07') {
      const spb = compileSpbDialectSentence(raw, resolvedSpbOptions);
      displayText = spb.displayText;
      stressedText = spb.stressedText;
      edgeTtsInputText = spb.ttsP2gText;
      safeFallbackP2gText = spb.safeFallbackP2gText;
      ipaText = spb.ipaSummary;
    } else if (spec.id === 'B08') {
      displayText = normalizeGermanHochdeutsch(raw);
      edgeTtsInputText = displayText;
    } else if (spec.id === 'B09') {
      const platt = buildPlattdeutschPacket(raw);
      displayText = platt.displayText;
      edgeTtsInputText = platt.edgeTtsInputText;
    } else if (spec.id === 'B10') {
      const enrichedMsa = enrichArabicTashkeel(raw, 'msa');
      const ar = buildArabicMsaPacket(enrichedMsa);
      displayText = ar.displayText;
      edgeTtsInputText = ar.edgeTtsInputText;
    } else if (spec.id === 'B11') {
      displayText = adaptArabicToMoroccanDarija(raw);
      edgeTtsInputText = displayText;
    } else if (spec.id === 'B12') {
      const enrichedDz = adaptArabicToAlgerianDarja(raw);
      const dz = buildAlgerianSharpPacket(enrichedDz);
      displayText = dz.displayText;
      edgeTtsInputText = dz.edgeTtsInputText;
    } else if (spec.id === 'B13') {
      const nyc = buildNewYorkEnglishPacket(raw);
      displayText = nyc.displayText;
      edgeTtsInputText = nyc.edgeTtsInputText;
    } else if (spec.id === 'B14') {
      const ca = buildCanadianLocalizedPacket(raw, false);
      displayText = ca.displayText;
      edgeTtsInputText = ca.edgeTtsInputText;
    } else if (spec.id === 'B15') {
      const baseEn = (bundle.englishUsText || raw).trim();
      if (baseEn && !/[가-힣]/.test(baseEn)) {
        const ukCitizen = transformToBritishCitizenEnglish(baseEn);
        displayText = ukCitizen.displayText;
        edgeTtsInputText = ukCitizen.edgeTtsInputText;
        if (!ipaText) ipaText = ukCitizen.ipaText;
      }
    } else if (spec.id === 'B16') {
      const sanitizedSa = sanitizeClassicalFreeTranslation('B16', raw);
      const sa = buildSanskritPacket(sanitizedSa);
      displayText = sa.displayText;
      edgeTtsInputText = sa.edgeTtsInputText;
    } else if (spec.id === 'B18') {
      const sanitizedLa = sanitizeClassicalFreeTranslation('B18', raw);
      const la = buildLatinPacket(sanitizedLa, latinMode);
      displayText = la.displayText;
      edgeTtsInputText = la.edgeTtsInputText;
    } else if (spec.id === 'B21') {
      const co = buildColombianEnhancedPacket(raw);
      displayText = co.displayText;
      edgeTtsInputText = co.edgeTtsInputText;
    } else if (spec.id === 'B22') {
      const ar = buildArgentineEnhancedPacket(raw);
      displayText = ar.displayText;
      edgeTtsInputText = ar.edgeTtsInputText;
    } else if (spec.id === 'B24') {
      const uz = buildUzbekCyrillicPacket(raw);
      displayText = uz.displayText;
      edgeTtsInputText = uz.edgeTtsInputText;
    }

    // 제2보호층(전 탭·전 블록 문자계 무결성 가드): 한글 누출·B05 슬로바키아 문자·B10~B12 아랍 단모음·B24 우즈벡 키릴 강제 보정
    const guardedDisplay = guardBlockScriptIntegrity(
      spec.id,
      displayText,
      bundle.englishUsText,
    );
    if (guardedDisplay !== displayText) {
      displayText = guardedDisplay;
      if (spec.id === 'B24') {
        edgeTtsInputText = buildUzbekCyrillicPacket(displayText).edgeTtsInputText;
      } else if (spec.id === 'B05') {
        edgeTtsInputText = goralskiDisplayToSlovakP2g(displayText);
      } else if (spec.id === 'B10') {
        edgeTtsInputText = buildArabicMsaPacket(displayText).edgeTtsInputText;
      } else if (spec.id === 'B11') {
        edgeTtsInputText = displayText;
      } else if (spec.id === 'B12') {
        edgeTtsInputText = buildAlgerianSharpPacket(displayText).edgeTtsInputText;
      } else if (spec.id !== 'B07' && spec.id !== 'B16' && spec.id !== 'B18') {
        edgeTtsInputText = displayText;
      }
    }

    const voice = assertMonolingualEdgeVoice(
      slot === 'primary' ? spec.primaryVoice : spec.secondaryVoice,
    );
    // B15 영국 시민(Everyday UK): en-GB-RyanNeural (0.98x primary) / en-GB-SoniaNeural (0.98x secondary)
    const slotBaseRate = spec.defaultRate;
    // Strict <= 1.00x upper clamp to eliminate Android WebView >1.0x mute bug across all 25 blocks
    const playbackRate = Math.min(
      1.0,
      Math.max(0.75, Number((slotBaseRate * (1 + rateOffsetPercent / 100)).toFixed(2))),
    );

    result[spec.id] = {
      spec,
      displayText,
      stressedText,
      edgeTtsInputText,
      safeFallbackP2gText,
      ipaText,
      voice,
      playbackRate,
    };
  }

  return result;
}
