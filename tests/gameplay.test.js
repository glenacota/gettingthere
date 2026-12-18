import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseTask, createTaskPool, evaluateDirections, renderGapDirections, seededRandom } from '../src/core/gameplay.js';
import { planRoute } from './support/plan-route.js';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { LANGUAGES } from '../src/languages/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

const pools = Object.entries(LANGUAGES).map(([code, { pack }]) => ({
  code,
  pack,
  pool: createTaskPool(riversideGridTown, pack),
}));
const germanPool = pools.find(({ code }) => code === 'de').pool;

function findTask(startId, destinationId, heading) {
  const pair = germanPool.find((item) => item.startId === startId && item.destinationId === destinationId);
  return pair?.tasks.find((task) => task.heading === heading);
}

for (const { code, pack, pool } of pools) {
  test(`${code}: eligible tasks round-trip their model and have usable gap choices`, () => {
    assert.ok(pool.length > 0);
    for (const pair of pool) {
      for (const task of pair.tasks) {
        assert.ok(task.route.turns >= 1 && task.route.turns <= 2);
        assert.ok(task.instructions.length <= 6);
        assert.equal(evaluateDirections(riversideGridTown, pack, task, task.text).points, 2);
        assert.ok(task.slots.every((slot) => slot.options.length >= 2));
        assert.ok(task.slots.every((slot) => new Set(slot.options.map(({ text }) => text)).size >= 2));
      }
    }
    assert.ok(pool.some((pair) => pair.tasks.some((task) => task.destination.anchor.type === 'segment')));
  });

  test(`${code}: every Riverside landmark can appear as a task start and destination`, () => {
    const starts = new Set(pool.map(({ startId }) => startId));
    const destinations = new Set(pool.map(({ destinationId }) => destinationId));
    for (const { id } of riversideGridTown.landmarks) {
      assert.ok(starts.has(id), `${id} is not a task start`);
      assert.ok(destinations.has(id), `${id} is not a task destination`);
    }
  });

  test(`${code}: seeded selection is repeatable and avoids the preceding pair`, () => {
    function sequence() {
      const random = seededRandom('repeatable');
      let previous = null;
      return Array.from({ length: 5 }, () => {
        const task = chooseTask(pool, random, previous);
        previous = { startId: task.start.id, destinationId: task.destination.id };
        return { ...previous, heading: task.heading, choices: task.gaps.map((gap) => gap.choices.map(({ text }) => text)) };
      });
    }
    const first = sequence();
    assert.deepEqual(first, sequence());
    for (let index = 1; index < first.length; index += 1) {
      assert.notDeepEqual(
        [first[index - 1].startId, first[index - 1].destinationId],
        [first[index].startId, first[index].destinationId],
      );
    }
    assert.throws(() => chooseTask([], seededRandom('empty')), /No playable tasks/);
  });
}

test('gap choices reconstruct a valid model and allow equivalent alternate commands', () => {
  const task = chooseTask(germanPool, seededRandom('demo'));
  const correct = task.gaps.map((gap, index) =>
    gap.choices.findIndex(({ text }) => text === task.slots[index].options[0].text));
  const text = renderGapDirections(task, correct);
  assert.equal(evaluateDirections(riversideGridTown, germanLanguagePack, task, text).points, 2);
  const commandIndex = task.gaps.findIndex((gap) =>
    gap.choices.some(({ text: option }) => option === 'Gehen Sie bis zur nächsten Kreuzung.'));
  assert.notEqual(commandIndex, -1);
  correct[commandIndex] = task.gaps[commandIndex].choices.findIndex(
    ({ text: option }) => option === 'Gehen Sie bis zur nächsten Kreuzung.',
  );
  assert.equal(evaluateDirections(riversideGridTown, germanLanguagePack, task, renderGapDirections(task, correct)).points, 2);
  assert.throws(() => renderGapDirections(task, []), /Choose an answer/);
});

