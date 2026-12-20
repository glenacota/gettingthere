import { CARDINAL_DIRECTIONS, turnHeading } from './directions.js';
import { INSTRUCTION_TYPES } from './instruction-types.js';
import { SIDES } from './sides.js';
import { createRoutePlanner, shortestWalkDistance } from './routing.js';
import { createTownIndex } from './town-index.js';
import { sideWhenWalking, simulateInstructions } from './simulation.js';

const MIN_TURNS = 1;
const MAX_TURNS = 2;
// The learner types the answer row by row; four rows keeps a task short enough to finish in one sitting.
const MAX_INSTRUCTIONS = 4;
const MAX_CHOICES = 3;
// A model route more than a quarter longer than the shortest walk is a detour, not the obvious way.
const MAX_ROUTE_DETOUR = 1.25;
// Enough nearby landmarks to keep menus varied without offering half the town.
const LANDMARK_CANDIDATE_LIMIT = 8;
// A U-turn is never a model step, so offering one only marks the row as a turn.
const TURN_CHOICES = Object.freeze([
  Object.freeze({ type: INSTRUCTION_TYPES.TURN, turn: 'left' }),
  Object.freeze({ type: INSTRUCTION_TYPES.TURN, turn: 'right' }),
]);
const STRAIGHT_CHOICE = Object.freeze({ type: INSTRUCTION_TYPES.STRAIGHT });
// Half the tasks take one phrasing enrichment, rotating so every reachable form gets coverage.
// CROSS and ALONG are absent: no simplest Riverside route crosses a bridge or follows the river.
// ARRIVE is paused: its only menu contrast is "go straight", so the row is answerable without the
// map until it has a real alternative. The instruction stays supported by the packs and simulation.
const MODEL_STYLES = Object.freeze([
  'base',
  'turn-at',
  'until-junction',
]);

function directionForTraversal(index, traversal) {
  const direction = index.directionsBySegment.get(traversal.segmentId);
  return traversal.toPosition > traversal.fromPosition ? direction : turnHeading(direction, 'around');
}

function legalHeadings(index, anchor) {
  if (anchor.type === 'junction') {
    return CARDINAL_DIRECTIONS.filter((heading) => index.segmentAt(anchor.junctionId, heading));
  }
  const direction = index.directionsBySegment.get(anchor.segmentId);
  return [direction, turnHeading(direction, 'around')];
}

function landmarkPassedOn(landmarks, traversal, destination) {
  const walkingForward = traversal.toPosition > traversal.fromPosition;
  const between = (position) => (walkingForward
    ? position > traversal.fromPosition && position < traversal.toPosition
    : position < traversal.fromPosition && position > traversal.toPosition);
  const passed = landmarks
    .filter(({ id, anchor }) => id !== destination.id
      && anchor.type === 'segment'
      && anchor.segmentId === traversal.segmentId
      && between(anchor.position))
    .sort((a, b) => (walkingForward
      ? a.anchor.position - b.anchor.position
      : b.anchor.position - a.anchor.position));
  return passed[0] ?? null;
}

function landmarkAtJunction(index, junctionId) {
  return index.landmarks.find(({ anchor }) =>
    anchor.type === 'junction' && anchor.junctionId === junctionId) ?? null;
}

// The junction the walker stands on before the first traversal, or null when starting mid-segment.
function startJunctionId(index, route) {
  const first = route.traversals[0];
  if (!first || (first.fromPosition !== 0 && first.fromPosition !== 1)) return null;
  const segment = index.segmentsById.get(first.segmentId);
  return first.fromPosition === 0 ? segment.from : segment.to;
}

function endsAtJunction(traversal) {
  return traversal.toPosition === 0 || traversal.toPosition === 1;
}

// Repeated passing rows add words without adding a decision, so keep the one nearest a turn.
// A PASS ends at the next junction, so a dropped pass can become STRAIGHT without moving differently.
function capPassingRows(instructions) {
  const passIndexes = [];
  const turnIndexes = [];
  instructions.forEach((instruction, index) => {
    if (instruction.type === INSTRUCTION_TYPES.PASS) passIndexes.push(index);
    if (instruction.type === INSTRUCTION_TYPES.TURN || instruction.type === INSTRUCTION_TYPES.TURN_AT) turnIndexes.push(index);
  });
  if (passIndexes.length < 2) return;
  // With no turn to approach, the last pass is the one nearest the destination.
  const distanceToTurn = (index) => (turnIndexes.length
    ? Math.min(...turnIndexes.map((turn) => Math.abs(turn - index)))
    : -index);
  let keep = passIndexes[0];
  for (const index of passIndexes) {
    if (distanceToTurn(index) < distanceToTurn(keep)) keep = index;
  }
  for (const index of passIndexes) {
    if (index !== keep) instructions[index] = { type: INSTRUCTION_TYPES.STRAIGHT };
  }
}

