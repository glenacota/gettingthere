import { chooseTask, createTaskPool, evaluateDirections, renderGapDirections, seededRandom } from '../core/gameplay.js';
import { germanLanguagePack as pack } from '../languages/de/index.js';
import { riversideGridTown as town } from '../maps/riverside-grid.js';
import { mountTownMap } from './town-map-view.js';
import { MAP_LAYOUT, mountMapZoom } from './map-zoom.js';
import { getPocketPhrases, insertPhrase } from './phrase-pocket.js';
import { pickTravelerPortrait } from './traveler-portraits.js';

const EVENTS = Object.freeze({ CLICK: 'click', SUBMIT: 'submit' });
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
  'score', 'seed', 'task', 'traveler-portrait', 'map', 'map-region', 'map-content', 'map-shell', 'map-labels', 'map-river-extension',
  'map-label-caption', 'map-start-edge', 'map-destination-edge', 'map-start-marker', 'map-destination-marker', 'map-description',
  'zoom-in', 'zoom-out', 'zoom-reset', 'answer-heading', 'stage-description',
  'gap-form', 'gaps', 'text-form', 'directions', 'phrases', 'reference', 'reference-text',
  'feedback', 'model', 'model-text', 'skip', 'next',
].map((id) => [id, document.getElementById(id)]));

const suppliedSeed = new URLSearchParams(location.search).get('seed');
const seed = suppliedSeed === null
  ? Array.from(crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(16).padStart(8, '0')).join('')
  : suppliedSeed;
elements.seed.textContent = seed || '(empty seed)';
const random = seededRandom(seed);
// The portrait picks from its own stream so it never shifts task selection for a given seed.
const portraitRandom = seededRandom(`${seed}:portrait`);
let pool;
let task;
let previous = null;
let score = 0;
let stage = 'loading';
let unmountMap;
let mapNavigation;

function landmarkName(landmark) {
  const label = pack.labels.landmarks[landmark.kind];
  return landmark.name ? `${label} ${landmark.name}` : label;
}

function describeLocation(location) {
  const landmark = town.landmarks.find(({ anchor }) =>
    anchor.type === location.type && (anchor.type === 'junction'
      ? anchor.junctionId === location.junctionId
      : anchor.segmentId === location.segmentId && anchor.position === location.position));
  if (landmark) return landmarkName(landmark);
  if (location.type === 'segment') {
    const segment = town.segments.find(({ id }) => id === location.segmentId);
    return `on ${pack.labels.streets[segment.streetId]}`;
  }
  const streets = town.segments
    .filter((segment) => segment.from === location.junctionId || segment.to === location.junctionId)
    .map((segment) => pack.labels.streets[segment.streetId]);
  return `a junction on ${[...new Set(streets)].join(' and ')}`;
}

function showMap(routes = [], { fit = false } = {}) {
  if (unmountMap) unmountMap();
  unmountMap = mountTownMap(elements.map, elements['map-description'], town, pack.labels, {
    overlay: { start: task.start.anchor, destination: task.destination.anchor, heading: task.heading, routes },
    layout: MAP_LAYOUT,
    drawMarkers: false,
    onRender: (geometry) => mapNavigation.setGeometry(geometry),
  });
  elements['map-description'].textContent += ` Start: ${landmarkName(task.start)}, facing ${task.heading}. Destination: ${landmarkName(task.destination)}.`;
  if (fit) mapNavigation.fitTask();
}

function renderGaps() {
  elements.gaps.replaceChildren();
  for (const [index, template] of task.templates.entries()) {
    const row = document.createElement('div');
    row.className = 'gap';
    row.append(template.prefix);
    for (const [partIndex, part] of template.parts.entries()) {
      if (part.type === 'text') {
        const text = partIndex === 0 ? template.formatFirstPart(part.text) : part.text;
        row.append(text);
      } else if (partIndex === task.gaps[index].index) {
        const select = document.createElement('select');
        select.required = true;
        select.setAttribute('aria-label', `Instruction ${index + 1}, missing phrase`);
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Choose…';
        select.append(placeholder);
        task.gaps[index].choices.forEach((choice, choiceIndex) => {
          const option = document.createElement('option');
          option.value = String(choiceIndex);
          option.textContent = partIndex === 0 ? template.formatFirstPart(choice.text) : choice.text;
          select.append(option);
        });
        row.append(select);
      } else {
        row.append(part.renderValue(part.value));
      }
    }
    elements.gaps.append(row);
  }
}

