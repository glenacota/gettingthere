import { chooseTask, createTaskPool, evaluateDirections, renderGapDirections, seededRandom } from '../core/gameplay.js';
import { routeOverlay } from '../core/route-feedback.js';
import { getLanguage, LANGUAGE_CODES } from '../languages/index.js';
import { riversideGridTown as town } from '../maps/riverside-grid.js';
import { mountTownMap } from './town-map-view.js';
import { focusTaskStart, stickyHeight } from './focus.js';
import { mountGapList } from './gap-list.js';
import { resolveLanguage, saveLanguage } from './language-preference.js';
import { mountLanguageSwitcher } from './language-switcher.js';
import { DOM_EVENTS } from './dom-events.js';
import { describeLocation, landmarkName } from './location-label.js';
import { MAP_LAYOUT, mountMapZoom } from './map-zoom.js';
import { taskSummary, modelAnswer } from './task-summary.js';
import { pickTravelerPortrait } from './traveler-portraits.js';
import { renderTravelerReply } from './result-card.js';
import { loseOutcome, resultView, unparsedMessages } from './result-view.js';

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
// The question's portrait; the reply copies its face and adds its own expression.
let questionPortrait = null;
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
let previousTaskPair = null;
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

// Set when a failed check should bring the stop point into view. Consumed by the next render only,
// so a later resize does not keep moving the map away from where the learner is looking.
let pendingStopPan = false;

function showMap({ routes = [], stop = null } = {}, { fit = false, panToStop = false } = {}) {
  if (unmountMap) unmountMap();
  pendingStopPan = panToStop;
  unmountMap = mountTownMap(elements['town-map'], elements['map-description'], town, pack.labels, {
    overlay: { start: task.start.anchor, destination: task.destination.anchor, heading: task.heading, routes, stop },
    layout: MAP_LAYOUT,
    drawMarkers: false,
    zoomActivity: mapNavigation,
    onRender: (geometry) => {
      mapNavigation.setGeometry(geometry);
      // Consume the flag on the first render even without a stop, so a later resize cannot pan.
      if (pendingStopPan) {
        pendingStopPan = false;
        if (geometry.stop) mapNavigation.centerOn(geometry.stop);
      }
    },
  });
  elements['map-description'].textContent += ` Start: ${landmarkName(pack.labels, task.start)}, facing ${task.heading}. Destination: ${landmarkName(pack.labels, task.destination)}.`;
  if (fit) mapNavigation.fitTask();
}

function overlayForResult(result, { showModel = false } = {}) {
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
  task = chooseTask(pool, random, previousTaskPair);
  previousTaskPair = { startId: task.start.id, destinationId: task.destination.id };
  questionPortrait = pickTravelerPortrait(portraitRandom);
  elements['traveler-portrait'].innerHTML = questionPortrait.markup;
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
  elements.feedback.replaceChildren();
  elements.gaps.classList.remove('is-sent');
  mountGaps();
  showMap({}, { fit: true });
  if (moveFocus) focusTaskStart(elements, { stickyTop: stickyHeight(document.querySelector('.map-column')) });
}

function showResult(view, extras = []) {
  elements.feedback.replaceChildren(renderTravelerReply(view, {
    lang: getLanguage(language).htmlLang,
    portrait: elements['traveler-portrait'],
    markup: questionPortrait.markup,
    extras,
  }));
}

// A correct answer hands over to Next: the task is done and the rows are frozen.
function finishAnswer() {
  stage = 'complete';
  gapList.lock();
  elements.check.hidden = true;
  elements.skip.hidden = true;
  elements.next.hidden = false;
  elements.next.focus();
}

elements['gap-form'].addEventListener(DOM_EVENTS.SUBMIT, (event) => {
  event.preventDefault();
  if (stage !== 'gaps') return;
  const picks = gapList.values();
  if (picks.some((pick) => pick === null)) return;
  const text = renderGapDirections(task, picks);
  const result = evaluateDirections(town, pack, task, text);
  if (!result.simulation?.success) {
    // Keep the rows editable and Send in place: a failed check invites a retry.
    if (result.simulation) {
      showMap(overlayForResult(result), { panToStop: true });
      showResult(resultView(loseOutcome(result, {
        renderInstruction: (instruction) => pack.render([instruction], town),
        stopLocation: describeLocation(town, pack.labels, result.simulation.state.location),
      }), getLanguage(language).travelerLines));
    } else {
      showResult(resultView(
        { kind: 'unparsed', messages: unparsedMessages(result.parsed) },
        getLanguage(language).travelerLines,
      ));
    }
    return;
  }
  // The submitted answer reads as one paragraph; its rows are frozen below.
  elements.gaps.classList.add('is-sent');
  gapList.markSent();
  score += result.points;
  elements.score.textContent = String(score);
  // The rows the learner assembled are not the composed sentence; show the natural phrasing.
  const answer = modelAnswer(task);
  const modelLine = document.createElement('div');
  modelLine.className = 'model-answer';
  modelLine.append(`${answer.label}: `, inTargetLanguage(answer.text));
  const notes = result.parsed.diagnostics.map(({ message }) => message).filter(Boolean);
  const extras = [modelLine];
  if (notes.length > 0) {
    const note = document.createElement('p');
    note.className = 'result-note';
    note.textContent = notes.join(' ');
    extras.push(note);
  }
  showResult(resultView({
    kind: 'win',
    points: result.points,
    turns: result.turns,
    distance: result.distance,
    simplest: { turns: task.route.turns, distance: task.route.distance },
  }, getLanguage(language).travelerLines), extras);
  showMap(overlayForResult(result, { showModel: result.points === 1 }));
  finishAnswer();
});

elements.skip.addEventListener(DOM_EVENTS.CLICK, () => {
  if (stage === 'gaps') beginTask({ moveFocus: true });
});
elements.next.addEventListener(DOM_EVENTS.CLICK, () => {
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
  previousTaskPair = null;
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
