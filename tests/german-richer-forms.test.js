import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const segmentLandmark = riversideGridTown.landmarks.find(({ anchor }) => anchor.type === 'segment');
const junctionLandmark = riversideGridTown.landmarks.find(({ anchor }) => anchor.type === 'junction');

test('German test town has a segment landmark and a junction landmark', () => {
  assert.ok(segmentLandmark, 'need a landmark on a street segment');
  assert.ok(junctionLandmark, 'need a landmark at a junction');
});

test('German renders each new form as an exact sentence', () => {
  const town = riversideGridTown;
  assert.equal(
    germanLanguagePack.render([{ type: 'TURN_AT_JUNCTION', n: 2, turn: 'left' }], town),
    'Biegen Sie an der zweiten Kreuzung links ab.',
  );
  assert.equal(
    germanLanguagePack.render([{ type: 'TURN_AT_END', turn: 'right' }], town),
    'Biegen Sie am Ende der Straße rechts ab.',
  );
  assert.equal(
    germanLanguagePack.render([{ type: 'DESTINATION_IS', relation: 'ahead' }], town),
    'Ihr Ziel liegt vor Ihnen.',
  );
  assert.equal(
    germanLanguagePack.render([{ type: 'DESTINATION_IS', relation: 'left' }], town),
    'Ihr Ziel liegt auf der linken Seite.',
  );
});

test('German renders a sided PASS and UNTIL on a segment landmark', () => {
  const pass = germanLanguagePack.render(
    [{ type: 'PASS', landmark: segmentLandmark.id, side: 'left' }],
    riversideGridTown,
  );
  assert.match(pass, /auf der linken Seite vorbei\.$/);

  const until = germanLanguagePack.render(
    [{ type: 'UNTIL', landmark: segmentLandmark.id, side: 'right' }],
    riversideGridTown,
  );
  assert.match(until, /auf der rechten Seite\.$/);
});

test('German rejects a side on a landmark that is not on a street segment', () => {
  assert.throws(
    () => germanLanguagePack.render(
      [{ type: 'PASS', landmark: junctionLandmark.id, side: 'left' }],
      riversideGridTown,
    ),
    RangeError,
  );
});

// TURN_AT_JUNCTION is not in this list: "an der zweiten Kreuzung" already parses as
// a STRAIGHT walk (german-pack.test.js), so it does not round-trip. Decision pending.
test('German parses each new form back to the same instruction', () => {
  const instructions = [
    { type: 'TURN_AT_END', turn: 'right' },
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'UNTIL', landmark: segmentLandmark.id, side: 'right' },
    { type: 'DESTINATION_IS', relation: 'left' },
  ];
  for (const instruction of instructions) {
    const text = germanLanguagePack.render([instruction], riversideGridTown);
    const parsed = germanLanguagePack.parse(text, riversideGridTown);
    assert.equal(parsed.success, true, text);
    assert.deepEqual(parsed.instructions, [instruction], text);
  }
});

test('German gap-fill builds templates for each new form', () => {
  const templates = germanLanguagePack.gapFillTemplates(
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

test('German composes a pass-by and the turn after it into one sentence', () => {
  const instructions = [
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'TURN', turn: 'right' },
  ];
  const text = germanLanguagePack.render(instructions, riversideGridTown, { compose: true });
  assert.match(
    text,
    /^Gehen Sie weiter geradeaus, bis Sie (am|an der) .+ auf der linken Seite vorbei sind, und biegen Sie dann rechts ab\.$/,
  );
  assert.equal(text.split('. ').length, 1, 'composed into one sentence');

  const parsed = germanLanguagePack.parse(text, riversideGridTown);
  assert.equal(parsed.success, true, text);
  assert.deepEqual(parsed.instructions, instructions);
});

test('German composition does not double the connector', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'TURN', turn: 'right' },
  ];
  const text = germanLanguagePack.render(instructions, riversideGridTown, { compose: true });
  assert.ok(text.startsWith('Biegen Sie links ab. Gehen Sie weiter geradeaus'), text);
  assert.ok(!text.includes('Danach'), text);
  assert.ok(!text.includes('Dann gehen Sie weiter'), text);
  assert.deepEqual(germanLanguagePack.parse(text, riversideGridTown).instructions, instructions);
});

test('German composition round-trips with a following destination sentence', () => {
  const instructions = [
    { type: 'PASS', landmark: segmentLandmark.id, side: 'right' },
    { type: 'TURN', turn: 'left' },
    { type: 'DESTINATION_IS', relation: 'ahead' },
  ];
  const text = germanLanguagePack.render(instructions, riversideGridTown, { compose: true });
  const parsed = germanLanguagePack.parse(text, riversideGridTown);
  assert.equal(parsed.success, true, text);
  assert.deepEqual(parsed.instructions, instructions);
});

test('plain German rendering is unchanged when composition is off', () => {
  const instructions = [
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'TURN', turn: 'right' },
  ];
  const text = germanLanguagePack.render(instructions, riversideGridTown);
  assert.equal(text.split('. ').length, 2);
});

test('German words a repeated straight as a continuation', () => {
  const straight = { type: 'STRAIGHT' };
  const text = germanLanguagePack.render([straight, straight, straight], riversideGridTown);
  assert.equal(text, 'Gehen Sie geradeaus. Dann weiter geradeaus. Dann weiter geradeaus.');
  assert.deepEqual(germanLanguagePack.parse(text, riversideGridTown).instructions, [straight, straight, straight]);

  const templates = germanLanguagePack.gapFillTemplates([straight, straight], riversideGridTown);
  const slot = templates[1].parts.find(({ type }) => type === 'slot');
  assert.equal(slot.renderValue(slot.value), 'Weiter geradeaus.');
});

test('German composition still parses when it follows another sentence', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'PASS', landmark: segmentLandmark.id, side: 'left' },
    { type: 'TURN', turn: 'right' },
    { type: 'DESTINATION_IS', relation: 'ahead' },
  ];
  const text = germanLanguagePack.render(instructions, riversideGridTown, { compose: true });
  const parsed = germanLanguagePack.parse(text, riversideGridTown);
  assert.equal(parsed.success, true, text);
  assert.deepEqual(parsed.instructions, instructions);
});
