import { CARDINAL_DIRECTIONS, oppositeDirection } from './directions.js';

function getLocationKey(location) {
  if (location.type === 'junction') {
    return JSON.stringify(['junction', location.junctionId]);
  }
  return JSON.stringify(['segment', location.segmentId, location.position]);
}

function getStateKey(nodeKey, heading) {
  return JSON.stringify([nodeKey, heading]);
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
  // Staying on the same segment in the same direction extends the last traversal instead
  // of starting a new one, so a route reports a street once and its distance stays exact.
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

function buildTransitionGraph(index, extraLocations) {
  const nodeLocations = new Map();
  const outgoing = new Map();

  for (const junction of index.junctions) {
    addNode(nodeLocations, outgoing, { type: 'junction', junctionId: junction.id });
  }

  for (const segment of index.segments) {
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
    const forwardDirection = index.directionsBySegment.get(segment.id);
    const reverse = oppositeDirection[forwardDirection];

    for (let pointIndex = 0; pointIndex < points.length - 1; pointIndex += 1) {
      const fromPosition = points[pointIndex].position;
      const toPosition = points[pointIndex + 1].position;
      if (fromPosition === toPosition) continue;

      addTransition(
        outgoing,
        pointKeys[pointIndex],
        pointKeys[pointIndex + 1],
        segment,
        fromPosition,
        toPosition,
        forwardDirection,
      );
      addTransition(
        outgoing,
        pointKeys[pointIndex + 1],
        pointKeys[pointIndex],
        segment,
        toPosition,
        fromPosition,
        reverse,
      );
    }
  }

  return { nodeLocations, outgoing };
}

function resolveStart(start, startHeading, index) {
  if (!CARDINAL_DIRECTIONS.includes(startHeading)) {
    throw new RangeError('Start heading must be cardinal.');
  }

  const resolvedStart = index.resolveLocation(start);
  if (resolvedStart.type === 'segment') {
    const direction = index.directionsBySegment.get(resolvedStart.segmentId);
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

  // A sorted array stands in for a priority queue: the frontier stays small on these Town
  // graphs and this keeps the search dependency-free. Labels compare turns before distance
  // because a route with fewer turns is easier to follow, and distance only breaks ties.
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

function searchWithExtraNodes(index, resolvedStart, resolvedDestination, startHeading) {
  const graph = buildTransitionGraph(index, [resolvedStart, resolvedDestination]);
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

/** A planner for one Town that caches route trees per start location and heading. */
export function createRoutePlanner(index) {
  if (!index.validation.valid) throw makeInvalidTownError(index.validation.errors);

  const anchors = [...index.landmarkLocationsById.values()];
  const graph = buildTransitionGraph(index, anchors);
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

  function routesFrom(start, startHeading) {
    const resolvedStart = resolveStart(start, startHeading, index);
    const startKey = getLocationKey(resolvedStart);
    const startIsAnchored = graph.nodeLocations.has(startKey);

    return (destination) => {
      const resolvedDestination = index.resolveLocation(destination);
      if (index.sameLocation(resolvedStart, resolvedDestination)) {
        return makeZeroRoute(resolvedStart, resolvedDestination, startHeading);
      }

      const destinationKey = getLocationKey(resolvedDestination);
      if (!startIsAnchored || !graph.nodeLocations.has(destinationKey)) {
        return searchWithExtraNodes(
          index,
          resolvedStart,
          resolvedDestination,
          startHeading,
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

  function route(start, destination, startHeading) {
    return routesFrom(start, startHeading)(destination);
  }

  return Object.freeze({ routesFrom, route });
}

/**
 * Shortest walking distance between two locations, ignoring heading and turn count.
 *
 * `createRoutePlanner` minimizes turns first, which can prefer a long zigzag over a shorter
 * walk with one more turn. This is the plain distance lower bound used to spot such detours.
 */
export function shortestWalkDistance(index, from, to) {
  if (!index.validation.valid) throw makeInvalidTownError(index.validation.errors);

  const lengthOf = (segmentId) => index.segmentsById.get(segmentId).length;
  // A segment anchor joins the graph at both ends, paying the walk to each end.
  const entryCosts = (location) => {
    if (location.type === 'junction') return [[location.junctionId, 0]];
    const segment = index.segmentsById.get(location.segmentId);
    return [
      [segment.from, location.position * segment.length],
      [segment.to, (1 - location.position) * segment.length],
    ];
  };

  if (from.type === 'segment' && to.type === 'segment' && from.segmentId === to.segmentId) {
    return Math.abs(from.position - to.position) * lengthOf(from.segmentId);
  }

  const distances = new Map();
  const queue = [];
  for (const [junctionId, cost] of entryCosts(from)) {
    distances.set(junctionId, cost);
    queue.push([cost, junctionId]);
  }
  while (queue.length) {
    queue.sort((first, second) => first[0] - second[0]);
    const [distance, junctionId] = queue.shift();
    if (distance > distances.get(junctionId)) continue;
    for (const exit of Object.values(index.exitsByJunction.get(junctionId) ?? {})) {
      const next = distance + lengthOf(exit.segmentId);
      if (next < (distances.get(exit.junctionId) ?? Infinity)) {
        distances.set(exit.junctionId, next);
        queue.push([next, exit.junctionId]);
      }
    }
  }

  let best = Infinity;
  for (const [junctionId, cost] of entryCosts(to)) {
    best = Math.min(best, (distances.get(junctionId) ?? Infinity) + cost);
  }
  return best;
}
