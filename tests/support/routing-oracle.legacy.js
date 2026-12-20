/**
 * Frozen routing oracle for the golden test.
 *
 * This is a pre-refactor copy of the simplest-route search, kept only so
 * `route-planner.golden.test.js` can compare the production planner with the
 * behaviour it replaced. Do not extend it, do not "fix" it, and never import it
 * from production code. If the planner's contract changes on purpose, update the
 * golden test and this oracle together.
 */
import { CARDINAL_DIRECTIONS, getSegmentDirection, oppositeDirection } from '../../src/core/directions.js';
import { isRecord } from '../../src/core/value-guards.js';
import { validateTown } from '../../src/maps/validate.js';

function getLocationKey(location) {
  if (location.type === 'junction') {
    return JSON.stringify(['junction', location.junctionId]);
  }
  return JSON.stringify(['segment', location.segmentId, location.position]);
}

function resolveLocation(location, junctionsById, segmentsById, label) {
  if (!isRecord(location)) {
    throw new TypeError(`${label} must be a junction or segment location.`);
  }

  if (location.type === 'junction') {
    if (!junctionsById.has(location.junctionId)) {
      throw new RangeError(`${label} refers to an unknown junction.`);
    }
    return { type: 'junction', junctionId: location.junctionId };
  }

  if (location.type === 'segment') {
    if (!segmentsById.has(location.segmentId)) {
      throw new RangeError(`${label} refers to an unknown segment.`);
    }
    if (
      !Number.isFinite(location.position) ||
      location.position <= 0 ||
      location.position >= 1
    ) {
      throw new RangeError(`${label} position must be strictly between 0 and 1.`);
    }
    return {
      type: 'segment',
      segmentId: location.segmentId,
      position: location.position,
    };
  }

  throw new TypeError(`${label} type must be "junction" or "segment".`);
}

function sameLocation(first, second) {
  return (
    first.type === second.type &&
    (first.type === 'junction'
      ? first.junctionId === second.junctionId
      : first.segmentId === second.segmentId && first.position === second.position)
  );
}

function compareSequences(first, second) {
  const sharedLength = Math.min(first.length, second.length);
  for (let index = 0; index < sharedLength; index += 1) {
    if (first[index] === second[index]) continue;
    return first[index] < second[index] ? -1 : 1;
  }
  return first.length - second.length;
}

function compareLabels(first, second) {
  if (first.turns !== second.turns) return first.turns - second.turns;
  if (first.distance !== second.distance) {
    return first.distance < second.distance ? -1 : 1;
  }
  return compareSequences(first.segmentIds, second.segmentIds);
}

function extendLabel(current, transition, turns, distance) {
  const traversals = current.traversals.slice();
  const lastTraversal = traversals[traversals.length - 1];
  const continuesSameSegment =
    lastTraversal?.segmentId === transition.segmentId &&
    lastTraversal.toPosition === transition.fromPosition &&
    Math.sign(lastTraversal.toPosition - lastTraversal.fromPosition) ===
      Math.sign(transition.toPosition - transition.fromPosition);

  if (continuesSameSegment) {
    traversals[traversals.length - 1] = {
      ...lastTraversal,
      toPosition: transition.toPosition,
    };
  } else {
    traversals.push({
      segmentId: transition.segmentId,
      fromPosition: transition.fromPosition,
      toPosition: transition.toPosition,
    });
  }

  return {
    turns,
    distance,
    segmentIds: continuesSameSegment
      ? current.segmentIds
      : [...current.segmentIds, transition.segmentId],
    traversals,
  };
}

function makeInvalidTownError(issues) {
  const error = new TypeError('Cannot find a route in an invalid Town.');
  error.code = 'INVALID_TOWN';
  error.issues = issues;
  return error;
}

function addNode(nodeLocations, outgoing, location) {
  const key = getLocationKey(location);
  if (!nodeLocations.has(key)) {
    nodeLocations.set(key, location);
    outgoing.set(key, []);
  }
  return key;
}

function addTransition(outgoing, fromKey, toKey, segment, fromPosition, toPosition, direction) {
  const distance = segment.length * Math.abs(toPosition - fromPosition);
  if (!Number.isFinite(distance) || distance <= 0) {
    throw new RangeError(`Segment "${segment.id}" has an invalid traversal distance.`);
  }

  outgoing.get(fromKey).push({
    toKey,
    segmentId: segment.id,
    fromPosition,
    toPosition,
    direction,
    distance,
  });
}

