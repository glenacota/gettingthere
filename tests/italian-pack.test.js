import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import {
  gapFillTemplates,
  italianLanguagePack,
  parse,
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
    'Giri a sinistra. Poi vada dritto. È arrivato.',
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

test('render then parse round-trips every instruction form', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'TURN', turn: 'right' },
    { type: 'TURN', turn: 'around' },
    { type: 'STRAIGHT' },
    { type: 'TAKE_NTH', n: 2, side: 'left' },
    { type: 'TURN_AT', landmark: byKind('church').id, side: 'right' },
    { type: 'UNTIL', landmark: byKind('hospital').id },
    { type: 'UNTIL', target: 'junction' },
    { type: 'PASS', landmark: byKind('zoo').id },
    { type: 'CROSS', kind: 'bridge' },
    { type: 'CROSS', kind: 'street' },
    { type: 'ALONG', feature: 'river' },
  ];
  for (const instruction of instructions) {
    const text = render([instruction], town);
    const result = parse(text, town);
    assert.equal(result.success, true, text);
    assert.deepEqual(result.instructions, [instruction], text);
    assert.deepEqual(result.diagnostics, [], text);
  }
  assert.deepEqual(parse('È arrivato.', town), {
    success: true,
    instructions: [{ type: 'ARRIVE' }],
    diagnostics: [],
  });
});

test('tu forms score with an INFORMAL_REGISTER note', () => {
  const forms = [
    ['Gira a sinistra.', { type: 'TURN', turn: 'left' }],
    ['Torna indietro.', { type: 'TURN', turn: 'around' }],
    ['Vai dritto.', { type: 'STRAIGHT' }],
    ['Prendi la seconda strada a destra.', { type: 'TAKE_NTH', n: 2, side: 'right' }],
    ["Vai fino all'ospedale.", { type: 'UNTIL', landmark: byKind('hospital').id }],
    ['Passa davanti alla chiesa.', { type: 'PASS', landmark: byKind('church').id }],
    ['Attraversa il ponte.', { type: 'CROSS', kind: 'bridge' }],
    ['Vai lungo il fiume.', { type: 'ALONG', feature: 'river' }],
    ['Sei arrivato.', { type: 'ARRIVE' }],
  ];
  for (const [text, instruction] of forms) {
    const result = parse(text, town);
    assert.equal(result.success, true, text);
    assert.deepEqual(result.instructions, [instruction], text);
    assert.ok(
      result.diagnostics.some(({ code, severity }) => code === 'INFORMAL_REGISTER' && severity === 'note'),
      text,
    );
  }
});

test('wrong or missing articles are accepted with a note', () => {
  for (const text of ['Vada fino al chiesa.', 'Vada fino a la chiesa.', 'Vada fino a chiesa.', 'Vada fino la chiesa.']) {
    const result = parse(text, town);
    assert.equal(result.success, true, text);
    assert.deepEqual(result.instructions, [{ type: 'UNTIL', landmark: byKind('church').id }], text);
    assert.ok(
      result.diagnostics.some(({ code, severity }) => code === 'WRONG_ARTICLE_OR_CASE' && severity === 'note'),
      text,
    );
  }
});

test('elided phrases match without a space', () => {
  const result = parse("Vada fino all'ospedale.", town);
  assert.equal(result.success, true);
  assert.deepEqual(result.instructions, [{ type: 'UNTIL', landmark: byKind('hospital').id }]);
  assert.deepEqual(result.diagnostics, []);
});

test('ordinal words and digit forms parse', () => {
  for (const ordinal of ['seconda', '2ª', '2a', '2°']) {
    const result = parse(`Prenda la ${ordinal} strada a sinistra.`, town);
    assert.equal(result.success, true, ordinal);
    assert.deepEqual(result.instructions, [{ type: 'TAKE_NTH', n: 2, side: 'left' }], ordinal);
  }
});

