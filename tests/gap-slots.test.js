import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAP_FILLED_CLASS, fitSelectWidth, splitSentenceEnd, syncFilledState } from '../src/ui/gap-slots.js';

function fakeSelect(value) {
  const classes = new Set();
  return {
    value,
    classes,
    classList: {
      toggle(name, force) {
        if (force) classes.add(name);
        else classes.delete(name);
      },
    },
  };
}

test('marks a gap as filled once a phrase is chosen', () => {
  const select = fakeSelect('0');
  syncFilledState(select);
  assert.ok(select.classes.has(GAP_FILLED_CLASS));
});

test('clears the filled mark when the placeholder is selected again', () => {
  const select = fakeSelect('');
  select.classes.add(GAP_FILLED_CLASS);
  syncFilledState(select);
  assert.ok(!select.classes.has(GAP_FILLED_CLASS));
});

test('sizes a slot to its option and follows the choice both ways', () => {
  const select = {
    options: [{ text: 'Choose…' }, { text: 'an der Post' }],
    selectedIndex: 0,
    style: {},
  };
  const measure = (_select, text) => text.length * 10;

  fitSelectWidth(select, measure);
  const placeholder = parseInt(select.style.width, 10);
  assert.match(select.style.width, /^\d+px$/);

  select.selectedIndex = 1;
  fitSelectWidth(select, measure);
  const chosen = parseInt(select.style.width, 10);
  assert.ok(chosen > placeholder, `expected ${chosen}px to exceed ${placeholder}px`);

  select.selectedIndex = 0;
  fitSelectWidth(select, measure);
  assert.equal(parseInt(select.style.width, 10), placeholder);
});

test('moves a shared final dot out of the option labels', () => {
  const { labels, sentenceEnd } = splitSentenceEnd(['Biegen Sie links ab.', 'Biegen Sie rechts ab.']);
  assert.deepEqual(labels, ['Biegen Sie links ab', 'Biegen Sie rechts ab']);
  assert.equal(sentenceEnd, true);
});

test('leaves labels alone when they do not share a final dot', () => {
  const texts = ['links', 'an der Post'];
  const { labels, sentenceEnd } = splitSentenceEnd(texts);
  assert.deepEqual(labels, texts);
  assert.equal(sentenceEnd, false);
});

const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
}

// There is no DOM in the test environment, so the layout contract is asserted on the CSS itself.
test('direction gaps flow inline instead of stacking as rows', () => {
  const gap = rule('.gap');
  assert.match(gap, /display:\s*inline/);
  assert.doesNotMatch(gap, /border-top/);
  assert.match(rule('.gap + .gap'), /margin-left/);
});

test('gap selects read as inline slots with a filled state', () => {
  const slot = rule('#gaps select');
  assert.match(slot, /display:\s*inline-block/);
  assert.match(slot, /max-width:\s*100%/);
  assert.match(slot, /border-bottom:\s*1px solid var\(--field\)/);
  assert.match(rule('#gaps select:not(.filled)'), /color:\s*var\(--field\)/);
  assert.match(slot, /font-size:\s*1rem/); // 16 px keeps iOS from zooming on focus.
  assert.doesNotMatch(rule('#gaps select:not(.filled)'), /font-size/);
  assert.match(rule('#gaps select.sentence-end'), /margin-right/);
  assert.match(rule('.sentence-end-group'), /display:\s*inline-block/);
  assert.match(rule('.sentence-end-group'), /white-space:\s*nowrap/);
  assert.match(rule('#gaps select.filled'), /border-color:\s*var\(--teal\)/);
});
