// MDSMEDICINE · 쥐룡기어 V1.05
// Universal Phrase Chunker (0 standalone articles + Multi-word idioms + Article-less NP merging)
// + 50,000+ char Lazy Sentence Windowing + Mistranslation Sanitizer + Pure Korean KO_SOV Gloss Guard

import type { CanonicalPosId } from './grammarPosColorNormalizer';

export interface UniversalPhraseHint {
  raw: string;
  pos?: CanonicalPosId;
  koMeaning?: string;
  enMeaning?: string;
  slotKey?: string;
  isDummySkip?: boolean;
  isIdiom?: boolean;
}

// ============================================================================
// 1. 50,000+ CHAR LAZY SENTENCE WINDOWING (5 sentences per page)
// ============================================================================

export const GRAMMAR_SENTENCES_PER_PAGE = 5;

/**
 * Split arbitrarily long text (50,000+ chars) into individual sentences without
 * regex backtracking stalls.
 */
export function splitTextIntoSentences(fullText: string): string[] {
  const trimmed = (fullText || '').trim();
  if (!trimmed) return [];
  const matches = trimmed.match(/[^.!?\n؟।॥。！？]+[.!?\n؟।॥。！？]*/g);
  if (!matches) return [trimmed];
  return matches.map((s) => s.trim()).filter(Boolean);
}

/**
 * Partition sentences into fixed-size pages (default: 5 sentences per page)
 * for zero-lag virtualized rendering on mobile Chrome.
 */
export function splitIntoSentencePages(
  fullText: string,
  sentencesPerPage = GRAMMAR_SENTENCES_PER_PAGE,
): string[][] {
  const sentences = splitTextIntoSentences(fullText);
  if (sentences.length === 0) return [[]];
  const size = Math.max(1, sentencesPerPage);
  const pages: string[][] = [];
  for (let i = 0; i < sentences.length; i += size) {
    pages.push(sentences.slice(i, i + size));
  }
  return pages;
}

/**
 * Extract the aligned sentence slice for a given 0-based pageIndex across parallel texts.
 */
export function extractSentencePageSlice(
  fullText: string,
  pageIndex: number,
  sentencesPerPage = GRAMMAR_SENTENCES_PER_PAGE,
): { sliceText: string; totalSentences: number; totalPages: number; startSentence: number; endSentence: number } {
  const sentences = splitTextIntoSentences(fullText);
  const totalSentences = sentences.length;
  if (totalSentences === 0) {
    return { sliceText: '', totalSentences: 0, totalPages: 1, startSentence: 0, endSentence: 0 };
  }
  const size = Math.max(1, sentencesPerPage);
  const totalPages = Math.max(1, Math.ceil(totalSentences / size));
  const safePage = Math.max(0, Math.min(pageIndex, totalPages - 1));
  const startIdx = safePage * size;
  const endIdx = Math.min(totalSentences, startIdx + size);
  return {
    sliceText: sentences.slice(startIdx, endIdx).join(' '),
    totalSentences,
    totalPages,
    startSentence: startIdx + 1,
    endSentence: endIdx,
  };
}

// ============================================================================
// 2. ENGLISH MULTI-WORD IDIOM + ZERO-STANDALONE-ARTICLE CHUNKER
// ============================================================================

interface EnIdiomSpec {
  pattern: RegExp;
  pos: CanonicalPosId;
  ko: string;
  en?: string;
  slotKey?: string;
  isDummySkip?: boolean;
}

const EN_MULTIWORD_IDIOMS: EnIdiomSpec[] = [
  // Impersonal dummy subjects (auto-skipped in target alignment when target omits them)
  { pattern: /^(it|there)\s+(is|was|are|were)$/i, pos: 'VERB', ko: '~이다/있다', slotKey: 'SLOT_DUMMY_BE', isDummySkip: true },
  { pattern: /^(it's|there's)$/i, pos: 'VERB', ko: '~이다/있다', slotKey: 'SLOT_DUMMY_BE', isDummySkip: true },
  // 3-word prepositional / quantifier idioms
  { pattern: /^in\s+front\s+of$/i, pos: 'PREP', ko: '~앞에', slotKey: 'SLOT_LOC_PREP' },
  { pattern: /^a\s+lot\s+of$/i, pos: 'ADJ', ko: '많은', slotKey: 'SLOT_QUANT' },
  { pattern: /^a\s+bit\s+of$/i, pos: 'ADJ', ko: '약간의', slotKey: 'SLOT_QUANT' },
  { pattern: /^in\s+the\s+soul$/i, pos: 'PREP', ko: '마음속에', slotKey: 'SLOT_SOUL' },
  { pattern: /^at\s+the\s+heart$/i, pos: 'PREP', ko: '마음속에', slotKey: 'SLOT_SOUL' },
  // 2-word adverbial / discourse / quantifier / prepositional idioms
  { pattern: /^at\s+length$/i, pos: 'ADV', ko: '오랫동안/길게', slotKey: 'SLOT_AT_LENGTH' },
  { pattern: /^right\s+now$/i, pos: 'ADV', ko: '지금 바로', slotKey: 'CONCEPT_NOW' },
  { pattern: /^each\s+other$/i, pos: 'PRON', ko: '서로', slotKey: 'CONCEPT_MUTUAL' },
  { pattern: /^of\s+course$/i, pos: 'ADV', ko: '물론', slotKey: 'SLOT_OF_COURSE' },
  { pattern: /^a\s+little$/i, pos: 'ADJ', ko: '약간의/조금', slotKey: 'SLOT_QUANT' },
  { pattern: /^a\s+few$/i, pos: 'ADJ', ko: '몇몇의', slotKey: 'SLOT_QUANT' },
  { pattern: /^(next|near|close)\s+to$/i, pos: 'PREP', ko: '~옆에/근처에', slotKey: 'SLOT_LOC_PREP' },
  { pattern: /^far\s+from$/i, pos: 'PREP', ko: '~에서 멀리', slotKey: 'SLOT_LOC_PREP' },
  { pattern: /^so\s+that$/i, pos: 'CONJ', ko: '~하기 위해', slotKey: 'SLOT_SO_THAT' },
  { pattern: /^in\s+order\s+to$/i, pos: 'CONJ', ko: '~하기 위해', slotKey: 'SLOT_SO_THAT' },
  // Phrasal verbs & verbal idioms
  { pattern: /^(looks?|looking|looked)\s+at$/i, pos: 'VERB', ko: '바라보다', slotKey: 'SLOT_LOOK_AT' },
  { pattern: /^(talks?|talking|talked)\s+about$/i, pos: 'VERB', ko: '~에 대해 말하다', slotKey: 'SLOT_TALK_ABOUT' },
  { pattern: /^(waits?|waiting|waited)\s+for$/i, pos: 'VERB', ko: '기다리다', slotKey: 'SLOT_WAIT_FOR' },
  { pattern: /^(listens?|listening|listened)\s+to$/i, pos: 'VERB', ko: '귀 기울이다', slotKey: 'SLOT_LISTEN_TO' },
  { pattern: /^(wakes?|waking|woke)\s+up$/i, pos: 'VERB', ko: '깨어나다', slotKey: 'SLOT_WAKE_UP' },
  { pattern: /^(gives?|giving|gave)\s+up$/i, pos: 'VERB', ko: '포기하다', slotKey: 'SLOT_GIVE_UP' },
  { pattern: /^(finds?|finding|found)\s+out$/i, pos: 'VERB', ko: '알아내다', slotKey: 'SLOT_FIND_OUT' },
  { pattern: /^to\s+feel\s+(good|well|bad|happy|calm)$/i, pos: 'VERB', ko: '기분이 좋다', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^(feels?|feeling|felt)\s+(good|well|bad|happy|calm)$/i, pos: 'VERB', ko: '기분이 좋다', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^(needs?|needed|need)\s+to$/i, pos: 'VERB', ko: '~할 필요가 있다', slotKey: 'SLOT_NEED_TO' },
  { pattern: /^(likes?|liked|like)\s+to$/i, pos: 'VERB', ko: '~하기를 좋아하다', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^(wants?|wanted|want)\s+to$/i, pos: 'VERB', ko: '~하기를 원하다', slotKey: 'SLOT_WANT_TO' },
  { pattern: /^(tries?|tried|try)\s+to$/i, pos: 'VERB', ko: '~하려고 하다', slotKey: 'SLOT_TRY_TO' },
  { pattern: /^(starts?|started|start)\s+to$/i, pos: 'VERB', ko: '~하기 시작하다', slotKey: 'SLOT_START_TO' },
  { pattern: /^how\s+(beautiful|good|cold|warm|fast|far|much|many|nice|calm|quiet)$/i, pos: 'ADV', ko: '얼마나 아름다운지/좋은지', slotKey: 'SLOT_HOW_ADJ' },
];

