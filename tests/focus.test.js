import { test } from 'node:test';
import assert from 'node:assert/strict';
import { focusTaskStart } from '../src/ui/focus.js';

function focusable(name, log) {
  return { focus() { log.push(name); } };
}

test('focuses the first gap control', () => {
  const log = [];
  const slot = focusable('slot', log);
  const gaps = { querySelector: (selector) => selector === '.gap-slot' ? slot : null };

  assert.equal(focusTaskStart({ gaps }), slot);
  assert.deepEqual(log, ['slot']);
});

test('returns null when there is no gap control', () => {
  assert.equal(focusTaskStart({}), null);
});
