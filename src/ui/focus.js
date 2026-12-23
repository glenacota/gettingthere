// Breathing room between the sticky map's bottom edge and the question it should reveal.
const STICKY_MAP_GAP_PX = 8;

/** The height a sticky element covers at the top of the page, or 0 when it scrolls away. */
export function stickyHeight(element) {
  if (!element || typeof globalThis.getComputedStyle !== 'function') return 0;
  return globalThis.getComputedStyle(element).position === 'sticky' ? element.offsetHeight : 0;
}

/**
 * Move focus to the first control of a freshly loaded task.
 *
 * With a sticky map (portrait phones), the map covers the top of the page, so focus
 * must not scroll on its own: the question is scrolled into view below the map instead.
 */
export function focusTaskStart({ gaps, task }, { stickyTop = 0 } = {}) {
  const control = gaps?.querySelector?.('.gap-slot') ?? null;
  const sticky = stickyTop > 0;
  control?.focus?.({ preventScroll: sticky });
  const traveler = task?.closest?.('.traveler') ?? null;
  if (sticky && traveler) {
    traveler.style.scrollMarginTop = `${stickyTop + STICKY_MAP_GAP_PX}px`;
    traveler.scrollIntoView?.({ block: 'start' });
  }
  return control;
}
