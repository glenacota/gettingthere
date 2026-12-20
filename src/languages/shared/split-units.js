/**
 * Split Directions into units: whole sentences first, then clauses.
 *
 * A composed sentence is matched before clause splitting so its commas and
 * conjunctions are not mistaken for breaks. `mapClause` lets a language normalize
 * each clause before parsing (Italian strips accents at this point).
 */
export function splitUnitsIntoClauses(text, {
  normalize,
  sentencePattern,
  parseComposed,
  splitClauses,
  mapClause = (clause) => clause,
}) {
  return normalize(text)
    .split(sentencePattern)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .flatMap((sentence) => {
      const composed = parseComposed(sentence);
      return composed ? [composed] : splitClauses(sentence).map(mapClause);
    });
}
