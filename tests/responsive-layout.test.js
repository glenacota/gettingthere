import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');

function mediaBlock(query) {
  const start = css.indexOf(`@media ${query} {`);
  assert.notEqual(start, -1, `missing @media ${query}`);
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced @media ${query}`);
}

test('portrait phones and tablets stack the workspace', () => {
  const block = mediaBlock('(max-width: 1024px) and (orientation: portrait)');
  assert.match(block, /\.workspace\s*\{[^}]*flex-direction:\s*column/);
  assert.match(block, /\.exchange-column\s*\{[^}]*order:\s*3/);
});

test('portrait layout sizes the map and lets the page scroll', () => {
  const block = mediaBlock('(max-width: 1024px) and (orientation: portrait)');
  assert.match(block, /\.workspace\s*\{[^}]*height:\s*auto/);
  assert.match(block, /\.workspace\s*\{[^}]*min-height:\s*0/);
  assert.doesNotMatch(block, /\.exchange-column\s*\{[^}]*max-height/);
  assert.match(block, /\.map-column\s*\{[^}]*position:\s*sticky/);
  assert.match(block, /\.map-shell\s*\{[^}]*height:\s*clamp\(260px,\s*42dvh,\s*460px\)/);
});

test('phone header stays on one row', () => {
  const block = mediaBlock('(max-width: 800px), (orientation: landscape) and (max-height: 520px)');
  assert.match(block, /\.game-header\s*\{[^}]*flex-wrap:\s*nowrap/);
  assert.match(block, /\.game-header h1\s*\{[^}]*font-size:\s*1\.1rem/);
  assert.doesNotMatch(block, /\.score\s*\{[^}]*display:\s*none/);
});

test('touch scrolling is captured only by the map region', () => {
  const selectors = [];
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/touch-action:\s*none/.test(body)) selectors.push(selector.trim());
  }
  assert.deepEqual(selectors, ['.map-scroll-region']);
});

test('short landscape keeps two columns without a fixed minimum height', () => {
  const block = mediaBlock('(orientation: landscape) and (max-height: 520px)');
  assert.match(block, /\.workspace\s*\{[^}]*display:\s*grid/);
  assert.match(block, /\.workspace\s*\{[^}]*min-height:\s*0/);
  assert.doesNotMatch(block, /min-height:\s*(480|540)px/);
});

test('the old single 800px breakpoint no longer drives the layout', () => {
  assert.doesNotMatch(css, /@media \(max-width: 800px\) \{/);
});
