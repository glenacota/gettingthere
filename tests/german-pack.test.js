import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const town = riversideGridTown;
const { parse, render } = germanLanguagePack;

const UNTIL_JUNCTION = { type: 'UNTIL', target: 'junction' };
const TURN_RIGHT = { type: 'TURN', turn: 'right' };
const TURN_LEFT = { type: 'TURN', turn: 'left' };

function byKind(kind) {
  const landmark = town.landmarks.find((candidate) => candidate.kind === kind);
  assert.ok(landmark, `the town needs a ${kind} landmark`);
  return landmark;
}

test('free text with fillers and elliptical turns parses like the model answer', () => {
  const hotel = byKind('hotel');
  const model = parse(
    'Gehen Sie bis zur nächsten Kreuzung. Dort biegen Sie rechts ab. Danach gehen Sie bis zur '
      + 'nächsten Kreuzung. Dort biegen Sie rechts ab. Danach gehen Sie bis zum Hotel.',
    town,
  );
  const free = parse(
    'Gehen Sie geradeaus bis zur Kreuzung, dann rechts, und wieder rechts an der nächsten '
      + 'Kreuzung. Dann weiter bis zum Hotel',
    town,
  );

  assert.equal(free.success, true, JSON.stringify(free.diagnostics));
  assert.deepEqual(free.instructions, model.instructions);
  assert.deepEqual(free.instructions, [
    UNTIL_JUNCTION, TURN_RIGHT, UNTIL_JUNCTION, TURN_RIGHT, { type: 'UNTIL', landmark: hotel.id },
  ]);
  assert.deepEqual(free.diagnostics, []);
});

test('a turn tied to a junction walks there first, in every word order', () => {
  for (const text of [
    'Biegen Sie an der nächsten Kreuzung rechts ab.',
    'An der nächsten Kreuzung biegen Sie rechts ab.',
    'An der Kreuzung rechts abbiegen.',
    'Rechts an der nächsten Kreuzung.',
    'Biegen Sie an der Kreuzung nach rechts ab.',
    'Laufen Sie an der nächsten Kreuzung nach rechts.',
  ]) {
    const result = parse(text, town);
    assert.equal(result.success, true, text);
    assert.deepEqual(result.instructions, [UNTIL_JUNCTION, TURN_RIGHT], text);
  }
});

test('turns without a verb or without "ab" are accepted', () => {
  for (const text of ['Links.', 'Nach links.', 'Links abbiegen.', 'Biegen Sie nach links ab.', 'Gehen Sie links.']) {
    const result = parse(text, town);
    assert.equal(result.success, true, text);
    assert.deepEqual(result.instructions, [TURN_LEFT], text);
  }
});

test('Sie-form synonyms and verbless moves are accepted', () => {
  const hotel = byKind('hotel');
  assert.deepEqual(parse('Laufen Sie geradeaus.', town).instructions, [{ type: 'STRAIGHT' }]);
  assert.deepEqual(parse('Dann geradeaus.', town).instructions, [{ type: 'STRAIGHT' }]);
  assert.deepEqual(parse('Fahren Sie bis zur nächsten Kreuzung.', town).instructions, [UNTIL_JUNCTION]);
  assert.deepEqual(parse('Weiter bis zum Hotel.', town).instructions, [{ type: 'UNTIL', landmark: hotel.id }]);
  assert.deepEqual(parse('Laufen Sie geradeaus bis zum Hotel.', town).instructions, [
    { type: 'UNTIL', landmark: hotel.id },
  ]);
});

test('a wrong article in a flexible clause is still accepted with a note', () => {
  const result = parse('Weiter bis zur Hotel.', town);
  assert.equal(result.success, true);
  assert.deepEqual(result.diagnostics.map(({ code }) => code), ['WRONG_ARTICLE_OR_CASE']);
});

test('flexible phrasings round-trip through canonical German', () => {
  for (const text of [
    'An der nächsten Kreuzung biegen Sie links ab.',
    'Wieder rechts an der Kreuzung.',
    'Laufen Sie geradeaus bis zum Hotel.',
  ]) {
    const parsed = parse(text, town);
    assert.equal(parsed.success, true, text);
    const reparsed = parse(render(parsed.instructions, town), town);
    assert.deepEqual(reparsed.instructions, parsed.instructions, text);
  }
});

test('du forms, mid-clause bitte and nonsense stay rejected, all-or-nothing', () => {
  for (const text of [
    'Geh geradeaus.',
    'Bieg rechts ab.',
    'Gehen Sie bitte geradeaus.',
    'Weiter.',
    'Biegen Sie ab.',
    'Rechts an der nächsten Ampel.',
    'Laufen Sie bis.',
  ]) {
    assert.equal(parse(text, town).success, false, text);
  }

  const partial = parse('Rechts, dann irgendwas Seltsames.', town);
  assert.equal(partial.success, false);
  assert.deepEqual(partial.instructions, []);
  assert.equal(partial.diagnostics[0].code, 'UNRECOGNIZED_TEXT');
});

test('a repeated landmark kind stays ambiguous in a flexible clause', () => {
  const result = parse('Weiter bis zum Café.', town);
  assert.equal(result.success, false);
  assert.equal(result.diagnostics[0].code, 'AMBIGUOUS_LANDMARK');
});

test('free text accepts an Nth-junction turn and emphasis words', () => {
  const zoo = byKind('zoo').id;
  assert.deepEqual(
    parse('Gehen Sie geradeaus und biegen Sie an der zweiten Kreuzung rechts ab. Gehen Sie immer geradeaus bis zum Zoo.', town).instructions,
    [{ type: 'STRAIGHT' }, { type: 'TURN_AT_JUNCTION', n: 2, turn: 'right' }, { type: 'UNTIL', landmark: zoo }],
  );
  assert.deepEqual(
    parse('Biegen Sie an der 2. Kreuzung rechts ab.', town).instructions,
    [{ type: 'TURN_AT_JUNCTION', n: 2, turn: 'right' }],
  );
});

test('German renders and parses a counted straight', () => {
  assert.equal(render([{ type: 'STRAIGHT', n: 2 }], town), 'Gehen Sie zwei Kreuzungen geradeaus.');
  assert.deepEqual(
    parse('Gehen Sie zwei Kreuzungen geradeaus.', town).instructions,
    [{ type: 'STRAIGHT', n: 2 }],
  );
  assert.deepEqual(
    parse('Gehen Sie 13 Kreuzungen geradeaus.', town).instructions,
    [{ type: 'STRAIGHT', n: 13 }],
  );
});

test('an unrecognized clause is reported with the learner’s own words', () => {
  const result = parse('Gehen Sie irgendwas Seltsames.', town);
  assert.equal(result.success, false);
  assert.equal(result.diagnostics[0].clause, 'gehen sie irgendwas seltsames');
});