test('è arrivato stays one clause and must be final', () => {
  const ok = parse('Giri a sinistra. È arrivato.', town);
  assert.equal(ok.success, true);
  assert.deepEqual(ok.instructions, [{ type: 'TURN', turn: 'left' }, { type: 'ARRIVE' }]);

  const noAccent = parse('E arrivato.', town);
  assert.equal(noAccent.success, true);
  assert.deepEqual(noAccent.instructions, [{ type: 'ARRIVE' }]);

  const bad = parse('È arrivato. Giri a sinistra.', town);
  assert.equal(bad.success, false);
  assert.deepEqual(bad.instructions, []);
  assert.ok(bad.diagnostics.some(({ code }) => code === 'ARRIVE_NOT_FINAL'));
});

test('repeated kinds are ambiguous until the proper name is used', () => {
  const ambiguous = parse('Vada fino al caffè.', town);
  assert.equal(ambiguous.success, false);
  assert.ok(ambiguous.diagnostics.some(({ code }) => code === 'AMBIGUOUS_LANDMARK'));

  const named = parse('Vada fino al caffè Brückenkante.', town);
  assert.equal(named.success, true);
  assert.deepEqual(named.instructions, [{ type: 'UNTIL', landmark: 'bridge-cafe' }]);
});

test('typos suggest only a unique correction', () => {
  const typo = parse('Giri a sinistr.', town);
  assert.equal(typo.success, false);
  assert.equal(typo.diagnostics[0].code, 'TYPO_SUGGESTION');
  assert.equal(typo.diagnostics[0].suggestion, 'Giri a sinistra.');

  // "giro" fits both "giri" and "gira", so no suggestion is made.
  const ambiguousTypo = parse('Giro a sinistra.', town);
  assert.equal(ambiguousTypo.success, false);
  assert.equal(ambiguousTypo.diagnostics[0].code, 'UNRECOGNIZED_TEXT');
});

test('per favore is accepted only at clause start', () => {
  const result = parse('Per favore, giri a sinistra.', town);
  assert.equal(result.success, true);
  assert.deepEqual(result.instructions, [{ type: 'TURN', turn: 'left' }]);

  const trailing = parse('Giri a sinistra per favore.', town);
  assert.equal(trailing.success, false);
});

test('parse rejects invalid inputs all-or-nothing', () => {
  assert.equal(parse('', town).diagnostics[0].code, 'EMPTY_DIRECTIONS');
  assert.equal(parse(42, town).diagnostics[0].code, 'INVALID_TEXT');
  assert.equal(parse('Giri a sinistra.', null).diagnostics[0].code, 'INVALID_TOWN_CONTEXT');
  const unknown = parse('Voli a sinistra.', town);
  assert.equal(unknown.success, false);
  assert.deepEqual(unknown.instructions, []);
});

test('all 36 landmark kinds round-trip UNTIL', () => {
  const kinds = [...new Set(town.landmarks.map(({ kind }) => kind))];
  assert.equal(kinds.length, 36);
  for (const kind of kinds) {
    const landmark = town.landmarks.find((candidate) => candidate.kind === kind);
    const instructions = [{ type: 'UNTIL', landmark: landmark.id }];
    const text = render(instructions, town);
    const result = parse(text, town);
    assert.equal(result.success, true, `${kind}: ${text}`);
    assert.deepEqual(result.instructions, instructions, `${kind}: ${text}`);
  }
});

const UNTIL_JUNCTION = { type: 'UNTIL', target: 'junction' };
const TURN_RIGHT = { type: 'TURN', turn: 'right' };

test('free text with synonyms, fillers and elliptical turns parses like the model answer', () => {
  const hotel = byKind('hotel');
  const model = parse(
    'Vada fino al prossimo incrocio. Poi giri a destra. Poi vada fino al prossimo incrocio. '
      + 'Poi giri a destra. Poi vada fino all’albergo.',
    town,
  );
  const free = parse(
    'Vada dritto fino all’incrocio, poi a destra, e ancora a destra all’incrocio successivo. '
      + 'Poi prosegua fino all’albergo',
    town,
  );

  assert.equal(free.success, true, JSON.stringify(free.diagnostics));
  assert.deepEqual(free.instructions, model.instructions);
  assert.deepEqual(free.instructions, [
    UNTIL_JUNCTION, TURN_RIGHT, UNTIL_JUNCTION, TURN_RIGHT, { type: 'UNTIL', landmark: hotel.id },
  ]);
  assert.deepEqual(free.diagnostics, []);
});

