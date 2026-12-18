import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORPUS } from './fixtures/phrasing-corpus.js';
import { LANGUAGES } from '../src/languages/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';

// Mirrors the serializer used when the corpus was recorded: templates expose
// functions, so the fixture pins their rendered output part by part.
function serializeTemplate(template) {
  const first = template.parts[0];
  const firstText = first.type === 'text' ? first.text : first.renderValue(first.value);
  return {
    instructionType: template.instructionType,
    prefix: template.prefix,
    firstPartFormatted: template.formatFirstPart(firstText),
    parts: template.parts.map((part) => (part.type === 'text'
      ? { type: 'text', text: part.text }
      : {
        type: 'slot',
        slotType: part.slotType,
        value: typeof part.value === 'object' ? null : part.value,
        rendered: part.renderValue(part.value),
      })),
  };
}

function landmarkById(id) {
  const landmark = riversideGridTown.landmarks.find((entry) => entry.id === id);
  assert.ok(landmark, `Unknown landmark ${id}`);
  return landmark;
}

for (const [code, cases] of Object.entries(CORPUS)) {
  const { pack } = LANGUAGES[code];

  test(`${code}: corpus pins parse behaviour`, () => {
    for (const { text, result } of cases.parse) {
      assert.deepEqual(pack.parse(text, riversideGridTown), result, `parse ${JSON.stringify(text)}`);
    }
  });

  test(`${code}: corpus pins render behaviour`, () => {
    for (const { instructions, text } of cases.render) {
      assert.equal(pack.render(instructions, riversideGridTown), text);
    }
  });

  test(`${code}: corpus pins gap-fill templates`, () => {
    for (const { instructions, templates } of cases.gapFill) {
      const actual = pack.gapFillTemplates(instructions, riversideGridTown).map(serializeTemplate);
      assert.deepEqual(actual, templates);
    }
  });

  test(`${code}: corpus pins task questions`, () => {
    for (const { startId, destinationId, text } of cases.taskQuestion) {
      assert.equal(pack.taskQuestion(landmarkById(startId), landmarkById(destinationId)), text);
    }
  });

  test(`${code}: corpus pins normalization`, () => {
    for (const { text, normalized } of cases.normalize) {
      assert.equal(pack.normalize(text), normalized, JSON.stringify(text));
    }
  });
}
