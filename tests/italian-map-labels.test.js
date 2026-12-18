import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanMapLabels } from '../src/languages/de/map-labels.js';
import { italianMapLabels } from '../src/languages/it/map-labels.js';

const GROUPS = ['streets', 'landmarks', 'signs'];

test('Italian map labels cover exactly the German keys', () => {
  assert.deepEqual(Object.keys(italianMapLabels).sort(), Object.keys(germanMapLabels).sort());
  for (const group of GROUPS) {
    assert.deepEqual(
      Object.keys(italianMapLabels[group]).sort(),
      Object.keys(germanMapLabels[group]).sort(),
      group,
    );
  }
});

test('every Italian map label is a non-blank string', () => {
  for (const group of GROUPS) {
    for (const [key, value] of Object.entries(italianMapLabels[group])) {
      assert.equal(typeof value, 'string', `${group}.${key}`);
      assert.ok(value.trim(), `${group}.${key} is blank`);
    }
  }
});

test('landmark kind labels stay unique after lowercasing', () => {
  const labels = Object.values(italianMapLabels.landmarks).map((label) => label.toLowerCase());
  assert.equal(new Set(labels).size, labels.length);
});

test('Italian fire station is a feminine singular so its article agrees', () => {
  assert.equal(italianMapLabels.landmarks.fire_station, 'Caserma');
});
