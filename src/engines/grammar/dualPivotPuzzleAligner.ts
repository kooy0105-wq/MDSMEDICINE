// MDSMEDICINE · 쥐룡기어 V1.05
// Dual-Pivot Force Matching Engine (EN_SVO vs KO_SOV) + Dynamic Precision POS Taggers
// + Non-Spaced Script Segmenters (Thai / Tibetan / Khmer) + Clause-Anchor Alignment

import type { CanonicalPosId } from './grammarPosColorNormalizer';
import {
  isDialectIntroducerToken,
  resolveUnifiedConcept,
} from './unifiedConceptDictionary';
import type { UniversalPhraseHint } from './universalPhraseChunker';

export type PivotGroup = 'EN_SVO' | 'KO_SOV';

/**
 * Explicit Pivot Routing Map across ALL 49 blocks:
 * - KO_SOV (8 blocks): Georgian(KA), Uzbek(B24), Chagatai 16c(N11), Kazakh(B25),
 *   Sanskrit(B16), Bengali(B17), Tibetan(N07), Turkish(N10)
 * - EN_SVO (41 blocks): All Arabic/Semitic (B10, B11, B12, N05, N06, N47) + all SVO blocks
 */
export const BLOCK_PIVOT_GROUP_MAP: Record<string, PivotGroup> = {
  // KO_SOV (8 blocks)
  KA: 'KO_SOV',
  B24: 'KO_SOV',
  N11: 'KO_SOV',
  B25: 'KO_SOV',
  B16: 'KO_SOV',
  B17: 'KO_SOV',
  N07: 'KO_SOV',
  N10: 'KO_SOV',
  // Internal Korean tier alias
  KO: 'KO_SOV',
  MID_KO: 'KO_SOV',

  // EN_SVO — Semitic (VSO/SVO with VSO cross-swap alignment)
  B10: 'EN_SVO',
  B11: 'EN_SVO',
  B12: 'EN_SVO',
  N05: 'EN_SVO',
  N06: 'EN_SVO',
  N47: 'EN_SVO',

  // EN_SVO — Uralic, Slavic, Germanic, English, Hellenic, Romance, SEA, Baltic (35 blocks)
  B01: 'EN_SVO',
  B02: 'EN_SVO',
  N44: 'EN_SVO',
  B03: 'EN_SVO',
  B04: 'EN_SVO',
  B05: 'EN_SVO',
  N01: 'EN_SVO',
  B06: 'EN_SVO',
  B07: 'EN_SVO',
  N43: 'EN_SVO',
  B08: 'EN_SVO',
  B09: 'EN_SVO',
  N03: 'EN_SVO',
  N04: 'EN_SVO',
  N45: 'EN_SVO',
  N37: 'EN_SVO',
  FY: 'EN_SVO',
  N38: 'EN_SVO',
  N39: 'EN_SVO',
  N40: 'EN_SVO',
  N41: 'EN_SVO',
  B13: 'EN_SVO',
  B14: 'EN_SVO',
  B15: 'EN_SVO',
  N46: 'EN_SVO',
  B18: 'EN_SVO',
  B19: 'EN_SVO',
  B20: 'EN_SVO',
  B21: 'EN_SVO',
  B22: 'EN_SVO',
  B23: 'EN_SVO',
  N08: 'EN_SVO',
  N09: 'EN_SVO',
  N48: 'EN_SVO',
  N49: 'EN_SVO',
};

export const SEMITIC_VSO_BLOCKS = new Set(['B10', 'B11', 'B12', 'N05', 'N06', 'N47']);

export function getBlockPivotGroup(blockId: string): PivotGroup {
  return BLOCK_PIVOT_GROUP_MAP[blockId] ?? 'EN_SVO';
}

export function stripSurfacePunctuation(raw: string): string {
  return raw
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/^[\s.,!?;:()"'«»„“”’‘،؟।॥—–\-·•]+|[\s.,!?;:()"'«»„“”’‘،؟।॥—–\-·•]+$/g, '')
    .trim();
}

export function stripArabicDiacritics(raw: string): string {
  return raw.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
}

// ============================================================================
// 1. NON-SPACED SCRIPT SEGMENTERS (Thai N08, Tibetan N07, Khmer N09)
// ============================================================================

const THAI_SPLIT_KEYWORDS =
  /(และ|หรือ|แต่|เพราะ|ถ้า|เมื่อ|ใน|ของ|เพื่อ|กับ|จาก|ที่|สำหรับ|กรุณา|โปรด|คงไว้|ปล่อยไว้|แก้ไข|ปรับปรุง|เหมือนกัน|เดียวกัน|หรือไม่|ไหม|ศตวรรษ|สมัยใหม่|รูปแบบ|ภาษา|เป็น|คือ|มี)/g;

const TIBETAN_BREAK_SYLLABLES = new Set([
  'གི', 'ཀྱི', 'གྱི', 'ཡི', 'འི', 'ལ', 'ནས', 'ལས', 'དང', 'ཏེ', 'སྟེ', 'དེ',
  'རུ', 'ཏུ', 'དུ', 'སུ', 'ར', 'པ', 'བ', 'མ', 'པའི', 'བའི', 'པར', 'བར',
  'པོ', 'བོ', 'ནི', 'ཀྱང', 'ཡང', 'འང', 'ཞིག', 'ཅིག', 'ཤིག', 'རྣམས', 'ཚོ',
  'རོགས', 'གནང', 'རེད', 'ཡིན', 'མིན', 'འདུག', 'ཡོད', 'མེད', 'སོང', 'བྱུང',
  'དགོས', 'བཞག', 'བཅོས', 'བཟོ', 'སྒྲིག', 'དྲུག', 'པའོ',
]);

function segmentThaiText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Primary: Native Intl.Segmenter('th', { granularity: 'word' })
  try {
    const IntlAny = Intl as unknown as {
      Segmenter?: new (
        locale: string,
        opts: { granularity: 'word' | 'grapheme' | 'sentence' },
      ) => { segment: (input: string) => Iterable<{ segment: string; isWordLike?: boolean }> };
    };
    if (typeof IntlAny.Segmenter === 'function') {
      const segmenter = new IntlAny.Segmenter('th', { granularity: 'word' });
      const rawParts: string[] = [];
      for (const seg of segmenter.segment(trimmed)) {
        const s = seg.segment.trim();
        if (!s) continue;
        // Attach standalone punctuation to previous token
        if (/^[.,!?;:؟،。！？)\]]+$/.test(s) && rawParts.length > 0) {
          rawParts[rawParts.length - 1] += s;
        } else {
          rawParts.push(s);
        }
      }
      if (rawParts.length >= 2) {
        return rawParts;
      }
    }
  } catch {
    // Fall through to regex splitter
  }

  // Fallback Thai clause/keyword splitter
  const splitParts = trimmed
    .split(/\s+/)
    .flatMap((chunk) =>
      chunk.length > 10
        ? chunk
            .replace(THAI_SPLIT_KEYWORDS, ' $1 ')
            .split(/\s+/)
            .filter(Boolean)
        : [chunk],
    );
  return splitParts.filter(Boolean);
}

function segmentKhmerText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const spaceTokens = trimmed.split(/\s+/).filter(Boolean);
  if (spaceTokens.length >= 4 && trimmed.length / spaceTokens.length < 16) {
    return spaceTokens;
  }
  try {
    const IntlAny = Intl as unknown as {
      Segmenter?: new (
        locale: string,
        opts: { granularity: 'word' | 'grapheme' | 'sentence' },
      ) => { segment: (input: string) => Iterable<{ segment: string; isWordLike?: boolean }> };
    };
    if (typeof IntlAny.Segmenter === 'function') {
      const segmenter = new IntlAny.Segmenter('km', { granularity: 'word' });
      const out: string[] = [];
      for (const seg of segmenter.segment(trimmed)) {
        const s = seg.segment.trim();
        if (!s) continue;
        if (/^[.,!?;:។៕)\]]+$/.test(s) && out.length > 0) {
          out[out.length - 1] += s;
        } else {
          out.push(s);
        }
      }
      if (out.length >= 2) return out;
    }
  } catch {
    // Fallback below
  }
  return trimmed
    .replace(/(និង|ឬ|តែ|ក្នុង|នៃ|សម្រាប់|សូម|ទុក|កែ|តើ|ដូចគ្នា|សតវត្ស)/g, ' $1 ')
    .split(/\s+/)
    .filter(Boolean);
}

function segmentTibetanText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Split by shad (། ༎) and whitespace while preserving clause endings
  const clauseParts = trimmed
    .replace(/([།༎༏༐༑༔?!.,;]+)/g, '$1 ')
    .split(/\s+/)
    .filter(Boolean);

  const result: string[] = [];
  for (const part of clauseParts) {
    // Separate trailing shad/punctuation
    const trailingMatch = part.match(/([།༎༏༐༑༔?!.,;]+)$/);
    const trailingPunct = trailingMatch ? trailingMatch[1] : '';
    const body = trailingPunct ? part.slice(0, -trailingPunct.length) : part;

    const syllables = body.split('་').filter(Boolean);
    if (syllables.length <= 2) {
      result.push(part);
      continue;
    }

    let buf: string[] = [];
    for (let i = 0; i < syllables.length; i++) {
      const syl = syllables[i];
      buf.push(syl);
      const isLast = i === syllables.length - 1;
      const isParticleBreak = TIBETAN_BREAK_SYLLABLES.has(syl) && buf.length >= 2;
      const isStandaloneLink =
        (syl === 'དང' || syl === 'ནི' || syl === 'ལ' || syl === 'ནས') && buf.length === 1 && !isLast;
      const reachedMax = buf.length >= 3;

      if (isLast || isParticleBreak || isStandaloneLink || reachedMax) {
        const chunkText = buf.join('་') + (isLast ? trailingPunct || '་' : '་');
        result.push(chunkText);
        buf = [];
      }
    }
    if (buf.length > 0) {
      result.push(buf.join('་') + trailingPunct);
    }
  }

  return result.filter(Boolean);
}

export function segmentTextForGrammar(text: string, blockId: string): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (blockId === 'N08') return segmentThaiText(cleaned);
  if (blockId === 'N07') return segmentTibetanText(cleaned);
  if (blockId === 'N09') return segmentKhmerText(cleaned);
  return cleaned.split(/\s+/).filter(Boolean);
}

// ============================================================================
// 2. ENGLISH PRECISION POS TAGGER (analyzeEnglishPOS)
// ============================================================================

const EN_ARTICLES = new Set(['the', 'a', 'an']);

const EN_DETERMINERS = new Set([
  'this', 'that', 'these', 'those',
  'my', 'your', 'his', 'her', 'its', 'our', 'their',
  'some', 'any', 'every', 'each', 'either', 'neither',
  'many', 'much', 'few', 'several', 'all', 'both', 'no', 'whose', 'which', 'what', 'such',
]);

const EN_PRONOUNS = new Set([
  'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'me', 'him', 'us', 'them',
  'myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'themselves',
  'someone', 'anyone', 'everyone', 'nobody', 'somebody', 'everybody',
  'something', 'anything', 'everything', 'nothing',
  'who', 'whom', 'whoever', 'mine', 'yours', 'hers', 'ours', 'theirs',
]);

const EN_PREPOSITIONS = new Set([
  'in', 'on', 'at', 'for', 'to', 'of', 'with', 'by', 'from', 'about',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'between',
  'under', 'over', 'up', 'down', 'out', 'off', 'near', 'among', 'across',
  'behind', 'beyond', 'around', 'along', 'against', 'within', 'without',
  'toward', 'towards', 'upon', 'onto', 'per', 'via', 'since', 'until', 'till',
  'despite', 'except', 'unlike', 'inside', 'outside', 'throughout', 'beneath',
  'beside', 'besides', 'opposite', 'past', 'plus', 'minus', 'regarding',
  'concerning', 'amid', 'amidst', 'as',
]);

const EN_CONJUNCTIONS = new Set([
  'and', 'or', 'but', 'nor', 'yet', 'so', 'because', 'although', 'though',
  'if', 'unless', 'while', 'whereas', 'whether', 'when', 'whenever',
  'where', 'wherever', 'than', 'however', 'therefore', 'moreover',
  'furthermore', 'nevertheless', 'meanwhile', 'instead', 'otherwise',
]);

const EN_ADVERBS = new Set([
  'please', 'kindly', 'very', 'really', 'just', 'also', 'too', 'still', 'already',
  'always', 'never', 'often', 'sometimes', 'usually', 'rarely', 'seldom',
  'soon', 'now', 'right', 'today', 'tomorrow', 'yesterday',
  'here', 'there', 'everywhere', 'anywhere', 'nowhere', 'somewhere',
  'well', 'badly', 'fast', 'together', 'apart', 'mutually',
  'almost', 'nearly', 'quite', 'rather', 'fairly', 'pretty', 'enough',
  'only', 'even', 'exactly', 'simply', 'merely', 'especially', 'particularly',
  'mainly', 'mostly', 'primarily', 'actually', 'indeed', 'certainly',
  'definitely', 'probably', 'possibly', 'maybe', 'perhaps',
  'not', "n't", 'how', 'why', 'back', 'away', 'forward', 'ahead',
  'anyway', 'thus', 'hence', 'again', 'once', 'twice', 'super', 'ever', 'else',
]);

const EN_INTERJECTIONS = new Set([
  'hey', 'hi', 'hello', 'oh', 'ah', 'wow', 'ouch', 'oops', 'eh',
  'alas', 'bravo', 'cheers', 'thanks', 'sorry', 'okay', 'ok', 'yes',
]);

