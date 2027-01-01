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
import { resolveB07EdgeVoice } from '../engines/spb/spbVoiceGenderResolver';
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
import {
  assertPurePolishGoralUi,
  buildGoralAsciiSafeRetryText,
  compileGoralTextToSkTts,
  compilePodhaleGoralSentence,
} from '../engines/goral/podhaleGoralCompiler';
import { ensureDialectTextDiffersFromStandard } from '../engines/translate/dialectDifferentiationGate';
import {
  buildArabicEgyptianPacket,
  buildArabicQatariPacket,
  buildGermanBavarianPacket,
  buildGermanSwabianPacket,
  buildPolishKuyavianPacket,
  buildPolishSilesianPacket,
  buildTibetanNeNpPacket,
} from '../engines/new_dialects/newDialectsP2gCompiler';
import { buildChagataiPersoArabicPacket } from '../engines/chagatai/chagataiPersoArabicEngine';
import {
  compilePolishExtremeDialect,
  isPolishExtremeDialectBlock,
} from '../engines/polish/polishExtremeDialectCompiler';
import { compileNBlockDialect } from '../engines/nBlocks/nBlocksDialectCompiler';
import {
  getNBlockAudioProfile,
  getNBlockDialectIdForBlockId,
} from '../engines/nBlocks/nBlocksAudioProfile';
import {
  compileN38LimburgInteractive,
  compileN39NorthHollandInteractive,
  DEFAULT_LIMBURG_FLAGS,
  DEFAULT_NORTH_HOLLAND_FLAGS,
  ZAANS_DIALECT_META,
  type LimburgFlags,
  type NorthHollandFlags,
} from '../engines/dutch/dutchDialectCompiler';
import {
  compileExpandedDialectInteractive,
  type ExpandedDialectFlags,
} from '../engines/regional/expandedDialectPanelsCompiler';
import {
  POMOR_BG_BORISLAV_VOICE,
  POMOR_BG_KALINA_VOICE,
  POMOR_UK_OSTAP_VOICE,
  POMOR_UK_POLINA_VOICE,
  resolvePomorEngine,
} from '../engines/regional/pomorOkanyeSynthEngine';
import {
  compileGeorgianCoachPacket,
  GEORGIAN_TTS_RATE,
  sanitizeForGeorgianTTS,
} from '../engines/georgian/georgianMkhedruliCoachEngine';

const FORBIDDEN_SLOVAK_DISPLAY_RE = /[ľĽôÔäÄŕŔťŤďĎžŽšŠňŇ]/;

export function sanitizeSlovakFromDisplay(text: string): string {
  if (!FORBIDDEN_SLOVAK_DISPLAY_RE.test(text)) return text;
  return assertPurePolishGoralUi(text);
}

export function polishToGoralskiDisplay(polishInput: string): string {
  if (!polishInput.trim()) return '';
  return compilePodhaleGoralSentence(polishInput).displayText;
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
  return compileGoralTextToSkTts(assertPurePolishGoralUi(displayText));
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
  n38Flags?: LimburgFlags;
  n39Flags?: NorthHollandFlags;
  b02Flags?: ExpandedDialectFlags;
  b04Flags?: ExpandedDialectFlags;
  fyFlags?: ExpandedDialectFlags;
  /** True when converting an isolated word or short chunk (avoid adding sentence-level prefixes). */
  isSnippet?: boolean;
}

/**
 * Single source of truth for converting any block's display text / chunk / word into Edge TTS P2G text
 * across all 49 blocks.
 */
