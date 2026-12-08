import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSegmentAtJunction,
  getSegmentDirection,
  getTraversalToNextJunction,
  turnHeading,
} from '../src/core/graph.js';
import { validateTown } from '../src/maps/validate.js';

function makeTown() {
  return {
    junctions: [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 10, y: 0 },
      { id: 'c', x: 10, y: -10 },
      { id: 'd', x: 10, y: 10 },
    ],
    segments: [
      { id: 'ab', from: 'a', to: 'b', length: 5, kind: 'street' },
      { id: 'bc', from: 'b', to: 'c', length: 10, kind: 'bridge', riverAdjacent: true },
      { id: 'bd', from: 'b', to: 'd', length: 8, kind: 'street' },
    ],
    landmarks: [
      { id: 'station', kind: 'station', anchor: { type: 'junction', junctionId: 'b' } },
      {
        id: 'cafe',
        kind: 'cafe',
        anchor: { type: 'segment', segmentId: 'ab', position: 0.5, side: 'left' },
      },
    ],
  };
}

function errorCodes(town) {
  return validateTown(town).errors.map(({ code }) => code);
}

function makeCrossingTown(crossingKind) {
  return {
    junctions: [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 10, y: 0 },
      { id: 'f', x: 0, y: -10 },
      { id: 'e', x: 5, y: -10 },
      { id: 'c', x: 5, y: -5 },
      { id: 'd', x: 5, y: 5 },
    ],
    segments: [
      { id: 'ab', from: 'a', to: 'b', length: 10, kind: 'street' },
      { id: 'af', from: 'a', to: 'f', length: 10, kind: 'street' },
      { id: 'fe', from: 'f', to: 'e', length: 5, kind: 'street' },
      { id: 'ec', from: 'e', to: 'c', length: 5, kind: 'street' },
      { id: 'cd', from: 'c', to: 'd', length: 10, kind: crossingKind },
    ],
    landmarks: [],
  };
}

test('segment direction follows north-up Town coordinates', () => {
  const origin = { x: 0, y: 0 };
  assert.equal(getSegmentDirection(origin, { x: 0, y: -1 }), 'north');
  assert.equal(getSegmentDirection(origin, { x: 1, y: 0 }), 'east');
  assert.equal(getSegmentDirection(origin, { x: 0, y: 1 }), 'south');
  assert.equal(getSegmentDirection(origin, { x: -1, y: 0 }), 'west');
  assert.equal(getSegmentDirection(origin, { x: 1, y: 1 }), null);
});

test('turns headings relative to cardinal direction', () => {
  assert.equal(turnHeading('north', 'left'), 'west');
  assert.equal(turnHeading('north', 'right'), 'east');
  assert.equal(turnHeading('north', 'around'), 'south');
  assert.equal(turnHeading('north', 'straight'), null);
});

test('gets traversals from junctions in either segment orientation', () => {
  const town = makeTown();

  assert.equal(getSegmentAtJunction(town, 'b', 'north').id, 'bc');
  assert.deepEqual(
    getTraversalToNextJunction(town, { type: 'junction', junctionId: 'a' }, 'east'),
    {
      segmentId: 'ab',
      fromPosition: 0,
      toPosition: 1,
      nextJunctionId: 'b',
      heading: 'east',
      distance: 5,
      kind: 'street',
      riverAdjacent: false,
    },
  );
  assert.deepEqual(
    getTraversalToNextJunction(town, { type: 'junction', junctionId: 'b' }, 'west'),
    {
      segmentId: 'ab',
      fromPosition: 1,
      toPosition: 0,
      nextJunctionId: 'a',
      heading: 'west',
      distance: 5,
      kind: 'street',
      riverAdjacent: false,
    },
  );
});

test('traverses from segment positions and reports blocked directions', () => {
  const town = makeTown();

  assert.equal(
    getTraversalToNextJunction(town, { type: 'junction', junctionId: 'a' }, 'north'),
    null,
  );
  assert.deepEqual(
    getTraversalToNextJunction(
      town,
      { type: 'segment', segmentId: 'ab', position: 0.5 },
      'east',
    ),
    {
      segmentId: 'ab',
      fromPosition: 0.5,
      toPosition: 1,
      nextJunctionId: 'b',
      heading: 'east',
      distance: 2.5,
      kind: 'street',
      riverAdjacent: false,
    },
  );
  assert.throws(
    () =>
      getTraversalToNextJunction(
        town,
        { type: 'segment', segmentId: 'ab', position: 0.5 },
        'north',
      ),
    /Heading must follow the current segment/,
  );
});

