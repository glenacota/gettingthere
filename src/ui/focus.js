/** Move focus to the first control of a freshly loaded task. */
export function focusTaskStart({ gaps }) {
  const control = gaps?.querySelector?.('.gap-slot') ?? null;
  control?.focus?.();
  return control;
}
