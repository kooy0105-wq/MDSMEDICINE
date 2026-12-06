import {
  findCrossTabMatches,
  type GrammarTokenCapsule,
} from '../engine/grammarEngine';

export interface SemanticChunk {
  chunkIndex: number;
  tokens: GrammarTokenCapsule[];
  displayText: string;   // Clean surface text for display & P2G conversion
  conceptKeys: string[]; // Semantic concept keys for 3-tier simultaneous highlight
}

const CLAUSE_BREAK_PUNCT = /[,.;:!?—–।॥،؟]$/;

/**
 * Splits target block grammar capsules into meaningful 2–3 word chunks
 * based on punctuation and conjunction/clause boundaries.
 */
export function buildSemanticChunks(
  tokens: GrammarTokenCapsule[],
  maxWordsPerChunk = 3,
): SemanticChunk[] {
  if (!tokens.length) return [];

  const chunks: SemanticChunk[] = [];
  let buffer: GrammarTokenCapsule[] = [];

  const flush = () => {
    if (!buffer.length) return;
    const cleanSurface = buffer
      .map((t) => t.row3Surface.replace(/[\u2066-\u2069]/g, '').trim())
      .filter(Boolean)
      .join(' ')
      .trim();

    if (cleanSurface) {
      chunks.push({
        chunkIndex: chunks.length,
        tokens: [...buffer],
        displayText: cleanSurface,
        conceptKeys: Array.from(
          new Set(
            buffer
              .map((t) => t.conceptKey)
              .filter((k) => Boolean(k) && !k.startsWith('CONCEPT_IDX_')),
          ),
        ),
      });
    }
    buffer = [];
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const isConjunctionStart =
      buffer.length >= 2 &&
      (tok.pos.code === 'CONJ' || tok.pos.code === 'EOMI');

    if (isConjunctionStart) {
      flush();
    }

    buffer.push(tok);

    const cleanWord = tok.row3Surface.replace(/[\u2066-\u2069]/g, '').trim();
    const endsWithPunct = CLAUSE_BREAK_PUNCT.test(cleanWord);
    if (endsWithPunct || buffer.length >= maxWordsPerChunk) {
      flush();
    }
  }

  flush();
  return chunks;
}

/**
 * Computes the union of highlighted token IDs across all 3 grammar tiers
 * for every token belonging to the active shadowing chunk.
 */
export function findChunkCrossTabMatches(
  chunk: SemanticChunk | null,
  allTabTokens: GrammarTokenCapsule[],
): Set<string> {
  const matched = new Set<string>();
  if (!chunk) return matched;

  for (const chunkTok of chunk.tokens) {
    matched.add(chunkTok.id);
    const sub = findCrossTabMatches(chunkTok, allTabTokens);
    for (const id of sub) matched.add(id);
  }

  if (chunk.conceptKeys.length > 0) {
    const keySet = new Set(chunk.conceptKeys);
    for (const tok of allTabTokens) {
      if (tok.conceptKey && keySet.has(tok.conceptKey)) {
        matched.add(tok.id);
      }
    }
  }

  return matched;
}