const EN_ARTICLES_DETS = new Set([
  'the', 'a', 'an', 'this', 'that', 'these', 'those',
  'my', 'your', 'his', 'her', 'its', 'our', 'their',
]);

const EN_BE_AUX = new Set([
  'is', 'am', 'are', 'was', 'were', 'can', 'could', 'will', 'would', 'should', 'must', 'may', 'might',
]);

const EN_NP_STOP_WORDS = new Set([
  'and', 'or', 'but', 'yet', 'nor', 'so', 'in', 'on', 'at', 'by', 'with', 'for', 'to', 'of',
  'from', 'where', 'when', 'while', 'because', 'if', 'that', 'which', 'who', 'is', 'am', 'are',
  'was', 'were', 'has', 'have', 'had', 'do', 'does', 'did', 'can', 'will', 'would', 'should',
  'must', 'may', 'sits', 'sit', 'drinks', 'drink', 'looks', 'look', 'blows', 'blow', 'loves',
  'love', 'likes', 'like', 'goes', 'go', 'rocks', 'rock', 'needs', 'need', 'sees', 'see',
  'feels', 'feel', 'tastes', 'taste', 'remains', 'remain', 'awakens', 'awaken', 'checks', 'check',
  'takes', 'take', 'calmly', 'quietly', 'simply', 'just', 'very', 'really', 'always', 'still',
]);

const EN_MODIFIER_HINT_RE =
  /^(white|black|blue|red|green|old|new|young|kind|good|bad|great|large|big|small|little|hot|cold|warm|cool|fresh|freshly|baked|modern|ancient|northern|north|southern|south|eastern|east|western|west|clear|quiet|tranquil|calm|peaceful|heavy|light|high|low|long|short|deep|wide|narrow|beautiful|pretty|lovely|brilliant|splendid|16th|first|second|third|main|key|core|local|traditional|classic|classical|standard|historical|noble|grand|royal|brisk|crystalline)$/i;

const EN_INFINITIVE_VERB_SET = new Set([
  'be', 'have', 'do', 'say', 'get', 'make', 'go', 'know', 'take', 'see', 'come', 'think',
  'look', 'want', 'give', 'use', 'find', 'tell', 'ask', 'work', 'seem', 'feel', 'try', 'leave',
  'call', 'talk', 'speak', 'read', 'write', 'eat', 'drink', 'sit', 'stand', 'walk', 'run',
  'live', 'stay', 'remain', 'keep', 'fix', 'clean', 'check', 'watch', 'hear', 'listen', 'wait',
  'help', 'show', 'play', 'move', 'buy', 'sell', 'learn', 'study', 'understand', 'remember',
  'forget', 'open', 'close', 'start', 'begin', 'stop', 'finish', 'continue', 'change', 'build',
  'create', 'love', 'like', 'enjoy', 'sleep', 'wake', 'rock', 'blow', 'fall', 'shine',
]);

