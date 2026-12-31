// MDSMEDICINE · 쥐룡기어 V1.05 — 16세기 고전 차가타이어(Chagatai · چاغاتای · 나보이/바부르나마 규범) 변환 및 이란문자 정자법 엔진
// - 현대 우즈벡어(B24)는 현대 표준 그대로 보존하고, 차가타이어(N11)만 16세기 티무르·바부르 시대 고전 어휘·문법·정자법으로 독립 재구축
// - 1단계: 현대 우즈벡어/러시아 차용어 → 16세기 고전 차가타이 어휘(emdi, ushbu, birla, vale, bag‘oyat, yanglig‘, yag‘mur, ko‘ngul, tannurxona, qulcha, attorxona, hujra, nardibon 등)
// - 2단계: 16세기 고전 차가타이 문법·어미 변환(-dan→-din, -dagi→-dag‘i, -ga→-g‘a, -li→-lig‘, -dek→yanglig‘, -moqda/-yapti→-adur, -aman/-adi→-urmen/-ur, -gan→-mish, bor→bardur, 형용사 술어→erur)
// - 3단계: 16세기 정통 페르시아-아랍 문자(이란문자 RTL) 고전 정자법 사전 + 어미 결합 매핑
// - 4단계: 16세기 고전 차가타이 라틴 전사문(Display 하단 병기) 및 uz-UZ-SardorNeural 0.90x 고전 낭독(Speech)

import chagataiSlotConfigRaw from './chagatai_slot_config_v104.json';
import { uzbekCyrillicToLatinP2g } from '../uzbekCyrillicP2gEngine';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecoder';

export const CHAGATAI_SLOT_CONFIG_V104 = chagataiSlotConfigRaw;

export const CHAGATAI_PERSO_ARABIC_META = Object.freeze({
  id: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.id,
  blockId: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.blockId,
  engineId: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.engineId,
  name: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.name,
  subLabel: '16세기 티무르·바부르 시대 고전 차가타이어 · 이란문자(RTL) 정자법',
  scriptDir: 'rtl' as const,
  sourceMappingLang: 'uz' as const,
  primaryVoice: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.tts_voice,
  secondaryVoice: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.secondary_tts_voice,
  ttsRate: chagataiSlotConfigRaw.slot_updates.tajik_slot_replaced_by.tts_rate,
});

const CYRILLIC_RE = /[А-Яа-яЁёЎҚҒҲўқғҳ]/;
const PERSO_ARABIC_RE = /[\u0600-\u06FF]/;

/**
 * 우즈벡어 키릴 또는 라틴 입력을 정제된 우즈벡 라틴(o‘, g‘ 통일)으로 정규화
 */
