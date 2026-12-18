import { createTownIndex } from '../src/core/town-index.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planRoute } from './support/plan-route.js';
import { simulateInstructions } from '../src/core/simulation.js';
import { makeCoreTown } from './fixtures/town.js';

const junction = (junctionId) => ({ type: 'junction', junctionId });

test('route and instruction replay agree on junction destination and traversals', () => {
  const town = makeCoreTown();
  const start = junction('s');
  const destination = junction('a-north');
  const route = planRoute(town, start, destination, 'east');
  const simulation = simulateInstructions(createTownIndex(town),
    start,
    destination,
    'east',
    [
      { type: 'STRAIGHT' },
      { type: 'TURN', turn: 'left' },
      { type: 'STRAIGHT' },
    ],
  );

  assert.equal(route.turns, 1);
  assert.equal(route.distance, 20);
  assert.equal(simulation.status, 'arrived');
  assert.deepEqual(
    simulation.traversedSegments.map(({ segmentId, fromPosition, toPosition }) => ({
      segmentId,
      fromPosition,
      toPosition,
    })),
    route.traversals,
  );
});

test('route and UNTIL replay agree on a segment landmark destination', () => {
  const town = makeCoreTown();
  const start = junction('a');
  const destination = 'cafe';
  const route = planRoute(town, start, { type: 'segment', segmentId: 'ab', position: 0.5 }, 'east');
  const simulation = simulateInstructions(createTownIndex(town),
    start,
    destination,
    'east',
    [{ type: 'UNTIL', landmark: 'cafe' }],
  );

  assert.equal(route.turns, 0);
  assert.equal(route.distance, 5);
  assert.equal(simulation.status, 'arrived');
  assert.deepEqual(simulation.state.location, route.destination);
  assert.equal(simulation.traversedSegments[0].distance, route.distance);
});
