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
  assert.match(block, /\.map-shell\s*\{[^}]*height:\s*clamp\(200px,\s*36dvh,\s*460px\)/);
});

test('portrait map stays above the conversation so open gap menus do not hide it', () => {
  const block = mediaBlock('(max-width: 1024px) and (orientation: portrait)');
  assert.match(block, /\.map-column\s*\{[^}]*z-index:\s*5/);
});

test('short landscape hides the footer so the map gets the height', () => {
  const block = mediaBlock('(orientation: landscape) and (max-height: 520px)');
  assert.match(block, /\.game-footer\s*\{[^}]*display:\s*none/);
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

test('phone text stays at or above 12 px', () => {
  const block = mediaBlock('(max-width: 800px), (orientation: landscape) and (max-height: 520px)');
  for (const selector of ['.task-chip', '.turn-label', '.map-figure figcaption', '.language-option-text small']) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(block, new RegExp(`${escaped}\\s*(?:,[^{}]*)?\\{[^}]*font-size:\\s*\\.75rem`), `${selector} is below 12 px`);
  }
});

test('coarse pointers get 44 px touch targets', () => {
  const block = mediaBlock('(pointer: coarse)');
  const targets = [
    '.language-trigger',
    '.gap-slot',
    '.gap-menu button',
    '.map-edge',
    '.composer-footer button',
    '.map-tools .map-zoom',
    '.map-help summary',
    '.footer-support',
    '.footer-credit a',
  ];
  for (const target of targets) {
    assert.ok(block.includes(target), `missing touch target for ${target}`);
  }
  assert.match(block, /min-height:\s*44px/);
  // Desktop stays compact: no 44 px floor outside the coarse-pointer block.
  assert.doesNotMatch(css.replace(block, ''), /min-height:\s*44px/);
});

test('gap bubbles use 16 px text so the chat stays readable on phones', () => {
  assert.match(css, /\.gap-bubble\s*\{[^}]*font-size:\s*1rem/);
});

test('touch gestures do not select or call out map content', () => {
  assert.match(css, /\.map-scroll-region\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent/);
  assert.match(css, /\.map-scroll-region\s*\{[^}]*-webkit-user-select:\s*none/);
  assert.match(css, /#town-map\s*\{[^}]*-webkit-touch-callout:\s*none/);
});

test('the old single 800px breakpoint no longer drives the layout', () => {
  assert.doesNotMatch(css, /@media \(max-width: 800px\) \{/);
});
