import { englishMapLabels } from './map-labels.js';
import { INSTRUCTION_TYPES } from '../../core/instruction-types.js';
import { SIDES, assertSide, isSide } from '../../core/sides.js';
import {
  SLOT_TYPES,
  createLandmarkLookup,
  createLanguagePack,
  createNumberWords,
  isRecord,
  landmarkParseResult,
  makeTemplate,
  normalizeText,
  requireSegmentLandmark,
  slotPart,
  splitUnitsIntoClauses,
  textPart,
} from '../shared/index.js';

/** English map labels with the string shape required by the map renderer. */
export const labels = englishMapLabels;

// English has no grammatical gender. Every kind with a label is renderable, which is what the
// shared lookup checks for, so each kind maps to true.
export const landmarkGenders = Object.freeze(
  Object.fromEntries(Object.keys(labels.landmarks).map((kind) => [kind, true])),
);

const ORDINAL_WORDS = Object.freeze([
  'first', 'second', 'third', 'fourth', 'fifth', 'sixth',
  'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth',
]);

const CARDINAL_WORDS = Object.freeze([
  'two', 'three', 'four', 'five', 'six', 'seven',
  'eight', 'nine', 'ten', 'eleven', 'twelve',
]);

// "11th", "12th" and "13th" all take "th"; otherwise the last digit decides.
function ordinalSuffix(n) {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return 'th';
  return { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th';
}

const { ordinalText, ordinalValue, cardinalText, cardinalValue } = createNumberWords({
  ordinals: ORDINAL_WORDS,
  cardinals: CARDINAL_WORDS,
  ordinalDigits: (n) => `${n}${ordinalSuffix(n)}`,
  ordinalDigitPattern: /^(\d+)(?:st|nd|rd|th)$/,
});

// Game sentences only: the parser does not offer typo hints, so the messages stay plain.
const DIAGNOSTIC_MESSAGES = Object.freeze({
  ambiguousLandmark: 'Several places match. Use the full name of the one you mean.',
  arriveNotFinal: '“You have arrived” must be the last sentence.',
  emptyDirections: 'Enter some directions.',
  invalidTown: 'These places could not be read from this town.',
  invalidText: 'Directions must be text.',
  unrecognizedText: 'This sentence was not recognized.',
  typoSuggestion: (suggestion) => `Did you mean “${suggestion}”?`,
});

const requireLandmark = createLandmarkLookup({ labels, landmarkGenders, languageName: 'English' });

function lowerFirst(text) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

// A plain kind is lower case inside a sentence ("the post office"). A named landmark keeps its
// kind as written, like a proper name ("the Cafe Brückenkante"), and a name that already ends in
// the kind is used alone ("the Rosenpark").
function landmarkNoun(landmark) {
  const label = labels.landmarks[landmark.kind];
  if (!landmark.name) return label.toLowerCase();
  if (normalize(landmark.name).endsWith(normalize(label))) return landmark.name;
  return `${label} ${landmark.name}`;
}

function theLandmark(landmark) {
  return `the ${landmarkNoun(landmark)}`;
}

function sideName(side) {
  return assertSide(side) === SIDES.LEFT ? 'left' : 'right';
}

function sideOf(word) {
  return word === 'left' ? SIDES.LEFT : SIDES.RIGHT;
}

// One renderer per instruction type; each validates its own fields.
const RENDERERS = Object.freeze({
  [INSTRUCTION_TYPES.TURN]: (instruction) => {
    if (instruction.turn === 'around') return 'Turn around.';
    return `Turn ${turnWord(instruction.turn, 'TURN requires left, right, or around.')}.`;
  },
  [INSTRUCTION_TYPES.STRAIGHT]: (instruction, town, context) => {
    const count = instruction.n ?? 1;
    if (!Number.isSafeInteger(count) || count < 1) {
      throw new RangeError('STRAIGHT requires a positive integer count.');
    }
    if (count > 1) return `Go straight for ${cardinalText(count)} intersections.`;
    // A second straight sentence in a row reads as a continuation, not a new command.
    return context.previous?.type === INSTRUCTION_TYPES.STRAIGHT ? 'Keep going straight.' : 'Go straight.';
  },
  [INSTRUCTION_TYPES.TAKE_NTH]: (instruction) => {
    if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
      throw new RangeError('TAKE_NTH requires a positive integer n.');
    }
    assertSide(instruction.side, 'TAKE_NTH requires left or right.');
    return `Take the ${ordinalText(instruction.n)} street on the ${sideName(instruction.side)}.`;
  },
  [INSTRUCTION_TYPES.TURN_AT]: (instruction, town) => {
    assertSide(instruction.side, 'TURN_AT requires left or right.');
    return `Turn ${sideName(instruction.side)} at ${theLandmark(requireLandmark(town, instruction.landmark))}.`;
  },
  [INSTRUCTION_TYPES.UNTIL]: (instruction, town) => {
    if (instruction.target === 'junction') return 'Walk until you reach the next junction.';
    if (typeof instruction.landmark !== 'string') throw new TypeError('UNTIL requires a landmark or junction target.');
    const landmark = requireLandmark(town, instruction.landmark);
    if (instruction.side === undefined) return `Walk until you reach ${theLandmark(landmark)}.`;
    return `Walk until you reach ${theLandmark(requireSegmentLandmark(landmark))} on the ${sideName(instruction.side)}.`;
  },
  [INSTRUCTION_TYPES.PASS]: (instruction, town) => {
    const landmark = requireLandmark(town, instruction.landmark);
    if (instruction.side === undefined) return `Walk past ${theLandmark(landmark)}.`;
    return `Walk past ${theLandmark(requireSegmentLandmark(landmark))} on the ${sideName(instruction.side)}.`;
  },
  [INSTRUCTION_TYPES.TURN_AT_JUNCTION]: (instruction) => {
    if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
      throw new RangeError('TURN_AT_JUNCTION requires a positive integer n.');
    }
    return `Turn ${sideName(instruction.turn)} at the ${ordinalText(instruction.n)} junction.`;
  },
  [INSTRUCTION_TYPES.TURN_AT_END]: (instruction) => `Turn ${sideName(instruction.turn)} at the end of the street.`,
  [INSTRUCTION_TYPES.DESTINATION_IS]: (instruction) => {
    if (instruction.relation === 'ahead') return 'The destination is straight ahead.';
    if (isSide(instruction.relation)) return `The destination is on the ${sideName(instruction.relation)}.`;
    throw new RangeError('DESTINATION_IS requires ahead, left, or right.');
  },
  [INSTRUCTION_TYPES.CROSS]: (instruction) => {
    if (instruction.kind === 'bridge') return 'Cross the bridge.';
    if (instruction.kind === 'street') return 'Cross the street.';
    throw new RangeError('CROSS requires bridge or street.');
  },
  [INSTRUCTION_TYPES.ALONG]: (instruction) => {
    if (instruction.feature !== 'river') throw new RangeError('ALONG requires the river feature.');
    return 'Walk along the river.';
  },
  [INSTRUCTION_TYPES.ARRIVE]: () => 'You have arrived.',
});

