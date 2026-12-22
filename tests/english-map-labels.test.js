import { test } from 'node:test';
import assert from 'node:assert/strict';
import { englishMapLabels } from '../src/languages/en/map-labels.js';
import { germanMapLabels } from '../src/languages/de/map-labels.js';

const values = (group) => Object.values(group);

test('English labels have the same keys as German', () => {
  for (const group of ['streets', 'landmarks', 'signs']) {
    assert.deepEqual(Object.keys(englishMapLabels[group]).sort(), Object.keys(germanMapLabels[group]).sort(), group);
  }
});

test('no English label is blank', () => {
  for (const group of ['streets', 'landmarks', 'signs']) {
    assert.ok(values(englishMapLabels[group]).every((label) => label.trim().length > 0), group);
  }
});

test('English kind labels and street names are unique once lowercased', () => {
  for (const group of ['streets', 'landmarks']) {
    const lowered = values(englishMapLabels[group]).map((label) => label.toLowerCase());
    assert.equal(new Set(lowered).size, lowered.length, group);
  }
});