test('scores longer routes and reports parse or simulation failures', () => {
  const task = findTask('castle', 'fire-station', 'west');
  assert.ok(task);
  const evaluate = (text) => evaluateDirections(riversideGridTown, germanLanguagePack, task, text);
  assert.equal(evaluate(task.text).points, 2);
  assert.equal(evaluate('Gehen Sie geradeaus.').points, 0);
  assert.equal(evaluate('invalid').parsed.success, false);
  assert.equal(evaluate('Gehen Sie geradeaus.').simulation.status, 'stopped_short');
});

test('scores distinct routes tied on turns and distance equally', () => {
  const town = {
    junctions: [
      { id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 0 },
      { id: 'c', x: 0, y: 1 }, { id: 'd', x: 1, y: 1 },
    ],
    segments: [
      { id: 'ab', from: 'a', to: 'b', length: 1, kind: 'street' },
      { id: 'ac', from: 'a', to: 'c', length: 1, kind: 'street' },
      { id: 'bd', from: 'b', to: 'd', length: 1, kind: 'street' },
      { id: 'cd', from: 'c', to: 'd', length: 1, kind: 'street' },
    ],
    landmarks: [
      { id: 'start', kind: 'station', anchor: { type: 'junction', junctionId: 'a' } },
      { id: 'end', kind: 'church', anchor: { type: 'junction', junctionId: 'd' } },
    ],
  };
  const [start, destination] = town.landmarks;
  const task = { start, destination, heading: 'north',
    route: planRoute(town, start.anchor, destination.anchor, 'north') };
  const text = 'Kehren Sie um. Gehen Sie geradeaus. Biegen Sie links ab. Gehen Sie geradeaus.';
  assert.equal(evaluateDirections(town, germanLanguagePack, task, text).points, 2);
});

test('tasks without distinct distractors are excluded', () => {
  const pack = {
    ...germanLanguagePack,
    gapFillTemplates(instructions, town) {
      return germanLanguagePack.gapFillTemplates(instructions, town).map((template) => ({
        ...template,
        parts: template.parts.map((part) => part.type === 'slot'
          ? { ...part, renderValue: () => 'same choice' } : part),
      }));
    },
  };
  assert.deepEqual(createTaskPool(riversideGridTown, pack), []);
});

test('a junction destination is named in the final instruction', () => {
  const tasks = germanPool.flatMap(({ tasks: items }) => items)
    .filter(({ destination }) => destination.anchor.type === 'junction');
  assert.ok(tasks.length > 0);
  for (const { instructions, destination } of tasks) {
    const last = instructions.at(-1);
    assert.ok(
      last.landmark === destination.id || last.type === 'PASS',
      `${destination.id} is not named by ${JSON.stringify(last)}`,
    );
    assert.notEqual(last.type, 'STRAIGHT', destination.id);
  }
});

// chooseTask shows a sample of each menu, so these tests check every option in task.slots.
function fullMenuTask(task) {
  return { ...task, gaps: task.slots.map(({ index, options }) => ({ index, choices: options })) };
}

for (const { code, pack, pool } of pools) {
  test(`${code}: every gap choice in every task parses back to a valid answer`, () => {
    for (const { tasks } of pool) {
      for (const sourceTask of tasks) {
        const task = fullMenuTask(sourceTask);
        task.gaps.forEach((gap, slotIndex) => {
          gap.choices.forEach((choice, choiceIndex) => {
            const picks = task.gaps.map(() => 0);
            picks[slotIndex] = choiceIndex;
            const text = renderGapDirections(task, picks);
            const parsed = pack.parse(text, riversideGridTown);
            assert.ok(parsed.success, `${text} did not parse: ${JSON.stringify(parsed.diagnostics)}`);
          });
        });
      }
    }
  });

  test(`${code}: a sided PASS or UNTIL menu offers only landmarks on a street`, () => {
    const byId = new Map(riversideGridTown.landmarks.map((landmark) => [landmark.id, landmark]));
    for (const { tasks } of pool) {
      for (const sourceTask of tasks) {
        sourceTask.instructions.forEach((instruction, index) => {
          if (instruction.side === undefined) return;
          for (const { value } of sourceTask.slots[index].options) {
            if (typeof value === 'string' && byId.has(value)) {
              assert.equal(byId.get(value).anchor.type, 'segment', `${value} is at a junction`);
            }
          }
        });
      }
    }
  });
}
