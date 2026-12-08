// B24 우즈벡어 키릴문자화(Ўзбек тили) + 1:1 무손실 키릴→라틴 Edge TTS P2G 엔진
// 화면 표기/문법 시각화/어휘 탭/복사본은 100% 키릴문자 유지,
// Edge TTS(uz-UZ-SardorNeural / uz-UZ-MadinaNeural) 전송 직전만 1:1 무손실 라틴 변환!

import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';

const UZBEK_CYRILLIC_TO_LATIN_MAP: Record<string, string> = {
  А: 'A', а: 'a', Б: 'B', б: 'b', В: 'V', в: 'v',
  Г: 'G', г: 'g', Д: 'D', д: 'd', Е: 'E', е: 'e',
  Ё: 'Yo', ё: 'yo', Ж: 'J', ж: 'j', З: 'Z', з: 'z',
  И: 'I', и: 'i', Й: 'Y', й: 'y', К: 'K', к: 'k',
  Л: 'L', л: 'l', М: 'M', м: 'm', Н: 'N', н: 'n',
  О: 'O', о: 'o', П: 'P', п: 'p', Р: 'R', р: 'r',
  С: 'S', с: 's', Т: 'T', т: 't', У: 'U', у: 'u',
  Ф: 'F', ф: 'f', Х: 'X', х: 'x', Ц: 'Ts', ц: 'ts',
  Ч: 'Ch', ч: 'ch', Ш: 'Sh', ш: 'sh', Ъ: "'", ъ: "'",
  Ь: '', ь: '', Э: 'E', э: 'e', Ю: 'Yu', ю: 'yu',
  Я: 'Ya', я: 'ya', Ў: "O'", ў: "o'", Қ: 'Q', қ: 'q',
  Ғ: "G'", ғ: "g'", Ҳ: 'H', ҳ: 'h',
};

