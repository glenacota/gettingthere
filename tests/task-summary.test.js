import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riversideGridTown as town } from '../src/maps/riverside-grid.js';
import { germanLanguagePack as pack } from '../src/languages/de/index.js';
import { landmarkName } from '../src/ui/location-label.js';
import { taskSummary, modelAnswer } from '../src/ui/task-summary.js';

test('task summary lists start, heading and destination chips', () => {
  const start = town.landmarks[0];
  const destination = town.landmarks.find(({ id }) => id !== start.id);

  assert.deepEqual(
    taskSummary({ start, destination, heading: 'north' }, pack.labels),
    [
      { kind: 'start', label: 'Start', value: landmarkName(pack.labels, start), lang: 'de' },
      { kind: 'heading', label: 'Facing', value: 'north', lang: 'en' },
      { kind: 'destination', label: 'Destination', value: landmarkName(pack.labels, destination), lang: 'de' },
    ],
  );
});

test('model answer exposes the composed sentence', () => {
  assert.deepEqual(
    modelAnswer({ text: 'Gehen Sie geradeaus. Dann biegen Sie links ab.' }),
    { label: 'Model route', text: 'Gehen Sie geradeaus. Dann biegen Sie links ab.' },
  );
});
