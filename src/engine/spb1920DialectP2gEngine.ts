/**
 * B5 1920s Classical Saint Petersburg Dialect P2G Engine (L.V. Shcherba / Old Petersburg Norma)
 *
 * Key Architecture Principle (Strict Separation of Dialect & Voice Timbre):
 * - Dialect lexicon, phonology ([tɕn], 2-stage [ɕtɕ], hard [ʐː], [ʂtʲ]), ekan'ye rhythm,
 *   and dedicated Edge-TTS IPA are upgraded to 1920s Old Petersburg classical dialect.
 * - Actual TTS voice output stays strictly a clear, unmodulated young 20s (23yo) native voice:
 *   * Primary: ru-RU-SvetlanaNeural (0.98x, preservesPitch = true, pure HTMLAudioElement)
 *   * Secondary: ru-RU-DmitryNeural (0.98x, preservesPitch = true, pure HTMLAudioElement)
 * - ZERO voice aging filters, ZERO pitch lowering, ZERO Web Audio EQ, ZERO forbidden soft-sign clusters.
 * - Uses Edge-TTS-safe hyphen bypass (ч-н) so B5 never triggers mute failures.
 * - Strictly forbids northern dialect okan'ye (оканье).
 */

export type SpbDialectEra = 'classic1920' | 'modernSpb';

export interface Spb1920DialectPacket {
  displayText: string;
  edgeTtsInputText: string;
  edgeIpaText: string;
  prosodyNotes: string[];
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

function unicodeWordRegex(word: string): RegExp {
  return new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'giu');
}

// 1) Russian 6-case adjective gender agreement converter
function mascAdjToFem(
  adj: string,
  caseType: 'nom' | 'gen' | 'acc' | 'ins' | 'prep',
): string {
  const lower = adj.toLowerCase();
  let out = adj;

  if (caseType === 'nom') {
    if (lower.endsWith('ний')) out = adj.slice(0, -3) + 'няя';
    else if (/(?:жий|чий|ший|щий|гий|кий|хий)$/.test(lower)) out = adj.slice(0, -2) + 'ая';
    else if (/(?:ый|ой)$/.test(lower)) out = adj.slice(0, -2) + 'ая';
  } else if (caseType === 'gen' || caseType === 'prep') {
    if (lower.endsWith('него')) out = adj.slice(0, -4) + 'ней';
    else if (/(?:его|ого)$/.test(lower)) out = adj.slice(0, -3) + 'ой';
  } else if (caseType === 'acc') {
    if (lower.endsWith('ний')) out = adj.slice(0, -3) + 'нюю';
    else if (/(?:ый|ий|ой)$/.test(lower)) out = adj.slice(0, -2) + 'ую';
  } else if (caseType === 'ins') {
    if (lower.endsWith('ним')) out = adj.slice(0, -3) + 'ней';
    else if (/(?:ым|им)$/.test(lower)) out = adj.slice(0, -2) + 'ой';
  }

  return preserveCase(adj, out);
}

function femAdjToMascNom(adj: string): string {
  const lower = adj.toLowerCase();
  let out = adj;
  if (lower.endsWith('няя')) out = adj.slice(0, -3) + 'ний';
  else if (/(?:жая|чая|шая|щая|гая|кая|хая)$/.test(lower)) out = adj.slice(0, -2) + 'ий';
  else if (lower.endsWith('ая')) out = adj.slice(0, -2) + 'ый';
  return preserveCase(adj, out);
}

