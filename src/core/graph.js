export const CARDINAL_DIRECTIONS = Object.freeze([
  'north',
  'east',
  'south',
  'west',
]);

const oppositeDirection = Object.freeze({
  north: 'south',
  east: 'west',
  south: 'north',
  west: 'east',
});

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

export function turnHeading(heading, turn) {
  const index = CARDINAL_DIRECTIONS.indexOf(heading);
  if (index < 0) return null;

  if (turn === 'left') return CARDINAL_DIRECTIONS[(index + 3) % 4];
  if (turn === 'right') return CARDINAL_DIRECTIONS[(index + 1) % 4];
  if (turn === 'around') return oppositeDirection[heading];
  return null;
}

export function getSegmentAtJunction(town, junctionId, direction) {
  return town.segments.find((segment) => {
    if (segment.from === junctionId) {
      return (
        getSegmentDirection(
          town.junctions.find((junction) => junction.id === segment.from),
          town.junctions.find((junction) => junction.id === segment.to),
        ) === direction
      );
    }

    if (segment.to === junctionId) {
      return (
        getSegmentDirection(
          town.junctions.find((junction) => junction.id === segment.to),
          town.junctions.find((junction) => junction.id === segment.from),
        ) === direction
      );
    }

    return false;
  }) ?? null;
}

export function getTraversalToNextJunction(town, location, heading) {
  if (!CARDINAL_DIRECTIONS.includes(heading)) {
    throw new RangeError('Heading must be cardinal.');
  }

  let segment;
  let fromPosition;
  let toPosition;
  let nextJunctionId;

  if (location?.type === 'junction') {
    const junction = town.junctions.find((item) => item.id === location.junctionId);
    if (!junction) throw new RangeError('Location refers to an unknown junction.');

    segment = getSegmentAtJunction(town, location.junctionId, heading);
    if (!segment) return null;

    if (segment.from === location.junctionId) {
      fromPosition = 0;
      toPosition = 1;
      nextJunctionId = segment.to;
    } else {
      fromPosition = 1;
      toPosition = 0;
      nextJunctionId = segment.from;
    }
  } else if (location?.type === 'segment') {
    segment = town.segments.find((item) => item.id === location.segmentId);
    if (!segment) throw new RangeError('Location refers to an unknown segment.');
    if (
      !Number.isFinite(location.position) ||
      location.position <= 0 ||
      location.position >= 1
    ) {
      throw new RangeError('Segment location must be strictly between 0 and 1.');
    }

    const from = town.junctions.find((junction) => junction.id === segment.from);
    const to = town.junctions.find((junction) => junction.id === segment.to);
    const direction = getSegmentDirection(from, to);
    if (heading === direction) {
      fromPosition = location.position;
      toPosition = 1;
      nextJunctionId = segment.to;
    } else if (heading === oppositeDirection[direction]) {
      fromPosition = location.position;
      toPosition = 0;
      nextJunctionId = segment.from;
    } else {
      throw new RangeError('Heading must follow the current segment.');
    }
  } else {
    throw new TypeError('Location must be a junction or segment location.');
  }

  const distance = segment.length * Math.abs(toPosition - fromPosition);
  if (!Number.isFinite(distance) || distance <= 0) {
    throw new RangeError(`Segment "${segment.id}" has an invalid traversal distance.`);
  }

  return {
    segmentId: segment.id,
    fromPosition,
    toPosition,
    nextJunctionId,
    heading,
    distance,
    kind: segment.kind,
    riverAdjacent: segment.riverAdjacent === true,
  };
}