const EN_VERBS = new Set([
  // Be & auxiliaries
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'do', 'does', 'did', 'done', 'doing',
  'have', 'has', 'had', 'having',
  'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must', 'ought',
  // High-frequency verbs (base + 3sg + past/pp)
  'leave', 'leaves', 'left', 'leaving',
  'fix', 'fixes', 'fixed', 'fixing',
  'keep', 'keeps', 'kept', 'keeping',
  'preserve', 'preserves', 'preserved', 'preserving',
  'maintain', 'maintains', 'maintained', 'maintaining',
  'retain', 'retains', 'retained',
  'revise', 'revises', 'revised', 'revising',
  'refine', 'refines', 'refined', 'refining',
  'adjust', 'adjusts', 'adjusted', 'adjusting',
  'organize', 'organizes', 'organized', 'organizing',
  'arrange', 'arranges', 'arranged',
  'clean', 'cleans', 'cleaned', 'cleaning',
  'edit', 'edits', 'edited', 'editing',
  'update', 'updates', 'updated', 'updating',
  'modify', 'modifies', 'modified',
  'focus', 'focuses', 'focused', 'focusing',
  'check', 'checks', 'checked', 'checking',
  'compare', 'compares', 'compared',
  'match', 'matches', 'matched',
  'translate', 'translates', 'translated',
  'speak', 'speaks', 'spoke', 'spoken', 'speaking',
  'say', 'says', 'said', 'saying',
  'tell', 'tells', 'told', 'telling',
  'talk', 'talks', 'talked', 'talking',
  'ask', 'asks', 'asked', 'asking',
  'answer', 'answers', 'answered',
  'know', 'knows', 'knew', 'known', 'knowing',
  'think', 'thinks', 'thought', 'thinking',
  'believe', 'believes', 'believed',
  'feel', 'feels', 'felt', 'feeling',
  'want', 'wants', 'wanted', 'wanting',
  'need', 'needs', 'needed', 'needing',
  'like', 'likes', 'liked',
  'love', 'loves', 'loved',
  'hate', 'hates', 'hated',
  'prefer', 'prefers', 'preferred',
  'wish', 'wishes', 'wished',
  'hope', 'hopes', 'hoped',
  'try', 'tries', 'tried', 'trying',
  'use', 'uses', 'used', 'using',
  'make', 'makes', 'made', 'making',
  'take', 'takes', 'took', 'taken', 'taking',
  'give', 'gives', 'gave', 'given', 'giving',
  'get', 'gets', 'got', 'gotten', 'getting',
  'put', 'puts', 'putting',
  'set', 'sets', 'setting',
  'let', 'lets', 'letting',
  'see', 'sees', 'saw', 'seen', 'seeing',
  'look', 'looks', 'looked', 'looking',
  'watch', 'watches', 'watched',
  'hear', 'hears', 'heard', 'hearing',
  'listen', 'listens', 'listened',
  'read', 'reads', 'reading',
  'write', 'writes', 'wrote', 'written', 'writing',
  'learn', 'learns', 'learned', 'learnt', 'learning',
  'study', 'studies', 'studied',
  'teach', 'teaches', 'taught', 'teaching',
  'understand', 'understands', 'understood',
  'remember', 'remembers', 'remembered',
  'forget', 'forgets', 'forgot', 'forgotten',
  'find', 'finds', 'found', 'finding',
  'lose', 'loses', 'lost', 'losing',
  'buy', 'buys', 'bought', 'buying',
  'sell', 'sells', 'sold', 'selling',
  'pay', 'pays', 'paid', 'paying',
  'spend', 'spends', 'spent', 'spending',
  'save', 'saves', 'saved', 'saving',
  'build', 'builds', 'built', 'building',
  'create', 'creates', 'created', 'creating',
  'design', 'designs', 'designed',
  'develop', 'develops', 'developed',
  'produce', 'produces', 'produced',
  'grow', 'grows', 'grew', 'grown', 'growing',
  'change', 'changes', 'changed', 'changing',
  'turn', 'turns', 'turned', 'turning',
  'become', 'becomes', 'became', 'becoming',
  'remain', 'remains', 'remained',
  'stay', 'stays', 'stayed', 'staying',
  'stand', 'stands', 'stood', 'standing',
  'sit', 'sits', 'sat', 'sitting',
  'live', 'lives', 'lived', 'living',
  'die', 'dies', 'died', 'dying',
  'come', 'comes', 'came', 'coming',
  'go', 'goes', 'went', 'gone', 'going',
  'arrive', 'arrives', 'arrived',
  'return', 'returns', 'returned',
  'move', 'moves', 'moved', 'moving',
  'walk', 'walks', 'walked', 'walking',
  'run', 'runs', 'ran', 'running',
  'drive', 'drives', 'drove', 'driven',
  'fly', 'flies', 'flew', 'flown',
  'travel', 'travels', 'traveled',
  'visit', 'visits', 'visited',
  'meet', 'meets', 'met', 'meeting',
  'join', 'joins', 'joined',
  'follow', 'follows', 'followed',
  'lead', 'leads', 'led', 'leading',
  'start', 'starts', 'started',
  'begin', 'begins', 'began', 'begun',
  'stop', 'stops', 'stopped',
  'end', 'ends', 'ended',
  'finish', 'finishes', 'finished',
  'continue', 'continues', 'continued',
  'open', 'opens', 'opened',
  'close', 'closes', 'closed',
  'shut', 'shuts',
  'break', 'breaks', 'broke', 'broken',
  'cut', 'cuts', 'cutting',
  'hit', 'hits', 'hitting',
  'hold', 'holds', 'held', 'holding',
  'carry', 'carries', 'carried',
  'bring', 'brings', 'brought', 'bringing',
  'send', 'sends', 'sent', 'sending',
  'receive', 'receives', 'received',
  'offer', 'offers', 'offered',
  'show', 'shows', 'showed', 'shown',
  'seem', 'seems', 'seemed',
  'appear', 'appears', 'appeared',
  'happen', 'happens', 'happened',
  'exist', 'exists', 'existed',
  'include', 'includes', 'included',
  'contain', 'contains', 'contained',
  'require', 'requires', 'required',
  'allow', 'allows', 'allowed',
  'help', 'helps', 'helped', 'helping',
  'support', 'supports', 'supported',
  'protect', 'protects', 'protected',
  'serve', 'serves', 'served',
  'work', 'works', 'worked', 'working',
  'play', 'plays', 'played', 'playing',
  'win', 'wins', 'won', 'winning',
  'wait', 'waits', 'waited', 'waiting',
  'expect', 'expects', 'expected',
  'plan', 'plans', 'planned',
  'decide', 'decides', 'decided',
  'choose', 'chooses', 'chose', 'chosen',
  'pick', 'picks', 'picked',
  'select', 'selects', 'selected',
  'add', 'adds', 'added',
  'remove', 'removes', 'removed',
  'delete', 'deletes', 'deleted',
  'replace', 'replaces', 'replaced',
  'restore', 'restores', 'restored',
  'repair', 'repairs', 'repaired',
  'correct', 'corrects', 'corrected',
  'improve', 'improves', 'improved',
  'enhance', 'enhances', 'enhanced',
  'clarify', 'clarifies', 'clarified',
  'explain', 'explains', 'explained',
  'describe', 'describes', 'described',
  'define', 'defines', 'defined',
  'mean', 'means', 'meant',
  'call', 'calls', 'called',
  'eat', 'eats', 'ate', 'eaten', 'eating',
  'drink', 'drinks', 'drank', 'drunk',
  'cook', 'cooks', 'cooked',
  'bake', 'bakes', 'baked',
  'taste', 'tastes', 'tasted',
  'sleep', 'sleeps', 'slept',
  'wake', 'wakes', 'woke', 'woken',
  'smile', 'smiles', 'smiled',
  'laugh', 'laughs', 'laughed',
  'cry', 'cries', 'cried',
  'sing', 'sings', 'sang', 'sung',
  'draw', 'draws', 'drew', 'drawn',
  'count', 'counts', 'counted',
  'test', 'tests', 'tested',
  'solve', 'solves', 'solved',
  'handle', 'handles', 'handled',
  'manage', 'manages', 'managed',
  'share', 'shares', 'shared',
  'connect', 'connects', 'connected',
  'separate', 'separates', 'separated',
  'combine', 'combines', 'combined',
  'suggest', 'suggests', 'suggested',
  'recommend', 'recommends', 'recommended',
  'agree', 'agrees', 'agreed',
  'accept', 'accepts', 'accepted',
  'enjoy', 'enjoys', 'enjoyed',
  'differ', 'differs', 'differed',
  'adapt', 'adapts', 'adapted',
  'rewrite', 'rewrites', 'rewrote', 'rewritten',
  'standardize', 'standardizes', 'standardized',
]);

const EN_ADJECTIVES = new Set([
  'same', 'identical', 'equal', 'similar', 'different', 'distinct', 'separate',
  'modern', 'contemporary', 'classical', 'classic', 'ancient', 'medieval',
  'historical', 'traditional', 'old', 'new', 'young', 'fresh',
  'warm', 'hot', 'cold', 'cool', 'good', 'bad', 'great', 'fine', 'nice',
  'lovely', 'wonderful', 'amazing', 'awesome', 'terrible', 'awful',
  'poor', 'rich', 'big', 'large', 'huge', 'giant', 'small', 'little', 'tiny',
  'short', 'long', 'tall', 'high', 'low', 'deep', 'wide', 'broad', 'narrow',
  'thick', 'thin', 'heavy', 'light', 'strong', 'weak', 'hard', 'soft',
  'easy', 'difficult', 'simple', 'complex', 'clear', 'bright', 'dark',
  'clean', 'dirty', 'dry', 'wet', 'full', 'empty', 'open', 'closed',
  'free', 'busy', 'ready', 'sure', 'certain', 'true', 'false', 'real', 'fake',
  'wrong', 'correct', 'accurate', 'exact', 'precise',
  'main', 'major', 'minor', 'key', 'core', 'central', 'primary', 'secondary',
  'important', 'essential', 'vital', 'necessary', 'useful', 'helpful',
  'possible', 'impossible', 'likely', 'unlikely',
  'common', 'rare', 'usual', 'normal', 'standard', 'regular', 'special',
  'unique', 'specific', 'general', 'public', 'private',
  'local', 'regional', 'national', 'international', 'global', 'native', 'foreign',
  'original', 'official', 'formal', 'informal', 'casual', 'polite', 'rude',
  'kind', 'friendly', 'happy', 'sad', 'angry', 'calm', 'quiet', 'loud',
  'quick', 'rapid', 'slow', 'early', 'late', 'recent', 'current', 'present',
  'future', 'next', 'last', 'previous', 'single', 'double', 'whole', 'entire',
  'complete', 'total', 'partial', 'basic', 'advanced', 'natural', 'human',
  'social', 'cultural', 'linguistic', 'grammatical', 'literary', 'poetic',
  'royal', 'noble', 'sacred', 'holy', 'pure',
  'sweet', 'sour', 'bitter', 'salty', 'spicy', 'delicious', 'tasty',
  'hungry', 'thirsty', 'tired', 'sick', 'healthy', 'safe', 'dangerous',
  'famous', 'popular', 'favorite', 'favourite', 'beautiful', 'pretty', 'ugly',
  'smart', 'clever', 'wise', 'brave', 'proud', 'honest', 'fair', 'own', 'other', 'another',
  'red', 'blue', 'green', 'yellow', 'white', 'black', 'brown', 'gray', 'grey', 'golden', 'silver',
  'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
  'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth',
  'eighteenth', 'nineteenth', 'twentieth',
]);

const EN_NON_ADV_LY = new Set([
  'family', 'belly', 'bully', 'rally', 'alley', 'valley', 'lily', 'july', 'italy',
  'reply', 'supply', 'butterfly', 'friendly', 'lovely', 'lonely', 'daily', 'weekly', 'monthly', 'yearly', 'early',
]);

const EN_NON_VERB_ING = new Set([
  'thing', 'king', 'ring', 'wing', 'spring', 'string', 'morning', 'evening',
  'building', 'meaning', 'feeling', 'meeting', 'wedding', 'ceiling', 'nothing', 'something', 'everything', 'anything',
]);

const EN_NON_ADJ_SUFFIX = new Set([
  'animal', 'capital', 'hospital', 'metal', 'festival', 'journal', 'signal', 'material', 'original',
  'music', 'magic', 'logic', 'topic', 'republic', 'panic', 'picnic', 'clinic', 'critic',
  'moment', 'student', 'parent', 'president', 'government', 'document', 'element', 'accent', 'dialect',
  'century', 'history', 'story', 'memory', 'victory', 'theory', 'factory', 'library', 'dictionary', 'bakery', 'vocabulary', 'category',
  'form', 'word', 'sentence', 'language', 'text', 'style', 'version',
]);

