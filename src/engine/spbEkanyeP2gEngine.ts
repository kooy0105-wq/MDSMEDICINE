/**
 * B5 Saint Petersburg Authentic Ekan'ye (Эканье) P2G + IPA Engine
 * (L.V. Shcherba / Leningrad Phonological School Norma)
 *
 * Key Architecture Principles:
 * 1. UI displayText stays 100% canonical Russian orthography (zero P2G artifacts).
 * 2. Edge TTS input text enforces authentic Saint Petersburg Ekan'ye ([e / ɪᵉ]) against
 *    Moscow neural TTS ikan'ye ([ɪ]) reduction via 3 P2G layers:
 *      (A) Soft consonant + pre-tonic е/я -> ьэ (preserves palatalization + clear [e])
 *      (B) Always-hard ж, ш, ц + unstressed е -> э (blocks Moscow [ɨ] reduction)
 *      (C) Word-initial unstressed е -> йэ (blocks Moscow [jɪ] reduction; ещё -> йэшчё)
 * 3. Safe hyphen ч-н (NEVER forbidden Cyrillic soft-sign cluster), hardened дождь->дошть,
 *    позже->пож-жэ, 6-case gender agreement (тёплая булка), 1920s lexicon, and cadence pauses.
 * 4. Emits both primary authentic Ekan'ye P2G and a safe fallback P2G (ч-н/шч only, no ьэ/йэ)
 *    for the 3-stage zero-mute recovery chain.
 * 5. Voice output remains strictly an unmodulated 23yo native voice:
 *    ru-RU-SvetlanaNeural (0.98x, preservesPitch = true, ZERO voice-aging modulation).
 */

export type SpbEraMode = 'classic1920' | 'modernSpb';
export type EkanyeIntensity = 'authentic' | 'mild';

export interface SpbEkanyePacket {
  displayText: string;
  edgeTtsInputText: string;
  safeFallbackP2gText: string;
  edgeIpaText: string;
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

function unicodeWordRegex(word: string): RegExp {
  return new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'giu');
}

// 1) Russian 6-case adjective gender agreement helpers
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
const SPB_LEXICAL_RULES: Array<[RegExp, (...args: string[]) => string, string]> = [
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\s+батон(?!\p{L})/giu,
    (_m, adj) => `${mascAdjToFem(adj, 'nom')} булка`,
    '성일치: батон→булка',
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
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ый|ий|ой))\s+пончик(?!\p{L})/giu,
    (_m, adj) => `${mascAdjToFem(adj, 'nom')} пышка`,
    '성일치: пончик→пышка',
  ],
  [unicodeWordRegex('пончики'), (m) => preserveCase(m, 'пышки'), 'пончики→пышки'],
  [unicodeWordRegex('пончиков'), (m) => preserveCase(m, 'пышек'), 'пончиков→пышек'],
  [unicodeWordRegex('пончик'), (m) => preserveCase(m, 'пышка'), 'пончик→пышка'],
  [
    /(?<!\p{L})([А-ЯЁа-яё]+(?:ая|яя))\s+водолазка(?!\p{L})/giu,
    (_m, adj) => `${femAdjToMascNom(adj)} бадлон`,
    '성일치: водолазка→бадлон',
  ],
  [
    /(?<!\p{L})в\s+чёрной\s+водолазке(?!\p{L})/giu,
    (m) => preserveCase(m, 'в чёрном бадлоне'),
    '성일치(전치격): водолазке→бадлоне',
  ],
  [unicodeWordRegex('водолазка'), (m) => preserveCase(m, 'бадлон'), 'водолазка→бадлон'],
  [unicodeWordRegex('водолазку'), (m) => preserveCase(m, 'бадлон'), 'водолазку→бадлон'],
  [unicodeWordRegex('водолазке'), (m) => preserveCase(m, 'бадлоне'), 'водолазке→бадлоне'],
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
    (m, end = '') => preserveCase(m, `греч${end}`),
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

