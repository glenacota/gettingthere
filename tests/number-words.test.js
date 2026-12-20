import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createNumberWords } from '../src/languages/shared/number-words.js';

const german = createNumberWords({
  ordinals: ['erste', 'zweite'],
  cardinals: ['zwei', 'drei'],
  ordinalDigits: (n) => `${n}.`,
  ordinalDigitPattern: /^(\d+)\.$/,
});

const italian = createNumberWords({
  ordinals: ['prima', 'seconda'],
  alternateOrdinals: ['primo', 'secondo'],
  cardinals: ['due', 'tre'],
  ordinalDigits: (n) => `${n}ª`,
  ordinalDigitPattern: /^(\d+)(?:ª|a|°)$/,
});

test('ordinals use words inside the list and digits beyond it', () => {
  assert.equal(german.ordinalText(2), 'zweite');
  assert.equal(german.ordinalText(3), '3.');
  assert.equal(italian.ordinalText(2), 'seconda');
  assert.equal(italian.ordinalText(3), '3ª');
});

test('ordinals parse every word list and the digit form', () => {
  assert.equal(italian.ordinalValue('seconda'), 2);
  assert.equal(italian.ordinalValue('secondo'), 2);
  assert.equal(italian.ordinalValue('3ª'), 3);
  assert.equal(italian.ordinalValue('nope'), null);
});

test('cardinals start at two and reject counts below two', () => {
  assert.equal(german.cardinalText(2), 'zwei');
  assert.equal(german.cardinalText(4), '4');
  assert.equal(german.cardinalValue('drei'), 3);
  assert.equal(german.cardinalValue('4'), 4);
  assert.throws(() => german.cardinalText(1), RangeError);
  assert.throws(() => german.cardinalText(0), RangeError);
});
