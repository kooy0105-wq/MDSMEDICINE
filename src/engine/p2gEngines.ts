import {
  type GenderSlot,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
  MDS_BLOCKS,
  assertMonolingualEdgeVoice,
} from './mdsSpecs';
import { buildSanskritPacket } from './sanskritKannadaP2gEngine';
import {
  buildLatinPacket,
  type LatinPronunciationMode,
} from './latinItalianP2gEngine';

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

export function goralskiDisplayToSlovakP2g(displayText: string): string {
  if (!displayText.trim()) return '';
  return displayText.replace(/\p{L}+/gu, (w) => transliterateWordToSlovakP2g(w));
}

// --- B5 Saint Petersburg Russian Engine ---

function convertMascAdjToFemNom(adj: string): string {
  const lower = adj.toLowerCase();
  let fem = adj;
  if (lower.endsWith('ний')) fem = adj.slice(0, -3) + 'няя';
  else if (/(?:жий|чий|ший|щий|гий|кий|хий|ый|ой)$/.test(lower)) fem = adj.slice(0, -2) + 'ая';
  return preserveCase(adj, fem);
}

function convertFemAdjToMascNom(adj: string): string {
  const lower = adj.toLowerCase();
  let masc = adj;
  if (lower.endsWith('няя')) masc = adj.slice(0, -3) + 'ний';
  else if (/(?:жая|чая|шая|щая|гая|кая|хая)$/.test(lower)) masc = adj.slice(0, -2) + 'ий';
  else if (lower.endsWith('ая')) masc = adj.slice(0, -2) + 'ый';
  return preserveCase(adj, masc);
}

const SPB_LEXICON_PAIRS: Array<[RegExp, string]> = [
  [unicodeWordRegex('в\\s+подъезде'), 'в парадной'],
  [unicodeWordRegex('подъезда'), 'парадной'],
  [unicodeWordRegex('подъезде'), 'парадной'],
  [unicodeWordRegex('подъезду'), 'парадной'],
  [unicodeWordRegex('подъезд'), 'парадная'],
  [unicodeWordRegex('бордюр'), 'поребрик'],
  [unicodeWordRegex('бордюра'), 'поребрика'],
  [unicodeWordRegex('бордюру'), 'поребрику'],
  [unicodeWordRegex('бордюре'), 'поребрике'],
  [unicodeWordRegex('бордюры'), 'поребрики'],
  [unicodeWordRegex('шаурма'), 'шаверма'],
  [unicodeWordRegex('шаурму'), 'шаверму'],
  [unicodeWordRegex('шаурмы'), 'шавермы'],
  [unicodeWordRegex('шаурмой'), 'шавермой'],
  [unicodeWordRegex('водолазка'), 'бадлон'],
  [unicodeWordRegex('водолазку'), 'бадлон'],
  [unicodeWordRegex('водолазке'), 'бадлоне'],
  [unicodeWordRegex('пончик'), 'пышка'],
  [unicodeWordRegex('пончики'), 'пышки'],
  [unicodeWordRegex('пончиков'), 'пышек'],
  [unicodeWordRegex('гречка'), 'греча'],
  [unicodeWordRegex('гречку'), 'гречу'],
  [unicodeWordRegex('гречки'), 'гречи'],
  [unicodeWordRegex('гречкой'), 'гречой'],
  [unicodeWordRegex('курица'), 'кура'],
  [unicodeWordRegex('курицу'), 'куру'],
  [unicodeWordRegex('курицы'), 'куры'],
  [unicodeWordRegex('курицей'), 'курой'],
  [unicodeWordRegex('батон'), 'булка'],
  [unicodeWordRegex('батона'), 'булки'],
  [unicodeWordRegex('батоны'), 'булки'],
  [unicodeWordRegex('ластик'), 'стёрка'],
  [unicodeWordRegex('сосулька'), 'сосуля'],
  [unicodeWordRegex('сосульки'), 'сосули'],
];

const SPB_TTS_ORTHOEPY_PATCHES: Array<[RegExp, string]> = [
  [/булочн/gi, 'булочьн'],
  [/прачечн/gi, 'прачечьн'],
  [/пышечн/gi, 'пышечьн'],
  [/коричнев/gi, 'коричьнев'],
  [/яичниц/gi, 'яичьниц'],
  [/скворечн/gi, 'скворечьн'],
  [/горчичн/gi, 'горчичьн'],
  [/сливочн/gi, 'сливочьн'],
  [/молочн/gi, 'молочьн'],
  [/скучн/gi, 'скучьн'],
  [/порядочн/gi, 'порядочьн'],
  [/копеечн/gi, 'копеечьн'],
  [/конечн/gi, 'конечьн'],
  [/точн/gi, 'точьн'],
  [/дрожжи/gi, 'дрожжы'],
  [/позже/gi, 'пожжэ'],
  [/вожжи/gi, 'вожжы'],
  [/визжать/gi, 'вижжать'],
  [unicodeWordRegex('дождь'), 'дошть'],
  [unicodeWordRegex('дожди'), 'дож-ди'],
  [unicodeWordRegex('дождя'), 'дож-дя'],
  [unicodeWordRegex('дождём'), 'дож-дём'],
];

