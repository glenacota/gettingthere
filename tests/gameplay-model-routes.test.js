import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTaskPool, evaluateDirections } from '../src/core/gameplay.js';
import { createTownIndex } from '../src/core/town-index.js';
import { shortestWalkDistance } from '../src/core/routing.js';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const germanPool = createTaskPool(riversideGridTown, germanLanguagePack);
const allTasks = germanPool.flatMap((pair) => pair.tasks);
const townIndex = createTownIndex(riversideGridTown);

test('model routes are never a detour from the shortest walk', () => {
  for (const task of allTasks) {
    const shortest = shortestWalkDistance(townIndex, task.start.anchor, task.destination.anchor);
    // Same 1.25 threshold as createTaskPool: a quarter longer is no longer the obvious way.
    assert.ok(
      task.route.distance <= 1.25 * shortest + 1e-9,
      `${task.start.id}>${task.destination.id}: ${task.route.distance} vs ${shortest}`,
    );
  }
});

test('model routes keep at most one passing row per task', () => {
  for (const task of allTasks) {
    const passes = task.instructions.filter((step) => step.type === 'PASS');
    assert.ok(passes.length <= 1, `${task.start.id}>${task.destination.id} has ${passes.length} passes`);
  }
});

test('model routes never repeat a STRAIGHT row', () => {
  for (const task of allTasks) {
    for (let index = 1; index < task.instructions.length; index += 1) {
      const previous = task.instructions[index - 1];
      const current = task.instructions[index];
      assert.ok(
        !(previous.type === 'STRAIGHT' && current.type === 'STRAIGHT'),
        `${task.start.id}>${task.destination.id} repeats STRAIGHT`,
      );
    }
  }
});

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
