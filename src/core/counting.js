import { CARDINAL_DIRECTIONS, getTraversalToNextJunction, turnHeading } from './graph.js';
import { validateTown } from '../maps/validate.js';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function makeInvalidTownError(issues) {
  const error = new TypeError('Cannot count side streets in an invalid Town.');
  error.code = 'INVALID_TOWN';
  error.issues = issues;
  return error;
}

function resolveStart(town, start) {
  if (!isRecord(start)) {
    throw new TypeError('Start must be a junction or segment location.');
  }

  if (start.type === 'junction') {
    if (!town.junctions.some((junction) => junction.id === start.junctionId)) {
      throw new RangeError('Start refers to an unknown junction.');
    }
    return { type: 'junction', junctionId: start.junctionId };
  }

  if (start.type === 'segment') {
    if (!town.segments.some((segment) => segment.id === start.segmentId)) {
      throw new RangeError('Start refers to an unknown segment.');
    }
    if (
      !Number.isFinite(start.position) ||
      start.position <= 0 ||
      start.position >= 1
    ) {
      throw new RangeError('Start position must be strictly between 0 and 1.');
    }
    return {
      type: 'segment',
      segmentId: start.segmentId,
      position: start.position,
    };
  }

  throw new TypeError('Start type must be "junction" or "segment".');
}

export function countSideStreetsOnStraightRun(town, start, heading, side) {
  const validation = validateTown(town);
  if (!validation.valid) throw makeInvalidTownError(validation.errors);
  if (!CARDINAL_DIRECTIONS.includes(heading)) {
    throw new RangeError('Heading must be cardinal.');
  }
  if (side !== 'left' && side !== 'right') {
    throw new RangeError('Side must be "left" or "right".');
  }

  const location = resolveStart(town, start);
  const sideHeading = turnHeading(heading, side);
  const branches = [];
  const straightTraversals = [];
  let current = location;
  let skipCurrentJunction = current.type === 'junction';

  while (true) {
    if (current.type === 'junction' && !skipCurrentJunction) {
      const branch = getTraversalToNextJunction(town, current, sideHeading);
      if (branch) {
        branches.push({
          junctionId: current.junctionId,
          approachCount: straightTraversals.length,
          traversal: branch,
        });
      }
    }

    const straight = getTraversalToNextJunction(town, current, heading);
    if (!straight) break;

    straightTraversals.push(straight);
    current = { type: 'junction', junctionId: straight.nextJunctionId };
    skipCurrentJunction = false;
  }

  return { count: branches.length, branches, straightTraversals };
}
