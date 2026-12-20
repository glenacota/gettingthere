import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FAILURE_REASONS } from '../src/core/failure-reasons.js';
import { INSTRUCTION_TYPES } from '../src/core/instruction-types.js';
import { simulateInstructions } from '../src/core/simulation.js';
import { createTownIndex } from '../src/core/town-index.js';
import { LANGUAGES } from '../src/languages/index.js';
import { riversideGridTown as town } from '../src/maps/riverside-grid.js';
import { drawLandmarkArt } from '../src/render/landmark-art.js';
import { createCanvasContext } from './fixtures/canvas-context.js';
import { junction } from './fixtures/locations.js';

const landmarkOfKind = (kind) => town.landmarks.find((landmark) => landmark.kind === kind);
const market = landmarkOfKind('market');
const station = landmarkOfKind('station');
const cafe = town.landmarks.find(({ name }) => name === 'Brückenkante');

// One valid instruction per type. Adding a type without a sample fails the first test.
const INSTRUCTION_SAMPLES = Object.freeze({
  ALONG: { type: 'ALONG', feature: 'river' },
  ARRIVE: { type: 'ARRIVE' },
  CROSS: { type: 'CROSS', kind: 'street' },
  DESTINATION_IS: { type: 'DESTINATION_IS', relation: 'ahead' },
  PASS: { type: 'PASS', landmark: cafe.id },
  STRAIGHT: { type: 'STRAIGHT' },
  TAKE_NTH: { type: 'TAKE_NTH', n: 1, side: 'right' },
  TURN: { type: 'TURN', turn: 'left' },
  TURN_AT: { type: 'TURN_AT', landmark: market.id, side: 'left' },
  TURN_AT_END: { type: 'TURN_AT_END', turn: 'left' },
  TURN_AT_JUNCTION: { type: 'TURN_AT_JUNCTION', n: 1, turn: 'left' },
  UNTIL: { type: 'UNTIL', landmark: station.id },
});

test('every instruction type has a sample', () => {
  assert.deepEqual(
    Object.keys(INSTRUCTION_SAMPLES).sort(),
    Object.values(INSTRUCTION_TYPES).sort(),
  );
});

test('every instruction type is handled by the simulator', () => {
  const index = createTownIndex(town);
  const start = junction(town.junctions[0].id);
  const destination = junction(town.junctions[1].id);
  for (const [type, sample] of Object.entries(INSTRUCTION_SAMPLES)) {
    const result = simulateInstructions(index, start, destination, 'east', [sample]);
    assert.notEqual(result.reason, FAILURE_REASONS.UNKNOWN_INSTRUCTION, type);
  }
});

test('every pack renders and fills every instruction type', () => {
  for (const [code, { pack }] of Object.entries(LANGUAGES)) {
    for (const [type, sample] of Object.entries(INSTRUCTION_SAMPLES)) {
      assert.doesNotThrow(() => pack.render([sample], town), `${code} render ${type}`);
      assert.doesNotThrow(() => pack.gapFillTemplates([sample], town), `${code} gap fill ${type}`);
    }
  }
});

test('every landmark kind draws with every pack signs', () => {
  for (const [code, { pack }] of Object.entries(LANGUAGES)) {
    for (const kind of Object.keys(pack.labels.landmarks)) {
      const { context } = createCanvasContext();
      assert.doesNotThrow(
        () => drawLandmarkArt(context, kind, 0, 0, 50, pack.labels.signs),
        `${code} ${kind}`,
      );
    }
  }
});