// 2) Core Petersburg lexicon + 6-case gender agreement
const SPB_CORE_LEXICAL_RULES: Array<[RegExp, (...args: string[]) => string, string]> = [
  // Masc adj + батон(M) -> Fem adj + булка(F)
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\s+батон(?!\p{L})/giu,
    (_m, adj) => `${mascAdjToFem(adj, 'nom')} булка`,
    '성일치: батон→булка(여)',
  ],
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ого|его))\s+батона(?!\p{L})/giu,
    (_m, adj) => `${mascAdjToFem(adj, 'gen')} булки`,
    '성일치(생격): батона→булки',
  ],
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ым|им))\s+батоном(?!\p{L})/giu,
    (_m, adj) => `${mascAdjToFem(adj, 'ins')} булкой`,
    '성일치(조격): батоном→булкой',
  ],
  [unicodeWordRegex('батон'), (m) => preserveCase(m, 'булка'), 'батон→булка'],
  [unicodeWordRegex('батона'), (m) => preserveCase(m, 'булки'), 'батона→булки'],
  [unicodeWordRegex('батоны'), (m) => preserveCase(m, 'булки'), 'батоны→булки'],

  // Masc adj + пончик(M) -> Fem adj + пышка(F)
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\s+пончик(?!\p{L})/giu,
    (_m, adj) => `${mascAdjToFem(adj, 'nom')} пышка`,
    '성일치: пончик→пышка(여)',
  ],
  [unicodeWordRegex('пончики'), (m) => preserveCase(m, 'пышки'), 'пончики→пышки'],
  [unicodeWordRegex('пончиков'), (m) => preserveCase(m, 'пышек'), 'пончиков→пышек'],
  [unicodeWordRegex('пончик'), (m) => preserveCase(m, 'пышка'), 'пончик→пышка'],

  // Fem adj + водолазка(F) -> Masc adj + бадлон(M)
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ая|яя))\s+водолазка(?!\p{L})/giu,
    (_m, adj) => `${femAdjToMascNom(adj)} бадлон`,
    '성일치: водолазка→бадлон(남)',
  ],
  [
    /(?<!\p{L})в\s+чёрной\s+водолазке(?!\p{L})/giu,
    (m) => preserveCase(m, 'в чёрном бадлоне'),
    '성일치(전치격): водолазке→бадлоне',
  ],
  [unicodeWordRegex('водолазка'), (m) => preserveCase(m, 'бадлон'), 'водолазка→бадлон'],
  [unicodeWordRegex('водолазку'), (m) => preserveCase(m, 'бадлон'), 'водолазку→бадлон'],
  [unicodeWordRegex('водолазке'), (m) => preserveCase(m, 'бадлоне'), 'водолазке→бадлоне'],

  // Essential Petersburg vocabulary
  [unicodeWordRegex('в\\s+подъезде'), (m) => preserveCase(m, 'в парадной'), 'подъезд→парадная'],
  [unicodeWordRegex('у\\s+подъезда'), (m) => preserveCase(m, 'у парадной'), 'подъезда→парадной'],
  [unicodeWordRegex('подъезда'), (m) => preserveCase(m, 'парадной'), 'подъезда→парадной'],
  [unicodeWordRegex('подъезде'), (m) => preserveCase(m, 'парадной'), 'подъезде→парадной'],
  [unicodeWordRegex('подъезду'), (m) => preserveCase(m, 'парадной'), 'подъезду→парадной'],
  [unicodeWordRegex('подъезд'), (m) => preserveCase(m, 'парадная'), 'подъезд→парадная'],
  [
    /(?<!\p{L})бордюр(а|у|ом|е|ы|ов)?(?!\p{L})/giu,
    (m, end = '') => preserveCase(m, `поребрик${end}`),
    'бордюр→поребрик',
  ],
  [
    /(?<!\p{L})шаурм(а|ы|е|у|ой)(?!\p{L})/giu,
    (m, end = '') => preserveCase(m, `шаверм${end}`),
    'шаурма→шаверма',
  ],
  [
    /(?<!\p{L})гречк(а|и|е|у|ой)(?!\p{L})/giu,
    (m, end = '') => preserveCase(m, `греч${end === 'и' ? 'и' : end === 'ой' ? 'ой' : end}`),
    'гречка→греча',
  ],
  [
    /(?<!\p{L})куриц(а|ы|е|у|ей)(?!\p{L})/giu,
    (m, end = '') => preserveCase(m, `кур${end === 'ей' ? 'ой' : end}`),
    'курица→кура',
  ],
  [unicodeWordRegex('ластик'), (m) => preserveCase(m, 'стёрка'), 'ластик→стёрка'],
  [unicodeWordRegex('сосулька'), (m) => preserveCase(m, 'сосуля'), 'сосулька→сосуля'],
  [unicodeWordRegex('сосульки'), (m) => preserveCase(m, 'сосули'), 'сосульки→сосули'],
  [
    /(?<!\p{L})пекарн(я|и|е|ю|ей)(?!\p{L})/giu,
    (m, end = '') => {
      const map: Record<string, string> = {
        я: 'булочная',
        и: 'булочной',
        е: 'булочной',
        ю: 'булочную',
        ей: 'булочной',
      };
      return preserveCase(m, map[end.toLowerCase()] ?? 'булочная');
    },
    'пекарня→булочная',
  ],
];

