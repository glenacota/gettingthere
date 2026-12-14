import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`));
  assert.ok(match, `Missing CSS rule for ${selector}`);
  return match[1];
}

test('the loading task balloon has no border or shadow', () => {
  assert.doesNotMatch(rule('.task'), /border(?:-width|-color|-style)?:/);
  assert.doesNotMatch(rule('.task'), /box-shadow:/);
});

test('the task balloon has a fixed white background and no border', () => {
  assert.match(rule('.task'), /background:\s*#fff;/);
  assert.doesNotMatch(rule('.task-loaded'), /border(?:-width|-color|-style)?:/);
});

test('a loaded task balloon lifts off the page with a soft shadow', () => {
  assert.match(rule('.task-loaded'), /box-shadow:[^;]*var\(--shadow\)/);
});

test('the task balloon hugs its text instead of stretching', () => {
  assert.match(rule('.task-band .task'), /flex: 0 1 auto/);
});
