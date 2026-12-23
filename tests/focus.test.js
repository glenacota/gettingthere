import { test } from 'node:test';
import assert from 'node:assert/strict';
import { focusTaskStart } from '../src/ui/focus.js';

function focusable(name, log) {
  return { focus(options) { log.push({ name, options }); } };
}

test('focuses the first gap control', () => {
  const log = [];
  const slot = focusable('slot', log);
  const gaps = { querySelector: (selector) => selector === '.gap-slot' ? slot : null };

  assert.equal(focusTaskStart({ gaps }), slot);
  assert.equal(log.length, 1);
  assert.equal(log[0].name, 'slot');
});

test('returns null when there is no gap control', () => {
  assert.equal(focusTaskStart({}), null);
});

test('with a sticky map, focuses without scrolling and brings the question below the map', () => {
  const log = [];
  const slot = focusable('slot', log);
  const scrolls = [];
  const traveler = { style: {}, scrollIntoView(options) { scrolls.push(options); } };
  const task = { closest: (selector) => selector === '.traveler' ? traveler : null };
  const gaps = { querySelector: () => slot };

  focusTaskStart({ gaps, task }, { stickyTop: 260 });

  assert.deepEqual(log[0].options, { preventScroll: true });
  assert.equal(traveler.style.scrollMarginTop, `${260 + 8}px`);
  assert.deepEqual(scrolls, [{ block: 'start' }]);
});

test('without a sticky map, focus scrolls as usual and the page is left alone', () => {
  const log = [];
  const scrolls = [];
  const traveler = { style: {}, scrollIntoView(options) { scrolls.push(options); } };
  const task = { closest: () => traveler };
  const gaps = { querySelector: () => focusable('slot', log) };

  focusTaskStart({ gaps, task });

  assert.deepEqual(log[0].options, { preventScroll: false });
  assert.deepEqual(scrolls, []);
});
