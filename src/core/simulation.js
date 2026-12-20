import { CARDINAL_DIRECTIONS, oppositeDirection, turnHeading } from './directions.js';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function sideWhenWalking(anchorSide, traversal) {
  const walkingForward = traversal.toPosition > traversal.fromPosition;
  if (walkingForward) return anchorSide;
  return anchorSide === 'left' ? 'right' : 'left';
}

function makeResult(status, state, path, traversedSegments, failedAt, reason) {
  return {
    success: status === 'arrived',
    status,
    state: {
      location: { ...state.location },
      heading: state.heading,
    },
    path,
    traversedSegments,
    failedAt,
    reason,
  };
}

function isAhead(position, fromPosition, toPosition) {
  return toPosition > fromPosition
    ? position > fromPosition && position < toPosition
    : position < fromPosition && position > toPosition;
}

export function simulateInstructions(townIndex, start, destination, startHeading, instructions) {
  const initialState = {
    location: isRecord(start) ? { ...start } : { type: 'invalid' },
    heading: startHeading,
  };
  const path = [];
  const traversedSegments = [];
  const fail = (reason, failedAt = null) =>
    makeResult('blocked', initialState, path, traversedSegments, failedAt, reason);

  if (!townIndex.validation.valid) return fail('invalid_town');
  if (!CARDINAL_DIRECTIONS.includes(startHeading)) return fail('invalid_heading');
  let location;
  try {
    location = townIndex.resolveLocation(start);
  } catch {
    return fail('invalid_start');
  }

  let destinationLocation;
  try {
    destinationLocation = typeof destination === 'string'
      ? townIndex.landmarkLocationsById.get(destination) ?? null
      : townIndex.resolveLocation(destination);
  } catch {
    destinationLocation = null;
  }
  if (!destinationLocation) return fail('invalid_destination');
  if (!Array.isArray(instructions)) return fail('invalid_instructions');

  if (location.type === 'segment') {
    const segmentHeading = townIndex.directionsBySegment.get(location.segmentId);
    if (startHeading !== segmentHeading && startHeading !== oppositeDirection[segmentHeading]) {
      return fail('invalid_start_heading');
    }
  }

  const state = { location, heading: startHeading };
  if (location.type === 'junction') path.push(location.junctionId);

  function appendTraversal(traversal) {
    traversedSegments.push({ ...traversal });
    if (traversal.nextJunctionId) {
      state.location = { type: 'junction', junctionId: traversal.nextJunctionId };
      path.push(traversal.nextJunctionId);
    } else {
      state.location = {
        type: 'segment',
        segmentId: traversal.segmentId,
        position: traversal.toPosition,
      };
    }
  }

  function nextTraversal() {
    return townIndex.traversalFrom(state.location, state.heading);
  }

  function moveToNextJunction() {
    const traversal = nextTraversal();
    if (!traversal) return 'no_exit';
    appendTraversal(traversal);
    return null;
  }

  function moveUntilLandmark(landmarkId, passLandmark, side = null) {
    const target = townIndex.landmarkLocationsById.get(landmarkId) ?? null;
    if (!target) return 'landmark_not_found';
    if (side !== null) {
      if (side !== 'left' && side !== 'right') return 'invalid_side';
      if (target.type !== 'segment') return 'side_not_applicable';
    }

    let reached = townIndex.sameLocation(state.location, target);
    if (reached && !passLandmark) return null;

    while (true) {
      if (state.location.type === 'junction' && target.type === 'junction') {
        if (state.location.junctionId === target.junctionId) {
          reached = true;
          if (!passLandmark) return null;
        }
      } else if (target.type === 'segment' && state.location.type === 'segment') {
        if (
          state.location.segmentId === target.segmentId &&
          state.location.position === target.position
        ) {
          reached = true;
          if (!passLandmark) return null;
        }
      }

      const traversal = nextTraversal();
      if (!traversal) return reached ? 'no_exit' : 'landmark_not_ahead';
      const sameSegment = target.type === 'segment' && traversal.segmentId === target.segmentId;
      const targetAhead = sameSegment && isAhead(target.position, traversal.fromPosition, traversal.toPosition);

      if (targetAhead) {
        if (side !== null && sideWhenWalking(target.side, traversal) !== side) {
          return 'wrong_side';
        }
        const segment = townIndex.segmentsById.get(traversal.segmentId);
        const partial = {
          ...traversal,
          toPosition: target.position,
          nextJunctionId: null,
          distance: segment.length * Math.abs(target.position - traversal.fromPosition),
        };
        appendTraversal(partial);
        reached = true;
        if (!passLandmark) return null;
      } else {
        if (target.type === 'junction' && traversal.nextJunctionId === target.junctionId) {
          reached = true;
        }
        appendTraversal(traversal);
        if (reached && (!passLandmark || state.location.type === 'junction')) {
          if (!passLandmark) return null;
          if (target.type === 'junction' && state.location.junctionId === target.junctionId) {
            continue;
          }
          return null;
        }
      }
    }
  }

  function turnAtCurrentJunction(turn) {
    const heading = turnHeading(state.heading, turn);
    if (state.location.type !== 'junction') return 'no_turn';
    if (!townIndex.traversalFrom(state.location, heading)) return 'no_turn';
    state.heading = heading;
    return null;
  }

  function walkToNthIntersection(n, turn) {
    let count = 0;
    while (true) {
      const traversal = nextTraversal();
      if (!traversal) return 'no_such_intersection';
      // Every junction counts as a Kreuzung, including ones with no side street.
      appendTraversal(traversal);
      count += 1;
      if (count === n) return turnAtCurrentJunction(turn);
    }
  }

  function walkToEndAndTurn(turn) {
    while (true) {
      const traversal = nextTraversal();
      if (!traversal) break;
      appendTraversal(traversal);
    }
    return turnAtCurrentJunction(turn);
  }

  // Walk straight along `heading`, counting side-street branches on `side`.
  // Stops at the nth branch: the traversals that reach it and take it.
  function takeNthBranch(startLocation, heading, n, side) {
    const sideHeading = turnHeading(heading, side);
    const traversals = [];
    let current = startLocation;
    let skipCurrentJunction = current.type === 'junction';

    while (true) {
      if (current.type === 'junction' && !skipCurrentJunction) {
        const branch = townIndex.traversalFrom(current, sideHeading);
        if (branch) {
          if (n === 1) {
            traversals.push(branch);
            return { traversals, heading: branch.heading };
          }
          n -= 1;
        }
      }

      const straight = townIndex.traversalFrom(current, heading);
      if (!straight) return { failure: 'no_such_street' };

      traversals.push(straight);
      current = { type: 'junction', junctionId: straight.nextJunctionId };
      skipCurrentJunction = false;
    }
  }

  function describeDestinationAhead(relation) {
    if (relation !== 'ahead' && relation !== 'left' && relation !== 'right') {
      return 'invalid_relation';
    }
    const traversal = nextTraversal();
    if (!traversal) return 'destination_not_described';

    const onAhead =
      destinationLocation.type === 'junction'
        ? traversal.nextJunctionId === destinationLocation.junctionId
        : traversal.segmentId === destinationLocation.segmentId &&
          isAhead(destinationLocation.position, traversal.fromPosition, traversal.toPosition);
    if (!onAhead) return 'destination_not_described';
    if (relation === 'ahead') return null;

    const destinationSide =
      typeof destination === 'string' ? townIndex.landmarkLocationsById.get(destination)?.side : undefined;
    if (destinationLocation.type !== 'segment' || !destinationSide) {
      return 'destination_not_described';
    }
    return sideWhenWalking(destinationSide, traversal) === relation
      ? null
      : 'destination_not_described';
  }

  let turnedSinceMove = false;
  for (let index = 0; index < instructions.length; index += 1) {
    const instruction = instructions[index];
    if (!isRecord(instruction) || typeof instruction.type !== 'string') {
      return makeResult('blocked', state, path, traversedSegments, index, 'invalid_instruction');
    }

    const movedBefore = traversedSegments.length;
    let failure = null;
    switch (instruction.type) {
      case 'TURN': {
        const heading = turnHeading(state.heading, instruction.turn);
        if (!heading) failure = 'invalid_turn';
        else if (state.location.type !== 'junction') failure = 'turn_not_at_junction';
        // Two heading changes without movement compose into one, so a menu could pair a turn
        // with its opposite and still reach the destination.
        else if (turnedSinceMove) failure = 'consecutive_turns';
        else state.heading = heading;
        break;
      }
      case 'STRAIGHT': {
        const count = instruction.n ?? 1;
        if (!Number.isSafeInteger(count) || count < 1) {
          failure = 'invalid_instruction';
          break;
        }
        for (let step = 0; step < count && !failure; step += 1) failure = moveToNextJunction();
        break;
      }
      case 'TAKE_NTH': {
        if (!Number.isInteger(instruction.n) || instruction.n < 1) {
          failure = 'invalid_street_number';
          break;
        }
        if (instruction.side !== 'left' && instruction.side !== 'right') {
          failure = 'invalid_side';
          break;
        }
        const taken = takeNthBranch(state.location, state.heading, instruction.n, instruction.side);
        if (taken.failure) {
          failure = taken.failure;
          break;
        }
        for (const traversal of taken.traversals) appendTraversal(traversal);
        state.heading = taken.heading;
        break;
      }
      case 'TURN_AT': {
        const target = townIndex.landmarkLocationsById.get(instruction.landmark) ?? null;
        if (!target) {
          failure = 'landmark_not_found';
          break;
        }
        if (target.type !== 'junction') {
          failure = 'landmark_not_at_junction';
          break;
        }
        if (
          state.location.type !== 'junction' ||
          state.location.junctionId !== target.junctionId
        ) {
          failure = 'not_at_landmark';
          break;
        }
        if (instruction.side !== 'left' && instruction.side !== 'right') {
          failure = 'invalid_side';
          break;
        }
        const heading = turnHeading(state.heading, instruction.side);
        if (!townIndex.traversalFrom(state.location, heading)) {
          failure = 'no_turn';
          break;
        }
        if (turnedSinceMove) {
          failure = 'consecutive_turns';
          break;
        }
        state.heading = heading;
        break;
      }
      case 'UNTIL':
        if (instruction.target === 'junction') {
          failure = moveToNextJunction();
        } else if (typeof instruction.landmark === 'string') {
          failure = moveUntilLandmark(instruction.landmark, false, instruction.side ?? null);
        } else {
          failure = 'invalid_instruction';
        }
        break;
      case 'PASS':
        failure =
          typeof instruction.landmark === 'string'
            ? moveUntilLandmark(instruction.landmark, true, instruction.side ?? null)
            : 'invalid_instruction';
        break;
      case 'TURN_AT_JUNCTION': {
        if (!Number.isInteger(instruction.n) || instruction.n < 1) {
          failure = 'invalid_street_number';
          break;
        }
        if (instruction.turn !== 'left' && instruction.turn !== 'right') {
          failure = 'invalid_turn';
          break;
        }
        failure = walkToNthIntersection(instruction.n, instruction.turn);
        break;
      }
      case 'TURN_AT_END': {
        if (instruction.turn !== 'left' && instruction.turn !== 'right') {
          failure = 'invalid_turn';
          break;
        }
        failure = walkToEndAndTurn(instruction.turn);
        break;
      }
      case 'DESTINATION_IS':
        if (index !== instructions.length - 1) failure = 'destination_is_not_final';
        else failure = describeDestinationAhead(instruction.relation);
        break;
      case 'CROSS': {
        if (state.location.type !== 'junction') {
          failure = 'cross_not_at_junction';
          break;
        }
        if (instruction.kind !== 'bridge' && instruction.kind !== 'street') {
          failure = 'invalid_crossing_kind';
          break;
        }
        const traversal = nextTraversal();
        if (!traversal) {
          failure = 'no_crossing';
          break;
        }
        if (traversal.kind !== instruction.kind) {
          failure = 'wrong_crossing_kind';
          break;
        }
        appendTraversal(traversal);
        break;
      }
      case 'ALONG': {
        if (instruction.feature !== 'river') {
          failure = 'invalid_feature';
          break;
        }
        // Walking along the river with no river ahead would change nothing, so the learner is told instead.
        let moved = false;
        while (true) {
          const traversal = nextTraversal();
          if (!traversal || !traversal.riverAdjacent) break;
          appendTraversal(traversal);
          moved = true;
        }
        if (!moved) failure = 'no_river_ahead';
        break;
      }
      case 'ARRIVE':
        if (index !== instructions.length - 1) failure = 'arrive_not_final';
        else if (!townIndex.sameLocation(state.location, destinationLocation)) {
          failure = 'arrive_not_at_destination';
        }
        break;
      default:
        failure = 'unknown_instruction';
    }

    if (failure) {
      return makeResult('blocked', state, path, traversedSegments, index, failure);
    }

    if (traversedSegments.length > movedBefore) turnedSinceMove = false;
    else if (instruction.type === 'TURN' || instruction.type === 'TURN_AT') turnedSinceMove = true;
  }

  const arrived = townIndex.sameLocation(state.location, destinationLocation);
  return makeResult(
    arrived ? 'arrived' : 'stopped_short',
    state,
    path,
    traversedSegments,
    null,
    arrived ? null : 'destination_not_reached',
  );
}