// A STRAIGHT followed by a TURN is one junction turn. Folding after the pass cap also catches
// a pass that just became STRAIGHT.
function foldStraightTurns(instructions) {
  for (let index = 1; index < instructions.length; index += 1) {
    const previous = instructions[index - 1];
    const current = instructions[index];
    if (previous.type !== INSTRUCTION_TYPES.STRAIGHT || current.type !== INSTRUCTION_TYPES.TURN) continue;
    instructions[index - 1] = { type: INSTRUCTION_TYPES.TURN_AT_JUNCTION, n: 1, turn: current.turn };
    instructions.splice(index, 1);
    index -= 1;
  }
}

// A straight run is one decision, so one counted row replaces several.
function mergeStraights(instructions) {
  const merged = [];
  for (const instruction of instructions) {
    const last = merged[merged.length - 1];
    if (instruction.type === INSTRUCTION_TYPES.STRAIGHT && last?.type === INSTRUCTION_TYPES.STRAIGHT) {
      merged[merged.length - 1] = {
        type: INSTRUCTION_TYPES.STRAIGHT,
        n: (last.n ?? 1) + (instruction.n ?? 1),
      };
    } else {
      merged.push(instruction);
    }
  }
  return merged;
}

function modelInstructions(index, route, destination, style = 'base') {
  const instructions = [];
  const traversals = route.traversals;
  let heading = route.startHeading;
  let junctionId = startJunctionId(index, route);
  let styleUsed = false;

  for (let position = 0; position < traversals.length; position += 1) {
    const traversal = traversals[position];
    const direction = directionForTraversal(index, traversal);
    if (direction === turnHeading(heading, 'around')) return null;
    if (direction !== heading) {
      const turn = direction === turnHeading(heading, 'left') ? 'left' : 'right';
      const landmark = style === 'turn-at' && !styleUsed && junctionId
        ? landmarkAtJunction(index, junctionId)
        : null;
      if (landmark) {
        instructions.push({ type: INSTRUCTION_TYPES.TURN_AT, landmark: landmark.id, side: turn });
        styleUsed = true;
      } else {
        instructions.push({ type: INSTRUCTION_TYPES.TURN, turn });
      }
    }
    heading = direction;

    if (!endsAtJunction(traversal)) {
      instructions.push({ type: INSTRUCTION_TYPES.UNTIL, landmark: destination.id });
      junctionId = null;
      continue;
    }

    const passed = landmarkPassedOn(index.landmarks, traversal, destination);
    // Name a junction destination so the last step tells the learner where they end up.
    const arrivesAtDestination = position === traversals.length - 1
      && destination.anchor.type === 'junction';
    if (passed) {
      instructions.push({ type: INSTRUCTION_TYPES.PASS, landmark: passed.id, side: sideWhenWalking(passed.anchor.side, traversal) });
      if (arrivesAtDestination) {
        // Passing a landmark on the last segment must not swallow the destination.
        // At the row cap, the destination replaces the pass instead of adding a row.
        if (instructions.length < MAX_INSTRUCTIONS) {
          instructions.push({ type: INSTRUCTION_TYPES.UNTIL, landmark: destination.id });
        } else {
          instructions[instructions.length - 1] = { type: INSTRUCTION_TYPES.UNTIL, landmark: destination.id };
        }
      }
    } else if (style === 'until-junction' && !styleUsed && !arrivesAtDestination) {
      instructions.push({ type: INSTRUCTION_TYPES.UNTIL, target: 'junction' });
      styleUsed = true;
    } else {
      instructions.push(arrivesAtDestination
        ? { type: INSTRUCTION_TYPES.UNTIL, landmark: destination.id }
        : { type: INSTRUCTION_TYPES.STRAIGHT });
    }
    junctionId = traversal.nextJunctionId;
  }

  capPassingRows(instructions);
  foldStraightTurns(instructions);
  const merged = mergeStraights(instructions);
  if (style === 'arrive' && merged.length < MAX_INSTRUCTIONS) {
    merged.push({ type: INSTRUCTION_TYPES.ARRIVE });
  }
  return merged;
}

