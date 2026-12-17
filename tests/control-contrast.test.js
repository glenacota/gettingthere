import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');

// WCAG 1.4.11 asks for 3:1 between a control's boundary and its adjacent colour.
const CONTROLS = [
  { selector: '.gap-slot', background: '#fffdf7' },
  { selector: 'textarea', background: '#fffdf7' },
  { selector: '.phrase', background: '#fffdf7' },
  { selector: 'button.secondary', background: '#fffdf7' },
  { selector: '.language-trigger', background: '#fffdf7' },
];

function relativeLuminance(color) {
  const channels = color.slice(1).match(/../g).map((hex) => parseInt(hex, 16) / 255);
  const [r, g, b] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(first, second) {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function borderColor(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(rule, `Missing CSS rule for ${selector}`);
  const color = rule[1].match(/border(?:-color)?:[^;]*?(#[0-9a-fA-F]{6}|var\(--[\w-]+\))/);
  assert.ok(color, `Missing border colour for ${selector}`);
  if (!color[1].startsWith('var(')) return color[1];
  const token = color[1].match(/--([\w-]+)/)[1];
  const value = css.match(new RegExp(`--${token}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(value, `Unknown palette token ${token} for ${selector}`);
  return value[1];
}

test('interactive control borders meet WCAG non-text contrast', () => {
  for (const { selector, background } of CONTROLS) {
    const ratio = contrastRatio(borderColor(selector), background);
    assert.ok(ratio >= 3, `${selector} border contrast is ${ratio.toFixed(2)}:1, expected at least 3:1`);
  }
});
