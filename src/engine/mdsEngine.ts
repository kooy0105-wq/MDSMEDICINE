export const APP_VERSION = 'V1.00';

export const DEFAULT_EDGE_TTS_WORKER_URL =
  'https://cloudflare-edge-tts.kooy0105.workers.dev/tts';

const WORKER_STORAGE_KEY = 'mdsmedicine_edge_worker_url_v100';

export type GenderSlot = 'primary' | 'secondary';

export interface LanguageBlockSpec {
  id: string;
  nameKo: string;
  nativeSubtitle: string;
  pastelHex: string;
  primaryVoice: string;
  secondaryVoice: string;
  primarySymbol: string;
  secondarySymbol: string;
  fallbackLang: string;
  defaultRate: number;
  isDialect: boolean;
  isRtl?: boolean;
}

export interface CatchphraseBundle {
  id: string;
  sourceInput: string;
  blocks: Record<string, string>;
  ipaOverrides: Record<string, string>;
}

export interface RenderedBlockPacket {
  spec: LanguageBlockSpec;
  displayText: string;
  edgeTtsInputText: string;
  ipaText: string;
  voice: string;
  playbackRate: number;
}

export const MDS_BLOCKS: LanguageBlockSpec[] = [
  {
    id: 'B1',
    nameKo: '표준 핀란드어',
    nativeSubtitle: 'Yleiskieli',
    pastelHex: '#C7F2E3',
    primaryVoice: 'fi-FI-HarriNeural',
    secondaryVoice: 'fi-FI-NooraNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'fi-FI',
    defaultRate: 1.0,
    isDialect: false,
  },
  {
    id: 'B2',
    nameKo: '표준 폴란드어',
    nativeSubtitle: 'Polszczyzna',
    pastelHex: '#D6E6F2',
    primaryVoice: 'pl-PL-ZofiaNeural',
    secondaryVoice: 'pl-PL-MarekNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'pl-PL',
    defaultRate: 1.0,
    isDialect: false,
  },
  {
    id: 'B3',
    nameKo: '구랄 사투리',
    nativeSubtitle: 'Góralska (sk-SK P2G)',
    pastelHex: '#FFE4C4',
    primaryVoice: 'sk-SK-LukasNeural',
    secondaryVoice: 'sk-SK-ViktoriaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'pl-PL',
    defaultRate: 0.97,
    isDialect: true,
  },
  {
    id: 'B4',
    nameKo: '표준 러시아어',
    nativeSubtitle: 'Московская',
    pastelHex: '#E3D5F9',
    primaryVoice: 'ru-RU-SvetlanaNeural',
    secondaryVoice: 'ru-RU-DmitryNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'ru-RU',
    defaultRate: 1.0,
    isDialect: false,
  },
  {
    id: 'B5',
    nameKo: '상트페테르부르크 사투리',
    nativeSubtitle: 'Петербургский (SPb P2G)',
    pastelHex: '#FAD2E1',
    primaryVoice: 'ru-RU-DmitryNeural',
    secondaryVoice: 'ru-RU-SvetlanaNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'ru-RU',
    defaultRate: 1.07,
    isDialect: true,
  },
  {
    id: 'B6',
    nameKo: '표준 독일어',
    nativeSubtitle: 'Hochdeutsch',
    pastelHex: '#FFF0C2',
    primaryVoice: 'de-DE-KatjaNeural',
    secondaryVoice: 'de-DE-ConradNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'de-DE',
    defaultRate: 1.0,
    isDialect: false,
  },
  {
    id: 'B7',
    nameKo: '표준 아랍어',
    nativeSubtitle: 'العربية الفصحى (MSA)',
    pastelHex: '#D5E8D4',
    primaryVoice: 'ar-SA-HamedNeural',
    secondaryVoice: 'ar-SA-ZariyahNeural',
    primarySymbol: '♂',
    secondarySymbol: '♀',
    fallbackLang: 'ar-SA',
    defaultRate: 0.96,
    isDialect: false,
    isRtl: true,
  },
  {
    id: 'B8',
    nameKo: '미국 영어',
    nativeSubtitle: 'General American',
    pastelHex: '#C1F0F6',
    primaryVoice: 'en-US-JennyNeural',
    secondaryVoice: 'en-US-GuyNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'en-US',
    defaultRate: 1.0,
    isDialect: false,
  },
  {
    id: 'B9',
    nameKo: '영국 영어',
    nativeSubtitle: 'Received Pronunciation',
    pastelHex: '#FFCBC1',
    primaryVoice: 'en-GB-SoniaNeural',
    secondaryVoice: 'en-GB-RyanNeural',
    primarySymbol: '♀',
    secondarySymbol: '♂',
    fallbackLang: 'en-GB',
    defaultRate: 1.0,
    isDialect: false,
  },
];

