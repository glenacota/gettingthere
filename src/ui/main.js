import { chooseTask, createTaskPool, evaluateDirections, renderGapDirections, seededRandom } from '../core/gameplay.js';
import { routeOverlay } from '../core/route-feedback.js';
import { getLanguage, LANGUAGE_CODES } from '../languages/index.js';
import { riversideGridTown as town } from '../maps/riverside-grid.js';
import { mountTownMap } from './town-map-view.js';
import { focusTaskStart } from './focus.js';
import { createGapPicks } from './gap-picks.js';
import { resolveLanguage, saveLanguage } from './language-preference.js';
import { mountLanguageSwitcher } from './language-switcher.js';
import { describeLocation, landmarkName } from './location-label.js';
import { MAP_LAYOUT, mountMapZoom } from './map-zoom.js';
import { getPocketPhrases, insertPhrase } from './phrase-pocket.js';
import { taskSummary } from './task-summary.js';
import { pickTravelerPortrait } from './traveler-portraits.js';
import { KEYBOARD_OPEN_CLASS, KEYBOARD_SETTLE_MS, trackSoftKeyboard } from './soft-keyboard.js';

const EVENTS = Object.freeze({ CLICK: 'click', KEYDOWN: 'keydown', SUBMIT: 'submit', FOCUS: 'focus', BLUR: 'blur', RESIZE: 'resize' });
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
  'gap-form', 'gaps', 'gap-hint', 'check', 'text-form', 'directions', 'directions-label', 'composer-heading', 'phrases', 'reference', 'reference-text',
  'feedback', 'model', 'model-text', 'skip', 'next',
].map((id) => [id, document.getElementById(id)]));

const suppliedSeed = new URLSearchParams(location.search).get('seed');
const seed = suppliedSeed === null
  ? Array.from(crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(16).padStart(8, '0')).join('')
  : suppliedSeed;
const random = seededRandom(seed);
// The portrait picks from its own stream so it never shifts task selection for a given seed.
const portraitRandom = seededRandom(`${seed}:portrait`);
// Accessing localStorage can itself throw when storage is blocked, so guard the getter too.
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
let gapPicks;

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
    // The heading is an English token; landmark names follow the active language.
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

// Split the walk into green model-route pieces and red divergences, and mark where a blocked walker stopped.
function routeFeedback(result, { showModel = false } = {}) {
  const { simulation } = result;
  const overlay = routeOverlay(simulation.traversedSegments, task.route.traversals, {
    showModel,
    stop: simulation.success ? null : simulation.state.location,
  });
  // A valid route can tie the model with a different path; flag divergences only when the model explains them.
  if (simulation.success && !showModel) {
    for (const route of overlay.routes) route.style = 'on-route';
  }
  return overlay;
}

function gapChoiceText(index, choiceIndex) {
  const text = task.gaps[index].choices[choiceIndex].text;
  // A gap at the start of an instruction gets the same continuation casing as the template text.
  return task.gaps[index].index === 0 ? task.templates[index].formatFirstPart(text) : text;
}

function gapRow(index) {
  return elements.gaps.children[index];
}

function gapSlot(index) {
  return gapRow(index).querySelector('.gap-slot');
}

// The call to action waits until every gap holds a choice, and the hint says what is left.
function updateSend() {
  if (stage !== 'gaps') return;
  const { remaining } = gapPicks;
  elements.check.disabled = remaining > 0;
  elements['gap-hint'].textContent = remaining > 0
    ? `${remaining} ${remaining === 1 ? 'gap' : 'gaps'} left to fill`
    : 'Ready to send';
}

function makeGapMenu(index) {
  const menu = document.createElement('div');
  menu.className = 'gap-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', `Instruction ${index + 1}, choices`);
  task.gaps[index].choices.forEach((choice, choiceIndex) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(gapPicks.at(index) === choiceIndex));
    option.textContent = gapChoiceText(index, choiceIndex);
    option.addEventListener(EVENTS.CLICK, () => {
      gapPicks.pick(index, choiceIndex);
      refreshGap(index);
      updateSend();
      gapSlot(index).focus();
    });
    menu.append(option);
  });
  return menu;
}

function refreshGap(index) {
  const row = gapRow(index);
  const slot = gapSlot(index);
  const picked = gapPicks.at(index);
  const label = picked === null ? 'Choose…' : gapChoiceText(index, picked);
  // The check mark keeps "filled" readable without relying on colour.
  slot.textContent = picked === null ? label : `${label}`;
  slot.classList.toggle('is-filled', picked !== null);
  slot.setAttribute('aria-expanded', String(gapPicks.open === index));
  slot.setAttribute('aria-label', `Instruction ${index + 1}: ${picked === null ? 'choose a phrase' : label}`);
  row.querySelector('.gap-bubble').classList.toggle('is-complete', picked !== null);
  row.querySelector('.gap-menu')?.remove();
  if (gapPicks.open === index) {
    const menu = makeGapMenu(index);
    row.append(menu);
    (menu.querySelector('[aria-selected="true"]') ?? menu.firstElementChild).focus();
  }
}

function toggleGapMenu(index) {
  const previousOpen = gapPicks.open;
  gapPicks.toggle(index);
  if (previousOpen >= 0 && previousOpen !== index) refreshGap(previousOpen);
  refreshGap(index);
}