export const EN_DYNAMIC_KO_GLOSS: Record<string, string> = {
  am: '~이다', is: '~이다', are: '~인가/~이다', was: '~였다', were: '~였다',
  be: '~이다', been: '~였던', being: '~인',
  do: '하다', does: '하다', did: '했다',
  have: '가지다', has: '가지다', had: '가졌다',
  can: '~할 수 있다', could: '~할 수 있었다', will: '~할 것이다', would: '~할 것이다',
  should: '~해야 한다', must: '~해야 한다', may: '~일지 모른다', might: '~일지도',
  the: '그', a: '하나의', an: '하나의',
  this: '이', that: '그/저', these: '이것들', those: '저것들',
  my: '나의', your: '너의', his: '그의', her: '그녀의', its: '그것의', our: '우리의', their: '그들의',
  i: '나', you: '너', he: '그', she: '그녀', it: '그것', we: '우리', they: '그들',
  and: '그리고', or: '또는', but: '하지만', so: '그래서', because: '왜냐하면',
  if: '만약', when: '~할 때', while: '~동안', although: '비록', though: '비록',
  in: '~안에/~로', on: '~위에', at: '~에서', for: '~을 위해', to: '~로',
  of: '~의', with: '~와 함께', by: '~에 의해', from: '~로부터', about: '~에 대해',
  into: '~안으로', without: '~없이', between: '~사이에', through: '~을 통해',
  please: '제발/부탁해요', kindly: '친절히', very: '매우', really: '정말',
  just: '단지', also: '또한', too: '역시', still: '여전히', already: '이미',
  always: '항상', never: '결코', now: '지금', right: '바로', today: '오늘',
  tomorrow: '내일', yesterday: '어제', here: '여기', there: '거기',
  not: '아닌', together: '함께', mutually: '서로간',
  same: '똑같은/같은', identical: '동일한', similar: '비슷한', different: '다른',
  modern: '현대의', contemporary: '현대식', classical: '고전의', classic: '고전',
  traditional: '전통의', historical: '역사적', old: '오래된', new: '새로운',
  warm: '따뜻한', fresh: '신선한', good: '좋은', bad: '나쁜', great: '훌륭한',
  big: '큰', small: '작은', important: '중요한', main: '중점/주요', key: '핵심',
  core: '핵심', primary: '주요', standard: '표준', natural: '자연스러운',
  leave: '냅두다/남겨두다', fix: '정비하다/고치다', keep: '유지하다',
  preserve: '보존하다', maintain: '유지하다', revise: '수정하다', refine: '다듬다',
  adjust: '조정하다', organize: '정비하다', focus: '집중하다', update: '업데이트하다',
  make: '만들다', take: '취하다', give: '주다', get: '얻다', know: '알다',
  think: '생각하다', say: '말하다', tell: '말해주다', see: '보다', look: '보다',
  come: '오다', go: '가다', want: '원하다', need: '필요하다', use: '사용하다',
  find: '찾다', work: '일하다', try: '시도하다', ask: '묻다', help: '돕다',
  change: '바꾸다', speak: '말하다', read: '읽다', write: '쓰다', learn: '배우다',
  form: '형태/방식', century: '세기', word: '단어', words: '단어들',
  sentence: '문장', sentences: '문장들', language: '언어', dialect: '사투리',
  style: '방식', version: '버전', text: '글/문장', vocabulary: '어휘',
  chagatai: '차가타이어', uzbek: '우즈벡어', korean: '한국어', english: '영어',
  arabic: '아랍어', greek: '그리스어', dutch: '네덜란드어', georgian: '조지아어',
  turkish: '터키어', russian: '러시아어', polish: '폴란드어', finnish: '핀란드어',
  '16th': '16세기', '15th': '15세기', '17th': '17세기', '18th': '18세기',
  '19th': '19세기', '20th': '20세기', '21st': '21세기', xvi: '16세기',
  white: '하얀/백', sea: '바다', fisherman: '어부', pier: '부두', boat: '배',
  wind: '바람', northern: '북쪽의/북', old: '늙은/오래된', large: '큰', hot: '뜨거운',
  tea: '차', milk: '우유', window: '창가/창문', road: '길', cold: '추운',
  sky: '하늘', soul: '마음/영혼', rocking: '흔들리는', talk: '이야기하다',
  feel: '느끼다', kind: '선한/친절한', man: '사람', sits: '앉아 있다',
  drinks: '마신다', blows: '분다', calm: '잔잔한', quiet: '고요한',
  around: '주변에', beautiful: '아름다운', simply: '그저/단순히',
  likes: '좋아한다', loves: '사랑한다', goes: '간다', looks: '바라본다',
  sailing: '항해하는', waves: '파도', water: '물', house: '집', home: '집',
};

export interface AnalyzedPivotToken {
  surface: string;
  clean: string;
  pos: CanonicalPosId;
  pivotIndex: number; // 1-based (#1, #2, ...)
  gloss: string;
  confidence: 'high' | 'context' | 'fallback';
  conceptId: string | null;
  koMeaning: string;
  enMeaning: string;
  isDummySkip?: boolean;
  slotKey?: string;
}

function classifySingleEnglishWord(clean: string): { pos: CanonicalPosId; confidence: 'high' | 'fallback' } {
  const lower = clean.toLowerCase();
  if (!lower) return { pos: 'NOUN', confidence: 'fallback' };

  if (EN_ARTICLES.has(lower)) return { pos: 'ART', confidence: 'high' };
  if (EN_DETERMINERS.has(lower)) return { pos: 'DET_DEM', confidence: 'high' };
  if (EN_PRONOUNS.has(lower)) return { pos: 'PRON', confidence: 'high' };
  if (EN_CONJUNCTIONS.has(lower)) return { pos: 'CONJ', confidence: 'high' };
  if (EN_PREPOSITIONS.has(lower)) return { pos: 'PREP', confidence: 'high' };
  if (EN_ADVERBS.has(lower)) return { pos: 'ADV', confidence: 'high' };
  if (EN_INTERJECTIONS.has(lower)) return { pos: 'INTJ', confidence: 'high' };

  // Ordinal numerals (16th, 1st, 2nd, 3rd) or Roman numerals (XVI)
  if (/^\d+(st|nd|rd|th)$/i.test(clean) || /^(XVI|XV|XIV|XIII|XII|XI|IX|VIII|VII|VI|IV|III|II)$/.test(clean)) {
    return { pos: 'ADJ', confidence: 'high' };
  }

  // Exact adjective / verb lexicons
  if (EN_ADJECTIVES.has(lower)) return { pos: 'ADJ', confidence: 'high' };
  if (EN_VERBS.has(lower)) return { pos: 'VERB', confidence: 'high' };

  // Suffix rules
  if (lower.length > 4 && lower.endsWith('ly') && !EN_NON_ADV_LY.has(lower)) {
    return { pos: 'ADV', confidence: 'high' };
  }
  if (lower.length > 4 && lower.endsWith('ing') && !EN_NON_VERB_ING.has(lower)) {
    return { pos: 'VERB', confidence: 'high' };
  }
  if (
    lower.length > 4 &&
    /(ous|ful|less|able|ible|ive|ical|ern|ish|esque)$/.test(lower) &&
    !EN_NON_ADJ_SUFFIX.has(lower)
  ) {
    return { pos: 'ADJ', confidence: 'high' };
  }
  if (
    lower.length > 5 &&
    /(al|ic|ary|ory|ent|ant)$/.test(lower) &&
    !EN_NON_ADJ_SUFFIX.has(lower)
  ) {
    return { pos: 'ADJ', confidence: 'high' };
  }
  if (lower.length > 4 && /(ize|ise|ify)$/.test(lower)) {
    return { pos: 'VERB', confidence: 'high' };
  }
  if (lower.length > 4 && lower.endsWith('ed') && !['hundred', 'sacred', 'naked', 'wicked'].includes(lower)) {
    return { pos: 'VERB', confidence: 'high' };
  }

  return { pos: 'NOUN', confidence: 'fallback' };
}

function resolveMultiWordEnglishPiece(
  surface: string,
  idx: number,
  hint?: UniversalPhraseHint,
): {
  pos: CanonicalPosId;
  confidence: 'high' | 'context' | 'fallback';
  conceptId: string | null;
  gloss: string;
  koMeaning: string;
  enMeaning: string;
  slotKey?: string;
  isDummySkip?: boolean;
} {
  const clean = stripSurfacePunctuation(surface);
  const lower = clean.toLowerCase();
  const parts = clean.split(/\s+/).filter(Boolean);

  if (parts.length <= 1) {
    const base = classifySingleEnglishWord(clean);
    const unified = resolveUnifiedConcept(surface, 'B13', idx);
    let gloss = hint?.koMeaning || unified?.ko || EN_DYNAMIC_KO_GLOSS[lower] || '';
    if (!gloss && /^\d+(st|nd|rd|th)$/i.test(clean)) {
      gloss = `${clean.replace(/(st|nd|rd|th)$/i, '')}번째`;
    }
    return {
      pos: hint?.pos ?? unified?.pos ?? base.pos,
      confidence: hint?.pos || unified ? 'high' : base.confidence,
      conceptId: unified?.id ?? null,
      gloss,
      koMeaning: hint?.koMeaning || unified?.ko || gloss,
      enMeaning: hint?.enMeaning || unified?.en || clean,
      slotKey: hint?.slotKey,
      isDummySkip: hint?.isDummySkip,
    };
  }

  // Multi-word English chunk (e.g., "the White Sea", "a kind man", "to talk", "is rocking", "it is")
  const firstLow = parts[0].toLowerCase();
  const lastWord = parts[parts.length - 1];
  const lastLow = lastWord.toLowerCase();

  // Check whole-phrase concept or head-word concept (skipping leading articles/determiners)
  let unified = resolveUnifiedConcept(clean, 'B13', idx);
  if (!unified) {
    for (let k = parts.length - 1; k >= 0; k--) {
      const pw = parts[k].toLowerCase();
      if (EN_ARTICLES.has(pw) || EN_DETERMINERS.has(pw) || pw === 'to' || pw === 'is' || pw === 'are') continue;
      const hit = resolveUnifiedConcept(parts[k], 'B13', idx);
      if (hit) {
        unified = hit;
        break;
      }
    }
  }

  // Compose natural Korean gloss when hint doesn't already provide one
  let gloss = hint?.koMeaning || '';
  if (!gloss) {
    if (firstLow === 'to' && parts.length === 2) {
      const vKo = resolveUnifiedConcept(lastWord, 'B13', idx)?.ko || EN_DYNAMIC_KO_GLOSS[lastLow] || '';
      gloss = vKo || '';
    } else if ((firstLow === 'is' || firstLow === 'are' || firstLow === 'was' || firstLow === 'were') && parts.length === 2) {
      const vKo = resolveUnifiedConcept(lastWord, 'B13', idx)?.ko || EN_DYNAMIC_KO_GLOSS[lastLow] || '';
      gloss = vKo || '';
    } else {
      const contentKo: string[] = [];
      for (const p of parts) {
        const pl = p.toLowerCase();
        if (EN_ARTICLES.has(pl)) continue;
        const pKo = resolveUnifiedConcept(p, 'B13', idx)?.ko || EN_DYNAMIC_KO_GLOSS[pl];
        if (pKo) contentKo.push(pKo.split('/')[0]);
      }
      if (contentKo.length > 0) {
        gloss = contentKo.join(' ');
      } else if (unified?.ko) {
        gloss = unified.ko;
      }
    }
  }

  // Canonical compound slot hints for English NPs matching target COMPOUND_NP_PATTERNS
  let inferredSlotKey = hint?.slotKey;
  if (!inferredSlotKey) {
    if (/\bwhite\s+sea\b/i.test(lower)) inferredSlotKey = 'SLOT_WHITE_SEA';
    else if (/\bkind\s+man\b/i.test(lower)) inferredSlotKey = 'SLOT_KIND_MAN';
    else if (/\bhot\s+tea\b/i.test(lower)) inferredSlotKey = 'SLOT_HOT_TEA';
    else if (/\bnorthern\s+wind\b/i.test(lower)) inferredSlotKey = 'SLOT_NORTH_WIND';
    else if (/\bold\s+fisherman\b/i.test(lower)) inferredSlotKey = 'SLOT_OLD_FISHERMAN';
    else if (/\blarge\s+pier\b/i.test(lower)) inferredSlotKey = 'SLOT_LARGE_PIER';
    else if (/\bhis\s+boat\b/i.test(lower)) inferredSlotKey = 'SLOT_HIS_BOAT';
    else if (/\bis\s+rocking\b/i.test(lower)) inferredSlotKey = 'SLOT_ROCKING';
  }

  const headBase = classifySingleEnglishWord(lastWord);
  const resolvedPos: CanonicalPosId =
    hint?.pos ??
    (firstLow === 'to' || firstLow === 'is' || firstLow === 'are' || firstLow === 'was' || firstLow === 'were'
      ? 'VERB'
      : EN_ARTICLES.has(firstLow) || EN_DETERMINERS.has(firstLow)
        ? 'NOUN'
        : unified?.pos ?? headBase.pos);

  return {
    pos: resolvedPos,
    confidence: 'high',
    conceptId: unified?.id ?? null,
    gloss,
    koMeaning: gloss || unified?.ko || '',
    enMeaning: hint?.enMeaning || clean.toLowerCase(),
    slotKey: inferredSlotKey,
    isDummySkip: hint?.isDummySkip,
  };
}