test('validates a connected Town with junction and segment landmarks', () => {
  assert.deepEqual(validateTown(makeTown()), { valid: true, errors: [] });
});

test('rejects non-Town input and missing collections explicitly', () => {
  assert.deepEqual(errorCodes(null), ['INVALID_TOWN']);
  assert.deepEqual(errorCodes({}), [
    'INVALID_COLLECTION',
    'INVALID_COLLECTION',
    'INVALID_COLLECTION',
    'TOO_FEW_JUNCTIONS',
    'NO_SEGMENTS',
  ]);
});

test('rejects invalid segment references, lengths, and kinds', () => {
  const town = makeTown();
  town.segments[0].from = 'missing';
  town.segments[1].length = 0;
  town.segments[2].kind = 'river';

  const codes = errorCodes(town);
  assert.ok(codes.includes('UNKNOWN_ENDPOINT'));
  assert.ok(codes.includes('INVALID_LENGTH'));
  assert.ok(codes.includes('INVALID_SEGMENT_KIND'));
});

test('rejects non-finite geometry and malformed river markers', () => {
  const town = makeTown();
  town.junctions[0].x = Number.NaN;
  town.segments[0].length = Number.POSITIVE_INFINITY;
  town.segments[0].riverAdjacent = 'yes';

  const codes = errorCodes(town);
  assert.ok(codes.includes('INVALID_COORDINATE'));
  assert.ok(codes.includes('INVALID_LENGTH'));
  assert.ok(codes.includes('INVALID_RIVER_MARKER'));
});

test('rejects non-cardinal segments and duplicate exits', () => {
  const town = makeTown();
  town.junctions.push({ id: 'e', x: 10, y: -20 });
  town.segments.push({ id: 'be', from: 'b', to: 'e', length: 12, kind: 'street' });
  town.segments[0].to = 'd';

  const codes = errorCodes(town);
  assert.ok(codes.includes('NON_CARDINAL_SEGMENT'));
  assert.ok(codes.includes('DUPLICATE_EXIT_DIRECTION'));
});

test('rejects overlapping segments', () => {
  const town = makeTown();
  town.segments.push({ id: 'ab-copy', from: 'a', to: 'b', length: 5, kind: 'street' });

  const codes = errorCodes(town);
  assert.ok(codes.includes('OVERLAPPING_SEGMENTS'));
  assert.ok(codes.includes('DUPLICATE_EXIT_DIRECTION'));
});

test('rejects disconnected junctions', () => {
  const town = makeTown();
  town.junctions.push({ id: 'isolated', x: 30, y: 30 });

  assert.ok(errorCodes(town).includes('DISCONNECTED_TOWN'));
});

test('allows a geometric crossing only when a bridge marks it grade-separated', () => {
  const bridgeTown = makeCrossingTown('bridge');
  assert.equal(validateTown(bridgeTown).valid, true);

  const streetTown = makeCrossingTown('street');
  assert.ok(errorCodes(streetTown).includes('UNCONNECTED_CROSSING'));
});

test('rejects invalid landmark anchors, positions, and sides', () => {
  const town = makeTown();
  town.landmarks[0].anchor.junctionId = 'missing';
  town.landmarks[1].anchor.position = 1;
  town.landmarks[1].anchor.side = 'above';

  const codes = errorCodes(town);
  assert.ok(codes.includes('UNKNOWN_LANDMARK_JUNCTION'));
  assert.ok(codes.includes('INVALID_LANDMARK_POSITION'));
  assert.ok(codes.includes('INVALID_LANDMARK_SIDE'));
});

test('rejects duplicate IDs across Town entities', () => {
  const town = makeTown();
  town.landmarks[0].id = 'ab';

  assert.ok(errorCodes(town).includes('DUPLICATE_ID'));
});
