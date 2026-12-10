const PHRASE_INSTRUCTIONS = Object.freeze([
  Object.freeze({ type: 'STRAIGHT' }),
  Object.freeze({ type: 'TURN', turn: 'left' }),
  Object.freeze({ type: 'TURN', turn: 'right' }),
  Object.freeze({ type: 'TURN', turn: 'around' }),
  Object.freeze({ type: 'UNTIL', target: 'junction' }),
  Object.freeze({ type: 'CROSS', kind: 'street' }),
  Object.freeze({ type: 'CROSS', kind: 'bridge' }),
  Object.freeze({ type: 'ALONG', feature: 'river' }),
]);

/** Render route-neutral, complete instructions in the selected language. */
export function getPocketPhrases(pack, town) {
  return PHRASE_INSTRUCTIONS.map((instruction) => pack.render([instruction], town));
}

/** Insert a phrase without deleting text outside the selection. */
export function insertPhrase(text, start, end, phrase) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const prefix = before && !/\s$/.test(before) ? ' ' : '';
  const suffix = after && !/^\s/.test(after) ? ' ' : '';
  const insertion = `${prefix}${phrase}${suffix}`;
  return { text: `${before}${insertion}${after}`, caret: before.length + insertion.length };
}
