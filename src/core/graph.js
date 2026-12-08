export const CARDINAL_DIRECTIONS = Object.freeze([
  'north',
  'east',
  'south',
  'west',
]);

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