// A sided PASS or UNTIL names a side of a street, so only landmarks on a street can be spoken there.
// Junction landmarks would produce a sentence the parser rejects.
function landmarkCandidates(index, instruction, { startId, destinationId }) {
  // Only PASS and UNTIL put a side on a street landmark; TURN_AT names a junction landmark.
  const needsStreet = instruction.side !== undefined
    && (instruction.type === INSTRUCTION_TYPES.PASS || instruction.type === INSTRUCTION_TYPES.UNTIL);
  // The closing step may name the destination; earlier steps must not send the walker to the goal
  // or back to where it started. TURN_AT may name the junction the walker already stands on.
  const closesAtDestination = instruction.type === INSTRUCTION_TYPES.UNTIL && instruction.landmark === destinationId;
  const allowed = index.landmarks.filter(({ id, anchor }) =>
    id === instruction.landmark
    || ((id !== startId || instruction.type === INSTRUCTION_TYPES.TURN_AT)
      && (id !== destinationId || closesAtDestination)
      && (!needsStreet || anchor.type === 'segment')));
  const correct = allowed.find(({ id }) => id === instruction.landmark);
  if (!correct) return allowed.map(({ id }) => id);
  return nearbyLandmarks(index, correct, allowed).map(({ id }) => id);
}

function junctionDistances(index, seeds) {
  const distances = new Map(seeds.map((id) => [id, 0]));
  const queue = [...seeds];
  while (queue.length) {
    const id = queue.shift();
    for (const exit of Object.values(index.exitsByJunction.get(id) ?? {})) {
      if (distances.has(exit.junctionId)) continue;
      distances.set(exit.junctionId, distances.get(id) + 1);
      queue.push(exit.junctionId);
    }
  }
  return distances;
}

function proximityToAnchor(index, landmark, targetAnchor, distances) {
  if (landmark.anchor.type === 'junction') return distances.get(landmark.anchor.junctionId) ?? Infinity;
  if (targetAnchor.type === 'segment' && landmark.anchor.segmentId === targetAnchor.segmentId) return 0;
  const segment = index.segmentsById.get(landmark.anchor.segmentId);
  return 1 + Math.min(distances.get(segment.from) ?? Infinity, distances.get(segment.to) ?? Infinity);
}

