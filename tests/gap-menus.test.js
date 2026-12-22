import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTaskPool, renderGapDirections } from '../src/core/gameplay.js';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { italianLanguagePack } from '../src/languages/it/index.js';
import { englishLanguagePack } from '../src/languages/en/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import { createTownIndex } from '../src/core/town-index.js';
import { simulateInstructions } from '../src/core/simulation.js';

const townIndex = createTownIndex(riversideGridTown);
const packs = [['de', germanLanguagePack], ['it', italianLanguagePack], ['en', englishLanguagePack]];

function fullMenuTask(task) {
  return { ...task, gaps: task.slots.map(({ index, options }) => ({ index, choices: options })) };
}

function picksWith(task, slotIndex, choiceIndex) {
  return task.gaps.map((_, index) => (index === slotIndex ? choiceIndex : 0));
}

function simulate(task, pickIndexes, pack) {
  const parsed = pack.parse(renderGapDirections(task, pickIndexes), riversideGridTown);
  if (!parsed.success) return { parsed };
  return {
    parsed,
    simulation: simulateInstructions(townIndex, task.start.anchor, task.destination.id, task.heading, parsed.instructions),
  };
}

function outcomeKey(simulation) {
  return JSON.stringify({
    segments: simulation.traversedSegments.map(({ segmentId, fromPosition, toPosition }) => [segmentId, fromPosition, toPosition]),
    state: simulation.state,
  });
}

for (const [code, pack] of packs) {
  const tasks = createTaskPool(riversideGridTown, pack).flatMap((pair) => pair.tasks);

  test(`${code}: every direction ends by naming the destination`, () => {
    for (const task of tasks) {
      assert.ok(
        task.instructions.some(({ landmark }) => landmark === task.destination.id),
        `${task.text} never names ${task.destination.id}`,
      );
      const last = task.instructions.at(-1);
      assert.ok(
        (last.type === 'UNTIL' && last.landmark === task.destination.id) || last.type === 'ARRIVE',
        `${task.text} ends with ${JSON.stringify(last)}`,
      );
    }
  });

  test(`${code}: every gap has exactly one choice that reproduces the model`, () => {
    for (const sourceTask of tasks) {
      const task = fullMenuTask(sourceTask);
      task.gaps.forEach((gap, slotIndex) => {
        const matches = gap.choices.filter((_, choiceIndex) => {
          const { parsed } = simulate(task, picksWith(task, slotIndex, choiceIndex), pack);
          return parsed.success
            && JSON.stringify(parsed.instructions) === JSON.stringify(sourceTask.instructions);
        });
        assert.equal(matches.length, 1, `${sourceTask.text} gap ${slotIndex + 1}`);
      });
    }
  });

  test(`${code}: no menu offers two choices that lead to the same place`, () => {
    for (const sourceTask of tasks) {
      const task = fullMenuTask(sourceTask);
      task.gaps.forEach((gap, slotIndex) => {
        const seen = new Map();
        gap.choices.forEach((choice, choiceIndex) => {
          const { simulation } = simulate(task, picksWith(task, slotIndex, choiceIndex), pack);
          if (!simulation?.success) return;
          const key = outcomeKey(simulation);
          assert.ok(
            !seen.has(key),
            `${sourceTask.text} gap ${slotIndex + 1}: "${seen.get(key)}" and "${choice.text}" both work`,
          );
          seen.set(key, choice.text);
        });
      });
    }
  });

  test(`${code}: a straight gap offers only the straight or a turn`, () => {
    for (const sourceTask of tasks) {
      sourceTask.slots.forEach((slot, slotIndex) => {
        if (sourceTask.templates[slotIndex].instructionType !== 'STRAIGHT') return;
        for (const { value } of slot.options) {
          assert.ok(
            value.type === 'STRAIGHT' || value.type === 'TURN',
            `${sourceTask.text} offers ${value.type} for a STRAIGHT gap`,
          );
        }
      });
    }
  });

  test(`${code}: no menu offers a U-turn`, () => {
    for (const task of tasks) {
      for (const slot of task.slots) {
        for (const { value, text } of slot.options) {
          const turn = typeof value === 'string' ? value : value.turn;
          assert.notEqual(turn, 'around', `${task.text}: ${text}`);
        }
      }
    }
  });

  test(`${code}: landmark menus never offer the start, nor the destination too early`, () => {
    for (const sourceTask of tasks) {
      sourceTask.slots.forEach((slot, slotIndex) => {
        const instruction = sourceTask.instructions[slotIndex];
        if (!sourceTask.templates[slotIndex].parts.some(({ slotType }) => slotType === 'landmark')) return;
        const closesAtDestination = instruction.type === 'UNTIL' && instruction.landmark === sourceTask.destination.id;
        for (const { value } of slot.options) {
          if (typeof value !== 'string') continue;
          if (instruction.type !== 'TURN_AT') {
            assert.notEqual(value, sourceTask.start.id, `${sourceTask.text} offers the start landmark`);
          }
          if (value === sourceTask.destination.id) {
            assert.ok(closesAtDestination, `${sourceTask.text} offers the destination before the last step`);
          }
        }
      });
    }
  });
}
