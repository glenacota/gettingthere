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

test('task summary sits above the map', () => {
  const exchange = html.indexOf('class="exchange"');
  const summary = html.indexOf('id="task-summary"');
  const map = html.indexOf('class="map-column"');

  assert.ok(exchange < summary && summary < map, 'expected .exchange, then #task-summary, then .map-column');
});

test('the task balloon starts with a spinner and accessible loading text', () => {
  assert.match(html, /<div class="task" id="task" aria-live="polite"><span class="task-spinner" aria-hidden="true"><\/span><span class="visually-hidden">Preparing tasks&hellip;<\/span><\/div>/);
});

test('the traveler and the answer share one exchange', () => {
  const exchange = html.indexOf('class="exchange"');
  const traveler = html.indexOf('class="traveler"');
  const answer = html.indexOf('class="answer"');
  const dock = html.indexOf('class="composer-footer"');

  assert.ok(exchange !== -1 && exchange < traveler && traveler < answer && answer < dock,
    'expected .exchange to wrap .traveler, .answer and .composer-footer');
});

test('map zoom controls overlay the map shell', () => {
  const shell = html.indexOf('id="map-shell"');
  const tools = html.indexOf('class="map-tools"');
  const caption = html.indexOf('id="map-caption"');

  assert.ok(shell < tools && tools < caption, 'expected the zoom controls inside #map-shell');
});

test('the long map caption folds into a help disclosure', () => {
  assert.match(html, /<figcaption id="map-caption"><strong>Riverside Grid<\/strong>\s*<details class="map-help"><summary>Map help<\/summary>/);
});

test('the footer credits the repository and links support', () => {
  const footer = html.match(/<footer class="game-footer">([\s\S]*?)<\/footer>/);
  assert.ok(footer, 'expected a .game-footer');
  assert.match(footer[1], /href="https:\/\/github\.com\/glenacota\/gettingthere"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.match(footer[1], /href="https:\/\/ko-fi\.com\/A6C827EN29"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.match(footer[1], /2026/);
});

test('the map canvas has the town-map identifier', () => {
  assert.match(html, /<canvas id="town-map"/);
  assert.ok(!ids.includes('map'));
});
