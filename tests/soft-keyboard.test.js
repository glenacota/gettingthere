import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEYBOARD_MIN_HEIGHT, trackSoftKeyboard } from '../src/ui/soft-keyboard.js';

test('the keyboard is open only after the visual viewport shrinks from its focused height', () => {
  const visualViewport = { height: 629 };
  const keyboard = trackSoftKeyboard({ visualViewport });
  assert.equal(keyboard.isOpen(), false); // Nothing focused yet.

  keyboard.focus();
  visualViewport.height = 600; // Browser chrome hiding is smaller than a keyboard.
  assert.equal(keyboard.isOpen(), false);
  visualViewport.height = 629 - KEYBOARD_MIN_HEIGHT; // Exactly the threshold.
  assert.equal(keyboard.isOpen(), true);
  visualViewport.height = 629; // Keyboard closed again.
  assert.equal(keyboard.isOpen(), false);

  keyboard.blur();
  visualViewport.height = 300;
  assert.equal(keyboard.isOpen(), false);
});

test('without a visual viewport there is no keyboard detection', () => {
  const keyboard = trackSoftKeyboard({});
  keyboard.focus();
  assert.equal(keyboard.isOpen(), false);
});