// 3) 1920s Classical Petersburg dialect lexical register
const CLASSIC_1920_LEXICAL_RULES: Array<[RegExp, (...args: string[]) => string, string]> = [
  [unicodeWordRegex('сейчас'), (m) => preserveCase(m, 'нынче'), '1920어휘: сейчас→нынче'],
  [unicodeWordRegex('теперь'), (m) => preserveCase(m, 'нынче'), '1920어휘: теперь→нынче'],
  [unicodeWordRegex('очень'), (m) => preserveCase(m, 'весьма'), '1920어휘: очень→весьма'],
  [unicodeWordRegex('словно'), (m) => preserveCase(m, 'точно'), '1920어휘: словно→точно'],
  [unicodeWordRegex('обязательно'), (m) => preserveCase(m, 'непременно'), '1920어휘: обязательно→непременно'],
  [unicodeWordRegex('действительно'), (m) => preserveCase(m, 'право'), '1920어휘: действительно→право'],
];

// 4) Edge-TTS-safe hyphen bypass for [tɕn] (ZERO illegal Cyrillic soft-sign sequences)
const SPB_SAFE_CHN_STEMS: Array<[RegExp, string]> = [
  [/булочн/gi, 'булоч-н'],
  [/прачечн/gi, 'прачеч-н'],
  [/пышечн/gi, 'пышеч-н'],
  [/коричнев/gi, 'корич-нев'],
  [/яичниц/gi, 'яич-ниц'],
  [/скучн/gi, 'скуч-н'],
  [/скворечн/gi, 'сквореч-н'],
  [/горчичн/gi, 'горчич-н'],
  [/сливочн/gi, 'сливоч-н'],
  [/молочн/gi, 'молоч-н'],
  [/порядочн/gi, 'порядоч-н'],
  [/копеечн/gi, 'копееч-н'],
  [/точн/gi, 'точ-н'],
  [/конечн/gi, 'конеч-н'],
  [/сердечн/gi, 'сердеч-н'],
  [/вечн/gi, 'веч-н'],
  [/яблочн/gi, 'яблоч-н'],
  [/гречне/gi, 'греч-не'],
  [/лавочн/gi, 'лавоч-н'],
];

// 5) Hardened geminates [ʐː] and дождь -> дошть [ʂtʲ]
const SPB_HARDENING_SAFE_RULES: Array<[RegExp, string]> = [
  [unicodeWordRegex('дождь'), 'дошть'],
  [unicodeWordRegex('дожди'), 'дож-ди'],
  [unicodeWordRegex('дождя'), 'дож-дя'],
  [unicodeWordRegex('дождём'), 'дож-дём'],
  [unicodeWordRegex('дождей'), 'дож-дей'],
  [/дрожжи/gi, 'дрож-жы'],
  [/дрожжей/gi, 'дрож-жэй'],
  [/позже/gi, 'пож-жэ'],
  [/вожжи/gi, 'вож-жы'],
  [/приезжать/gi, 'приез-жать'],
  [/уезжать/gi, 'уез-жать'],
  [/визжать/gi, 'виз-жать'],
  [/брюзжать/gi, 'брюз-жать'],
];

// 6) 1920s Classical Leningrad 2-stage щ -> шч ([ɕtɕ])
function applyClassicalLeningradShch(text: string): string {
  return text.replace(/Щ/g, 'Шч').replace(/щ/g, 'шч');
}

// 7) 1920s Old Petersburg crisp phrasing cadence (prevents Moscow pre-tonic vowel drawl; never uses okan'ye)
function applyClassic1920CadenceBreaks(text: string): string {
  let out = text;
  // Crisp phrase pause after sentence-initial temporal adverbs
  out = out.replace(/^(Нынче|Сейчас|Встарь|Право)\s+(?![,.:;!?])/u, '$1, ');
  // Crisp pause before "весьма" emphasis
  out = out.replace(/(?<!,)\s+(весьма\s+[А-ЯЁа-яё]+)/iu, ', $1');
  // Crisp pause after "Тихим утром" when at sentence start
  out = out.replace(/^(Тихим\s+утром)\s+(?![,.:;!?])/u, '$1, ');
  return out.replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
}

