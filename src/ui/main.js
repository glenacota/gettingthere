import { chooseTask, createTaskPool, evaluateDirections, renderGapDirections, seededRandom } from '../core/gameplay.js';
import { routeOverlay } from '../core/route-feedback.js';
import { getLanguage, LANGUAGE_CODES } from '../languages/index.js';
import { riversideGridTown as town } from '../maps/riverside-grid.js';
import { mountTownMap } from './town-map-view.js';
import { focusTaskStart } from './focus.js';
import { mountGapList } from './gap-list.js';
import { resolveLanguage, saveLanguage } from './language-preference.js';
import { mountLanguageSwitcher } from './language-switcher.js';
import { describeLocation, landmarkName } from './location-label.js';
import { MAP_LAYOUT, mountMapZoom } from './map-zoom.js';
import { taskSummary } from './task-summary.js';
import { pickTravelerPortrait } from './traveler-portraits.js';

const EVENTS = Object.freeze({ CLICK: 'click', KEYDOWN: 'keydown', SUBMIT: 'submit' });
const FAILURE_MESSAGES = Object.freeze({
  no_exit: 'There is no street ahead.',
  no_turn: 'There is no street in that direction.',
  turn_not_at_junction: 'You can turn only at a junction.',
  no_such_street: 'That numbered street is not on this route.',
  landmark_not_ahead: 'That landmark is not ahead on this street.',
  landmark_not_at_junction: 'That landmark is not at a junction.',
  not_at_landmark: 'The walker is not at that landmark.',
  no_crossing: 'There is nothing to cross ahead.',
  wrong_crossing_kind: 'That crossing does not match the street ahead.',
  cross_not_at_junction: 'Crossing starts at a junction.',
  arrive_not_at_destination: 'The walker has not reached the destination.',
  arrive_not_final: 'Arrival must be the final instruction.',
});
const elements = Object.fromEntries([
  'language-trigger', 'language-menu', 'language-name', 'score', 'task', 'task-summary', 'traveler-portrait', 'town-map', 'map-region', 'map-content', 'map-shell', 'map-labels', 'map-river-extension',
  'map-label-caption', 'map-start-edge', 'map-destination-edge', 'map-start-marker', 'map-destination-marker', 'map-description',
  'zoom-in', 'zoom-out', 'zoom-reset',
  'gap-form', 'gaps', 'gap-hint', 'check', 'composer-heading',
  'feedback', 'skip', 'next',
].map((id) => [id, document.getElementById(id)]));

const suppliedSeed = new URLSearchParams(location.search).get('seed');
const seed = suppliedSeed === null
  ? Array.from(crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(16).padStart(8, '0')).join('')
  : suppliedSeed;
const random = seededRandom(seed);
const portraitRandom = seededRandom(`${seed}:portrait`);
const storage = (() => {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
})();
let language = resolveLanguage({ search: location.search, storage });
let pack = getLanguage(language).pack;
let pool;
let task;
let previous = null;
let score = 0;
let stage = 'loading';
let unmountMap;
let mapNavigation;
let gapList;

function inTargetLanguage(text) {
  const span = document.createElement('span');
  span.lang = getLanguage(language).htmlLang;
  span.textContent = text;
  return span;
}

function renderTaskSummary() {
  const list = document.createElement('ul');
  list.className = 'task-chips';
  list.setAttribute('aria-label', 'Task details');
  for (const { kind, label, value } of taskSummary(task, pack.labels)) {
    const item = document.createElement('li');
    item.className = `task-chip task-chip-${kind}`;
    const labelNode = document.createElement('span');
    labelNode.className = 'task-chip-label';
    labelNode.textContent = `${label}:`;
    const valueNode = document.createElement('span');
    valueNode.className = 'task-chip-value';
    valueNode.lang = kind === 'heading' ? 'en' : getLanguage(language).htmlLang;
    valueNode.textContent = value;
    item.append(labelNode, valueNode);
    list.append(item);
  }
  return list;
}

function showMap({ routes = [], stop = null } = {}, { fit = false } = {}) {
  if (unmountMap) unmountMap();
  unmountMap = mountTownMap(elements['town-map'], elements['map-description'], town, pack.labels, {
    overlay: { start: task.start.anchor, destination: task.destination.anchor, heading: task.heading, routes, stop },
    layout: MAP_LAYOUT,
    drawMarkers: false,
    zoomActivity: mapNavigation,
    onRender: (geometry) => mapNavigation.setGeometry(geometry),
  });
  elements['map-description'].textContent += ` Start: ${landmarkName(pack.labels, task.start)}, facing ${task.heading}. Destination: ${landmarkName(pack.labels, task.destination)}.`;
  if (fit) mapNavigation.fitTask();
}

function routeFeedback(result, { showModel = false } = {}) {
  const { simulation } = result;
  const overlay = routeOverlay(simulation.traversedSegments, task.route.traversals, {
    showModel,
    stop: simulation.success ? null : simulation.state.location,
  });
  if (simulation.success && !showModel) {
    for (const route of overlay.routes) route.style = 'on-route';
  }
  return overlay;
}