function turnWord(turn, message) {
  if (turn === 'left' || turn === 'right') return turn;
  throw new RangeError(message);
}

function renderInstruction(instruction, town, context = {}) {
  if (!isRecord(instruction) || typeof instruction.type !== 'string') {
    throw new TypeError('Instruction must be an object with a type.');
  }
  const renderer = Object.hasOwn(RENDERERS, instruction.type) ? RENDERERS[instruction.type] : null;
  if (!renderer) throw new RangeError(`Unknown instruction type "${instruction.type}".`);
  return renderer(instruction, town, context);
}

// Every sentence after the first follows "Then", so it is no longer capitalized.
// "You have arrived." stands alone: it closes the walk, so it never follows a connector.
function connectorFor(instructions, index) {
  return instructions[index]?.type === INSTRUCTION_TYPES.ARRIVE ? '' : 'Then ';
}

function continueSentence(sentence) {
  return lowerFirst(sentence);
}

function normalize(text) {
  return normalizeText(text);
}

function matchText(text) {
  return normalize(text);
}

// Each sentence is one instruction, optionally led by "Then". Sentences end with a full stop;
// commas and semicolons separate clauses inside one.
function splitUnits(text) {
  return splitUnitsIntoClauses(text, {
    normalize,
    sentencePattern: /\.\s*/,
    parseComposed: () => null,
    splitClauses,
  });
}