// 3) 1920s Classical Petersburg lexical register
const CLASSIC_1920_LEXICAL_RULES: Array<[RegExp, (...args: string[]) => string, string]> = [
  [unicodeWordRegex('сейчас'), (m) => preserveCase(m, 'нынче'), '1920: сейчас→нынче'],
  [unicodeWordRegex('очень'), (m) => preserveCase(m, 'весьма'), '1920: очень→весьма'],
  [unicodeWordRegex('словно'), (m) => preserveCase(m, 'точно'), '1920: словно→точно'],
  [unicodeWordRegex('обязательно'), (m) => preserveCase(m, 'непременно'), '1920: обязательно→непременно'],
  [unicodeWordRegex('действительно'), (m) => preserveCase(m, 'право'), '1920: действительно→право'],
];

// 4) Safe hyphen ч-н stems (NEVER illegal Cyrillic soft-sign sequence)
const SPB_SAFE_CHN_STEMS: Array<[RegExp, string]> = [
  [/булочн/gi, 'булоч-н'],
  [/прачечн/gi, 'прачеч-н'],
  [/пышечн/gi, 'пышеч-н'],
  [/коричнев/gi, 'корич-нев'],
  [/яичниц/gi, 'яич-ниц'],
  [/скворечн/gi, 'сквореч-н'],
  [/горчичн/gi, 'горчич-н'],
  [/сливочн/gi, 'сливоч-н'],
  [/молочн/gi, 'молоч-н'],
  [/скучн/gi, 'скуч-н'],
  [/порядочн/gi, 'порядоч-н'],
  [/копеечн/gi, 'копееч-н'],
  [/точн/gi, 'точ-н'],
  [/сердечн/gi, 'сердеч-н'],
  [/вечн/gi, 'веч-н'],
  [/конечн/gi, 'конеч-н'],
  [/яблочн/gi, 'яблоч-н'],
  [/гречне/gi, 'греч-не'],
  [/лавочн/gi, 'лавоч-н'],
];