export const CATCHPHRASE_BUNDLES: CatchphraseBundle[] = [
  {
    id: 'bakery',
    sourceInput: '이 빵집의 따뜻한 빵과 신선한 도넛은 정말 맛있습니다.',
    blocks: {
      B1: 'Tämän leipomon lämmin leipä ja tuoreet munkit maistuvat todella hyviltä.',
      B2: 'Ciepły chleb i świeże pączki w tej piekarni są naprawdę pyszne.',
      B3: 'Ciepły chleb i świeze pącki w tej piekarni są barz pyszne.',
      B4: 'Тёплый батон и свежие пончики в этой булочной очень вкусные.',
      B5: 'Тёплая булка и свежие пышки в этой булочной очень вкусные.',
      B6: 'Das warme Brot und die frischen Berliner in dieser Bäckerei sind wirklich lecker.',
      B7: 'الخبزُ الدافئُ والدوناتُ الطازجةُ في هذا المخبزِ لذيذةٌ جِدًّا.',
      B8: 'The warm bread and fresh donuts in this bakery are really delicious.',
      B9: 'The warm bread and fresh doughnuts in this bakery are really delicious.',
    },
    ipaOverrides: {
      B1: '/ˈtæmæn ˈleipomon ˈlæmːin ˈleipæ jɑ ˈtuoreːt ˈmuŋkit ˈmɑistuvɑt ˈtodelːɑ ˈhyviltæ/',
      B2: '/ˈtɕɛpwɨ xlɛp i ˈɕfjɛʐɛ ˈpɔntʂki f tɛj pjɛˈkarɲi sɔw̃ naˈpravdɛ ˈpɨʂnɛ/',
      B3: '/ˈtɕɛpwi xlɛp i ˈsvjɛzɛ ˈpontski v tɛj pjɛˈkarɲi soː ˈbarz ˈpɨʂnɛ/',
      B4: '/ˈtʲoplɨj bɐˈton i ˈsvʲeʐɨjɪ ˈpontɕɪkʲɪ v ˈɛtəj ˈbuləʂnəj ˈotɕɪnʲ ˈfkusnɨjɪ/',
      B5: '/ˈtʲopləjə ˈbulkə i ˈsvʲeʐɨjɪ ˈpɨʂkʲɪ v ˈɛtəj ˈbulətɕnəj ˈotɕɪnʲ ˈfkusnɨjɪ/',
      B6: '/das ˈvaʁmə bʁoːt ʊnt diː ˈfʁɪʃən bɛʁˈliːnɐ ɪn ˈdiːzɐ bɛkəˈʁaɪ̯ zɪnt ˈvɪʁklɪç ˈlɛkɐ/',
      B7: '/alˈxubzu dˈdaːfiʔu wadduːˈnaːtu tˤˈtˤaːzadʒatu fiː ˈhaːðaː lˈmaxbazi laˈðiːðatun ˈdʒiddan/',
      B8: '/ðə wɔːrm brɛd ænd frɛʃ ˈdoʊnʌts ɪn ðɪs ˈbeɪkəri ɑːr ˈrɪəli dɪˈlɪʃəs/',
      B9: '/ðə wɔːm brɛd ænd frɛʃ ˈdəʊnʌts ɪn ðɪs ˈbeɪkəri ɑː ˈrɪəli dɪˈlɪʃəs/',
    },
  },
  {
    id: 'rainy_evening',
    sourceInput: '비 오는 저녁에 검은 목폴라를 입고 현관 앞에서 만나자.',
    blocks: {
      B1: 'Tavataan ulko-oven edessä sateisena iltana musta poolopaita päällä.',
      B2: 'Spotkajmy się przed wejściem w deszczowy wieczór w czarnym golfie.',
      B3: 'Zejdźmy się przed progiem w deszczowy wieczór w czarnym golfie, hej.',
      B4: 'Давай встретимся у подъезда дождливым вечером в чёрной водолазке.',
      B5: 'Давай встретимся у парадной дождливым вечером в чёрном бадлоне.',
      B6: 'Lass uns an einem regnerischen Abend im schwarzen Rollkragenpullover vor dem Eingang treffen.',
      B7: 'لِنَلْتَقِ أَمَامَ الْمَدْخَلِ فِي مَسَاءٍ مُمْطِرٍ بِكَنْزَةٍ سَوْدَاءَ ذَاتِ يَاقَةٍ عَالِيَةٍ.',
      B8: "Let's meet in front of the entrance on a rainy evening wearing a black turtleneck.",
      B9: "Let's meet outside the entrance on a rainy evening wearing a black polo neck.",
    },
    ipaOverrides: {
      B1: '/ˈtɑvɑtɑːn ˈulkoˌoven ˈedesːæ ˈsɑteisenɑ ˈiltɑnɑ ˈmustɑ ˈpoːloˌpɑitɑ ˈpæːlːæ/',
      B2: '/spɔtˈkajmɨ ɕɛ pʂɛt ˈvɛjɕtɕɛm v dɛʂˈtʂɔvɨ ˈvjɛtʂur f ˈtʂarnɨm ˈɡɔlfjɛ/',
      B3: '/ˈzɛjdʑmɨ ɕɛ pʂɛt ˈprɔɡjɛm v dɛʂˈtʂɔvɨ ˈvjɛtʂur f ˈtʂarnɨm ˈɡɔlfjɛ hɛj/',
      B4: '/dɐˈvaj ˈfstrʲetʲɪmsʲə u pɐdˈjezdə dɐʐˈdlʲivɨm ˈvʲetɕɪrəm f ˈtɕornəj vədɐˈlaskʲɪ/',
      B5: '/dɐˈvaj ˈfstrʲetʲɪmsʲə u pɐˈradnəj dɐʐˈdlʲivɨm ˈvʲetɕɪrəm f ˈtɕornəm bɐˈdlonʲɪ/',
      B6: '/las ʊns an ˈaɪ̯nəm ˈʁeːɡnəʁɪʃən ˈaːbənt ɪm ˈʃvaʁtsən ˈʁɔlkʁaːɡənˌpʊloːvɐ foːɐ̯ deːm ˈaɪ̯nɡaŋ ˈtʁɛfən/',
      B7: '/liˈnaltaqi ʔaˈmaːma lˈmadxali fiː maˈsaːʔin ˈmumtˤirin biˈkanzatin sawˈdaːʔa ðaːti ˈjaːqatin ˈʕaːlijatin/',
      B8: '/lɛts miːt ɪn frʌnt ʌv ði ˈɛntrəns ɑːn ə ˈreɪni ˈiːvnɪŋ ˈwɛrɪŋ ə blæk ˈtɜːrtəlnɛk/',
      B9: '/lɛts miːt ˌaʊtˈsaɪd ði ˈɛntrəns ɒn ə ˈreɪni ˈiːvnɪŋ ˈweərɪŋ ə blæk ˈpəʊləʊ nɛk/',
    },
  },
];