const UZBEK_APOSTROPHE_VARIANTS_RE = /['’‘`ʻʼ´]/g;

export function uzbekCyrillicToLatinP2g(cyrillicText: string): string {
  const decoded = decodeHtmlEntities(cyrillicText);
  const prepared = decoded
    .trim()
    .replace(/(^|[\sаоуэиўяёюе])Е/g, '$1Ye')
    .replace(/(^|[\sаоуэиўяёюе])е/g, '$1ye');

  let out = '';
  for (const ch of prepared) {
    out += UZBEK_CYRILLIC_TO_LATIN_MAP[ch] ?? ch;
  }
  return out.replace(UZBEK_APOSTROPHE_VARIANTS_RE, "'");
}

/**
 * B24 우즈벡어 라틴 → 키릴 변환기:
 * 1) decodeHtmlEntities() 선행 실행 (&#39; 등 HTML 코드 완전 복원)
 * 2) 모든 우즈벡 아포스트로피 변종(', ’, ‘, `, ʻ, ʼ, ´) → 단일 기호 ' 통일
 * 3) 단일 문자(o→о, g→г)보다 반드시 먼저 2중문자 우선 치환:
 *    - O'/o' → Ў/ў
 *    - G'/g' → Ғ/ғ
 *    - Sh/sh → Ш/ш, Ch/ch → Ч/ч, Ng/ng → Нг/нг
 *    - Ya/Yo/Yu/Ye → Я/Ё/Ю/Е
 * 4) 단어 내부에 남은 단독 '(tutuq belgisi, 예: ma'no) → ъ
 */
export function latinToUzbekCyrillic(inputText: string): string {
  const decoded = decodeHtmlEntities(inputText).trim();
  if (!decoded) return '';
  // 이미 순수 키릴 문자열이면 그대로 유지
  if (/[А-Яа-яЁёЎҚҒҲўқғҳ]/.test(decoded) && !/[A-Za-z]/.test(decoded)) {
    return decoded;
  }

  // 모든 우즈벡 아포스트로피 변종을 단일 ASCII 아포스트로피(')로 통일
  const normalized = decoded.replace(UZBEK_APOSTROPHE_VARIANTS_RE, "'");

  return normalized
    // 1) O' → Ў, o' → ў (반드시 o→о 및 yo→ё보다 먼저!)
    .replace(/O'/g, 'Ў')
    .replace(/o'/g, 'ў')
    // 2) G' → Ғ, g' → ғ (반드시 g→г보다 먼저!)
    .replace(/G'/g, 'Ғ')
    .replace(/g'/g, 'ғ')
    // 3) Sh / Ch / Ng 2중문자 우선 치환
    .replace(/SH/g, 'Ш')
    .replace(/Sh/g, 'Ш')
    .replace(/sh/g, 'ш')
    .replace(/CH/g, 'Ч')
    .replace(/Ch/g, 'Ч')
    .replace(/ch/g, 'ч')
    .replace(/NG/g, 'НГ')
    .replace(/Ng/g, 'Нг')
    .replace(/ng/g, 'нг')
    // 4) Ya / Yo / Yu / Ye (+ Ts) 이중문자 치환
    .replace(/YA/g, 'Я')
    .replace(/Ya/g, 'Я')
    .replace(/ya/g, 'я')
    .replace(/YO/g, 'Ё')
    .replace(/Yo/g, 'Ё')
    .replace(/yo/g, 'ё')
    .replace(/YU/g, 'Ю')
    .replace(/Yu/g, 'Ю')
    .replace(/yu/g, 'ю')
    .replace(/YE/g, 'Е')
    .replace(/Ye/g, 'Е')
    .replace(/ye/g, 'е')
    .replace(/TS/g, 'Ц')
    .replace(/Ts/g, 'Ц')
    .replace(/ts/g, 'ц')
    // 어두 E/e → Э/э
    .replace(/(^|[\s([{"'])E/g, '$1Э')
    .replace(/(^|[\s([{"'])e/g, '$1э')
    // 단일 문자 치환 (2중문자 처리 후 실행)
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
    // 5) 단어 내부에 남은 단독 '(tutuq belgisi, 예: ma'no → маъно) → ъ / Ъ
    .replace(/(?<=[А-ЯЁЎҚҒҲ])'(?=[А-ЯЁЎҚҒҲ])/g, 'Ъ')
    .replace(/(?<=[А-Яа-яЁёЎҚҒҲўқғҳ])'(?=[А-Яа-яЁёЎҚҒҲўқғҳ])/g, 'ъ');
}

export const uzbekLatinToCyrillicDisplay = latinToUzbekCyrillic;

export function buildUzbekCyrillicPacket(rawUzbek: string): {
  displayText: string;
  edgeTtsInputText: string;
} {
  const displayText = latinToUzbekCyrillic(rawUzbek);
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
    p2g: "Kirish oldidagi yo'l chetiga yomg'ir yog'moqda, lekin issiq non va borsh hali ham bor.",
    ipa: '/kɪˈrɪʃ ɒldɪdæˈɡɪ jøl tʃetɪˈɡæ jɒmˈʁɪr jɒʁmɒqˈdæ | leˈkɪn ɪsˈsɪq nɒn væ borʃ hæˈlɪ hæm bɒr/',
  },
  wisdom: {
    display: 'Сокин тонгда ҳақиқат ҳар доим тиниқ нурдек онгни уйғотади.',
    p2g: "Sokin tongda haqiqat har doim tiniq nurdek ongni uyg'otadi.",
    ipa: '/sɒˈkɪn tɒŋˈdæ hæqɪˈqæt hær dɒˈɪm tɪˈnɪq nurˈdek ɒŋˈnɪ ujqɒtæˈdɪ/',
  },
  clinic: {
    display: 'Эртага эрталаб дорихонада жадвалимни текшираман ва лифтда квартирамга чиқаман.',
    p2g: 'Ertaga ertalab dorixonada jadvalimni tekshiraman va liftda kvartiramga chiqaman.',
    ipa: '/ertæˈɡæ ertæˈlæb dɒrɪxɒnæˈdæ dʒædvælɪmˈnɪ tekʃɪræˈmæn væ lɪftˈdæ kværtɪræmˈɡæ tʃɪqæˈmæn/',
  },
};
