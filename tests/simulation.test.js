import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateInstructions } from '../src/core/simulation.js';
import { makeCoreTown } from './fixtures/town.js';

const junction = (junctionId) => ({ type: 'junction', junctionId });

test('executes TURN and STRAIGHT from a junction', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('a'),
    junction('a-north'),
    'east',
    [{ type: 'TURN', turn: 'left' }, { type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['a', 'a-north']);
  assert.deepEqual(result.traversedSegments.map(({ segmentId }) => segmentId), ['an-bridge']);
  assert.equal(result.state.heading, 'north');
});

test('TAKE_NTH counts along the straight run and enters selected branch', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('s'),
    junction('b-north'),
    'east',
    [{ type: 'TAKE_NTH', n: 2, side: 'left' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['s', 'a', 'b', 'b-north']);
  assert.deepEqual(
    result.traversedSegments.map(({ segmentId }) => segmentId),
    ['sa', 'ab', 'bn-street'],
  );
  assert.equal(result.state.heading, 'north');
});

test('TAKE_NTH from a segment position traverses to the selected branch', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    { type: 'segment', segmentId: 'sa', position: 0.5 },
    junction('a-north'),
    'east',
    [{ type: 'TAKE_NTH', n: 1, side: 'left' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['a', 'a-north']);
  assert.deepEqual(
    result.traversedSegments.map(({ segmentId, fromPosition, toPosition }) => ({
      segmentId,
      fromPosition,
      toPosition,
    })),
    [
      { segmentId: 'sa', fromPosition: 0.5, toPosition: 1 },
      { segmentId: 'an-bridge', fromPosition: 0, toPosition: 1 },
    ],
  );
});

test('TURN_AT changes heading only at its junction landmark', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('a'),
    junction('a-north'),
    'east',
    [{ type: 'TURN_AT', landmark: 'station', side: 'left' }, { type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'arrived');
  assert.equal(result.state.heading, 'north');
});

test('rejects TURN_AT for a street-side landmark', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('a'),
    junction('b'),
    'east',
    [{ type: 'TURN_AT', landmark: 'cafe', side: 'left' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'landmark_not_at_junction');
  assert.equal(result.failedAt, 0);
});

test('UNTIL stops at a segment landmark or the next junction', () => {
  const town = makeCoreTown();
  const atLandmark = simulateInstructions(
    town,
    junction('a'),
    'cafe',
    'east',
    [{ type: 'UNTIL', landmark: 'cafe' }],
  );
  const atJunction = simulateInstructions(
    town,
    junction('a'),
    junction('b'),
    'east',
    [{ type: 'UNTIL', target: 'junction' }],
  );

  assert.equal(atLandmark.status, 'arrived');
  assert.deepEqual(atLandmark.state.location, {
    type: 'segment',
    segmentId: 'ab',
    position: 0.5,
  });
  assert.equal(atJunction.status, 'arrived');
  assert.deepEqual(atJunction.path, ['a', 'b']);
});

test('PASS continues from a segment landmark to the next junction', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('a'),
    'market',
    'east',
    [{ type: 'PASS', landmark: 'cafe' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['a', 'b']);
  assert.deepEqual(result.traversedSegments.map(({ segmentId }) => segmentId), ['ab', 'ab']);
});

test('CROSS traverses a matching bridge or ordinary street', () => {
  const town = makeCoreTown();
  const bridge = simulateInstructions(
    town,
    junction('a'),
    junction('a-north'),
    'north',
    [{ type: 'CROSS', kind: 'bridge' }],
  );
  const street = simulateInstructions(
    town,
    junction('a'),
    junction('b'),
    'east',
    [{ type: 'CROSS', kind: 'street' }],
  );

  assert.equal(bridge.status, 'arrived');
  assert.equal(street.status, 'arrived');
});

test('ALONG river follows marked segments and stops at first unmarked continuation', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('s'),
    junction('b'),
    'east',
    [{ type: 'ALONG', feature: 'river' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['s', 'a', 'b']);
  assert.deepEqual(result.traversedSegments.map(({ segmentId }) => segmentId), ['sa', 'ab']);
});

test('ARRIVE is optional but must be final and at the destination', () => {
  const town = makeCoreTown();
  const instructions = [{ type: 'STRAIGHT' }, { type: 'ARRIVE' }];
  const result = simulateInstructions(town, junction('a'), 'market', 'east', instructions);
  const nonFinal = simulateInstructions(town, junction('a'), 'market', 'east', [
    { type: 'ARRIVE' },
    { type: 'STRAIGHT' },
  ]);
  const wrongLocation = simulateInstructions(town, junction('a'), 'post', 'east', [
    { type: 'ARRIVE' },
  ]);

  assert.equal(result.status, 'arrived');
  assert.equal(nonFinal.reason, 'arrive_not_final');
  assert.equal(nonFinal.failedAt, 0);
  assert.equal(wrongLocation.reason, 'arrive_not_at_destination');
});

test('returns partial state and a reason when an instruction cannot execute', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('c'),
    junction('a'),
    'east',
    [{ type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.success, false);
  assert.equal(result.reason, 'no_exit');
  assert.equal(result.failedAt, 0);
  assert.deepEqual(result.state.location, junction('c'));
  assert.deepEqual(result.path, ['c']);
});

test('returns explicit failures for invalid Towns and missing side streets', () => {
  const town = makeCoreTown();
  const invalidTown = structuredClone(town);
  invalidTown.segments[0].length = 0;

  const invalid = simulateInstructions(
    invalidTown,
    junction('s'),
    junction('a'),
    'east',
    [],
  );
  const missingStreet = simulateInstructions(
    town,
    junction('s'),
    junction('a'),
    'east',
    [{ type: 'TAKE_NTH', n: 4, side: 'left' }],
  );

  assert.equal(invalid.reason, 'invalid_town');
  assert.equal(invalid.failedAt, null);
  assert.equal(missingStreet.reason, 'no_such_street');
  assert.equal(missingStreet.failedAt, 0);
});

test('reports a valid instruction sequence that stops short of destination', () => {
  const result = simulateInstructions(
    makeCoreTown(),
    junction('a'),
    'post',
    'east',
    [{ type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'stopped_short');
  assert.equal(result.reason, 'destination_not_reached');
  assert.equal(result.failedAt, null);
});
