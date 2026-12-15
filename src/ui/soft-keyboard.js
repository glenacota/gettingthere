// A phone keyboard covers at least this much; browser chrome changes are smaller.
export const KEYBOARD_MIN_HEIGHT = 120;
// The iOS keyboard animates for about 250 ms; scroll once it has settled.
export const KEYBOARD_SETTLE_MS = 300;
// Set on <body> while the keyboard is open in the writing stage.
export const KEYBOARD_OPEN_CLASS = 'keyboard-open';

/**
 * Detect the soft keyboard from the visual viewport shrinking after a field is
 * focused. Safari shrinks only the visual viewport, while Chrome may resize the
 * layout viewport too, so a drop from the focused height is the common signal.
 */
export function trackSoftKeyboard({ visualViewport, threshold = KEYBOARD_MIN_HEIGHT } = {}) {
  let baseline = null;
  return {
    focus() {
      baseline = visualViewport?.height ?? null;
    },
    blur() {
      baseline = null;
    },
    isOpen() {
      if (baseline === null || !visualViewport) return false;
      return visualViewport.height <= baseline - threshold;
    },
  };
}
