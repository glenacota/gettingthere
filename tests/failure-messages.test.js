import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FAILURE_REASONS } from '../src/core/failure-reasons.js';
import { FAILURE_MESSAGES, failureMessage } from '../src/ui/failure-messages.js';

test('every simulation failure reason has a learner-facing message', () => {
  for (const reason of Object.values(FAILURE_REASONS)) {
    assert.ok(FAILURE_MESSAGES[reason], `${reason} has no message`);
    assert.notEqual(failureMessage(reason), `The route cannot continue (${reason}).`);
  }
});

test('an unknown reason still produces readable text', () => {
  assert.equal(failureMessage('not_a_real_reason'), 'The route cannot continue (not_a_real_reason).');
});
