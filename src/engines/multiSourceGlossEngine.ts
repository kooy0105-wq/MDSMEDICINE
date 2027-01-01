// MDSMEDICINE · 쥐룡기어 V1.02 — 다중 소스 문법시각화 Row 2 뜻풀이 엔진
// 1) 영어 피벗 카드 Row 2 (en -> ko): 1순위 영한사전(EN_KO_DICTIONARY_CORE) → 2순위 Google Translate GTX 1회 배치(\n) + MyMemory 폴백
// 2) 대상 블록 카드 Row 2 (25블록 언어·사투리 -> en): 1순위 Reverso Context 문맥·사투리 사전(REVERSO_CONTEXT_GLOSS_DB) → 2순위 GTX 1회 배치(\n) + MyMemory 폴백
// 3) 한국어 카드 Row 2 (ko -> zh-CN): 1순위 캐시 → 2순위 GTX 1회 배치(\n) + MyMemory 폴백
// 4) Self-Echo(자가복사) 0% 차단

import {
  cleanPunctuation,
  fetchBatchTokenGlosses,
  getCachedBatchTokenGloss,
  setCachedBatchTokenGloss,
} from './batchTokenGlossApi';
import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';

// ── 1-A. 영한사전 핵심 코어 (English Tab Row 2 전용 0ms 매칭) ─────────────────
export const EN_KO_DICTIONARY_CORE: Record<string, string> = {
  // 기본·일상·음식·동사
  right: '바로',
  now: '지금',
  warm: '따뜻한',
  bread: '빵',
  fresh: '신선한',
  freshly: '갓',
  baked: '구운',
  donuts: '도넛',
  donut: '도넛',
  doughnuts: '도넛',
  doughnut: '도넛',
  bakery: '빵집',
  taste: '맛이 나다',
  tastes: '맛이 나다',
  really: '정말',
  good: '좋은/맛있는',
  lovely: '아주 좋은',
  brilliant: '훌륭한',
  quite: '꽤/상당히',
  proper: '제대로 된',
  delicious: '맛있는',
  tasty: '맛있는',
  yummy: '맛있는',
  awesome: '멋진/훌륭한',
  great: '훌륭한',
  food: '음식',
  dish: '요리/음식',
  meal: '식사',
  most: '가장',
  more: '더',
  best: '최고의',
  very: '매우',
  super: '엄청',
  quiet: '고요한',
  morning: '아침',
  tomorrow: '내일',
  today: '오늘',
  yesterday: '어제',
  truth: '진실',
  always: '언제나',
  never: '결코',
  awakens: '깨우다',
  awaken: '깨우다',
  wakes: '깨우다',
  wake: '깨우다',
  mind: '마음',
  like: '~처럼/좋아하다',
  love: '사랑하다/아주 좋아하다',
  clear: '맑은',
  light: '빛',
  rain: '비',
  falling: '내리고 있다',
  curb: '연석',
  kerb: '연석',
  outside: '바깥/앞',
  entrance: '현관',
  yet: '하지만',
  borscht: '보르시치',
  still: '아직/여전히',
  remain: '남아 있다',
  remains: '남아 있다',
  eat: '먹다',
  eats: '먹다',
  eating: '먹는 것',
  ate: '먹었다',
  enjoy: '즐기다',
  enjoys: '즐긴다',
  enjoying: '즐기는',
  drink: '마시다',
  drinking: '마시는',
  buy: '사다',
  buying: '사는',
  check: '확인하다',
  take: '타다/가져가다',
  schedule: '일정',
  pharmacy: '약국',
  chemist: '약국(UK)',
  coffee: '커피',
  tea: '차',
  water: '물',
  miso: '미소된장',
  cheonggukjang: '청국장',
  kimchi: '김치',
  japanese: '일본인',
  korean: '한국인',
  koreans: '한국인들은',
  people: '사람들',
  often: '자주',
  catch: '잡다',
  grab: '잡다',
  fake: '가짜',
  fraud: '사기/가짜',
  scammer: '사기꾼',
  supermarket: '슈퍼마켓',
  sale: '세일',
  color: '색깔',
  colour: '색깔',
  flavor: '풍미',
  flavour: '풍미',
  favorite: '가장 좋아하는',
  favourite: '가장 좋아하는',
  center: '중심',
  centre: '중심',
  theater: '극장',
  theatre: '극장',
  neighborhood: '동네',
  neighbourhood: '동네',
  apartment: '아파트',
  flat: '플랫(아파트)',
  elevator: '엘리베이터',
  lift: '승강기(엘리베이터)',
  truck: '트럭',
  lorry: '트럭(UK)',
  fries: '감자튀김',
  chips: '감자튀김(UK)',
  cookies: '쿠키',
  biscuits: '비스킷(UK)',
  trash: '쓰레기',
  garbage: '쓰레기',
  rubbish: '쓰레기(UK)',
  line: '줄',
  queue: '줄(UK)',
  mate: '친구',
  friend: '친구',
  is: '~이다',
  are: '~이다',
  am: '~이다',
  was: '~였다',
  were: '~였다',
  the: '그',
  a: '하나의',
  an: '하나의',
  this: '이',
  that: '그',
  these: '이것들',
  those: '저것들',
  my: '나의',
  your: '너의',
  our: '우리의',
  their: '그들의',
  i: '나는',
  you: '너는',
  we: '우리는',
  they: '그들은',
  he: '그는',
  she: '그녀는',
  it: '그것은',
  in: '~안에',
  on: '~위에',
  at: '~에서',
  to: '~로/위해',
  and: '그리고/와',
  but: '하지만',
  or: '또는',
  so: '그래서',
  for: '~위해',
  with: '~와 함께',
  of: '~의',
  from: '~로부터',
  about: '~에 대해',
  how: '어떻게',
  what: '무엇을',
  why: '왜',
  when: '언제',
  where: '어디서',
  who: '누가',
  can: '~할 수 있다',
  not: '~않다',
  no: '아니오',
  eh: '그렇지?',
  real: '진짜',
  beauty: '최고/진품',
};