// 5) Hardened geminates [ʐː] and дождь -> дошть [ʂtʲ]
const SPB_HARDENING_RULES: Array<[RegExp, string]> = [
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

// 6) Authentic Saint Petersburg Ekan'ye (Эканье) 4-layer P2G lexicon
// Targets only pre-tonic/initial/post-hard-sibilant unstressed е/я where Moscow TTS collapses to [ɪ/ɨ]
const AUTHENTIC_EKANYE_LEXICON: Array<[RegExp, (...args: string[]) => string, string]> = [
  // (A) Soft consonant + first pre-tonic syllable е -> ьэ (palatalized consonant + crisp [e])
  [unicodeWordRegex('весьма'), (m) => preserveCase(m, 'вьэсьма'), '에까니예: весьма→вьэсьма [vʲesʲˈma]'],
  [unicodeWordRegex('сейчас'), (m) => preserveCase(m, 'сьэйчас'), '에까니예: сейчас→сьэйчас [sʲejˈtɕas]'],
  [unicodeWordRegex('всегда'), (m) => preserveCase(m, 'фсьэгда'), '에까니예: всегда→фсьэгда [fsʲeɡˈda]'],
  [unicodeWordRegex('теперь'), (m) => preserveCase(m, 'тьэперь'), '에까니예: теперь→тьэперь [tʲeˈpʲerʲ]'],
  [unicodeWordRegex('весна'), (m) => preserveCase(m, 'вьэсна'), '에까니예: весна→вьэсна [vʲesˈna]'],
  [unicodeWordRegex('весной'), (m) => preserveCase(m, 'вьэсной'), '에까니예: весной→вьэсной [vʲesˈnoj]'],
  [unicodeWordRegex('леса'), (m) => preserveCase(m, 'льэса'), '에까니예: леса→льэса [lʲeˈsa]'],
  [unicodeWordRegex('река'), (m) => preserveCase(m, 'рьэка'), '에까니예: река→рьэка [rʲeˈka]'],
  [unicodeWordRegex('рекой'), (m) => preserveCase(m, 'рьэкой'), '에까니예: рекой→рьэкой [rʲeˈkoj]'],
  [unicodeWordRegex('земля'), (m) => preserveCase(m, 'зьэмля'), '에까니예: земля→зьэмля [zʲemˈlʲa]'],
  [unicodeWordRegex('тепло'), (m) => preserveCase(m, 'тьэпло'), '에까니예: тепло→тьэпло [tʲepˈɫo]'],
  [unicodeWordRegex('сегодня'), (m) => preserveCase(m, 'сьэгодня'), '에까니예: сегодня→сьэгодня [sʲeˈvodnʲə]'],
  [unicodeWordRegex('вчера'), (m) => preserveCase(m, 'фчьэра'), '에까니예: вчера→фчьэра [ftɕeˈra]'],
  [unicodeWordRegex('сестра'), (m) => preserveCase(m, 'сьэстра'), '에까니예: сестра→сьэстра [sʲesˈtra]'],
  [unicodeWordRegex('бежать'), (m) => preserveCase(m, 'бьэжать'), '에까니예: бежать→бьэжать [bʲeˈʐatʲ]'],
  [unicodeWordRegex('непременно'), (m) => preserveCase(m, 'ньэпрьэмьэнно'), '에까니예: непременно [nʲeprʲeˈmʲenːə]'],
  [
    /(?<!\p{L})Петербург(а|у|ом|е)?(?!\p{L})/giu,
    (m, end = '') => preserveCase(m, `пьэтьэрбург${end}`),
    '에까니예: Петербург [pʲetʲerˈburk]',
  ],
  [unicodeWordRegex('переулок'), (m) => preserveCase(m, 'пьэрьэулок'), '에까니예: переулок [pʲerʲeˈuɫək]'],
  [unicodeWordRegex('берега'), (m) => preserveCase(m, 'бьэрьэга'), '에까니예: берега [bʲerʲeˈɡa]'],
  [unicodeWordRegex('деревня'), (m) => preserveCase(m, 'дьэрьэвня'), '에까니예: деревня [dʲeˈrʲevnʲə]'],
  [unicodeWordRegex('свежие'), (m) => preserveCase(m, 'свежые'), '경음 ж 뒤 모음 명료화'],

  // (B) Soft consonant + first pre-tonic я/а -> ьэ (Petersburg Ekan'ye merger)
  [unicodeWordRegex('пятно'), (m) => preserveCase(m, 'пьэтно'), '에까니예(я→e): пятно [pʲetˈno]'],
  [unicodeWordRegex('часы'), (m) => preserveCase(m, 'чьэсы'), '에까니예(а→e): часы [tɕeˈsɨ]'],
  [unicodeWordRegex('тяжёлый'), (m) => preserveCase(m, 'тьэжёлый'), '에까니예(я→e): тяжёлый [tʲeˈʐoɫɨj]'],
  [unicodeWordRegex('ряды'), (m) => preserveCase(m, 'рьэды'), '에까니예(я→e): ряды [rʲeˈdɨ]'],
  [unicodeWordRegex('пятьдесят'), (m) => preserveCase(m, 'пьэтьдьэсят'), '에까니예: пятьдесят'],

  // (C) Always-hard (ж, ш, ц) + unstressed е -> э (blocks Moscow [ɨ] reduction)
  [unicodeWordRegex('жена'), (m) => preserveCase(m, 'жэна'), '에까니예(же→жэ): жена [ʐɛˈna]'],
  [unicodeWordRegex('желать'), (m) => preserveCase(m, 'жэлать'), '에까니예(же→жэ): желать [ʐɛˈɫatʲ]'],
  [unicodeWordRegex('шестой'), (m) => preserveCase(m, 'шэстой'), '에까니예(ше→шэ): шестой [ʂɛsˈtoj]'],
  [unicodeWordRegex('цена'), (m) => preserveCase(m, 'цэна'), '에까니예(це→цэ): цена [t͡sɛˈna]'],
  [unicodeWordRegex('ценить'), (m) => preserveCase(m, 'цэнить'), '에까니예(це→цэ): ценить [t͡sɛˈnʲitʲ]'],

  // (D) Word-initial unstressed е -> йэ (blocks Moscow [jɪ] reduction)
  [unicodeWordRegex('ешчё'), (m) => preserveCase(m, 'йэшчё'), '에까니예+고전шч: ещё→йэшчё [jeˈɕtɕɵ]'],
  [unicodeWordRegex('ещё'), (m) => preserveCase(m, 'йэщё'), '에까니예: ещё→йэщё [jeˈɕːɵ]'],
  [unicodeWordRegex('его'), (m) => preserveCase(m, 'йэво'), '에까니예: его→йэво [jeˈvo]'],
  [unicodeWordRegex('её'), (m) => preserveCase(m, 'йэё'), '에까니예: её→йэё [jeˈjɵ]'],
  [unicodeWordRegex('единый'), (m) => preserveCase(m, 'йэдиный'), '에까니예: единый [jeˈdʲinɨj]'],
];

// Restrained Petersburg phrasing pauses (never uses northern dialect okan'ye)
function applySpbCadencePauses(text: string, eraMode: SpbEraMode): string {
  let out = text;
  if (eraMode === 'classic1920') {
    out = out.replace(/^(Нынче|Сьэйчас|Сейчас|Тихим\s+утром|У\s+парадной|Встарь|Право)\s+(?![,.:;!?—])/iu, '$1, ');
    out = out.replace(/(?<!,)\s+(вьэсьма|весьма)\s+/iu, ', $1 ');
    out = out.replace(/,\s+(но\s+)/iu, ' — $1');
  } else {
    // Modern SPb mode: restrained dash pause after булоч-ной / парадной to contrast with flat Moscow flow
    out = out.replace(/(булоч-ной|парадной)\s+(?=[А-ЯЁа-яё])/u, '$1 — ');
  }
  return out.replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
}

// 7) Dedicated Authentic Ekan'ye Edge-TTS IPA Generator
const SPB_EKANYE_IPA_DICT: Record<string, string> = {
  нынче: 'ˈnɨnʲtɕe',
  сейчас: 'sʲejˈtɕas',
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
  утром: 'ˈutrəm',
  тихим: 'ˈtʲixʲɪm',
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
  весна: 'vʲesˈna',
  весной: 'vʲesˈnoj',
  леса: 'lʲeˈsa',
  река: 'rʲeˈka',
  земля: 'zʲemˈlʲa',
  тепло: 'tʲepˈɫo',
  сегодня: 'sʲeˈvodnʲə',
  вчера: 'ftɕeˈra',
  сестра: 'sʲesˈtra',
  бежать: 'bʲeˈʐatʲ',
  непременно: 'nʲeprʲeˈmʲenːə',
  петербург: 'pʲetʲerˈburk',
  петербурге: 'pʲetʲerˈburɡʲe',
  переулок: 'pʲerʲeˈuɫək',
  теперь: 'tʲeˈpʲerʲ',
  жена: 'ʐɛˈna',
  желать: 'ʐɛˈɫatʲ',
  шестой: 'ʂɛsˈtoj',
  цена: 't͡sɛˈna',
  ценить: 't͡sɛˈnʲitʲ',
  пятно: 'pʲetˈno',
  часы: 'tɕeˈsɨ',
  тяжёлый: 'tʲeˈʐoɫɨj',
  ряды: 'rʲeˈdɨ',
  позже: 'ˈpoʐːə',
  дрожжи: 'ˈdroʐːɨ',
  вожжи: 'ˈvoʐːɨ',
  приезжать: 'prʲɪjeʐˈʐatʲ',
  шаверма: 'ʂɐˈvʲermə',
  бадлон: 'bɐˈdɫon',
  греча: 'ˈɡrʲetɕə',
  кура: 'ˈkurə',
};

function wordToSpbEkanyeIpa(word: string, classicShch: boolean): string {
  const low = word.toLowerCase();
  if (SPB_EKANYE_IPA_DICT[low]) {
    const exact = SPB_EKANYE_IPA_DICT[low];
    return classicShch ? exact : exact.replace(/ɕtɕ/g, 'ɕː');
  }
  return low
    .replace(/булочн/g, 'buɫətɕn')
    .replace(/чн/g, 'tɕn')
    .replace(/щ/g, classicShch ? 'ɕtɕ' : 'ɕː')
    .replace(/жж|зж/g, 'ʐː')
    .replace(/дождь/g, 'doʂtʲ')
    .replace(/е/g, 'ʲe')
    .replace(/ё/g, 'ʲɵ')
    .replace(/ю/g, 'ʲu')
    .replace(/я/g, 'ʲa')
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

export function generateSpbEkanyeEdgeIpa(
  displayText: string,
  cadenceP2gText: string = displayText,
  eraMode: SpbEraMode = 'classic1920',
  archaicShch = true,
  ekanyeIntensity: EkanyeIntensity = 'authentic',
  genderSymbol: '♀' | '♂' = '♀',
): string {
  // Recover canonical Russian tokens while preserving breath pause markers (,|—) from cadenceP2gText
  const restored = (cadenceP2gText || displayText)
    .replace(/йэшчё/gi, 'ещё')
    .replace(/шч/gi, 'щ')
    .replace(/дошть/gi, 'дождь')
    .replace(/дрож-жы/gi, 'дрожжи')
    .replace(/пож-жэ/gi, 'позже')
    .replace(/вож-жы/gi, 'вожжи')
    .replace(/свежые/gi, 'свежие')
    .replace(/вьэсьма/gi, 'весьма')
    .replace(/сьэйчас/gi, 'сейчас')
    .replace(/фсьэгда/gi, 'всегда')
    .replace(/тьэперь/gi, 'теперь')
    .replace(/йэщё/gi, 'ещё')
    .replace(/-/g, '');

  const cleaned = restored
    .replace(/[,—]/g, ' | ')
    .replace(/[.!?;:–]/g, '')
    .trim();

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const mapped = tokens.map((tok) =>
    tok === '|' ? '|' : wordToSpbEkanyeIpa(tok, archaicShch),
  );

  const tag =
    ekanyeIntensity === 'authentic'
      ? `[SPb 정통 에까니예 · 23세 ${genderSymbol} 원음 · 0.98x]`
      : eraMode === 'classic1920'
        ? `[1920 SPb · 23세 ${genderSymbol} 원음 · 0.98x]`
        : `[현대 SPb · 23세 ${genderSymbol} 원음 · 0.98x]`;

  return `/${mapped.join(' ')} ↘/ ${tag}`;
}

export function applySpbEkanyeDisplay(
  standardRussian: string,
  eraMode: SpbEraMode = 'classic1920',
): { displayText: string; appliedRules: string[] } {
  if (!standardRussian.trim()) return { displayText: '', appliedRules: [] };
  const appliedRules: string[] = [];
  let displayText = standardRussian.trim();

  for (const [rx, replacer, label] of SPB_LEXICAL_RULES) {
    if (rx.test(displayText)) {
      displayText = displayText.replace(rx, replacer);
      appliedRules.push(label);
    }
  }

  if (eraMode === 'classic1920') {
    for (const [rx, replacer, label] of CLASSIC_1920_LEXICAL_RULES) {
      if (rx.test(displayText)) {
        displayText = displayText.replace(rx, replacer);
        appliedRules.push(label);
      }
    }
  }

  return { displayText, appliedRules };
}

export function toSpbEkanyeEdgeTtsVariants(
  spbDisplayText: string,
  eraMode: SpbEraMode = 'classic1920',
  archaicShch = true,
  ekanyeIntensity: EkanyeIntensity = 'authentic',
): {
  edgeTtsInputText: string;
  safeFallbackP2gText: string;
  appliedRules: string[];
} {
  if (!spbDisplayText.trim()) {
    return { edgeTtsInputText: '', safeFallbackP2gText: '', appliedRules: [] };
  }
  const appliedRules: string[] = [];

  // Stage 2 Safe Fallback P2G (ч-н + hardened geminates + шч + cadence, zero ьэ/йэ)
  let safeFallbackP2gText = spbDisplayText.trim();
  for (const [rx, rep] of SPB_SAFE_CHN_STEMS) {
    if (rx.test(safeFallbackP2gText)) {
      safeFallbackP2gText = safeFallbackP2gText.replace(rx, (m) => preserveCase(m, rep));
      appliedRules.push(`안전P2G:${rep}`);
    }
  }
  for (const [rx, rep] of SPB_HARDENING_RULES) {
    if (rx.test(safeFallbackP2gText)) {
      safeFallbackP2gText = safeFallbackP2gText.replace(rx, (m) => preserveCase(m, rep));
      appliedRules.push(`경음:${rep}`);
    }
  }
  if (archaicShch && /[щЩ]/.test(safeFallbackP2gText)) {
    safeFallbackP2gText = safeFallbackP2gText.replace(/Щ/g, 'Шч').replace(/щ/g, 'шч');
    appliedRules.push('고전 щ→шч [ɕtɕ]');
  }
  safeFallbackP2gText = applySpbCadencePauses(safeFallbackP2gText, eraMode);
  safeFallbackP2gText = safeFallbackP2gText.replace(/\u0447\u044c\u043d/gi, 'ч-н');

  // Stage 1 Primary Authentic Ekan'ye P2G (ьэ / йэ / э)
  let edgeTtsInputText = safeFallbackP2gText;
  if (ekanyeIntensity === 'authentic') {
    for (const [rx, replacer, label] of AUTHENTIC_EKANYE_LEXICON) {
      if (rx.test(edgeTtsInputText)) {
        edgeTtsInputText = edgeTtsInputText.replace(rx, replacer);
        appliedRules.push(label);
      }
    }
  }

  // Final guard against forbidden Cyrillic soft-sign cluster (\u0447\u044c\u043d)
  edgeTtsInputText = edgeTtsInputText.replace(/\u0447\u044c\u043d/gi, 'ч-н');

  return { edgeTtsInputText, safeFallbackP2gText, appliedRules };
}

export function buildSpbEkanyePacket(
  standardRussian: string,
  eraMode: SpbEraMode = 'classic1920',
  archaicShch = true,
  ekanyeIntensity: EkanyeIntensity = 'authentic',
  genderSymbol: '♀' | '♂' = '♀',
): SpbEkanyePacket {
  const { displayText, appliedRules: lexRules } = applySpbEkanyeDisplay(standardRussian, eraMode);
  const { edgeTtsInputText, safeFallbackP2gText, appliedRules: ttsRules } =
    toSpbEkanyeEdgeTtsVariants(displayText, eraMode, archaicShch, ekanyeIntensity);
  const edgeIpaText = generateSpbEkanyeEdgeIpa(
    displayText,
    safeFallbackP2gText,
    eraMode,
    archaicShch,
    ekanyeIntensity,
    genderSymbol,
  );

  return {
    displayText,
    edgeTtsInputText,
    safeFallbackP2gText,
    edgeIpaText,
    appliedRules: Array.from(new Set([...lexRules, ...ttsRules])),
  };
}
