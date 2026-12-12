import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);

test('index.html ids are unique', () => {
  assert.equal(new Set(ids).size, ids.length);
});

test('skip link comes first and targets the gameplay area', () => {
  assert.match(html, /<body>\s*<a class="skip-link" href="#play-area">/);
  assert.ok(ids.includes('play-area'));
});

test('every aria reference resolves to an element id', () => {
  const idSet = new Set(ids);
  for (const match of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
    for (const token of match[1].split(/\s+/)) {
      assert.ok(idSet.has(token), `aria reference "${token}" has no matching id`);
    }
  }
});

test('the document is English and German content is marked', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /id="gaps" lang="de"/);
  assert.match(html, /id="map-labels" class="map-labels" lang="de"/);
  assert.match(html, /id="map-label-caption"[^>]*lang="de"/);
});

test('task summary sits between the dialog balloon and the composer', () => {
  const task = html.indexOf('id="task"');
  const summary = html.indexOf('id="task-summary"');
  const composer = html.indexOf('class="composer"');

  assert.ok(task < summary && summary < composer, 'expected #task, then #task-summary, then .composer');
});

test('the map canvas has the town-map identifier', () => {
  assert.match(html, /<canvas id="town-map"/);
  assert.ok(!ids.includes('map'));
});
