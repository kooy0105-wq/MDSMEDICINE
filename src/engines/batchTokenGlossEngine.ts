// 제1보호층 (Layer 1): 인덱스(Index) 순번 매칭 전면 폐기 & 단어별 실제 뜻풀이 병렬 매핑 엔진
// 1) 언어별 네임스페이스 사전(LANG_SCOPED_DICT[lang]) + 공용 다국어 사전(INSTANT_MULTILINGUAL_WORD_GLOSS) 0ms 즉시 매칭
// 2) 사전에 없는 자유입력 단어는 줄바꿈(\n) 1회 배치 API(batchTokenGlossApi) + 메모리 캐싱

import { getCachedBatchTokenGloss } from './batchTokenGlossApi';
import { decodeHtmlEntities } from '../utils/htmlEntityDecoder';

export interface InstantWordGlossEntry {
  ko: string;
  en: string;
  zh: string;
  roleId:
    | 'SUBJ'
    | 'VERB'
    | 'OBJ'
    | 'ADJ'
    | 'ADV'
    | 'PREP'
    | 'CONJ'
    | 'PRON'
    | 'DET'
    | 'NEG'
    | 'AUX'
    | 'JOSA'
    | 'EOMI'
    | 'FILLER';
  roleLabel: string;
  conceptKey?: string;
}

// 단어별 뜻풀이 메모리 캐시 (같은 단어는 0ms 즉시 반환)
const tokenGlossMemoryCache = new Map<string, string>();
const inFlightGlossRequests = new Map<string, Promise<string>>();

export function stripArabicDiacriticsForLookup(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670]/g, '');
}

