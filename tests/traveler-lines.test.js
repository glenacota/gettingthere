import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanTravelerLines } from '../src/languages/de/traveler-lines.js';
import { italianTravelerLines } from '../src/languages/it/traveler-lines.js';
import { LANGUAGE_CODES, LANGUAGES } from '../src/languages/index.js';

const KEYS = ['blocked', 'longer', 'simplest', 'stopped', 'unparsed'];

test('every language gives the traveler all five reactions, none empty', () => {
  for (const lines of [germanTravelerLines, italianTravelerLines]) {
    assert.deepEqual(Object.keys(lines).sort(), KEYS);
    for (const key of KEYS) assert.ok(lines[key].trim().length > 0, `${key} is not empty`);
  }
});

test('each registered language carries its own traveler lines', () => {
  for (const code of LANGUAGE_CODES) {
    assert.deepEqual(Object.keys(LANGUAGES[code].travelerLines).sort(), KEYS, code);
  }
  assert.equal(LANGUAGES.de.travelerLines, germanTravelerLines);
  assert.equal(LANGUAGES.it.travelerLines, italianTravelerLines);
});
