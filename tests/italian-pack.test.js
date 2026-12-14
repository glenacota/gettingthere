import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import {
  gapFillTemplates,
  italianLanguagePack,
  render,
  taskQuestion,
} from '../src/languages/it/index.js';

const town = riversideGridTown;

function byKind(kind) {
  const landmark = town.landmarks.find((candidate) => candidate.kind === kind);
  assert.ok(landmark, `the town needs a ${kind} landmark`);
  return landmark;
}

function firstInstruction(instruction) {
  const [template] = gapFillTemplates([instruction], town);
  return template.parts.map((part) => (part.type === 'text' ? part.text : part.renderValue(part.value))).join('');
}

test('render produces every Italian instruction form', () => {
  assert.equal(render([{ type: 'TURN', turn: 'left' }], town), 'Giri a sinistra.');
  assert.equal(render([{ type: 'TURN', turn: 'right' }], town), 'Giri a destra.');
  assert.equal(render([{ type: 'TURN', turn: 'around' }], town), 'Torni indietro.');
  assert.equal(render([{ type: 'STRAIGHT' }], town), 'Vada dritto.');
  assert.equal(render([{ type: 'TAKE_NTH', n: 2, side: 'left' }], town), 'Prenda la seconda strada a sinistra.');
  assert.equal(render([{ type: 'TAKE_NTH', n: 13, side: 'right' }], town), 'Prenda la 13ª strada a destra.');
  assert.equal(
    render([{ type: 'TURN_AT', landmark: byKind('church').id, side: 'right' }], town),
    'Giri a destra alla chiesa.',
  );
  assert.equal(render([{ type: 'UNTIL', landmark: byKind('church').id }], town), 'Vada fino alla chiesa.');
  assert.equal(render([{ type: 'UNTIL', target: 'junction' }], town), 'Vada fino al prossimo incrocio.');
  assert.equal(render([{ type: 'PASS', landmark: byKind('church').id }], town), 'Passi davanti alla chiesa.');
  assert.equal(render([{ type: 'CROSS', kind: 'bridge' }], town), 'Attraversi il ponte.');
  assert.equal(render([{ type: 'CROSS', kind: 'street' }], town), 'Attraversi la strada.');
  assert.equal(render([{ type: 'ALONG', feature: 'river' }], town), 'Vada lungo il fiume.');
  assert.equal(render([{ type: 'ARRIVE' }], town), 'È arrivato.');
});

test('render joins sentences with Poi and a lowercase start', () => {
  assert.equal(
    render([{ type: 'TURN', turn: 'left' }, { type: 'STRAIGHT' }, { type: 'ARRIVE' }], town),
    'Giri a sinistra. Poi vada dritto. Poi è arrivato.',
  );
});

test('render applies the article rule', () => {
  const until = (kind) => render([{ type: 'UNTIL', landmark: byKind(kind).id }], town);
  assert.equal(until('market'), 'Vada fino al mercato.');
  assert.equal(until('church'), 'Vada fino alla chiesa.');
  assert.equal(until('zoo'), 'Vada fino allo zoo.');
  assert.equal(until('stadium'), 'Vada fino allo stadio.');
  assert.equal(until('supermarket'), 'Vada fino al supermercato.');
  assert.equal(until('hospital'), "Vada fino all'ospedale.");
  assert.equal(until('hotel'), "Vada fino all'albergo.");
  assert.equal(until('station'), 'Vada fino alla stazione.');
  assert.equal(until('university'), "Vada fino all'università.");
});

test('render rejects ARRIVE before the end', () => {
  assert.throws(
    () => render([{ type: 'ARRIVE' }, { type: 'STRAIGHT' }], town),
    RangeError,
  );
});

test('filled gap-fill templates equal render for every instruction', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'STRAIGHT' },
    { type: 'TAKE_NTH', n: 2, side: 'left' },
    { type: 'TURN_AT', landmark: byKind('church').id, side: 'right' },
    { type: 'UNTIL', landmark: byKind('hospital').id },
    { type: 'UNTIL', target: 'junction' },
    { type: 'PASS', landmark: byKind('zoo').id },
    { type: 'CROSS', kind: 'bridge' },
    { type: 'CROSS', kind: 'street' },
    { type: 'ALONG', feature: 'river' },
    { type: 'ARRIVE' },
  ];
  const filled = gapFillTemplates(instructions, town)
    .map((template) => {
      const body = template.parts
        .map((part) => (part.type === 'text' ? part.text : part.renderValue(part.value)))
        .join('');
      return template.prefix + template.formatFirstPart(body);
    })
    .join(' ');
  assert.equal(filled, render(instructions, town));
});

test('every single instruction fills to its own render', () => {
  const singles = [
    { type: 'TURN', turn: 'around' },
    { type: 'TAKE_NTH', n: 12, side: 'right' },
    { type: 'TURN_AT', landmark: byKind('zoo').id, side: 'left' },
    { type: 'UNTIL', landmark: byKind('station').id },
    { type: 'PASS', landmark: byKind('market').id },
    { type: 'CROSS', kind: 'street' },
    { type: 'ARRIVE' },
  ];
  for (const instruction of singles) {
    assert.equal(firstInstruction(instruction), render([instruction], town), instruction.type);
  }
});

test('the task question names both landmarks', () => {
  assert.equal(
    taskQuestion(byKind('market'), byKind('church')),
    'Scusi! Sono al mercato. Come arrivo alla chiesa?',
  );
  assert.throws(() => taskQuestion({ kind: 'unknown' }, byKind('church')), RangeError);
});

test('the pack exposes the shared contract', () => {
  assert.deepEqual(
    Object.keys(italianLanguagePack).sort(),
    ['gapFillTemplates', 'labels', 'normalize', 'parse', 'render', 'taskQuestion'].sort(),
  );
});
