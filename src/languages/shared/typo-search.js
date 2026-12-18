/** True when one insertion, deletion or substitution turns `first` into `second`. */
export function editDistanceIsOne(first, second) {
  if (Math.abs(first.length - second.length) > 1) return false;
  let firstIndex = 0;
  let secondIndex = 0;
  let edits = 0;
  while (firstIndex < first.length && secondIndex < second.length) {
    if (first[firstIndex] === second[secondIndex]) {
      firstIndex += 1;
      secondIndex += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (first.length > second.length) firstIndex += 1;
    else if (second.length > first.length) secondIndex += 1;
    else {
      firstIndex += 1;
      secondIndex += 1;
    }
  }
  if (firstIndex < first.length || secondIndex < second.length) edits += 1;
  return edits === 1;
}

/**
 * Build the typo suggester for one language.
 *
 * `vocabulary(town)` lists the words a typo may be corrected to.
 * `candidate(correctedClause, town)` decides whether a correction is valid and
 * returns the value to suggest, or null.
 * `format(value, town)` turns that value into suggestion text.
 *
 * A suggestion is made only when exactly one correction is valid.
 */
export function createTypoSuggestion({ vocabulary, candidate, format }) {
  return function findTypoSuggestion(clause, town) {
    const words = clause.split(' ');
    const corrections = new Map();

    for (let index = 0; index < words.length; index += 1) {
      if (/\d/.test(words[index])) continue;
      for (const word of vocabulary(town)) {
        if (!editDistanceIsOne(words[index], word)) continue;
        const correctedWords = [...words];
        correctedWords[index] = word;
        const correctedClause = correctedWords.join(' ');
        const value = candidate(correctedClause, town);
        if (value) corrections.set(correctedClause, value);
      }
    }

    if (corrections.size !== 1) return null;
    const [value] = corrections.values();
    return format(value, town);
  };
}
