// B24 우즈벡어 키릴문자화(Ўзбек тили) + 1:1 무손실 키릴→라틴 Edge TTS P2G 엔진
// 화면 표기/문법 시각화/어휘 탭/복사본은 100% 키릴문자 유지,
// Edge TTS(uz-UZ-SardorNeural / uz-UZ-MadinaNeural) 전송 직전만 1:1 무손실 라틴 변환!

const UZBEK_CYRILLIC_TO_LATIN_MAP: Record<string, string> = {
  А: 'A', а: 'a', Б: 'B', б: 'b', В: 'V', в: 'v',
  Г: 'G', г: 'g', Д: 'D', д: 'd', Е: 'E', е: 'e',
  Ё: 'Yo', ё: 'yo', Ж: 'J', ж: 'j', З: 'Z', з: 'z',
  И: 'I', и: 'i', Й: 'Y', й: 'y', К: 'K', к: 'k',
  Л: 'L', л: 'l', М: 'M', м: 'm', Н: 'N', н: 'n',
  О: 'O', о: 'o', П: 'P', п: 'p', Р: 'R', р: 'r',
  С: 'S', с: 's', Т: 'T', т: 't', У: 'U', у: 'u',
  Ф: 'F', ф: 'f', Х: 'X', х: 'x', Ц: 'Ts', ц: 'ts',
  Ч: 'Ch', ч: 'ch', Ш: 'Sh', ш: 'sh', Ъ: 'ʼ', ъ: 'ʼ',
  Ь: '', ь: '', Э: 'E', э: 'e', Ю: 'Yu', ю: 'yu',
  Я: 'Ya', я: 'ya', Ў: 'Oʻ', ў: 'oʻ', Қ: 'Q', қ: 'q',
  Ғ: 'Gʻ', ғ: 'gʻ', Ҳ: 'H', ҳ: 'h',
};

export function uzbekCyrillicToLatinP2g(cyrillicText: string): string {
  const prepared = cyrillicText
    .trim()
    .replace(/(^|[\sаоуэиўяёюе])Е/g, '$1Ye')
    .replace(/(^|[\sаоуэиўяёюе])е/g, '$1ye');

  let out = '';
  for (const ch of prepared) {
    out += UZBEK_CYRILLIC_TO_LATIN_MAP[ch] ?? ch;
  }
  return out;
}

