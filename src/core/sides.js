/** The two sides of a street, as named by landmarks and instructions. */
export const SIDES = Object.freeze({ LEFT: 'left', RIGHT: 'right' });

/** True when a value names a street side. */
export function isSide(value) {
  return value === SIDES.LEFT || value === SIDES.RIGHT;
}

/** Throw unless a value names a street side, and return it for chaining. */
export function assertSide(value, message = 'Side must be left or right.') {
  if (!isSide(value)) throw new RangeError(message);
  return value;
}

/** The opposite side. */
export function otherSide(side) {
  return assertSide(side) === SIDES.LEFT ? SIDES.RIGHT : SIDES.LEFT;
}