function mountGaps() {
  gapList?.destroy();
  gapList = mountGapList(elements['gap-form'], task, ({ complete }) => {
    if (stage !== 'gaps') return;
    elements.check.disabled = !complete;
  });
}

function beginTask({ moveFocus = false } = {}) {
  task = chooseTask(pool, random, previous);
  previous = { startId: task.start.id, destinationId: task.destination.id };
  const portrait = pickTravelerPortrait(portraitRandom);
  elements['traveler-portrait'].innerHTML = portrait.markup;
  elements.task.classList.add('task-loaded');
  stage = 'gaps';
  elements.task.replaceChildren();
  const title = document.createElement('h2');
  title.id = 'task-heading';
  title.className = 'task-heading';
  title.append(inTargetLanguage(pack.taskQuestion(task.start, task.destination)));
  elements.task.append(title);
  elements['task-summary'].replaceChildren(renderTaskSummary());
  elements['gap-form'].hidden = false;
  elements.check.hidden = false;
  elements.check.setAttribute('form', 'gap-form');
  elements.skip.hidden = false;
  elements.next.hidden = true;
  elements.feedback.textContent = '';
  mountGaps();
  showMap([], { fit: true });
  if (moveFocus) focusTaskStart(elements);
}

function feedbackFor(result) {
  if (!result.parsed.success) {
    return result.parsed.diagnostics.map(({ clause, message }) =>
      `${clause ? `“${clause}”: ` : ''}${message}`).join(' ');
  }
  const simulation = result.simulation;
  const location = describeLocation(town, pack.labels, simulation.state.location);
  if (simulation.status === 'stopped_short') return `The route stops at ${location}, not the destination. Try again.`;
  const message = FAILURE_MESSAGES[simulation.reason] ?? `The route cannot continue (${simulation.reason}).`;
  return `Instruction ${simulation.failedAt + 1}: ${message} The walker is at ${location}. Try again.`;
}

elements['gap-form'].addEventListener(EVENTS.SUBMIT, (event) => {
  event.preventDefault();
  if (stage !== 'gaps') return;
  const picks = gapList.values();
  if (picks.some((pick) => pick === null)) return;
  const text = renderGapDirections(task, picks);
  const result = evaluateDirections(town, pack, task, text);
  if (!result.simulation?.success) {
    if (result.simulation) showMap(routeFeedback(result));
    elements.feedback.textContent = feedbackFor(result);
    return;
  }
  stage = 'complete';
  score += result.points;
  elements.score.textContent = String(score);
  const notes = result.parsed.diagnostics.map(({ message }) => message).join(' ');
  elements.feedback.textContent = result.points === 2
    ? `Destination reached. Simplest route: +2 points. ${notes}`
    : `Destination reached: +1 point. A simpler route exists. Your route is solid; the model route is dashed. ${notes}`;
  showMap(routeFeedback(result, { showModel: result.points === 1 }));
  elements.check.hidden = true;
  elements.skip.hidden = true;
  elements.next.hidden = false;
  elements.next.focus();
});

elements.skip.addEventListener(EVENTS.CLICK, () => {
  if (stage === 'gaps') beginTask({ moveFocus: true });
});
elements.next.addEventListener(EVENTS.CLICK, () => {
  if (stage === 'complete') beginTask({ moveFocus: true });
});

function startLanguage(code) {
  const metadata = getLanguage(code);
  language = code;
  pack = metadata.pack;
  languageSwitcher.setLanguage(code);
  elements['composer-heading'].textContent = metadata.composerHeading;
  elements['composer-heading'].lang = metadata.htmlLang;
  for (const id of ['gaps', 'map-labels', 'map-label-caption']) {
    elements[id].lang = metadata.htmlLang;
  }
  mapNavigation.setSigns(pack.labels.signs);
  pool = createTaskPool(town, pack);
  previous = null;
  beginTask();
}

const languageSwitcher = mountLanguageSwitcher({
  trigger: elements['language-trigger'],
  menu: elements['language-menu'],
  label: elements['language-name'],
  codes: LANGUAGE_CODES,
  selected: language,
  onSelect(code) {
    saveLanguage(storage, code);
    startLanguage(code);
  },
});

try {
  mapNavigation = mountMapZoom(elements['town-map'], elements['map-region'], {
    zoomIn: elements['zoom-in'],
    zoomOut: elements['zoom-out'],
    reset: elements['zoom-reset'],
  }, {
    content: elements['map-content'],
    riverExtension: elements['map-river-extension'],
    shell: elements['map-shell'],
    labelLayer: elements['map-labels'],
    caption: elements['map-label-caption'],
    startEdge: elements['map-start-edge'],
    destinationEdge: elements['map-destination-edge'],
    startMarker: elements['map-start-marker'],
    destinationMarker: elements['map-destination-marker'],
    signs: pack.labels.signs,
  });
  startLanguage(language);
} catch (error) {
  console.error('Unable to start gameplay:', error);
  elements.task.textContent = 'Could not prepare playable tasks. Please reload or check the console.';
}