function cleanWordEdge(w: string): string {
  return w
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/^[\s.,!?;:()"'«»„“”’‘،؟।॥—–\-·•]+|[\s.,!?;:()"'«»„“”’‘،؟।॥—–\-·•]+$/g, '')
    .toLowerCase();
}

function hasTrailingClausePunct(w: string): boolean {
  return /[.,!?;:؟،。！？]$/.test(w.replace(/[\u2066-\u2069]/g, '').trim());
}

/**
 * [V1.05] Universal English Phrase Chunker:
 * - Guarantees 0 standalone articles (the/a/an)
 * - Merges multi-word idioms, dummy subjects (it is / there is), infinitives (to talk/see/feel),
 *   progressives (is rocking), and article/det + (adj) + noun phrases into 1 piece.
 */
export function chunkEnglishUniversalWithHints(sentence: string): UniversalPhraseHint[] {
  const words = sentence.trim().split(/\s+/).filter(Boolean);
  const chunks: UniversalPhraseHint[] = [];
  let i = 0;

  while (i < words.length) {
    // 1) 3-word and 2-word idioms (do not cross sentence/clause punctuation on earlier words)
    let matchedIdiom = false;
    for (const len of [3, 2]) {
      if (i + len <= words.length) {
        let crossesPunct = false;
        for (let k = 0; k < len - 1; k++) {
          if (hasTrailingClausePunct(words[i + k])) {
            crossesPunct = true;
            break;
          }
        }
        if (crossesPunct) continue;

        const phraseClean = words.slice(i, i + len).map(cleanWordEdge).join(' ');
        const idiom = EN_MULTIWORD_IDIOMS.find((m) => m.pattern.test(phraseClean));
        if (idiom) {
          // If "likes to" is followed directly by a bare infinitive (e.g. "likes to talk"),
          // let "likes to" merge ONLY if next word isn't a bare infinitive OR keep "likes to" merged
          // as requested ("likes to", "need to", "to talk", "to see", "to feel").
          // Specifically: for "to feel good" (len=3), it already matched first!
          // For "likes to talk", keep "likes" + "to talk" when "likes to" is immediately followed by an infinitive verb,
          // UNLESS the verb is preceded by an adverb (like "need to simply see" -> "need to" + "simply" + "see").
          const isLikeNeedTo = /^(likes?|needs?|wants?|tries?|starts?)\s+to$/i.test(phraseClean);
          const nextClean = i + len < words.length ? cleanWordEdge(words[i + len]) : '';
          const shouldDeferToInfinitive =
            isLikeNeedTo &&
            nextClean &&
            EN_INFINITIVE_VERB_SET.has(nextClean) &&
            !/^needs?\s+to$/i.test(phraseClean);

          if (!shouldDeferToInfinitive) {
            chunks.push({
              raw: words.slice(i, i + len).join(' '),
              pos: idiom.pos,
              koMeaning: idiom.ko,
              enMeaning: idiom.en ?? phraseClean,
              slotKey: idiom.slotKey,
              isDummySkip: idiom.isDummySkip,
              isIdiom: true,
            });
            i += len;
            matchedIdiom = true;
            break;
          }
        }
      }
    }
    if (matchedIdiom) continue;

    const w0Raw = words[i];
    const w0 = cleanWordEdge(w0Raw);
    const w1Raw = i + 1 < words.length ? words[i + 1] : '';
    const w1 = cleanWordEdge(w1Raw);

    // 2) Infinitive: "to + base verb" (to talk, to see, to feel, to go, ...)
    if (
      w0 === 'to' &&
      w1 &&
      !hasTrailingClausePunct(w0Raw) &&
      !EN_ARTICLES_DETS.has(w1) &&
      (EN_INFINITIVE_VERB_SET.has(w1) || (!EN_NP_STOP_WORDS.has(w1) && !/^[A-Z]/.test(w1Raw) && !w1.endsWith('ly')))
    ) {
      // Only treat "to + X" as infinitive when X is a known verb (avoid merging "to road" if article missing)
      if (EN_INFINITIVE_VERB_SET.has(w1)) {
        chunks.push({
          raw: `${w0Raw} ${w1Raw}`,
          pos: 'VERB',
          enMeaning: `to ${w1}`,
          isIdiom: true,
        });
        i += 2;
        continue;
      }
    }

    // 3) Progressive / passive / modal auxiliary phrase: "is rocking", "is falling", "can see"
    if (
      EN_BE_AUX.has(w0) &&
      w1 &&
      !hasTrailingClausePunct(w0Raw) &&
      (w1.endsWith('ing') ||
        (w0 !== 'is' && w0 !== 'are' && w0 !== 'was' && w0 !== 'were' && EN_INFINITIVE_VERB_SET.has(w1)))
    ) {
      chunks.push({
        raw: `${w0Raw} ${w1Raw}`,
        pos: 'VERB',
        enMeaning: `${w0} ${w1}`,
        isIdiom: true,
      });
      i += 2;
      continue;
    }

    // 4) Article / Determiner / Possessive + (0~2 adjectives/modifiers) + Noun -> 1 chunk (0 standalone articles!)
    if (EN_ARTICLES_DETS.has(w0) && i + 1 < words.length && !hasTrailingClausePunct(w0Raw)) {
      let end = i + 1;
      while (
        end + 1 < words.length &&
        end - i < 3 &&
        !hasTrailingClausePunct(words[end]) &&
        !EN_NP_STOP_WORDS.has(cleanWordEdge(words[end + 1])) &&
        !EN_ARTICLES_DETS.has(cleanWordEdge(words[end + 1]))
      ) {
        const curRaw = words[end];
        const curClean = cleanWordEdge(curRaw);
        const nextClean = cleanWordEdge(words[end + 1]);
        const isModifier =
          /^[A-Z]/.test(curRaw) ||
          EN_MODIFIER_HINT_RE.test(curClean) ||
          /(?:y|al|ic|ous|ful|less|ive|ish|ern|ly|ed|ing|th)$/i.test(curClean);
        if (isModifier && !EN_NP_STOP_WORDS.has(nextClean)) {
          end++;
          if (hasTrailingClausePunct(words[end])) break;
        } else {
          break;
        }
      }
      chunks.push({
        raw: words.slice(i, end + 1).join(' '),
        pos: 'NOUN',
        enMeaning: words.slice(i, end + 1).map(cleanWordEdge).join(' '),
      });
      i = end + 1;
      continue;
    }

    // 5) Bare Adjective + Noun compound in English (e.g., "hot tea", "warm bread", "freshly baked donuts")
    if (
      !hasTrailingClausePunct(w0Raw) &&
      i + 1 < words.length &&
      EN_MODIFIER_HINT_RE.test(w0) &&
      !EN_NP_STOP_WORDS.has(w1) &&
      !EN_ARTICLES_DETS.has(w1) &&
      !EN_INFINITIVE_VERB_SET.has(w1)
    ) {
      let end = i + 1;
      if (
        end + 1 < words.length &&
        !hasTrailingClausePunct(words[end]) &&
        EN_MODIFIER_HINT_RE.test(cleanWordEdge(words[end])) &&
        !EN_NP_STOP_WORDS.has(cleanWordEdge(words[end + 1]))
      ) {
        end++;
      }
      chunks.push({
        raw: words.slice(i, end + 1).join(' '),
        pos: 'NOUN',
        enMeaning: words.slice(i, end + 1).map(cleanWordEdge).join(' '),
      });
      i = end + 1;
      continue;
    }

    chunks.push({ raw: w0Raw });
    i++;
  }

  return chunks;
}

export function chunkEnglishUniversal(sentence: string): string[] {
  return chunkEnglishUniversalWithHints(sentence).map((c) => c.raw);
}

// ============================================================================
// 3. MULTILINGUAL TARGET CHUNKER (ARTICLE + NP, COMPOUND NP, MULTI-WORD IDIOMS)
// ============================================================================

const GERMANIC_DE_BLOCKS = new Set(['B08', 'B09', 'N03', 'N04', 'N45']);
const DUTCH_FRYSK_BLOCKS = new Set(['N37', 'N38', 'N39', 'FY']);
const NORDIC_BLOCKS = new Set(['N40', 'N41']);
const ROMANCE_ES_PT_BLOCKS = new Set(['B20', 'B21', 'B22', 'B23']);
const ROMANCE_FR_IT_BLOCKS = new Set(['B19']);
const GREEK_BLOCKS = new Set(['N46']);
const SEMITIC_BLOCKS = new Set(['B10', 'B11', 'B12', 'N05', 'N06', 'N47']);

const DE_ARTICLES = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einem', 'einen', 'einer', 'eines',
  'am', 'im', 'zum', 'zur', 'vom', 'beim', 'ins', 'ans', 'sein', 'seine', 'seinem', 'seinen',
  'mein', 'meine', 'ihr', 'ihre', 'dieser', 'diesem', 'diese', 'dieses', 'de', 'dat', 'een', 'ene',
  'en', 'a', 'd', 'da', 'des',
]);

const NL_FY_ARTICLES = new Set([
  'de', 'het', "'t", 'een', 'it', 'deze', 'dit', 'dizze', 'dat', 'zijn', 'zyn', 'syn', 'haar',
  'mijn', 'myn', 'ons', 'hun', 'ien',
]);

