import {
  CARDINAL_DIRECTIONS,
  getSegmentDirection,
  getTraversalToNextJunction,
  turnHeading,
} from './graph.js';
import { countSideStreetsOnStraightRun } from './counting.js';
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

function resolveLocation(location, town) {
  if (!isRecord(location)) return null;

  if (
    location.type === 'junction' &&
    town.junctions.some((junction) => junction.id === location.junctionId)
  ) {
    return { type: 'junction', junctionId: location.junctionId };
  }

  if (
    location.type === 'segment' &&
    town.segments.some((segment) => segment.id === location.segmentId) &&
    Number.isFinite(location.position) &&
    location.position > 0 &&
    location.position < 1
  ) {
    return {
      type: 'segment',
      segmentId: location.segmentId,
      position: location.position,
    };
  }

  return null;
}

function resolveLandmark(town, landmarkId) {
  const landmark = town.landmarks.find((item) => item.id === landmarkId);
  if (!landmark) return null;
  const { anchor } = landmark;

  return anchor.type === 'junction'
    ? { type: 'junction', junctionId: anchor.junctionId }
    : {
        type: 'segment',
        segmentId: anchor.segmentId,
        position: anchor.position,
        side: anchor.side,
      };
}

// Segment anchors store their side relative to from→to. Walking to→from
// reverses left and right, so the side must flip with the walk direction.
function sideWhenWalking(anchorSide, traversal) {
  const walkingForward = traversal.toPosition > traversal.fromPosition;
  if (walkingForward) return anchorSide;
  return anchorSide === 'left' ? 'right' : 'left';
}

function sameLocation(first, second) {
  return (
    first.type === second.type &&
    (first.type === 'junction'
      ? first.junctionId === second.junctionId
      : first.segmentId === second.segmentId && first.position === second.position)
  );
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

export function simulateInstructions(town, start, destination, startHeading, instructions) {
  const initialState = {
    location: isRecord(start) ? { ...start } : { type: 'invalid' },
    heading: startHeading,
  };
  const path = [];
  const traversedSegments = [];
  const fail = (reason, failedAt = null) =>
    makeResult('blocked', initialState, path, traversedSegments, failedAt, reason);

  const validation = validateTown(town);
  if (!validation.valid) return fail('invalid_town');
  if (!CARDINAL_DIRECTIONS.includes(startHeading)) return fail('invalid_heading');
  const location = resolveLocation(start, town);
  if (!location) return fail('invalid_start');

  const destinationLocation =
    typeof destination === 'string' ? resolveLandmark(town, destination) : resolveLocation(destination, town);
  if (!destinationLocation) return fail('invalid_destination');
  if (!Array.isArray(instructions)) return fail('invalid_instructions');

  if (location.type === 'segment') {
    const segment = town.segments.find((item) => item.id === location.segmentId);
    const from = town.junctions.find((junction) => junction.id === segment.from);
    const to = town.junctions.find((junction) => junction.id === segment.to);
    const segmentHeading = getSegmentDirection(from, to);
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
    return getTraversalToNextJunction(town, state.location, state.heading);
  }

  function moveToNextJunction() {
    const traversal = nextTraversal();
    if (!traversal) return 'no_exit';
    appendTraversal(traversal);
    return null;
  }

  function moveUntilLandmark(landmarkId, passLandmark, side = null) {
    const target = resolveLandmark(town, landmarkId);
    if (!target) return 'landmark_not_found';
    if (side !== null) {
      if (side !== 'left' && side !== 'right') return 'invalid_side';
      if (target.type !== 'segment') return 'side_not_applicable';
    }

    let reached = sameLocation(state.location, target);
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
        const segment = town.segments.find((item) => item.id === traversal.segmentId);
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

  // An intersection is a junction with an exit to the left or right. Plain
  // bends and through-junctions do not count, so "the second street" means
  // the second real branch the walker passes.
  function hasSideExit(location, heading) {
    return ['left', 'right'].some((side) =>
      getTraversalToNextJunction(town, location, turnHeading(heading, side)),
    );
  }

  function turnAtCurrentJunction(turn) {
    const heading = turnHeading(state.heading, turn);
    if (state.location.type !== 'junction') return 'no_turn';
    if (!getTraversalToNextJunction(town, state.location, heading)) return 'no_turn';
    state.heading = heading;
    return null;
  }

  function walkToNthIntersection(n, turn) {
    let count = 0;
    while (true) {
      const traversal = nextTraversal();
      if (!traversal) return 'no_such_intersection';
      appendTraversal(traversal);
      if (hasSideExit(state.location, state.heading)) {
        count += 1;
        if (count === n) return turnAtCurrentJunction(turn);
      }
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

  // DESTINATION_IS is a final, non-moving statement. It is only true when the
  // destination is on the stretch of street ahead, so the walker can say where
  // it is without walking to it.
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
      typeof destination === 'string' ? resolveLandmark(town, destination)?.side : undefined;
    if (destinationLocation.type !== 'segment' || !destinationSide) {
      return 'destination_not_described';
    }
    return sideWhenWalking(destinationSide, traversal) === relation
      ? null
      : 'destination_not_described';
  }

  for (let index = 0; index < instructions.length; index += 1) {
    const instruction = instructions[index];
    if (!isRecord(instruction) || typeof instruction.type !== 'string') {
      return makeResult('blocked', state, path, traversedSegments, index, 'invalid_instruction');
    }

    let failure = null;
    switch (instruction.type) {
      case 'TURN': {
        const heading = turnHeading(state.heading, instruction.turn);
        if (!heading) failure = 'invalid_turn';
        else if (state.location.type !== 'junction') failure = 'turn_not_at_junction';
        else state.heading = heading;
        break;
      }
      case 'STRAIGHT':
        failure = moveToNextJunction();
        break;
      case 'TAKE_NTH': {
        if (!Number.isInteger(instruction.n) || instruction.n < 1) {
          failure = 'invalid_street_number';
          break;
        }
        if (instruction.side !== 'left' && instruction.side !== 'right') {
          failure = 'invalid_side';
          break;
        }
        const result = countSideStreetsOnStraightRun(
          town,
          state.location,
          state.heading,
          instruction.side,
        );
        const branch = result.branches[instruction.n - 1];
        if (!branch) {
          failure = 'no_such_street';
          break;
        }
        for (const traversal of result.straightTraversals.slice(0, branch.approachCount)) {
          appendTraversal(traversal);
        }
        appendTraversal(branch.traversal);
        state.heading = branch.traversal.heading;
        break;
      }
      case 'TURN_AT': {
        const target = resolveLandmark(town, instruction.landmark);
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
        if (!getTraversalToNextJunction(town, state.location, heading)) {
          failure = 'no_turn';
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
        while (true) {
          const traversal = nextTraversal();
          if (!traversal || !traversal.riverAdjacent) break;
          appendTraversal(traversal);
        }
        break;
      }
      case 'ARRIVE':
        if (index !== instructions.length - 1) failure = 'arrive_not_final';
        else if (!sameLocation(state.location, destinationLocation)) {
          failure = 'arrive_not_at_destination';
        }
        break;
      default:
        failure = 'unknown_instruction';
    }

    if (failure) {
      return makeResult('blocked', state, path, traversedSegments, index, failure);
    }
  }

  const arrived = sameLocation(state.location, destinationLocation);
  return makeResult(
    arrived ? 'arrived' : 'stopped_short',
    state,
    path,
    traversedSegments,
    null,
    arrived ? null : 'destination_not_reached',
  );
}
