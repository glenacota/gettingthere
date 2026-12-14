import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');

function marker(id) {
  const match = html.match(new RegExp(`<svg id="${id}"[\\s\\S]*?</svg>`));
  assert.ok(match, `expected a marker with id "${id}"`);
  return match[0];
}

test('both task markers carry two decorative ping halos', () => {
  for (const id of ['map-start-marker', 'map-destination-marker']) {
    const svg = marker(id);
    assert.equal((svg.match(/class="map-marker-halo"/g) ?? []).length, 2, `${id} needs two halos`);
    assert.match(svg, /aria-hidden="true"/, `${id} must stay out of the accessibility tree`);
  }
});

test('halo colours come from the start and destination palette tokens', () => {
  assert.match(css, /#map-start-marker \.map-marker-halo \{[^}]*stroke: var\(--blue\)/);
  assert.match(css, /#map-destination-marker \.map-marker-halo \{[^}]*stroke: var\(--orange-d\)/);
});

test('motion stops under reduced motion', () => {
  const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/);
  assert.ok(block, 'expected a reduced-motion block');
  assert.match(block[1], /\.map-marker-halo \{[^}]*animation: none/);
  assert.match(block[1], /#map-start-marker path \{[^}]*animation: none/);
  assert.match(block[1], /\.task-spinner \{[^}]*animation: none/);
});