test('one clause may expand to several instructions', () => {
  for (const text of [
    'A destra al prossimo incrocio.',
    'Giri a destra all’incrocio successivo.',
    'All’incrocio svolti a destra.',
  ]) {
    const result = parse(text, town);
    assert.equal(result.success, true, text);
    assert.deepEqual(result.instructions, [UNTIL_JUNCTION, TURN_RIGHT], text);
  }
});

test('movement verb synonyms are accepted and tu forms are noted', () => {
  assert.deepEqual(parse('Continui dritto.', town).instructions, [{ type: 'STRAIGHT' }]);
  const informal = parse('Prosegui fino al prossimo incrocio.', town);
  assert.deepEqual(informal.instructions, [UNTIL_JUNCTION]);
  assert.deepEqual(informal.diagnostics.map(({ code }) => code), ['INFORMAL_REGISTER']);
});

test('flexible clauses stay all-or-nothing and still reject nonsense', () => {
  const result = parse('A destra, poi qualcosa di strano.', town);
  assert.equal(result.success, false);
  assert.deepEqual(result.instructions, []);
  assert.equal(result.diagnostics[0].code, 'UNRECOGNIZED_TEXT');
  assert.equal(parse('Prosegua.', town).success, false);
  assert.equal(parse('A destra al prossimo semaforo.', town).success, false);
});

test('free text accepts a sentence that reaches the Nth junction in its own words', () => {
  const zoo = byKind('zoo').id;
  const expected = [
    { type: 'STRAIGHT' },
    { type: 'TURN_AT_JUNCTION', n: 2, turn: 'right' },
    { type: 'UNTIL', landmark: zoo },
  ];
  assert.deepEqual(parse('Vada dritto e giri a destra al secondo incrocio. Poi vada sempre dritto fino allo zoo', town).instructions, expected);
  assert.deepEqual(parse('Vada dritto a giri a destra al secondo incrocio. Poi vada sempre dritto fino allo zoo', town).instructions, expected);
  assert.deepEqual(parse('Al secondo incrocio giri a destra. Vada fino allo zoo', town).instructions, [
    { type: 'TURN_AT_JUNCTION', n: 2, turn: 'right' },
    { type: 'UNTIL', landmark: zoo },
  ]);
});

test('an Nth junction turn is one instruction and keeps a leading straight', () => {
  assert.deepEqual(parse('Giri a destra al primo incrocio.', town).instructions, [
    { type: 'TURN_AT_JUNCTION', n: 1, turn: 'right' },
  ]);
  assert.deepEqual(parse('Vada dritto e giri a sinistra al terzo incrocio.', town).instructions, [
    { type: 'STRAIGHT' },
    { type: 'TURN_AT_JUNCTION', n: 3, turn: 'left' },
  ]);
});

test('Italian renders and parses a counted straight', () => {
  assert.equal(render([{ type: 'STRAIGHT', n: 2 }], town), 'Vada dritto per due incroci.');
  assert.deepEqual(
    parse('Vada dritto per due incroci.', town).instructions,
    [{ type: 'STRAIGHT', n: 2 }],
  );
  assert.deepEqual(
    parse('Prosegua dritto per 13 incroci.', town).instructions,
    [{ type: 'STRAIGHT', n: 13 }],
  );
});

test('an unrecognized clause is reported with the learner’s own words', () => {
  const result = parse('Giri a destra. Voli a sinistra.', town);
  assert.equal(result.success, false);
  assert.equal(result.diagnostics[0].code, 'UNRECOGNIZED_TEXT');
  assert.equal(result.diagnostics[0].clause, 'voli a sinistra');
});
