import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTaskPool, evaluateDirections } from '../src/core/gameplay.js';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const germanPool = createTaskPool(riversideGridTown, germanLanguagePack);
const allTasks = germanPool.flatMap((pair) => pair.tasks);

test('model routes name a passed street landmark with a side instead of STRAIGHT', () => {
  const passing = allTasks.filter((task) => task.instructions.some((step) => step.type === 'PASS'));
  assert.ok(passing.length > 0, 'expected at least one task that passes a landmark');
  for (const task of passing) {
    for (const step of task.instructions.filter((item) => item.type === 'PASS')) {
      assert.ok(step.side === 'left' || step.side === 'right');
      assert.notEqual(step.landmark, task.destination.id);
    }
  }
});

test('model answers are shown composed where a pass-by is followed by a turn', () => {
  const composed = allTasks.filter((task) => /vorbei sind, und biegen Sie dann/.test(task.text));
  assert.ok(composed.length > 0, 'expected at least one composed model answer');
  for (const task of composed) {
    assert.equal(evaluateDirections(riversideGridTown, germanLanguagePack, task, task.text).points, 2);
  }
});

test('model routes never use DESTINATION_IS', () => {
  assert.ok(allTasks.every((task) => task.instructions.every((step) => step.type !== 'DESTINATION_IS')));
});

test('an answer that ends with DESTINATION_IS does not reach the destination and scores 0', () => {
  const task = allTasks[0];
  const result = evaluateDirections(
    riversideGridTown,
    germanLanguagePack,
    task,
    'Ihr Ziel liegt vor Ihnen.',
  );
  assert.equal(result.points, 0);
});
