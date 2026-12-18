import { createTownIndex } from '../src/core/town-index.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTaskPool } from '../src/core/gameplay.js';
import { classifyRoute, routeOverlay } from '../src/core/route-feedback.js';
import { simulateInstructions } from '../src/core/simulation.js';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const traversal = (segmentId, fromPosition, toPosition) => ({ segmentId, fromPosition, toPosition });

test('marks a walk that follows the model route', () => {
  const model = [traversal('a', 0, 1), traversal('b', 0, 0.5)];
  const result = classifyRoute([traversal('a', 0, 1), traversal('b', 0, 0.5)], model);

  assert.deepEqual(result.map(({ onRoute }) => onRoute), [true, true]);
  assert.equal(result[0].traversal.segmentId, 'a');
});

test('marks detours and backtracking as off route', () => {
  const model = [traversal('a', 0, 1), traversal('b', 0, 1)];
  const result = classifyRoute([
    traversal('a', 0, 1),
    traversal('x', 0, 1),
    traversal('a', 1, 0),
    traversal('b', 0, 1),
  ], model);

  assert.deepEqual(result.map(({ onRoute }) => onRoute), [true, false, false, true]);
});

test('requires the model to cover the whole traversal', () => {
  const model = [traversal('a', 0, 0.5)];

  assert.equal(classifyRoute([traversal('a', 0.1, 0.4)], model)[0].onRoute, true);
  assert.equal(classifyRoute([traversal('a', 0.4, 0.7)], model)[0].onRoute, false);
});

test('covers a traversal spread over adjacent model runs', () => {
  const model = [traversal('a', 0, 0.4), traversal('a', 0.4, 1)];

  assert.equal(classifyRoute([traversal('a', 0.2, 0.8)], model)[0].onRoute, true);
});

test('treats travel in the opposite direction as off route', () => {
  const model = [traversal('a', 0, 1)];

  assert.equal(classifyRoute([traversal('a', 1, 0)], model)[0].onRoute, false);
});

test('builds a model-first overlay and keeps the stop point only while blocked', () => {
  const model = [traversal('a', 0, 1)];
  const stop = { type: 'junction', junctionId: 'b' };
  const overlay = routeOverlay([traversal('a', 0, 0.5), traversal('x', 0, 1)], model, { showModel: true, stop });

  assert.deepEqual(overlay.routes.map(({ style }) => style), ['model', 'on-route', 'off-route']);
  assert.equal(overlay.routes[0].traversals, model);
  assert.equal(overlay.stop, stop);
  assert.deepEqual(routeOverlay([traversal('a', 0, 1)], model), {
    routes: [{ traversals: [traversal('a', 0, 1)], style: 'on-route' }],
    stop: null,
  });
});

test('a real task walked from its model text stays entirely on route', () => {
  const [pair] = createTaskPool(riversideGridTown, germanLanguagePack);
  const task = pair.tasks[0];
  const parsed = germanLanguagePack.parse(task.text, riversideGridTown);
  const simulation = simulateInstructions(createTownIndex(riversideGridTown), task.start.anchor, task.destination.id, task.heading, parsed.instructions);
  const overlay = routeOverlay(simulation.traversedSegments, task.route.traversals);

  assert.equal(simulation.success, true);
  assert.ok(overlay.routes.length > 0);
  assert.ok(overlay.routes.every(({ style }) => style === 'on-route'));
  assert.equal(overlay.stop, null);
});
