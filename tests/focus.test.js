import { test } from 'node:test';
import assert from 'node:assert/strict';
import { focusTaskStart } from '../src/ui/focus.js';

function focusable(name, log) {
  return { focus() { log.push(name); } };
}

test('focuses the first gap control when the gap stage renders one', () => {
  const log = [];
  const slot = focusable('slot', log);
  const directions = focusable('directions', log);
  const gaps = { querySelector: (selector) => selector === '.gap-slot' ? slot : null };

  assert.equal(focusTaskStart({ gaps, directions }), slot);
  assert.deepEqual(log, ['slot']);
});

test('falls back to the writing field when there are no gaps', () => {
  const log = [];
  const directions = focusable('directions', log);
  const gaps = { querySelector: () => null };

  assert.equal(focusTaskStart({ gaps, directions }), directions);
  assert.deepEqual(log, ['directions']);
});

test('does nothing when neither target exists', () => {
  assert.equal(focusTaskStart({}), null);
});
