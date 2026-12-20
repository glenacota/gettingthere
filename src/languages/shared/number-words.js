/**
 * Build the spoken/digit number helpers for one language.
 *
 * `ordinals` and `cardinals` list the spoken forms starting at one and two.
 * `alternateOrdinals` is an optional second inflection used when parsing.
 * `ordinalDigits(n)` formats a number beyond the list and `ordinalDigitPattern`
 * recognizes that form (German "2.", Italian "2ª").
 */
export function createNumberWords({
  ordinals,
  alternateOrdinals = [],
  cardinals,
  ordinalDigits,
  ordinalDigitPattern,
}) {
  const ordinalWordLists = [ordinals, alternateOrdinals].filter((words) => words.length > 0);

  function ordinalText(n) {
    return n <= ordinals.length ? ordinals[n - 1] : ordinalDigits(n);
  }

  function ordinalValue(token) {
    const digits = token.match(ordinalDigitPattern);
    if (digits) {
      const n = Number(digits[1]);
      return Number.isSafeInteger(n) && n > 0 ? n : null;
    }
    for (const words of ordinalWordLists) {
      const index = words.indexOf(token);
      if (index !== -1) return index + 1;
    }
    return null;
  }

  // One is never written as a count.
  function cardinalText(n) {
    if (!Number.isSafeInteger(n) || n < 2) throw new RangeError('Cardinal count must be at least two.');
    return n <= cardinals.length + 1 ? cardinals[n - 2] : String(n);
  }

  function cardinalValue(token) {
    const digits = token.match(/^(\d+)$/);
    if (digits) {
      const n = Number(digits[1]);
      return Number.isSafeInteger(n) && n > 0 ? n : null;
    }
    const index = cardinals.indexOf(token);
    return index === -1 ? null : index + 2;
  }

  return Object.freeze({ ordinalText, ordinalValue, cardinalText, cardinalValue });
}
