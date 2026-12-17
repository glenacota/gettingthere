/**
 * Move focus to the first gap-fill control, or to the free-text field when there are no gaps.
 * Returns the focused element so the choice can be tested without a DOM.
 */
export function focusTaskStart({ gaps, directions }) {
  const control = gaps?.querySelector?.('.gap-slot') ?? directions;
  control?.focus?.();
  return control ?? null;
}
