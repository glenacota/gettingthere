import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  germanLanguagePack,
  labels,
  landmarkGenders,
} from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import { LANGUAGES } from '../src/languages/index.js';

const languageEntries = Object.entries(LANGUAGES);

const cafe = riversideGridTown.landmarks.find(({ name }) => name === 'Brückenkante');
const station = riversideGridTown.landmarks.find(({ kind }) => kind === 'station');
const school = riversideGridTown.landmarks.find(({ kind }) => kind === 'school');
const market = riversideGridTown.landmarks.find(({ kind }) => kind === 'market');

test('new Town landmarks round-trip in German directions', () => {
  for (const kind of [
    'town_hall', 'cinema', 'police_station', 'hospital', 'fire_station',
    'university', 'monument', 'bank', 'supermarket', 'factory', 'airport',
    'bus_station', 'stadium', 'zoo', 'gas_station', 'clock_tower', 'castle',
  ]) {
    const landmark = riversideGridTown.landmarks.find((entry) => entry.kind === kind);
    assert.ok(landmark, `Missing ${kind}`);
    const instructions = [{ type: 'UNTIL', landmark: landmark.id }];
    const text = germanLanguagePack.render(instructions, riversideGridTown);
    const parsed = germanLanguagePack.parse(text, riversideGridTown);
    assert.equal(parsed.success, true, text);
    assert.deepEqual(parsed.instructions, instructions);
  }
});