const NORDIC_ARTICLES = new Set([
  'en', 'ett', 'et', 'ei', 'den', 'det', 'de', 'denna', 'detta', 'denne', 'disse',
  'hans', 'hennes', 'sin', 'sitt', 'sina', 'min', 'mitt', 'vår',
]);

const ES_PT_ARTICLES = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'al', 'del', 'su', 'sus', 'mi', 'mis',
  'este', 'esta', 'estos', 'estas', 'ese', 'esa',
  'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'do', 'da', 'dos', 'das',
  'no', 'na', 'nos', 'nas', 'ao', 'aos', 'à', 'às', 'seu', 'sua', 'seus', 'suas', 'meu', 'minha',
]);

const FR_IT_ARTICLES = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'au', 'aux', 'du', 'son', 'sa', 'ses', 'mon', 'ma',
  'ce', 'cet', 'cette', 'ces', 'notre', 'votre', 'leur',
  'il', 'lo', 'i', 'gli', 'uno', 'del', 'dello', 'della', 'dei', 'degli', 'delle',
  'al', 'allo', 'alla', 'nel', 'nello', 'nella', 'sul', 'sullo', 'sulla', 'suo', 'sua',
  'questo', 'questa', 'questi', 'queste',
]);

const EL_ARTICLES = new Set([
  'ο', 'η', 'το', 'οι', 'αι', 'τα', 'τον', 'την', 'τη', 'του', 'της', 'των', 'τους', 'τις', 'τας',
  'τω', 'τηι', 'τοις', 'ταις', 'ενας', 'ενα', 'μια', 'εναν',
  'αυτο', 'αυτη', 'αυτος', 'αυτα', 'αυτοι', 'στον', 'στην', 'στο',
]);

const GENERIC_TARGET_BREAK_WORDS = new Set([
  'und', 'oder', 'aber', 'doch', 'in', 'an', 'auf', 'mit', 'von', 'für', 'zu', 'über', 'bei',
  'ist', 'sind', 'war', 'sitzt', 'trinkt', 'schaut', 'weht', 'liebt', 'geht', 'schaukelt', 'braucht',
  'en', 'of', 'maar', 'met', 'van', 'voor', 'op', 'aan', 'bij', 'over', 'naar', 'zit', 'drinkt', 'kijkt',
  'och', 'og', 'men', 'med', 'på', 'av', 'för', 'for', 'til', 'till', 'om', 'är', 'er',
  'y', 'e', 'o', 'u', 'pero', 'mas', 'con', 'com', 'para', 'por', 'de', 'em', 'en', 'es', 'é', 'está',
  'et', 'ou', 'mais', 'avec', 'dans', 'sur', 'pour', 'par', 'est', 'sont', 'e', 'ma', 'con', 'per', 'è',
  'και', 'αλλά', 'με', 'σε', 'για', 'από', 'είναι',
  'и', 'но', 'а', 'или', 'в', 'на', 'с', 'со', 'у', 'к', 'о', 'об', 'для', 'от', 'до', 'где', 'когда', 'тогда',
  'i', 'a', 'ale', 'z', 'w', 'we', 'na', 'do', 'o', 'przy', 'gdzie', 'kiedy', 'wtedy', 'jest', 'są',
  'ja', 'mutta', 'tai', 'on', 'ovat', 'kun', 'silloin', 'missä',
  'va', 'ва', 'аммо', 'лекин', 'мен', 'бен', 'пен', 'бірақ', 'და', 'მაგრამ', 'و', 'لكن', 'ولكن', 'في', 'على', 'من', 'إلى', 'عن',
]);

// Target-language multi-word verbal idioms & fixed expressions (1 chunk!)
interface TargetMultiwordSpec {
  pattern: RegExp;
  pos: CanonicalPosId;
  ko: string;
  en: string;
  slotKey?: string;
}

