import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTownIndex } from '../src/core/town-index.js';
import { getSegmentDirection, turnHeading } from '../src/core/directions.js';

function makeTown() {
  return {
    junctions: [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 10, y: 0 },
      { id: 'c', x: 10, y: -10 },
      { id: 'd', x: 10, y: 10 },
    ],
    segments: [
      { id: 'ab', from: 'a', to: 'b', length: 5, kind: 'street', streetId: 'main' },
      { id: 'bc', from: 'b', to: 'c', length: 10, kind: 'bridge', riverAdjacent: true, streetId: 'hill' },
      { id: 'bd', from: 'b', to: 'd', length: 8, kind: 'street', streetId: 'main' },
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

test('indexes entities by id and street', () => {
  const index = createTownIndex(makeTown());

  assert.equal(index.junctionsById.get('a').x, 0);
  assert.equal(index.segmentsById.get('bc').kind, 'bridge');
  assert.deepEqual(index.segmentsByStreet.get('main').map(({ id }) => id), ['ab', 'bd']);
  assert.equal(index.directionsBySegment.get('ab'), 'east');
});

test('indexes exits by junction and direction', () => {
  const index = createTownIndex(makeTown());

  assert.equal(index.segmentAt('b', 'north').id, 'bc');
  assert.equal(index.segmentAt('b', 'west').id, 'ab');
  assert.equal(index.segmentAt('a', 'north'), null);
});

test('resolves landmark anchors to locations in both directions', () => {
  const index = createTownIndex(makeTown());

  assert.deepEqual(index.landmarkLocationsById.get('station'), {
    type: 'junction',
    junctionId: 'b',
  });
  assert.deepEqual(index.landmarkLocationsById.get('cafe'), {
    type: 'segment',
    segmentId: 'ab',
    position: 0.5,
    side: 'left',
  });
  assert.equal(index.landmarkAt({ type: 'junction', junctionId: 'b' }).id, 'station');
  assert.equal(index.landmarkAt({ type: 'segment', segmentId: 'ab', position: 0.5 }).id, 'cafe');
  assert.equal(index.landmarkAt({ type: 'junction', junctionId: 'a' }), null);
});

test('resolveLocation normalizes valid locations and rejects invalid ones', () => {
  const index = createTownIndex(makeTown());

  assert.deepEqual(index.resolveLocation({ type: 'junction', junctionId: 'a' }), {
    type: 'junction',
    junctionId: 'a',
  });
  assert.deepEqual(index.resolveLocation({ type: 'segment', segmentId: 'ab', position: 0.25 }), {
    type: 'segment',
    segmentId: 'ab',
    position: 0.25,
  });

  assert.throws(() => index.resolveLocation(null), TypeError);
  assert.throws(() => index.resolveLocation({ type: 'junction', junctionId: 'missing' }), RangeError);
  assert.throws(() => index.resolveLocation({ type: 'segment', segmentId: 'missing', position: 0.5 }), RangeError);
  assert.throws(() => index.resolveLocation({ type: 'segment', segmentId: 'ab', position: 1 }), RangeError);
  assert.throws(() => index.resolveLocation({ type: 'other' }), TypeError);
});

test('sameLocation compares resolved points exactly', () => {
  const index = createTownIndex(makeTown());

  assert.equal(
    index.sameLocation({ type: 'junction', junctionId: 'a' }, { type: 'junction', junctionId: 'a' }),
    true,
  );
  assert.equal(
    index.sameLocation({ type: 'junction', junctionId: 'a' }, { type: 'junction', junctionId: 'b' }),
    false,
  );
  assert.equal(
    index.sameLocation(
      { type: 'segment', segmentId: 'ab', position: 0.5 },
      { type: 'segment', segmentId: 'ab', position: 0.5 },
    ),
    true,
  );
});

test('gets traversals from junctions in either segment orientation', () => {
  const index = createTownIndex(makeTown());

  assert.deepEqual(index.traversalFrom({ type: 'junction', junctionId: 'a' }, 'east'), {
    segmentId: 'ab',
    fromPosition: 0,
    toPosition: 1,
    nextJunctionId: 'b',
    heading: 'east',
    distance: 5,
    kind: 'street',
    riverAdjacent: false,
  });
  assert.deepEqual(index.traversalFrom({ type: 'junction', junctionId: 'b' }, 'west'), {
    segmentId: 'ab',
    fromPosition: 1,
    toPosition: 0,
    nextJunctionId: 'a',
    heading: 'west',
    distance: 5,
    kind: 'street',
    riverAdjacent: false,
  });
});

test('traverses from segment positions and reports blocked directions', () => {
  const index = createTownIndex(makeTown());

  assert.equal(index.traversalFrom({ type: 'junction', junctionId: 'a' }, 'north'), null);
  assert.deepEqual(index.traversalFrom({ type: 'segment', segmentId: 'ab', position: 0.5 }, 'east'), {
    segmentId: 'ab',
    fromPosition: 0.5,
    toPosition: 1,
    nextJunctionId: 'b',
    heading: 'east',
    distance: 2.5,
    kind: 'street',
    riverAdjacent: false,
  });
  assert.throws(
    () => index.traversalFrom({ type: 'segment', segmentId: 'ab', position: 0.5 }, 'north'),
    /Heading must follow the current segment/,
  );
});

test('carries the validation verdict without enforcing it', () => {
  const town = makeTown();
  const index = createTownIndex(town);
  assert.equal(index.validation.valid, true);

  town.segments[0].length = 0;
  const invalid = createTownIndex(town);
  assert.equal(invalid.validation.valid, false);
});

test('direction helpers follow north-up coordinates', () => {
  const origin = { x: 0, y: 0 };
  assert.equal(getSegmentDirection(origin, { x: 0, y: -1 }), 'north');
  assert.equal(getSegmentDirection(origin, { x: 1, y: 0 }), 'east');
  assert.equal(getSegmentDirection(origin, { x: 0, y: 1 }), 'south');
  assert.equal(getSegmentDirection(origin, { x: -1, y: 0 }), 'west');
  assert.equal(getSegmentDirection(origin, { x: 1, y: 1 }), null);
  assert.equal(turnHeading('north', 'left'), 'west');
  assert.equal(turnHeading('north', 'right'), 'east');
  assert.equal(turnHeading('north', 'around'), 'south');
  assert.equal(turnHeading('north', 'straight'), null);
});