export function cleanWordForGlossLookup(word: string): string {
  return word
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/^[¿¡"'«»(\[]+|[.?!,;:"'»)\],،؟।॥—–-]+$/g, '')
    .trim();
}

export function getSourceLangCodeForBlock(blockId: string): string {
  switch (blockId) {
    case 'B01':
    case 'B02':
      return 'fi';
    case 'B03':
    case 'B04':
    case 'B05':
    case 'N01':
      return 'pl';
    case 'B06':
    case 'B07':
      return 'ru';
    case 'B08':
    case 'B09':
    case 'N03':
    case 'N04':
      return 'de';
    case 'B10':
    case 'B11':
    case 'B12':
    case 'N05':
    case 'N06':
      return 'ar';
    case 'B13':
    case 'B14':
    case 'B15':
      return 'en';
    case 'B16':
      return 'sa';
    case 'B17':
      return 'bn';
    case 'N07':
      return 'bo';
    case 'N08':
      return 'th';
    case 'N09':
      return 'km';
    case 'B18':
      return 'la';
    case 'B19':
      return 'fr';
    case 'B20':
    case 'B21':
    case 'B22':
      return 'es';
    case 'B23':
      return 'pt';
    case 'N10':
      return 'tr';
    case 'N11':
      return 'uz';
    case 'B24':
      return 'uz';
    case 'B25':
      return 'kk';
    case 'N37':
    case 'N38':
    case 'N39':
      return 'nl';
    case 'FY':
      return 'fy';
    case 'N40':
      return 'sv';
    case 'N41':
      return 'no';
    case 'KA':
      return 'ka';
    case 'N43':
      return 'ru';
    case 'N44':
      return 'et';
    case 'N45':
      return 'de';
    case 'N46':
      return 'el';
    case 'N47':
      return 'he';
    case 'N48':
      return 'lv';
    case 'N49':
      return 'lt';
    case 'MID_KO':
    case 'KO':
      return 'ko';
    default:
      return 'auto';
  }
}

// 다국어 핵심 어휘 내장 사전 (API 호출 전 0ms 즉시 매칭 — 25블록 자유입력 빈출 어휘)
export const INSTANT_MULTILINGUAL_WORD_GLOSS: Record<string, InstantWordGlossEntry> = {
  // ── 1) 민족·사람·주어 명사 ──────────────────────────────────────────────────
  japanese:          { ko: '일본의/일본인', en: 'Japanese',    zh: '日本人',   roleId: 'ADJ',  roleLabel: '형용사/명사',       conceptKey: 'CONCEPT_JAPANESE' },
  people:            { ko: '사람들은',     en: 'people',      zh: '人们',     roleId: 'SUBJ', roleLabel: '주어(복수명사)',    conceptKey: 'CONCEPT_PEOPLE' },
  koreans:           { ko: '한국인들은',   en: 'Koreans',     zh: '韩国人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_KOREANS' },
  '일본인들은':      { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주어(명사+조사)',   conceptKey: 'CONCEPT_JAPANESE' },
  '한국인들은':      { ko: '한국인들은',   en: 'Koreans',     zh: '韩国人',   roleId: 'SUBJ', roleLabel: '주어(명사+조사)',   conceptKey: 'CONCEPT_KOREANS' },
  japonalaiset:      { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  japanilaiset:      { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  'japończycy':      { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  japolczycy:        { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  'японцы':          { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  japaner:           { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  japonais:          { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  japoneses:         { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  iaponici:          { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  yaponlar:          { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  'японлар':         { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  'жапондықтар':     { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  'जापानीयाः':       { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },
  'জাপানিরা':        { ko: '일본인들은',   en: 'Japanese',    zh: '日本人',   roleId: 'SUBJ', roleLabel: '주격복수명사',      conceptKey: 'CONCEPT_JAPANESE' },

  // ── 2) 음식·음료 목적어 명사 ────────────────────────────────────────────────
  miso:              { ko: '미소된장',     en: 'miso',        zh: '味噌',     roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_MISO' },
  misoa:             { ko: '미소된장을',   en: 'miso(part.)', zh: '味噌',     roleId: 'OBJ',  roleLabel: '분격목적어명사',    conceptKey: 'CONCEPT_MISO' },
  'мисо':            { ko: '미소된장',     en: 'miso',        zh: '味噌',     roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_MISO' },
  'мисо-суп':        { ko: '미소된장국',   en: 'miso soup',   zh: '味噌汤',   roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_MISO' },
  '미소된장을':      { ko: '미소된장을',   en: 'miso',        zh: '味噌',     roleId: 'OBJ',  roleLabel: '목적어(명사+조사)', conceptKey: 'CONCEPT_MISO' },
  '미소된장':        { ko: '미소된장',     en: 'miso',        zh: '味噌',     roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_MISO' },
  'मिसो':            { ko: '미소된장',     en: 'miso',        zh: '味噌',     roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_MISO' },
  'মিসো':            { ko: '미소된장',     en: 'miso',        zh: '味噌',     roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_MISO' },
  coffee:            { ko: '커피',         en: 'coffee',      zh: '咖啡',     roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_COFFEE' },
  americano:         { ko: '아메리카노',   en: 'Americano',   zh: '美式咖啡', roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_COFFEE' },
  supermarket:       { ko: '슈퍼마켓',     en: 'supermarket', zh: '超市',     roleId: 'OBJ',  roleLabel: '명사',              conceptKey: 'CONCEPT_SUPERMARKET' },
  sale:              { ko: '세일/할인',    en: 'sale',        zh: '打折',     roleId: 'OBJ',  roleLabel: '명사',              conceptKey: 'CONCEPT_SALE' },

  // ── 3) 동사 · 동명사 · 양태부사 (enjoy / eating / 즐겨 / 먹는다) ────────────
  enjoy:             { ko: '즐기다',       en: 'enjoy',       zh: '喜欢',     roleId: 'VERB', roleLabel: '타동사',            conceptKey: 'CONCEPT_ENJOY' },
  enjoys:            { ko: '즐긴다',       en: 'enjoys',      zh: '喜欢',     roleId: 'VERB', roleLabel: '타동사',            conceptKey: 'CONCEPT_ENJOY' },
  eating:            { ko: '먹는 것을',    en: 'eating',      zh: '吃',       roleId: 'VERB', roleLabel: '동명사/분사',       conceptKey: 'CONCEPT_EAT' },
  eat:               { ko: '먹다',         en: 'eat',         zh: '吃',       roleId: 'VERB', roleLabel: '타동사',            conceptKey: 'CONCEPT_EAT' },
  '즐겨':            { ko: '즐겨',         en: 'enjoyably',   zh: '经常/喜欢', roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  '먹는다':          { ko: '먹는다',       en: 'eat',         zh: '吃',       roleId: 'VERB', roleLabel: '서술동사',          conceptKey: 'CONCEPT_EAT' },
  '먹어요':          { ko: '먹어요',       en: 'eat',         zh: '吃',       roleId: 'VERB', roleLabel: '서술동사',          conceptKey: 'CONCEPT_EAT' },
  '먹습니다':        { ko: '먹습니다',     en: 'eat',         zh: '吃',       roleId: 'VERB', roleLabel: '서술동사',          conceptKey: 'CONCEPT_EAT' },
  'syövät':          { ko: '먹는다',       en: 'eat',         zh: '吃',       roleId: 'VERB', roleLabel: '3인칭복수동사',     conceptKey: 'CONCEPT_EAT' },
  'syö':             { ko: '먹는다',       en: 'eats',        zh: '吃',       roleId: 'VERB', roleLabel: '3인칭단수동사',     conceptKey: 'CONCEPT_EAT' },
  'mielellään':      { ko: '즐겨/기꺼이',  en: 'gladly/enjoy', zh: '喜欢',    roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  'mielellaan':      { ko: '즐겨/기꺼이',  en: 'gladly/enjoy', zh: '喜欢',    roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  'lubią':           { ko: '좋아한다',     en: 'like/enjoy',  zh: '喜欢',     roleId: 'VERB', roleLabel: '3인칭복수동사',     conceptKey: 'CONCEPT_ENJOY' },
  lubiom:            { ko: '좋아한다',     en: 'like/enjoy',  zh: '喜欢',     roleId: 'VERB', roleLabel: '3인칭복수동사',     conceptKey: 'CONCEPT_ENJOY' },
  'jeść':            { ko: '먹는 것을',    en: 'to eat',      zh: '吃',       roleId: 'VERB', roleLabel: '부정사동사',        conceptKey: 'CONCEPT_EAT' },
  'любит':           { ko: '좋아한다',     en: 'likes/enjoys', zh: '喜欢',    roleId: 'VERB', roleLabel: '3인칭단수동사',     conceptKey: 'CONCEPT_ENJOY' },
  'любят':           { ko: '좋아한다',     en: 'like/enjoy',  zh: '喜欢',     roleId: 'VERB', roleLabel: '3인칭복수동사',     conceptKey: 'CONCEPT_ENJOY' },
  'есть':            { ko: '먹는 것을',    en: 'to eat',      zh: '吃',       roleId: 'VERB', roleLabel: '부정사동사',        conceptKey: 'CONCEPT_EAT' },
  essen:             { ko: '먹는다',       en: 'eat',         zh: '吃',       roleId: 'VERB', roleLabel: '복수동사',          conceptKey: 'CONCEPT_EAT' },
  gerne:             { ko: '즐겨/기꺼이',  en: 'gladly/enjoy', zh: '喜欢',    roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  gern:              { ko: '즐겨/기꺼이',  en: 'gladly/enjoy', zh: '喜欢',    roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  aiment:            { ko: '좋아한다',     en: 'like/enjoy',  zh: '喜欢',     roleId: 'VERB', roleLabel: '3인칭복수동사',     conceptKey: 'CONCEPT_ENJOY' },
  manger:            { ko: '먹는 것을',    en: 'to eat',      zh: '吃',       roleId: 'VERB', roleLabel: '부정사동사',        conceptKey: 'CONCEPT_EAT' },
  gusta:             { ko: '좋아하다',     en: 'pleases/enjoy', zh: '喜欢',   roleId: 'VERB', roleLabel: '3인칭단수동사',     conceptKey: 'CONCEPT_ENJOY' },
  gostam:            { ko: '좋아한다',     en: 'like/enjoy',  zh: '喜欢',     roleId: 'VERB', roleLabel: '3인칭복수동사',     conceptKey: 'CONCEPT_ENJOY' },
  comer:             { ko: '먹는 것을',    en: 'to eat',      zh: '吃',       roleId: 'VERB', roleLabel: '부정사동사',        conceptKey: 'CONCEPT_EAT' },
  libenter:          { ko: '즐겨/기꺼이',  en: 'gladly/enjoy', zh: '喜欢',    roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  edunt:             { ko: '먹는다',       en: 'eat(3pl)',    zh: '吃',       roleId: 'VERB', roleLabel: '3인칭복수동사',     conceptKey: 'CONCEPT_EAT' },
  'भोजनम्':          { ko: '음식/요리',    en: 'food / dish', zh: '食物',     roleId: 'OBJ',  roleLabel: '명사',              conceptKey: 'CONCEPT_FOOD' },
  'भोजनं':           { ko: '음식/요리',    en: 'food / dish', zh: '食物',     roleId: 'OBJ',  roleLabel: '명사',              conceptKey: 'CONCEPT_FOOD' },
  'खाद्यम्':          { ko: '음식/요리',    en: 'food / dish', zh: '食物',     roleId: 'OBJ',  roleLabel: '명사',              conceptKey: 'CONCEPT_FOOD' },
  'खाद्यं':           { ko: '음식/요리',    en: 'food / dish', zh: '食物',     roleId: 'OBJ',  roleLabel: '명사',              conceptKey: 'CONCEPT_FOOD' },
  'अत्यन्तं':         { ko: '매우/즐겨',    en: 'greatly',     zh: '非常',     roleId: 'ADV',  roleLabel: '정도부사',          conceptKey: 'CONCEPT_ENJOY' },
  'रोचते':           { ko: '즐거워한다',   en: 'pleases/enjoy', zh: '喜欢',   roleId: 'VERB', roleLabel: '서술동사',          conceptKey: 'CONCEPT_ENJOY' },
  'খেতে':            { ko: '먹는 것을',    en: 'to eat',      zh: '吃',       roleId: 'VERB', roleLabel: '부정사동사',        conceptKey: 'CONCEPT_EAT' },
  'ভালোবাসে':        { ko: '좋아한다',     en: 'love/enjoy',  zh: '喜欢',     roleId: 'VERB', roleLabel: '서술동사',          conceptKey: 'CONCEPT_ENJOY' },
  'পছন্দ':           { ko: '선호/좋아함',  en: 'like/enjoy',  zh: '喜欢',     roleId: 'OBJ',  roleLabel: '서술명사',          conceptKey: 'CONCEPT_ENJOY' },
  'করে':             { ko: '한다',         en: 'do',          zh: '做',       roleId: 'VERB', roleLabel: '보조동사',          conceptKey: 'CONCEPT_CAN_DO' },
  'isteʼmol':        { ko: '섭취/소비',    en: 'consumption', zh: '食用',     roleId: 'OBJ',  roleLabel: '동사어근',          conceptKey: 'CONCEPT_EAT' },
  qilishni:          { ko: '하는 것을',    en: 'doing/eating', zh: '做',      roleId: 'VERB', roleLabel: '대격동명사',        conceptKey: 'CONCEPT_EAT' },
  'қилишни':         { ko: '하는 것을',    en: 'doing/eating', zh: '做',      roleId: 'VERB', roleLabel: '대격동명사',        conceptKey: 'CONCEPT_EAT' },
  'истеъмол':        { ko: '섭취/소비',    en: 'consumption', zh: '食用',     roleId: 'OBJ',  roleLabel: '동사어근',          conceptKey: 'CONCEPT_EAT' },
  'яқши':            { ko: '좋아/잘',      en: 'well/enjoy',  zh: '喜欢',     roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  'яхши':            { ko: '좋아/잘',      en: 'well/enjoy',  zh: '喜欢',     roleId: 'ADV',  roleLabel: '양태부사',          conceptKey: 'CONCEPT_ENJOY' },
  'кўрадилар':       { ko: '여긴다/즐긴다', en: 'regard/enjoy', zh: '喜欢',   roleId: 'VERB', roleLabel: '복수서술동사',      conceptKey: 'CONCEPT_ENJOY' },
  'жеуді':           { ko: '먹는 것을',    en: 'eating',      zh: '吃',       roleId: 'VERB', roleLabel: '대격동명사',        conceptKey: 'CONCEPT_EAT' },
  'ұнатады':         { ko: '좋아한다',     en: 'like/enjoy',  zh: '喜欢',     roleId: 'VERB', roleLabel: '서술동사',          conceptKey: 'CONCEPT_ENJOY' },

  // ── 4) 로망스·독일·아랍 기능어 (관사/전치사/여격대명사 오매칭 차단) ──────────
  les:               { ko: '그(복수)',     en: 'the(pl)',     zh: '这些',     roleId: 'DET',  roleLabel: '정관사(복수)',      conceptKey: 'CONCEPT_DET' },
  los:               { ko: '그(복수)',     en: 'the(pl)',     zh: '这些',     roleId: 'DET',  roleLabel: '정관사(복수)',      conceptKey: 'CONCEPT_DET' },
  las:               { ko: '그(복수)',     en: 'the(pl)',     zh: '这些',     roleId: 'DET',  roleLabel: '정관사(복수)',      conceptKey: 'CONCEPT_DET' },
  os:                { ko: '그(복수)',     en: 'the(pl)',     zh: '这些',     roleId: 'DET',  roleLabel: '정관사(복수)',      conceptKey: 'CONCEPT_DET' },
  as:                { ko: '그(복수)',     en: 'the(pl)',     zh: '这些',     roleId: 'DET',  roleLabel: '정관사(복수)',      conceptKey: 'CONCEPT_DET' },
  du:                { ko: '~의(부분관사)', en: 'some/of',    zh: '一些',     roleId: 'DET',  roleLabel: '부분관사',          conceptKey: 'CONCEPT_DET' },
  del:               { ko: '~의',          en: 'of the',      zh: '的',       roleId: 'PREP', roleLabel: '전치사+관사',       conceptKey: 'CONCEPT_OF' },
  der:               { ko: '그(정관사)',   en: 'the',         zh: '那',       roleId: 'DET',  roleLabel: '정관사',            conceptKey: 'CONCEPT_DET' },
  die:               { ko: '그(정관사)',   en: 'the',         zh: '那',       roleId: 'DET',  roleLabel: '정관사',            conceptKey: 'CONCEPT_DET' },
  das:               { ko: '그(정관사)',   en: 'the',         zh: '那',       roleId: 'DET',  roleLabel: '정관사',            conceptKey: 'CONCEPT_DET' },
  a_es:              { ko: '~에게',        en: 'to(dat)',     zh: '对',       roleId: 'PREP', roleLabel: '전치사',            conceptKey: 'CONCEPT_TO' },
  les_es:            { ko: '그들에게',     en: 'to them',     zh: '他们',     roleId: 'PRON', roleLabel: '여격대명사',        conceptKey: 'CONCEPT_THEY' },

  // ── 5) 아랍어 (단모음/비모음 정규화 키 모두 지원) ───────────────────────────
  'يستمتع':          { ko: '즐긴다',       en: 'enjoys',      zh: '喜欢',     roleId: 'VERB', roleLabel: '현재동사',          conceptKey: 'CONCEPT_ENJOY' },
  'يحب':             { ko: '좋아한다',     en: 'likes',       zh: '喜欢',     roleId: 'VERB', roleLabel: '현재동사',          conceptKey: 'CONCEPT_ENJOY' },
  'اليابانيون':      { ko: '일본인들은',   en: 'the Japanese', zh: '日本人',  roleId: 'SUBJ', roleLabel: '주격명사',          conceptKey: 'CONCEPT_JAPANESE' },
  'بتناول':          { ko: '먹는 것을',    en: 'eating',      zh: '吃',       roleId: 'VERB', roleLabel: '전치사+동명사',     conceptKey: 'CONCEPT_EAT' },
  'تناول':           { ko: '섭취/먹기',    en: 'eating',      zh: '吃',       roleId: 'VERB', roleLabel: '동명사',            conceptKey: 'CONCEPT_EAT' },
  'أكل':             { ko: '먹기',         en: 'eating',      zh: '吃',       roleId: 'VERB', roleLabel: '동명사',            conceptKey: 'CONCEPT_EAT' },
  'اكل':             { ko: '먹기',         en: 'eating',      zh: '吃',       roleId: 'VERB', roleLabel: '동명사',            conceptKey: 'CONCEPT_EAT' },
  'الميسو':          { ko: '미소된장을',   en: 'the miso',    zh: '味噌',     roleId: 'OBJ',  roleLabel: '속격명사',          conceptKey: 'CONCEPT_MISO' },
  'ميسو':            { ko: '미소된장',     en: 'miso',        zh: '味噌',     roleId: 'OBJ',  roleLabel: '목적어명사',        conceptKey: 'CONCEPT_MISO' },
};

/**
 * 언어별 네임스페이스 격리 사전 (`LANG_SCOPED_DICT[lang]`)
 * 타 언어 동형어 충돌(예: 폴란드어 `to` vs 영어 `to`, 포르투갈어 `mais` vs 프랑스어 `mais`, 핀란드어 `on` vs 영어 `on`, 산스크리트 `खाद्यम्/भोजनम्`) 원천 차단!
 */
export const LANG_SCOPED_DICT: Record<string, Record<string, InstantWordGlossEntry>> = {
  // 폴란드어 (B03 · B04 · B05)
  pl: {
    to:           { ko: '~이다/그것은', en: 'is / it is',      zh: '是/这',     roleId: 'VERB', roleLabel: '계사/지시사',      conceptKey: 'CONCEPT_BE' },
    jest:         { ko: '~이다',        en: 'is',              zh: '是',        roleId: 'VERB', roleLabel: '동사',             conceptKey: 'CONCEPT_BE' },
    najbardziej:  { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '최상급 부사',      conceptKey: 'CONCEPT_MOST' },
    pyszne:       { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    smaczne:      { ko: '맛있는',       en: 'tasty',           zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    jedzenie:     { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    danie:        { ko: '요리',         en: 'dish',            zh: '菜肴',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
  },

  // 포르투갈어 (B23) — `mais(more/most)`와 `mas(but)` 완전 격리!
  pt: {
    mais:         { ko: '더/가장',      en: 'more / most',     zh: '更/最',     roleId: 'ADV',  roleLabel: '비교·최상급 부사', conceptKey: 'CONCEPT_MOST' },
    mas:          { ko: '하지만',       en: 'but',             zh: '但是',      roleId: 'CONJ', roleLabel: '접속사',           conceptKey: 'CONCEPT_YET' },
    'é':          { ko: '~이다',        en: 'is',              zh: '是',        roleId: 'VERB', roleLabel: '동사',             conceptKey: 'CONCEPT_BE' },
    o:            { ko: '그(남성)',     en: 'the',             zh: '这/那',     roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    a:            { ko: '그(여성)',     en: 'the',             zh: '这/那',     roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    os:           { ko: '그(복수)',     en: 'the(pl)',         zh: '这些',      roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    as:           { ko: '그(복수)',     en: 'the(pl)',         zh: '这些',      roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    comida:       { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    prato:        { ko: '요리',         en: 'dish',            zh: '菜肴',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    deliciosa:    { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    delicioso:    { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
  },

  // 프랑스어 (B19) — `mais(but)`, `plus(more/most)`, `est(is)`, `le/la/les(the)`
  fr: {
    mais:         { ko: '하지만',       en: 'but',             zh: '但是',      roleId: 'CONJ', roleLabel: '접속사',           conceptKey: 'CONCEPT_YET' },
    plus:         { ko: '더/가장',      en: 'more / most',     zh: '更/最',     roleId: 'ADV',  roleLabel: '비교·최상급',      conceptKey: 'CONCEPT_MOST' },
    est:          { ko: '~이다',        en: 'is',              zh: '是',        roleId: 'VERB', roleLabel: '동사',             conceptKey: 'CONCEPT_BE' },
    le:           { ko: '그(남성)',     en: 'the',             zh: '这/那',     roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    la:           { ko: '그(여성)',     en: 'the',             zh: '这/那',     roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    les:          { ko: '그(복수)',     en: 'the(pl)',         zh: '这些',      roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    plat:         { ko: '요리/음식',    en: 'dish',            zh: '菜肴',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    nourriture:   { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    savoureux:    { ko: '풍미 가득한',  en: 'delicious / savory', zh: '美味的', roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'délicieux':  { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'délicieuse': { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
  },

  // 스페인어 (B20 · B21 · B22)
  es: {
    a:            { ko: '~에게',        en: 'to(dat)',         zh: '对',        roleId: 'PREP', roleLabel: '전치사',           conceptKey: 'CONCEPT_TO' },
    les:          { ko: '그들에게',     en: 'to them',         zh: '他们',      roleId: 'PRON', roleLabel: '여격대명사',       conceptKey: 'CONCEPT_THEY' },
    es:           { ko: '~이다',        en: 'is',              zh: '是',        roleId: 'VERB', roleLabel: '동사',             conceptKey: 'CONCEPT_BE' },
    'más':        { ko: '더/가장',      en: 'more / most',     zh: '更/最',     roleId: 'ADV',  roleLabel: '비교·최상급 부사', conceptKey: 'CONCEPT_MOST' },
    mas:          { ko: '더/가장',      en: 'more / most',     zh: '更/最',     roleId: 'ADV',  roleLabel: '비교·최상급 부사', conceptKey: 'CONCEPT_MOST' },
    el:           { ko: '그(남성)',     en: 'the',             zh: '这/那',     roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    la:           { ko: '그(여성)',     en: 'the',             zh: '这/那',     roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    los:          { ko: '그(복수)',     en: 'the(pl)',         zh: '这些',      roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    las:          { ko: '그(복수)',     en: 'the(pl)',         zh: '这些',      roleId: 'DET',  roleLabel: '관사',             conceptKey: 'CONCEPT_DET' },
    comida:       { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    deliciosa:    { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    delicioso:    { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
  },

  // 핀란드어 (B01 · B02) — `on`은 영어 전치사가 아니라 핀란드어 계사 동사 `is`!
  fi: {
    on:            { ko: '~이다',        en: 'is',              zh: '是',        roleId: 'VERB', roleLabel: '계사 동사',        conceptKey: 'CONCEPT_BE' },
    herkullisinta: { ko: '가장 맛있는',  en: 'most delicious',  zh: '最美味的',  roleId: 'ADJ',  roleLabel: '최상급 형용사',    conceptKey: 'CONCEPT_GOOD' },
    herkullista:   { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    ruokaa:        { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '분격명사',         conceptKey: 'CONCEPT_FOOD' },
    ruoka:         { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
  },

  // 산스크리트어 (B16) — `खाद्यम्` / `भोजनम्`은 `food / dish` (절대 eating 오역 금지!)
  sa: {
    'खाद्यम्':       { ko: '음식/요리',    en: 'food / dish',     zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    'खाद्यं':        { ko: '음식/요리',    en: 'food / dish',     zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    'भोजनम्':       { ko: '음식/요리',    en: 'food / dish',     zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    'भोजनं':        { ko: '음식/요리',    en: 'food / dish',     zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    'अस्ति':        { ko: '~이다',        en: 'is',              zh: '是',        roleId: 'VERB', roleLabel: '계사 동사',        conceptKey: 'CONCEPT_BE' },
    'रुचिकरं':       { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'रुचिकरम्':      { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'स्वादिष्टम्':     { ko: '가장 맛있는',  en: 'most delicious',  zh: '最美味的',  roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'स्वादिष्टं':      { ko: '가장 맛있는',  en: 'most delicious',  zh: '最美味的',  roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'सर्वाधिकं':      { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '최상급 부사',      conceptKey: 'CONCEPT_MOST' },
    'सर्वाधिकम्':     { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '최상급 부사',      conceptKey: 'CONCEPT_MOST' },
  },

  // 러시아어 (B06 · B07)
  ru: {
    'это':         { ko: '~이다/이것은', en: 'is / this is',    zh: '是/这',     roleId: 'VERB', roleLabel: '계사/지시사',      conceptKey: 'CONCEPT_BE' },
    'самое':       { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '최상급 한정사',    conceptKey: 'CONCEPT_MOST' },
    'самая':       { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '최상급 한정사',    conceptKey: 'CONCEPT_MOST' },
    'вкусное':     { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'вкусная':     { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'блюдо':       { ko: '요리/음식',    en: 'dish',            zh: '菜肴',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    'еда':         { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
  },

  // 아랍어 (B10 · B11 · B12) — 비모음 정규화 키로 자동 매칭
  ar: {
    'هو':          { ko: '~이다/그것은', en: 'is / it',         zh: '是',        roleId: 'VERB', roleLabel: '계사 대명사',      conceptKey: 'CONCEPT_BE' },
    'هي':          { ko: '~이다/그것은', en: 'is / she',        zh: '是',        roleId: 'VERB', roleLabel: '계사 대명사',      conceptKey: 'CONCEPT_BE' },
    'راه':         { ko: '~이다(방언)',  en: 'is (Maghrebi)',   zh: '是',        roleId: 'VERB', roleLabel: '마그레브 계사',    conceptKey: 'CONCEPT_BE' },
    'راهي':        { ko: '~이다(방언)',  en: 'is (Maghrebi)',   zh: '是',        roleId: 'VERB', roleLabel: '마그레브 계사',    conceptKey: 'CONCEPT_BE' },
    'ألذ':         { ko: '가장 맛있는',  en: 'most delicious',  zh: '最美味的',  roleId: 'ADJ',  roleLabel: '최상급 형용사',    conceptKey: 'CONCEPT_GOOD' },
    'الذ':         { ko: '가장 맛있는',  en: 'most delicious',  zh: '最美味的',  roleId: 'ADJ',  roleLabel: '최상급 형용사',    conceptKey: 'CONCEPT_GOOD' },
    'أبن':         { ko: '가장 맛있는',  en: 'most delicious',  zh: '最美味的',  roleId: 'ADJ',  roleLabel: '마그레브 최상급',  conceptKey: 'CONCEPT_GOOD' },
    'ابن':         { ko: '가장 맛있는',  en: 'most delicious',  zh: '最美味的',  roleId: 'ADJ',  roleLabel: '마그레브 최상급',  conceptKey: 'CONCEPT_GOOD' },
    'بنين':        { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '마그레브 형용사',  conceptKey: 'CONCEPT_GOOD' },
    'طعام':        { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    'الطعام':      { ko: '음식',         en: 'the food',        zh: '食物',      roleId: 'OBJ',  roleLabel: '정관사+명사',      conceptKey: 'CONCEPT_FOOD' },
    'ماكلة':       { ko: '음식(방언)',   en: 'food (Darija)',   zh: '食物',      roleId: 'OBJ',  roleLabel: '마그레브 명사',    conceptKey: 'CONCEPT_FOOD' },
    'الماكلة':     { ko: '음식(방언)',   en: 'the food (Darija)', zh: '食物',    roleId: 'OBJ',  roleLabel: '마그레브 명사',    conceptKey: 'CONCEPT_FOOD' },
    'ماكلا':       { ko: '음식(방언)',   en: 'food (Darja)',    zh: '食物',      roleId: 'OBJ',  roleLabel: '마그레브 명사',    conceptKey: 'CONCEPT_FOOD' },
    'الماكلا':     { ko: '음식(방언)',   en: 'the food (Darja)', zh: '食物',     roleId: 'OBJ',  roleLabel: '마그레브 명사',    conceptKey: 'CONCEPT_FOOD' },
  },

  // 우즈벡어 (B24 키릴)
  uz: {
    'энг':         { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '최상급 부사',      conceptKey: 'CONCEPT_MOST' },
    'мазали':      { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    'таом':        { ko: '음식',         en: 'food / dish',     zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    'таомдир':     { ko: '음식이다',     en: 'is food',         zh: '是食物',    roleId: 'VERB', roleLabel: '명사+계사',        conceptKey: 'CONCEPT_FOOD' },
  },

  // 한국어 (MID_KO)
  ko: {
    '청국장은':    { ko: '청국장은',     en: 'Cheonggukjang',   zh: '大酱汤',    roleId: 'SUBJ', roleLabel: '주어(명사+조사)',  conceptKey: 'CONCEPT_FOOD' },
    '청국장':      { ko: '청국장',       en: 'Cheonggukjang',   zh: '大酱汤',    roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    '가장':        { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '부사',             conceptKey: 'CONCEPT_MOST' },
    '제일':        { ko: '제일',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '부사',             conceptKey: 'CONCEPT_MOST' },
    '자주':        { ko: '자주',         en: 'often',           zh: '经常',      roleId: 'ADV',  roleLabel: '부사',             conceptKey: 'CONCEPT_ALWAYS' },
    '맛있는':      { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '관형형(형용사/동사)', conceptKey: 'CONCEPT_GOOD' },
    '음식이다':    { ko: '음식이다',     en: 'is food',         zh: '是食物',    roleId: 'VERB', roleLabel: '명사+서술격',      conceptKey: 'CONCEPT_FOOD' },
    '음식입니다':  { ko: '음식입니다',   en: 'is food',         zh: '是食物',    roleId: 'VERB', roleLabel: '명사+서술격',      conceptKey: 'CONCEPT_FOOD' },
    '음식':        { ko: '음식',         en: 'food',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
  },

  // 영어 (TOP_EN / B13 / B14 / B15)
  en: {
    cheonggukjang: { ko: '청국장',       en: 'Cheonggukjang',   zh: '大酱汤',    roleId: 'SUBJ', roleLabel: '고유명사',         conceptKey: 'CONCEPT_FOOD' },
    most:          { ko: '가장',         en: 'most',            zh: '最',        roleId: 'ADV',  roleLabel: '최상급 부사',      conceptKey: 'CONCEPT_MOST' },
    delicious:     { ko: '맛있는',       en: 'delicious',       zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    delectable:    { ko: '감미로운',     en: 'delectable',      zh: '美味的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    exquisite:     { ko: '정교한',       en: 'exquisite',       zh: '精致的',    roleId: 'ADJ',  roleLabel: '형용사',           conceptKey: 'CONCEPT_GOOD' },
    fare:          { ko: '음식',         en: 'fare',            zh: '食物',      roleId: 'OBJ',  roleLabel: '명사',             conceptKey: 'CONCEPT_FOOD' },
    unmistakably:  { ko: '명백히',       en: 'unmistakably',    zh: '毫无疑问地', roleId: 'ADV', roleLabel: '부사',             conceptKey: 'CONCEPT_VERY' },
    quite:         { ko: '꽤/실로',      en: 'quite',           zh: '相当',      roleId: 'ADV',  roleLabel: '부사',             conceptKey: 'CONCEPT_VERY' },
    often:         { ko: '자주',         en: 'often',           zh: '经常',      roleId: 'ADV',  roleLabel: '빈도부사',         conceptKey: 'CONCEPT_ALWAYS' },
  },
};

function resolveLangNamespace(blockIdOrLang?: string): string {
  if (!blockIdOrLang) return 'auto';
  if ((blockIdOrLang.startsWith('B') || blockIdOrLang.startsWith('N')) && blockIdOrLang.length === 3) {
    return getSourceLangCodeForBlock(blockIdOrLang);
  }
  if (blockIdOrLang === 'MID_KO' || blockIdOrLang === 'KO') return 'ko';
  if (blockIdOrLang === 'TOP_EN') return 'en';
  return blockIdOrLang.toLowerCase();
}

/**
 * 언어별 네임스페이스 사전(`LANG_SCOPED_DICT[lang]`) 최우선 0ms 즉시 조회
 * (타 언어 동형어 충돌 원천 차단: pl `to`, pt `mais`, fr `mais`, fi `on`, sa `खाद्यम्`/`भोजनम्`, es `a`/`les`)
 */
export function lookupInstantWordGloss(
  rawWord: string,
  blockIdOrLang?: string,
): InstantWordGlossEntry | null {
  const clean = cleanWordForGlossLookup(rawWord).toLowerCase();
  if (!clean) return null;
  const strippedAr = stripArabicDiacriticsForLookup(clean);

  // 1순위: 언어별 격리 사전 LANG_SCOPED_DICT[lang]
  const langNs = resolveLangNamespace(blockIdOrLang);
  const scopedDict = LANG_SCOPED_DICT[langNs];
  if (scopedDict) {
    if (scopedDict[clean]) return scopedDict[clean];
    if (strippedAr !== clean && scopedDict[strippedAr]) return scopedDict[strippedAr];
  }

  // 2순위: 공용 다국어 사전 (동형어 충돌이 없는 고유 표기)
  const exact = INSTANT_MULTILINGUAL_WORD_GLOSS[clean];
  if (exact) return exact;

  if (strippedAr !== clean && INSTANT_MULTILINGUAL_WORD_GLOSS[strippedAr]) {
    return INSTANT_MULTILINGUAL_WORD_GLOSS[strippedAr];
  }

  return null;
}

/**
 * 동기 메모리 캐시 조회 (단어별 캐시 + 배치 번역 캐시 통합 조회)
 */
export function getCachedSingleWordGloss(
  word: string,
  sourceLang: string,
  targetLang: 'ko' | 'en' | 'zh-CN',
): string | null {
  const clean = cleanWordForGlossLookup(word);
  if (!clean) return null;
  const batchCached = getCachedBatchTokenGloss(clean, sourceLang, targetLang);
  if (batchCached) return batchCached;
  const key = `${sourceLang}::${targetLang}::${clean.toLowerCase()}`;
  return tokenGlossMemoryCache.get(key) ?? null;
}

/**
 * 단문 단어 단위 경량 병렬 번역기 (사전에 없는 자유 입력 단어용 — 인덱스 순번 추측 완전 폐기)
 */
export async function fetchSingleWordGloss(
  word: string,
  sourceLang: string,
  targetLang: 'ko' | 'en' | 'zh-CN',
  blockIdHint?: string,
): Promise<string> {
  const clean = cleanWordForGlossLookup(word);
  if (!clean) return '';

  const key = `${sourceLang}::${targetLang}::${clean.toLowerCase()}`;
  const cached = tokenGlossMemoryCache.get(key);
  if (cached) return cached;

  // 1) 내장 다국어 사전 0ms 즉시 조회
  const dict = lookupInstantWordGloss(clean, blockIdHint ?? sourceLang);
  if (dict) {
    const val = targetLang === 'ko' ? dict.ko : targetLang === 'zh-CN' ? dict.zh : dict.en;
    tokenGlossMemoryCache.set(key, val);
    return val;
  }

  if (sourceLang === targetLang || (sourceLang === 'zh-CN' && targetLang === 'zh-CN')) {
    return clean;
  }

  // Deduplicate concurrent identical requests
  const existing = inFlightGlossRequests.get(key);
  if (existing) return existing;

  // 2) Google GTX 단어 단위 경량 조회 (CORS 안전, credentials: 'omit')
  const req = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
          sourceLang,
        )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(clean)}`;
        const res = await fetch(url, {
          mode: 'cors',
          credentials: 'omit',
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as unknown[];
          const segments = Array.isArray(data?.[0]) ? (data[0] as unknown[]) : [];
          const translated = decodeHtmlEntities(
            segments
              .map((s) => (Array.isArray(s) && typeof s[0] === 'string' ? s[0] : ''))
              .join(''),
          ).trim();
          if (translated && translated.toLowerCase() !== clean.toLowerCase()) {
            tokenGlossMemoryCache.set(key, translated);
            return translated;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Offline/timeout fallback: return clean word safely
    }
    return clean;
  })();

  inFlightGlossRequests.set(key, req);
  try {
    return await req;
  } finally {
    inFlightGlossRequests.delete(key);
  }
}

export interface BatchGlossRequestItem {
  word: string;
  sourceLang: string;
  targetLang: 'ko' | 'en' | 'zh-CN';
  blockIdHint?: string;
}

/**
 * 문장 내 사전에 없는 고유 단어들을 병렬 일괄 조회해 메모리 캐시를 채운 뒤 변경 건수를 반환
 */
export async function batchHydrateWordGlosses(
  items: BatchGlossRequestItem[],
): Promise<number> {
  const uniqueMap = new Map<string, BatchGlossRequestItem>();
  for (const item of items) {
    const clean = cleanWordForGlossLookup(item.word);
    if (!clean || clean.length < 2) continue;
    const cacheKey = `${item.sourceLang}::${item.targetLang}::${clean.toLowerCase()}`;
    if (tokenGlossMemoryCache.has(cacheKey)) continue;
    if (lookupInstantWordGloss(clean, item.blockIdHint ?? item.sourceLang)) {
      const dict = lookupInstantWordGloss(clean, item.blockIdHint ?? item.sourceLang)!;
      const val =
        item.targetLang === 'ko' ? dict.ko : item.targetLang === 'zh-CN' ? dict.zh : dict.en;
      tokenGlossMemoryCache.set(cacheKey, val);
      continue;
    }
    uniqueMap.set(cacheKey, { ...item, word: clean });
  }

  const pending = Array.from(uniqueMap.values()).slice(0, 24);
  if (pending.length === 0) return 0;

  let updated = 0;
  await Promise.allSettled(
    pending.map(async (item) => {
      const before = getCachedSingleWordGloss(item.word, item.sourceLang, item.targetLang);
      const val = await fetchSingleWordGloss(
        item.word,
        item.sourceLang,
        item.targetLang,
        item.blockIdHint,
      );
      if (val && val !== before && val.toLowerCase() !== item.word.toLowerCase()) {
        updated += 1;
      }
    }),
  );

  return updated;
}