// 8) Dedicated Edge-TTS Precision IPA Generator ([tɕn], [ɕtɕ], [ʐː], [ʂtʲ], ekan'ye [e], |, ↘)
const SPB_1920_WORD_IPA_DICT: Record<string, string> = {
  нынче: 'ˈnɨnʲtɕe',
  сейчас: 'sʲeʲˈtɕas',
  в: 'v',
  у: 'ʊ',
  на: 'nə',
  этой: 'ˈɛtəj',
  булочной: 'ˈbuɫətɕnəj',
  булочная: 'ˈbuɫətɕnəjə',
  прачечной: 'ˈpratɕetɕnəj',
  пышечной: 'ˈpɨʂetɕnəj',
  тёплая: 'ˈtʲɵpɫəjə',
  булка: 'ˈbuɫkə',
  и: 'i',
  но: 'no',
  свежие: 'ˈsvʲeʐɨje',
  пышки: 'ˈpɨʂkʲi',
  весьма: 'vʲesʲˈma',
  очень: 'ˈotɕenʲ',
  вкусные: 'ˈfkusnɨje',
  тихим: 'ˈtʲixʲɪm',
  утром: 'ˈutrəm',
  истина: 'ˈisʲtʲɪnə',
  всегда: 'fsʲeɡˈda',
  пробуждает: 'prəbʊʐˈdajet',
  разум: 'ˈrazʊm',
  точно: 'ˈtotɕnə',
  чистый: 'ˈtɕistɨj',
  свет: 'svʲet',
  парадной: 'pɐˈradnəj',
  парадная: 'pɐˈradnəjə',
  поребрик: 'pɐˈrʲebrʲɪk',
  поребрика: 'pɐˈrʲebrʲɪkə',
  идёт: 'ɪˈdʲɵt',
  дождь: 'doʂtʲ',
  дожди: 'dɐʐˈdʲi',
  ещё: 'jeˈɕtɕɵ',
  остались: 'ɐsˈtalʲɪsʲ',
  борщ: 'borɕtɕ',
  позже: 'ˈpoʐːə',
  дрожжи: 'ˈdroʐːɨ',
  вожжи: 'ˈvoʐːɨ',
  приезжать: 'prʲɪjeʐˈʐatʲ',
  вещи: 'ˈvʲeɕtɕɪ',
  площадь: 'ˈpɫoɕtɕətʲ',
  непременно: 'nʲeprʲeˈmʲenːə',
  разумеется: 'rəzʊˈmʲejet͡sə',
  шаверма: 'ʂɐˈvʲermə',
  бадлон: 'bɐˈdɫon',
  греча: 'ˈɡrʲetɕə',
  кура: 'ˈkurə',
};

function wordToSpbIpa(word: string, classicShch: boolean): string {
  const lower = word.toLowerCase();
  if (SPB_1920_WORD_IPA_DICT[lower]) {
    const exact = SPB_1920_WORD_IPA_DICT[lower];
    return classicShch ? exact : exact.replace(/ɕtɕ/g, 'ɕː');
  }
  return lower
    .replace(/булочн/g, 'buɫətɕn')
    .replace(/чн/g, 'tɕn')
    .replace(/щ/g, classicShch ? 'ɕtɕ' : 'ɕː')
    .replace(/жж/g, 'ʐː')
    .replace(/зж/g, 'ʐː')
    .replace(/дождь/g, 'doʂtʲ')
    .replace(/ё/g, 'ʲɵ')
    .replace(/ю/g, 'ʲu')
    .replace(/я/g, 'ʲa')
    .replace(/е/g, 'ʲe')
    .replace(/ч/g, 'tɕ')
    .replace(/ш/g, 'ʂ')
    .replace(/ж/g, 'ʐ')
    .replace(/ц/g, 't͡s')
    .replace(/х/g, 'x')
    .replace(/ы/g, 'ɨ')
    .replace(/й/g, 'j')
    .replace(/ь/g, 'ʲ')
    .replace(/ъ/g, '')
    .replace(/а/g, 'a')
    .replace(/б/g, 'b')
    .replace(/в/g, 'v')
    .replace(/г/g, 'ɡ')
    .replace(/д/g, 'd')
    .replace(/з/g, 'z')
    .replace(/и/g, 'i')
    .replace(/к/g, 'k')
    .replace(/л/g, 'ɫ')
    .replace(/м/g, 'm')
    .replace(/н/g, 'n')
    .replace(/о/g, 'o')
    .replace(/п/g, 'p')
    .replace(/р/g, 'r')
    .replace(/с/g, 's')
    .replace(/т/g, 't')
    .replace(/у/g, 'u')
    .replace(/ф/g, 'f')
    .replace(/э/g, 'ɛ');
}