export function analyzeEnglishPOS(
  rawTokens: string[],
  phraseHints?: UniversalPhraseHint[],
): AnalyzedPivotToken[] {
  const result: AnalyzedPivotToken[] = rawTokens.map((surface, idx) => {
    const clean = stripSurfacePunctuation(surface);
    const resolved = resolveMultiWordEnglishPiece(surface, idx, phraseHints?.[idx]);
    return {
      surface,
      clean,
      pos: resolved.pos,
      pivotIndex: idx + 1,
      gloss: resolved.gloss,
      confidence: resolved.confidence,
      conceptId: resolved.conceptId,
      koMeaning: resolved.koMeaning,
      enMeaning: resolved.enMeaning,
      isDummySkip: resolved.isDummySkip,
      slotKey: resolved.slotKey,
    };
  });

  // Pass 2: Context disambiguation rules
  for (let i = 0; i < result.length; i++) {
    const cur = result[i];
    const prev = i > 0 ? result[i - 1] : null;
    const next = i + 1 < result.length ? result[i + 1] : null;
    const lower = cur.clean.toLowerCase();
    const prevLower = prev?.clean.toLowerCase() ?? '';

    // Rule 1: "Please + X" / "Kindly + X" -> X is VERB (imperative)
    if ((prevLower === 'please' || prevLower === 'kindly') && !EN_ARTICLES.has(lower) && !EN_DETERMINERS.has(lower)) {
      cur.pos = 'VERB';
      cur.confidence = 'context';
    }

    // Rule 2: "to / will / would / can / could / should / must / do / does / did + X" -> VERB
    if (
      prev &&
      ['to', 'will', 'would', 'can', 'could', 'should', 'must', 'may', 'might', 'do', 'does', 'did'].includes(prevLower) &&
      cur.pos === 'NOUN' &&
      !EN_ARTICLES.has(lower) &&
      !EN_DETERMINERS.has(lower) &&
      !EN_PRONOUNS.has(lower)
    ) {
      // Only when next isn't forcing prep+noun ("to the bakery")
      if (!/^[A-Z]/.test(cur.clean) && (EN_VERBS.has(lower) || !EN_PREPOSITIONS.has(lower))) {
        if (prevLower !== 'to' || EN_VERBS.has(lower)) {
          cur.pos = 'VERB';
          cur.confidence = 'context';
        }
      }
    }

    // Rule 3: "and/or + X + (ProperNoun | DET | ART)" -> imperative coordinated VERB (e.g. "and fix Chagatai")
    if (
      prev &&
      (prevLower === 'and' || prevLower === 'or') &&
      EN_VERBS.has(lower) &&
      next &&
      (next.pos === 'NOUN' || next.pos === 'ART' || next.pos === 'DET_DEM' || next.pos === 'PRON')
    ) {
      cur.pos = 'VERB';
      cur.confidence = 'context';
    }

    // Rule 4: "(ART | DET_DEM) + X + NOUN" -> X is ADJ if adjective/ordinal/participle (e.g., "its modern form", "the 16th century")
    if (
      prev &&
      (prev.pos === 'ART' || prev.pos === 'DET_DEM') &&
      next &&
      next.pos === 'NOUN' &&
      (EN_ADJECTIVES.has(lower) || /^\d+(st|nd|rd|th)$/i.test(cur.clean) || lower.endsWith('ed') || lower.endsWith('ing'))
    ) {
      cur.pos = 'ADJ';
      cur.confidence = 'context';
    }

    // Rule 5: "the same?" -> same is ADJ
    if (lower === 'same' && prevLower === 'the') {
      cur.pos = 'ADJ';
      cur.confidence = 'context';
    }

    // Rule 6: "form" after ADJ/DET ("modern form") -> NOUN
    if (lower === 'form' && prev && (prev.pos === 'ADJ' || prev.pos === 'DET_DEM' || prev.pos === 'ART')) {
      cur.pos = 'NOUN';
      cur.confidence = 'context';
    }
  }

  return result;
}

// ============================================================================
// 3. KOREAN PRECISION POS TAGGER (analyzeKoreanPOS)
// ============================================================================

const KO_CONJUNCTIONS = new Set([
  '그리고', '그러나', '하지만', '그래서', '또는', '그런데', '및', '혹은',
  '즉', '게다가', '반면', '반면에', '따라서', '그러므로', '그렇지만', '근데',
]);

const KO_ADVERBS = new Set([
  '서로', '서로간', '서로간에', '매우', '정말', '아주', '너무', '꽤', '훨씬',
  '빨리', '천천히', '잘', '못', '안', '다시', '또', '함께', '같이',
  '이미', '벌써', '아직', '꼭', '반드시', '제발', '부디', '지금', '바로',
  '당장', '방금', '언제나', '항상', '자주', '가끔', '절대', '전혀',
  '모두', '다', '주로', '특히', '직접', '그대로', '똑같이', '비슷하게', '다르게',
  '또한', '역시', '단지', '그냥', '마치', '약간', '조금', '많이', '내일', '오늘', '어제',
]);

const KO_DETERMINERS = new Set([
  '이', '그', '저', '이런', '그런', '저런', '어떤', '어느', '모든', '온', '여러', '각', '매', '새', '헌', '옛',
]);

const KO_PRONOUNS = new Set([
  '나', '나는', '내가', '나를', '저', '저는', '제가', '너', '너는', '네가',
  '우리', '우리는', '우리가', '그는', '그가', '그녀', '그녀는', '그들', '그들은',
  '이것', '이것은', '그것', '그것은', '저것', '여기', '거기', '저기', '누구', '무엇', '어디',
]);

const KO_INTERJECTIONS = new Set([
  '아', '어', '오', '와', '우와', '음', '응', '네', '예', '아니요',
  '여보세요', '안녕하세요', '감사합니다', '고맙습니다', '미안합니다', '죄송합니다',
]);

// Nouns that happen to end in -다/-지/-고 (guard against false predicate detection)
const KO_NOUN_EXCEPTIONS = new Set([
  '바다', '사이다', '캐나다', '우간다', '판다', '베란다', '아젠다',
  '편지', '반지', '김치', '휴지', '기지', '의지', '잡지', '단지', '먼지', '배지', '페이지', '가지', '감지',
  '창고', '광고', '보고', '사고', '참고', '중고', '망고', '탱고', '빙고', '원고', '재고', '금고', '경고', '예고',
  '단어', '문장', '단어문장', '중점', '현대식', '고전식',
]);

const KO_ADJ_STEMS = [
  '똑같', '같', '다르', '비슷하', '동일하', '유사하', '맛있', '맛없', '따뜻하', '신선하',
  '시원하', '차가', '뜨거', '차갑', '뜨겁', '크', '작', '좋', '나쁘', '많', '적',
  '높', '낮', '길', '짧', '넓', '좁', '깊', '얕', '무겁', '가볍', '빠르', '느리',
  '밝', '어둡', '맑', '흐리', '깨끗하', '더럽', '새롭', '오래되', '낡', '쉽', '어렵',
  '중요하', '필요하', '가능하', '불가능하', '정확하', '확실하', '분명하', '자연스럽',
  '아름답', '예쁘', '멋지', '귀엽', '달콤하', '고요하', '조용하', '시끄럽', '행복하',
  '슬프', '기쁘', '즐겁', '아프', '건강하', '안전하', '위험하', '강하', '약하',
  '부드럽', '딱딱하', '풍부하', '부족하', '완전하', '완벽하', '현대적', '고전적', '전통적',
];

const KO_ADNOMINAL_ADJ = new Set([
  '따뜻한', '신선한', '새로운', '오래된', '현대적인', '고전적인', '전통적인',
  '다른', '같은', '똑같은', '좋은', '큰', '작은', '많은', '적은', '중요한',
  '주요한', '핵심적인', '중점적인', '복잡한', '간단한', '정확한', '맑은', '고요한',
  '뜨거운', '차가운', '아름다운', '맛있는', '빠른', '느린', '높은', '낮은',
]);

// Longest-first predicate endings
const KO_PREDICATE_ENDINGS = [
  '해주세요', '해드려요', '하겠습니다', '하셨습니다', '되었습니다', '있습니다', '없습니다',
  '주세요', '드려요', '보세요', '세요', '으세요', '십시오', '시오',
  '습니다', '입니다', '입니까', '습니까', '했어요', '겠어요', '았어요', '었어요',
  '는데요', '은데요', '이에요', '예요', '까요', '을까요', '나요', '가요', '네요', '군요',
  '해요', '어요', '아요', '여요', '지요', '죠', '래요',
  '냅두고', '놔두고', '두고', '하고', '되고', '있고', '없고', '같고', '좋고',
  '같은데', '다른데', '좋은데', '있는데', '없는데', '하는데', '되는데', '인데', '은데', '는데',
  '한다', '된다', '했다', '됐다', '었다', '았다', '겠다', '는다', '같다', '이다', '다',
  '면서', '으면서', '니까', '으니까', '어서', '아서', '해서', '려고', '으려고', '지만', '거나',
  '면', '으면', '며', '으며', '지', '고',
];

// Longest-first noun particles (josa)
const KO_NOUN_PARTICLES = [
  '에서는', '에서도', '에게서', '으로는', '으로도', '까지는', '부터는', '처럼은', '보다는',
  '에서', '에게', '한테', '으로', '까지', '부터', '처럼', '보다', '마다', '이랑', '밖에', '조차', '마저',
  '은', '는', '이', '가', '을', '를', '와', '과', '의', '에', '로', '도', '만', '랑',
];

export const KO_DYNAMIC_ZH_GLOSS: Record<string, string> = {
  차가타이어와: '察合台语与',
  차가타이어는: '察合台语',
  차가타이어: '察合台语',
  우즈벡어는: '乌兹别克语',
  우즈벡어: '乌兹别克语',
  서로간: '彼此之间',
  서로: '彼此',
  똑같은데: '一样吗',
  현대식으로: '按现代风格',
  현대식: '现代风格',
  냅두고: '保持原样',
  '16세기': '16世纪',
  중점: '重点',
  단어문장: '词汇句子',
  정비해주세요: '请整理修复',
  수정해주세요: '请修改',
  그리고: '而且',
  하지만: '但是',
  지금: '现在',
  정말: '非常',
  매우: '非常',
};

function isKoAdjStem(stem: string): boolean {
  for (const adj of KO_ADJ_STEMS) {
    if (stem === adj || stem.endsWith(adj)) return true;
  }
  return false;
}

export function analyzeKoreanPOS(rawTokens: string[]): AnalyzedPivotToken[] {
  return rawTokens.map((surface, idx) => {
    const clean = stripSurfacePunctuation(surface);
    const baseGloss = KO_DYNAMIC_ZH_GLOSS[clean] ?? '';
    const unified = resolveUnifiedConcept(surface, 'KO', idx);
    const mk = (
      pos: CanonicalPosId,
      confidence: 'high' | 'context' | 'fallback',
    ): AnalyzedPivotToken => ({
      surface,
      clean,
      pos: unified?.pos ?? pos,
      pivotIndex: idx + 1,
      gloss: baseGloss,
      confidence: unified ? 'high' : confidence,
      conceptId: unified?.id ?? null,
      koMeaning: unified?.ko ?? clean,
      enMeaning: unified?.en ?? '',
    });

    if (!clean) return mk('NOUN', 'fallback');
    if (KO_CONJUNCTIONS.has(clean)) return mk('CONJ', 'high');
    if (KO_ADVERBS.has(clean)) return mk('ADV', 'high');
    if (KO_DETERMINERS.has(clean)) return mk('DET_DEM', 'high');
    if (KO_PRONOUNS.has(clean)) return mk('PRON', 'high');
    if (KO_INTERJECTIONS.has(clean)) return mk('INTJ', 'high');
    if (KO_ADNOMINAL_ADJ.has(clean)) return mk('ADJ', 'high');
    if (KO_NOUN_EXCEPTIONS.has(clean)) return mk('NOUN', 'high');

    // Check clear noun + particle FIRST for unambiguous noun-particle suffixes
    // (CRITICAL: catches "차가타이어와" -> NOUN, "우즈벡어는" -> NOUN, "현대식으로" -> NOUN!)
    for (const p of KO_NOUN_PARTICLES) {
      if (clean.length > p.length && clean.endsWith(p)) {
        const stem = clean.slice(0, -p.length);
        if (p === '도' && /^(해|돼|가|오|보|먹|자|있|없)$/.test(stem)) continue;
        if (p === '에' && stem.length < 2) continue;
        if (p === '가' && /^(내|네|누|어디|뭐)$/.test(stem)) continue;
        if (p === '로' && stem.length < 2) continue;
        return mk('NOUN', 'high');
      }
    }

    // Check Korean predicate endings (VERB vs ADJ)
    for (const ending of KO_PREDICATE_ENDINGS) {
      if (clean.length > ending.length && clean.endsWith(ending)) {
        const stem = clean.slice(0, -ending.length);
        if (ending === '고' && stem.length < 2) continue;
        if (ending === '지' && stem.length < 2) continue;
        const isAdj =
          ending === '같은데' ||
          ending === '다른데' ||
          ending === '좋은데' ||
          ending === '같다' ||
          ending === '같고' ||
          isKoAdjStem(stem);
        return mk(isAdj ? 'ADJ' : 'VERB', 'high');
      }
    }

    // Check "-ㄴ데" / "-ㄴ다" (vowel-stem contract forms like "큰데", "간단한데", "본다")
    if (clean.length >= 2 && (clean.endsWith('데') || clean.endsWith('다'))) {
      const prevCharCode = clean.charCodeAt(clean.length - 2);
      if (prevCharCode >= 0xac00 && prevCharCode <= 0xd7a3) {
        const jong = (prevCharCode - 0xac00) % 28;
        if (jong === 4 /* ㄴ */) {
          const isAdj = isKoAdjStem(clean.slice(0, -1)) || /한데$|큰데$|긴데$|좋은데$/.test(clean);
          return mk(isAdj ? 'ADJ' : 'VERB', 'high');
        }
      }
    }

    // Number + counter/century (e.g., "16세기") -> NOUN
    if (/^\d+[가-힣]+$/.test(clean)) {
      return mk('NOUN', 'high');
    }

    // Default Korean content word -> NOUN
    return mk('NOUN', 'fallback');
  });
}

// ============================================================================
// 4. TARGET-LANGUAGE NATIVE LEXICON & MORPHOLOGY DETECTOR
// ============================================================================

