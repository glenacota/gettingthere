import { failureMessage } from './failure-messages.js';

/**
 * Turns one answer's outcome into the words, marks and steps the result card shows.
 *
 * Kept free of DOM so the copy and the win/lose rules can be tested directly.
 * The traveler's expression is part of the view so the bubble and the portrait never disagree.
 * The traveler's line comes in the learner's target language; the card copy stays in English.
 */

/** Step statuses shared by the outcome mapping, the view rules and the card renderer. */
export const STEP_STATUS = Object.freeze({ OK: 'ok', BAD: 'bad', SKIPPED: 'skipped' });
export const STEP_STATUSES = Object.freeze(Object.values(STEP_STATUS));

// Distances come from authored lengths, so show one decimal at most.
function roundDistance(value) {
  return Math.round(value * 10) / 10;
}

function loseTitle(stopped, failedAt) {
  if (stopped) return 'Not there yet';
  // A blocked walk with no failing instruction means it could not start at all.
  if (failedAt === null) return 'The directions cannot be followed';
  return `Instruction ${failedAt + 1} cannot be followed`;
}

function winView({ points, turns, distance, simplest }, lines) {
  if (points !== 1 && points !== 2) throw new RangeError('A win is worth 1 or 2 points.');
  const simplestRoute = points === 2;
  return {
    tone: 'win',
    // Any arrival is a correct answer, so the traveler smiles whichever route it was.
    expression: 'smile',
    line: simplestRoute ? lines.simplest : lines.longer,
    icon: '✓',
    title: simplestRoute
      ? 'Best route'
      : 'A simpler route exists',
    badge: { text: simplestRoute ? '+2 points' : '+1 point', tone: simplestRoute ? 'full' : 'half' },
    body: simplestRoute
      ? 'Nothing with fewer turns, or the same turns and less distance, exists.'
      : 'Your route works. The dashed route has fewer turns, or the same turns and less distance.',
    chips: [
      { label: 'Turns', value: `${turns} (simplest ${simplest.turns})` },
      { label: 'Distance', value: `${roundDistance(distance)} (simplest ${roundDistance(simplest.distance)})` },
    ],
    steps: [],
  };
}

function loseView({ kind, location, failedAt, steps }, lines) {
  const stopped = kind === 'stopped';
  return {
    tone: 'lose',
    expression: 'skeptical',
    line: stopped ? lines.stopped : lines.blocked,
    icon: '✕',
    title: loseTitle(stopped, failedAt),
    badge: { text: '0 points', tone: 'none' },
    body: stopped
      ? `Your walk ends at ${location}, not the destination.`
      : `Your walk stops at ${location}.`,
    chips: [],
    steps,
  };
}

function unparsedView({ messages }, lines) {
  return {
    tone: 'lose',
    expression: 'skeptical',
    line: lines.unparsed,
    icon: '?',
    title: 'Some directions were not recognized',
    badge: { text: 'No walk yet', tone: 'none' },
    body: messages.length > 0 ? messages.join(' ') : 'Check the spelling and try again.',
    chips: [],
    steps: [],
  };
}

/**
 * One step per instruction: followed before the failure, the failing one with its reason,
 * the rest not reached. A route that stopped short has no failing instruction, so every
 * step counts as followed.
 *
 * @param {{ simulation: object, parsed: object }} result a check result from evaluateDirections
 * @param {(instruction: object) => string} renderInstruction words one parsed instruction
 */
export function stepsFor({ simulation, parsed }, renderInstruction) {
  return parsed.instructions.map((instruction, index) => {
    const text = renderInstruction(instruction);
    if (simulation.failedAt === null || index < simulation.failedAt) {
      return { status: STEP_STATUS.OK, text, note: '' };
    }
    if (index === simulation.failedAt) {
      return { status: STEP_STATUS.BAD, text, note: failureMessage(simulation.reason) };
    }
    return { status: STEP_STATUS.SKIPPED, text, note: '' };
  });
}

/**
 * The lose outcome for resultView() from a failed walk.
 *
 * @param {{ simulation: object, parsed: object }} result a check result from evaluateDirections
 * @param {{ renderInstruction: (instruction: object) => string, stopLocation: string }} context
 *   how to word one instruction, and the learner-facing name of where the walk stopped
 */
export function loseOutcome({ simulation, parsed }, { renderInstruction, stopLocation }) {
  return {
    kind: simulation.status === 'stopped_short' ? 'stopped' : 'blocked',
    location: stopLocation,
    failedAt: simulation.failedAt,
    steps: stepsFor({ simulation, parsed }, renderInstruction),
  };
}

/**
 * Learner-facing diagnostics for directions that did not parse.
 * @param {{ diagnostics: Array<{ clause?: string, message: string }> }} parsed
 * @returns {string[]}
 */
export function unparsedMessages(parsed) {
  return parsed.diagnostics.map(({ clause, message }) =>
    `${clause ? `“${clause}”: ` : ''}${message}`);
}

/**
 * Build the result card for one check of the learner's answer.
 *
 * @param {object} outcome
 *   { kind: 'win', points, turns, distance, simplest: { turns, distance } }
 *   { kind: 'stopped' | 'blocked', location, failedAt, steps }
 *   { kind: 'unparsed', messages }
 * @param {object} lines the traveler's reactions for the target language (see src/languages)
 */
export function resultView(outcome, lines) {
  if (!lines) throw new TypeError('resultView needs the traveler lines for a language.');
  switch (outcome.kind) {
    case 'win':
      return winView(outcome, lines);
    case 'stopped':
    case 'blocked':
      for (const step of outcome.steps) {
        if (!STEP_STATUSES.includes(step.status)) throw new RangeError(`Unknown step status: ${step.status}`);
      }
      return loseView(outcome, lines);
    case 'unparsed':
      return unparsedView(outcome, lines);
    default:
      throw new TypeError(`Unknown result kind: ${outcome.kind}`);
  }
}
