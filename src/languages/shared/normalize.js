/**
 * Lower-case, apply a language's spelling tolerance, collapse whitespace and trim.
 *
 * `transform` receives the lower-cased text and returns it with the language's
 * replacements applied (German ä→ae and ß→ss, Italian curly apostrophe→straight).
 */
export function normalizeText(text, transform = (lowered) => lowered) {
  if (typeof text !== 'string') throw new TypeError('Text to normalize must be a string.');
  return transform(text.toLowerCase()).replace(/\s+/g, ' ').trim();
}
