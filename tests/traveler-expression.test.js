import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPRESSIONS, expressionMarkup, skinToneOf, TRAVELER_PORTRAITS } from '../src/ui/traveler-portraits.js';

test('the traveler has a smile and a skeptical face', () => {
  assert.deepEqual([...EXPRESSIONS], ['smile', 'skeptical']);
});

test('every expression is tagged with its name and paints over the mouth with the skin tone', () => {
  const base = TRAVELER_PORTRAITS[1].markup;
  const skin = skinToneOf(base);
  for (const expression of EXPRESSIONS) {
    const markup = expressionMarkup(expression, base);
    assert.match(markup, new RegExp(`data-expression="${expression}"`));
    assert.ok(markup.includes(`fill="${skin}"`), `${expression} patches with the skin tone`);
  }
});

test('the skeptical face adds a raised brow that the smile does not', () => {
  const base = TRAVELER_PORTRAITS[0].markup;
  assert.match(expressionMarkup('skeptical', base), /M18\.5 18\.6/);
  assert.doesNotMatch(expressionMarkup('smile', base), /M18\.5 18\.6/);
});

test('every portrait has a readable skin tone for its patches', () => {
  for (const portrait of TRAVELER_PORTRAITS) {
    assert.match(skinToneOf(portrait.markup), /^#[0-9a-fA-F]{3,6}$/);
  }
});

test('an unknown expression is refused rather than drawn blank', () => {
  assert.throws(() => expressionMarkup('angry', TRAVELER_PORTRAITS[0].markup), RangeError);
  assert.throws(() => expressionMarkup('constructor', TRAVELER_PORTRAITS[0].markup), RangeError);
});