function splitClauses(sentence) {
  return sentence
    .split(/[;,]/)
    .map((clause) => clause.replace(/^then\s+/, '').trim())
    .filter(Boolean);
}

// Landmarks are written "the" plus their name. A named landmark is matched by its name first;
// a bare kind matches only when it names exactly one place.
function matchLandmarkPhrase(text, town) {
  if (!text.startsWith('the ')) return { status: 'none' };
  const noun = matchText(text.slice('the '.length));
  const namedMatches = town.landmarks.filter((landmark) => matchText(landmarkNoun(landmark)) === noun);
  const matches = namedMatches.length > 0
    ? namedMatches
    : town.landmarks.filter((landmark) => matchText(labels.landmarks[landmark.kind]) === noun);

  if (matches.length === 0) return { status: 'none' };
  if (matches.length > 1) return { status: 'ambiguous' };
  return { status: 'matched', landmark: matches[0], diagnostics: [] };
}

// Each fixed sentence, in the exact words the renderer uses.
const FIXED_FORMS = Object.freeze({
  'turn left': { type: INSTRUCTION_TYPES.TURN, turn: 'left' },
  'turn right': { type: INSTRUCTION_TYPES.TURN, turn: 'right' },
  'turn around': { type: INSTRUCTION_TYPES.TURN, turn: 'around' },
  'go straight': { type: INSTRUCTION_TYPES.STRAIGHT },
  'keep going straight': { type: INSTRUCTION_TYPES.STRAIGHT },
  'walk until you reach the next junction': { type: INSTRUCTION_TYPES.UNTIL, target: 'junction' },
  'walk along the river': { type: INSTRUCTION_TYPES.ALONG, feature: 'river' },
  'cross the bridge': { type: INSTRUCTION_TYPES.CROSS, kind: 'bridge' },
  'cross the street': { type: INSTRUCTION_TYPES.CROSS, kind: 'street' },
  'you have arrived': { type: INSTRUCTION_TYPES.ARRIVE },
});

function parseFixed(clause) {
  if (!Object.hasOwn(FIXED_FORMS, clause)) return null;
  return { instruction: { ...FIXED_FORMS[clause] }, diagnostics: [] };
}

// "take the second street on the left"
function parseTakeNth(clause) {
  const match = clause.match(/^take the (\S+) street on the (left|right)$/);
  const n = match ? ordinalValue(match[1]) : null;
  if (n === null) return null;
  return { instruction: { type: INSTRUCTION_TYPES.TAKE_NTH, n, side: sideOf(match[2]) }, diagnostics: [] };
}

// "go straight for two intersections"
function parseCountedStraight(clause) {
  const match = clause.match(/^go straight for (\S+) intersections$/);
  const n = match ? cardinalValue(match[1]) : null;
  if (n === null || n < 2) return null;
  return { instruction: { type: INSTRUCTION_TYPES.STRAIGHT, n }, diagnostics: [] };
}

// "the destination is straight ahead" or "the destination is on the left"
function parseDestinationIs(clause) {
  const match = clause.match(/^the destination is (?:straight ahead|on the (left|right))$/);
  if (!match) return null;
  const relation = match[1] ? sideOf(match[1]) : 'ahead';
  return { instruction: { type: INSTRUCTION_TYPES.DESTINATION_IS, relation }, diagnostics: [] };
}

// "turn left at the end of the street"
function parseTurnAtEnd(clause) {
  const match = clause.match(/^turn (left|right) at the end of the street$/);
  if (!match) return null;
  return { instruction: { type: INSTRUCTION_TYPES.TURN_AT_END, turn: sideOf(match[1]) }, diagnostics: [] };
}

// "turn left at the second junction"
function parseTurnAtJunction(clause) {
  const match = clause.match(/^turn (left|right) at the (\S+) junction$/);
  const n = match ? ordinalValue(match[2]) : null;
  if (n === null) return null;
  return { instruction: { type: INSTRUCTION_TYPES.TURN_AT_JUNCTION, n, turn: sideOf(match[1]) }, diagnostics: [] };
}

// "turn left at the station"
function parseTurnAtLandmark(clause, town) {
  const match = clause.match(/^turn (left|right) at (the .+)$/);
  if (!match) return null;
  return landmarkParseResult(
    matchLandmarkPhrase(match[2], town),
    (landmark) => ({ type: INSTRUCTION_TYPES.TURN_AT, landmark: landmark.id, side: sideOf(match[1]) }),
  );
}

