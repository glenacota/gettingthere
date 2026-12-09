import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCoreTown } from './fixtures/town.js';
import { validateTown } from '../src/maps/validate.js';
import { validatePlayableTown } from '../src/maps/validate-playable-town.js';

function makePlayableTown() {
  const town = makeCoreTown();
  town.river = [
    { x: 0, y: 5 },
    { x: 15, y: 5 },
    { x: 30, y: 5 },
  ];
  town.streets = town.segments.map((segment) => {
    segment.streetId = `street-${segment.id}`;
    return { id: segment.streetId };
  });

  town.landmarks = [
    ...town.junctions.map((junction, index) => ({
      id: `junction-landmark-${index}`,
      kind: `junction-kind-${index}`,
      anchor: { type: 'junction', junctionId: junction.id },
    })),
    ...town.segments.slice(0, 6).flatMap((segment, index) => [0.25, 0.75].map((position, sideIndex) => ({
      id: `roadside-landmark-${index}-${sideIndex}`,
      kind: `roadside-kind-${index}-${sideIndex}`,
      anchor: {
        type: 'segment',
        segmentId: segment.id,
        position,
        side: sideIndex === 0 ? 'left' : 'right',
      },
    }))),
  ];

  return town;
}

function errorCodes(town) {
  return validatePlayableTown(town).errors.map(({ code }) => code);
}

test('playable Town contract accepts a valid map without restricting core fixtures', () => {
  assert.equal(validatePlayableTown(makePlayableTown()).valid, true);
  assert.equal(validateTown(makeCoreTown()).valid, true);
});

test('playable Town requires 20 landmarks and both anchor types', () => {
  const town = makePlayableTown();
  town.landmarks.pop();
  assert.ok(errorCodes(town).includes('TOO_FEW_PLAYABLE_LANDMARKS'));

  const segmentOnly = makePlayableTown();
  segmentOnly.landmarks = Array.from({ length: 20 }, (_, index) => ({
    id: `landmark-${index}`,
    kind: `kind-${index}`,
    anchor: {
      type: 'segment',
      segmentId: 'sa',
      position: (index + 1) / 22,
      side: 'left',
    },
  }));
  assert.ok(errorCodes(segmentOnly).includes('MISSING_LANDMARK_ANCHOR_TYPE'));
});

test('playable Town rejects duplicate anchors and unnamed repeated landmark kinds', () => {
  const town = makePlayableTown();
  town.landmarks[1].anchor = structuredClone(town.landmarks[0].anchor);
  town.landmarks[2].kind = town.landmarks[0].kind;
  assert.ok(errorCodes(town).includes('DUPLICATE_LANDMARK_ANCHOR'));
  assert.ok(errorCodes(town).includes('MISSING_REPEATED_LANDMARK_NAME'));
});

test('repeated landmark kinds accept distinct names and reject duplicates', () => {
  const town = makePlayableTown();
  town.landmarks[0].kind = town.landmarks[1].kind;
  town.landmarks[0].name = 'Nordplatz';
  town.landmarks[1].name = 'Südplatz';
  assert.equal(validatePlayableTown(town).valid, true);

  town.landmarks[1].name = 'Nordplatz';
  assert.ok(errorCodes(town).includes('DUPLICATE_REPEATED_LANDMARK_NAME'));
});

test('named streets must be connected and cannot fork', () => {
  const disconnected = makePlayableTown();
  disconnected.segments[0].streetId = 'street-cn-street';
  assert.ok(errorCodes(disconnected).includes('DISCONNECTED_STREET'));

  const forked = makePlayableTown();
  forked.segments.find(({ id }) => id === 'ab').streetId = 'street-sa';
  forked.segments.find(({ id }) => id === 'an-bridge').streetId = 'street-sa';
  assert.ok(errorCodes(forked).includes('FORKED_STREET'));
});

test('playable Town requires named segments and a valid open river path', () => {
  const town = makePlayableTown();
  delete town.segments[0].streetId;
  town.river.at(-1).x = town.river[0].x;
  town.river.at(-1).y = town.river[0].y;
  const codes = errorCodes(town);
  assert.ok(codes.includes('MISSING_SEGMENT_STREET'));
  assert.ok(codes.includes('CLOSED_RIVER_PATH'));
});
