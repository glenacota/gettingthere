import { test } from 'node:test';
import assert from 'node:assert/strict';
import { englishLanguagePack as pack } from '../src/languages/en/index.js';
import { riversideGridTown as town } from '../src/maps/riverside-grid.js';

const rosePark = town.landmarks.find(({ name }) => name === 'Rosenpark');
const brueckenkante = town.landmarks.find(({ name }) => name === 'Brückenkante');
const station = town.landmarks.find(({ kind }) => kind === 'station');

test('English renders each instruction in its canonical form', () => {
  assert.equal(pack.render([{ type: 'TURN', turn: 'around' }], town), 'Turn around.');
  assert.equal(pack.render([{ type: 'TAKE_NTH', n: 2, side: 'left' }], town), 'Take the second street on the left.');
  assert.equal(pack.render([{ type: 'UNTIL', landmark: station.id }], town), 'Walk until you reach the station.');
  assert.equal(
    pack.render([{ type: 'TURN_AT_JUNCTION', n: 3, turn: 'right' }], town),
    'Turn right at the third junction.',
  );
  assert.equal(pack.render([{ type: 'CROSS', kind: 'bridge' }], town), 'Cross the bridge.');
  assert.equal(pack.render([{ type: 'ARRIVE' }], town), 'You have arrived.');
});

test('ordinals use -st, -nd, -rd and -th endings, including the teens', () => {
  const orderOf = (n) => pack.render([{ type: 'TAKE_NTH', n, side: 'right' }], town)
    .replace('Take the ', '')
    .replace(' street on the right.', '');
  assert.equal(orderOf(1), 'first');
  assert.equal(orderOf(12), 'twelfth');
  assert.equal(orderOf(13), '13th');
  assert.equal(orderOf(21), '21st');
  assert.equal(orderOf(22), '22nd');
  assert.equal(orderOf(23), '23rd');
  assert.equal(orderOf(111), '111th');
});

test('named landmarks keep their proper name; a name that ends in the kind is used alone', () => {
  assert.equal(
    pack.render([{ type: 'UNTIL', landmark: brueckenkante.id }], town),
    'Walk until you reach the Cafe Brückenkante.',
  );
  assert.equal(
    pack.render([{ type: 'PASS', landmark: rosePark.id }], town),
    'Walk past the Rosenpark.',
  );
});

test('a bare kind that names two places is ambiguous, and its full name is not', () => {
  assert.equal(pack.parse('Walk until you reach the cafe.', town).diagnostics[0].code, 'AMBIGUOUS_LANDMARK');
  const named = pack.parse('Walk until you reach the Cafe Brückenkante.', town);
  assert.equal(named.success, true);
  assert.deepEqual(named.instructions, [{ type: 'UNTIL', landmark: brueckenkante.id }]);
});

test('"Then" leads every row after the first and is accepted when parsing', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'STRAIGHT' },
    { type: 'ARRIVE' },
  ];
  const text = pack.render(instructions, town);
  assert.equal(text, 'Turn left. Then go straight. You have arrived.');
  assert.deepEqual(pack.parse(text, town).instructions, instructions);
});

test('a second straight in a row reads as a continuation', () => {
  assert.equal(
    pack.render([{ type: 'STRAIGHT' }, { type: 'STRAIGHT' }], town),
    'Go straight. Then keep going straight.',
  );
});

test('typed variants are not accepted, and no typo suggestion is offered', () => {
  for (const text of ['Turn lft.', 'Gira a sinistra.', 'Go straight!', 'Turn left, then go straight']) {
    const result = pack.parse(text, town);
    assert.equal(result.success, false, text);
    assert.equal('suggestion' in result.diagnostics[0], false, text);
  }
});

test('English answers with a sentence out of order or missing "the" are rejected', () => {
  assert.equal(pack.parse('Walk until you reach station.', town).success, false);
  assert.equal(pack.parse('You have arrived. Go straight.', town).diagnostics[0].code, 'ARRIVE_NOT_FINAL');
});