// "walk until you reach the station", optionally "... on the left" for a street landmark.
function parseUntil(clause, town) {
  const sided = clause.match(/^walk until you reach (the .+) on the (left|right)$/);
  if (sided) {
    return landmarkParseResult(matchLandmarkPhrase(sided[1], town), (landmark) => (
      landmark.anchor?.type === 'segment'
        ? { type: INSTRUCTION_TYPES.UNTIL, landmark: landmark.id, side: sideOf(sided[2]) }
        : null));
  }
  const match = clause.match(/^walk until you reach (the .+)$/);
  if (!match) return null;
  return landmarkParseResult(
    matchLandmarkPhrase(match[1], town),
    (landmark) => ({ type: INSTRUCTION_TYPES.UNTIL, landmark: landmark.id }),
  );
}

// "walk past the station", optionally "... on the left" for a street landmark.
function parsePass(clause, town) {
  const sided = clause.match(/^walk past (the .+) on the (left|right)$/);
  if (sided) {
    return landmarkParseResult(matchLandmarkPhrase(sided[1], town), (landmark) => (
      landmark.anchor?.type === 'segment'
        ? { type: INSTRUCTION_TYPES.PASS, landmark: landmark.id, side: sideOf(sided[2]) }
        : null));
  }
  const match = clause.match(/^walk past (the .+)$/);
  if (!match) return null;
  return landmarkParseResult(
    matchLandmarkPhrase(match[1], town),
    (landmark) => ({ type: INSTRUCTION_TYPES.PASS, landmark: landmark.id }),
  );
}

// Tried in order: the first parser that recognizes the clause wins.
const CLAUSE_PARSERS = Object.freeze([
  parseFixed,
  parseTakeNth,
  parseCountedStraight,
  parseDestinationIs,
  parseTurnAtEnd,
  parseTurnAtJunction,
  parseTurnAtLandmark,
  parseUntil,
  parsePass,
]);

function parseClause(clause, town) {
  for (const parse of CLAUSE_PARSERS) {
    const result = parse(clause, town);
    if (result) return result;
  }
  return null;
}

// Typed variants are not accepted yet, so the fallback parser and typo search stay empty.
function parseFlexibleClause() {
  return null;
}

function makeCommandTemplate(instruction, town, context = {}) {
  return makeTemplate(instruction, [
    slotPart(SLOT_TYPES.COMMAND, instruction, (value) => renderInstruction(value, town, context)),
  ]);
}

// Landmark slots are filled by id, so the slot resolves the id against the Town it was built for.
function landmarkPart(landmark, town) {
  return slotPart(SLOT_TYPES.LANDMARK, landmark.id, (landmarkId) => (
    theLandmark(requireLandmark(town, landmarkId))));
}

function sidedLandmarkTemplate(instruction, prefix, town) {
  const landmark = requireSegmentLandmark(requireLandmark(town, instruction.landmark));
  return makeTemplate(instruction, [
    textPart(prefix),
    landmarkPart(landmark, town),
    textPart(' on the '),
    slotPart(SLOT_TYPES.SIDE, instruction.side, sideName),
    textPart('.'),
  ]);
}

function ordinalPart(n) {
  return slotPart(SLOT_TYPES.ORDINAL, n, (value) => {
    if (!Number.isSafeInteger(value) || value < 1) throw new RangeError('Ordinal must be positive.');
    return ordinalText(value);
  });
}

// Gap-fill builders, one per instruction type. Each fills the same words render() writes.
// Commands with no slots are shown whole, as one fixed row.
const commandTemplate = (instruction, town, context) => makeCommandTemplate(instruction, town, context);