export function resolveWorkerUrl(): string {
  try {
    const saved = window.localStorage.getItem(WORKER_STORAGE_KEY)?.trim() ?? '';
    if (!saved || (saved.includes('.kooy0105.workers.dev') && saved !== DEFAULT_EDGE_TTS_WORKER_URL)) {
      window.localStorage.setItem(WORKER_STORAGE_KEY, DEFAULT_EDGE_TTS_WORKER_URL);
      return DEFAULT_EDGE_TTS_WORKER_URL;
    }
    return saved;
  } catch {
    return DEFAULT_EDGE_TTS_WORKER_URL;
  }
}

export function saveWorkerUrl(url: string): string {
  const clean = url.trim();
  const normalized =
    !clean || (clean.includes('.kooy0105.workers.dev') && clean !== DEFAULT_EDGE_TTS_WORKER_URL)
      ? DEFAULT_EDGE_TTS_WORKER_URL
      : clean;
  try {
    window.localStorage.setItem(WORKER_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
  return normalized;
}

/**
 * B3 Góralski -> Slovak Edge TTS P2G pipeline.
 * Preserves Polish display text strictly; fixes świeze -> svjeze (never sjvjeze),
 * preserves barz, maps w -> v, ć -> ť, ły -> ly.
 */
export function convertGoralskiToSlovakP2g(displayText: string): string {
  let out = displayText.trim();
  out = out.replace(/\bwszystko\b/gi, 'syťko');
  out = out.replace(/\bświe[żz]e\b/gi, 'svjeze');
  out = out.replace(/\bświe[żz]y\b/gi, 'svjezy');
  out = out.replace(/\bświe[żz]a\b/gi, 'svjeza');
  out = out.replace(/pączki/gi, 'poncki');
  out = out.replace(/pącki/gi, 'poncki');
  out = out.replace(/są/gi, 'so');
  out = out.replace(/się/gi, 'se');
  out = out.replace(/ły/g, 'ly').replace(/Ły/g, 'Ly');
  out = out.replace(/ł/g, 'l').replace(/Ł/g, 'L');
  out = out.replace(/ć/g, 'ť').replace(/Ć/g, 'Ť');
  out = out.replace(/ś/g, 's').replace(/Ś/g, 'S');
  out = out.replace(/ź/g, 'z').replace(/Ź/g, 'Z');
  out = out.replace(/ż/g, 'z').replace(/Ż/g, 'Z');
  out = out.replace(/ń/g, 'ň').replace(/Ń/g, 'Ň');
  out = out.replace(/ó/g, 'u').replace(/Ó/g, 'U');
  out = out.replace(/ą/g, 'on').replace(/ę/g, 'e');
  out = out.replace(/w/g, 'v').replace(/W/g, 'V');
  return out;
}

/**
 * B5 Saint Petersburg Russian lexical & phonetic orthography patch:
 * - Gender-aware noun/adjective agreement (тёплый батон -> тёплая булка, чёрная водолазка -> чёрный бадлон)
 * - Stem-based булочн -> булочьн across all 6 cases for classic SPb [tɕn] articulation
 */
export function normalizeSpbDisplayText(rawText: string): string {
  let out = rawText.trim();
  out = out.replace(/Тёплый батон/g, 'Тёплая булка');
  out = out.replace(/тёплый батон/g, 'тёплая булка');
  out = out.replace(/Чёрная водолазка/g, 'Чёрный бадлон');
  out = out.replace(/чёрная водолазка/g, 'чёрный бадлон');
  out = out.replace(/в чёрной водолазке/gi, 'в чёрном бадлоне');
  out = out.replace(/пончики/gi, 'пышки');
  out = out.replace(/подъезда/gi, 'парадной');
  out = out.replace(/бордюр/gi, 'поребрик');
  return out;
}

export function convertSpbToEdgeP2g(displayText: string): string {
  return displayText.replace(/булочн/gi, (m) =>
    m[0] === 'Б' ? 'Булочьн' : 'булочьн',
  );
}

export function normalizeStandardBlockText(blockId: string, rawText: string): string {
  const trimmed = rawText.trim();
  if (blockId === 'B6') {
    return trimmed.replace(/\bKrapfen\b/g, 'Berliner');
  }
  if (blockId === 'B7') {
    return trimmed.replace(/\u0627\u064B/g, '\u064B\u0627');
  }
  if (blockId === 'B5') {
    return normalizeSpbDisplayText(trimmed);
  }
  return trimmed;
}

export function buildPacketsForBundle(
  bundle: CatchphraseBundle,
  genders: Record<string, GenderSlot>,
  rateOffsetPercent: number,
): RenderedBlockPacket[] {
  return MDS_BLOCKS.map((spec) => {
    const raw = bundle.blocks[spec.id] ?? bundle.sourceInput;
    const displayText = normalizeStandardBlockText(spec.id, raw);
    let edgeTtsInputText = displayText;
    if (spec.id === 'B3') {
      edgeTtsInputText = convertGoralskiToSlovakP2g(displayText);
    } else if (spec.id === 'B5') {
      edgeTtsInputText = convertSpbToEdgeP2g(displayText);
    }

    const slot = genders[spec.id] ?? 'primary';
    const voice = slot === 'primary' ? spec.primaryVoice : spec.secondaryVoice;
    const playbackRate = Math.min(
      1.6,
      Math.max(0.65, spec.defaultRate * (1 + rateOffsetPercent / 100)),
    );

    return {
      spec,
      displayText,
      edgeTtsInputText,
      ipaText: bundle.ipaOverrides[spec.id] ?? '',
      voice,
      playbackRate,
    };
  });
}

function isValidMp3Buffer(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 512) return false;
  // ID3v2 header
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;
  // MPEG-1 / MPEG-2 / MPEG-2.5 Layer III sync frame (supports Edge TTS 24kHz 0xFF 0xF3 / 0xF2 / 0xFB / 0xE0)
  const limit = Math.min(bytes.byteLength - 1, 64);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0xff && (bytes[i + 1] & 0xe0) === 0xe0) {
      return true;
    }
  }
  return false;
}

