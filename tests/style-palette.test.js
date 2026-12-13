import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
const tokenBlock = css.match(/:root\s*\{([^}]*)\}/)[1];
const tokens = new Set([...tokenBlock.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6,8})/g)].map((match) => match[2].toLowerCase()));

// Map art (paper, ink, landmark gold) is drawn on the canvas, not styled in CSS.
const MAP_ART = new Set(['#dcebcf', '#48565a', '#c18b38']);

test('every hard-coded colour in style.css is a palette token or map art', () => {
  const body = css.replace(tokenBlock, '');
  const literals = [...body.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((match) => match[0].toLowerCase());
  const stray = literals.filter((hex) => !tokens.has(hex) && !MAP_ART.has(hex) && hex !== '#fff');
  assert.deepEqual(stray, [], `Colours outside the palette: ${stray.join(', ')}`);
});

test('the palette keeps the teal primary and warm page background', () => {
  assert.ok(tokens.has('#1f7a77'), 'primary teal token missing');
  assert.ok(tokens.has('#f3efe4'), 'page background token missing');
});