function renderGaps() {
  gapPicks = createGapPicks(task.templates.length);
  elements.gaps.replaceChildren();
  for (const [index, template] of task.templates.entries()) {
    const row = document.createElement('div');
    row.className = 'gap-row';
    row.style.setProperty('--i', String(index));
    const bubble = document.createElement('div');
    bubble.className = 'gap-bubble';
    bubble.append(template.prefix);
    for (const [partIndex, part] of template.parts.entries()) {
      if (part.type === 'text') {
        const text = partIndex === 0 ? template.formatFirstPart(part.text) : part.text;
        bubble.append(text);
      } else if (partIndex === task.gaps[index].index) {
        const slot = document.createElement('button');
        slot.type = 'button';
        slot.className = 'gap-slot';
        slot.setAttribute('aria-haspopup', 'listbox');
        slot.addEventListener(EVENTS.CLICK, () => toggleGapMenu(index));
        bubble.append(slot);
      } else {
        bubble.append(part.renderValue(part.value));
      }
    }
    row.append(bubble);
    elements.gaps.append(row);
    refreshGap(index);
  }
  updateSend();
}

// Escape closes an open gap menu and returns focus to its chip, so keyboard users never lose their place.
elements.gaps.addEventListener(EVENTS.KEYDOWN, (event) => {
  if (event.key !== 'Escape' || gapPicks.open < 0) return;
  event.preventDefault();
  const index = gapPicks.close();
  refreshGap(index);
  gapSlot(index).focus();
});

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
  elements['text-form'].hidden = true;
  elements.check.hidden = false;
  elements.check.setAttribute('form', 'gap-form');
  elements.skip.hidden = false;
  elements.next.hidden = true;
  elements.model.hidden = true;
  elements.model.open = false;
  elements.reference.open = false;
  elements.directions.value = '';
  elements.feedback.textContent = '';
  renderGaps();
  showMap([], { fit: true });
  if (moveFocus) focusTaskStart(elements);
}

function feedbackFor(result) {
  if (!result.parsed.success) {
    return result.parsed.diagnostics.map(({ clauseIndex, message }) =>
      `${clauseIndex === undefined ? '' : `Instruction ${clauseIndex + 1}: `}${message}`).join(' ');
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
  if (gapPicks.remaining > 0) return;
  const text = renderGapDirections(task, gapPicks.values());
  const result = evaluateDirections(town, pack, task, text);
  if (result.simulation) showMap(routeFeedback(result));
  if (!result.simulation?.success) {
    elements.feedback.textContent = feedbackFor(result);
    return;
  }
  stage = 'writing';
  elements['gap-form'].hidden = true;
  elements['text-form'].hidden = false;
  elements.check.disabled = false;
  elements.check.setAttribute('form', 'text-form');
  elements['reference-text'].textContent = text;
  elements.feedback.textContent = 'Route complete. Now write your own directions.';
  elements.directions.focus();
});

elements['text-form'].addEventListener(EVENTS.SUBMIT, (event) => {
  event.preventDefault();
  if (stage !== 'writing') return;
  const result = evaluateDirections(town, pack, task, elements.directions.value);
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
  if (result.points === 1) {
    showMap(routeFeedback(result, { showModel: true }));
    elements.model.hidden = false;
    elements['model-text'].textContent = task.text;
  } else {
    showMap(routeFeedback(result));
  }
  elements['text-form'].hidden = true;
  elements.check.hidden = true;
  elements.skip.hidden = true;
  elements.next.hidden = false;
  elements.next.focus();
});

elements.skip.addEventListener(EVENTS.CLICK, () => {
  if (stage === 'gaps' || stage === 'writing') beginTask({ moveFocus: true });
});
elements.next.addEventListener(EVENTS.CLICK, () => {
  if (stage === 'complete') beginTask({ moveFocus: true });
});

// Once the phone keyboard opens, the sticky map becomes a strip and the
// writing field is scrolled back into the visual viewport.
const keyboard = trackSoftKeyboard({ visualViewport: window.visualViewport });
function setKeyboardOpen(open) {
  const wasOpen = document.body.classList.contains(KEYBOARD_OPEN_CLASS);
  document.body.classList.toggle(KEYBOARD_OPEN_CLASS, open);
  if (open && !wasOpen) {
    setTimeout(() => elements.directions.scrollIntoView({ block: 'center' }), KEYBOARD_SETTLE_MS);
  }
}
elements.directions.addEventListener(EVENTS.FOCUS, () => keyboard.focus());
elements.directions.addEventListener(EVENTS.BLUR, () => {
  keyboard.blur();
  setKeyboardOpen(false);
});
window.visualViewport?.addEventListener(EVENTS.RESIZE, () => {
  if (document.activeElement !== elements.directions) return;
  setKeyboardOpen(keyboard.isOpen());
});

function renderPhrasePocket() {
  elements.phrases.replaceChildren();
  for (const phrase of getPocketPhrases(pack, town)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'phrase';
    button.lang = getLanguage(language).htmlLang;
    button.textContent = phrase;
    button.addEventListener(EVENTS.CLICK, () => {
      const field = elements.directions;
      const result = insertPhrase(field.value, field.selectionStart, field.selectionEnd, phrase);
      field.value = result.text;
      field.focus();
      field.setSelectionRange(result.caret, result.caret);
    });
    elements.phrases.append(button);
  }
}

// Switch language without touching the score or the seeded stream.
function startLanguage(code) {
  const metadata = getLanguage(code);
  language = code;
  pack = metadata.pack;
  languageSwitcher.setLanguage(code);
  elements['composer-heading'].textContent = metadata.composerHeading;
  elements['composer-heading'].lang = metadata.htmlLang;
  elements['directions-label'].textContent = `Your directions in ${metadata.englishName}`;
  for (const id of ['gaps', 'directions', 'reference-text', 'model-text', 'map-labels', 'map-label-caption']) {
    elements[id].lang = metadata.htmlLang;
  }
  mapNavigation.setSigns(pack.labels.signs);
  renderPhrasePocket();
  pool = createTaskPool(town, pack);
  previous = null;
  beginTask();
}

// Only a user change is persisted; ?lang= stays a per-load override.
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