export async function fetchEdgeTtsAudioUrl(
  workerUrl: string,
  text: string,
  voice: string,
): Promise<string> {
  const cleanText = text.trim();
  const res = await fetch(workerUrl, {
    method: 'POST',
    mode: 'cors',
    credentials: 'omit',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: cleanText, voice }),
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!res.ok || contentType.includes('application/json') || contentType.includes('text/')) {
    const errText = await res.text().catch(() => '');
    console.error('[MDSMEDICINE Edge TTS]', res.status, contentType, errText.slice(0, 240));
    throw new Error(`HTTP ${res.status}`);
  }

  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!isValidMp3Buffer(bytes)) {
    console.error('[MDSMEDICINE Edge TTS] Invalid MP3 response bytes:', bytes.byteLength);
    throw new Error('Invalid MP3 payload');
  }

  const blob = new Blob([bytes], { type: 'audio/mpeg' });
  return URL.createObjectURL(blob);
}

export function speakWithBrowserFallback(packet: RenderedBlockPacket): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  // Always read displayText (never P2G) on browser fallback
  const utter = new SpeechSynthesisUtterance(packet.displayText);
  utter.lang = packet.spec.fallbackLang;
  utter.rate = packet.playbackRate;
  window.speechSynthesis.speak(utter);
}
