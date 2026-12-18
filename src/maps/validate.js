import { getSegmentDirection } from '../core/directions.js';

const oppositeDirection = Object.freeze({
  north: 'south',
  east: 'west',
  south: 'north',
  west: 'east',
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function addIssue(errors, code, path, message) {
  errors.push({ code, path, message });
}

function getIntersection(first, second) {
  const firstHorizontal = first.from.y === first.to.y;
  const secondHorizontal = second.from.y === second.to.y;

  if (firstHorizontal && secondHorizontal) {
    if (first.from.y !== second.from.y) return null;

    const start = Math.max(
      Math.min(first.from.x, first.to.x),
      Math.min(second.from.x, second.to.x),
    );
    const end = Math.min(
      Math.max(first.from.x, first.to.x),
      Math.max(second.from.x, second.to.x),
    );

    if (start > end) return null;
    if (start === end) return { x: start, y: first.from.y };
    return { overlap: true };
  }

  if (!firstHorizontal && !secondHorizontal) {
    if (first.from.x !== second.from.x) return null;

    const start = Math.max(
      Math.min(first.from.y, first.to.y),
      Math.min(second.from.y, second.to.y),
    );
    const end = Math.min(
      Math.max(first.from.y, first.to.y),
      Math.max(second.from.y, second.to.y),
    );

    if (start > end) return null;
    if (start === end) return { x: first.from.x, y: start };
    return { overlap: true };
  }

  const horizontal = firstHorizontal ? first : second;
  const vertical = firstHorizontal ? second : first;
  const x = vertical.from.x;
  const y = horizontal.from.y;
  const insideHorizontal =
    x >= Math.min(horizontal.from.x, horizontal.to.x) &&
    x <= Math.max(horizontal.from.x, horizontal.to.x);
  const insideVertical =
    y >= Math.min(vertical.from.y, vertical.to.y) &&
    y <= Math.max(vertical.from.y, vertical.to.y);

  return insideHorizontal && insideVertical ? { x, y } : null;
}

function sharesJunctionAtIntersection(first, second, intersection, junctionsById) {
  if (!Number.isFinite(intersection.x) || !Number.isFinite(intersection.y)) {
    return false;
  }

  const firstIds = [first.segment.from, first.segment.to];
  const secondIds = new Set([second.segment.from, second.segment.to]);

  return firstIds.some((junctionId) => {
    if (!secondIds.has(junctionId)) return false;
    const junction = junctionsById.get(junctionId);
    return junction?.x === intersection.x && junction?.y === intersection.y;
  });
}

export function validateTown(town) {
  const errors = [];

  if (!isRecord(town)) {
    addIssue(errors, 'INVALID_TOWN', 'town', 'Expected a Town object.');
    return { valid: false, errors };
  }

  const collections = {};
  for (const name of ['junctions', 'segments', 'landmarks']) {
    if (!Array.isArray(town[name])) {
      addIssue(errors, 'INVALID_COLLECTION', name, 'Expected an array.');
      collections[name] = [];
    } else {
      collections[name] = town[name];
    }
  }

  const ids = new Set();
  const junctionsById = new Map();
  const segmentsById = new Map();
  const geometricSegments = [];
  const adjacency = new Map();
  const exitsByJunction = new Map();

  for (const [index, junction] of collections.junctions.entries()) {
    const path = `junctions[${index}]`;
    if (!isRecord(junction)) {
      addIssue(errors, 'INVALID_JUNCTION', path, 'Expected a junction object.');
      continue;
    }

    const validId = typeof junction.id === 'string' && junction.id.trim() !== '';
    if (!validId) {
      addIssue(errors, 'INVALID_ID', `${path}.id`, 'Expected a non-empty string ID.');
    } else if (ids.has(junction.id)) {
      addIssue(errors, 'DUPLICATE_ID', `${path}.id`, `Duplicate ID "${junction.id}".`);
    } else {
      ids.add(junction.id);
      junctionsById.set(junction.id, junction);
      adjacency.set(junction.id, new Set());
    }

    if (!Number.isFinite(junction.x)) {
      addIssue(errors, 'INVALID_COORDINATE', `${path}.x`, 'Expected a finite x coordinate.');
    }
    if (!Number.isFinite(junction.y)) {
      addIssue(errors, 'INVALID_COORDINATE', `${path}.y`, 'Expected a finite y coordinate.');
    }

  }

  if (collections.junctions.length < 2) {
    addIssue(errors, 'TOO_FEW_JUNCTIONS', 'junctions', 'A Town needs at least two junctions.');
  }

  for (const [index, segment] of collections.segments.entries()) {
    const path = `segments[${index}]`;
    if (!isRecord(segment)) {
      addIssue(errors, 'INVALID_SEGMENT', path, 'Expected a segment object.');
      continue;
    }

    const validId = typeof segment.id === 'string' && segment.id.trim() !== '';
    if (!validId) {
      addIssue(errors, 'INVALID_ID', `${path}.id`, 'Expected a non-empty string ID.');
    } else if (ids.has(segment.id)) {
      addIssue(errors, 'DUPLICATE_ID', `${path}.id`, `Duplicate ID "${segment.id}".`);
    } else {
      ids.add(segment.id);
      segmentsById.set(segment.id, segment);
    }

    const from = junctionsById.get(segment.from);
    const to = junctionsById.get(segment.to);
    if (!from) {
      addIssue(errors, 'UNKNOWN_ENDPOINT', `${path}.from`, 'Unknown start junction.');
    }
    if (!to) {
      addIssue(errors, 'UNKNOWN_ENDPOINT', `${path}.to`, 'Unknown end junction.');
    }
    if (from && to && segment.from === segment.to) {
      addIssue(errors, 'SAME_ENDPOINT', path, 'A segment must connect two different junctions.');
    }

    if (!Number.isFinite(segment.length) || segment.length <= 0) {
      addIssue(errors, 'INVALID_LENGTH', `${path}.length`, 'Expected a positive finite length.');
    }
    if (segment.kind !== 'street' && segment.kind !== 'bridge') {
      addIssue(errors, 'INVALID_SEGMENT_KIND', `${path}.kind`, 'Expected "street" or "bridge".');
    }
    if (hasOwn(segment, 'riverAdjacent') && typeof segment.riverAdjacent !== 'boolean') {
      addIssue(errors, 'INVALID_RIVER_MARKER', `${path}.riverAdjacent`, 'Expected a boolean marker.');
    }

    if (from && to && segment.from !== segment.to) {
      adjacency.get(segment.from)?.add(segment.to);
      adjacency.get(segment.to)?.add(segment.from);

      const direction = getSegmentDirection(from, to);
      if (!direction) {
        addIssue(
          errors,
          'NON_CARDINAL_SEGMENT',
          path,
          'Segment must be horizontal or vertical with distinct endpoints.',
        );
      } else {
        for (const [junctionId, exitDirection] of [
          [segment.from, direction],
          [segment.to, oppositeDirection[direction]],
        ]) {
          let exits = exitsByJunction.get(junctionId);
          if (!exits) {
            exits = new Map();
            exitsByJunction.set(junctionId, exits);
          }

          if (exits.has(exitDirection)) {
            addIssue(
              errors,
              'DUPLICATE_EXIT_DIRECTION',
              path,
              `Junction "${junctionId}" has more than one ${exitDirection} exit.`,
            );
          } else {
            exits.set(exitDirection, segment.id);
          }
        }

        if (
          Number.isFinite(from.x) &&
          Number.isFinite(from.y) &&
          Number.isFinite(to.x) &&
          Number.isFinite(to.y)
        ) {
          geometricSegments.push({ segment, from, to });
        }
      }
    }
  }

  if (collections.segments.length === 0) {
    addIssue(errors, 'NO_SEGMENTS', 'segments', 'A Town needs at least one street segment.');
  }

  for (let firstIndex = 0; firstIndex < geometricSegments.length; firstIndex += 1) {
    const first = geometricSegments[firstIndex];
    for (let secondIndex = firstIndex + 1; secondIndex < geometricSegments.length; secondIndex += 1) {
      const second = geometricSegments[secondIndex];
      const intersection = getIntersection(
        { from: first.from, to: first.to },
        { from: second.from, to: second.to },
      );
      if (!intersection) continue;

      const path = `segments[${first.segment.id},${second.segment.id}]`;
      if (intersection.overlap) {
        addIssue(errors, 'OVERLAPPING_SEGMENTS', path, 'Segments must not overlap geometrically.');
        continue;
      }

      const sharesJunction = sharesJunctionAtIntersection(
        first,
        second,
        intersection,
        junctionsById,
      );
      const hasBridge = first.segment.kind === 'bridge' || second.segment.kind === 'bridge';
      if (!sharesJunction && !hasBridge) {
        addIssue(
          errors,
          'UNCONNECTED_CROSSING',
          path,
          'Crossing segments need a shared junction or a bridge.',
        );
      }
    }
  }

  if (junctionsById.size > 0) {
    const [start] = junctionsById.keys();
    const visited = new Set([start]);
    const pending = [start];

    while (pending.length > 0) {
      const junctionId = pending.pop();
      for (const neighbor of adjacency.get(junctionId) ?? []) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);
        pending.push(neighbor);
      }
    }

    if (visited.size !== junctionsById.size) {
      addIssue(errors, 'DISCONNECTED_TOWN', 'junctions', 'All Town junctions must be connected.');
    }
  }

  for (const [index, landmark] of collections.landmarks.entries()) {
    const path = `landmarks[${index}]`;
    if (!isRecord(landmark)) {
      addIssue(errors, 'INVALID_LANDMARK', path, 'Expected a landmark object.');
      continue;
    }

    if (typeof landmark.id !== 'string' || landmark.id.trim() === '') {
      addIssue(errors, 'INVALID_ID', `${path}.id`, 'Expected a non-empty string ID.');
    } else if (ids.has(landmark.id)) {
      addIssue(errors, 'DUPLICATE_ID', `${path}.id`, `Duplicate ID "${landmark.id}".`);
    } else {
      ids.add(landmark.id);
    }

    if (typeof landmark.kind !== 'string' || landmark.kind.trim() === '') {
      addIssue(errors, 'INVALID_LANDMARK_KIND', `${path}.kind`, 'Expected a non-empty landmark kind.');
    }

    const anchor = landmark.anchor;
    if (!isRecord(anchor)) {
      addIssue(errors, 'INVALID_LANDMARK_ANCHOR', `${path}.anchor`, 'Expected a landmark anchor.');
      continue;
    }

    if (anchor.type === 'junction') {
      if (!junctionsById.has(anchor.junctionId)) {
        addIssue(errors, 'UNKNOWN_LANDMARK_JUNCTION', `${path}.anchor.junctionId`, 'Unknown junction.');
      }
    } else if (anchor.type === 'segment') {
      if (!segmentsById.has(anchor.segmentId)) {
        addIssue(errors, 'UNKNOWN_LANDMARK_SEGMENT', `${path}.anchor.segmentId`, 'Unknown segment.');
      }
      if (!Number.isFinite(anchor.position) || anchor.position <= 0 || anchor.position >= 1) {
        addIssue(
          errors,
          'INVALID_LANDMARK_POSITION',
          `${path}.anchor.position`,
          'Segment landmark position must be strictly between 0 and 1.',
        );
      }
      if (anchor.side !== 'left' && anchor.side !== 'right') {
        addIssue(errors, 'INVALID_LANDMARK_SIDE', `${path}.anchor.side`, 'Expected "left" or "right".');
      }
    } else {
      addIssue(
        errors,
        'INVALID_LANDMARK_ANCHOR_TYPE',
        `${path}.anchor.type`,
        'Expected "junction" or "segment".',
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
