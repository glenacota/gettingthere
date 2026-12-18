import { CARDINAL_DIRECTIONS, getSegmentDirection, oppositeDirection } from './directions.js';
import { validateTown } from '../maps/validate.js';

function anchorLocation(anchor) {
  return anchor.type === 'junction'
    ? { type: 'junction', junctionId: anchor.junctionId }
    : {
      type: 'segment',
      segmentId: anchor.segmentId,
      position: anchor.position,
      side: anchor.side,
    };
}

function locationKey(location) {
  return location.type === 'junction'
    ? `junction:${location.junctionId}`
    : `segment:${location.segmentId}:${location.position}`;
}

/**
 * A read model over one Town.
 *
 * Every consumer shares this instead of scanning the raw arrays: id lookups,
 * exits by junction and direction, landmark anchors, and the walking math that
 * turns a location and heading into the next traversal.
 *
 * The Town's collections stay available for drawing, and `validation` carries
 * validateTown's verdict so each entry point can keep its own failure policy
 * without re-running the check.
 */
export function createTownIndex(town) {
  const junctionsById = new Map(town.junctions.map((junction) => [junction.id, junction]));
  const segmentsById = new Map(town.segments.map((segment) => [segment.id, segment]));
  const segmentsByStreet = new Map();
  const directionsBySegment = new Map();
  const exitsByJunction = new Map(town.junctions.map((junction) => [junction.id, {}]));

  for (const segment of town.segments) {
    const from = junctionsById.get(segment.from);
    const to = junctionsById.get(segment.to);
    const direction = getSegmentDirection(from, to);
    directionsBySegment.set(segment.id, direction);
    if (direction) {
      exitsByJunction.get(segment.from)[direction] = { segmentId: segment.id, junctionId: segment.to };
      exitsByJunction.get(segment.to)[oppositeDirection[direction]] = {
        segmentId: segment.id,
        junctionId: segment.from,
      };
    }

    const streetSegments = segmentsByStreet.get(segment.streetId) ?? [];
    streetSegments.push(segment);
    segmentsByStreet.set(segment.streetId, streetSegments);
  }

  const landmarkLocationsById = new Map(
    town.landmarks.map((landmark) => [landmark.id, anchorLocation(landmark.anchor)]),
  );
  const landmarksByAnchorKey = new Map();
  for (const landmark of town.landmarks) {
    const key = locationKey(anchorLocation(landmark.anchor));
    const anchored = landmarksByAnchorKey.get(key) ?? [];
    anchored.push(landmark);
    landmarksByAnchorKey.set(key, anchored);
  }

  /**
   * Normalize a junction or segment location.
   * Throws on malformed input or unknown ids, so callers decide how loud to be.
   */
  function resolveLocation(location) {
    if (location === null || typeof location !== 'object' || Array.isArray(location)) {
      throw new TypeError('Location must be a junction or segment location.');
    }

    if (location.type === 'junction') {
      if (!junctionsById.has(location.junctionId)) {
        throw new RangeError('Location refers to an unknown junction.');
      }
      return { type: 'junction', junctionId: location.junctionId };
    }

    if (location.type === 'segment') {
      if (!segmentsById.has(location.segmentId)) {
        throw new RangeError('Location refers to an unknown segment.');
      }
      if (
        !Number.isFinite(location.position) ||
        location.position <= 0 ||
        location.position >= 1
      ) {
        throw new RangeError('Location position must be strictly between 0 and 1.');
      }
      return { type: 'segment', segmentId: location.segmentId, position: location.position };
    }

    throw new TypeError('Location type must be "junction" or "segment".');
  }

  /** True when two resolved locations name the same point. */
  function sameLocation(first, second) {
    return (
      first.type === second.type &&
      (first.type === 'junction'
        ? first.junctionId === second.junctionId
        : first.segmentId === second.segmentId && first.position === second.position)
    );
  }

  /** The landmark anchored exactly at a location, or null. */
  function landmarkAt(location) {
    return landmarksByAnchorKey.get(locationKey(location))?.[0] ?? null;
  }

  /** The segment leaving a junction in a direction, or null. */
  function segmentAt(junctionId, direction) {
    const exit = exitsByJunction.get(junctionId)?.[direction];
    return exit ? segmentsById.get(exit.segmentId) : null;
  }

  /**
   * The traversal that leaves a location along a heading, or null at a dead end.
   * Throws when the location or heading is invalid, matching the old graph helper.
   */
  function traversalFrom(location, heading) {
    if (!CARDINAL_DIRECTIONS.includes(heading)) {
      throw new RangeError('Heading must be cardinal.');
    }

    let segment;
    let fromPosition;
    let toPosition;
    let nextJunctionId;

    if (location?.type === 'junction') {
      if (!junctionsById.has(location.junctionId)) {
        throw new RangeError('Location refers to an unknown junction.');
      }

      const exit = exitsByJunction.get(location.junctionId)?.[heading];
      if (!exit) return null;
      segment = segmentsById.get(exit.segmentId);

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
      segment = segmentsById.get(location.segmentId);
      if (!segment) throw new RangeError('Location refers to an unknown segment.');
      if (
        !Number.isFinite(location.position) ||
        location.position <= 0 ||
        location.position >= 1
      ) {
        throw new RangeError('Segment location must be strictly between 0 and 1.');
      }

      const direction = directionsBySegment.get(segment.id);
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

  return Object.freeze({
    name: town.name,
    river: town.river,
    streets: town.streets,
    junctions: town.junctions,
    segments: town.segments,
    landmarks: town.landmarks,
    validation: validateTown(town),
    junctionsById,
    segmentsById,
    segmentsByStreet,
    directionsBySegment,
    landmarkLocationsById,
    exitsByJunction,
    resolveLocation,
    sameLocation,
    landmarkAt,
    segmentAt,
    traversalFrom,
  });
}
