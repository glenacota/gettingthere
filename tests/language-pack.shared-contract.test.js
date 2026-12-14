import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES } from '../src/languages/index.js';
import { germanMapLabels } from '../src/languages/de/map-labels.js';
import { riversideGridTown as town } from '../src/maps/riverside-grid.js';

// The renderer's sign vocabulary is fixed by the illustrations; the German labels are the complete reference.
const SIGN_KEYS = Object.keys(germanMapLabels.signs);
const PACK_KEYS = ['gapFillTemplates', 'labels', 'normalize', 'parse', 'render', 'taskQuestion'];

const market = town.landmarks.find(({ kind }) => kind === 'market');
const station = town.landmarks.find(({ kind }) => kind === 'station');
const cafe = town.landmarks.find(({ name }) => name === 'Brückenkante');

// Landmark ids are language-independent, so one list serves every pack.
const ROUND_TRIP = [
  { type: 'TURN', turn: 'left' },
  { type: 'TURN', turn: 'right' },
  { type: 'TURN', turn: 'around' },
  { type: 'STRAIGHT' },
  { type: 'TAKE_NTH', n: 12, side: 'right' },
  { type: 'TURN_AT', landmark: market.id, side: 'left' },
  { type: 'UNTIL', landmark: station.id },
  { type: 'UNTIL', target: 'junction' },
  { type: 'PASS', landmark: cafe.id },
  { type: 'CROSS', kind: 'bridge' },
  { type: 'CROSS', kind: 'street' },
  { type: 'ALONG', feature: 'river' },
  { type: 'ARRIVE' },
];

function fill(template) {
  const body = template.parts
    .map((part) => (part.type === 'text' ? part.text : part.renderValue(part.value)))
    .join('');
  return template.prefix + template.formatFirstPart(body);
}

for (const [code, { pack }] of Object.entries(LANGUAGES)) {
  test(`${code}: pack exposes exactly the shared contract keys`, () => {
    assert.deepEqual(Object.keys(pack).sort(), [...PACK_KEYS].sort());
  });

  test(`${code}: labels cover every street, landmark kind and sign`, () => {
    for (const { id } of town.streets) {
      assert.ok(pack.labels.streets[id]?.trim(), `street ${id}`);
    }
    for (const { kind } of town.landmarks) {
      assert.ok(pack.labels.landmarks[kind]?.trim(), `landmark kind ${kind}`);
    }
    for (const key of SIGN_KEYS) {
      assert.ok(pack.labels.signs[key]?.trim(), `sign ${key}`);
    }
  });

  test(`${code}: render then parse round-trips every instruction form`, () => {
    for (const instruction of ROUND_TRIP) {
      const text = pack.render([instruction], town);
      const result = pack.parse(text, town);
      assert.equal(result.success, true, text);
      assert.deepEqual(result.instructions, [instruction], text);
    }
    const directions = pack.render(ROUND_TRIP, town);
    const result = pack.parse(directions, town);
    assert.equal(result.success, true, directions);
    assert.deepEqual(result.instructions, ROUND_TRIP, directions);
    assert.deepEqual(result.diagnostics, [], directions);
  });

  test(`${code}: filled gap-fill templates equal render`, () => {
    assert.equal(
      pack.gapFillTemplates(ROUND_TRIP, town).map(fill).join(' '),
      pack.render(ROUND_TRIP, town),
    );
  });

  test(`${code}: invalid text yields no instructions`, () => {
    for (const text of ['', '!!!']) {
      const result = pack.parse(text, town);
      assert.equal(result.success, false, JSON.stringify(text));
      assert.deepEqual(result.instructions, [], JSON.stringify(text));
    }
  });

  test(`${code}: ARRIVE before the end fails`, () => {
    const instructions = [{ type: 'ARRIVE' }, { type: 'STRAIGHT' }];
    assert.throws(() => pack.render(instructions, town), RangeError);
    assert.throws(() => pack.gapFillTemplates(instructions, town), RangeError);
  });
}