const PROPER_NOUN_PATTERNS: Array<{ key: string; regex: RegExp }> = [
  {
    key: 'CHAGATAI',
    regex: /chag|chig|tjag|tsjag|tsag|čag|czag|чаг|чиг|чәг|تشاج|جغت|جاغ|چاغات|τσάγ|τσαγ|ჩაგ|চাগ|ชาก|차가타이|차카타이|צ׳ג|צגט|ཆ་ག|ཙ་ག/i,
  },
  {
    key: 'UZBEK',
    regex: /uzb|o['‘’ʻ]?zb|oezb|üzb|узб|ўзб|أوزب|اوزب|ئۆزب|ουζμπ|ουζβ|უზბ|উজব|อุซเบ|우즈벡|אוזב|ཨུ་ཟ/i,
  },
];

function detectProperNounAnchor(clean: string): string | null {
  const norm = stripArabicDiacritics(clean).toLowerCase();
  for (const p of PROPER_NOUN_PATTERNS) {
    if (p.regex.test(norm)) return p.key;
  }
  return null;
}

function detectNumberAnchor(clean: string): string | null {
  const norm = stripArabicDiacritics(clean);
  if (/(?:^|\D)16(?:\D|$)|XVI|١٦|১৬|१६|១៦|১৬শ|བཅུ་དྲུག|sixteenth|sechzehnt|zestiend|sextond|sekstend|szesnast|шестнадцат|السادس|δέκατο|მეთექვსმეტ|षोडश/i.test(norm)) {
    return 'NUM_16';
  }
  const m = norm.match(/\d+/);
  return m ? `NUM_${m[0]}` : null;
}

interface NativePosHit {
  pos: CanonicalPosId;
  confidence: 'high' | 'medium';
}

function detectNativeTargetPos(
  blockId: string,
  surface: string,
  idxInClause: number,
  clauseLen: number,
): NativePosHit | null {
  const clean = stripSurfacePunctuation(surface);
  if (!clean) return null;

  // Proper nouns (Chagatai / Uzbek) are ALWAYS NOUN across every language!
  if (detectProperNounAnchor(clean)) {
    return { pos: 'NOUN', confidence: 'high' };
  }

  const lower = clean.toLowerCase();
  const arNorm = stripArabicDiacritics(clean);

  // ---- Arabic (B10, B11, B12, N05, N06) ----
  if (['B10', 'B11', 'B12', 'N05', 'N06'].includes(blockId)) {
    if (/^(هل|أ|كيف|أين|متى|لماذا|جدا|جداً|فقط|أيضا|أيضاً|الآن|دائما|دائماً|هنا|هناك|معا|معاً|لا|لم|لن|ليس|ما|دلوقتي|الحين|قوي|وايد|يرجى|أرجو|رجاء|لطفاً|لطفا)$/.test(arNorm)) {
      return { pos: 'ADV', confidence: 'high' };
    }
    if (/^(و|أو|أم|لكن|ولكن|بل|ثم|لأن|إذا|لو|بينما|كما|حتى)$/.test(arNorm)) {
      return { pos: 'CONJ', confidence: 'high' };
    }
    if (/^(في|على|من|إلى|الى|عن|مع|ل|ب|ك|بين|تحت|فوق|أمام|خلف|قبل|بعد|خلال|منذ|نحو|ضد|دون|بدون|لدى|عند|عبر|لأجل)$/.test(arNorm)) {
      return { pos: 'PREP', confidence: 'high' };
    }
    if (/^(هذا|هذه|ذلك|تلك|هؤلاء|أولئك|ده|دي)$/.test(arNorm)) {
      return { pos: 'DET_DEM', confidence: 'high' };
    }
    if (/^(هو|هي|هم|هن|أنا|أنت|أنتم|نحن)$/.test(arNorm)) {
      return { pos: 'PRON', confidence: 'high' };
    }
    if (/^(ترك|اترك|أترك|اتركوا|دع|أبق|أبقوا|حافظ|أصلح|أصلحوا|عدل|صحح|نظم|ركز|رتب|يكون|تكون|كان|كانت|يصبح|يترك|يصلح|يتشابه|يختلف|يعمل|يفعل|يقول|يعرف|يريد|يحتاج|يوجد|يجب|يمكن)$/.test(arNorm)) {
      return { pos: 'VERB', confidence: 'high' };
    }
    if (/^(نفس|نفسه|نفسها|متشابه|متشابهان|متشابهة|متطابق|متطابقان|حديث|حديثة|الحديث|الحديثة|المعاصر|المعاصرة|الكلاسيكي|الكلاسيكية|التقليدي|القديم|الجديد|السادس|عشر|١٦|16|مختلف|مختلفة|متماثل|متماثلة)$/.test(arNorm)) {
      return { pos: 'ADJ', confidence: 'high' };
    }
    // Arabic proclitic و + verb (وأصلح / واترك / وعدل)
    if (/^و(أصلح|اترك|أترك|عدل|صحح|نظم|رتب|حافظ|ركز|دع|أبق)/.test(arNorm)) {
      return { pos: 'VERB', confidence: 'high' };
    }
    // Arabic proclitic بـ / لـ + noun (للقرن / بشكلها)
    if (/^(بشكل|بشكلها|بشكله|للقرن|فيها|بها|منها|لها)$/.test(arNorm)) {
      return { pos: 'NOUN', confidence: 'high' };
    }
    return null;
  }

  // ---- Hebrew (N47) ----
  if (blockId === 'N47') {
    const heNorm = clean.replace(/[\u0591-\u05C7]/g, '');
    if (/^(האם|נא|בבקשה|מאוד|גם|רק|עכשיו|לא)$/.test(heNorm)) return { pos: 'ADV', confidence: 'high' };
    if (/^(ו|או|אבל|אך|כי|אם)$/.test(heNorm)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(ב|ל|מ|על|אל|עם|של|עבור|בשביל|תוך|לפני|אחרי)$/.test(heNorm)) return { pos: 'PREP', confidence: 'high' };
    if (/^(השאר|השאיר|תקן|לתקן|שמור|לשמור|עזוב|סדר|התאם)$/.test(heNorm)) return { pos: 'VERB', confidence: 'high' };
    if (/^(זהה|זהות|זהים|דומה|דומים|מודרני|מודרנית|המודרנית|עתיק|קלאסי|16)$/.test(heNorm)) return { pos: 'ADJ', confidence: 'high' };
    return null;
  }

  // ---- Greek (N46) ----
  if (blockId === 'N46') {
    const elNorm = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/^(ειναι|ηταν|αφηστε|αφησε|διορθωστε|διορθωσε|φτιαξτε|κρατηστε|διατηρηστε|εστιαστε|επικεντρωθειτε|προσαρμοστε|καντε|γραψτε|διαβαστε|πειτε|δωστε|εχετε|μπορειτε|θελετε|πρεπει|μοιαζουν|διαφερουν|αφησετε)$/.test(elNorm)) {
      return { pos: 'VERB', confidence: 'high' };
    }
    if (/^(και|κι|η|αλλα|ομως|γιατι|επειδη|αν|οταν|ενω|ωστε)$/.test(elNorm) && lower !== 'η') {
      return { pos: 'CONJ', confidence: 'high' };
    }
    if (lower === 'ή' || lower === 'καί' || lower === 'και') {
      return { pos: 'CONJ', confidence: 'high' };
    }
    if (/^(ο|η|το|οι|τα|τον|την|τη|του|της|των|τους|τις|ενα|ενας|μια|εναν)$/.test(elNorm)) {
      return { pos: 'ART', confidence: 'high' };
    }
    if (/^(σε|για|με|απο|προς|στο|στη|στην|στον|στα|στις|στους|κατα|μετα|πριν|χωρις|μεταξυ|περι|υπο|επι|δια|εκ|εξ|εν|εις|συν)$/.test(elNorm)) {
      return { pos: 'PREP', confidence: 'high' };
    }
    if (/^(παρακαλω|εδω|εκει|τωρα|πολυ|επισης|μονο|δεν|μη|μην|παντα|ποτε|μεταξυ)$/.test(elNorm)) {
      return { pos: 'ADV', confidence: 'high' };
    }
    if (/^(ιδια|ιδιο|ιδιος|ιδιες|ιδιας|συγχρονη|συγχρονο|συγχρονης|μοντερνα|κλασικη|παραδοσιακη|παλια|νεα|16ο|16ου|δεκατο|εκτο|ομοια|ιδιου)$/.test(elNorm)) {
      return { pos: 'ADJ', confidence: 'high' };
    }
    if (/^(αυτο|αυτη|αυτος|αυτα|τουτο|εκεινο|δικη)$/.test(elNorm)) {
      return { pos: 'DET_DEM', confidence: 'high' };
    }
    return null;
  }

  // ---- Dutch & West Frisian (N37, N38, N39, FY) ----
  if (['N37', 'N38', 'N39', 'FY'].includes(blockId)) {
    // CRITICAL: Dutch "en" is ALWAYS CONJ, NEVER PREP!
    if (/^(en|of|maar|mar|want|dus|omdat|als|as|toen|terwijl|hoewel|oft|un)$/.test(lower)) {
      return { pos: 'CONJ', confidence: 'high' };
    }
    if (/^(de|het|een|'t|'n|d'n|deze)$/.test(lower)) {
      return { pos: lower === 'deze' ? 'DET_DEM' : 'ART', confidence: 'high' };
    }
    if (/^(in|op|aan|voor|foar|met|mei|van|fan|naar|nei|uit|út|bij|by|door|troch|over|oer|onder|ûnder|tussen|tusken|zonder|sûnder|tegen|tijdens|tot|om|per)$/.test(lower)) {
      return { pos: 'PREP', confidence: 'high' };
    }
    if (lower === 'zijn') {
      // Sentence/clause initial "Zijn ..." -> VERB; mid-clause "in zijn moderne vorm" -> DET_DEM
      return { pos: idxInClause === 0 ? 'VERB' : 'DET_DEM', confidence: 'high' };
    }
    if (/^(dit|dat|die|haar|har|hun|harren|ons|onze|ús|mijn|myn|jouw|dyn|uw|syn)$/.test(lower)) {
      return { pos: 'DET_DEM', confidence: 'high' };
    }
    if (/^(is|ben|bent|binne|was|wie|waren|laat|lit|laten|litte|herstel|herstellen|verbeter|ferbetterje|pas|aanpassen|oanpasse|houd|hâld|behoud|behouden|blijf|blijven|maak|meitsje|doe|ga|kom|zie|geef|neem|werk|fix|repareer|corrigeer)$/.test(lower)) {
      return { pos: 'VERB', confidence: 'high' };
    }
    if (/^(hetzelfde|dezelfde|zelfde|itselde|gelijk|modern|moderne|klassiek|klassieke|oud|âld|oude|nieuw|nij|nieuwe|goed|goede|16e|16de|zestiende|sechstjinde|gelyk)$/.test(lower)) {
      return { pos: 'ADJ', confidence: 'high' };
    }
    if (/^(alstublieft|alsjeblieft|graag|graach|zeer|erg|heel|echt|nu|no|hier|hjir|daar|dêr|niet|net|geen|gjin|ook|ek|nog|al|altijd|nooit|samen|onderling)$/.test(lower)) {
      return { pos: 'ADV', confidence: 'high' };
    }
    return null;
  }

  // ---- German & Dialects (B08, B09, N03, N04, N45) ----
  if (['B08', 'B09', 'N03', 'N04', 'N45'].includes(blockId)) {
    if (/^(und|un|oder|aber|sondern|denn|weil|obwohl|wenn|als|dass)$/.test(lower)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|dat|de)$/.test(lower)) return { pos: 'ART', confidence: 'high' };
    if (/^(in|im|an|am|auf|für|fuer|mit|von|vom|zu|zum|zur|aus|bei|nach|über|unter|vor|hinter|neben|zwischen|ohne|durch|gegen|um)$/.test(lower)) return { pos: 'PREP', confidence: 'high' };
    if (/^(bitte|sehr|wirklich|jetzt|iatz|jetzetle|hier|dort|nicht|net|auch|noch|schon|immer|nie|zusammen|gegenseitig)$/.test(lower)) return { pos: 'ADV', confidence: 'high' };
    if (/^(sind|ist|isch|bin|bist|war|waren|lassen|lass|lasse|belassen|belasse|behalten|korrigieren|korrigiere|verbessern|verbessere|anpassen|passe|überarbeiten|reparieren|beheben|machen|gehen|kommen|geben|nehmen|sehen|sprechen)$/.test(lower)) return { pos: 'VERB', confidence: 'high' };
    if (/^(gleich|gleiche|gleichen|dasselbe|dieselbe|identisch|modern|moderne|modernen|moderner|klassisch|klassische|alt|alte|neu|neue|gut|gute|guad|guat|16\.|sechzehnte|sechzehnten)$/.test(lower)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(seiner|seinem|seinen|seine|sein|ihrer|ihrem|ihren|ihre|ihr|dieser|diese|dieses|mein|dein|unser)$/.test(lower)) return { pos: 'DET_DEM', confidence: 'high' };
    return null;
  }

  // ---- Swedish & Norwegian (N40, N41) ----
  if (['N40', 'N41'].includes(blockId)) {
    if (/^(och|og|eller|men|eftersom|fordi|om|när|når|medan|mens|att|at)$/.test(lower)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(en|ett|et|ei|den|det|de|dei)$/.test(lower)) return { pos: 'ART', confidence: 'high' };
    if (/^(i|på|för|for|till|til|av|med|från|fra|vid|ved|under|över|over|mellan|mellom|utan|uten|mot|genom|gjennom)$/.test(lower)) return { pos: 'PREP', confidence: 'high' };
    if (/^(är|er|var|lämna|la|behåll|behold|fixa|fiks|korrigera|korriger|justera|juster|anpassa|tilpass|rätta|rett|ordna|ordne|gör|gjør|ta|ge|gi|ha|bli|gå|komma|komme|se|säga|si)$/.test(lower)) return { pos: 'VERB', confidence: 'high' };
    if (/^(samma|samme|lik|like|modern|moderna|moderne|klassisk|klassiska|gammal|gammel|ny|nya|nye|bra|god|1600-talet|1500-talet|sextonde|sekstende|16:e|16\.)$/.test(lower)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(snälla|vennligst|vänligen|mycket|veldig|väldigt|nu|nå|här|her|där|der|inte|ikke|också|også|bara|bare|alltid|aldri|aldrig)$/.test(lower)) return { pos: 'ADV', confidence: 'high' };
    if (/^(sin|sitt|sina|sine|dess|denna|detta|denne|dette|dessa|disse|min|din|vår)$/.test(lower)) return { pos: 'DET_DEM', confidence: 'high' };
    return null;
  }

  // ---- Polish & Dialects (B03, B04, B05, N01) ----
  if (['B03', 'B04', 'B05', 'N01'].includes(blockId)) {
    if (lower === 'czy') return { pos: 'ADV', confidence: 'high' };
    if (/^(i|oraz|a|ale|lecz|lub|albo|bo|ponieważ|jeśli|gdy|że|żeby)$/.test(lower)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(w|we|na|do|z|ze|od|dla|po|o|za|przed|nad|pod|przy|przez|bez|między|u|ku)$/.test(lower)) return { pos: 'PREP', confidence: 'high' };
    if (/^(proszę|bardzo|fest|teraz|tera|terozki|tutaj|tam|nie|też|także|również|już|jeszcze|zawsze|nigdy|wzajemnie)$/.test(lower)) return { pos: 'ADV', confidence: 'high' };
    if (/^(są|jest|był|była|byli|zostaw|zostawić|pozostaw|popraw|poprawić|napraw|naprawić|dostosuj|dostosować|uporządkuj|zachowaj|zrób|rób|ma|mają|być)$/.test(lower)) return { pos: 'VERB', confidence: 'high' };
    if (/^(takie|taki|taka|samo|same|sam|nowoczesnej|nowoczesny|współczesnej|współczesny|współczesnym|nowoczesnym|klasyczny|klasycznej|stary|nowy|dobry|xvi|16\.|szesnastego)$/.test(lower)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(jego|jej|ich|swojej|swoim|swój|ten|ta|to|te|tej|tym|tyj)$/.test(lower)) return { pos: 'DET_DEM', confidence: 'high' };
    return null;
  }

  // ---- Russian & Dialects (B06, B07, N43) ----
  if (['B06', 'B07', 'N43'].includes(blockId)) {
    if (/^(и|а|но|или|либо|да|что|чтобы|если|когда|потому|хотя)$/.test(lower)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(в|во|на|для|к|ко|с|со|из|от|у|о|об|по|за|под|над|при|без|через|между|до|после|про)$/.test(lower)) return { pos: 'PREP', confidence: 'high' };
    if (/^(пожалуйста|очень|сейчас|теперь|здесь|тут|там|не|ни|тоже|также|уже|ещё|еще|всегда|никогда|взаимно|одинаково|ли)$/.test(lower)) return { pos: 'ADV', confidence: 'high' };
    if (/^(являются|является|есть|быть|оставьте|оставь|оставить|сохраните|исправьте|исправь|исправить|поправьте|отредактируйте|приведите|адаптируйте|сделайте|делайте|сосредоточьтесь)$/.test(lower)) return { pos: 'VERB', confidence: 'high' };
    if (/^(одинаковы|одинаковые|одинаковый|современном|современной|современный|современную|классический|классической|старый|новый|хороший|xvi|16-го|шестнадцатого|одно|то|же)$/.test(lower)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(его|её|ее|их|своём|своем|своей|свой|этот|эта|это|эти)$/.test(lower)) return { pos: 'DET_DEM', confidence: 'high' };
    return null;
  }

  // ---- Romance (B18, B19, B20, B21, B22, B23) ----
  if (['B18', 'B19', 'B20', 'B21', 'B22', 'B23'].includes(blockId)) {
    if (/^(et|y|e|ou|mais|pero|mas|car|porque|si|quand|cuando|quando|que)$/.test(lower)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(le|la|les|un|une|des|el|los|las|una|unos|unas|os|as|um|uma)$/.test(lower)) return { pos: 'ART', confidence: 'high' };
    if (/^(à|a|de|du|en|dans|pour|par|avec|sur|sous|sans|vers|entre|chez|para|por|con|com|em|no|na|nos|nas|del|al|do|da|in|ad|ex|cum|per|pro)$/.test(lower)) return { pos: 'PREP', confidence: 'high' };
    if (/^(sont|est|son|es|são|é|sunt|laissez|laisse|deja|deje|deixe|corrigez|corrige|corrija|arregla|arregle|conserva|conserve|mantén|mantenha|ajusta|ajuste|adapte|adaptez|es-tu|relinque|emenda|corrige)$/.test(lower)) return { pos: 'VERB', confidence: 'high' };
    if (/^(même|mêmes|mismo|misma|mismos|mesmo|mesma|igual|iguales|iguais|moderne|moderna|moderno|classique|clásica|clássica|ancien|antiguo|antigo|xvi|16e|16º|idem|eadem|moderna)$/.test(lower)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(veuillez|favor|très|muy|muito|bien|maintenant|ahora|agora|pas|não|non|aussi|también|também|valde|nunc)$/.test(lower)) return { pos: 'ADV', confidence: 'high' };
    if (/^(sa|ses|su|sus|seu|sua|seus|suas|ce|cette|ces|este|esta|estos|estas|hoc|haec|hic)$/.test(lower)) return { pos: 'DET_DEM', confidence: 'high' };
    return null;
  }

  // ---- Finnish & Estonian (B01, B02, N44) ----
  if (['B01', 'B02', 'N44'].includes(blockId)) {
    if (/^(ja|tai|vai|mutta|vaan|sillä|koska|jos|kun|että|ning|või|aga|sest|kui|et)$/.test(lower)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(ovat|ovatko|on|onko|jätä|jättäkää|korjaa|korjatkaa|muokkaa|pidä|säilytä|jäta|paranda|hoia|ole)$/.test(lower)) return { pos: 'VERB', confidence: 'high' };
    if (/^(sama|samaa|samanlaisia|samanlaiset|samat|modernissa|moderniin|nykyaikaisessa|nykyaikaisen|klassinen|vanha|uusi|hyvä|16\.|kuudennentoista|samad|sarnased|kaasaegses|kaasaegse)$/.test(lower)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(kiitos|palun|hyvin|todella|nyt|ny|täällä|siellä|ei|myös|aina|koskaan|keskenään)$/.test(lower)) return { pos: 'ADV', confidence: 'high' };
    if (/^(sen|hänen|niiden|tämä|tuo|se|selle|see|oma)$/.test(lower)) return { pos: 'DET_DEM', confidence: 'high' };
    return null;
  }

  // ---- Baltic (N48 Latvian, N49 Lithuanian) ----
  if (['N48', 'N49'].includes(blockId)) {
    if (/^(un|vai|bet|jo|ja|kad|ka|ir|ar|arba|nes|jei|kai)$/.test(lower)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(yra|atstājiet|palikite|labojiet|pataisykite|pielāgojiet|pritaikykite|saglabājiet|išsaugokite)$/.test(lower)) return { pos: 'VERB', confidence: 'high' };
    if (/^(vienādas|vienādi|vienodi|pats|mūsdienu|mūsdienīgā|šiuolaikinėje|šiuolaikinę|modernia|16\.|xvi)$/.test(lower)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(lūdzu|prašau|ļoti|labai|tagad|dabar|ne|arī|taip)$/.test(lower)) return { pos: 'ADV', confidence: 'high' };
    if (/^(par|uz|no|pie|bez|līdz|į|iš|su|be|dėl|apie|nuo|iki|per|prie)$/.test(lower)) return { pos: 'PREP', confidence: 'high' };
    return null;
  }

  // ---- Thai (N08) & Khmer (N09) ----
  if (blockId === 'N08') {
    if (/^(และ|หรือ|แต่|เพราะ|ถ้า|เมื่อ)$/.test(clean)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(ใน|ของ|เพื่อ|กับ|จาก|ที่|บน|ใต้|โดย|สำหรับ)$/.test(clean)) return { pos: 'PREP', confidence: 'high' };
    if (/^(กรุณา|โปรด|มาก|จริงๆ|ตอนนี้|ไม่|ก็|ยัง|เสมอ|กัน|ไหม|หรือไม่)$/.test(clean)) return { pos: 'ADV', confidence: 'high' };
    if (/^(เป็น|คือ|มี|คง|ไว้|คงไว้|ปล่อย|ปล่อยไว้|แก้ไข|ปรับปรุง|ปรับ|ซ่อม|ทำ|ใช้|พูด|เขียน|อ่าน|รู้|คิด|รักษา)$/.test(clean)) return { pos: 'VERB', confidence: 'high' };
    if (/^(เหมือน|เหมือนกัน|เดียวกัน|สมัยใหม่|ใหม่|เก่า|โบราณ|คลาสสิก|ดี|สำคัญ|16)$/.test(clean)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(นี้|นั้น|มัน|ของมัน)$/.test(clean)) return { pos: 'DET_DEM', confidence: 'high' };
    return null;
  }
  if (blockId === 'N09') {
    if (/^(និង|ឬ|តែ|ប៉ុន្តែ|ព្រោះ|បើ)$/.test(clean)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(ក្នុង|នៃ|សម្រាប់|ជាមួយ|ពី|លើ|ទៅ)$/.test(clean)) return { pos: 'PREP', confidence: 'high' };
    if (/^(សូម|តើ|ណាស់|ឥឡូវ|មិន|ក៏)$/.test(clean)) return { pos: 'ADV', confidence: 'high' };
    if (/^(គឺ|ជា|មាន|ទុក|រក្សាទុក|កែ|កែសម្រួល|កែតម្រូវ|ធ្វើ)$/.test(clean)) return { pos: 'VERB', confidence: 'high' };
    if (/^(ដូចគ្នា|ទំនើប|បុរាណ|ថ្មី|ចាស់|ល្អ|ទី១៦|16)$/.test(clean)) return { pos: 'ADJ', confidence: 'high' };
    return null;
  }

  // ---- KO_SOV: Georgian (KA) ----
  if (blockId === 'KA') {
    if (/^(და|ან|მაგრამ|თუ|რომ|რადგან|ხოლო)$/.test(clean)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(გთხოვთ|ძალიან|ახლა|აქ|იქ|არ|არა|ვერ|უკვე|ჯერ|ერთმანეთს|ერთმანეთთან|ურთიერთ)$/.test(clean)) return { pos: 'ADV', confidence: 'high' };
    if (/^(არის|არიან|დატოვეთ|დატოვოთ|შეასწორეთ|გამოასწორეთ|მოაწესრიგეთ|შეინახეთ|შეცვალეთ|გააკეთეთ|მოარგეთ|დაახარისხეთ|ჰგავს|ემთხვევა|გადააკეთეთ)$/.test(clean)) return { pos: 'VERB', confidence: 'high' };
    if (/^(ერთი|იგივე|იგივეა|ერთნაირი|ერთნაირია|მსგავსი|თანამედროვე|კლასიკური|ძველი|ახალი|კარგი|ძირითადი|მე-16|xvi|მეთექვსმეტე|16-ე)$/i.test(clean)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(მის|მისი|ამ|იმ|ეს|ის|თავის|თავისი)$/.test(clean)) return { pos: 'DET_DEM', confidence: 'high' };
    // Clause-final Georgian predicate morphology
    if (idxInClause === clauseLen - 1 && /(ეთ|ოთ|იან|ება|ავს|ობს|ის|და)$/.test(clean)) {
      return { pos: /(იგივეა|ნაირია)$/.test(clean) ? 'ADJ' : 'VERB', confidence: 'medium' };
    }
    if (/(ში|ზე|ით|დან|თან|თვის|ის|მა)$/.test(clean)) {
      return { pos: 'NOUN', confidence: 'medium' };
    }
    return null;
  }

  // ---- KO_SOV: Uzbek (B24), Chagatai 16c (N11), Kazakh (B25), Turkish (N10) ----
  if (['B24', 'N11', 'B25', 'N10'].includes(blockId)) {
    if (/^(va|ва|və|ve|و|және|мен|бен|пен|yoki|ёки|veya|ammo|аммо|lekin|лекин|бірақ|ama|fakat|هم|و|همدا)$/i.test(arNorm)) {
      return { pos: 'CONJ', confidence: 'high' };
    }
    if (/^(iltimos|илтимос|lütfen|өтінемін|marhamat|марҳамат|juda|жуда|çok|өте|o['‘’]?zaro|ўзаро|bir-biri|birbirine|hozir|ҳозир|şimdi|қазір|emas|эмас|değil|емес|mi|ми|mı|му|ба|бе|па|пе|ма|ме|لطفاً|بىرگە)$/i.test(arNorm)) {
      return { pos: 'ADV', confidence: 'high' };
    }
    if (/^(bir|xil|бир|хил|o['‘’]?xshash|ўхшаш|aynı|ayni|бірдей|ұқсас|zamonaviy|замонавий|modern|қазіргі|заманауи|klassik|классик|qadimiy|қадимий|eski|эски|yangi|янги|yeni|жаңа|yaxshi|яхши|iyi|жақсы|asosiy|асосий|16-asr|16\.|xvi|ўн|олтинчи|اون|آلتینچی|یکسان|همتا|قدیم|قدیمی|قديمي|بىردەك|تەڭ)$/i.test(arNorm)) {
      return { pos: 'ADJ', confidence: 'high' };
    }
    if (/^(qoldiring|қолдиринг|qoyung|قوینگ|قویونگ|tuzating|тузатинг|tuzung|توزنگ|توزەنگ|tartibga|soling|солинг|qiling|қилинг|قیلینگ|bering|беринг|eting|этинг|ایتینگ|bırakın|düzeltin|düzenleyin|koruyun|қалдырыңыз|түзетіңіз|реттеңіз|болады|erur|эрүр|ایرور|ایрур|turur|تورور|bardur|باردور|qiladur|قیلادور|qilur|قیلور|olur|اولور|mi|ми|dır|dir|dur|dür|tir|tır)$/i.test(arNorm)) {
      return { pos: 'VERB', confidence: 'high' };
    }
    if (/^(bu|бу|shu|шу|o['‘’]?z|ўз|uning|унинг|оның|onun|kendi|بۇ|شو|آنینگ)$/i.test(arNorm)) {
      return { pos: 'DET_DEM', confidence: 'high' };
    }
    if (/^(uchun|учун|үшін|için|اوچون|bilan|билан|birla|بیرلا|ile|менен)$/i.test(arNorm)) {
      return { pos: 'PREP', confidence: 'high' };
    }
    // Clause-final Turkic/Chagatai verb morphology
    if (
      idxInClause === clauseLen - 1 &&
      /(ing|инг|نگ|ңыз|ңіз|in|ın|un|ün|adur|ادور|mish|میش|erur|ایرور|turur|تورور|dur|دور|qil|قیل)$/i.test(arNorm)
    ) {
      return { pos: 'VERB', confidence: 'medium' };
    }
    return null;
  }

  // ---- KO_SOV: Bengali (B17) ----
  if (blockId === 'B17') {
    if (/^(এবং|ও|আর|বা|অথবা|কিন্তু|তবে|কারণ|যদি|যে)$/.test(clean)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(দয়া|অনুগ্রহ|খুব|খুবই|অনেক|এখন|এখানে|সেখানে|না|নয়|কি|কী|পরস্পর|একে|অনুগ্রহপূর্বক)$/.test(clean)) return { pos: 'ADV', confidence: 'high' };
    if (/^(একই|সমান|অভিন্ন|আধুনিক|ক্লাসিক|প্রাচীন|পুরনো|নতুন|ভালো|প্রধান|মূল|১৬শ|ষোড়শ|16শ|১৬তম)$/.test(clean)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(রাখুন|রেখে|দিন|ঠিক|করুন|সংশোধন|সাজান|গুছিয়ে|বদলান|থাকুক|হয়|হন|আছেন|আছে|ছিল|ছিলেন|করে|করেন|দিতে|নিতে|করো|রাখো)$/.test(clean)) return { pos: 'VERB', confidence: 'high' };
    if (/^(এর|তার|এই|সেই|এটি|সেটি|তারা|নিজের)$/.test(clean)) return { pos: 'DET_DEM', confidence: 'high' };
    if (/^(জন্য|মধ্যে|থেকে|সাথে|সঙ্গে|উপর|নিচে|দিকে|পর্যন্ত|দ্বারা|দিয়ে)$/.test(clean)) return { pos: 'PREP', confidence: 'high' };
    if (idxInClause === clauseLen - 1 && /(ুন|েন|বে|বেন|ছে|ছেন|ছিল|লেন|রুন)$/.test(clean)) {
      return { pos: 'VERB', confidence: 'medium' };
    }
    return null;
  }

  // ---- KO_SOV: Sanskrit (B16) ----
  if (blockId === 'B16') {
    if (/^(च|वा|अथवा|किन्तु|परन्तु|यदि|तर्हि|यतः)$/.test(clean)) return { pos: 'CONJ', confidence: 'high' };
    if (/^(कृपया|अतीव|अधुना|अत्र|तत्र|न|अपि|एव|परस्परम्|किम्)$/.test(clean)) return { pos: 'ADV', confidence: 'high' };
    if (/^(समानम्|समाने|समानौ|आधुनिक|आधुनिके|आधुनिकरूपे|प्राचीन|नव|उत्तम|मुख्य|षोडश|१६)$/.test(clean)) return { pos: 'ADJ', confidence: 'high' };
    if (/^(अस्ति|स्तः|सन्ति|तिष्ठतु|स्थापयतु|त्यजतु|संशोधयतु|परिष्करोतु|करोतु|कुरु|भवतु|भवति|गच्छति)$/.test(clean)) return { pos: 'VERB', confidence: 'high' };
    if (idxInClause === clauseLen - 1 && /(तु|न्ति|ति|सि|मि|ताम्|स्व)$/.test(clean)) {
      return { pos: 'VERB', confidence: 'medium' };
    }
    return null;
  }

  // ---- KO_SOV: Tibetan (N07) ----
  if (blockId === 'N07') {
    const bo = clean.replace(/[་།༎]+$/g, '');
    if (/^(དང|འམ|འོན་ཀྱང)$/.test(bo)) return { pos: 'CONJ', confidence: 'high' };
    if (/(སྐུ་མཁྱེན|ཧ་ཅང|ད་ལྟ|མཉམ་དུ|ཕན་ཚུན)/.test(bo)) return { pos: 'ADV', confidence: 'high' };
    if (/(རོགས|གནང|བཟོ|བཅོས|བཞག|འཇོག|སྒྲིག|ཡིན|རེད|འདུག|ཡོད|མེད|མིན)/.test(bo)) {
      return { pos: 'VERB', confidence: 'high' };
    }
    if (/(གཅིག་པ|འདྲ་པོ|དེང་རབས|གསར་པ|རྙིང་པ|བཅུ་དྲུག|གཙོ་བོ|མཚུངས)/.test(bo)) {
      return { pos: 'ADJ', confidence: 'high' };
    }
    if (/^(ལ|ནས|གི|ཀྱི|གྱི|ཆེད་དུ)$/.test(bo)) return { pos: 'PREP', confidence: 'high' };
    return null;
  }

  return null;
}

// ============================================================================
// 5. CLAUSE-ANCHOR FORCE PIVOT ALIGNMENT (forceMatchTargetToPivot)
// ============================================================================

interface IndexedToken {
  idx: number;
  surface: string;
  clean: string;
}

const CLAUSE_SPLIT_CONJUNCTIONS = new Set([
  'but', 'yet', 'and', 'or', 'while', 'when', 'where', 'because', 'so',
  'но', 'а', 'и', 'или', 'когда', 'где',
  'ale', 'lecz', 'i', 'a', 'kiedy', 'gdzie',
  'aber', 'doch', 'und', 'oder', 'wenn', 'wo',
  'maar', 'en', 'of', 'wanneer', 'waar',
  'men', 'och', 'og', 'när', 'når',
  'pero', 'mas', 'y', 'e', 'o', 'cuando', 'donde',
  'mais', 'et', 'ou', 'quand', 'où',
  'mutta', 'ja', 'tai', 'kun', 'missä',
  'αλλά', 'και', 'όμως', 'όταν',
  'და', 'მაგრამ', 'ხოლო',
  'و', 'لكن', 'ولكن', 'أو', 'عندما',
  'ва', 'аммо', 'лекин', 'va', 'ammo', 'lekin', 'және', 'бірақ',
  '그리고', '하지만', '그러나', '그런데', '또는',
]);

function splitIntoClauses<T extends { surface: string }>(
  items: T[],
  splitOnComma: boolean,
  splitOnConjunction = false,
): T[][] {
  if (items.length === 0) return [];
  const clauses: T[][] = [];
  let current: T[] = [];
  const boundaryRe = splitOnComma ? /[.?!;:؟،,།༎]$/ : /[.?!;:؟།༎]$/;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const trimmed = item.surface.replace(/[\u2066-\u2069]/g, '').trim();
    const lowerClean = stripSurfacePunctuation(trimmed).toLowerCase();

    if (
      splitOnConjunction &&
      current.length >= 2 &&
      i < items.length - 1 &&
      CLAUSE_SPLIT_CONJUNCTIONS.has(lowerClean)
    ) {
      clauses.push(current);
      current = [item];
      continue;
    }

    current.push(item);
    if (boundaryRe.test(trimmed) && i < items.length - 1) {
      clauses.push(current);
      current = [];
    }
  }
  if (current.length > 0) clauses.push(current);
  return clauses;
}

function resolveConceptForChunk(
  surface: string,
  blockId: string,
  idx: number,
): ReturnType<typeof resolveUnifiedConcept> {
  const direct = resolveUnifiedConcept(surface, blockId, idx);
  if (direct) return direct;
  const parts = stripSurfacePunctuation(surface).split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return null;
  // Scan from head/last word backwards for concept hit
  for (let k = parts.length - 1; k >= 0; k--) {
    const hit = resolveUnifiedConcept(parts[k], blockId, idx);
    if (hit) return hit;
  }
  return null;
}

export interface ForceAlignedTargetToken {
  surface: string;
  clean: string;
  pos: CanonicalPosId;
  pivotIndex: number; // 1-based (#1, #2, ...) pointing to active pivot token (0 when isolated introducer or concept-only)
  pivotWord: string;  // Matched English pivot word (EN_SVO) or Korean pivot eojeol (KO_SOV)
  pivotGroup: PivotGroup;
  conceptId: string | null;
  slotKey?: string;
  koMeaning: string;
  enMeaning: string;
  isIntroducer?: boolean;
  matchedBy:
    | 'introducer'
    | 'phrase_slot'
    | 'unified_concept'
    | 'anchor'
    | 'vso_swap'
    | 'sov_final'
    | 'pos_near'
    | 'proportional';
}

export function forceMatchTargetToPivot(params: {
  blockId: string;
  targetSurfaces: string[];
  targetHints?: UniversalPhraseHint[];
  pivotTokens: AnalyzedPivotToken[];
  pivotGroup: PivotGroup;
}): ForceAlignedTargetToken[] {
  const { blockId, targetSurfaces, targetHints, pivotTokens, pivotGroup } = params;
  if (targetSurfaces.length === 0) return [];
  if (pivotTokens.length === 0) {
    return targetSurfaces.map((s, idx) => ({
      surface: s,
      clean: stripSurfacePunctuation(s),
      pos: targetHints?.[idx]?.pos ?? 'NOUN',
      pivotIndex: idx + 1,
      pivotWord: stripSurfacePunctuation(s),
      pivotGroup,
      conceptId: null,
      slotKey: targetHints?.[idx]?.slotKey,
      koMeaning: targetHints?.[idx]?.koMeaning ?? stripSurfacePunctuation(s),
      enMeaning: targetHints?.[idx]?.enMeaning ?? stripSurfacePunctuation(s),
      matchedBy: 'proportional',
    }));
  }

  const alignedByGlobalIdx = new Map<number, ForceAlignedTargetToken>();

  // Step 1: Isolate dialect introducers (Tej,, Hej,, Słuchej,, Łoj,, Vea,, Che,, Дәл, Айнан, etc.)
  // so subsequent words NEVER suffer +1/+2 index shift!
  const nonIntroTargets: IndexedToken[] = [];
  for (let idx = 0; idx < targetSurfaces.length; idx++) {
    const surface = targetSurfaces[idx];
    const clean = stripSurfacePunctuation(surface);
    if (isDialectIntroducerToken(surface, idx, blockId)) {
      alignedByGlobalIdx.set(idx, {
        surface,
        clean,
        pos: 'INTJ',
        pivotIndex: 0,
        pivotWord: `방언도입 · ${clean}`,
        pivotGroup,
        conceptId: 'INTRODUCER_DIALECT',
        koMeaning: '방언도입',
        enMeaning: clean,
        isIntroducer: true,
        matchedBy: 'introducer',
      });
    } else {
      nonIntroTargets.push({ idx, surface, clean });
    }
  }

  if (nonIntroTargets.length === 0) {
    return targetSurfaces.map((_, idx) => alignedByGlobalIdx.get(idx)!);
  }

  // Global lookup of primary pivot tokens by unified conceptId & phrase slotKey
  const globalPivotByConcept = new Map<string, AnalyzedPivotToken[]>();
  const globalPivotBySlot = new Map<string, AnalyzedPivotToken[]>();
  for (const pt of pivotTokens) {
    if (pt.conceptId) {
      const list = globalPivotByConcept.get(pt.conceptId) ?? [];
      list.push(pt);
      globalPivotByConcept.set(pt.conceptId, list);
    }
    if (pt.slotKey) {
      const list = globalPivotBySlot.get(pt.slotKey) ?? [];
      list.push(pt);
      globalPivotBySlot.set(pt.slotKey, list);
    }
  }

  // Choose best clause granularity on non-introducer tokens (comma + conjunction > comma > sentence > whole)
  let targetClauses = splitIntoClauses(nonIntroTargets, true, true);
  let pivotClauses = splitIntoClauses(pivotTokens, true, true);

  if (targetClauses.length !== pivotClauses.length) {
    const tComma = splitIntoClauses(nonIntroTargets, true, false);
    const pComma = splitIntoClauses(pivotTokens, true, false);
    if (tComma.length === pComma.length) {
      targetClauses = tComma;
      pivotClauses = pComma;
    } else {
      const tSent = splitIntoClauses(nonIntroTargets, false, false);
      const pSent = splitIntoClauses(pivotTokens, false, false);
      if (tSent.length === pSent.length) {
        targetClauses = tSent;
        pivotClauses = pSent;
      } else {
        targetClauses = [nonIntroTargets];
        pivotClauses = [pivotTokens];
      }
    }
  }

  const isSemiticVso = SEMITIC_VSO_BLOCKS.has(blockId);

  for (let cIdx = 0; cIdx < targetClauses.length; cIdx++) {
    const tClause = targetClauses[cIdx];
    const pClause = pivotClauses[cIdx];
    const tLen = tClause.length;
    const pLen = pClause.length;

    // Pre-detect phrase hints, UNIFIED_CONCEPT_DICT, & native POS for every target token in this clause
    const clauseHints = tClause.map((t) => targetHints?.[t.idx]);
    const unifiedHits = tClause.map((t) => resolveConceptForChunk(t.surface, blockId, t.idx));
    const nativeHits: Array<NativePosHit | null> = tClause.map((t, i) => {
      const h = clauseHints[i];
      if (h?.pos) return { pos: h.pos, confidence: 'high' };
      return detectNativeTargetPos(blockId, t.surface, i, tLen);
    });

    const lockedPivotForTarget = new Map<number, { pLocal: number; matchedBy: ForceAlignedTargetToken['matchedBy'] }>();
    const usedPivotLocals = new Set<number>();

    const lockPair = (
      tLocal: number,
      pLocal: number,
      matchedBy: ForceAlignedTargetToken['matchedBy'],
    ) => {
      if (lockedPivotForTarget.has(tLocal)) return;
      lockedPivotForTarget.set(tLocal, { pLocal, matchedBy });
      usedPivotLocals.add(pLocal);
    };

    // Dummy-Subject Auto-Skip ("it is", "there is"):
    // If target clause has no explicit dummy subject slot, pre-mark dummy pivot tokens as skipped
    // so subsequent words NEVER suffer a +1 index shift!
    const targetHasDummy = clauseHints.some((h) => h?.isDummySkip || h?.slotKey === 'SLOT_DUMMY_BE');
    if (!targetHasDummy && pLen > tLen) {
      for (let pi = 0; pi < pLen; pi++) {
        if (pClause[pi].isDummySkip) {
          usedPivotLocals.add(pi);
        }
      }
    }

    // Anchor Pass 0A (Phrase / Idiom / Compound NP Slot Lock):
    for (let ti = 0; ti < tLen; ti++) {
      const tSlot = clauseHints[ti]?.slotKey;
      if (!tSlot) continue;
      let matchedPi = -1;
      for (let pi = 0; pi < pLen; pi++) {
        if (!usedPivotLocals.has(pi) && (pClause[pi].slotKey === tSlot || pClause[pi].conceptId === tSlot)) {
          matchedPi = pi;
          break;
        }
      }
      if (matchedPi >= 0) {
        lockPair(ti, matchedPi, 'phrase_slot');
      }
    }

    // Anchor Pass 0B (HIGHEST PRIORITY): Unified Concept ID SSOT Lock!
    // Never overwrite a known concept with a shifted proportional index!
    for (let ti = 0; ti < tLen; ti++) {
      if (lockedPivotForTarget.has(ti)) continue;
      const u = unifiedHits[ti];
      if (!u) continue;
      let matchedPi = -1;
      for (let pi = 0; pi < pLen; pi++) {
        if (!usedPivotLocals.has(pi) && pClause[pi].conceptId === u.id) {
          matchedPi = pi;
          break;
        }
      }
      if (matchedPi < 0) {
        for (let pi = 0; pi < pLen; pi++) {
          if (pClause[pi].conceptId === u.id) {
            matchedPi = pi;
            break;
          }
        }
      }
      if (matchedPi >= 0) {
        lockPair(ti, matchedPi, 'unified_concept');
      }
    }

    // Anchor Pass A: Proper Nouns (Chagatai / Uzbek) in occurrence order
    for (let ti = 0; ti < tLen; ti++) {
      if (lockedPivotForTarget.has(ti) || unifiedHits[ti]) continue;
      const tProp = detectProperNounAnchor(tClause[ti].clean);
      if (!tProp) continue;
      for (let pi = 0; pi < pLen; pi++) {
        if (usedPivotLocals.has(pi)) continue;
        if (detectProperNounAnchor(pClause[pi].clean) === tProp) {
          lockPair(ti, pi, 'anchor');
          break;
        }
      }
    }

    // Anchor Pass B: Numbers (16 / XVI / 16세기 / 16th)
    for (let ti = 0; ti < tLen; ti++) {
      if (lockedPivotForTarget.has(ti) || unifiedHits[ti]) continue;
      const tNum = detectNumberAnchor(tClause[ti].clean);
      if (!tNum) continue;
      for (let pi = 0; pi < pLen; pi++) {
        if (usedPivotLocals.has(pi)) continue;
        if (detectNumberAnchor(pClause[pi].clean) === tNum) {
          lockPair(ti, pi, 'anchor');
          break;
        }
      }
    }

    // Anchor Pass C: Coordinating Conjunctions
    for (let ti = 0; ti < tLen; ti++) {
      if (lockedPivotForTarget.has(ti) || unifiedHits[ti]) continue;
      if (nativeHits[ti]?.pos !== 'CONJ') continue;
      for (let pi = 0; pi < pLen; pi++) {
        if (usedPivotLocals.has(pi)) continue;
        if (pClause[pi].pos === 'CONJ') {
          lockPair(ti, pi, 'anchor');
          break;
        }
      }
    }

    // Anchor Pass D: Semitic VSO cross-swap
    if (isSemiticVso && tLen > 0 && !lockedPivotForTarget.has(0) && !unifiedHits[0]) {
      const firstNative = nativeHits[0];
      if (firstNative && (firstNative.pos === 'VERB' || firstNative.pos === 'ADV')) {
        const matchPi = pClause.findIndex(
          (p, pi) => !usedPivotLocals.has(pi) && (p.pos === firstNative.pos || p.pos === 'VERB'),
        );
        if (matchPi >= 0) {
          lockPair(0, matchPi, 'vso_swap');
        }
      }
    }

    // Anchor Pass E: KO_SOV Clause-Final Predicate Lock
    if (pivotGroup === 'KO_SOV' && tLen > 0 && pLen > 0) {
      const lastTi = tLen - 1;
      const lastPi = pLen - 1;
      if (
        !lockedPivotForTarget.has(lastTi) &&
        !unifiedHits[lastTi] &&
        !usedPivotLocals.has(lastPi) &&
        (pClause[lastPi].pos === 'VERB' || pClause[lastPi].pos === 'ADJ')
      ) {
        lockPair(lastTi, lastPi, 'sov_final');
      }
    }

    // Anchor Pass F: High-confidence Native VERB -> unmatched pivot VERB in same clause
    for (let ti = 0; ti < tLen; ti++) {
      if (lockedPivotForTarget.has(ti) || unifiedHits[ti]) continue;
      if (nativeHits[ti]?.pos !== 'VERB') continue;
      const targetRatio = tLen > 1 ? ti / (tLen - 1) : 0;
      let bestPi = -1;
      let bestDist = Infinity;
      for (let pi = 0; pi < pLen; pi++) {
        if (usedPivotLocals.has(pi)) continue;
        if (pClause[pi].pos === 'VERB') {
          const pRatio = pLen > 1 ? pi / (pLen - 1) : 0;
          const dist = Math.abs(targetRatio - pRatio);
          if (dist < bestDist) {
            bestDist = dist;
            bestPi = pi;
          }
        }
      }
      if (bestPi >= 0) {
        lockPair(ti, bestPi, 'pos_near');
      }
    }

    // Pass G: Finalize every token in clause
    for (let ti = 0; ti < tLen; ti++) {
      const h = clauseHints[ti];
      const u = unifiedHits[ti];

      // 0) CONFIRMED MULTI-WORD IDIOM / COMPOUND NP HINT HIT:
      // NEVER let proportional index shift override a confirmed idiom or compound NP meaning!
      if (h && (h.koMeaning || h.enMeaning)) {
        const locked = lockedPivotForTarget.get(ti);
        const exactClausePivot = locked ? pClause[locked.pLocal] : null;
        const globalSlotList = h.slotKey ? globalPivotBySlot.get(h.slotKey) : undefined;
        const matchedPivot = exactClausePivot ?? (globalSlotList ? globalSlotList[0] : null);
        alignedByGlobalIdx.set(tClause[ti].idx, {
          surface: tClause[ti].surface,
          clean: tClause[ti].clean,
          pos: h.pos ?? u?.pos ?? 'NOUN',
          pivotIndex: matchedPivot ? matchedPivot.pivotIndex : 0,
          pivotWord:
            pivotGroup === 'KO_SOV'
              ? h.koMeaning || u?.ko || tClause[ti].clean
              : h.enMeaning || u?.en || tClause[ti].clean,
          pivotGroup,
          conceptId: u?.id ?? null,
          slotKey: h.slotKey,
          koMeaning: h.koMeaning || u?.ko || '',
          enMeaning: h.enMeaning || u?.en || '',
          matchedBy: 'phrase_slot',
        });
        continue;
      }

      // 1) UNIFIED CONCEPT SSOT HIT:
      // NEVER let proportional index shift override a confirmed conceptId's ko/en meaning or POS!
      if (u) {
        const locked = lockedPivotForTarget.get(ti);
        const exactClausePivot = locked ? pClause[locked.pLocal] : null;
        const globalPivotList = globalPivotByConcept.get(u.id);
        const matchedPivot = exactClausePivot ?? (globalPivotList ? globalPivotList[0] : null);

        alignedByGlobalIdx.set(tClause[ti].idx, {
          surface: tClause[ti].surface,
          clean: tClause[ti].clean,
          pos: u.pos,
          pivotIndex: matchedPivot ? matchedPivot.pivotIndex : 0,
          pivotWord: pivotGroup === 'KO_SOV' ? u.ko : u.en,
          pivotGroup,
          conceptId: u.id,
          slotKey: h?.slotKey,
          koMeaning: u.ko,
          enMeaning: u.en,
          matchedBy: 'unified_concept',
        });
        continue;
      }

      // 2) Unregistered external word: align using introducer- & dummy-excluded index + anchor bounds
      let assignment = lockedPivotForTarget.get(ti);
      if (!assignment) {
        let leftT = -1;
        let leftP = 0;
        for (let k = ti - 1; k >= 0; k--) {
          const l = lockedPivotForTarget.get(k);
          if (l) {
            leftT = k;
            leftP = l.pLocal;
            break;
          }
        }
        let rightT = tLen;
        let rightP = pLen - 1;
        for (let k = ti + 1; k < tLen; k++) {
          const r = lockedPivotForTarget.get(k);
          if (r) {
            rightT = k;
            rightP = r.pLocal;
            break;
          }
        }
        const spanT = Math.max(1, rightT - leftT);
        const rel = (ti - leftT) / spanT;
        const approxPi =
          leftP <= rightP
            ? Math.min(pLen - 1, Math.max(0, Math.round(leftP + rel * (rightP - leftP))))
            : Math.min(pLen - 1, Math.max(0, Math.round((ti / Math.max(1, tLen - 1)) * (pLen - 1))));

        const nativePos = nativeHits[ti]?.pos;
        let chosenPi = -1;
        let matchedBy: ForceAlignedTargetToken['matchedBy'] = 'proportional';

        if (nativePos) {
          for (const delta of [0, -1, 1, -2, 2]) {
            const cand = approxPi + delta;
            if (cand >= 0 && cand < pLen && !usedPivotLocals.has(cand) && pClause[cand].pos === nativePos) {
              chosenPi = cand;
              matchedBy = 'pos_near';
              break;
            }
          }
        }
        if (chosenPi < 0) {
          for (const delta of [0, -1, 1, -2, 2]) {
            const cand = approxPi + delta;
            if (cand >= 0 && cand < pLen && !usedPivotLocals.has(cand)) {
              chosenPi = cand;
              break;
            }
          }
        }
        if (chosenPi < 0) {
          // Pick nearest non-dummy pivot token
          for (let cand = approxPi; cand < pLen; cand++) {
            if (!pClause[cand].isDummySkip) {
              chosenPi = cand;
              break;
            }
          }
          if (chosenPi < 0) chosenPi = approxPi;
        }
        usedPivotLocals.add(chosenPi);
        assignment = { pLocal: chosenPi, matchedBy };
      }

      const matchedPivot = pClause[assignment.pLocal];
      const nativeHit = nativeHits[ti];

      let finalPos: CanonicalPosId;
      if (nativeHit?.confidence === 'high') {
        finalPos = nativeHit.pos;
      } else if (assignment.matchedBy === 'sov_final' && (matchedPivot.pos === 'VERB' || matchedPivot.pos === 'ADJ')) {
        finalPos = matchedPivot.pos;
      } else if (nativeHit?.confidence === 'medium') {
        finalPos = nativeHit.pos;
      } else {
        finalPos = matchedPivot.pos;
      }

      const cleanPivotWord =
        matchedPivot.clean || stripSurfacePunctuation(matchedPivot.surface) || matchedPivot.surface;
      const isFunctionFallback =
        (assignment.matchedBy === 'proportional' || assignment.matchedBy === 'pos_near') &&
        nativeHit?.confidence === 'high' &&
        (finalPos === 'ART' || finalPos === 'PREP' || finalPos === 'CONJ' || finalPos === 'PRON' || finalPos === 'AUX');
      const pivotConceptClaimed =
        Boolean(matchedPivot.conceptId) &&
        unifiedHits.some((hit) => hit && hit.id === matchedPivot.conceptId);
      const allowInheritedConcept =
        !isFunctionFallback &&
        !pivotConceptClaimed &&
        (assignment.matchedBy === 'anchor' || assignment.matchedBy === 'phrase_slot');

      const funcFallbackKo: Partial<Record<CanonicalPosId, string>> = {
        ART: '관사',
        PREP: '전치사',
        CONJ: '접속사',
        PRON: '대명사',
        AUX: '조동사',
      };

      // NEVER blindly overwrite an unconfirmed external token with a shifted pivot word when matchedBy === 'proportional'
      // and the pivot was already claimed by another confirmed concept!
      const suppressShiftedProportional =
        assignment.matchedBy === 'proportional' &&
        (pivotConceptClaimed || Boolean(matchedPivot.isDummySkip));

      const inheritedKo = isFunctionFallback
        ? funcFallbackKo[finalPos] || ''
        : suppressShiftedProportional
          ? ''
          : pivotGroup === 'KO_SOV'
            ? matchedPivot.koMeaning || cleanPivotWord
            : matchedPivot.koMeaning || '';
      const inheritedEn = isFunctionFallback || suppressShiftedProportional
        ? ''
        : pivotGroup === 'EN_SVO'
          ? matchedPivot.enMeaning || cleanPivotWord
          : matchedPivot.enMeaning || '';

      alignedByGlobalIdx.set(tClause[ti].idx, {
        surface: tClause[ti].surface,
        clean: tClause[ti].clean,
        pos: finalPos,
        pivotIndex: isFunctionFallback || suppressShiftedProportional ? 0 : matchedPivot.pivotIndex,
        pivotWord: isFunctionFallback
          ? (funcFallbackKo[finalPos] || '')
          : suppressShiftedProportional
            ? ''
            : cleanPivotWord,
        pivotGroup,
        conceptId: allowInheritedConcept ? (matchedPivot.conceptId ?? null) : null,
        slotKey: h?.slotKey,
        koMeaning: inheritedKo,
        enMeaning: inheritedEn,
        matchedBy: assignment.matchedBy,
      });
    }
  }

  return targetSurfaces.map((_, idx) => alignedByGlobalIdx.get(idx)!);
}
