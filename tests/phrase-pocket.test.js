import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import { getPocketPhrases, insertPhrase } from '../src/ui/phrase-pocket.js';

test('pocket phrases are complete, route-neutral instructions recognized by the language pack', () => {
  const phrases = getPocketPhrases(germanLanguagePack, riversideGridTown);
  const instructions = phrases.map((phrase) => {
    const parsed = germanLanguagePack.parse(phrase, riversideGridTown);
    assert.equal(parsed.success, true, phrase);
    assert.equal(parsed.instructions.length, 1, phrase);
    return parsed.instructions[0];
  });
  assert.deepEqual(instructions, [
    { type: 'STRAIGHT' },
    { type: 'TURN', turn: 'left' },
    { type: 'TURN', turn: 'right' },
    { type: 'TURN', turn: 'around' },
    { type: 'UNTIL', target: 'junction' },
    { type: 'CROSS', kind: 'street' },
    { type: 'CROSS', kind: 'bridge' },
    { type: 'ALONG', feature: 'river' },
  ]);
  assert.equal(germanLanguagePack.parse(phrases.join(' '), riversideGridTown).success, true);
});

test('phrase insertion preserves text outside the selection and returns the new caret', () => {
  assert.deepEqual(insertPhrase('', 0, 0, 'Los.'), { text: 'Los.', caret: 4 });
  assert.deepEqual(insertPhrase('Eins. Drei.', 6, 6, 'Zwei.'), {
    text: 'Eins. Zwei. Drei.', caret: 12,
  });
  assert.deepEqual(insertPhrase('Eins. Alt. Drei.', 6, 10, 'Neu.'), {
    text: 'Eins. Neu. Drei.', caret: 10,
  });
  assert.deepEqual(insertPhrase('ab', 1, 1, 'Los.'), { text: 'a Los. b', caret: 7 });
});