function beginTask() {
  task = chooseTask(pool, random, previous);
  previous = { startId: task.start.id, destinationId: task.destination.id };
  elements['traveler-portrait'].innerHTML = pickTravelerPortrait(portraitRandom).markup;
  stage = 'gaps';
  elements.task.replaceChildren();
  const title = document.createElement('strong');
  title.textContent = `Excuse me! How do I get from ${landmarkName(task.start)} to ${landmarkName(task.destination)}?`;
  const direction = document.createElement('p');
  direction.textContent = `Starting direction: ${task.heading}.`;
  elements.task.append(title, direction);
  elements['answer-heading'].textContent = 'Complete the directions';
  elements['stage-description'].textContent = 'Choose the missing phrase in each instruction.';
  elements['gap-form'].hidden = false;
  elements['text-form'].hidden = true;
  elements.skip.hidden = false;
  elements.next.hidden = true;
  elements.model.hidden = true;
  elements.model.open = false;
  elements.reference.open = false;
  elements.directions.value = '';
  elements.feedback.textContent = '';
  renderGaps();
  showMap([], { fit: true });
}

function feedbackFor(result) {
  if (!result.parsed.success) {
    return result.parsed.diagnostics.map(({ clauseIndex, message }) =>
      `${clauseIndex === undefined ? '' : `Instruction ${clauseIndex + 1}: `}${message}`).join(' ');
  }
  const simulation = result.simulation;
  const location = describeLocation(simulation.state.location);
  if (simulation.status === 'stopped_short') return `The route stops at ${location}, not the destination. Try again.`;
  const message = FAILURE_MESSAGES[simulation.reason] ?? `The route cannot continue (${simulation.reason}).`;
  return `Instruction ${simulation.failedAt + 1}: ${message} The walker is at ${location}. Try again.`;
}

elements['gap-form'].addEventListener(EVENTS.SUBMIT, (event) => {
  event.preventDefault();
  if (stage !== 'gaps') return;
  const choices = [...elements.gaps.querySelectorAll('select')].map((select) => Number(select.value));
  const text = renderGapDirections(task, choices);
  const result = evaluateDirections(town, pack, task, text);
  if (!result.simulation?.success) {
    elements.feedback.textContent = feedbackFor(result);
    return;
  }
  stage = 'writing';
  elements['gap-form'].hidden = true;
  elements['text-form'].hidden = false;
  elements['reference-text'].textContent = text;
  elements['answer-heading'].textContent = 'Now write the directions';
  elements['stage-description'].textContent = 'Write your own directions in German.';
  elements.feedback.textContent = 'Route complete. Now write your own directions.';
  elements.directions.focus();
});

elements['text-form'].addEventListener(EVENTS.SUBMIT, (event) => {
  event.preventDefault();
  if (stage !== 'writing') return;
  const result = evaluateDirections(town, pack, task, elements.directions.value);
  if (!result.simulation?.success) {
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
    showMap([result.simulation.traversedSegments, task.route.traversals]);
    elements.model.hidden = false;
    elements['model-text'].textContent = task.text;
  }
  elements['text-form'].hidden = true;
  elements.skip.hidden = true;
  elements.next.hidden = false;
  elements['answer-heading'].textContent = 'Task complete';
  elements['stage-description'].textContent = '';
  elements.next.focus();
});

elements.skip.addEventListener(EVENTS.CLICK, () => {
  if (stage === 'gaps' || stage === 'writing') beginTask();
});
elements.next.addEventListener(EVENTS.CLICK, () => {
  if (stage === 'complete') beginTask();
});

try {
  mapNavigation = mountMapZoom(elements.map, elements['map-region'], {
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
  for (const phrase of getPocketPhrases(pack, town)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'phrase';
    button.lang = 'de';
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
  pool = createTaskPool(town, pack);
  beginTask();
} catch (error) {
  console.error('Unable to start gameplay:', error);
  elements.task.textContent = 'Could not prepare playable tasks. Please reload or check the console.';
  elements['answer-heading'].textContent = 'Game unavailable';
}
