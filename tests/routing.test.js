import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planRoute } from './support/plan-route.js';
import { createTownIndex } from '../src/core/town-index.js';
import { shortestWalkDistance } from '../src/core/routing.js';

function makeAlternativeRoutes(topLength, bottomLength) {
  return {
    junctions: [
      { id: 'start', x: 0, y: 0 },
      { id: 'destination', x: 2, y: 0 },
      { id: 'top-left', x: 0, y: -1 },
      { id: 'top-right', x: 2, y: -1 },
      { id: 'bottom-left', x: 0, y: 1 },
      { id: 'bottom-right', x: 2, y: 1 },
    ],
    segments: [
      { id: 'a-top-1', from: 'start', to: 'top-left', length: topLength / 3, kind: 'street' },
      { id: 'a-top-2', from: 'top-left', to: 'top-right', length: topLength / 3, kind: 'street' },
      {
        id: 'a-top-3',
        from: 'top-right',
        to: 'destination',
        length: topLength / 3,
        kind: 'street',
      },
      {
        id: 'z-bottom-1',
        from: 'start',
        to: 'bottom-left',
        length: bottomLength / 3,
        kind: 'street',
      },
      {
        id: 'z-bottom-2',
        from: 'bottom-left',
        to: 'bottom-right',
        length: bottomLength / 3,
        kind: 'street',
      },
      {
        id: 'z-bottom-3',
        from: 'bottom-right',
        to: 'destination',
        length: bottomLength / 3,
        kind: 'street',
      },
    ],
    landmarks: [],
  };
}

function makeLineTown() {
  return {
    junctions: [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 10, y: 0 },
      { id: 'c', x: 20, y: 0 },
    ],
    segments: [
      { id: 'ab', from: 'a', to: 'b', length: 10, kind: 'street' },
      { id: 'bc', from: 'b', to: 'c', length: 20, kind: 'street' },
    ],
    landmarks: [],
  };
}

function junction(junctionId) {
  return { type: 'junction', junctionId };
}

function segment(segmentId, position) {
  return { type: 'segment', segmentId, position };
}

test('shortest walk ignores turn count', () => {
  const town = makeAlternativeRoutes(30, 3);
  const index = createTownIndex(town);
  assert.equal(shortestWalkDistance(index, junction('start'), junction('destination')), 3);
});

test('shortest walk pays the partial segment at a segment anchor', () => {
  const town = makeLineTown();
  const index = createTownIndex(town);
  assert.equal(shortestWalkDistance(index, segment('ab', 0.5), junction('c')), 25);
  assert.equal(shortestWalkDistance(index, segment('ab', 0.5), segment('bc', 0.5)), 15);
  assert.equal(shortestWalkDistance(index, segment('ab', 0.25), segment('ab', 0.75)), 5);
});

test('minimizes turns before distance', () => {
  const town = {
    junctions: [
      { id: 'start', x: 0, y: 0 },
      { id: 'destination', x: 2, y: 0 },
      { id: 'north-west', x: 0, y: -1 },
      { id: 'north-east', x: 2, y: -1 },
    ],
    segments: [
      { id: 'direct', from: 'start', to: 'destination', length: 100, kind: 'street' },
      { id: 'north-1', from: 'start', to: 'north-west', length: 0.1, kind: 'street' },
      { id: 'north-2', from: 'north-west', to: 'north-east', length: 0.1, kind: 'street' },
      { id: 'north-3', from: 'north-east', to: 'destination', length: 0.1, kind: 'street' },
    ],
    landmarks: [],
  };

  const route = planRoute(town, junction('start'), junction('destination'), 'east');

  assert.equal(route.turns, 0);
  assert.equal(route.distance, 100);
  assert.deepEqual(route.traversals.map(({ segmentId }) => segmentId), ['direct']);
});

test('minimizes distance when turn counts tie', () => {
  const town = makeAlternativeRoutes(30, 3);
  const route = planRoute(town, junction('start'), junction('destination'), 'east');

  assert.equal(route.turns, 3);
  assert.equal(route.distance, 3);
  assert.deepEqual(route.traversals.map(({ segmentId }) => segmentId), [
    'z-bottom-1',
    'z-bottom-2',
    'z-bottom-3',
  ]);
});

test('uses segment IDs to break exact route ties', () => {
  const town = makeAlternativeRoutes(3, 3);
  const route = planRoute(town, junction('start'), junction('destination'), 'east');

  assert.equal(route.turns, 3);
  assert.equal(route.distance, 3);
  assert.deepEqual(route.traversals.map(({ segmentId }) => segmentId), [
    'a-top-1',
    'a-top-2',
    'a-top-3',
  ]);
});

test('route distance ignores landmark anchors splitting a segment', () => {
  const town = {
    junctions: [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 18, y: 0 },
    ],
    segments: [{ id: 'ab', from: 'a', to: 'b', length: 18, kind: 'street' }],
    landmarks: [
      { id: 'midpoint', kind: 'park', anchor: { type: 'segment', segmentId: 'ab', position: 0.5, side: 'right' } },
    ],
  };

  const route = planRoute(town, segment('ab', 0.3333333333333333), junction('b'), 'east');

  // One multiplication for the whole stretch, not two halves that round differently.
  assert.equal(route.distance, 18 * (1 - 0.3333333333333333));
});

test('routes between partial-segment endpoints and returns exact positions', () => {
  const route = planRoute(
    makeLineTown(),
    segment('ab', 0.25),
    segment('bc', 0.75),
    'east',
  );

  assert.equal(route.turns, 0);
  assert.equal(route.distance, 22.5);
  assert.deepEqual(route.traversals, [
    { segmentId: 'ab', fromPosition: 0.25, toPosition: 1 },
    { segmentId: 'bc', fromPosition: 0, toPosition: 0.75 },
  ]);
});

test('allows reversal only at a junction when destination lies behind start heading', () => {
  const route = planRoute(
    makeLineTown(),
    segment('ab', 0.75),
    segment('ab', 0.25),
    'east',
  );

  assert.equal(route.turns, 1);
  assert.equal(route.distance, 10);
  assert.deepEqual(route.traversals, [
    { segmentId: 'ab', fromPosition: 0.75, toPosition: 1 },
    { segmentId: 'ab', fromPosition: 1, toPosition: 0.25 },
  ]);
});

test('returns zero-cost route for matching locations', () => {
  const location = segment('ab', 0.5);
  const route = planRoute(makeLineTown(), location, location, 'east');

  assert.equal(route.turns, 0);
  assert.equal(route.distance, 0);
  assert.deepEqual(route.traversals, []);
});

test('rejects invalid headings and start locations', () => {
  const town = makeLineTown();

  assert.throws(
    () => planRoute(town, junction('a'), junction('c'), 'north-east'),
    { name: 'RangeError' },
  );
  assert.throws(
    () => planRoute(town, segment('ab', 0.5), junction('a'), 'north'),
    { name: 'RangeError' },
  );
});

test('rejects invalid Town data with validation issues attached', () => {
  const town = makeLineTown();
  town.segments[0].length = 0;

  assert.throws(
    () => planRoute(town, junction('a'), junction('c'), 'east'),
    (error) =>
      error.code === 'INVALID_TOWN' &&
      error.issues.some(({ code }) => code === 'INVALID_LENGTH'),
  );
});