export function generateSpb1920EdgeIpa(
  displayText: string,
  edgeTtsInputText: string,
  eraMode: SpbDialectEra = 'classic1920',
  classicShchEnabled = true,
  genderSymbol: '♀' | '♂' = '♀',
): string {
  // Derive breath pauses (|) from commas in the cadence-adjusted text while using canonical display orthography for dictionary lookup
  const cadenceSource = edgeTtsInputText
    .replace(/шч/gi, 'щ')
    .replace(/дошть/gi, 'дождь')
    .replace(/дрож-жы/gi, 'дрожжи')
    .replace(/пож-жэ/gi, 'позже')
    .replace(/вож-жы/gi, 'вожжи')
    .replace(/-/g, '');

  const cleaned = (cadenceSource || displayText)
    .replace(/,/g, ' | ')
    .replace(/[.!?;:—–]/g, '')
    .trim();

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const useClassicShch = eraMode === 'classic1920' && classicShchEnabled;
  const mapped = tokens.map((tok) => (tok === '|' ? '|' : wordToSpbIpa(tok, useClassicShch)));
  const tag =
    eraMode === 'classic1920'
      ? `[1920 SPb 사투리 · 23세 ${genderSymbol} 원음 · 0.98x]`
      : `[현대 SPb · 23세 ${genderSymbol} 원음 · 0.98x]`;
  return `/${mapped.join(' ')} ↘/ ${tag}`;
}

export function applySpb1920Display(
  standardRussian: string,
  eraMode: SpbDialectEra = 'classic1920',
): { displayText: string; prosodyNotes: string[] } {
  if (!standardRussian.trim()) return { displayText: '', prosodyNotes: [] };
  const prosodyNotes: string[] = [];
  let displayText = standardRussian.trim();

  for (const [rx, replacer, note] of SPB_CORE_LEXICAL_RULES) {
    if (rx.test(displayText)) {
      displayText = displayText.replace(rx, replacer);
      prosodyNotes.push(note);
    }
  }

  if (eraMode === 'classic1920') {
    for (const [rx, replacer, note] of CLASSIC_1920_LEXICAL_RULES) {
      if (rx.test(displayText)) {
        displayText = displayText.replace(rx, replacer);
        prosodyNotes.push(note);
      }
    }
  }

  return { displayText, prosodyNotes };
}

export function toSpb1920EdgeTtsInput(
  spbDisplayText: string,
  eraMode: SpbDialectEra = 'classic1920',
  classicShchEnabled = true,
): { edgeTtsInputText: string; prosodyNotes: string[] } {
  if (!spbDisplayText.trim()) return { edgeTtsInputText: '', prosodyNotes: [] };
  const prosodyNotes: string[] = [];
  let tts = spbDisplayText.trim();

  // (A) Safe hyphen ч-н bypass (zero forbidden Cyrillic clusters)
  for (const [rx, rep] of SPB_SAFE_CHN_STEMS) {
    if (rx.test(tts)) {
      tts = tts.replace(rx, (m) => preserveCase(m, rep));
      prosodyNotes.push(`안전P2G:${rep}`);
    }
  }

  // (B) Hardened geminates & дождь -> дошть
  for (const [rx, rep] of SPB_HARDENING_SAFE_RULES) {
    if (rx.test(tts)) {
      tts = tts.replace(rx, (m) => preserveCase(m, rep));
      prosodyNotes.push(`경음:${rep}`);
    }
  }

  // (C) 1920s Classical Leningrad 2-stage щ -> шч ([ɕtɕ])
  if (eraMode === 'classic1920' && classicShchEnabled && /[щЩ]/.test(tts)) {
    tts = applyClassicalLeningradShch(tts);
    prosodyNotes.push('1920 고전 щ→шч [ɕtɕ]');
  }

  // (D) 1920s crisp phrasing cadence
  if (eraMode === 'classic1920') {
    tts = applyClassic1920CadenceBreaks(tts);
  }

  // (E) Final guard against forbidden Cyrillic soft-sign cluster (\u0447\u044c\u043d)
  tts = tts.replace(/\u0447\u044c\u043d/gi, 'ч-н');

  return { edgeTtsInputText: tts, prosodyNotes };
}

export function buildSpb1920DialectPacket(
  standardRussian: string,
  eraMode: SpbDialectEra = 'classic1920',
  classicShchEnabled = true,
  genderSymbol: '♀' | '♂' = '♀',
): Spb1920DialectPacket {
  const { displayText, prosodyNotes: lexNotes } = applySpb1920Display(standardRussian, eraMode);
  const { edgeTtsInputText, prosodyNotes: ttsNotes } = toSpb1920EdgeTtsInput(
    displayText,
    eraMode,
    classicShchEnabled,
  );
  const edgeIpaText = generateSpb1920EdgeIpa(
    displayText,
    edgeTtsInputText,
    eraMode,
    classicShchEnabled,
    genderSymbol,
  );

  return {
    displayText,
    edgeTtsInputText,
    edgeIpaText,
    prosodyNotes: Array.from(new Set([...lexNotes, ...ttsNotes])),
  };
}