export function uzbekLatinToCyrillicDisplay(inputText: string): string {
  const s = inputText.trim();
  if (!s) return '';
  if (/[А-Яа-яЎҚҒҲўқғҳ]/.test(s)) return s; // 이미 키릴문자면 그대로 유지

  return s
    .replace(/Oʻ|Oʼ|O'|O`|O‘/g, 'Ў')
    .replace(/oʻ|oʼ|o'|o`|o‘/g, 'ў')
    .replace(/Gʻ|Gʼ|G'|G`|G‘/g, 'Ғ')
    .replace(/gʻ|gʼ|g'|g`|g‘/g, 'ғ')
    .replace(/Sh/g, 'Ш')
    .replace(/sh/g, 'ш')
    .replace(/Ch/g, 'Ч')
    .replace(/ch/g, 'ч')
    .replace(/Yo/g, 'Ё')
    .replace(/yo/g, 'ё')
    .replace(/Yu/g, 'Ю')
    .replace(/yu/g, 'ю')
    .replace(/Ya/g, 'Я')
    .replace(/ya/g, 'я')
    .replace(/Ye/g, 'Е')
    .replace(/ye/g, 'е')
    .replace(/Ts/g, 'Ц')
    .replace(/ts/g, 'ц')
    .replace(/(^|\s)E/g, '$1Э')
    .replace(/(^|\s)e/g, '$1э')
    .replace(/A/g, 'А').replace(/a/g, 'а')
    .replace(/B/g, 'Б').replace(/b/g, 'б')
    .replace(/D/g, 'Д').replace(/d/g, 'д')
    .replace(/E/g, 'Е').replace(/e/g, 'е')
    .replace(/F/g, 'Ф').replace(/f/g, 'ф')
    .replace(/G/g, 'Г').replace(/g/g, 'г')
    .replace(/H/g, 'Ҳ').replace(/h/g, 'ҳ')
    .replace(/I/g, 'И').replace(/i/g, 'и')
    .replace(/J/g, 'Ж').replace(/j/g, 'ж')
    .replace(/K/g, 'К').replace(/k/g, 'к')
    .replace(/L/g, 'Л').replace(/l/g, 'л')
    .replace(/M/g, 'М').replace(/m/g, 'м')
    .replace(/N/g, 'Н').replace(/n/g, 'н')
    .replace(/O/g, 'О').replace(/o/g, 'о')
    .replace(/P/g, 'П').replace(/p/g, 'п')
    .replace(/Q/g, 'Қ').replace(/q/g, 'қ')
    .replace(/R/g, 'Р').replace(/r/g, 'р')
    .replace(/S/g, 'С').replace(/s/g, 'с')
    .replace(/T/g, 'Т').replace(/t/g, 'т')
    .replace(/U/g, 'У').replace(/u/g, 'у')
    .replace(/V/g, 'В').replace(/v/g, 'в')
    .replace(/X/g, 'Х').replace(/x/g, 'х')
    .replace(/Y/g, 'Й').replace(/y/g, 'й')
    .replace(/Z/g, 'З').replace(/z/g, 'з')
    .replace(/ʼ|'/g, 'ъ');
}

export function buildUzbekCyrillicPacket(rawUzbek: string): {
  displayText: string;
  edgeTtsInputText: string;
} {
  const displayText = uzbekLatinToCyrillicDisplay(rawUzbek);
  const edgeTtsInputText = uzbekCyrillicToLatinP2g(displayText);
  return { displayText, edgeTtsInputText };
}

export const B24_UZBEK_CYRILLIC_PRESETS = {
  bakery: {
    display: 'Ҳозир айнан шу новвойхонадаги иссиқ нон ва янги пишган пончиклар жуда мазали.',
    p2g: 'Hozir aynan shu novvoyxonadagi issiq non va yangi pishgan ponchiklar juda mazali.',
    ipa: '/hɒˈzɪr ɑjˈnæn ʃu nɒvvɒjxɒnædæˈɡɪ ɪsˈsɪq nɒn væ jæŋˈɡɪ pɪʃˈɡæn pɒntʃɪkˈlær dʒuˈdæ mæzæˈlɪ/',
  },
  rain: {
    display: 'Кириш олдидаги йўл четига ёмғир ёғмоқда, лекин иссиқ нон ва борш ҳали ҳам бор.',
    p2g: 'Kirish oldidagi yoʻl chetiga yomgʻir yogʻmoqda, lekin issiq non va borsh hali ham bor.',
    ipa: '/kɪˈrɪʃ ɒldɪdæˈɡɪ jøl tʃetɪˈɡæ jɒmˈʁɪr jɒʁmɒqˈdæ | leˈkɪn ɪsˈsɪq nɒn væ borʃ hæˈlɪ hæm bɒr/',
  },
  wisdom: {
    display: 'Сокин тонгда ҳақиқат ҳар доим тиниқ нурдек онгни уйғотади.',
    p2g: 'Sokin tongda haqiqat har doim tiniq nurdek ongni uygʻotadi.',
    ipa: '/sɒˈkɪn tɒŋˈdæ hæqɪˈqæt hær dɒˈɪm tɪˈnɪq nurˈdek ɒŋˈnɪ ujqɒtæˈdɪ/',
  },
  clinic: {
    display: 'Эртага эрталаб дорихонада жадвалимни текшираман ва лифтда квартирамга чиқаман.',
    p2g: 'Ertaga ertalab dorixonada jadvalimni tekshiraman va liftda kvartiramga chiqaman.',
    ipa: '/ertæˈɡæ ertæˈlæb dɒrɪxɒnæˈdæ dʒædvælɪmˈnɪ tekʃɪræˈmæn væ lɪftˈdæ kværtɪræmˈɡæ tʃɪqæˈmæn/',
  },
};