const roundTripInstructions = [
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

for (const [code, { pack }] of languageEntries) {
  test(`${code}: language pack exports the shared contract`, () => {
    assert.deepEqual(
      Object.keys(pack).sort(),
      ['gapFillTemplates', 'labels', 'normalize', 'parse', 'render', 'taskQuestion'].sort(),
    );
    assert.ok(Object.values(pack.labels.streets).every((label) => typeof label === 'string'));
    assert.ok(Object.values(pack.labels.landmarks).every((label) => typeof label === 'string'));
  });

  test(`${code}: render and parse round-trip every instruction form`, () => {
    const directions = pack.render(roundTripInstructions, riversideGridTown);
    const result = pack.parse(directions, riversideGridTown);

    assert.equal(result.success, true);
    assert.deepEqual(result.instructions, roundTripInstructions);
    assert.deepEqual(result.diagnostics, []);
  });
}

test('German labels retain string shape and every landmark kind has gender metadata', () => {
  assert.ok(Object.values(labels.landmarks).every((label) => typeof label === 'string'));
  assert.deepEqual(
    Object.keys(landmarkGenders).sort(),
    Object.keys(labels.landmarks).sort(),
  );
});

test('German renderer uses landmark gender and preserves proper names', () => {
  const { render } = germanLanguagePack;

  assert.equal(
    render([{ type: 'UNTIL', landmark: station.id }], riversideGridTown),
    'Gehen Sie bis zum Bahnhof.',
  );
  assert.equal(
    render([{ type: 'UNTIL', landmark: school.id }], riversideGridTown),
    'Gehen Sie bis zur Schule.',
  );
  assert.equal(
    render([{ type: 'UNTIL', landmark: cafe.id }], riversideGridTown),
    'Gehen Sie bis zum Café Brückenkante.',
  );
  assert.equal(
    render([{ type: 'TURN_AT', landmark: school.id, side: 'right' }], riversideGridTown),
    'Biegen Sie an der Schule rechts ab.',
  );
  assert.equal(
    render([{ type: 'UNTIL', target: 'junction' }], riversideGridTown),
    'Gehen Sie bis zur nächsten Kreuzung.',
  );
});

test('normalization handles only agreed spelling variants', () => {
  assert.equal(germanLanguagePack.normalize('  STRASSE Ä Ö Ü ß  '), 'strasse ae ö ü ss');
});

test('parser accepts approved separators and clause-start bitte', () => {
  const result = germanLanguagePack.parse(
    'Bitte gehen Sie geradeaus, dann biegen Sie links ab und danach kehren Sie um;',
    riversideGridTown,
  );

  assert.equal(result.success, true);
  assert.deepEqual(
    result.instructions,
    [
      { type: 'STRAIGHT' },
      { type: 'TURN', turn: 'left' },
      { type: 'TURN', turn: 'around' },
    ],
  );
  assert.equal(
    germanLanguagePack.parse('Gehen Sie bitte geradeaus.', riversideGridTown).success,
    false,
  );
});

test('parser accepts wrong article or case with a language note', () => {
  const result = germanLanguagePack.parse('Gehen Sie bis zur Bahnhof.', riversideGridTown);

  assert.equal(result.success, true);
  assert.deepEqual(result.instructions, [{ type: 'UNTIL', landmark: station.id }]);
  assert.deepEqual(
    result.diagnostics.map(({ code, severity }) => ({ code, severity })),
    [{ code: 'WRONG_ARTICLE_OR_CASE', severity: 'note' }],
  );
});

test('parser diagnostics use English interface copy', () => {
  const empty = germanLanguagePack.parse('', riversideGridTown);
  const grammar = germanLanguagePack.parse('Gehen Sie bis zur Bahnhof.', riversideGridTown);
  const typo = germanLanguagePack.parse('Nehmen Sie die 2. Strase links.', riversideGridTown);

  assert.equal(empty.diagnostics[0].message, 'Enter some directions.');
  assert.match(grammar.diagnostics[0].message, /^After “bis” use “zum”.*“bis zum Bahnhof”\.$/);
  assert.match(typo.diagnostics[0].message, /^Did you mean “.+”\?$/);
});

test('parser suggests one unique edit-distance-one word correction', () => {
  const result = germanLanguagePack.parse('Nehmen Sie die 2. Strase links.', riversideGridTown);

  assert.equal(result.success, false);
  assert.deepEqual(result.instructions, []);
  assert.equal(result.diagnostics[0].code, 'TYPO_SUGGESTION');
  assert.equal(result.diagnostics[0].suggestion, 'Nehmen Sie die zweite Straße links.');
});

test('parser does not guess when typo has multiple valid corrections', () => {
  const result = germanLanguagePack.parse('Biegen Sie a Markt links ab.', riversideGridTown);

  assert.equal(result.success, false);
  assert.equal(result.diagnostics[0].code, 'UNRECOGNIZED_TEXT');
  assert.equal('suggestion' in result.diagnostics[0], false);
});

test('parser rejects ambiguous repeated landmark labels and partial sequences', () => {
  const ambiguous = germanLanguagePack.parse('Gehen Sie bis zum Café.', riversideGridTown);
  const partial = germanLanguagePack.parse('Gehen Sie geradeaus. Irgendwas.', riversideGridTown);

  assert.equal(ambiguous.success, false);
  assert.equal(ambiguous.diagnostics[0].code, 'AMBIGUOUS_LANDMARK');
  assert.equal(partial.success, false);
  assert.deepEqual(partial.instructions, []);
});

test('parser rejects informal forms and non-final ARRIVE', () => {
  const informal = germanLanguagePack.parse('Nimm die 1. Straße links.', riversideGridTown);
  const arrive = germanLanguagePack.parse('Sie sind angekommen. Gehen Sie geradeaus.', riversideGridTown);

  assert.equal(informal.success, false);
  assert.equal(informal.diagnostics[0].code, 'UNRECOGNIZED_TEXT');
  assert.equal(arrive.success, false);
  assert.ok(arrive.diagnostics.some(({ code }) => code === 'ARRIVE_NOT_FINAL'));
});

test('gap-fill templates expose complete grammatical slots per instruction', () => {
  const { gapFillTemplates, render } = germanLanguagePack;
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'STRAIGHT' },
    { type: 'TAKE_NTH', n: 2, side: 'left' },
    { type: 'TURN_AT', landmark: market.id, side: 'right' },
    { type: 'UNTIL', landmark: school.id },
    { type: 'UNTIL', target: 'junction' },
    { type: 'PASS', landmark: cafe.id },
    { type: 'CROSS', kind: 'bridge' },
    { type: 'ALONG', feature: 'river' },
    { type: 'ARRIVE' },
  ];
  const templates = gapFillTemplates(instructions, riversideGridTown);

  assert.equal(templates.length, instructions.length);
  templates.forEach((template, index) => {
    const filled = template.parts
      .map((part) => (part.type === 'text' ? part.text : part.renderValue(part.value)))
      .join('');
    assert.equal(filled, render([instructions[index]], riversideGridTown));
  });

  assert.deepEqual(
    templates.find(({ instructionType }) => instructionType === 'TAKE_NTH').parts
      .filter(({ type }) => type === 'slot')
      .map(({ slotType }) => slotType),
    ['ordinal', 'side'],
  );
  assert.deepEqual(
    templates.find(({ instructionType }) => instructionType === 'TURN_AT').parts
      .filter(({ type }) => type === 'slot')
      .map(({ slotType }) => slotType),
    ['landmark', 'side'],
  );
  assert.ok(
    templates
      .find(({ instructionType }) => instructionType === 'STRAIGHT')
      .parts.some(({ slotType }) => slotType === 'command'),
  );
});

