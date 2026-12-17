import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGapPicks } from '../src/ui/gap-picks.js';

test('starts with every gap empty and no menu open', () => {
  const gaps = createGapPicks(3);
  assert.equal(gaps.remaining, 3);
  assert.equal(gaps.open, -1);
  assert.deepEqual(gaps.values(), [null, null, null]);
});

test('picking fills a gap, closes its menu and counts down', () => {
  const gaps = createGapPicks(2);
  gaps.toggle(0);
  gaps.pick(0, 2);
  assert.equal(gaps.open, -1);
  assert.equal(gaps.at(0), 2);
  assert.equal(gaps.remaining, 1);
  gaps.pick(1, 0);
  assert.equal(gaps.remaining, 0);
  assert.deepEqual(gaps.values(), [2, 0]);
});

test('choice 0 counts as filled', () => {
  const gaps = createGapPicks(1);
  gaps.pick(0, 0);
  assert.equal(gaps.remaining, 0);
});

test('only one menu is open at a time and toggling closes it', () => {
  const gaps = createGapPicks(3);
  assert.equal(gaps.toggle(0), 0);
  assert.equal(gaps.toggle(2), 2);
  assert.equal(gaps.toggle(2), -1);
  gaps.toggle(1);
  assert.equal(gaps.close(), 1);
  assert.equal(gaps.close(), -1);
});

test('picking in a different gap keeps the open menu', () => {
  const gaps = createGapPicks(2);
  gaps.pick(0, 1);
  gaps.toggle(0);
  gaps.pick(1, 1);
  assert.equal(gaps.open, 0);
});

test('only the first unfilled gap and the filled gaps above it are enabled', () => {
  const gaps = createGapPicks(3);
  assert.equal(gaps.enabled(0), true);
  assert.equal(gaps.enabled(1), false);
  assert.equal(gaps.enabled(2), false);
  gaps.pick(0, 1);
  assert.equal(gaps.enabled(1), true);
  assert.equal(gaps.enabled(2), false);
  gaps.pick(1, 0);
  assert.equal(gaps.enabled(2), true);
  assert.equal(gaps.enabled(-1), false);
  assert.equal(gaps.enabled(3), false);
});

test('nextIndex follows the frontier and is -1 once every gap is filled', () => {
  const gaps = createGapPicks(2);
  assert.equal(gaps.nextIndex(), 0);
  gaps.pick(0, 1);
  assert.equal(gaps.nextIndex(), 1);
  gaps.pick(1, 0);
  assert.equal(gaps.nextIndex(), -1);
});

test('picking out of order throws and changes nothing', () => {
  const gaps = createGapPicks(3);
  assert.throws(() => gaps.pick(1, 0), /locked/);
  assert.throws(() => gaps.pick(2, 0), /locked/);
  assert.deepEqual(gaps.values(), [null, null, null]);
  assert.equal(gaps.remaining, 3);
});

test('changing a filled gap keeps the gaps below filled and enabled', () => {
  const gaps = createGapPicks(3);
  gaps.pick(0, 0);
  gaps.pick(1, 0);
  gaps.pick(2, 0);
  gaps.pick(0, 2);
  assert.deepEqual(gaps.values(), [2, 0, 0]);
  assert.equal(gaps.enabled(2), true);
  assert.equal(gaps.remaining, 0);
});

test('rejects out-of-range gap indexes and returns copies of the values', () => {
  const gaps = createGapPicks(1);
  assert.throws(() => gaps.pick(1, 0), RangeError);
  assert.throws(() => gaps.pick(-1, 0), RangeError);
  gaps.values()[0] = 5;
  assert.equal(gaps.at(0), null);
});