export function applySpbLexiconDisplay(standardRussian: string): string {
  if (!standardRussian.trim()) return '';
  let out = standardRussian;

  out = out.replace(
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\s+батон(?!\p{L})/giu,
    (_, adj: string) => `${convertMascAdjToFemNom(adj)} булка`,
  );
  out = out.replace(
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\s+пончик(?!\p{L})/giu,
    (_, adj: string) => `${convertMascAdjToFemNom(adj)} пышка`,
  );
  out = out.replace(
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ая|яя))\s+водолазка(?!\p{L})/giu,
    (_, adj: string) => `${convertFemAdjToMascNom(adj)} бадлон`,
  );
  out = out.replace(/в\s+чёрной\s+водолазке/gi, 'в чёрном бадлоне');

  for (const [regex, replacement] of SPB_LEXICON_PAIRS) {
    out = out.replace(regex, (m) => preserveCase(m, replacement));
  }
  return out;
}

export function toSpbEdgeTtsInput(spbDisplayText: string, classicShchEnabled: boolean): string {
  if (!spbDisplayText.trim()) return '';
  let tts = spbDisplayText;
  for (const [regex, replacement] of SPB_TTS_ORTHOEPY_PATCHES) {
    tts = tts.replace(regex, (m) => preserveCase(m, replacement));
  }
  if (classicShchEnabled) {
    tts = tts.replace(/Щ/g, 'Шчь').replace(/щ/g, 'шчь');
  }
  return tts;
}

// --- B6 German, B7 Arabic MSA, B14 Argentine Rioplatense ---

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

export function refineArgentineRioplatense(spanishText: string): {
  displayText: string;
  edgeTtsInputText: string;
} {
  const out = spanishText
    .trim()
    .replace(unicodeWordRegex('tú'), (m) => preserveCase(m, 'vos'))
    .replace(unicodeWordRegex('eres'), (m) => preserveCase(m, 'sos'))
    .replace(unicodeWordRegex('tienes'), (m) => preserveCase(m, 'tenés'))
    .replace(unicodeWordRegex('puedes'), (m) => preserveCase(m, 'podés'))
    .replace(unicodeWordRegex('quieres'), (m) => preserveCase(m, 'querés'))
    .replace(unicodeWordRegex('rosquillas'), (m) => preserveCase(m, 'facturas'))
    .replace(unicodeWordRegex('donuts'), (m) => preserveCase(m, 'facturas'))
    .replace(unicodeWordRegex('muy\\s+ricos'), (m) => preserveCase(m, 're ricos'))
    .replace(unicodeWordRegex('deliciosos'), (m) => preserveCase(m, 'riquísimos'));
  return { displayText: out, edgeTtsInputText: out };
}

export function isolateRtlCapsule(token: string): string {
  return `\u2067${token}\u2069`;
}

export function buildAllPackets(
  bundle: MultilingualSentenceBundle,
  genders: Record<string, GenderSlot>,
  rateOffsetPercent: number,
  spbClassicShchEnabled: boolean,
  latinMode: LatinPronunciationMode = 'classical',
): Record<string, RenderedBlockPacket> {
  const result: Record<string, RenderedBlockPacket> = {};

  for (const spec of MDS_BLOCKS) {
    const raw = bundle.rawBlockTexts[spec.id] ?? bundle.englishUsText;
    let displayText = raw.trim();
    let edgeTtsInputText = displayText;

    if (spec.id === 'B3') {
      displayText = polishToGoralskiDisplay(raw);
      edgeTtsInputText = goralskiDisplayToSlovakP2g(displayText);
    } else if (spec.id === 'B5') {
      displayText = applySpbLexiconDisplay(raw);
      edgeTtsInputText = toSpbEdgeTtsInput(displayText, spbClassicShchEnabled);
    } else if (spec.id === 'B6') {
      displayText = normalizeGermanHochdeutsch(raw);
      edgeTtsInputText = displayText;
    } else if (spec.id === 'B7') {
      displayText = normalizeArabicMsa(raw);
      edgeTtsInputText = displayText;
    } else if (spec.id === 'B10') {
      const sa = buildSanskritPacket(raw);
      displayText = sa.displayText;
      edgeTtsInputText = sa.edgeTtsInputText;
    } else if (spec.id === 'B11') {
      const la = buildLatinPacket(raw, latinMode);
      displayText = la.displayText;
      edgeTtsInputText = la.edgeTtsInputText;
    } else if (spec.id === 'B14') {
      const ar = refineArgentineRioplatense(raw);
      displayText = ar.displayText;
      edgeTtsInputText = ar.edgeTtsInputText;
    }

    const slot = genders[spec.id] ?? 'primary';
    const voice = assertMonolingualEdgeVoice(
      slot === 'primary' ? spec.primaryVoice : spec.secondaryVoice,
    );
    const playbackRate = Math.min(
      1.6,
      Math.max(0.65, Number((spec.defaultRate * (1 + rateOffsetPercent / 100)).toFixed(2))),
    );

    result[spec.id] = {
      spec,
      displayText,
      edgeTtsInputText,
      ipaText: bundle.ipaOverrides[spec.id] ?? '',
      voice,
      playbackRate,
    };
  }

  return result;
}