test('gap-fill continuation text is formatted by the language pack', () => {
  const templates = germanLanguagePack.gapFillTemplates(
    [{ type: 'TURN', turn: 'left' }, { type: 'STRAIGHT' }, { type: 'ARRIVE' }],
    riversideGridTown,
  );
  const phrase = (template) =>
    template.prefix + template.formatFirstPart(template.parts[0].renderValue(template.parts[0].value));
  assert.equal(phrase(templates[0]), 'Biegen Sie links ab.');
  assert.equal(phrase(templates[1]), 'Danach gehen Sie geradeaus.');
  assert.equal(phrase(templates[2]), 'Dann sind Sie da.');
  assert.equal(germanLanguagePack.parse(templates.map(phrase).join(' '), riversideGridTown).success, true);
});

test('ordinal words and digits parse to the same street number', () => {
  const words = germanLanguagePack.parse('Nehmen Sie die zweite Straße links.', riversideGridTown);
  const digits = germanLanguagePack.parse('Nehmen Sie die 2. Straße links.', riversideGridTown);

  assert.deepEqual(words.instructions, [{ type: 'TAKE_NTH', n: 2, side: 'left' }]);
  assert.deepEqual(digits.instructions, words.instructions);
  assert.equal(
    germanLanguagePack.render([{ type: 'TAKE_NTH', n: 13, side: 'right' }], riversideGridTown),
    'Nehmen Sie die 13. Straße rechts.',
  );
});

test('the river article note appears only for unidiomatic articles', () => {
  const idiomatic = germanLanguagePack.parse('Gehen Sie an dem Fluss entlang.', riversideGridTown);
  const unidiomatic = germanLanguagePack.parse('Gehen Sie an der Fluss entlang.', riversideGridTown);

  assert.equal(idiomatic.success, true);
  assert.deepEqual(idiomatic.diagnostics, []);
  assert.deepEqual(unidiomatic.diagnostics.map(({ code }) => code), ['WRONG_ARTICLE_OR_CASE']);
});

test('connectors follow the sequence and parse back to the same instructions', () => {
  const instructions = [
    { type: 'TURN', turn: 'left' },
    { type: 'UNTIL', target: 'junction' },
    { type: 'TURN', turn: 'right' },
    { type: 'STRAIGHT' },
  ];
  const text = germanLanguagePack.render(instructions, riversideGridTown);

  assert.equal(
    text,
    'Biegen Sie links ab. Danach gehen Sie bis zur nächsten Kreuzung. Dort biegen Sie rechts ab. Danach gehen Sie geradeaus.',
  );
  assert.deepEqual(germanLanguagePack.parse(text, riversideGridTown).instructions, instructions);
});

test('German task question names both landmarks with the right article', () => {
  assert.equal(
    germanLanguagePack.taskQuestion(station, school),
    'Entschuldigung! Ich bin am Bahnhof. Wie komme ich zur Schule?',
  );
  assert.throws(() => germanLanguagePack.taskQuestion(station, { kind: 'unknown' }), RangeError);
});

test('a proper name that already contains the kind is not repeated', () => {
  const park = riversideGridTown.landmarks.find(({ id }) => id === 'rose-park');
  assert.equal(
    germanLanguagePack.render([{ type: 'UNTIL', landmark: park.id }], riversideGridTown),
    'Gehen Sie bis zum Rosenpark.',
  );
});

test('parser accepts "weiter geradeaus" as a straight instruction', () => {
  const result = germanLanguagePack.parse('Gehen Sie weiter geradeaus.', riversideGridTown);

  assert.equal(result.success, true);
  assert.deepEqual(result.instructions, [{ type: 'STRAIGHT' }]);
});

test('"weiter geradeaus" produces no diagnostics', () => {
  const result = germanLanguagePack.parse('Gehen Sie weiter geradeaus.', riversideGridTown);

  assert.deepEqual(result.diagnostics, []);
});

// A TURN only works at a junction, so "at the next junction" includes walking there first.
test('parser walks to the next junction, then turns, without a landmark', () => {
  for (const [side, turn] of [['links', 'left'], ['rechts', 'right']]) {
    const result = germanLanguagePack.parse(
      `Biegen Sie an der nächsten Kreuzung ${side} ab.`,
      riversideGridTown,
    );

    assert.equal(result.success, true, side);
    assert.deepEqual(result.instructions, [{ type: 'UNTIL', target: 'junction' }, { type: 'TURN', turn }]);
  }
});

test('parser accepts colloquial "die zweite links"', () => {
  const result = germanLanguagePack.parse('Nehmen Sie die zweite links.', riversideGridTown);

  assert.equal(result.success, true);
  assert.deepEqual(result.instructions, [{ type: 'TAKE_NTH', n: 2, side: 'left' }]);
});

test('"die zweite links" parses like "die zweite Straße links"', () => {
  const colloquial = germanLanguagePack.parse('Nehmen Sie die zweite links.', riversideGridTown);
  const canonical = germanLanguagePack.parse('Nehmen Sie die zweite Straße links.', riversideGridTown);

  assert.deepEqual(colloquial.instructions, canonical.instructions);
});

