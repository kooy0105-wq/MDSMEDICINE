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
import {
  assertPurePolishGoralUi,
  buildGoralAsciiSafeRetryText,
  compileGoralTextToSkTts,
  compilePodhaleGoralSentence,
} from '../engines/goral/podhaleGoralCompiler';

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
    if (opts.isSnippet) {
      const uiClean = assertPurePolishGoralUi(text);
      const tts = compileGoralTextToSkTts(uiClean);
      return {
        primary: tts,
        safeFallback: buildGoralAsciiSafeRetryText(tts),
      };
    }
    const compiled = compilePodhaleGoralSentence(text);
    return {
      primary: compiled.ttsP2gText,
      safeFallback: compiled.safeAsciiRetryText,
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
      const goral = compilePodhaleGoralSentence(raw);
      displayText = goral.displayText;
      stressedText = goral.stressedText;
      edgeTtsInputText = goral.ttsP2gText;
      safeFallbackP2gText = goral.safeAsciiRetryText;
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
