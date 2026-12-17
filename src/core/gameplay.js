import { CARDINAL_DIRECTIONS, getSegmentAtJunction, getSegmentDirection, turnHeading } from './graph.js';
import { createRoutePlanner } from './routing.js';
import { sideWhenWalking, simulateInstructions } from './simulation.js';

const MIN_TURNS = 1;
const MAX_TURNS = 2;
// Six sentences is as much as a player can hold in mind while planning an answer.
const MAX_INSTRUCTIONS = 6;
const MAX_CHOICES = 3;
const COMMAND_CHOICES = Object.freeze([
  Object.freeze({ type: 'STRAIGHT' }),
  Object.freeze({ type: 'UNTIL', target: 'junction' }),
  Object.freeze({ type: 'ALONG', feature: 'river' }),
]);

function directionForTraversal(town, traversal) {
  const segment = town.segments.find(({ id }) => id === traversal.segmentId);
  const from = town.junctions.find(({ id }) => id === segment.from);
  const to = town.junctions.find(({ id }) => id === segment.to);
  const direction = getSegmentDirection(from, to);
  return traversal.toPosition > traversal.fromPosition ? direction : turnHeading(direction, 'around');
}

function legalHeadings(town, anchor) {
  if (anchor.type === 'junction') {
    return CARDINAL_DIRECTIONS.filter((heading) => getSegmentAtJunction(town, anchor.junctionId, heading));
  }
  const segment = town.segments.find(({ id }) => id === anchor.segmentId);
  const from = town.junctions.find(({ id }) => id === segment.from);
  const to = town.junctions.find(({ id }) => id === segment.to);
  const direction = getSegmentDirection(from, to);
  return [direction, turnHeading(direction, 'around')];
}

// A street landmark strictly inside a full-street traversal is passed on the way.
// The first one in walking order is named; PASS then runs to the junction at the end.
function landmarkPassedOn(town, traversal, destination) {
  const walkingForward = traversal.toPosition > traversal.fromPosition;
  const between = (position) => (walkingForward
    ? position > traversal.fromPosition && position < traversal.toPosition
    : position < traversal.fromPosition && position > traversal.toPosition);
  const passed = town.landmarks
    .filter(({ id, anchor }) => id !== destination.id
      && anchor.type === 'segment'
      && anchor.segmentId === traversal.segmentId
      && between(anchor.position))
    .sort((a, b) => (walkingForward
      ? a.anchor.position - b.anchor.position
      : b.anchor.position - a.anchor.position));
  return passed[0] ?? null;
}

function modelInstructions(town, route, destination) {
  const instructions = [];
  let heading = route.startHeading;
  for (const traversal of route.traversals) {
    const direction = directionForTraversal(town, traversal);
    if (direction === turnHeading(heading, 'around')) return null;
    if (direction !== heading) {
      instructions.push({
        type: 'TURN',
        turn: direction === turnHeading(heading, 'left') ? 'left' : 'right',
      });
    }
    heading = direction;
    const endsAtJunction = traversal.toPosition === 0 || traversal.toPosition === 1;
    if (!endsAtJunction) {
      instructions.push({ type: 'UNTIL', landmark: destination.id });
      continue;
    }
    const passed = landmarkPassedOn(town, traversal, destination);
    // Name a junction destination so the last step tells the learner where they end up.
    const arrivesAtDestination = traversal === route.traversals.at(-1)
      && destination.anchor.type === 'junction';
    if (passed) {
      instructions.push({ type: 'PASS', landmark: passed.id, side: sideWhenWalking(passed.anchor.side, traversal) });
    } else {
      instructions.push(arrivesAtDestination
        ? { type: 'UNTIL', landmark: destination.id }
        : { type: 'STRAIGHT' });
    }
  }
  return instructions;
}

function candidatesForSlot(slot, town) {
  switch (slot.slotType) {
    case 'turn': return ['left', 'right', 'around'];
    case 'side': return ['left', 'right'];
    case 'crossing': return ['bridge', 'street'];
    case 'ordinal': return [slot.value, 1, 2, 3];
    case 'landmark': return town.landmarks.map(({ id }) => id);
    case 'command': return [slot.value, ...COMMAND_CHOICES];
    default: throw new Error(`Unknown gap slot type: ${slot.slotType}`);
  }
}

