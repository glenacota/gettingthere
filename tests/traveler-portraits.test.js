import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seededRandom } from '../src/core/gameplay.js';
import { TRAVELER_PORTRAITS, pickTravelerPortrait } from '../src/ui/traveler-portraits.js';

const REQUESTED_NAMES = [
  'Original', 'Amara', 'Jonas', 'Mei', 'Harjit', 'Yaa', 'Lina', 'Harold', 'Priya', 'Kwame',
  'Rosa', 'Kenji', 'Fiona', 'Tariq', 'Ingrid', 'Zoe', 'Marek', 'Iris', 'Leilani', 'Xyl', 'Nova',
];

test('portrait pool holds exactly the requested travelers in order', () => {
  assert.deepEqual(TRAVELER_PORTRAITS.map(({ name }) => name), REQUESTED_NAMES);
});

test('portrait names and drawings are unique', () => {
  assert.equal(new Set(TRAVELER_PORTRAITS.map(({ name }) => name)).size, TRAVELER_PORTRAITS.length);
  assert.equal(new Set(TRAVELER_PORTRAITS.map(({ markup }) => markup)).size, TRAVELER_PORTRAITS.length);
});

test('every portrait is bare inner markup for the shared canvas', () => {
  for (const { name, markup } of TRAVELER_PORTRAITS) {
    assert.ok(markup.trim().length > 0, name);
    assert.match(markup, /<(path|circle|ellipse|g)\b/, name);
    assert.doesNotMatch(markup, /<svg|<script|<style/i, name);
    const count = (pattern) => (markup.match(pattern) ?? []).length;
    assert.equal(count(/<g\b/g), count(/<\/g>/g), name);
  }
});

test('picking maps the whole random range onto the pool', () => {
  assert.equal(pickTravelerPortrait(() => 0).name, 'Original');
  assert.equal(pickTravelerPortrait(() => 0.5).name, 'Rosa');
  assert.equal(pickTravelerPortrait(() => 0.999999).name, 'Nova');
});

test('every portrait exposes the clothes colour drawn on its torso', () => {
  for (const { name, markup, clothes } of TRAVELER_PORTRAITS) {
    assert.match(clothes, /^#[0-9a-f]{6}$/, name);
    assert.ok(markup.includes(clothes), `${name} clothes colour is not drawn`);
  }
});

test('a seeded stream picks deterministically and stays inside the pool', () => {
  const sequence = (seed) => {
    const random = seededRandom(seed);
    return Array.from({ length: 15 }, () => pickTravelerPortrait(random).name);
  };
  const picks = sequence('getting-there');
  assert.deepEqual(picks, sequence('getting-there'));
  for (const name of picks) assert.ok(REQUESTED_NAMES.includes(name), name);
});
