import { test } from 'node:test';
import assert from 'node:assert/strict';
import { italianLanguagePack } from '../src/languages/it/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const segmentLandmark = riversideGridTown.landmarks.find(({ anchor }) => anchor.type === 'segment');
const junctionLandmark = riversideGridTown.landmarks.find(({ anchor }) => anchor.type === 'junction');

test('Italian renders each new form as a formal sentence', () => {
  const town = riversideGridTown;
  assert.equal(
    italianLanguagePack.render([{ type: 'TURN_AT_JUNCTION', n: 2, turn: 'left' }], town),
    'Giri a sinistra al secondo incrocio.',
  );
  assert.equal(
    italianLanguagePack.render([{ type: 'TURN_AT_JUNCTION', n: 8, turn: 'right' }], town),
    'Giri a destra all\'ottavo incrocio.',
  );
  assert.equal(
    italianLanguagePack.render([{ type: 'TURN_AT_END', turn: 'right' }], town),
    'Giri a destra alla fine della strada.',
  );
  assert.equal(
    italianLanguagePack.render([{ type: 'DESTINATION_IS', relation: 'ahead' }], town),
    'La destinazione è davanti a lei.',
  );
  assert.equal(
    italianLanguagePack.render([{ type: 'DESTINATION_IS', relation: 'left' }], town),
    'La destinazione è sulla sinistra.',
  );
});

test('Italian renders a sided PASS and UNTIL on a segment landmark', () => {
  const pass = italianLanguagePack.render(
    [{ type: 'PASS', landmark: segmentLandmark.id, side: 'left' }],
    riversideGridTown,
  );
  assert.match(pass, /^Passi davanti .+ sulla sinistra\.$/);

  const until = italianLanguagePack.render(
    [{ type: 'UNTIL', landmark: segmentLandmark.id, side: 'right' }],
    riversideGridTown,
  );
  assert.match(until, /^Vada fino .+ sulla destra\.$/);
});

test('Italian rejects a side on a landmark that is not on a street segment', () => {
  assert.throws(
    () => italianLanguagePack.render(
      [{ type: 'PASS', landmark: junctionLandmark.id, side: 'left' }],
      riversideGridTown,
    ),
    RangeError,
  );
});

// TURN_AT_JUNCTION is not round-tripped: "al secondo incrocio" parses to the straight walk
// it means (italian-pack.test.js), as German does.
test('Italian parses each new form back to the same instruction', () => {
  const instructions = [
    { type: 'TURN_AT_END', turn: 'right' },
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'UNTIL', landmark: segmentLandmark.id, side: 'right' },
    { type: 'DESTINATION_IS', relation: 'left' },
  ];
  for (const instruction of instructions) {
    const text = italianLanguagePack.render([instruction], riversideGridTown);
    const parsed = italianLanguagePack.parse(text, riversideGridTown);
    assert.equal(parsed.success, true, text);
    assert.deepEqual(parsed.instructions, [instruction], text);
  }
});

test('Italian composes a pass-by and the turn after it into one sentence', () => {
  const instructions = [
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'TURN', turn: 'right' },
  ];
  const text = italianLanguagePack.render(instructions, riversideGridTown, { compose: true });
  assert.match(
    text,
    /^Vada dritto finché non passa davanti .+ sulla sinistra, poi giri a destra all'incrocio successivo\.$/,
  );
  const parsed = italianLanguagePack.parse(text, riversideGridTown);
  assert.equal(parsed.success, true, text);
  assert.deepEqual(parsed.instructions, instructions);
});

test('Italian composition still parses when it follows another sentence', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'TURN', turn: 'right' },
    { type: 'DESTINATION_IS', relation: 'ahead' },
  ];
  const text = italianLanguagePack.render(instructions, riversideGridTown, { compose: true });
  const parsed = italianLanguagePack.parse(text, riversideGridTown);
  assert.equal(parsed.success, true, text);
  assert.deepEqual(parsed.instructions, instructions);
});

test('Italian words a repeated straight as a continuation', () => {
  const straight = { type: 'STRAIGHT' };
  const text = italianLanguagePack.render([straight, straight, straight], riversideGridTown);
  assert.equal(text, 'Vada dritto. Poi prosegua dritto. Poi prosegua dritto.');
  assert.deepEqual(italianLanguagePack.parse(text, riversideGridTown).instructions, [straight, straight, straight]);

  const templates = italianLanguagePack.gapFillTemplates([straight, straight], riversideGridTown);
  const slot = templates[1].parts.find(({ type }) => type === 'slot');
  assert.equal(slot.renderValue(slot.value), 'Prosegua dritto.');
});

test('Italian composition does not double the connector', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'TURN', turn: 'right' },
  ];
  const text = italianLanguagePack.render(instructions, riversideGridTown, { compose: true });
  assert.ok(text.startsWith('Giri a sinistra. Vada dritto finché'), text);
  assert.ok(!text.includes('Poi vada dritto finché'), text);
  assert.deepEqual(italianLanguagePack.parse(text, riversideGridTown).instructions, instructions);
});

test('Italian gap-fill builds templates for each new form', () => {
  const templates = italianLanguagePack.gapFillTemplates(
    [
      { type: 'TURN_AT_JUNCTION', n: 2, turn: 'left' },
      { type: 'TURN_AT_END', turn: 'right' },
      { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
      { type: 'UNTIL', landmark: segmentLandmark.id, side: 'right' },
      { type: 'DESTINATION_IS', relation: 'ahead' },
    ],
    riversideGridTown,
  );
  assert.deepEqual(
    templates.map(({ instructionType }) => instructionType),
    ['TURN_AT_JUNCTION', 'TURN_AT_END', 'PASS', 'UNTIL', 'DESTINATION_IS'],
  );
});