const GAP_FILL_BUILDERS = Object.freeze({
  [INSTRUCTION_TYPES.STRAIGHT]: commandTemplate,
  [INSTRUCTION_TYPES.ALONG]: commandTemplate,
  [INSTRUCTION_TYPES.ARRIVE]: commandTemplate,
  [INSTRUCTION_TYPES.DESTINATION_IS]: commandTemplate,
  [INSTRUCTION_TYPES.TURN]: (instruction, town) => makeTemplate(instruction, [
    slotPart(SLOT_TYPES.TURN, instruction.turn, (turn) => (
      renderInstruction({ type: INSTRUCTION_TYPES.TURN, turn }, town))),
  ]),
  [INSTRUCTION_TYPES.TAKE_NTH]: (instruction) => makeTemplate(instruction, [
    textPart('Take the '),
    ordinalPart(instruction.n),
    textPart(' street on the '),
    slotPart(SLOT_TYPES.SIDE, instruction.side, sideName),
    textPart('.'),
  ]),
  [INSTRUCTION_TYPES.TURN_AT]: (instruction, town) => makeTemplate(instruction, [
    textPart('Turn '),
    slotPart(SLOT_TYPES.SIDE, instruction.side, sideName),
    textPart(' at '),
    landmarkPart(requireLandmark(town, instruction.landmark), town),
    textPart('.'),
  ]),
  [INSTRUCTION_TYPES.TURN_AT_JUNCTION]: (instruction) => makeTemplate(instruction, [
    textPart('Turn '),
    slotPart(SLOT_TYPES.SIDE, instruction.turn, sideName),
    textPart(' at the '),
    ordinalPart(instruction.n),
    textPart(' junction.'),
  ]),
  [INSTRUCTION_TYPES.TURN_AT_END]: (instruction) => makeTemplate(instruction, [
    textPart('Turn '),
    slotPart(SLOT_TYPES.SIDE, instruction.turn, sideName),
    textPart(' at the end of the street.'),
  ]),
  [INSTRUCTION_TYPES.CROSS]: (instruction) => makeTemplate(instruction, [
    textPart('Cross the '),
    slotPart(SLOT_TYPES.CROSSING, instruction.kind, (kind) => {
      if (kind === 'bridge' || kind === 'street') return kind;
      throw new RangeError('Crossing must be bridge or street.');
    }),
    textPart('.'),
  ]),
  [INSTRUCTION_TYPES.UNTIL]: (instruction, town, context) => {
    if (instruction.target === 'junction') return commandTemplate(instruction, town, context);
    if (instruction.side !== undefined) return sidedLandmarkTemplate(instruction, 'Walk until you reach ', town);
    return makeTemplate(instruction, [
      textPart('Walk until you reach '),
      landmarkPart(requireLandmark(town, instruction.landmark), town),
      textPart('.'),
    ]);
  },
  [INSTRUCTION_TYPES.PASS]: (instruction, town) => {
    if (instruction.side !== undefined) return sidedLandmarkTemplate(instruction, 'Walk past ', town);
    return makeTemplate(instruction, [
      textPart('Walk past '),
      landmarkPart(requireLandmark(town, instruction.landmark), town),
      textPart('.'),
    ]);
  },
});

/**
 * Build the gap-fill template for one English instruction.
 * Each template's filled text equals render() for that instruction.
 */
function gapFillTemplateFor(instruction, town, context = {}) {
  if (!Object.hasOwn(GAP_FILL_BUILDERS, instruction.type)) {
    throw new RangeError(`Unknown instruction type "${instruction.type}".`);
  }
  return GAP_FILL_BUILDERS[instruction.type](instruction, town, context);
}

/** Word the opening question of a Task: where the walker is, and where they want to go. */
function taskQuestion(start, destination) {
  for (const landmark of [start, destination]) {
    if (!labels.landmarks[landmark?.kind]) {
      throw new RangeError('Task landmarks need an English label.');
    }
  }
  return `Excuse me! I'm at ${theLandmark(start)}. How do I get to ${theLandmark(destination)}?`;
}

/** English language pack implementing the shared language-pack contract. */
export const englishLanguagePack = createLanguagePack({
  data: {
    labels,
    landmarkGenders,
    diagnosticMessages: DIAGNOSTIC_MESSAGES,
  },
  parsing: {
    normalize,
    splitUnits,
    splitClauses,
    parseClause,
    parseFlexibleClause,
    typoVocabulary: () => [],
    typoCandidate: () => null,
  },
  rendering: {
    renderInstruction,
    connectorFor,
    continueSentence,
    formatTypoSuggestion: (instructions, town, { render }) => render(instructions, town),
    taskQuestion,
  },
  gapFill: { templateFor: gapFillTemplateFor },
});
