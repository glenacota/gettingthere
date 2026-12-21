import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loseOutcome, resultView, stepsFor, unparsedMessages } from '../src/ui/result-view.js';
import { FAILURE_REASONS } from '../src/core/failure-reasons.js';
import { germanTravelerLines as LINES } from '../src/languages/de/traveler-lines.js';

const SIMPLEST = { turns: 2, distance: 3.04 };

test('a simplest-route win is a smile, worth two points and shows the route figures', () => {
  const view = resultView({ kind: 'win', points: 2, turns: 2, distance: 3.04, simplest: SIMPLEST }, LINES);
  assert.equal(view.tone, 'win');
  assert.equal(view.expression, 'smile');
  assert.deepEqual(view.badge, { text: '+2 points', tone: 'full' });
  assert.deepEqual(view.chips, [
    { label: 'Turns', value: '2 (simplest 2)' },
    { label: 'Distance', value: '3 (simplest 3)' },
  ]);
  assert.equal(view.line, LINES.simplest);
});

test('a longer win is also a smile, worth one point, and points at the quicker route', () => {
  const view = resultView({ kind: 'win', points: 1, turns: 4, distance: 5.26, simplest: SIMPLEST }, LINES);
  assert.equal(view.expression, 'smile');
  assert.deepEqual(view.badge, { text: '+1 point', tone: 'half' });
  assert.equal(view.line, LINES.longer);
  assert.equal(view.chips[1].value, '5.3 (simplest 3)');
});

test('a win rejects point values other than one or two', () => {
  assert.throws(() => resultView({ kind: 'win', points: 0, turns: 1, distance: 1, simplest: SIMPLEST }, LINES), RangeError);
  assert.throws(() => resultView({ kind: 'win', points: 3, turns: 1, distance: 1, simplest: SIMPLEST }, LINES), RangeError);
});

test('a route that stops short is a skeptical face and names the location', () => {
  const steps = [
    { status: 'ok', text: 'Gehen Sie geradeaus.', note: '' },
    { status: 'ok', text: 'Biegen Sie links ab.', note: '' },
  ];
  const view = resultView({ kind: 'stopped', location: 'the bakery', failedAt: null, steps }, LINES);
  assert.equal(view.tone, 'lose');
  assert.equal(view.expression, 'skeptical');
  assert.deepEqual(view.badge, { text: '0 points', tone: 'none' });
  assert.equal(view.title, 'Not there yet');
  assert.match(view.body, /the bakery/);
  assert.equal(view.line, LINES.stopped);
  assert.equal(view.steps.length, 2);
});

test('a blocked route names the failing instruction', () => {
  const steps = [
    { status: 'ok', text: 'Gehen Sie geradeaus.', note: '' },
    { status: 'bad', text: 'Biegen Sie links ab.', note: 'There is no road there.' },
    { status: 'skipped', text: 'Gehen Sie zur Bäckerei.', note: '' },
  ];
  const view = resultView({ kind: 'blocked', location: 'the square', failedAt: 1, steps }, LINES);
  assert.equal(view.title, 'Instruction 2 cannot be followed');
  assert.match(view.body, /the square/);
  assert.equal(view.line, LINES.blocked);
});

test('unrecognised directions get a question mark, no walk and the same skeptical face', () => {
  const view = resultView({ kind: 'unparsed', messages: ['“Geh”: Unknown verb.'] }, LINES);
  assert.equal(view.icon, '?');
  assert.equal(view.badge.text, 'No walk yet');
  assert.equal(view.expression, 'skeptical');
  assert.equal(view.line, LINES.unparsed);
});

test('the traveler lines come from the language passed in, not from English', () => {
  const italian = { simplest: 'S', longer: 'L', stopped: 'P', blocked: 'B', unparsed: 'U' };
  const view = resultView({ kind: 'unparsed', messages: [] }, italian);
  assert.equal(view.line, 'U');
});

test('a view without a language is refused', () => {
  assert.throws(() => resultView({ kind: 'unparsed', messages: [] }), TypeError);
});

test('an unknown outcome kind or step status is refused', () => {
  assert.throws(() => resultView({ kind: 'mystery' }, LINES), TypeError);
  assert.throws(() => resultView({
    kind: 'stopped', location: 'x', failedAt: null, steps: [{ status: 'maybe', text: 'x', note: '' }],
  }, LINES), RangeError);
});

const renderInstruction = (instruction) => `words for ${instruction.id}`;

test('steps mark the failing instruction with its reason and skip everything after it', () => {
  const steps = stepsFor({
    simulation: { failedAt: 1, reason: FAILURE_REASONS.NO_EXIT, status: 'blocked' },
    parsed: { instructions: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
  }, renderInstruction);
  assert.deepEqual(steps.map(({ status }) => status), ['ok', 'bad', 'skipped']);
  assert.equal(steps[1].text, 'words for b');
  assert.match(steps[1].note, /no street ahead/i);
  assert.equal(steps[0].note, '');
});

test('a walk that stops short has no failing instruction, so every step counts as followed', () => {
  const steps = stepsFor({
    simulation: { failedAt: null, reason: FAILURE_REASONS.DESTINATION_NOT_REACHED, status: 'stopped_short' },
    parsed: { instructions: [{ id: 'a' }, { id: 'b' }] },
  }, renderInstruction);
  assert.deepEqual(steps.map(({ status }) => status), ['ok', 'ok']);
});

test('a lose outcome carries the stop location and the step list', () => {
  const outcome = loseOutcome({
    simulation: { failedAt: 0, reason: FAILURE_REASONS.NO_EXIT, status: 'blocked', state: { location: {} } },
    parsed: { instructions: [{ id: 'a' }] },
  }, { renderInstruction, stopLocation: 'the bakery' });
  assert.equal(outcome.kind, 'blocked');
  assert.equal(outcome.location, 'the bakery');
  assert.equal(outcome.steps[0].status, 'bad');
});

test('a blocked walk with no failing instruction does not blame instruction 1', () => {
  const view = resultView({ kind: 'blocked', location: 'x', failedAt: null, steps: [] }, LINES);
  assert.equal(view.title, 'The directions cannot be followed');
});

test('unparsed messages keep the offending clause when there is one', () => {
  assert.deepEqual(unparsedMessages({
    diagnostics: [{ clause: 'Geh', message: 'Unknown verb.' }, { message: 'Try again.' }],
  }), ['“Geh”: Unknown verb.', 'Try again.']);
});