// Plausible distractors sit near the street being walked, not on the other side of town.
function nearbyLandmarks(index, correct, pool) {
  const targetAnchor = correct.anchor;
  const seeds = targetAnchor.type === 'junction'
    ? [targetAnchor.junctionId]
    : [index.segmentsById.get(targetAnchor.segmentId).from, index.segmentsById.get(targetAnchor.segmentId).to];
  const distances = junctionDistances(index, seeds);
  return [...pool]
    .map((landmark) => ({ landmark, distance: proximityToAnchor(index, landmark, targetAnchor, distances) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, LANDMARK_CANDIDATE_LIMIT)
    .map(({ landmark }) => landmark);
}

// STRAIGHT, UNTIL junction and ALONG can all move the same single segment, so the command menu
// contrasts the instruction with turns instead of offering a command that may mean the same thing.
function commandChoices(instruction) {
  // A turn at the goal keeps the walker there, so ARRIVE is only distinguished from moving away.
  if (instruction.type === INSTRUCTION_TYPES.ARRIVE) return [STRAIGHT_CHOICE];
  return TURN_CHOICES.filter(({ turn }) => instruction.type !== INSTRUCTION_TYPES.TURN || instruction.turn !== turn);
}

function candidatesForSlot(slot, index, instruction, task) {
  switch (slot.slotType) {
    case 'turn': return ['left', 'right'];
    case 'side': return [SIDES.LEFT, SIDES.RIGHT];
    case 'crossing': return ['bridge', 'street'];
    case 'ordinal': return [slot.value, 1, 2, 3];
    case 'landmark': return landmarkCandidates(index, instruction, task);
    case 'command': return commandChoices(slot.value);
    default: throw new Error(`Unknown gap slot type: ${slot.slotType}`);
  }
}

function gapOptions(slot, index, instruction, task) {
  const values = [slot.value, ...candidatesForSlot(slot, index, instruction, task)];
  const unique = new Map();
  for (const value of values) {
    const text = slot.renderValue(value);
    if (!unique.has(text)) unique.set(text, { value, text });
  }
  return [...unique.values()];
}

/** Every playable start/destination pair with its tasks, built once per Town and language. */
export function createTaskPool(town, pack) {
  const townIndex = createTownIndex(town);
  const planner = createRoutePlanner(townIndex);
  const pairs = [];
  const styleUses = new Map(MODEL_STYLES.map((style) => [style, 0]));
  let routeCount = 0;
  for (const start of townIndex.landmarks) {
    for (const destination of townIndex.landmarks) {
      if (start.id === destination.id) continue;
      const shortest = shortestWalkDistance(townIndex, start.anchor, destination.anchor);
      const tasks = [];
      for (const heading of legalHeadings(townIndex, start.anchor)) {
        const route = planner.route(start.anchor, destination.anchor, heading);
        if (!route || route.turns < MIN_TURNS || route.turns > MAX_TURNS) continue;
        if (route.distance > MAX_ROUTE_DETOUR * shortest) continue;
        const base = modelInstructions(townIndex, route, destination, 'base');
        let instructions = base;
        // Keep half the tasks in the plain form, and let the other half take the least-used
        // style that actually applies, so rare forms (named junctions) are not starved.
        if (routeCount % 2 === 0) {
          const styles = MODEL_STYLES
            .filter((style) => style !== 'base')
            .sort((a, b) => styleUses.get(a) - styleUses.get(b)
              || MODEL_STYLES.indexOf(a) - MODEL_STYLES.indexOf(b));
          for (const style of styles) {
            const candidate = modelInstructions(townIndex, route, destination, style);
            if (candidate && JSON.stringify(candidate) !== JSON.stringify(base)) {
              instructions = candidate;
              styleUses.set(style, styleUses.get(style) + 1);
              break;
            }
          }
        }
        routeCount += 1;
        if (!instructions || instructions.length > MAX_INSTRUCTIONS) continue;
        // The model answer is shown composed; the gap-fill pieces stay one sentence each.
        const text = pack.render(instructions, town, { compose: true });
        const parsed = pack.parse(text, town);
        if (!parsed.success || !simulateInstructions(townIndex, start.anchor, destination.id, heading, parsed.instructions).success) continue;
        const templates = pack.gapFillTemplates(instructions, town);
        const slots = templates.map((template, instructionIndex) => {
          const index = template.parts.findIndex((part) => part.type === 'slot');
          const slot = template.parts[index];
          return {
            index,
            options: gapOptions(slot, townIndex, instructions[instructionIndex], {
              startId: start.id,
              destinationId: destination.id,
            }),
          };
        });
        if (slots.some(({ index, options }) => index < 0 || options.length < 2)) continue;
        tasks.push({ start, destination, heading, route, instructions, text, templates, slots });
      }
      if (tasks.length) pairs.push({ startId: start.id, destinationId: destination.id, tasks });
    }
  }
  return pairs;
}

/** A deterministic random function in [0, 1) so a seed string reproduces the same tasks. */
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

function menuChoices(options, random) {
  return shuffle([options[0], ...shuffle(options.slice(1), random).slice(0, MAX_CHOICES - 1)], random);
}

function menuKey(choices) {
  return choices.map(({ text }) => text).sort().join('\u0000');
}

/** Pick a task, avoiding the previous start/destination pair when another pair is available. */
export function chooseTask(pool, random, previousTaskPair = null) {
  if (!pool.length) throw new Error('No playable tasks are available.');
  const alternatives = pool.filter((pair) => !previousTaskPair ||
    pair.startId !== previousTaskPair.startId || pair.destinationId !== previousTaskPair.destinationId);
  const eligible = alternatives.length ? alternatives : pool;
  const pair = eligible[Math.floor(random() * eligible.length)];
  const task = pair.tasks[Math.floor(random() * pair.tasks.length)];
  const usedMenus = new Set();
  const gaps = task.slots.map(({ index, options }) => {
    let choices = menuChoices(options, random);
    // Re-deal an identical menu while the pool still has another subset to offer.
    for (let attempt = 0; attempt < 3 && usedMenus.has(menuKey(choices)) && options.length > MAX_CHOICES; attempt += 1) {
      choices = menuChoices(options, random);
    }
    usedMenus.add(menuKey(choices));
    return { index, choices };
  });
  return { ...task, gaps };
}

/** The text a gap menu shows for one choice, with the same first-part formatting as the composed sentence. */
export function choiceText(task, instructionIndex, choiceIndex) {
  const text = task.gaps[instructionIndex].choices[choiceIndex].text;
  return task.gaps[instructionIndex].index === 0
    ? task.templates[instructionIndex].formatFirstPart(text)
    : text;
}

/** Compose the directions sentence from the learner's choices for each gap. */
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

/** Parse and simulate one answer, then score it against the task's route. */
export function evaluateDirections(town, pack, task, text) {
  const townIndex = createTownIndex(town);
  const parsed = pack.parse(text, town);
  if (!parsed.success) return { parsed, simulation: null, points: 0 };
  const simulation = simulateInstructions(townIndex, task.start.anchor, task.destination.id, task.heading, parsed.instructions);
  if (!simulation.success) return { parsed, simulation, points: 0 };
  let heading = task.heading;
  let turns = 0;
  let distance = 0;
  for (const traversal of simulation.traversedSegments) {
    const direction = directionForTraversal(townIndex, traversal);
    if (direction !== heading) turns += 1;
    heading = direction;
    distance += traversal.distance;
  }
  const tolerance = 1e-9 * Math.max(1, Math.abs(task.route.distance));
  const simplest = turns === task.route.turns && Math.abs(distance - task.route.distance) <= tolerance;
  return { parsed, simulation, points: simplest ? 2 : 1, turns, distance };
}
