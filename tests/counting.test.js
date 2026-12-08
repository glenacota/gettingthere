import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSideStreetsOnStraightRun } from '../src/core/counting.js';
import { makeCoreTown } from './fixtures/town.js';

test('counts side branches along straight run, including bridge and terminal branches', () => {
  const result = countSideStreetsOnStraightRun(
    makeCoreTown(),
    { type: 'junction', junctionId: 's' },
    'east',
    'left',
  );

  assert.equal(result.count, 3);
  assert.deepEqual(
    result.branches.map(({ junctionId, traversal }) => [junctionId, traversal.segmentId]),
    [
      ['a', 'an-bridge'],
      ['b', 'bn-street'],
      ['c', 'cn-street'],
    ],
  );
  assert.deepEqual(result.branches.map(({ approachCount }) => approachCount), [1, 2, 3]);
});

test('excludes the junction where walker starts', () => {
  const result = countSideStreetsOnStraightRun(
    makeCoreTown(),
    { type: 'junction', junctionId: 'a' },
    'east',
    'left',
  );

  assert.equal(result.count, 2);
  assert.deepEqual(
    result.branches.map(({ junctionId }) => junctionId),
    ['b', 'c'],
  );
});

test('counts branches on the right side of the heading', () => {
  const result = countSideStreetsOnStraightRun(
    makeCoreTown(),
    { type: 'junction', junctionId: 's' },
    'east',
    'right',
  );

  assert.equal(result.count, 1);
  assert.equal(result.branches[0].traversal.segmentId, 'as-street');
});

test('counts first branch after starting partway along a segment', () => {
  const result = countSideStreetsOnStraightRun(
    makeCoreTown(),
    { type: 'segment', segmentId: 'sa', position: 0.5 },
    'east',
    'left',
  );

  assert.equal(result.count, 3);
  assert.equal(result.branches[0].junctionId, 'a');
  assert.deepEqual(result.straightTraversals[0], {
    segmentId: 'sa',
    fromPosition: 0.5,
    toPosition: 1,
    nextJunctionId: 'a',
    heading: 'east',
    distance: 5,
    kind: 'street',
    riverAdjacent: true,
  });
});

test('does not count branches at a starting dead end', () => {
  const result = countSideStreetsOnStraightRun(
    makeCoreTown(),
    { type: 'junction', junctionId: 'c' },
    'east',
    'left',
  );

  assert.equal(result.count, 0);
  assert.deepEqual(result.straightTraversals, []);
});