export function convertTextForBlockP2g(
  blockId: string,
  text: string,
  opts: BlockP2gRuntimeOptions,
): { primary: string; safeFallback?: string } {
  const resolvedId = normalizeLegacyBlockId(blockId);
  if (resolvedId === 'B02') {
    if (opts.b02Flags) {
      return {
        primary:
          compileExpandedDialectInteractive('B02', text, opts.b02Flags).speechText ||
          text.trim(),
      };
    }
    return { primary: buildPerapohjolaPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'KA') {
    return { primary: sanitizeForGeorgianTTS(text) || text.trim() };
  }
  if (resolvedId === 'B04') {
    if (opts.b04Flags) {
      const effectiveFlags: ExpandedDialectFlags = opts.isSnippet
        ? { ...opts.b04Flags, rule1: false }
        : opts.b04Flags;
      return {
        primary:
          compileExpandedDialectInteractive('B04', text, effectiveFlags).speechText ||
          text.trim(),
      };
    }
    return {
      primary: compilePolishExtremeDialect(text, 'B04_wielkopolska', {
        isSnippet: opts.isSnippet,
      }).ttsP2gText,
    };
  }
  if (resolvedId === 'FY') {
    const activeFyFlags: ExpandedDialectFlags = opts.fyFlags ?? {
      rule1: true,
      rule2: true,
      rule3: true,
      rule4: false,
    };
    return {
      primary:
        compileExpandedDialectInteractive('FY', text, activeFyFlags).speechText ||
        text.trim(),
    };
  }
  if (resolvedId === 'B05') {
    if (opts.isSnippet) {
      const uiClean = assertPurePolishGoralUi(text);
      const tts = compileGoralTextToSkTts(uiClean);
      return {
        primary: tts,
        safeFallback: buildGoralAsciiSafeRetryText(tts),
      };
    }
    const compiled = compilePodhaleGoralSentence(text);
    const hasHej = /^hej\b/i.test(compiled.ttsP2gText);
    const ttsWithHej =
      !hasHej && compiled.ttsP2gText
        ? `Hej, ${compiled.ttsP2gText[0].toLowerCase()}${compiled.ttsP2gText.slice(1)}`
        : compiled.ttsP2gText;
    return {
      primary: ttsWithHej,
      safeFallback: buildGoralAsciiSafeRetryText(ttsWithHej),
    };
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
  if (resolvedId === 'N43') {
    const trimmed = text.trim();
    return { primary: trimmed, safeFallback: trimmed };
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
  if (resolvedId === 'N01') {
    return {
      primary: compilePolishExtremeDialect(text, 'N01_silesian', {
        isSnippet: opts.isSnippet,
      }).ttsP2gText,
    };
  }
  if (resolvedId === 'N02') {
    return {
      primary: compilePolishExtremeDialect(text, 'N02_kuyavian', {
        isSnippet: opts.isSnippet,
      }).ttsP2gText,
    };
  }
  if (resolvedId === 'N03') {
    return { primary: buildGermanBavarianPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'N04') {
    return { primary: buildGermanSwabianPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'N05') {
    return { primary: buildArabicEgyptianPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'N06') {
    return { primary: buildArabicQatariPacket(text).edgeTtsInputText };
  }
  if (resolvedId === 'N07') {
    const bo = buildTibetanNeNpPacket(text);
    return { primary: bo.edgeTtsInputText, safeFallback: bo.safeFallbackP2gText };
  }
  if (resolvedId === 'N11') {
    const chag = buildChagataiPersoArabicPacket(text);
    return { primary: chag.edgeTtsInputText, safeFallback: chag.safeFallbackP2gText };
  }
  if (resolvedId === 'N38') {
    const nlLimb = compileN38LimburgInteractive(text, opts.n38Flags ?? DEFAULT_LIMBURG_FLAGS);
    return { primary: nlLimb.ttsText || text.trim() };
  }
  if (resolvedId === 'N39') {
    const nlNh = compileN39NorthHollandInteractive(text, opts.n39Flags ?? DEFAULT_NORTH_HOLLAND_FLAGS);
    return { primary: nlNh.ttsText || text.trim() };
  }
  const nDialectId = getNBlockDialectIdForBlockId(resolvedId);
  if (nDialectId) {
    const compiled = compileNBlockDialect(nDialectId, text);
    return { primary: compiled.ttsText || text.trim() };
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
  n38Flags: LimburgFlags = DEFAULT_LIMBURG_FLAGS,
  n39Flags: NorthHollandFlags = DEFAULT_NORTH_HOLLAND_FLAGS,
  b02Flags?: ExpandedDialectFlags,
  b04Flags?: ExpandedDialectFlags,
  fyFlags?: ExpandedDialectFlags,
  n43Flags?: ExpandedDialectFlags,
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
    const rawCandidate = bundle.rawBlockTexts[spec.id];
    const raw =
      typeof rawCandidate === 'string' && rawCandidate.trim().length > 0
        ? rawCandidate
        : bundle.englishUsText || bundle.sourceInput || '';
    const slot = genders[spec.id] ?? 'primary';

    let displayText = raw.trim();
    let stressedText: string | undefined;
    let edgeTtsInputText = displayText;
    let safeFallbackP2gText: string | undefined;
    let ipaText = bundle.ipaOverrides[spec.id] ?? '';
    let b07RateOverride: number | undefined;
    let b02RateOverride: number | undefined;
    let b04RateOverride: number | undefined;
    let fyRateOverride: number | undefined;

    if (spec.id === 'B02') {
      if (b02Flags) {
        const fiSource =
          (bundle.rawBlockTexts.B01 && bundle.rawBlockTexts.B01.trim()) || raw;
        const compiledFi = compileExpandedDialectInteractive('B02', fiSource, b02Flags);
        displayText = compiledFi.displayText || fiSource;
        edgeTtsInputText = compiledFi.speechText || displayText;
        b02RateOverride = compiledFi.effectiveRate;
      } else {
        const fiNorth = buildPerapohjolaPacket(raw);
        const diffed = ensureDialectTextDiffersFromStandard(
          'B02',
          result.B01?.displayText ?? bundle.rawBlockTexts.B01 ?? '',
          fiNorth.displayText,
          fiNorth.edgeTtsInputText,
        );
        displayText = diffed.displayText;
        edgeTtsInputText = diffed.edgeTtsInputText;
      }
    } else if (spec.id === 'B04') {
      if (b04Flags) {
        const plSource =
          (bundle.rawBlockTexts.B03 && bundle.rawBlockTexts.B03.trim()) || raw;
        const compiledPl = compileExpandedDialectInteractive('B04', plSource, b04Flags);
        displayText = compiledPl.displayText || plSource;
        edgeTtsInputText = compiledPl.speechText || displayText;
        b04RateOverride = compiledPl.effectiveRate;
      } else {
        const wlkp = compilePolishExtremeDialect(raw, 'B04_wielkopolska');
        const diffed = ensureDialectTextDiffersFromStandard(
          'B04',
          result.B03?.displayText ?? bundle.rawBlockTexts.B03 ?? '',
          wlkp.displayText,
          wlkp.ttsP2gText,
        );
        displayText = diffed.displayText;
        edgeTtsInputText = diffed.edgeTtsInputText;
      }
    } else if (spec.id === 'FY') {
      const activeFyFlags: ExpandedDialectFlags = fyFlags ?? {
        rule1: true,
        rule2: true,
        rule3: true,
        rule4: false,
      };
      const nlStandardRef = (
        result.N37?.displayText ??
        bundle.rawBlockTexts.N37 ??
        ''
      ).trim();
      const compiledFy = compileExpandedDialectInteractive(
        'FY',
        raw,
        activeFyFlags,
        nlStandardRef,
      );
      displayText = compiledFy.displayText || raw.trim();
      edgeTtsInputText = compiledFy.speechText || displayText;
      fyRateOverride = compiledFy.effectiveRate;
    } else if (spec.id === 'B05') {
      const goral = compilePodhaleGoralSentence(raw);
      const hasHej = /^hej\b/i.test(goral.displayText);
      const addHej = (s: string, stressed = false) => {
        if (!s || hasHej) return s;
        const body = s.length > 1 && s[0] !== 'ˈ' ? s[0].toLowerCase() + s.slice(1) : s;
        return stressed ? `ˈHej, ${body}` : `Hej, ${body}`;
      };
      displayText = addHej(goral.displayText, false);
      stressedText = addHej(goral.stressedText, true);
      edgeTtsInputText = addHej(goral.ttsP2gText, false);
      safeFallbackP2gText = buildGoralAsciiSafeRetryText(edgeTtsInputText);
      ipaText = goral.ipaSummary;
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
      b07RateOverride = spb.playbackRate;
    } else if (spec.id === 'B08') {
      displayText = normalizeGermanHochdeutsch(raw);
      edgeTtsInputText = displayText;
    } else if (spec.id === 'B09') {
      const platt = buildPlattdeutschPacket(raw);
      const diffed = ensureDialectTextDiffersFromStandard(
        'B09',
        result.B08?.displayText ?? bundle.rawBlockTexts.B08 ?? '',
        platt.displayText,
        platt.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'B10') {
      const enrichedMsa = enrichArabicTashkeel(raw, 'msa');
      const ar = buildArabicMsaPacket(enrichedMsa);
      displayText = ar.displayText;
      edgeTtsInputText = ar.edgeTtsInputText;
    } else if (spec.id === 'B11') {
      const moroccan = adaptArabicToMoroccanDarija(raw);
      const diffed = ensureDialectTextDiffersFromStandard(
        'B11',
        result.B10?.displayText ?? bundle.rawBlockTexts.B10 ?? '',
        moroccan,
        moroccan,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'B12') {
      const enrichedDz = adaptArabicToAlgerianDarja(raw);
      const dz = buildAlgerianSharpPacket(enrichedDz);
      const diffed = ensureDialectTextDiffersFromStandard(
        'B12',
        result.B10?.displayText ?? bundle.rawBlockTexts.B10 ?? '',
        dz.displayText,
        dz.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'B13') {
      const nyc = buildNewYorkEnglishPacket(raw);
      displayText = nyc.displayText;
      edgeTtsInputText = nyc.edgeTtsInputText;
    } else if (spec.id === 'B14') {
      const ca = buildCanadianLocalizedPacket(raw, false);
      const diffed = ensureDialectTextDiffersFromStandard(
        'B14',
        result.B13?.displayText ?? bundle.rawBlockTexts.B13 ?? '',
        ca.displayText,
        ca.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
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
      const diffed = ensureDialectTextDiffersFromStandard(
        'B21',
        result.B20?.displayText ?? bundle.rawBlockTexts.B20 ?? '',
        co.displayText,
        co.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'B22') {
      const ar = buildArgentineEnhancedPacket(raw);
      const diffed = ensureDialectTextDiffersFromStandard(
        'B22',
        result.B20?.displayText ?? bundle.rawBlockTexts.B20 ?? '',
        ar.displayText,
        ar.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'B24') {
      const uz = buildUzbekCyrillicPacket(raw);
      displayText = uz.displayText;
      edgeTtsInputText = uz.edgeTtsInputText;
    } else if (spec.id === 'N01') {
      const sil = compilePolishExtremeDialect(raw, 'N01_silesian');
      const diffed = ensureDialectTextDiffersFromStandard(
        'N01',
        result.B03?.displayText ?? bundle.rawBlockTexts.B03 ?? '',
        sil.displayText,
        sil.ttsP2gText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'N03') {
      const bav = buildGermanBavarianPacket(raw);
      const diffed = ensureDialectTextDiffersFromStandard(
        'N03',
        result.B08?.displayText ?? bundle.rawBlockTexts.B08 ?? '',
        bav.displayText,
        bav.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'N04') {
      const swa = buildGermanSwabianPacket(raw);
      const diffed = ensureDialectTextDiffersFromStandard(
        'N04',
        result.B08?.displayText ?? bundle.rawBlockTexts.B08 ?? '',
        swa.displayText,
        swa.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'N05') {
      const eg = buildArabicEgyptianPacket(raw);
      const diffed = ensureDialectTextDiffersFromStandard(
        'N05',
        result.B10?.displayText ?? bundle.rawBlockTexts.B10 ?? '',
        eg.displayText,
        eg.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'N06') {
      const qa = buildArabicQatariPacket(raw);
      const diffed = ensureDialectTextDiffersFromStandard(
        'N06',
        result.B10?.displayText ?? bundle.rawBlockTexts.B10 ?? '',
        qa.displayText,
        qa.edgeTtsInputText,
      );
      displayText = diffed.displayText;
      edgeTtsInputText = diffed.edgeTtsInputText;
    } else if (spec.id === 'N07') {
      const bo = buildTibetanNeNpPacket(raw);
      displayText = bo.displayText;
      edgeTtsInputText = bo.edgeTtsInputText;
      safeFallbackP2gText = bo.safeFallbackP2gText;
    } else if (spec.id === 'N11') {
      const uzbekSource =
        (bundle.rawBlockTexts.B24 && bundle.rawBlockTexts.B24.trim()) || raw;
      const chag = buildChagataiPersoArabicPacket(uzbekSource);
      displayText = chag.displayText;
      stressedText = chag.uzbekLatinSource;
      edgeTtsInputText = chag.edgeTtsInputText;
      safeFallbackP2gText = chag.safeFallbackP2gText;
      if (!ipaText) ipaText = chag.ipaHint;
    } else if (spec.id === 'N38') {
      const standardNl = (bundle.rawBlockTexts.N38 ?? bundle.rawBlockTexts.N37 ?? raw).trim();
      const nlLimb = compileN38LimburgInteractive(standardNl, n38Flags);
      displayText = nlLimb.dialectText || standardNl;
      edgeTtsInputText = nlLimb.ttsText || displayText;
    } else if (spec.id === 'N39') {
      const standardNl = (bundle.rawBlockTexts.N39 ?? bundle.rawBlockTexts.N37 ?? raw).trim();
      const nlNh = compileN39NorthHollandInteractive(standardNl, n39Flags);
      displayText = nlNh.dialectText || standardNl;
      edgeTtsInputText = nlNh.ttsText || displayText;
    } else if (spec.id === 'N43') {
      const activeN43Flags: ExpandedDialectFlags = n43Flags ?? {
        rule1: true,
        rule2: true,
        rule3: true,
        rule4: false,
        pomorEngine: 'uk',
        pomorPureOkanyeEnabled: true,
        pomorSynthEnabled: false,
        pomorForcedStressEnabled: true,
        pomorTier: 'enhanced',
      };
      const pomorSource =
        (bundle.rawBlockTexts.B06 && bundle.rawBlockTexts.B06.trim()) || raw;
      const compiledPomor = compileExpandedDialectInteractive('N43', pomorSource, activeN43Flags);
      displayText = compiledPomor.displayText || pomorSource;
      edgeTtsInputText = compiledPomor.speechText || displayText;
      safeFallbackP2gText = edgeTtsInputText;
    } else if (spec.id === 'KA') {
      const ka = compileGeorgianCoachPacket(raw);
      displayText = ka.rawMkhedruli || raw.trim();
      edgeTtsInputText = ka.speechText || displayText;
      if (!ipaText) ipaText = ka.latinTranscription;
    } else {
      const nDialectId = getNBlockDialectIdForBlockId(spec.id);
      if (nDialectId) {
        const compiled = compileNBlockDialect(nDialectId, raw);
        displayText = compiled.dialectDisplayText || raw.trim();
        edgeTtsInputText = compiled.ttsText || displayText;
      }
    }

    // 제2보호층(전 탭·전 블록 문자계 무결성 가드): 한글 누출·B05 슬로바키아 문자·B10~B12 아랍 단모음·B24 우즈벡 키릴 강제 보정
    const guardedDisplay = guardBlockScriptIntegrity(
      spec.id,
      displayText,
      bundle.englishUsText,
    );
    if (guardedDisplay !== displayText) {
      displayText = guardedDisplay;
      const nDialectId = getNBlockDialectIdForBlockId(spec.id);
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
      } else if (spec.id === 'B04') {
        edgeTtsInputText = b04Flags
          ? compileExpandedDialectInteractive('B04', displayText, b04Flags).speechText || displayText
          : compilePolishExtremeDialect(displayText, 'B04_wielkopolska').ttsP2gText;
      } else if (spec.id === 'FY') {
        const activeFyFlags: ExpandedDialectFlags = fyFlags ?? {
          rule1: true,
          rule2: true,
          rule3: true,
          rule4: false,
        };
        const nlStandardRef = (
          result.N37?.displayText ??
          bundle.rawBlockTexts.N37 ??
          ''
        ).trim();
        edgeTtsInputText =
          compileExpandedDialectInteractive('FY', displayText, activeFyFlags, nlStandardRef)
            .speechText || displayText;
      } else if (spec.id === 'N01') {
        edgeTtsInputText = compilePolishExtremeDialect(displayText, 'N01_silesian').ttsP2gText;
      } else if (spec.id === 'N03') {
        edgeTtsInputText = buildGermanBavarianPacket(displayText).edgeTtsInputText;
      } else if (spec.id === 'N04') {
        edgeTtsInputText = buildGermanSwabianPacket(displayText).edgeTtsInputText;
      } else if (spec.id === 'N05') {
        edgeTtsInputText = buildArabicEgyptianPacket(displayText).edgeTtsInputText;
      } else if (spec.id === 'N06') {
        edgeTtsInputText = buildArabicQatariPacket(displayText).edgeTtsInputText;
      } else if (spec.id === 'N07') {
        edgeTtsInputText = buildTibetanNeNpPacket(displayText).edgeTtsInputText;
      } else if (spec.id === 'N11') {
        const uzbekSource =
          (bundle.rawBlockTexts.B24 && bundle.rawBlockTexts.B24.trim()) || displayText;
        const chag = buildChagataiPersoArabicPacket(uzbekSource);
        displayText = chag.displayText;
        edgeTtsInputText = chag.edgeTtsInputText;
      } else if (spec.id === 'N38') {
        edgeTtsInputText = compileN38LimburgInteractive(displayText, n38Flags).ttsText || displayText;
      } else if (spec.id === 'N39') {
        edgeTtsInputText = compileN39NorthHollandInteractive(displayText, n39Flags).ttsText || displayText;
      } else if (spec.id === 'KA') {
        edgeTtsInputText = sanitizeForGeorgianTTS(displayText) || displayText;
      } else if (nDialectId) {
        edgeTtsInputText = compileNBlockDialect(nDialectId, displayText).ttsText || displayText;
      } else if (spec.id !== 'B07' && spec.id !== 'B16' && spec.id !== 'B18') {
        edgeTtsInputText = displayText;
      }
    }

    const nAudioProfile = getNBlockAudioProfile(spec.id);
    const isB04Kuyavia = spec.id === 'B04' && Boolean(b04Flags?.kuyaviaMode);
    const n43Engine = spec.id === 'N43' ? resolvePomorEngine(n43Flags) : null;
    const voice =
      spec.id === 'B07'
        ? resolveB07EdgeVoice(slot === 'secondary' ? 'male' : 'female').voiceId
        : n43Engine === 'bg'
          ? assertMonolingualEdgeVoice(
              slot === 'primary' ? POMOR_BG_BORISLAV_VOICE : POMOR_BG_KALINA_VOICE,
            )
          : n43Engine === 'uk'
            ? assertMonolingualEdgeVoice(
                slot === 'primary' ? POMOR_UK_OSTAP_VOICE : POMOR_UK_POLINA_VOICE,
              )
            : isB04Kuyavia
              ? assertMonolingualEdgeVoice(
                  slot === 'primary' ? 'pl-PL-ZofiaNeural' : 'pl-PL-MarekNeural',
                )
              : nAudioProfile?.lockedVoiceId
                ? assertMonolingualEdgeVoice(nAudioProfile.lockedVoiceId)
                : assertMonolingualEdgeVoice(
                    slot === 'primary' ? spec.primaryVoice : spec.secondaryVoice,
                  );
    // B07 초극강모드 0.96x 고정, B02 사보 ON 0.95x / 페르호 OFF 0.92x, B04 쿠야비 ON 0.94x / 비엘코 OFF 1.05x, FY 서프리슬란트 0.95x, N39 자안담(Zaans) 0.95x, N43 포모르 bg/uk Edge 0.95x, KA 조지아어 0.96x
    const slotBaseRate =
      spec.id === 'B07' && b07RateOverride !== undefined
        ? b07RateOverride
        : spec.id === 'B02' && b02RateOverride !== undefined
          ? b02RateOverride
          : spec.id === 'B04' && b04RateOverride !== undefined
            ? b04RateOverride
            : spec.id === 'FY' && fyRateOverride !== undefined
              ? fyRateOverride
              : spec.id === 'KA'
                ? GEORGIAN_TTS_RATE
                : spec.id === 'N39' && n39Flags.zaansDialect
                  ? ZAANS_DIALECT_META.rate
                  : n43Engine === 'bg' || n43Engine === 'uk'
                    ? 0.95
                    : spec.defaultRate;
    // B04 비엘코폴스카 경쾌 1.05x(preservesPitch=false) 전용 상한 허용, 쿠야비 ON 및 그 외 블록은 <= 1.00x 유지
    const upperRateCap =
      isPolishExtremeDialectBlock(spec.id) && spec.id === 'B04' && !isB04Kuyavia ? 1.1 : 1.0;
    const playbackRate =
      spec.id === 'B07' &&
      (resolvedSpbOptions.ekanyeBoostLevel === 'living_spb_hyper_max' ||
        resolvedSpbOptions.ekanyeBoostLevel === 'spb_alive_2_ice')
        ? 0.96
        : spec.id === 'B07' &&
            resolvedSpbOptions.enableEkanye &&
            resolvedSpbOptions.ekanyeBoostLevel === 'enhanced'
          ? 0.97
          : Math.min(
              upperRateCap,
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
