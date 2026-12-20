import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoutePlanner } from '../src/core/routing.js';
import { createTownIndex } from '../src/core/town-index.js';
import { findSimplestRoute as findLegacyRoute } from './support/routing-oracle.legacy.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const HEADINGS = ['north', 'east', 'south', 'west'];

/** Capture a route or the error it throws, so both implementations compare the same way. */
function outcome(run) {
  try {
    return { route: run() };
  } catch (error) {
    return { error: error.constructor.name, code: error.code, message: error.message };
  }
}

function landmarkLocation(landmark) {
  return landmark.anchor;
}

// The two planners split segments at different points, so the same route can sum
// its lengths in a different order and differ in the last bit. Route decisions
// still have to match exactly; distances are compared to a micrometre.
const DISTANCE_SCALE = 1e6;

function comparable(result) {
  if (!result.route) return result;
  const { route } = result;
  return {
    route: {
      ...route,
      distance: Math.round(route.distance * DISTANCE_SCALE) / DISTANCE_SCALE,
    },
  };
}

/** Small deterministic generator, so arbitrary positions are the same on every run. */
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

test('planner matches legacy routing for every landmark pair and heading', () => {
  const planner = createRoutePlanner(createTownIndex(riversideGridTown));
  let compared = 0;

  for (const start of riversideGridTown.landmarks) {
    for (const destination of riversideGridTown.landmarks) {
      if (start.id === destination.id) continue;
      for (const heading of HEADINGS) {
        const expected = outcome(() =>
          findLegacyRoute(riversideGridTown, landmarkLocation(start), landmarkLocation(destination), heading),
        );
        const actual = outcome(() =>
          planner.route(landmarkLocation(start), landmarkLocation(destination), heading),
        );
        assert.deepEqual(comparable(actual), comparable(expected), `${start.id} -> ${destination.id} facing ${heading}`);
        compared += 1;
      }
    }
  }

  assert.ok(compared > 1000, `expected many comparisons, got ${compared}`);
});

test('planner matches legacy routing for arbitrary segment positions', () => {
  const planner = createRoutePlanner(createTownIndex(riversideGridTown));
  const random = seededRandom(20261216);
  const segments = riversideGridTown.segments;

  const randomLocation = () => {
    if (random() < 0.5) {
      const junction = riversideGridTown.junctions[Math.floor(random() * riversideGridTown.junctions.length)];
      return { type: 'junction', junctionId: junction.id };
    }
    const segment = segments[Math.floor(random() * segments.length)];
    const position = 0.05 + random() * 0.9;
    return { type: 'segment', segmentId: segment.id, position };
  };

  for (let index = 0; index < 300; index += 1) {
    const start = randomLocation();
    const destination = randomLocation();
    for (const heading of HEADINGS) {
      const expected = outcome(() => findLegacyRoute(riversideGridTown, start, destination, heading));
      const actual = outcome(() => planner.route(start, destination, heading));
      assert.deepEqual(comparable(actual), comparable(expected), `${JSON.stringify(start)} -> ${JSON.stringify(destination)} facing ${heading}`);
    }
  }
});

test('planner returns a fresh traversal list per lookup', () => {
  const planner = createRoutePlanner(createTownIndex(riversideGridTown));
  const start = landmarkLocation(riversideGridTown.landmarks[0]);
  const destination = landmarkLocation(riversideGridTown.landmarks[1]);
  const first = planner.route(start, destination, 'east');
  if (first?.traversals.length) first.traversals[0].toPosition = -1;
  const second = planner.route(start, destination, 'east');
  assert.notEqual(second?.traversals[0]?.toPosition, -1);
});
