/**
 * Move focus to the first gap-fill control.
 * Returns the focused element so the choice can be tested without a DOM.
 */
export function focusTaskStart({ gaps }) {
  const control = gaps?.querySelector?.('.gap-slot') ?? null;
  control?.focus?.();
  return control;
}
