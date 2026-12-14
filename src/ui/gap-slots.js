/** Class that marks a gap select holding a chosen phrase. */
export const GAP_FILLED_CLASS = 'filled';

// Native select chrome that text measurement cannot see: arrow (~16px), 2 x .35rem padding and the 1px underline.
// 34 leaves slack for the wider arrows some platforms draw.
const SLOT_CHROME_PX = 34;

/**
 * Reflect whether a gap select holds a real choice, so the slot can show it.
 * The placeholder option has an empty value.
 */
export function syncFilledState(select) {
  select.classList.toggle(GAP_FILLED_CLASS, select.value !== '');
}

/**
 * Size a gap select to its current option, so it starts at the placeholder width and follows the choice.
 * `measure(select, text)` returns the rendered text width in pixels; it is injected so this can be tested without a DOM.
 */
export function fitSelectWidth(select, measure) {
  const option = select.options[select.selectedIndex];
  const width = Math.ceil(measure(select, option?.text ?? '') + SLOT_CHROME_PX);
  select.style.width = `${width}px`;
}

/**
 * Move a sentence-ending period out of option labels so it can render as fixed text.
 * Only splits when every label ends with one; otherwise the labels stay untouched.
 * Returns the labels to show and whether a period was removed.
 */
export function splitSentenceEnd(texts) {
  const sentenceEnd = texts.length > 0 && texts.every((text) => text.endsWith('.'));
  return {
    labels: sentenceEnd ? texts.map((text) => text.slice(0, -1)) : texts,
    sentenceEnd,
  };
}
