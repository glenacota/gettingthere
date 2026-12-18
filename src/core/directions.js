/** The four headings, in clockwise order. */
export const CARDINAL_DIRECTIONS = Object.freeze([
  'north',
  'east',
  'south',
  'west',
]);

/** The heading reached by turning around. */
export const oppositeDirection = Object.freeze({
  north: 'south',
  east: 'west',
  south: 'north',
  west: 'east',
});

/** Compass direction from one junction to another, or null when they are not axis-aligned. */
export function getSegmentDirection(fromJunction, toJunction) {
  if (fromJunction.x === toJunction.x) {
    if (toJunction.y < fromJunction.y) return 'north';
    if (toJunction.y > fromJunction.y) return 'south';
  }

  if (fromJunction.y === toJunction.y) {
    if (toJunction.x > fromJunction.x) return 'east';
    if (toJunction.x < fromJunction.x) return 'west';
  }

  return null;
}

/** The heading after a left, right or around turn, or null for an unknown turn. */
export function turnHeading(heading, turn) {
  const index = CARDINAL_DIRECTIONS.indexOf(heading);
  if (index < 0) return null;

  if (turn === 'left') return CARDINAL_DIRECTIONS[(index + 3) % 4];
  if (turn === 'right') return CARDINAL_DIRECTIONS[(index + 1) % 4];
  if (turn === 'around') return oppositeDirection[heading];
  return null;
}