// ── 1-B. Reverso Context 스타일 방언·다국어 → 영어 문맥 사전 (Block Tab Row 2) ─
// 사투리 특유의 표현이나 관용구를 Google Translate가 놓칠 때 Reverso 문맥 뜻으로 정확히 보정!
export const REVERSO_CONTEXT_GLOSS_DB: Record<string, Record<string, string>> = {
  // 핀란드 표준 + 페래포흐욜라 사투리
  fi: {
    juuri: 'right',
    nyt: 'now',
    lämmin: 'warm',
    lämmintä: 'warm',
    leipä: 'bread',
    leipää: 'bread',
    tuoreet: 'fresh',
    tuareet: 'fresh',
    munkit: 'donuts',
    tässä: 'in this',
    täsä: 'in this',
    leipomossa: 'at bakery',
    leipomosa: 'at bakery',
    maistuvat: 'taste',
    maistuu: 'taste',
    todella: 'really',
    toella: 'really',
    hyviltä: 'good',
    hyvältä: 'good',
    on: 'is',
    ja: 'and',
    mutta: 'yet/but',
    herkullisinta: 'most delicious',
    herkullista: 'delicious',
    ruokaa: 'food',
    ruoka: 'food',
    syövät: 'eat',
    syö: 'eats',
    mielellään: 'enjoy/gladly',
    japonalaiset: 'Japanese',
    japanilaiset: 'Japanese',
    sisäänkäynnin: 'entrance',
    sisähäkäynnin: 'entrance',
    edessä: 'outside/front',
    eessä: 'outside/front',
    reunakivelle: 'on curb',
    sataa: 'falling',
    vettä: 'rain',
    borssia: 'borscht',
    vielä: 'still',
    jäljellä: 'remain',
    hiljaisena: 'quiet',
    hilijasena: 'quiet',
    aamuna: 'morning',
    totuus: 'truth',
    herättää: 'awakens',
    mielen: 'mind',
    aina: 'always',
    kuin: 'like',
    ko: 'like',
    kirkas: 'clear',
    valo: 'light',
  },
  // 폴란드 표준 + 비엘코폴스카 + 구랄 사투리
  pl: {
    teraz: 'now',
    tera: 'now',
    teroz: 'now',
    tej: 'hey (Poznań)',
    w: 'in/at',
    piekarni: 'bakery',
    wszystko: 'everything',
    wszytko: 'everything',
    syćko: 'everything',
    jest: 'is',
    je: 'is',
    to: 'is/it is',
    bardzo: 'very',
    fest: 'really/very',
    barz: 'very',
    smaczne: 'delicious',
    smacne: 'delicious',
    pyszne: 'delicious',
    pysne: 'delicious',
    najsmaczniejsze: 'most delicious',
    najbardziej: 'most',
    danie: 'dish/food',
    jedzenie: 'food',
    ciepły: 'warm',
    cieplutki: 'nice & warm',
    chleb: 'bread',
    chlyb: 'bread',
    świeże: 'fresh',
    świeżutkie: 'very fresh',
    świeze: 'fresh',
    pączki: 'donuts',
    poncki: 'donuts',
    lubią: 'enjoy/like',
    lubiom: 'enjoy/like',
    jeść: 'to eat',
    i: 'and',
    ale: 'yet/but',
    przed: 'outside/before',
    wejściem: 'entrance',
    krawężnik: 'curb',
    krawenznik: 'curb',
    pada: 'falling',
    deszcz: 'rain',
    desc: 'rain',
    wciąż: 'still',
    jeszcze: 'still',
    został: 'remain',
    barszcz: 'borscht',
    barsc: 'borscht',
    prawda: 'truth',
    prowda: 'truth',
    zawsze: 'always',
    zawse: 'always',
    budzi: 'awakens',
    umysł: 'mind',
    światło: 'light',
  },
  // 러시아 표준 + 상트페테르부르크 사투리
  ru: {
    сейчас: 'now',
    нынче: 'nowadays/now',
    в: 'in/at',
    с: 'with',
    со: 'with',
    к: 'to/toward',
    этой: 'this',
    булочной: 'bakery',
    тёплый: 'warm',
    тёплая: 'warm',
    батон: 'bread loaf',
    булка: 'white bread',
    свежие: 'fresh',
    пончики: 'donuts',
    пышки: 'SPb donuts',
    очень: 'very',
    весьма: 'quite/very',
    вкусные: 'delicious',
    вкусное: 'delicious',
    вкусная: 'delicious',
    самое: 'the most',
    самая: 'the most',
    блюдо: 'dish/food',
    еда: 'food',
    это: 'is/this is',
    парадной: 'entrance',
    подъезда: 'entrance',
    поребрик: 'curb',
    бордюр: 'curb',
    дождь: 'rain',
    идёт: 'falling',
    борщ: 'borscht',
    ещё: 'still',
    остались: 'remain',
    любят: 'enjoy/love',
    любит: 'enjoys/loves',
    есть: 'to eat',
    японцы: 'Japanese',
    истина: 'truth',
    всегда: 'always',
    пробуждает: 'awakens',
    разум: 'mind',
    чистый: 'clear',
    свет: 'light',
  },
  // 독일 표준 + 북독일 저지 방언
  de: {
    moin: 'hello (North DE)',
    jüst: 'right',
    nu: 'now',
    gerade: 'right',
    jetzt: 'now',
    smeckt: 'taste',
    schmecken: 'taste',
    dat: 'the/that',
    broot: 'bread',
    brot: 'bread',
    warme: 'warm',
    warmes: 'warm',
    frischen: 'fresh',
    berliner: 'donuts',
    un: 'and',
    und: 'and',
    de: 'the',
    die: 'the',
    disse: 'this',
    dieser: 'this',
    bäckeree: 'bakery',
    bäckerei: 'bakery',
    bannig: 'really/very',
    sehr: 'very',
    good: 'good',
    gut: 'good',
    ist: 'is',
    das: 'the',
    leckerste: 'most delicious',
    lecker: 'delicious',
    gericht: 'dish/food',
    essen: 'eat',
    gerne: 'enjoy/gladly',
    gern: 'enjoy/gladly',
    ingang: 'entrance',
    eingang: 'entrance',
    bordsteen: 'curb',
    bordstein: 'curb',
    regen: 'rain',
    fallt: 'falling',
    fällt: 'falling',
    ober: 'yet/but',
    aber: 'yet/but',
    noch: 'still',
    jümmers: 'always',
    immer: 'always',
    wahrheit: 'truth',
    geist: 'mind',
    klaar: 'clear',
    klares: 'clear',
    licht: 'light',
  },
  // 아랍 표준 + 모로코 + 알제리 (비모음 정규화 키로 매칭)
  ar: {
    الان: 'now',
    الآن: 'now',
    دابا: 'now',
    دوك: 'now',
    بزاف: 'very/a lot',
    جدا: 'really/very',
    بنين: 'delicious',
    لذيذ: 'delicious',
    الخبز: 'bread',
    خبز: 'bread',
    الدافئ: 'warm',
    دافئ: 'warm',
    السخون: 'warm',
    والسفنج: 'and donuts',
    والكعك: 'and donuts',
    الطازج: 'fresh',
    الجديد: 'fresh',
    الكوشة: 'bakery',
    المخبزة: 'bakery',
    المخبز: 'bakery',
    هو: 'is',
    هي: 'is',
    راه: 'is',
    راهي: 'is',
    ألذ: 'most delicious',
    الذ: 'most delicious',
    أبن: 'most delicious',
    ابن: 'most delicious',
    طعام: 'food',
    الطعام: 'food',
    ماكلة: 'food',
    الماكلة: 'food',
    ماكلا: 'food',
    الماكلا: 'food',
    يستمتع: 'enjoys',
    يحب: 'likes/enjoys',
    بتناول: 'eating',
    تناول: 'eating',
    المطر: 'rain',
    الشتا: 'rain',
    ينزل: 'falling',
    الرصيف: 'curb',
    المدخل: 'entrance',
    الحقيقة: 'truth',
    العقل: 'mind',
    زوين: 'nice/good',
    مزيان: 'good',
    شباب: 'nice/good',
    مليح: 'good',
  },
  // 프랑스어
  fr: {
    le: 'the',
    la: 'the',
    les: 'the',
    est: 'is',
    sont: 'are',
    plus: 'most',
    savoureux: 'delicious',
    délicieux: 'delicious',
    délicieuse: 'delicious',
    plat: 'dish/food',
    nourriture: 'food',
    mais: 'but',
    aiment: 'enjoy',
    manger: 'to eat',
    pain: 'bread',
    chaud: 'warm',
    beignets: 'donuts',
    frais: 'fresh',
    boulangerie: 'bakery',
    vraiment: 'really',
    pluie: 'rain',
    tombe: 'falling',
    trottoir: 'curb',
    entrée: 'entrance',
    vérité: 'truth',
    toujours: 'always',
    éveille: 'awakens',
    esprit: 'mind',
    lumière: 'light',
    claire: 'clear',
  },
  // 스페인어 (카스티야 + 콜롬비아 + 아르헨티나)
  es: {
    el: 'the',
    la: 'the',
    los: 'the',
    las: 'the',
    es: 'is',
    están: 'are',
    más: 'most',
    mas: 'most',
    delicioso: 'delicious',
    deliciosa: 'delicious',
    deliciosísimos: 'most delicious',
    buenísimas: 'really good',
    plato: 'dish/food',
    comida: 'food',
    ahorita: 'right now',
    ahora: 'now',
    mismo: 'right',
    vea: 'look',
    pan: 'bread',
    caliente: 'warm',
    calentico: 'warm',
    calentito: 'warm',
    buñuelos: 'donuts',
    rosquillas: 'donuts',
    che: 'hey',
    facturas: 'pastries/donuts',
    re: 'really/super',
    ricas: 'delicious',
    bárbaras: 'awesome',
    panadería: 'bakery',
    gusta: 'enjoy/like',
    comer: 'to eat',
    lloviendo: 'falling rain',
    bordillo: 'curb',
    andén: 'curb',
    cordón: 'curb',
    entrada: 'entrance',
    todavía: 'still',
    aún: 'still',
    quedan: 'remain',
    verdad: 'truth',
    siempre: 'always',
    despierta: 'awakens',
    mente: 'mind',
    luz: 'light',
    clara: 'clear',
    clarita: 'clear',
  },
  // 브라질 포르투갈어
  pt: {
    o: 'the',
    a: 'the',
    os: 'the',
    as: 'the',
    é: 'is',
    estão: 'are',
    mais: 'most/more',
    mas: 'but',
    saboroso: 'delicious',
    delicioso: 'delicious',
    deliciosos: 'delicious',
    deliciosa: 'delicious',
    prato: 'dish/food',
    comida: 'food',
    pão: 'bread',
    quentinho: 'warm',
    sonhos: 'donuts',
    fresquinhos: 'fresh',
    padaria: 'bakery',
    gostam: 'enjoy/like',
    comer: 'to eat',
    agora: 'now',
    chovendo: 'raining',
    calçada: 'curb',
    entrada: 'entrance',
    ainda: 'still',
    verdade: 'truth',
    sempre: 'always',
    desperta: 'awakens',
    mente: 'mind',
    luz: 'light',
    clara: 'clear',
  },
  // 우즈벡어 (키릴)
  uz: {
    ҳозир: 'now',
    энг: 'most',
    мазали: 'delicious',
    таом: 'food',
    таомдир: 'is food',
    нон: 'bread',
    иссиқ: 'warm',
    янги: 'fresh',
    пишган: 'baked',
    пончиклар: 'donuts',
    новвойхонадаги: 'at bakery',
    жуда: 'very',
    ёмғир: 'rain',
    ёғмоқда: 'falling',
    ҳақиқат: 'truth',
    онгни: 'mind',
    уйғотади: 'awakens',
    истеъмол: 'consumption/eat',
    қилишни: 'eating/doing',
    яхши: 'good',
    кўрадилар: 'enjoy',
    сокин: 'quiet',
  },
  // 카자흐어 (키릴)
  kk: {
    дәл: 'right',
    қазір: 'now',
    ең: 'most',
    дәмді: 'delicious',
    тағам: 'food',
    нан: 'bread',
    жылы: 'warm',
    жаңа: 'fresh',
    піскен: 'baked',
    бауырсақтар: 'donuts',
    наубайханадағы: 'at bakery',
    өте: 'really/very',
    жаңбыр: 'rain',
    жауып: 'falling',
    жиектасқа: 'on curb',
    кіреберіс: 'entrance',
    әлі: 'still',
    бар: 'remain',
    шындық: 'truth',
    әрқашан: 'always',
    сананы: 'mind',
    оятады: 'awakens',
    жеуді: 'eating',
    ұнатады: 'enjoy/like',
  },
  // 산스크리트어 (B16)
  sa: {
    अधुना: 'now',
    उष्णा: 'warm',
    रोटिका: 'bread',
    नवं: 'fresh',
    मोदकं: 'donuts',
    आपणे: 'at bakery',
    अतीव: 'very',
    स्वादु: 'delicious',
    अस्ति: 'is',
    खाद्यम्: 'food/dish',
    खाद्यं: 'food/dish',
    भोजनम्: 'food/dish',
    भोजनं: 'food/dish',
    स्वादिष्टम्: 'most delicious',
    स्वादिष्टं: 'most delicious',
    सर्वाधिकम्: 'most',
    सर्वाधिकं: 'most',
    सत्यं: 'truth',
    प्रबोधयति: 'awakens',
    मनः: 'mind',
  },
  // 라틴어 (B18)
  la: {
    nunc: 'now',
    pistorio: 'at bakery',
    panis: 'bread',
    calidus: 'warm',
    crustula: 'donuts',
    recentia: 'fresh',
    valde: 'very',
    dulcia: 'delicious',
    sunt: 'are',
    est: 'is',
    cibus: 'food',
    pluvia: 'rain',
    cadit: 'falling',
    ianuam: 'entrance',
    adhuc: 'still',
    manent: 'remain',
    veritas: 'truth',
    semper: 'always',
    mentem: 'mind',
    lux: 'light',
    clara: 'clear',
    excitat: 'awakens',
    libenter: 'enjoy/gladly',
    edunt: 'eat',
  },
  // 벵골어 (B17)
  bn: {
    গরম: 'warm',
    রুটি: 'bread',
    তাজা: 'fresh',
    ডোনাট: 'donuts',
    বেকারির: 'at bakery',
    সুস্বাদু: 'delicious',
    খাবার: 'food',
    খুব: 'very',
    সত্যিই: 'really',
    বৃষ্টি: 'rain',
    সত্য: 'truth',
    মনকে: 'mind',
    খেতে: 'to eat',
    ভালোবাসে: 'love/enjoy',
    পছন্দ: 'like/enjoy',
  },
  // 라트비아어 (N48) & 네덜란드어 (N37/N38/N39/FY) 오역 차단 핵심어
  lv: {
    ar: 'with',
    pie: 'by/at',
    un: 'and',
    bet: 'but',
    ir: 'is',
    par: 'about',
  },
  nl: {
    over: 'about',
    en: 'and',
    maar: 'but',
    met: 'with',
    bij: 'by/at',
    aan: 'at/by',
    het: 'the',
    de: 'the',
    is: 'is',
  },
};