export function normalizeUzbekToLatinForChagatai(uzbekInput: string): string {
  const decoded = decodeHtmlEntities(uzbekInput || '').trim();
  if (!decoded) return '';
  const base = CYRILLIC_RE.test(decoded)
    ? uzbekCyrillicToLatinP2g(decoded)
    : decoded;
  return base
    .replace(/([oOgG])['‘’ʻʼ`´]/g, '$1‘')
    .replace(/\s+/g, ' ')
    .trim();
}

function preserveCase(source: string, replacement: string): string {
  if (!source || !replacement) return replacement;
  const first = source[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/** 1단계: 다어절 고전 구문·관용구 치환 (현대 우즈벡어 구문 → 16세기 바부르나마·나보이 문체) */
const CLASSICAL_PHRASE_RULES: ReadonlyArray<[RegExp, string]> = [
  [/\bhozir\s+aynan\s+shu\b/gi, 'emdi ushbu'],
  [/\baynan\s+shu\b/gi, 'ushbu'],
  [/\byangi\s+pishgan\b/gi, 'toza pishmish'],
  [/\byo‘l\s+chetiga\b/gi, 'ko‘cha qirg‘og‘ig‘a'],
  [/\byo‘l\s+chetida\b/gi, 'ko‘cha qirg‘og‘ida'],
  [/\bkirish\s+oldidagi\b/gi, 'darvoza qoshidag‘i'],
  [/\bkirish\s+oldida\b/gi, 'darvoza qoshida'],
  [/\bhali\s+ham\b/gi, 'hanuz'],
  [/\bhar\s+doim\b/gi, 'hamisha'],
  [/\bsokin\s+tongda\b/gi, 'osoyishta subhdamda'],
  [/\bertaga\s+ertalab\b/gi, 'tongla saharda'],
  [/\bshu\s+sababli\b/gi, 'ul jihatdin'],
  [/\bshu\s+uchun\b/gi, 'ul sababdin'],
  [/\bnima\s+uchun\b/gi, 'ne uchun'],
  [/\bhech\s+qachon\b/gi, 'hargiz'],
  [/\bjuda\s+ham\b/gi, 'bag‘oyat'],
  [/\bbilan\s+birga\b/gi, 'birla'],
  [/\byaxshi\s+ko‘raman\b/gi, 'sevurmen'],
  [/\byaxshi\s+ko‘radi\b/gi, 'sevur'],
  [/\bxush\s+kelibsiz\b/gi, 'marhabo, xush keldingiz'],
  [/\bkatta\s+rahmat\b/gi, 'bag‘oyat tashakkur'],
  [/\bliftda\b/gi, 'nardibon birla'],
  [/\blift\s+bilan\b/gi, 'nardibon birla'],
  [/\bmening\s+uyimga\b/gi, 'manzilimg‘a'],
  [/\bmening\s+uyimda\b/gi, 'manzilimda'],
  [/\buyg‘otadi\b/gi, 'bedor qilur'],
  [/\btekshiraman\b/gi, 'taftish qilurmen'],
  [/\btekshiradi\b/gi, 'taftish qilur'],
  [/\bchiqaman\b/gi, 'chiqurmen'],
  [/\bkelaman\b/gi, 'kelurmen'],
  [/\bketaman\b/gi, 'keturmen'],
  [/\bboraman\b/gi, 'borurmen'],
  [/\bolaman\b/gi, 'olurmen'],
  [/\bberaman\b/gi, 'berurmen'],
  [/\bqilaman\b/gi, 'qilurmen'],
  [/\bbo‘laman\b/gi, 'bo‘lurmen'],
  [/\baytaman\b/gi, 'ayturmen'],
  [/\bbilaman\b/gi, 'bilurmen'],
  [/\bko‘raman\b/gi, 'ko‘rurmen'],
  [/\byashayman\b/gi, 'umr kechirurmen'],
  [/\bo‘ylayman\b/gi, 'andisha qilurmen'],
  [/\bistayman\b/gi, 'tilarmen'],
  [/\bxohlayman\b/gi, 'tilarmen'],
];

/** 2단계: 현대 우즈벡어 어간 → 16세기 고전 차가타이 어간 (접사 보존 치환 지원) */
const CLASSICAL_STEM_MAP: ReadonlyArray<[string, string]> = [
  // 긴 어간 우선 정렬 (부분 일치 오작동 방지)
  ['novvoyxona', 'tannurxona'],
  ['nonvoyxona', 'tannurxona'],
  ['mehmonxona', 'karvonsaroy'],
  ['universitet', 'madrasa'],
  ['kasalxona', 'dorulshifo'],
  ['shifoxona', 'dorulshifo'],
  ['dorixona', 'attorxona'],
  ['apteka', 'attorxona'],
  ['kvartira', 'hujra'],
  ['ponchik', 'qulcha'],
  ['trotuar', 'ko‘cha qirg‘og‘i'],
  ['kompyuter', 'daftar'],
  ['internet', 'xabarxona'],
  ['telefon', 'maktub'],
  ['samolyot', 'havo kemasi'],
  ['prezident', 'sulton'],
  ['restoran', 'oshxona'],
  ['shifokor', 'tabib'],
  ['o‘qituvchi', 'mudarris'],
  ['o‘quvchi', 'shogird'],
  ['mashina', 'aroba'],
  ['avtobus', 'karvon'],
  ['retsept', 'nusxa'],
  ['jadval', 'nusxa'],
  ['doktor', 'tabib'],
  ['maktab', 'madrasa'],
  ['talaba', 'tolib'],
  ['rahbar', 'amir'],
  ['davlat', 'mamlakat'],
  ['armiya', 'lashkar'],
  ['qo‘shin', 'lashkar'],
  ['borshch', 'shurba'],
  ['borsh', 'shurba'],
  ['yomg‘ir', 'yag‘mur'],
  ['chiroyli', 'xushro‘y'],
  ['go‘zal', 'zebo'],
  ['mazali', 'lazzatlig‘'],
  ['shahar', 'shahr'],
  ['qishloq', 'kent'],
  ['dunyo', 'olam'],
  ['hayot', 'umr'],
  ['bilim', 'ilm'],
  ['sevgi', 'ishq'],
  ['do‘st', 'yor'],
  ['xona', 'hujra'],
  ['baxt', 'saodat'],
  ['yurak', 'ko‘ngul'],
  ['qalb', 'ko‘ngul'],
  ['kirish', 'darvoza'],
  ['lift', 'nardibon'],
];

/** 정확히 단어 단위로 치환되는 16세기 고전 차가타이 핵심 어휘 사전 */
const CLASSICAL_EXACT_WORD_MAP: Record<string, string> = {
  // 대명사·지시사·의문사
  bu: 'ushbu',
  shu: 'ushal',
  u: 'ul',
  ular: 'alar',
  nima: 'ne',
  qanday: 'nechük',
  qachon: 'qachan',
  qayerda: 'qayda',
  qayerga: 'qayg‘a',
  qayerdan: 'qaydin',

  // 부사·접속사·후치사
  hozir: 'emdi',
  juda: 'bag‘oyat',
  'ko‘p': 'bisyor',
  doim: 'hamisha',
  doimo: 'hamisha',
  hali: 'hanuz',
  ertaga: 'tongla',
  ertalab: 'saharda',
  bugun: 'bu kun',
  kecha: 'tün',
  keyin: 'so‘ngra',
  oldin: 'burun',
  avval: 'burun',
  tez: 'filhol',
  tezda: 'filhol',
  albatta: 'muqarrar',
  lekin: 'vale',
  ammo: 'vale',
  biroq: 'velikin',
  bilan: 'birla',
  kabi: 'yanglig‘',
  singari: 'yanglig‘',
  chunki: 'zero',
  agar: 'gar',
  ham: 'dag‘i',
  faqat: 'tanho',
  yana: 'dag‘i',

  // 핵심 명사·형용사
  issiq: 'isig‘',
  sovuq: 'savuq',
  yangi: 'toza',
  eski: 'qadim',
  katta: 'ulug‘',
  kichik: 'xurd',
  yaxshi: 'xo‘b',
  yomon: 'yaman',
  sokin: 'osoyishta',
  tiniq: 'ravshan',
  'yorug‘': 'ravshan',
  non: 'nan',
  suv: 'su',
  pul: 'tanga',
  tong: 'subh',
  tongda: 'subhdamda',
  ong: 'ko‘ngul',
  ongni: 'ko‘ngulni',
  ongim: 'ko‘nglum',
  uy: 'manzil',
  uyga: 'manzilg‘a',
  uyda: 'manzilda',
  uydan: 'manzildin',
  uyim: 'manzilim',
  uyimga: 'manzilimg‘a',
  odam: 'kishi',
  odamlar: 'el-ulus',
  kuchli: 'quvvatlig‘',
  baxtli: 'saodatlig‘',
  aqlli: 'oqil',
  muhim: 'muhim',
  rahmat: 'tashakkur',
  xayr: 'xudo hofiz',

  // 고전 동사·계사
  bor: 'bardur',
  'yo‘q': 'yo‘qtur',
  emas: 'ermes',
  'bo‘ladi': 'bo‘lur',
  qiladi: 'qilur',
  beradi: 'berur',
  oladi: 'olur',
  keladi: 'kelur',
  ketadi: 'ketur',
  boradi: 'borur',
  aytadi: 'aytur',
  biladi: 'bilur',
  'ko‘radi': 'ko‘rur',
  turadi: 'turur',
  yuradi: 'yurur',
  'o‘qiydi': 'o‘qur',
  yozadi: 'bitur',
  yashaydi: 'umr kechirur',
  'yog‘moqda': 'yag‘adur',
  'yog‘yapti': 'yag‘adur',
  'yog‘adi': 'yag‘ar',
  pishgan: 'pishmish',
  kelgan: 'kelmish',
  'bo‘lgan': 'bo‘lmish',
  olgan: 'olmish',
  bergan: 'bermish',
  'ko‘rgan': 'ko‘rmish',
  yozgan: 'bitmish',
};

/** -dan → -din 탈격 변환에서 제외할 고유 어휘 (어간 자체가 -dan으로 끝나는 명사) */
const ABLATIVE_DIN_EXCEPTIONS = new Set([
  'badan', 'maydan', 'maydon', 'chindan', 'handan', 'qasddan', 'to‘satdan', 'birdan', 'darddan',
]);

/** 문장 말미 형용사 술어에 고전 계사 erur(ایرور)를 붙일 대상 어미/어휘 */
const CLASSICAL_PREDICATE_ADJ_SET = new Set([
  'lazzatlig‘', 'xushmaza', 'xo‘b', 'ulug‘', 'ravshan', 'osoyishta', 'saodatlig‘',
  'quvvatlig‘', 'xushro‘y', 'zebo', 'sof', 'isig‘', 'savuq', 'qadim', 'toza', 'muhim', 'oqil',
]);

function hasBackVowel(word: string): boolean {
  const vowels = word.match(/[aoiu‘e]/gi) ?? [];
  const last = vowels[vowels.length - 1]?.toLowerCase() ?? 'a';
  return last === 'a' || last === 'o' || last === 'u';
}

function applyClassicalMorphologyToWord(word: string): { result: string; changed: boolean } {
  const low = word.toLowerCase();

  // 1) 정확 단어 사전 최우선 (1~2글자 고전 대명사 bu→ushbu, u→ul 포함)
  if (CLASSICAL_EXACT_WORD_MAP[low]) {
    const rep = preserveCase(word, CLASSICAL_EXACT_WORD_MAP[low]);
    return { result: rep, changed: rep.toLowerCase() !== low };
  }
  if (low.length <= 2) return { result: word, changed: false };

  let cur = low;
  let changed = false;

  // 2) 어간 교체 (접사 유지 + 모음충돌 방지: 예 jadval+imni → nusxa+mni = nusxamni)
  for (const [modernStem, classicalStem] of CLASSICAL_STEM_MAP) {
    if (cur.startsWith(modernStem)) {
      let rest = cur.slice(modernStem.length);
      if (!rest || /^[a-z‘]+$/.test(rest)) {
        if (/[aeo‘u]$/i.test(classicalStem) && /^i(m|ng|miz|ngiz)/.test(rest)) {
          rest = rest.slice(1);
        }
        cur = classicalStem + rest;
        changed = true;
        break;
      }
    }
  }

  // 3) -dek / -day 비유 어미 → " yanglig‘" (예: nurdek → nur yanglig‘)
  if (/^[a-z‘]{2,}(dek|day)$/.test(cur)) {
    cur = cur.replace(/(dek|day)$/, '') + ' yanglig‘';
    return { result: preserveCase(word, cur), changed: true };
  }

  // 4) 현재진행형 -yapman/-yapti/-moqda → 16세기 -adurmen/-adur (모음 어간 뒤 y 활음 보존: ishlayadur)
  if (/(yapman|yapsan|yapti|yapmiz|yapsiz|yaptilar|moqdaman|moqdasan|moqda|moqdamiz|moqdasiz|moqdalar)$/.test(cur)) {
    cur = cur
      .replace(/([aeiuo])yap(man|san|ti|miz|siz|tilar)$/, '$1y__YAP__$2')
      .replace(/yapman$|moqdaman$/, 'adurmen')
      .replace(/yapsan$|moqdasan$/, 'adursen')
      .replace(/yaptilar$|moqdalar$/, 'adurlar')
      .replace(/yapti$|moqda$/, 'adur')
      .replace(/yapmiz$|moqdamiz$/, 'adurmiz')
      .replace(/yapsiz$|moqdasiz$/, 'adursiz')
      .replace(/__YAP__man$/, 'adurmen')
      .replace(/__YAP__san$/, 'adursen')
      .replace(/__YAP__tilar$/, 'adurlar')
      .replace(/__YAP__ti$/, 'adur')
      .replace(/__YAP__miz$/, 'adurmiz')
      .replace(/__YAP__siz$/, 'adursiz');
    changed = true;
  }
  // 5) 현재-미래 아오리스트 -aman/-adi → 16세기 -urmen/-ur
  else if (cur.length >= 6 && /(aman|asan|amiz|asiz|adilar|adi)$/.test(cur)) {
    cur = cur
      .replace(/aman$/, 'urmen')
      .replace(/asan$/, 'ursen')
      .replace(/adilar$/, 'urlar')
      .replace(/amiz$/, 'urmiz')
      .replace(/asiz$/, 'ursiz')
      .replace(/adi$/, 'ur');
    changed = true;
  }

  // 6) 처격 수식 -dagi → 16세기 -dag‘i
  if (cur.length >= 6 && cur.endsWith('dagi')) {
    cur = cur.slice(0, -4) + 'dag‘i';
    changed = true;
  }

  // 7) 탈격 -dan → 16세기 -din (가장 상징적인 차가타이 문법 표지!)
  if (cur.length >= 5 && cur.endsWith('dan') && !ABLATIVE_DIN_EXCEPTIONS.has(cur)) {
    cur = cur.slice(0, -3) + 'din';
    changed = true;
  }

  // 8) 여격 -ga → 후설모음 어간에서 16세기 -g‘a
  if (cur.length >= 5 && cur.endsWith('ga') && !cur.endsWith('g‘a') && hasBackVowel(cur.slice(0, -2))) {
    cur = cur.slice(0, -2) + 'g‘a';
    changed = true;
  }

  // 9) 형용사 접미사 -li → 16세기 -lig‘
  if (cur.length >= 6 && cur.endsWith('li') && !cur.endsWith('lig‘') && !cur.endsWith('hali')) {
    cur = cur.slice(0, -2) + 'lig‘';
    changed = true;
  }

  // 10) 과거분사 -gan → 16세기 -mish (동사 분사형)
  if (cur.length >= 6 && cur.endsWith('gan')) {
    cur = cur.slice(0, -3) + 'mish';
    changed = true;
  }

  return { result: preserveCase(word, cur), changed };
}

export interface ChagataiClassicalTransformResult {
  modernUzbekLatin: string;
  classicalLatin: string;
  transformedCount: number;
}

/**
 * [V1.05 핵심] 현대 우즈벡어(키릴/라틴) → 16세기 고전 차가타이어(나보이·바부르나마 규범) 변환기
 */
export function transformModernUzbekToClassicalChagatai16c(
  modernUzbekInput: string,
): ChagataiClassicalTransformResult {
  const modernUzbekLatin = normalizeUzbekToLatinForChagatai(modernUzbekInput);
  if (!modernUzbekLatin) {
    return { modernUzbekLatin: '', classicalLatin: '', transformedCount: 0 };
  }

  let working = modernUzbekLatin;
  let transformedCount = 0;

  // 1단계: 다어절 고전 구문 치환
  for (const [pattern, replacement] of CLASSICAL_PHRASE_RULES) {
    working = working.replace(pattern, (match) => {
      transformedCount++;
      return preserveCase(match, replacement);
    });
  }

  // 2단계: 단어별 16세기 어휘 + 문법/어미 변환
  working = working.replace(/[A-Za-z‘’]+/g, (token) => {
    const { result, changed } = applyClassicalMorphologyToWord(token);
    if (changed) transformedCount++;
    return result;
  });

  // 3단계: 문장 말미가 형용사 술어(예: lazzatlig‘, xo‘b, ravshan)로 끝날 때 고전 계사 `erur` 부여
  working = working.replace(/\b([A-Za-z‘]+)([.!?]?)\s*$/, (full, lastWord: string, punct: string) => {
    const lowLast = lastWord.toLowerCase();
    if (CLASSICAL_PREDICATE_ADJ_SET.has(lowLast) || lowLast.endsWith('lig‘')) {
      transformedCount++;
      return `${lastWord} erur${punct}`;
    }
    return full;
  });

  const classicalLatin = working.replace(/\s+/g, ' ').trim();
  return {
    modernUzbekLatin,
    classicalLatin,
    transformedCount,
  };
}

/** 3단계: 16세기 정통 차가타이 페르시아-아랍(이란문자) 고전 정자법 어휘 사전 */
const CLASSICAL_PERSO_ARABIC_LEXICON: Record<string, string> = {
  // 고전 차가타이 핵심 어휘 (아랍·페르시아 원철자 + 16세기 차가타이 정자법)
  emdi: 'ایمدی',
  ushbu: 'اوشبو',
  ushal: 'اوشال',
  ul: 'اول',
  alar: 'آلار',
  va: 'و',
  vale: 'ولی',
  velikin: 'ولیکن',
  birla: 'بیرله',
  bila: 'بیله',
  uchun: 'اوچون',
  'yanglig‘': 'ینگلیغ',
  hamisha: 'همیشه',
  hanuz: 'هنوز',
  'bag‘oyat': 'بغایت',
  bisyor: 'بسیار',
  'dag‘i': 'داغی',
  zero: 'زیرا',
  gar: 'گر',
  hargiz: 'هرگز',
  filhol: 'فی‌الحال',
  muqarrar: 'مقرر',
  tanho: 'تنها',
  erur: 'ایرور',
  ermes: 'ایرمس',
  bardur: 'باردور',
  'yo‘qtur': 'یوقتور',
  bor: 'بار',
  'yo‘q': 'یوق',
  ne: 'نه',
  nechük: 'نیچوک',
  qachan: 'قچان',
  qayda: 'قایدا',
  'qayg‘a': 'قایغه',
  qaydin: 'قایدین',
  men: 'من',
  mening: 'منینگ',
  sen: 'سن',
  siz: 'سیز',
  biz: 'بیز',

  // 16세기 생활·궁정·문학 핵심 명사 및 형용사
  tannurxona: 'تنورخانه',
  'tannurxonadag‘i': 'تنورخانه‌داغی',
  'isig‘': 'ایستیغ',
  garm: 'گرم',
  savuq: 'ساووق',
  nan: 'نان',
  toza: 'تازه',
  pishmish: 'پیشمیش',
  qulcha: 'قولچه',
  qulchalar: 'قولچه‌لار',
  'lazzatlig‘': 'لذت‌لیغ',
  xushmaza: 'خوشمزه',
  darvoza: 'دروازه',
  ostona: 'آستانه',
  qoshida: 'قاشیدا',
  'qoshidag‘i': 'قاشیداغی',
  'ko‘cha': 'کوچه',
  'qirg‘og‘ig‘a': 'قیرغاغیغه',
  'qirg‘og‘ida': 'قیرغاغیدا',
  'yag‘mur': 'یاغمور',
  'yag‘adur': 'یاغادور',
  shurba: 'شوربه',
  osoyishta: 'آسایشته',
  subh: 'صبح',
  subhdamda: 'صبحدمده',
  tongla: 'تانگلا',
  sahar: 'سحر',
  saharda: 'سحرده',
  haqiqat: 'حقیقت',
  ravshan: 'روشن',
  sof: 'صاف',
  nur: 'نور',
  ziyo: 'ضیا',
  'ko‘ngul': 'کونگول',
  'ko‘ngulni': 'کونگولنی',
  'ko‘nglum': 'کونگلوم',
  bedor: 'بیدار',
  qilur: 'قیلور',
  qilurmen: 'قیلورمن',
  attorxona: 'عطارخانه',
  attorxonada: 'عطارخانه‌ده',
  attorxonadin: 'عطارخانه‌دین',
  dorulshifo: 'دارالشفا',
  nusxa: 'نسخه',
  nusxamni: 'نسخه‌منی',
  taftish: 'تفتیش',
  nardibon: 'نردبان',
  hujra: 'حجره',
  'hujramg‘a': 'حجره‌مغه',
  hujrada: 'حجره‌ده',
  manzil: 'منزل',
  manzilim: 'منزلیم',
  'manzilimg‘a': 'منزلیمغه',
  chiqurmen: 'چیقورمن',
  kelurmen: 'کیلورمن',
  keturmen: 'کیتورمن',
  borurmen: 'بارورمن',
  olurmen: 'آلورمن',
  berurmen: 'بیرورمن',
  'bo‘lur': 'بولور',
  kelur: 'کیلور',
  ketur: 'کیتور',
  aytur: 'آیتور',
  bilur: 'بیلور',
  'ko‘rur': 'کورور',
  'xo‘b': 'خوب',
  'ulug‘': 'اولوغ',
  xurd: 'خرد',
  'xushro‘y': 'خوشروی',
  zebo: 'زیبا',
  saodat: 'سعادت',
  'saodatlig‘': 'سعادت‌لیغ',
  'quvvatlig‘': 'قوت‌لیغ',
  ilm: 'علم',
  ishq: 'عشق',
  umr: 'عمر',
  olam: 'عالم',
  jahon: 'جهان',
  vaqt: 'وقت',
  zamon: 'زمان',
  amal: 'عمل',
  shahr: 'شهر',
  kent: 'کند',
  tabib: 'طبیب',
  madrasa: 'مدرسه',
  mudarris: 'مدرس',
  tolib: 'طالب',
  shogird: 'شاگرد',
  sulton: 'سلطان',
  amir: 'امیر',
  mamlakat: 'مملکت',
  lashkar: 'لشکر',
  karvonsaroy: 'کاروانسرای',
  karvon: 'کاروان',
  aroba: 'عرابه',
  tanga: 'تنگه',
  maktub: 'مکتوب',
  daftar: 'دفتر',
  xabar: 'خبر',
  yor: 'یار',
  kishi: 'کیشی',
  su: 'سو',
  tashakkur: 'تشکر',
  salom: 'سلام',
  marhabo: 'مرحبا',
  xudo: 'خدا',
  hofiz: 'حافظ',
  sevurmen: 'سیوورمن',
  sevur: 'سیوور',
  tilarmen: 'تیلارمن',
  andisha: 'اندیشه',
  qadim: 'قدیم',
  oqil: 'عاقل',
  muhim: 'مهم',
};

function transliterateSingleChagataiWord(word: string): string {
  const low = word.toLowerCase();
  if (CLASSICAL_PERSO_ARABIC_LEXICON[low]) {
    return CLASSICAL_PERSO_ARABIC_LEXICON[low];
  }

  // 고전 접사 분리 후 어간 사전 조회 (-dag‘i, -din, -g‘a, -lig‘, -lar, -ni, -da, -mish, -adur, -urmen, -ur)
  const suffixPairs: ReadonlyArray<[string, string]> = [
    ['dag‘i', 'داغی'],
    ['lig‘', 'لیغ'],
    ['adurmen', 'ادورمن'],
    ['adursen', 'ادورسن'],
    ['adurlar', 'ادورلار'],
    ['adur', 'ادور'],
    ['urmen', 'ورمن'],
    ['ursen', 'ورسن'],
    ['urlar', 'ورلار'],
    ['mish', 'میش'],
    ['lar', 'لار'],
    ['din', 'دین'],
    ['g‘a', 'غه'],
    ['ni', 'نی'],
    ['da', 'ده'],
  ];
  for (const [latSuf, arSuf] of suffixPairs) {
    if (low.length > latSuf.length + 2 && low.endsWith(latSuf)) {
      const stem = low.slice(0, -latSuf.length);
      if (CLASSICAL_PERSO_ARABIC_LEXICON[stem]) {
        return `${CLASSICAL_PERSO_ARABIC_LEXICON[stem]}${arSuf}`;
      }
    }
  }

  // 일반 어휘의 16세기 차가타이 이란문자(페르시아-아랍) 정자법 변환
  const s = low
    .replace(/o['‘’ʻʼ`´]/g, '\uE001') // o‘ -> و (어두 او)
    .replace(/g['‘’ʻʼ`´]/g, 'غ') // g‘ -> غ
    .replace(/sh/g, 'ش')
    .replace(/ch/g, 'چ')
    .replace(/ng/g, 'نگ')
    .replace(/zh/g, 'ژ')
    .replace(/ts/g, 'تس');

  const charMap: Record<string, string> = {
    a: 'ا',
    b: 'ب',
    d: 'د',
    e: 'ی',
    f: 'ف',
    g: 'گ',
    h: 'ه',
    i: 'ی',
    j: 'ج',
    k: 'ک',
    l: 'ل',
    m: 'م',
    n: 'ن',
    o: 'ا',
    p: 'پ',
    q: 'ق',
    r: 'ر',
    s: 'س',
    t: 'ت',
    u: 'و',
    ü: 'و',
    v: 'و',
    x: 'خ',
    y: 'ی',
    z: 'ز',
    'ʼ': 'ع',
    "'": 'ع',
    'ʻ': 'ع',
    '‘': 'ع',
  };

  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const isWordStart = i === 0;
    const isWordEnd = i === s.length - 1;
    if (ch === '\uE001') {
      out += isWordStart ? 'او' : 'و';
    } else if (isWordStart && (ch === 'u' || ch === 'ü' || ch === 'o')) {
      out += 'او';
    } else if (isWordStart && (ch === 'i' || ch === 'e')) {
      out += 'ای';
    } else if (isWordStart && ch === 'a') {
      out += 'آ';
    } else if (isWordEnd && (ch === 'a' || ch === 'e')) {
      // 16세기 차가타이 어말 모음 -a/-e는 정통 하(ه) 표기 (예: بیرله, کوچه, حجره‌)
      out += 'ه';
    } else if (charMap[ch]) {
      out += charMap[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * 16세기 고전 차가타이 라틴 전사문 → 16세기 정통 이란문자(페르시아-아랍 RTL) 변환
 */
export function mapClassicalChagataiToPersoArabic(classicalLatinText: string): string {
  if (!classicalLatinText || !classicalLatinText.trim()) return '';
  const trimmed = decodeHtmlEntities(classicalLatinText).trim();
  if (PERSO_ARABIC_RE.test(trimmed) && !/[A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ]/.test(trimmed)) {
    return trimmed;
  }

  return trimmed
    .replace(/[A-Za-züÜ‘’ʻʼ']+/g, (tok) => transliterateSingleChagataiWord(tok))
    .replace(/,/g, '،')
    .replace(/\?/g, '؟')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * [하위 호환 + V1.05 업그레이드] 우즈벡어 입력 → 16세기 고전 차가타이 이란문자 변환기
 */
export function mapUzbekToChagataiPersoArabic(uzbekText: string): string {
  if (!uzbekText || !uzbekText.trim()) return '';
  const trimmed = decodeHtmlEntities(uzbekText).trim();
  if (PERSO_ARABIC_RE.test(trimmed) && !/[A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ]/.test(trimmed)) {
    return trimmed;
  }
  const { classicalLatin } = transformModernUzbekToClassicalChagatai16c(trimmed);
  return mapClassicalChagataiToPersoArabic(classicalLatin);
}

export interface ChagataiPersoArabicPacket {
  displayText: string;
  uzbekLatinSource: string;
  classicalLatinReading: string;
  edgeTtsInputText: string;
  safeFallbackP2gText: string;
  ipaHint: string;
  transformedCount: number;
}

/**
 * 차가타이어 슬롯(G34 / N11) 통합 패킷 빌더:
 * - 현대 우즈벡어(B24)는 현대식 그대로 유지하되, 차가타이어(N11)는 16세기 고전 차가타이 어휘·문법으로 독립 재구축!
 * - Display: 16세기 정통 이란문자(페르시아-아랍 RTL) 차가타이어
 * - Reading & Speech: 16세기 고전 차가타이 라틴 전사문 (uz-UZ-SardorNeural 0.90x 고전 낭독)
 */
export function buildChagataiPersoArabicPacket(uzbekSourceText: string): ChagataiPersoArabicPacket {
  const trimmed = decodeHtmlEntities(uzbekSourceText || '').trim();
  const { modernUzbekLatin, classicalLatin, transformedCount } =
    transformModernUzbekToClassicalChagatai16c(trimmed);
  const displayText = mapClassicalChagataiToPersoArabic(classicalLatin || modernUzbekLatin);
  const ttsReading = (classicalLatin || modernUzbekLatin || displayText)
    .replace(/ü/gi, 'u'); // uz-UZ TTS 안전 발음 보정

  return {
    displayText,
    uzbekLatinSource: classicalLatin || modernUzbekLatin,
    classicalLatinReading: classicalLatin || modernUzbekLatin,
    edgeTtsInputText: ttsReading,
    safeFallbackP2gText: ttsReading,
    ipaHint:
      '[16c Chagatai · چاغاتای · Navāʼī/Bāburnāma 규범 · -din/-dag‘i/-lig‘/-mish/-adur/erur · uz-UZ 0.90x]',
    transformedCount,
  };
}
