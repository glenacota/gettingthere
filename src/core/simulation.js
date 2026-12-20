import { CARDINAL_DIRECTIONS, oppositeDirection, turnHeading } from './directions.js';
import { INSTRUCTION_TYPES } from './instruction-types.js';
import { FAILURE_REASONS } from './failure-reasons.js';
import { isSide, otherSide } from './sides.js';
import { isRecord } from './value-guards.js';

/** Which side of the walker a landmark's left/right anchor appears on. */
export function sideWhenWalking(anchorSide, traversal) {
  const walkingForward = traversal.toPosition > traversal.fromPosition;
  if (walkingForward) return anchorSide;
  return otherSide(anchorSide);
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

/** Follow instructions from the start anchor and report the final state, traversals and any failure. */
export function simulateInstructions(townIndex, start, destination, startHeading, instructions) {
  const initialState = {
    location: isRecord(start) ? { ...start } : { type: 'invalid' },
    heading: startHeading,
  };
  const path = [];
  const traversedSegments = [];
  const fail = (reason, failedAt = null) =>
    makeResult('blocked', initialState, path, traversedSegments, failedAt, reason);

  if (!townIndex.validation.valid) return fail(FAILURE_REASONS.INVALID_TOWN);
  if (!CARDINAL_DIRECTIONS.includes(startHeading)) return fail(FAILURE_REASONS.INVALID_HEADING);
  let location;
  try {
    location = townIndex.resolveLocation(start);
  } catch {
    return fail(FAILURE_REASONS.INVALID_START);
  }

  let destinationLocation;
  try {
    destinationLocation = typeof destination === 'string'
      ? townIndex.landmarkLocationsById.get(destination) ?? null
      : townIndex.resolveLocation(destination);
  } catch {
    destinationLocation = null;
  }
  if (!destinationLocation) return fail(FAILURE_REASONS.INVALID_DESTINATION);
  if (!Array.isArray(instructions)) return fail(FAILURE_REASONS.INVALID_INSTRUCTIONS);

  if (location.type === 'segment') {
    const segmentHeading = townIndex.directionsBySegment.get(location.segmentId);
    if (startHeading !== segmentHeading && startHeading !== oppositeDirection[segmentHeading]) {
      return fail(FAILURE_REASONS.INVALID_START_HEADING);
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
    if (!traversal) return FAILURE_REASONS.NO_EXIT;
    appendTraversal(traversal);
    return null;
  }

  function moveUntilLandmark(landmarkId, passLandmark, side = null) {
    const target = townIndex.landmarkLocationsById.get(landmarkId) ?? null;
    if (!target) return FAILURE_REASONS.LANDMARK_NOT_FOUND;
    if (side !== null) {
      if (!isSide(side)) return FAILURE_REASONS.INVALID_SIDE;
      if (target.type !== 'segment') return FAILURE_REASONS.SIDE_NOT_APPLICABLE;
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
      if (!traversal) return reached ? FAILURE_REASONS.NO_EXIT : FAILURE_REASONS.LANDMARK_NOT_AHEAD;
      const sameSegment = target.type === 'segment' && traversal.segmentId === target.segmentId;
      const targetAhead = sameSegment && isAhead(target.position, traversal.fromPosition, traversal.toPosition);

      if (targetAhead) {
        if (side !== null && sideWhenWalking(target.side, traversal) !== side) {
          return FAILURE_REASONS.WRONG_SIDE;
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
    if (state.location.type !== 'junction') return FAILURE_REASONS.NO_TURN;
    if (!townIndex.traversalFrom(state.location, heading)) return FAILURE_REASONS.NO_TURN;
    state.heading = heading;
    return null;
  }

  function walkToNthIntersection(n, turn) {
    let count = 0;
    while (true) {
      const traversal = nextTraversal();
      if (!traversal) return FAILURE_REASONS.NO_SUCH_INTERSECTION;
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
  function takeNthBranch(startLocation, heading, branchNumber, side) {
    const sideHeading = turnHeading(heading, side);
    const traversals = [];
    let current = startLocation;
    let remaining = branchNumber;
    let skipCurrentJunction = current.type === 'junction';

    while (true) {
      if (current.type === 'junction' && !skipCurrentJunction) {
        const branch = townIndex.traversalFrom(current, sideHeading);
        if (branch) {
          if (remaining === 1) {
            traversals.push(branch);
            return { traversals, heading: branch.heading };
          }
          remaining -= 1;
        }
      }

      const straight = townIndex.traversalFrom(current, heading);
      if (!straight) return { failure: FAILURE_REASONS.NO_SUCH_STREET };

      traversals.push(straight);
      current = { type: 'junction', junctionId: straight.nextJunctionId };
      skipCurrentJunction = false;
    }
  }

  function describeDestinationAhead(relation) {
    if (relation !== 'ahead' && !isSide(relation)) {
      return FAILURE_REASONS.INVALID_RELATION;
    }
    const traversal = nextTraversal();
    if (!traversal) return FAILURE_REASONS.DESTINATION_NOT_DESCRIBED;

    const onAhead =
      destinationLocation.type === 'junction'
        ? traversal.nextJunctionId === destinationLocation.junctionId
        : traversal.segmentId === destinationLocation.segmentId &&
          isAhead(destinationLocation.position, traversal.fromPosition, traversal.toPosition);
    if (!onAhead) return FAILURE_REASONS.DESTINATION_NOT_DESCRIBED;
    if (relation === 'ahead') return null;

    const destinationSide =
      typeof destination === 'string' ? townIndex.landmarkLocationsById.get(destination)?.side : undefined;
    if (destinationLocation.type !== 'segment' || !destinationSide) {
      return FAILURE_REASONS.DESTINATION_NOT_DESCRIBED;
    }
    return sideWhenWalking(destinationSide, traversal) === relation
      ? null
      : FAILURE_REASONS.DESTINATION_NOT_DESCRIBED;
  }

  let turnedSinceMove = false;
  for (let index = 0; index < instructions.length; index += 1) {
    const instruction = instructions[index];
    if (!isRecord(instruction) || typeof instruction.type !== 'string') {
      return makeResult('blocked', state, path, traversedSegments, index, FAILURE_REASONS.INVALID_INSTRUCTION);
    }

    const movedBefore = traversedSegments.length;
    let failure = null;
    switch (instruction.type) {
      case INSTRUCTION_TYPES.TURN: {
        const heading = turnHeading(state.heading, instruction.turn);
        if (!heading) failure = FAILURE_REASONS.INVALID_TURN;
        else if (state.location.type !== 'junction') failure = FAILURE_REASONS.TURN_NOT_AT_JUNCTION;
        // Two heading changes without movement compose into one, so a menu could pair a turn
        // with its opposite and still reach the destination.
        else if (turnedSinceMove) failure = FAILURE_REASONS.CONSECUTIVE_TURNS;
        else state.heading = heading;
        break;
      }
      case INSTRUCTION_TYPES.STRAIGHT: {
        const count = instruction.n ?? 1;
        if (!Number.isSafeInteger(count) || count < 1) {
          failure = FAILURE_REASONS.INVALID_INSTRUCTION;
          break;
        }
        for (let step = 0; step < count && !failure; step += 1) failure = moveToNextJunction();
        break;
      }
      case INSTRUCTION_TYPES.TAKE_NTH: {
        if (!Number.isInteger(instruction.n) || instruction.n < 1) {
          failure = FAILURE_REASONS.INVALID_STREET_NUMBER;
          break;
        }
        if (!isSide(instruction.side)) {
          failure = FAILURE_REASONS.INVALID_SIDE;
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
      case INSTRUCTION_TYPES.TURN_AT: {
        const target = townIndex.landmarkLocationsById.get(instruction.landmark) ?? null;
        if (!target) {
          failure = FAILURE_REASONS.LANDMARK_NOT_FOUND;
          break;
        }
        if (target.type !== 'junction') {
          failure = FAILURE_REASONS.LANDMARK_NOT_AT_JUNCTION;
          break;
        }
        if (
          state.location.type !== 'junction' ||
          state.location.junctionId !== target.junctionId
        ) {
          failure = FAILURE_REASONS.NOT_AT_LANDMARK;
          break;
        }
        if (!isSide(instruction.side)) {
          failure = FAILURE_REASONS.INVALID_SIDE;
          break;
        }
        const heading = turnHeading(state.heading, instruction.side);
        if (!townIndex.traversalFrom(state.location, heading)) {
          failure = FAILURE_REASONS.NO_TURN;
          break;
        }
        if (turnedSinceMove) {
          failure = FAILURE_REASONS.CONSECUTIVE_TURNS;
          break;
        }
        state.heading = heading;
        break;
      }
      case INSTRUCTION_TYPES.UNTIL:
        if (instruction.target === 'junction') {
          failure = moveToNextJunction();
        } else if (typeof instruction.landmark === 'string') {
          failure = moveUntilLandmark(instruction.landmark, false, instruction.side ?? null);
        } else {
          failure = FAILURE_REASONS.INVALID_INSTRUCTION;
        }
        break;
      case INSTRUCTION_TYPES.PASS:
        failure =
          typeof instruction.landmark === 'string'
            ? moveUntilLandmark(instruction.landmark, true, instruction.side ?? null)
            : FAILURE_REASONS.INVALID_INSTRUCTION;
        break;
      case INSTRUCTION_TYPES.TURN_AT_JUNCTION: {
        if (!Number.isInteger(instruction.n) || instruction.n < 1) {
          failure = FAILURE_REASONS.INVALID_STREET_NUMBER;
          break;
        }
        if (instruction.turn !== 'left' && instruction.turn !== 'right') {
          failure = FAILURE_REASONS.INVALID_TURN;
          break;
        }
        failure = walkToNthIntersection(instruction.n, instruction.turn);
        break;
      }
      case INSTRUCTION_TYPES.TURN_AT_END: {
        if (instruction.turn !== 'left' && instruction.turn !== 'right') {
          failure = FAILURE_REASONS.INVALID_TURN;
          break;
        }
        failure = walkToEndAndTurn(instruction.turn);
        break;
      }
      case INSTRUCTION_TYPES.DESTINATION_IS:
        if (index !== instructions.length - 1) failure = FAILURE_REASONS.DESTINATION_IS_NOT_FINAL;
        else failure = describeDestinationAhead(instruction.relation);
        break;
      case INSTRUCTION_TYPES.CROSS: {
        if (state.location.type !== 'junction') {
          failure = FAILURE_REASONS.CROSS_NOT_AT_JUNCTION;
          break;
        }
        if (instruction.kind !== 'bridge' && instruction.kind !== 'street') {
          failure = FAILURE_REASONS.INVALID_CROSSING_KIND;
          break;
        }
        const traversal = nextTraversal();
        if (!traversal) {
          failure = FAILURE_REASONS.NO_CROSSING;
          break;
        }
        if (traversal.kind !== instruction.kind) {
          failure = FAILURE_REASONS.WRONG_CROSSING_KIND;
          break;
        }
        appendTraversal(traversal);
        break;
      }
      case INSTRUCTION_TYPES.ALONG: {
        if (instruction.feature !== 'river') {
          failure = FAILURE_REASONS.INVALID_FEATURE;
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
        if (!moved) failure = FAILURE_REASONS.NO_RIVER_AHEAD;
        break;
      }
      case INSTRUCTION_TYPES.ARRIVE:
        if (index !== instructions.length - 1) failure = FAILURE_REASONS.ARRIVE_NOT_FINAL;
        else if (!townIndex.sameLocation(state.location, destinationLocation)) {
          failure = FAILURE_REASONS.ARRIVE_NOT_AT_DESTINATION;
        }
        break;
      default:
        failure = FAILURE_REASONS.UNKNOWN_INSTRUCTION;
    }

    if (failure) {
      return makeResult('blocked', state, path, traversedSegments, index, failure);
    }

    if (traversedSegments.length > movedBefore) turnedSinceMove = false;
    else if (instruction.type === INSTRUCTION_TYPES.TURN || instruction.type === INSTRUCTION_TYPES.TURN_AT) turnedSinceMove = true;
  }

  const arrived = townIndex.sameLocation(state.location, destinationLocation);
  return makeResult(
    arrived ? 'arrived' : 'stopped_short',
    state,
    path,
    traversedSegments,
    null,
    arrived ? null : FAILURE_REASONS.DESTINATION_NOT_REACHED,
  );
}