test('parser accepts "nach links" and "nach rechts" as plain turns', () => {
  for (const [side, turn] of [['links', 'left'], ['rechts', 'right']]) {
    const result = germanLanguagePack.parse(`Gehen Sie nach ${side}.`, riversideGridTown);

    assert.equal(result.success, true, side);
    assert.deepEqual(result.instructions, [{ type: 'TURN', turn }]);
  }
});

test('accepted phrasings round-trip through canonical German', () => {
  for (const text of [
    'Gehen Sie weiter geradeaus.',
    'Biegen Sie an der nächsten Kreuzung links ab.',
    'Nehmen Sie die zweite links.',
    'Gehen Sie nach links.',
  ]) {
    const parsed = germanLanguagePack.parse(text, riversideGridTown);
    assert.equal(parsed.success, true, text);

    const rendered = germanLanguagePack.render(parsed.instructions, riversideGridTown);
    const reparsed = germanLanguagePack.parse(rendered, riversideGridTown);
    assert.equal(reparsed.success, true, rendered);
    assert.deepEqual(reparsed.instructions, parsed.instructions, rendered);
  }
});

test('parser still rejects unknown phrasing with an existing diagnostic', () => {
  const result = germanLanguagePack.parse('Gehen Sie rückwärts.', riversideGridTown);

  assert.equal(result.success, false);
  assert.deepEqual(result.instructions, []);
  assert.equal(result.diagnostics[0].code, 'UNRECOGNIZED_TEXT');
});

// One wrong article per phrase kind, with a landmark of each gender.
const articleCases = {
  at: [
    ['Biegen Sie an der Bahnhof links ab.', 'am Bahnhof'],
    ['Biegen Sie an dem Schule links ab.', 'an der Schule'],
    ['Biegen Sie an der Café Brückenkante links ab.', 'am Café Brückenkante'],
  ],
  until: [
    ['Gehen Sie bis zur Bahnhof.', 'bis zum Bahnhof'],
    ['Gehen Sie bis zum Schule.', 'bis zur Schule'],
    ['Gehen Sie bis zur Café Brückenkante.', 'bis zum Café Brückenkante'],
  ],
  pass: [
    ['Gehen Sie an der Markt vorbei.', 'am Markt vorbei'],
    ['Gehen Sie an dem Schule vorbei.', 'an der Schule vorbei'],
    ['Gehen Sie an der Café Brückenkante vorbei.', 'am Café Brückenkante vorbei'],
  ],
};

for (const [kind, cases] of Object.entries(articleCases)) {
  test(`wrong article hint for ${kind} names the correct phrase in every gender`, () => {
    for (const [text, expected] of cases) {
      const result = germanLanguagePack.parse(text, riversideGridTown);

      assert.equal(result.success, true, text);
      assert.deepEqual(result.diagnostics.map(({ code }) => code), ['WRONG_ARTICLE_OR_CASE'], text);
      assert.ok(result.diagnostics[0].message.includes(`“${expected}”`), result.diagnostics[0].message);
    }
  });
}

test('correct article produces no grammar hint', () => {
  for (const text of [
    'Biegen Sie an der Schule links ab.',
    'Gehen Sie bis zum Bahnhof.',
    'Gehen Sie am Markt vorbei.',
  ]) {
    assert.deepEqual(germanLanguagePack.parse(text, riversideGridTown).diagnostics, [], text);
  }
});

test('typo suggestions cover the newly accepted words', () => {
  for (const [text, suggestion] of [
    ['Gehen Sie weitr geradeaus.', 'Gehen Sie geradeaus.'],
    ['Nehmen Sie die zweiti Straße links.', 'Nehmen Sie die zweite Straße links.'],
    ['Nehmen Sie die dritti Straße rechts.', 'Nehmen Sie die dritte Straße rechts.'],
  ]) {
    const result = germanLanguagePack.parse(text, riversideGridTown);

    assert.equal(result.diagnostics[0].code, 'TYPO_SUGGESTION', text);
    assert.equal(result.diagnostics[0].suggestion, suggestion, text);
  }
});

test('shared one-edit neighbours resolve to the only correction that parses', () => {
  // "weite" is one edit from both "weiter" and "zweite"; the rest of the clause decides which one parses.
  assert.equal(
    germanLanguagePack.parse('Gehen Sie weite geradeaus.', riversideGridTown).diagnostics[0].suggestion,
    'Gehen Sie geradeaus.',
  );
  assert.equal(
    germanLanguagePack.parse('Nehmen Sie die weite Straße links.', riversideGridTown).diagnostics[0].suggestion,
    'Nehmen Sie die zweite Straße links.',
  );
});
