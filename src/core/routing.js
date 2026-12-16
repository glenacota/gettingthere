import { CARDINAL_DIRECTIONS, getSegmentDirection } from './graph.js';
import { validateTown } from '../maps/validate.js';

const oppositeDirection = Object.freeze({
  north: 'south',
  east: 'west',
  south: 'north',
  west: 'east',
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function getLocationKey(location) {
  if (location.type === 'junction') {
    return JSON.stringify(['junction', location.junctionId]);
  }
  return JSON.stringify(['segment', location.segmentId, location.position]);
}

function getStateKey(nodeKey, heading) {
  return JSON.stringify([nodeKey, heading]);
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

function extendLabel(current, transition, turns) {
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

  // Keep one chunk per traversal and recompute the sum, so a route's distance is
  // the same whether or not a landmark anchor split its segment into pieces.
  const chunkDistances = current.chunkDistances.slice();
  if (continuesSameSegment) {
    chunkDistances[chunkDistances.length - 1] =
      transition.length * Math.abs(transition.toPosition - lastTraversal.fromPosition);
  } else {
    chunkDistances.push(transition.distance);
  }

  return {
    turns,
    distance: chunkDistances.reduce((sum, chunk) => sum + chunk, 0),
    segmentIds: continuesSameSegment
      ? current.segmentIds
      : [...current.segmentIds, transition.segmentId],
    traversals,
    chunkDistances,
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
    length: segment.length,
  });
}

/**
 * Junctions are always nodes. Each extra location that sits on a segment splits
 * that segment, so it becomes a node too.
 */
function buildTransitionGraph(town, extraLocations, junctionsById) {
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

    for (const location of extraLocations) {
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

function resolveStart(start, startHeading, junctionsById, segmentsById) {
  if (!CARDINAL_DIRECTIONS.includes(startHeading)) {
    throw new RangeError('Start heading must be cardinal.');
  }

  const resolvedStart = resolveLocation(start, junctionsById, segmentsById, 'Start');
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
  return resolvedStart;
}

function makeZeroRoute(resolvedStart, resolvedDestination, startHeading) {
  return {
    start: resolvedStart,
    destination: resolvedDestination,
    startHeading,
    turns: 0,
    distance: 0,
    traversals: [],
  };
}

/**
 * Full label-setting search from one (start, heading). Returns the best label
 * for every reachable node. Labels only grow along a path, so the first label
 * popped for a node is its best one. That is why this can stop at no node and
 * still answer every destination.
 */
function searchTree(graph, startKey, startHeading) {
  const { nodeLocations, outgoing } = graph;
  const initialLabel = {
    turns: 0,
    distance: 0,
    segmentIds: [],
    traversals: [],
    chunkDistances: [],
  };
  const initialEntry = { nodeKey: startKey, heading: startHeading, label: initialLabel };
  const bestByState = new Map([[getStateKey(startKey, startHeading), initialEntry]]);
  const pending = [initialEntry];

  while (pending.length > 0) {
    pending.sort((first, second) => compareLabels(first.label, second.label));
    const current = pending.shift();
    const best = bestByState.get(getStateKey(current.nodeKey, current.heading)).label;
    if (compareLabels(current.label, best) !== 0) continue;

    const atJunction = nodeLocations.get(current.nodeKey).type === 'junction';
    for (const transition of outgoing.get(current.nodeKey)) {
      if (!atJunction && transition.direction !== current.heading) continue;

      const turns =
        current.label.turns +
        (atJunction && transition.direction !== current.heading ? 1 : 0);
      const label = extendLabel(current.label, transition, turns);
      if (!Number.isFinite(label.distance)) {
        throw new RangeError('Route distance exceeds the supported numeric range.');
      }
      const nextStateKey = getStateKey(transition.toKey, transition.direction);
      const previous = bestByState.get(nextStateKey);

      if (!previous || compareLabels(label, previous.label) < 0) {
        const entry = { nodeKey: transition.toKey, heading: transition.direction, label };
        bestByState.set(nextStateKey, entry);
        pending.push(entry);
      }
    }
  }

  const bestByNode = new Map();
  for (const { nodeKey, label } of bestByState.values()) {
    const previous = bestByNode.get(nodeKey);
    if (!previous || compareLabels(label, previous) < 0) bestByNode.set(nodeKey, label);
  }
  return bestByNode;
}

/**
 * Single search with the start and destination added as nodes. Used when either
 * one is not a landmark anchor, such as a test position or a junction-free point.
 */
function searchWithExtraNodes(town, resolvedStart, resolvedDestination, startHeading, junctionsById) {
  const graph = buildTransitionGraph(town, [resolvedStart, resolvedDestination], junctionsById);
  const startKey = getLocationKey(resolvedStart);
  const destinationKey = getLocationKey(resolvedDestination);
  const tree = searchTree(graph, startKey, startHeading);
  const label = tree.get(destinationKey);
  if (!label) return null;
  return {
    start: resolvedStart,
    destination: resolvedDestination,
    startHeading,
    turns: label.turns,
    distance: label.distance,
    traversals: label.traversals,
  };
}

/**
 * Build a route planner for one Town. Validation and the transition graph are
 * built once. Landmark anchors are graph nodes, so one search from a start and
 * heading answers every landmark destination.
 *
 * The planner snapshots the Town. Build a new planner after any change to it.
 *
 * @param {object} town
 * @returns {{ routesFrom: Function, route: Function }}
 * @throws {TypeError} code INVALID_TOWN, with `.issues`, for an invalid Town.
 */
export function createRoutePlanner(town) {
  const validation = validateTown(town);
  if (!validation.valid) throw makeInvalidTownError(validation.errors);

  const junctionsById = new Map(town.junctions.map((junction) => [junction.id, junction]));
  const segmentsById = new Map(town.segments.map((segment) => [segment.id, segment]));
  const anchors = town.landmarks.map((landmark) =>
    resolveLocation(landmark.anchor, junctionsById, segmentsById, 'Landmark anchor'),
  );
  const graph = buildTransitionGraph(town, anchors, junctionsById);
  const treeCache = new Map();

  function treeFor(startKey, startHeading) {
    const cacheKey = getStateKey(startKey, startHeading);
    let tree = treeCache.get(cacheKey);
    if (!tree) {
      tree = searchTree(graph, startKey, startHeading);
      treeCache.set(cacheKey, tree);
    }
    return tree;
  }

  /**
   * Check the start and heading now. Returns a lookup for destinations.
   * @throws {RangeError|TypeError} for a bad start or heading.
   */
  function routesFrom(start, startHeading) {
    const resolvedStart = resolveStart(start, startHeading, junctionsById, segmentsById);
    const startKey = getLocationKey(resolvedStart);
    const startIsAnchored = graph.nodeLocations.has(startKey);

    return (destination) => {
      const resolvedDestination = resolveLocation(
        destination,
        junctionsById,
        segmentsById,
        'Destination',
      );
      if (sameLocation(resolvedStart, resolvedDestination)) {
        return makeZeroRoute(resolvedStart, resolvedDestination, startHeading);
      }

      const destinationKey = getLocationKey(resolvedDestination);
      if (!startIsAnchored || !graph.nodeLocations.has(destinationKey)) {
        return searchWithExtraNodes(
          town,
          resolvedStart,
          resolvedDestination,
          startHeading,
          junctionsById,
        );
      }

      const label = treeFor(startKey, startHeading).get(destinationKey);
      if (!label) return null;
      return {
        start: resolvedStart,
        destination: resolvedDestination,
        startHeading,
        turns: label.turns,
        distance: label.distance,
        traversals: label.traversals.map((traversal) => ({ ...traversal })),
      };
    };
  }

  /** One-off query. Same as `routesFrom(start, startHeading)(destination)`. */
  function route(start, destination, startHeading) {
    return routesFrom(start, startHeading)(destination);
  }

  return Object.freeze({ routesFrom, route });
}