function buildTransitionGraph(town, start, destination, junctionsById) {
  const nodeLocations = new Map();
  const outgoing = new Map();

  for (const junction of town.junctions) {
    addNode(nodeLocations, outgoing, { type: 'junction', junctionId: junction.id });
  }

  for (const segment of town.segments) {
    const points = [
      { position: 0, location: { type: 'junction', junctionId: segment.from } },
      { position: 1, location: { type: 'junction', junctionId: segment.to } },
    ];

    for (const location of [start, destination]) {
      if (location.type === 'segment' && location.segmentId === segment.id) {
        points.push({ position: location.position, location });
      }
    }

    points.sort((first, second) => first.position - second.position);
    const pointKeys = points.map(({ location }) => addNode(nodeLocations, outgoing, location));
    const forwardDirection = getSegmentDirection(
      junctionsById.get(segment.from),
      junctionsById.get(segment.to),
    );
    const reverse = oppositeDirection[forwardDirection];

    for (let index = 0; index < points.length - 1; index += 1) {
      const fromPosition = points[index].position;
      const toPosition = points[index + 1].position;
      if (fromPosition === toPosition) continue;

      addTransition(
        outgoing,
        pointKeys[index],
        pointKeys[index + 1],
        segment,
        fromPosition,
        toPosition,
        forwardDirection,
      );
      addTransition(
        outgoing,
        pointKeys[index + 1],
        pointKeys[index],
        segment,
        toPosition,
        fromPosition,
        reverse,
      );
    }
  }

  return { nodeLocations, outgoing };
}

export function findSimplestRoute(town, start, destination, startHeading) {
  const validation = validateTown(town);
  if (!validation.valid) throw makeInvalidTownError(validation.errors);
  if (!CARDINAL_DIRECTIONS.includes(startHeading)) {
    throw new RangeError('Start heading must be cardinal.');
  }

  const junctionsById = new Map(town.junctions.map((junction) => [junction.id, junction]));
  const segmentsById = new Map(town.segments.map((segment) => [segment.id, segment]));
  const resolvedStart = resolveLocation(start, junctionsById, segmentsById, 'Start');
  const resolvedDestination = resolveLocation(
    destination,
    junctionsById,
    segmentsById,
    'Destination',
  );

  if (resolvedStart.type === 'segment') {
    const segment = segmentsById.get(resolvedStart.segmentId);
    const direction = getSegmentDirection(
      junctionsById.get(segment.from),
      junctionsById.get(segment.to),
    );
    if (startHeading !== direction && startHeading !== oppositeDirection[direction]) {
      throw new RangeError('Start heading must follow the start segment.');
    }
  }

  if (sameLocation(resolvedStart, resolvedDestination)) {
    return {
      start: resolvedStart,
      destination: resolvedDestination,
      startHeading,
      turns: 0,
      distance: 0,
      traversals: [],
    };
  }

  const { nodeLocations, outgoing } = buildTransitionGraph(
    town,
    resolvedStart,
    resolvedDestination,
    junctionsById,
  );
  const startKey = getLocationKey(resolvedStart);
  const destinationKey = getLocationKey(resolvedDestination);
  const initialLabel = { turns: 0, distance: 0, segmentIds: [], traversals: [] };
  const initialStateKey = JSON.stringify([startKey, startHeading]);
  const bestByState = new Map([[initialStateKey, initialLabel]]);
  const pending = [{ nodeKey: startKey, heading: startHeading, label: initialLabel }];

  while (pending.length > 0) {
    pending.sort((first, second) => compareLabels(first.label, second.label));
    const current = pending.shift();
    const stateKey = JSON.stringify([current.nodeKey, current.heading]);
    const best = bestByState.get(stateKey);
    if (compareLabels(current.label, best) !== 0) continue;

    if (current.nodeKey === destinationKey) {
      return {
        start: resolvedStart,
        destination: resolvedDestination,
        startHeading,
        turns: current.label.turns,
        distance: current.label.distance,
        traversals: current.label.traversals,
      };
    }

    const atJunction = nodeLocations.get(current.nodeKey).type === 'junction';
    for (const transition of outgoing.get(current.nodeKey)) {
      if (!atJunction && transition.direction !== current.heading) continue;

      const turns =
        current.label.turns +
        (atJunction && transition.direction !== current.heading ? 1 : 0);
      const distance = current.label.distance + transition.distance;
      if (!Number.isFinite(distance)) {
        throw new RangeError('Route distance exceeds the supported numeric range.');
      }

      const label = extendLabel(current.label, transition, turns, distance);
      const nextStateKey = JSON.stringify([transition.toKey, transition.direction]);
      const previous = bestByState.get(nextStateKey);

      if (!previous || compareLabels(label, previous) < 0) {
        bestByState.set(nextStateKey, label);
        pending.push({
          nodeKey: transition.toKey,
          heading: transition.direction,
          label,
        });
      }
    }
  }

  return null;
}