const TARGET_MULTIWORD_IDIOMS: TargetMultiwordSpec[] = [
  // Spanish / Portuguese / French / Italian
  { pattern: /^largo\s+y\s+tendido$/i, pos: 'ADV', ko: '오랫동안/길게', en: 'at length', slotKey: 'SLOT_AT_LENGTH' },
  { pattern: /^se\s+(balancea|mece|balança|balance|dondola)$/i, pos: 'VERB', ko: '흔들리다', en: 'is rocking', slotKey: 'SLOT_ROCKING' },
  { pattern: /^(sentirse|sentir-se)\s+(bien|bem)$/i, pos: 'VERB', ko: '기분이 좋다', en: 'feel good', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^se\s+sentir\s+bien$/i, pos: 'VERB', ko: '기분이 좋다', en: 'feel good', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^sentirsi\s+bene$/i, pos: 'VERB', ko: '기분이 좋다', en: 'feel good', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^(le|gli)\s+(gusta|piace)$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^gosta\s+de$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^(ahora|ahorita)\s+mismo$/i, pos: 'ADV', ko: '지금 바로', en: 'right now', slotKey: 'CONCEPT_NOW' },
  { pattern: /^por\s+supuesto$/i, pos: 'ADV', ko: '물론', en: 'of course', slotKey: 'SLOT_OF_COURSE' },
  { pattern: /^para\s+que$/i, pos: 'CONJ', ko: '~하기 위해', en: 'so that', slotKey: 'SLOT_SO_THAT' },
  { pattern: /^mira\s+(hacia|a)$/i, pos: 'VERB', ko: '바라보다', en: 'looks at', slotKey: 'SLOT_LOOK_AT' },
  { pattern: /^olha\s+para$/i, pos: 'VERB', ko: '바라보다', en: 'looks at', slotKey: 'SLOT_LOOK_AT' },
  // Polish / Silesian / Goral
  { pattern: /^kołysze\s+się$/i, pos: 'VERB', ko: '흔들리다', en: 'is rocking', slotKey: 'SLOT_ROCKING' },
  { pattern: /^udaje\s+się$/i, pos: 'VERB', ko: '향하다/가다', en: 'goes', slotKey: 'SLOT_GOES' },
  { pattern: /^czuć\s+się\s+dobrze$/i, pos: 'VERB', ko: '기분이 좋다', en: 'feel good', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^czuje\s+się$/i, pos: 'VERB', ko: '느끼다', en: 'feels', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^patrzy\s+na$/i, pos: 'VERB', ko: '바라보다', en: 'looks at', slotKey: 'SLOT_LOOK_AT' },
  // German / Dutch / Frysk / Nordic
  { pattern: /^sich\s+(gut|wohl)\s+fühlen$/i, pos: 'VERB', ko: '기분이 좋다', en: 'feel good', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^schaut\s+auf$/i, pos: 'VERB', ko: '바라보다', en: 'looks at', slotKey: 'SLOT_LOOK_AT' },
  { pattern: /^kijkt\s+naar$/i, pos: 'VERB', ko: '바라보다', en: 'looks at', slotKey: 'SLOT_LOOK_AT' },
  { pattern: /^tycker\s+om$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^liker\s+å$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^jüst\s+nu$/i, pos: 'ADV', ko: '지금 바로', en: 'right now', slotKey: 'CONCEPT_NOW' },
  { pattern: /^heel\s+erg$/i, pos: 'ADV', ko: '매우/정말', en: 'very', slotKey: 'CONCEPT_REALLY' },
  // Russian / Pomor / Uzbek / Kazakh / Georgian / Chagatai
  { pattern: /^баско\s+да\s+гоже$/i, pos: 'ADJ', ko: '아름답고 좋다', en: 'lovely and good', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^порато\s+баско$/i, pos: 'ADJ', ko: '매우 좋다', en: 'very good', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^яхши\s+кўради(лар)?$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^yaxshi\s+ko['ʻ’]radi(lar)?$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^жақсы\s+көреді$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^жақсы\s+көру$/i, pos: 'VERB', ko: '좋아하다', en: 'likes to', slotKey: 'SLOT_LIKE_TO' },
  { pattern: /^қарап\s+отыр$/i, pos: 'VERB', ko: '바라보고 있다', en: 'looks at', slotKey: 'SLOT_LOOK_AT' },
  { pattern: /^қараб\s+туради$/i, pos: 'VERB', ko: '바라보다', en: 'looks at', slotKey: 'SLOT_LOOK_AT' },
  { pattern: /^ҳис\s+қилиш$/i, pos: 'VERB', ko: '느끼다', en: 'feel', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^сезіну\s+үшін$/i, pos: 'VERB', ko: '느끼기 위해', en: 'to feel', slotKey: 'SLOT_FEEL_GOOD' },
  { pattern: /^истеъмол\s+қилишни$/i, pos: 'VERB', ko: '먹는 것을', en: 'eating', slotKey: 'SLOT_EAT' },
];

// Article-less & compound NP patterns (Adj + Noun or Arabic/Hebrew Noun + Adj)
const COMPOUND_NP_PATTERNS: Array<{ pattern: RegExp; pos: CanonicalPosId; ko: string; en: string; slotKey?: string }> = [
  // White Sea
  { pattern: /^(белого|бе́лого|белому|белое|белым|бєлово)\s+(моря|мо́ря|море|мо́ре|морю)$/i, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^(białym|białego|białe)\s+(morzem|morza|morze)$/i, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^(valkoisen|valkoinen)\s+(meren|meri)$/i, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^(baltās|baltā)\s+(jūras|jūra)$/i, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^(baltosios|baltoji)\s+(jūros|jūra)$/i, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^(البحر|بحر)\s+الأبيض$/u, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^הים\s+הלבן$/u, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^(оқ|ақ|oq)\s+(денгиз|теңіз|dengiz)/i, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  { pattern: /^თეთრი\s+ზღვ/u, pos: 'NOUN', ko: '백해', en: 'White Sea', slotKey: 'SLOT_WHITE_SEA' },
  // Kind man
  { pattern: /^(добрый|до́брый)\s+(человек|чело́ве́к|целовек|цело́ве́к)$/i, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  { pattern: /^dobry\s+człowiek$/i, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  { pattern: /^(hyvä|kiltti)\s+ihminen$/i, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  { pattern: /^(labs|laipns)\s+cilvēks$/i, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  { pattern: /^geras\s+žmogus$/i, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  { pattern: /^(الرجل|رجل)\s+(الطيب|طيب)$/u, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  { pattern: /^(меҳрибон|мейірімді|mehribon)\s+(одам|адам|odam|киши)/i, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  { pattern: /^კეთილი\s+(კაცი|ადამიანი)/u, pos: 'NOUN', ko: '선한 사람', en: 'kind man', slotKey: 'SLOT_KIND_MAN' },
  // Hot tea
  { pattern: /^(горячий|го́рячий|го́ря́чий|горяций|го́ряций|го́ря́ций)\s+(чай|ча́й|цай|цай-от|ца́й-о́т)$/i, pos: 'NOUN', ko: '뜨거운 차', en: 'hot tea', slotKey: 'SLOT_HOT_TEA' },
  { pattern: /^gorąc(ą|a)\s+herbat(ę|a)$/i, pos: 'NOUN', ko: '뜨거운 차', en: 'hot tea', slotKey: 'SLOT_HOT_TEA' },
  { pattern: /^kuum(aa|a)\s+tee(tä)?$/i, pos: 'NOUN', ko: '뜨거운 차', en: 'hot tea', slotKey: 'SLOT_HOT_TEA' },
  { pattern: /^karst(u|a|ą)\s+(tēju|tēja|arbatą|arbata)$/i, pos: 'NOUN', ko: '뜨거운 차', en: 'hot tea', slotKey: 'SLOT_HOT_TEA' },
  { pattern: /^(الشاي|شاي)\s+(الساخن|ساخن)$/u, pos: 'NOUN', ko: '뜨거운 차', en: 'hot tea', slotKey: 'SLOT_HOT_TEA' },
  { pattern: /^(иссиқ|ыстық|issiq)\s+(чой|шай|choy)/i, pos: 'NOUN', ko: '뜨거운 차', en: 'hot tea', slotKey: 'SLOT_HOT_TEA' },
  { pattern: /^ცხელ[ია]?\s+ჩა/u, pos: 'NOUN', ko: '뜨거운 차', en: 'hot tea', slotKey: 'SLOT_HOT_TEA' },
  // Northern wind
  { pattern: /^(северный|се́верный)\s+(ветер|ве́тер)$/i, pos: 'NOUN', ko: '북풍', en: 'northern wind', slotKey: 'SLOT_NORTH_WIND' },
  { pattern: /^północny\s+wiatr$/i, pos: 'NOUN', ko: '북풍', en: 'northern wind', slotKey: 'SLOT_NORTH_WIND' },
  { pattern: /^ziemeļu\s+vējš$/i, pos: 'NOUN', ko: '북풍', en: 'northern wind', slotKey: 'SLOT_NORTH_WIND' },
  { pattern: /^šiaurės\s+vėjas$/i, pos: 'NOUN', ko: '북풍', en: 'northern wind', slotKey: 'SLOT_NORTH_WIND' },
  { pattern: /^(الرياح|رياح|الريح)\s+(الشمالية|شمالية)$/u, pos: 'NOUN', ko: '북풍', en: 'northern wind', slotKey: 'SLOT_NORTH_WIND' },
  { pattern: /^(шимолий|солтүстік|shimoliy)\s+(шамол|жел|shamol)/i, pos: 'NOUN', ko: '북풍', en: 'northern wind', slotKey: 'SLOT_NORTH_WIND' },
  { pattern: /^ჩრდილოეთის\s+ქარ/u, pos: 'NOUN', ko: '북풍', en: 'northern wind', slotKey: 'SLOT_NORTH_WIND' },
  // Old fisherman
  { pattern: /^(старый|ста́рый)\s+(рыбак|рыба́к)$/i, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  { pattern: /^stary\s+rybak$/i, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  { pattern: /^vanha\s+kalastaja$/i, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  { pattern: /^vecs\s+zvejnieks$/i, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  { pattern: /^senas\s+žvejys$/i, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  { pattern: /^(الصياد|صياد)\s+(العجوز|عجوز)$/u, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  { pattern: /^(қари|қарт|keksa|qari)\s+(балиқчи|балықшы|baliqchi)/i, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  { pattern: /^მოხუცი\s+მეთევზ/u, pos: 'NOUN', ko: '늙은 어부', en: 'old fisherman', slotKey: 'SLOT_OLD_FISHERMAN' },
  // Large pier
  { pattern: /^(большого|бо́льшо́го́|большово)\s+(причала|прича́ла|прицала|прица́ла)$/i, pos: 'NOUN', ko: '큰 부두', en: 'large pier', slotKey: 'SLOT_LARGE_PIER' },
  { pattern: /^duż(ego|ym)\s+(molo|mola|przystani)$/i, pos: 'NOUN', ko: '큰 부두', en: 'large pier', slotKey: 'SLOT_LARGE_PIER' },
  { pattern: /^suuren\s+laiturin$/i, pos: 'NOUN', ko: '큰 부두', en: 'large pier', slotKey: 'SLOT_LARGE_PIER' },
  { pattern: /^(الرصيف|رصيف)\s+(الكبير|كبير)$/u, pos: 'NOUN', ko: '큰 부두', en: 'large pier', slotKey: 'SLOT_LARGE_PIER' },
  { pattern: /^(катта|үлкен|katta)\s+(пирс|причал|айлақ|bandargoh|prichal)/i, pos: 'NOUN', ko: '큰 부두', en: 'large pier', slotKey: 'SLOT_LARGE_PIER' },
  { pattern: /^დიდ[ია]?\s+ნავმისადგომ/u, pos: 'NOUN', ko: '큰 부두', en: 'large pier', slotKey: 'SLOT_LARGE_PIER' },
  // His boat
  { pattern: /^(его|его́|єво)\s+(лодка|ло́дка|лодка-та|ло́дка-та)$/i, pos: 'NOUN', ko: '그의 배', en: 'his boat', slotKey: 'SLOT_HIS_BOAT' },
  { pattern: /^jego\s+łódka$/i, pos: 'NOUN', ko: '그의 배', en: 'his boat', slotKey: 'SLOT_HIS_BOAT' },
  { pattern: /^hänen\s+veneensä$/i, pos: 'NOUN', ko: '그의 배', en: 'his boat', slotKey: 'SLOT_HIS_BOAT' },
  { pattern: /^(унинг|оның|uning)\s+(қайиғи|қайығы|qayig)/i, pos: 'NOUN', ko: '그의 배', en: 'his boat', slotKey: 'SLOT_HIS_BOAT' },
  { pattern: /^მისი\s+ნავ/u, pos: 'NOUN', ko: '그의 배', en: 'his boat', slotKey: 'SLOT_HIS_BOAT' },
  // Warm bread / fresh donuts / this bakery (Preset 1 & 2)
  { pattern: /^(тёплый|тёплая|теплый|теплая)\s+(хлеб|булка|батон)$/i, pos: 'NOUN', ko: '따뜻한 빵', en: 'warm bread', slotKey: 'CONCEPT_BREAD' },
  { pattern: /^(свежие|свежий)\s+(пышки|пончики)$/i, pos: 'NOUN', ko: '신선한 도넛', en: 'fresh donuts', slotKey: 'CONCEPT_DONUTS' },
  { pattern: /^(الخبز|خبز|العيش)\s+(الدافئ|دافئ|السخن|سخن)$/u, pos: 'NOUN', ko: '따뜻한 빵', en: 'warm bread', slotKey: 'CONCEPT_BREAD' },
  { pattern: /^(هذا|هذه)\s+(المخبز|الفرن)$/u, pos: 'NOUN', ko: '이 빵집', en: 'this bakery', slotKey: 'CONCEPT_BAKERY' },
];

function getArticleSetForBlock(blockId: string): Set<string> | null {
  if (GERMANIC_DE_BLOCKS.has(blockId)) return DE_ARTICLES;
  if (DUTCH_FRYSK_BLOCKS.has(blockId)) return NL_FY_ARTICLES;
  if (NORDIC_BLOCKS.has(blockId)) return NORDIC_ARTICLES;
  if (ROMANCE_ES_PT_BLOCKS.has(blockId)) return ES_PT_ARTICLES;
  if (ROMANCE_FR_IT_BLOCKS.has(blockId)) return FR_IT_ARTICLES;
  if (GREEK_BLOCKS.has(blockId)) return EL_ARTICLES;
  return null;
}

function stripDiacriticsForMatch(s: string): string {
  // Strip Arabic harakat, Hebrew niqqud, acute accent (U+0301), and Greek polytonic/monotonic combining marks
  // while preserving Cyrillic й (U+0306) and ё (U+0308).
  const isGreek = /[\u0370-\u03FF\u1F00-\u1FFF]/.test(s);
  const base = isGreek ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s;
  return base
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/\u0301/g, '');
}

/**
 * [V1.05] Universal Target Phrase Chunker:
 * - Article-bearing languages: 0 standalone articles; merges article/det/contracted-prep + (adj) + noun.
 * - All languages: merges multi-word idioms, reflexive verbs, and corresponding compound NPs.
 */
export function chunkTargetUniversalWithHints(
  rawTokens: string[],
  blockId: string,
): UniversalPhraseHint[] {
  if (blockId === 'B13' || blockId === 'B14' || blockId === 'B15') {
    return chunkEnglishUniversalWithHints(rawTokens.join(' '));
  }

  const articleSet = getArticleSetForBlock(blockId);
  const isSemitic = SEMITIC_BLOCKS.has(blockId);
  const chunks: UniversalPhraseHint[] = [];
  let i = 0;

  while (i < rawTokens.length) {
    // 1) Multi-word target idioms (3-word then 2-word)
    let matched = false;
    for (const len of [3, 2]) {
      if (i + len <= rawTokens.length) {
        let crossesPunct = false;
        for (let k = 0; k < len - 1; k++) {
          if (hasTrailingClausePunct(rawTokens[i + k])) {
            crossesPunct = true;
            break;
          }
        }
        if (crossesPunct) continue;

        const phraseNorm = stripDiacriticsForMatch(
          rawTokens.slice(i, i + len).map(cleanWordEdge).join(' '),
        );
        const idiom = TARGET_MULTIWORD_IDIOMS.find((m) => m.pattern.test(phraseNorm));
        if (idiom) {
          chunks.push({
            raw: rawTokens.slice(i, i + len).join(' '),
            pos: idiom.pos,
            koMeaning: idiom.ko,
            enMeaning: idiom.en,
            slotKey: idiom.slotKey,
            isIdiom: true,
          });
          i += len;
          matched = true;
          break;
        }
        if (len === 2) {
          const npHit = COMPOUND_NP_PATTERNS.find((m) => m.pattern.test(phraseNorm));
          if (npHit) {
            chunks.push({
              raw: rawTokens.slice(i, i + 2).join(' '),
              pos: npHit.pos,
              koMeaning: npHit.ko,
              enMeaning: npHit.en,
              slotKey: npHit.slotKey,
            });
            i += 2;
            matched = true;
            break;
          }
        }
      }
    }
    if (matched) continue;

    const w0Raw = rawTokens[i];
    const w0 = stripDiacriticsForMatch(cleanWordEdge(w0Raw));
    const w1Raw = i + 1 < rawTokens.length ? rawTokens[i + 1] : '';
    const w1 = stripDiacriticsForMatch(cleanWordEdge(w1Raw));

    // 2) Article-bearing blocks: NEVER emit a standalone article/det/contracted-prep!
    // Special guard: Frysk "in" = indefinite article "a"; Dutch "in" = preposition "in".
    const isFryskIndefArticle = blockId === 'FY' && w0 === 'in';
    const isArticleOrContracted =
      Boolean(articleSet && (articleSet.has(w0) || isFryskIndefArticle)) &&
      // Guard Spanish/Italian "a"/"e"/"o" conjunctions vs Portuguese "o"/"a" articles:
      !(blockId === 'B20' && (w0 === 'a' || w0 === 'o')) &&
      !(blockId === 'B21' && (w0 === 'a' || w0 === 'o')) &&
      !(blockId === 'B22' && (w0 === 'a' || w0 === 'o')) &&
      // Guard Dutch/German "en" (Dutch "en" = "and")
      !(DUTCH_FRYSK_BLOCKS.has(blockId) && w0 === 'en') &&
      // Guard Greek "του" when post-nominal after a noun (only merge when before a non-break word)
      !(GREEK_BLOCKS.has(blockId) && w0 === 'του' && hasTrailingClausePunct(w0Raw));

    if (
      isArticleOrContracted &&
      i + 1 < rawTokens.length &&
      !hasTrailingClausePunct(w0Raw) &&
      !GENERIC_TARGET_BREAK_WORDS.has(w1)
    ) {
      let end = i + 1;
      // Check if an adjective sits between article and noun (e.g., "der alte Fischer", "am Weißen Meer", "le grand quai")
      // Or Romance post-nominal adjective ("el Mar Blanco", "un hombre bueno", "le vent nordique")
      while (
        end + 1 < rawTokens.length &&
        end - i < 2 &&
        !hasTrailingClausePunct(rawTokens[end])
      ) {
        const curClean = stripDiacriticsForMatch(cleanWordEdge(rawTokens[end]));
        const nextClean = stripDiacriticsForMatch(cleanWordEdge(rawTokens[end + 1]));
        if (
          !nextClean ||
          GENERIC_TARGET_BREAK_WORDS.has(nextClean) ||
          (articleSet && articleSet.has(nextClean))
        ) {
          break;
        }
        const isGermanicMod =
          (GERMANIC_DE_BLOCKS.has(blockId) || DUTCH_FRYSK_BLOCKS.has(blockId) || NORDIC_BLOCKS.has(blockId)) &&
          (/(?:e|en|er|es|em|a|igt|isk|sk)$/i.test(curClean) || /^[A-ZÄÖÜ]/.test(rawTokens[end + 1]));
        const isRomancePostAdj =
          (ROMANCE_ES_PT_BLOCKS.has(blockId) || ROMANCE_FR_IT_BLOCKS.has(blockId)) &&
          /(?:blanc[oa]|negro|buen[oa]|grand[e]?|viej[oa]|caliente|quente|chaud[e]?|froid[e]?|norte|nord|antigo|novo|grande|grande|bel[la]?|bon[ne]?|petit[e]?|vieux|vieille|fresco|caldo)$/i.test(
            nextClean,
          );
        const isGreekMod =
          GREEK_BLOCKS.has(blockId) && /(?:ός|ή|ό|ος|η|ο|ού|ής|ών|οί|ές|ά)$/i.test(curClean);

        if (isGermanicMod || isRomancePostAdj || isGreekMod) {
          end++;
          if (hasTrailingClausePunct(rawTokens[end])) break;
        } else {
          break;
        }
      }
      chunks.push({
        raw: rawTokens.slice(i, end + 1).join(' '),
        pos: 'NOUN',
      });
      i = end + 1;
      continue;
    }

    // 3) Semitic (Arabic / Hebrew): Definite Noun + Definite Adjective (ال... ال... / ה... ה...) -> 1 chunk
    if (
      isSemitic &&
      i + 1 < rawTokens.length &&
      !hasTrailingClausePunct(w0Raw) &&
      !GENERIC_TARGET_BREAK_WORDS.has(w0) &&
      !GENERIC_TARGET_BREAK_WORDS.has(w1)
    ) {
      const arDefPair = /^(?:ال|وال|بال|لل|كال)/.test(w0) && /^ال/.test(w1);
      const heDefPair = /^ה/.test(w0) && /^ה/.test(w1);
      if (arDefPair || heDefPair) {
        chunks.push({
          raw: `${w0Raw} ${w1Raw}`,
          pos: 'NOUN',
        });
        i += 2;
        continue;
      }
    }

    chunks.push({ raw: w0Raw });
    i++;
  }

  return chunks;
}

// ============================================================================
// 4. MISTRANSLATION SANITIZER & PURE KOREAN KO_SOV ROW 2 GUARD
// ============================================================================

/**
 * Fix known broken dictionary/GTX mistranslations caught in QA:
 * - Russian/Pomor "с" -> "with" (NEVER "second")
 * - Polish "jest" / Slavic "je" -> "is" (NEVER "taste")
 * - Latvian "ar" -> "with" (NEVER "with the ambassador")
 * - Dutch/Nordic/EN "over" -> "about/over" (NEVER "disappeared")
 */
export function sanitizeKnownMistranslation(
  rawSurface: string,
  gloss: string,
  blockId: string,
  wantKorean: boolean,
): string {
  const clean = stripDiacriticsForMatch(cleanWordEdge(rawSurface));
  const gLow = (gloss || '').trim().toLowerCase();

  // Bug A: Russian/Pomor preposition "с" / "со" -> NEVER "second"
  if ((clean === 'с' || clean === 'со') && (blockId === 'B06' || blockId === 'B07' || blockId === 'N43')) {
    if (!gLow || gLow === 'second' || gLow === 'c' || gLow === 's') {
      return wantKorean ? '~와 함께' : 'with';
    }
  }

  // Bug B: Polish/Slavic copula "jest" / "je" -> NEVER "taste"
  if ((clean === 'jest' || clean === 'je') && (blockId === 'B03' || blockId === 'B04' || blockId === 'B05' || blockId === 'N01')) {
    if (!gLow || gLow.includes('taste')) {
      return wantKorean ? '~이다' : 'is';
    }
  }

  // Bug C: Latvian preposition "ar" -> NEVER "with the ambassador"
  if (clean === 'ar' && (blockId === 'N48' || blockId === 'N49')) {
    if (!gLow || gLow.includes('ambassador')) {
      return wantKorean ? '~와 함께' : 'with';
    }
  }

  // Bug D: Dutch/Frysk/Nordic/English "over" -> NEVER "disappeared"
  if (clean === 'over' && (gLow.includes('disappear') || gLow === 'gone')) {
    return wantKorean ? '~에 대해' : 'about';
  }

  // General blocker for "with the ambassador" or "disappeared" on short prepositions
  if (gLow.includes('with the ambassador')) {
    return wantKorean ? '~와 함께' : 'with';
  }
  if (clean === 'с' && gLow === 'second') {
    return wantKorean ? '~와 함께' : 'with';
  }

  return gloss;
}

/**
 * Fallback EN -> KO gloss table specifically for KO_SOV blocks (Uzbek, Kazakh, Georgian,
 * Chagatai, Turkish, Sanskrit, Bengali, Tibetan) so English words like "quiet",
 * "well/enjoy", "and", "at bakery" NEVER leak into Row 2!
 */
const KO_SOV_RESIDUAL_EN_TO_KO: Record<string, string> = {
  and: '그리고/와',
  but: '하지만',
  yet: '하지만',
  'yet/but': '하지만',
  or: '또는',
  quiet: '고요한',
  calm: '잔잔한/고요한',
  calmly: '고요하게/잔잔히',
  quietly: '조용히',
  well: '잘/좋게',
  'well/enjoy': '좋아하다/잘',
  enjoy: '즐기다/좋아하다',
  'enjoy/like': '좋아하다',
  'like/enjoy': '좋아하다',
  'love/enjoy': '사랑하다/좋아하다',
  like: '좋아하다',
  likes: '좋아한다',
  'likes to': '좋아하다',
  love: '사랑하다',
  loves: '사랑한다',
  good: '좋은/맛있는',
  delicious: '맛있는',
  'most delicious': '가장 맛있는',
  warm: '따뜻한',
  hot: '뜨거운',
  cold: '추운',
  fresh: '신선한',
  baked: '구운',
  bread: '빵',
  donuts: '도넛',
  donut: '도넛',
  bakery: '빵집',
  'at bakery': '빵집에서',
  'in bakery': '빵집에서',
  now: '지금',
  right: '바로',
  'right now': '지금 바로',
  this: '이',
  'in this': '이',
  really: '정말',
  very: '매우',
  'really/very': '정말/매우',
  most: '가장',
  rain: '비',
  falling: '내리다',
  'is/keeps': '~하고 있다',
  is: '~이다',
  are: '~이다',
  be: '~이다',
  remain: '남아 있다',
  'remain/exist': '남아 있다',
  still: '아직/여전히',
  borscht: '보르시치',
  curb: '연석',
  'on curb': '연석 위에',
  entrance: '현관',
  'outside/front': '바깥/앞',
  morning: '아침',
  'in morning': '아침에',
  truth: '진실',
  always: '언제나',
  clear: '맑은',
  light: '빛',
  'like light': '빛처럼',
  mind: '마음',
  'the mind': '마음을',
  awakens: '깨운다',
  tomorrow: '내일',
  pharmacy: '약국',
  'at pharmacy': '약국에서',
  schedule: '일정',
  'my schedule': '내 일정을',
  checking: '확인하며',
  elevator: '엘리베이터',
  'by elevator': '엘리베이터로',
  apartment: '아파트',
  'to apartment': '아파트로',
  'go up': '올라가다',
  food: '음식',
  'food/dish': '음식',
  'is food': '음식이다',
  eating: '먹는 것',
  'eating/doing': '먹는 것을',
  'consumption/eat': '섭취/먹기',
  'to eat': '먹기 위해',
  with: '~와 함께',
  in: '~안에',
  on: '~위에',
  at: '~에서',
  to: '~로',
  from: '~에서',
  about: '~에 대해',
  for: '~을 위해',
  sea: '바다',
  'white sea': '백해',
  man: '사람',
  'kind man': '선한 사람',
  window: '창가',
  tea: '차',
  'hot tea': '뜨거운 차',
  milk: '우유',
  road: '길',
  wind: '바람',
  'northern wind': '북풍',
  fisherman: '어부',
  'old fisherman': '늙은 어부',
  pier: '부두',
  'large pier': '큰 부두',
  boat: '배',
  'his boat': '그의 배',
  soul: '마음/영혼',
  beautiful: '아름다운',
  around: '주변',
  sky: '하늘',
  same: '똑같은',
  modern: '현대의',
  leave: '남기다',
  fix: '정비하다',
  chagatai: '차가타이어',
  uzbek: '우즈벡어',
  '16th': '16세기',
  century: '세기',
  form: '형태',
  please: '부탁해요',
  'each other': '서로',
  'at length': '오랫동안',
  'looks at': '바라보다',
  'feel good': '기분이 좋다',
  'is rocking': '흔들리다',
  'so that': '~하기 위해',
  'need to': '~할 필요가 있다',
};

/**
 * Guarantees 0% English word leakage in KO_SOV Row 2:
 * translates any residual English gloss ("quiet", "well/enjoy", "and", etc.) into pure Korean.
 */
export function ensurePureKoreanGlossForKoSov(
  candidate: string,
  fallbackKo?: string,
  posLabelKo?: string,
): string {
  const c = (candidate || '').trim();
  const fb = (fallbackKo || '').trim();

  // If candidate already has Hangul and no stray English slash/words, return as-is
  if (c && /[가-힣]/.test(c) && !/[a-zA-Z]{2,}/.test(c)) {
    return c;
  }

  // Try exact EN -> KO map on candidate
  if (c) {
    const low = c.toLowerCase().replace(/^[\s.,!?;:()"'·]+|[\s.,!?;:()"'·]+$/g, '');
    if (KO_SOV_RESIDUAL_EN_TO_KO[low]) {
      return KO_SOV_RESIDUAL_EN_TO_KO[low];
    }
    // Strip slash variants like "well/enjoy" -> split and map first known Korean term
    if (low.includes('/')) {
      for (const part of low.split('/')) {
        const p = part.trim();
        if (KO_SOV_RESIDUAL_EN_TO_KO[p]) return KO_SOV_RESIDUAL_EN_TO_KO[p];
      }
    }
    // If candidate has mixed Korean + English like "빵집 · bakery", keep Korean half only!
    if (/[가-힣]/.test(c) && /[a-zA-Z]/.test(c)) {
      const koOnly = c
        .replace(/\s*[·/|]\s*[a-zA-Z][a-zA-Z\s'/-]*/g, '')
        .replace(/\([a-zA-Z\s'/-]+\)/g, '')
        .trim();
      if (/[가-힣]/.test(koOnly)) return koOnly;
    }
  }

  if (fb && /[가-힣]/.test(fb) && !/[a-zA-Z]{2,}/.test(fb)) {
    return fb;
  }

  if (fb) {
    const fbLow = fb.toLowerCase().replace(/^[\s.,!?;:()"'·]+|[\s.,!?;:()"'·]+$/g, '');
    if (KO_SOV_RESIDUAL_EN_TO_KO[fbLow]) return KO_SOV_RESIDUAL_EN_TO_KO[fbLow];
  }

  return posLabelKo && /[가-힣]/.test(posLabelKo) ? posLabelKo : '어휘';
}
