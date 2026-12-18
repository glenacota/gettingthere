import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FAILURE_MESSAGES, failureMessage } from '../src/ui/failure-messages.js';

// The reasons come from the simulation source, so a new reason cannot ship without a message.
// Read from source because the simulation does not export its reason list.
const SIMULATION_SOURCE = readFileSync(new URL('../src/core/simulation.js', import.meta.url), 'utf8');
const NOT_FAILURES = new Set(['stopped_short']);

function reasonsInSimulation() {
  const reasons = new Set();
  for (const [, reason] of SIMULATION_SOURCE.matchAll(/(?:return|fail\(|failure = )\s*'([a-z]+_[a-z_]+)'/g)) {
    if (!NOT_FAILURES.has(reason)) reasons.add(reason);
  }
  return [...reasons].sort();
}

test('every simulation failure reason has a learner-facing message', () => {
  const reasons = reasonsInSimulation();
  assert.ok(reasons.includes('wrong_side'));
  assert.ok(reasons.includes('no_river_ahead'));
  for (const reason of reasons) {
    assert.ok(FAILURE_MESSAGES[reason], `${reason} has no message`);
    assert.notEqual(failureMessage(reason), `The route cannot continue (${reason}).`);
  }
});
