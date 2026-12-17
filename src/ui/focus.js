export function focusTaskStart({ gaps }) {
  const control = gaps?.querySelector?.('.gap-slot') ?? null;
  control?.focus?.();
  return control;
}