function gapOptions(slot, town) {
  const values = [slot.value, ...candidatesForSlot(slot, town)];
  const unique = new Map();
  for (const value of values) {
    const text = slot.renderValue(value);
    if (!unique.has(text)) unique.set(text, { value, text });
  }
  return [...unique.values()];
}

/**
 * Enumerate tasks whose simplest route has a playable model and gap-fill choices.
 */
export function createTaskPool(town, pack) {
  const planner = createRoutePlanner(town);
  const pairs = [];
  for (const start of town.landmarks) {
    for (const destination of town.landmarks) {
      if (start.id === destination.id) continue;
      const tasks = [];
      for (const heading of legalHeadings(town, start.anchor)) {
        const route = planner.route(start.anchor, destination.anchor, heading);
        if (!route || route.turns < MIN_TURNS || route.turns > MAX_TURNS) continue;
        const instructions = modelInstructions(town, route, destination);
        if (!instructions || instructions.length > MAX_INSTRUCTIONS) continue;
        // The model answer is shown composed; the gap-fill pieces stay one sentence each.
        const text = pack.render(instructions, town, { compose: true });
        const parsed = pack.parse(text, town);
        if (!parsed.success || !simulateInstructions(town, start.anchor, destination.id, heading, parsed.instructions).success) continue;
        const templates = pack.gapFillTemplates(instructions, town);
        const slots = templates.map((template) => {
          const index = template.parts.findIndex((part) => part.type === 'slot');
          const slot = template.parts[index];
          return { index, options: gapOptions(slot, town) };
        });
        if (slots.some(({ index, options }) => index < 0 || options.length < 2)) continue;
        tasks.push({ start, destination, heading, route, instructions, text, templates, slots });
      }
      if (tasks.length) pairs.push({ startId: start.id, destinationId: destination.id, tasks });
    }
  }
  return pairs;
}

/** Create a deterministic random number generator for a session seed. */
export function seededRandom(seed) {
  let state = 2166136261;
  for (const char of seed) {
    state ^= char.codePointAt(0);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Choose a pair, heading, and shuffled gap choices without repeating the previous pair. */
export function chooseTask(pool, random, previous = null) {
  if (!pool.length) throw new Error('No playable tasks are available.');
  const alternatives = pool.filter((pair) => !previous ||
    pair.startId !== previous.startId || pair.destinationId !== previous.destinationId);
  const eligible = alternatives.length ? alternatives : pool;
  const pair = eligible[Math.floor(random() * eligible.length)];
  const task = pair.tasks[Math.floor(random() * pair.tasks.length)];
  const gaps = task.slots.map(({ index, options }) => ({
    index,
    choices: shuffle([options[0], ...shuffle(options.slice(1), random).slice(0, MAX_CHOICES - 1)], random),
  }));
  return { ...task, gaps };
}

/** Reconstruct text from the chosen gap values and visible template parts. */
export function renderGapDirections(task, choices) {
  return task.templates.map((template, instructionIndex) => {
    const body = template.parts.map((part, partIndex) => {
      if (part.type === 'text') return part.text;
      const choice = partIndex === task.gaps[instructionIndex].index
        ? task.gaps[instructionIndex].choices[choices[instructionIndex]]
        : { value: part.value };
      if (!choice) throw new Error('Choose an answer for every gap.');
      return part.renderValue(choice.value);
    }).join('');
    return template.prefix + template.formatFirstPart(body);
  }).join(' ');
}

/** Parse and simulate an answer; valid routes are scored against the simplest route. */
export function evaluateDirections(town, pack, task, text) {
  const parsed = pack.parse(text, town);
  if (!parsed.success) return { parsed, simulation: null, points: 0 };
  const simulation = simulateInstructions(town, task.start.anchor, task.destination.id, task.heading, parsed.instructions);
  if (!simulation.success) return { parsed, simulation, points: 0 };
  let heading = task.heading;
  let turns = 0;
  let distance = 0;
  for (const traversal of simulation.traversedSegments) {
    const direction = directionForTraversal(town, traversal);
    if (direction !== heading) turns += 1;
    heading = direction;
    distance += traversal.distance;
  }
  const tolerance = 1e-9 * Math.max(1, Math.abs(task.route.distance));
  const simplest = turns === task.route.turns && Math.abs(distance - task.route.distance) <= tolerance;
  return { parsed, simulation, points: simplest ? 2 : 1, turns, distance };
}
