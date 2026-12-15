import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextOptionIndex } from '../src/ui/language-switcher.js';

test('arrow keys move through the language list and wrap', () => {
  assert.equal(nextOptionIndex(-1, 'ArrowDown', 2), 0);
  assert.equal(nextOptionIndex(0, 'ArrowDown', 2), 1);
  assert.equal(nextOptionIndex(1, 'ArrowDown', 2), 0);
  assert.equal(nextOptionIndex(-1, 'ArrowUp', 2), 1);
  assert.equal(nextOptionIndex(0, 'ArrowUp', 2), 1);
  assert.equal(nextOptionIndex(1, 'ArrowUp', 2), 0);
});

test('Home and End jump to the list edges', () => {
  assert.equal(nextOptionIndex(1, 'Home', 2), 0);
  assert.equal(nextOptionIndex(0, 'End', 2), 1);
});

test('other keys and an empty list have no target', () => {
  assert.equal(nextOptionIndex(0, 'Enter', 2), null);
  assert.equal(nextOptionIndex(0, 'a', 2), null);
  assert.equal(nextOptionIndex(0, 'ArrowDown', 0), null);
});
