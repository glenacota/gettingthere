import { createTownIndex } from '../src/core/town-index.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateInstructions } from '../src/core/simulation.js';
import { makeCoreTown } from './fixtures/town.js';

// Fixture: s—a—b—c runs east. Side streets: a has north and south, b has
// north only, c has north only. The cafe sits on segment ab, left of the
// walker going east. The station is junction a, the market is junction b.

const junction = (junctionId) => ({ type: 'junction', junctionId });
const segment = (segmentId, position) => ({ type: 'segment', segmentId, position });

test('TURN_AT_JUNCTION turns at the first intersection ahead', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    junction('a-north'),
    'east',
    [{ type: 'TURN_AT_JUNCTION', n: 1, turn: 'left' }, { type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['s', 'a', 'a-north']);
  assert.equal(result.state.heading, 'north');
});

test('TURN_AT_JUNCTION counts every junction, including plain ones', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    junction('b-north'),
    'east',
    [{ type: 'TURN_AT_JUNCTION', n: 2, turn: 'left' }, { type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['s', 'a', 'b', 'b-north']);
});

test('TURN_AT_JUNCTION fails when there are not enough intersections ahead', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    junction('c'),
    'east',
    [{ type: 'TURN_AT_JUNCTION', n: 4, turn: 'left' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'no_such_intersection');
});

test('TURN_AT_JUNCTION fails when the intersection has no exit on the turn side', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    junction('c'),
    'east',
    [{ type: 'TURN_AT_JUNCTION', n: 2, turn: 'right' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'no_turn');
});

test('TURN_AT_END walks to the end of the street and turns', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    junction('c-north'),
    'east',
    [{ type: 'TURN_AT_END', turn: 'left' }, { type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'arrived');
  assert.deepEqual(result.path, ['s', 'a', 'b', 'c', 'c-north']);
});

test('TURN_AT_END fails when there is no exit on the turn side at the end', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    junction('c'),
    'east',
    [{ type: 'TURN_AT_END', turn: 'right' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'no_turn');
});

test('UNTIL with a side accepts a landmark on that side of the walker', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    'market',
    'east',
    [{ type: 'UNTIL', landmark: 'cafe', side: 'left' }],
  );

  assert.equal(result.status, 'stopped_short');
  assert.deepEqual(result.state.location, segment('ab', 0.5));
});

test('PASS with a side rejects a landmark on the other side', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    'market',
    'east',
    [{ type: 'PASS', landmark: 'cafe', side: 'right' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'wrong_side');
});

test('side is flipped when the walker goes against the segment direction', () => {
  const right = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('c'),
    'market',
    'west',
    [{ type: 'UNTIL', landmark: 'cafe', side: 'right' }],
  );
  assert.notEqual(right.status, 'blocked');
  assert.deepEqual(right.state.location, segment('ab', 0.5));

  const left = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('c'),
    'market',
    'west',
    [{ type: 'UNTIL', landmark: 'cafe', side: 'left' }],
  );
  assert.equal(left.status, 'blocked');
  assert.equal(left.reason, 'wrong_side');
});

test('UNTIL with a side uses the same side rule', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    'market',
    'east',
    [{ type: 'UNTIL', landmark: 'cafe', side: 'right' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'wrong_side');
});

test('a side on a junction landmark is rejected', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    'market',
    'east',
    [{ type: 'PASS', landmark: 'station', side: 'left' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'side_not_applicable');
});

test('DESTINATION_IS ahead is valid when the destination is on the street ahead', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('a'),
    'market',
    'east',
    [{ type: 'DESTINATION_IS', relation: 'ahead' }],
  );

  assert.equal(result.status, 'stopped_short');
  assert.equal(result.failedAt, null);
  assert.deepEqual(result.path, ['a']);
});

test('DESTINATION_IS left checks the side of a segment destination', () => {
  const valid = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('a'),
    'cafe',
    'east',
    [{ type: 'DESTINATION_IS', relation: 'left' }],
  );
  assert.equal(valid.status, 'stopped_short');

  const invalid = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('a'),
    'cafe',
    'east',
    [{ type: 'DESTINATION_IS', relation: 'right' }],
  );
  assert.equal(invalid.status, 'blocked');
  assert.equal(invalid.reason, 'destination_not_described');
});

test('DESTINATION_IS fails when the destination is not on the street ahead', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('s'),
    'post',
    'east',
    [{ type: 'DESTINATION_IS', relation: 'ahead' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'destination_not_described');
});

test('DESTINATION_IS must be the final instruction', () => {
  const result = simulateInstructions(createTownIndex(makeCoreTown()),
    junction('a'),
    'market',
    'east',
    [{ type: 'DESTINATION_IS', relation: 'ahead' }, { type: 'STRAIGHT' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'destination_is_not_final');
});

test('TURN_AT_JUNCTION counts plain junctions that have no side street', () => {
  const plainTown = {
    junctions: makeCoreTown().junctions.filter(({ id }) => ['s', 'a', 'b', 'c'].includes(id)),
    segments: makeCoreTown().segments.filter(({ id }) => ['sa', 'ab', 'bc'].includes(id)),
    landmarks: [],
  };
  const result = simulateInstructions(createTownIndex(plainTown),
    junction('s'),
    junction('c'),
    'east',
    [{ type: 'TURN_AT_JUNCTION', n: 2, turn: 'left' }],
  );

  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'no_turn');
  assert.deepEqual(result.path, ['s', 'a', 'b']);
});