const glossBatchCache = new Map<string, string[]>();

function stripArabicDiacritics(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670]/g, '');
}

/**
 * 0ms 동기 조회: 영어 피벗 Row 2 (영어 → 한국어) 영한사전 코어 조회
 */
export function lookupEnKoDictionaryCore(rawWord: string): string | null {
  const clean = cleanPunctuation(rawWord).toLowerCase();
  if (!clean) return null;
  return EN_KO_DICTIONARY_CORE[clean] ?? null;
}

/**
 * 0ms 동기 조회: 대상 블록 Row 2 (25블록 언어·사투리 → 영어) Reverso Context 문맥 사전 조회
 */
export function lookupReversoContextGloss(
  rawWord: string,
  sourceLang: string,
): string | null {
  const clean = cleanPunctuation(rawWord);
  if (!clean) return null;
  const low = clean.toLowerCase();
  const lookupKey = sourceLang === 'ar' ? stripArabicDiacritics(clean) : low;
  const db = REVERSO_CONTEXT_GLOSS_DB[sourceLang];
  if (!db) return null;
  return db[lookupKey] ?? db[low] ?? null;
}

async function fetchMyMemorySingleFallback(
  word: string,
  sourceLang: string,
  targetLang: 'ko' | 'en' | 'zh-CN',
): Promise<string | null> {
  const sl = sourceLang === 'auto' ? 'en' : sourceLang;
  if (!word || sl === targetLang) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      word,
    )}&langpair=${encodeURIComponent(sl)}|${encodeURIComponent(targetLang)}`;
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      responseData?: { translatedText?: string };
    };
    const translated = decodeHtmlEntities(data.responseData?.translatedText ?? '').trim();
    if (
      !translated ||
      /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR|PLEASE SELECT TWO DISTINCT/i.test(
        translated,
      )
    ) {
      return null;
    }
    if (translated.toLowerCase() === word.toLowerCase()) return null;
    return translated;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 다중 소스 Row 2 배치 뜻풀이 엔진:
 * 1순위: EN→KO 영한사전 코어(`EN_KO_DICTIONARY_CORE`) / Block→EN Reverso 문맥·사투리 사전(`REVERSO_CONTEXT_GLOSS_DB`) / 메모리 캐시 (0ms)
 * 2순위: 미매칭 단어만 모아 Google Translate GTX 1회 배치(`\n`) 번역 (`fetchBatchTokenGlosses`)
 * 3순위: GTX에서도 Self-Echo로 남은 소수 단어에 대해 MyMemory API 폴백 보강
 */
export async function resolveMultiSourceRow2Glosses(params: {
  tokens: string[];
  sourceLang: string;
  targetLang: 'ko' | 'en' | 'zh-CN';
}): Promise<string[]> {
  const { tokens, sourceLang, targetLang } = params;
  if (!tokens.length) return [];

  const cleanedTokens = tokens.map((raw) => cleanPunctuation(raw));
  const cacheKey = `${sourceLang}|${targetLang}|${cleanedTokens.join('\n')}`;
  const hit = glossBatchCache.get(cacheKey);
  if (hit && hit.length === tokens.length) return hit;

  const results: Array<string | null> = cleanedTokens.map((clean) => {
    if (!clean) return '';

    // 1순위-A: 영한사전 코어 (EN → KO)
    if (sourceLang === 'en' && targetLang === 'ko') {
      const enKoHit = lookupEnKoDictionaryCore(clean);
      if (enKoHit) return enKoHit;
    }

    // 1순위-B: Reverso Context 방언·다국어 문맥 사전 (Block → EN)
    if (targetLang === 'en') {
      const reversoHit = lookupReversoContextGloss(clean, sourceLang);
      if (reversoHit) return reversoHit;
    }

    // 1순위-C: 기존 배치 번역 캐시 히트
    const cached = getCachedBatchTokenGloss(clean, sourceLang, targetLang);
    if (cached && cached.toLowerCase() !== clean.toLowerCase()) {
      return cached;
    }

    return null;
  });

  // 2순위: 사전에 없는 미해결 단어만 모아 Google GTX 1회 배치(`\n`) 번역
  const missingIndices: number[] = [];
  const missingWords: string[] = [];
  results.forEach((val, idx) => {
    if (val === null && cleanedTokens[idx]) {
      missingIndices.push(idx);
      missingWords.push(cleanedTokens[idx]);
    }
  });

  if (missingWords.length > 0 && sourceLang !== targetLang) {
    try {
      const batchTranslated = await fetchBatchTokenGlosses(
        missingWords,
        sourceLang,
        targetLang,
      );
      missingIndices.forEach((origIdx, i) => {
        const translated = (batchTranslated[i] ?? '').trim();
        const origWord = missingWords[i];
        const isEcho =
          !translated ||
          translated.toLowerCase() === origWord.toLowerCase() ||
          (targetLang === 'zh-CN' && /[가-힣]/.test(translated)) ||
          (targetLang === 'ko' && !/[가-힣]/.test(translated) && /^[a-z0-9\s'-]+$/i.test(translated));
        if (!isEcho) {
          results[origIdx] = translated;
          setCachedBatchTokenGloss(origWord, sourceLang, targetLang, translated);
        }
      });
    } catch {
      // fall through to MyMemory fallback
    }

    // 3순위 폴백: GTX 배치에서도 Self-Echo로 남은 소수 단어만 MyMemory 폴백 시도
    const stillMissing = missingIndices.filter((origIdx) => results[origIdx] === null);
    if (stillMissing.length > 0 && stillMissing.length <= 8) {
      await Promise.allSettled(
        stillMissing.map(async (origIdx) => {
          const origWord = cleanedTokens[origIdx];
          const mm = await fetchMyMemorySingleFallback(origWord, sourceLang, targetLang);
          if (mm) {
            const isValid =
              (targetLang !== 'zh-CN' || !/[가-힣]/.test(mm)) &&
              (targetLang !== 'ko' || /[가-힣]/.test(mm));
            if (isValid) {
              results[origIdx] = mm;
              setCachedBatchTokenGloss(origWord, sourceLang, targetLang, mm);
            }
          }
        }),
      );
    }
  }

  const finalArr = results.map((val, idx) => {
    const resolved = (val ?? '').trim();
    if (resolved) {
      setCachedBatchTokenGloss(cleanedTokens[idx], sourceLang, targetLang, resolved);
      return resolved;
    }
    return cleanedTokens[idx] || tokens[idx];
  });

  // Only cache permanently when all tokens resolved without self-echo
  const allResolved = results.every((v) => v !== null);
  if (allResolved) {
    glossBatchCache.set(cacheKey, finalArr);
  }
  return finalArr;
}
