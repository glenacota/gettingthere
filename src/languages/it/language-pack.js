import { italianMapLabels } from './map-labels.js';

/** Italian map labels with the string shape required by the map renderer. */
export const labels = italianMapLabels;

/** Italian grammatical gender by landmark kind. */
export const landmarkGenders = Object.freeze({
  station: 'feminine',
  market: 'masculine',
  cafe: 'masculine',
  park: 'masculine',
  school: 'feminine',
  library: 'feminine',
  church: 'feminine',
  pharmacy: 'feminine',
  museum: 'masculine',
  restaurant: 'masculine',
  kiosk: 'masculine',
  bookshop: 'feminine',
  hotel: 'masculine',
  fountain: 'feminine',
  bakery: 'feminine',
  post_office: 'feminine',
  flower_shop: 'masculine',
  theater: 'masculine',
  harbor: 'masculine',
  town_hall: 'masculine',
  cinema: 'masculine',
  police_station: 'feminine',
  hospital: 'masculine',
  fire_station: 'feminine',
  university: 'feminine',
  monument: 'masculine',
  bank: 'feminine',
  supermarket: 'masculine',
  factory: 'feminine',
  airport: 'masculine',
  bus_station: 'feminine',
  stadium: 'masculine',
  zoo: 'masculine',
  gas_station: 'masculine',
  clock_tower: 'feminine',
  castle: 'masculine',
});

const ORDINAL_WORDS = Object.freeze([
  'prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta',
  'settima', 'ottava', 'nona', 'decima', 'undicesima', 'dodicesima',
]);

// Spoken Italian uses ordinal words; digits are kept for streets beyond twelve.
function ordinalText(n) {
  return n <= ORDINAL_WORDS.length ? ORDINAL_WORDS[n - 1] : `${n}ª`;
}

// User-facing diagnostics are in Italian for the Italian pack.
const DIAGNOSTIC_MESSAGES = Object.freeze({
  ambiguousLandmark: 'Indichi il luogo con il suo nome proprio.',
  arriveNotFinal: '“Arrivato” deve essere l’ultima istruzione.',
  emptyDirections: 'Scriva le indicazioni.',
  invalidTown: 'Non è stato possibile risolvere i luoghi di questa mappa.',
  invalidText: 'Le indicazioni devono essere un testo.',
  grammarNote: 'Controlli l’articolo e la preposizione.',
  informalRegister: 'Ha usato la forma informale. Qui si usa il Lei.',
  unrecognizedText: 'Questa frase non è stata riconosciuta.',
});

const DIAGNOSTIC_CODES = Object.freeze({
  AMBIGUOUS_LANDMARK: 'AMBIGUOUS_LANDMARK',
  ARRIVE_NOT_FINAL: 'ARRIVE_NOT_FINAL',
  EMPTY_DIRECTIONS: 'EMPTY_DIRECTIONS',
  INFORMAL_REGISTER: 'INFORMAL_REGISTER',
  INVALID_TEXT: 'INVALID_TEXT',
  INVALID_TOWN_CONTEXT: 'INVALID_TOWN_CONTEXT',
  TYPO_SUGGESTION: 'TYPO_SUGGESTION',
  UNRECOGNIZED_TEXT: 'UNRECOGNIZED_TEXT',
  WRONG_ARTICLE_OR_CASE: 'WRONG_ARTICLE_OR_CASE',
});

const SLOT_TYPES = Object.freeze({
  COMMAND: 'command',
  CROSSING: 'crossing',
  LANDMARK: 'landmark',
  ORDINAL: 'ordinal',
  SIDE: 'side',
  TURN: 'turn',
});

const VOWELS = 'aeiouàèéìòù';
const VOWEL_INITIAL = new RegExp(`^[${VOWELS}]`, 'i');
const MASCULINE_LO = new RegExp(`^(?:s[^${VOWELS}]|z|gn|ps|x|y)`, 'i');
const SILENT_H = /^h/i;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function makeDiagnostic(code, message, severity = 'error', extra = {}) {
  return { code, message, severity, ...extra };
}

function parseFailure(diagnostics) {
  return { success: false, instructions: [], diagnostics };
}

function isValidTownContext(town) {
  return isRecord(town) && Array.isArray(town.landmarks);
}

function requireLandmark(town, landmarkId) {
  if (!isValidTownContext(town)) {
    throw new TypeError('A Town with landmarks is required to render landmark instructions.');
  }

  const landmark = town.landmarks.find(({ id }) => id === landmarkId);
  if (!landmark) throw new RangeError(`Unknown landmark "${landmarkId}".`);
  if (!labels.landmarks[landmark.kind] || !landmarkGenders[landmark.kind]) {
    throw new RangeError(`No Italian label or gender for landmark kind "${landmark.kind}".`);
  }
  return landmark;
}

function lowerFirst(text) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function landmarkNoun(landmark, { capitalize = false } = {}) {
  const label = labels.landmarks[landmark.kind];
  const display = capitalize ? label : lowerFirst(label);
  if (!landmark.name) return display;
  // A name that already ends in the kind reads as one word, so the kind is not repeated.
  if (normalize(landmark.name).endsWith(normalize(label))) return landmark.name;
  return `${display} ${landmark.name}`;
}

// Definite article with a trailing space, or the elided form without one.
function definiteArticle(landmark) {
  const label = labels.landmarks[landmark.kind];
  if (landmarkGenders[landmark.kind] === 'feminine') {
    return VOWEL_INITIAL.test(label) ? "l'" : 'la ';
  }
  if (VOWEL_INITIAL.test(label) || SILENT_H.test(label)) return "l'";
  if (MASCULINE_LO.test(label)) return 'lo ';
  return 'il ';
}

// Contraction of "a" with the definite article. "fino a" and "davanti a" use the same forms.
function aPhrase(landmark) {
  const article = definiteArticle(landmark).trimEnd();
  const contraction = article === 'il'
    ? 'al '
    : article === 'lo'
      ? 'allo '
      : article === 'la'
        ? 'alla '
        : "all'";
  return `${contraction}${landmarkNoun(landmark)}`;
}

function renderInstruction(instruction, town) {
  if (!isRecord(instruction) || typeof instruction.type !== 'string') {
    throw new TypeError('Instruction must be an object with a type.');
  }

  switch (instruction.type) {
    case 'TURN':
      if (instruction.turn === 'left') return 'Giri a sinistra.';
      if (instruction.turn === 'right') return 'Giri a destra.';
      if (instruction.turn === 'around') return 'Torni indietro.';
      throw new RangeError('TURN requires left, right, or around.');
    case 'STRAIGHT':
      return 'Vada dritto.';
    case 'TAKE_NTH':
      if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
        throw new RangeError('TAKE_NTH requires a positive integer n.');
      }
      if (instruction.side !== 'left' && instruction.side !== 'right') {
        throw new RangeError('TAKE_NTH requires left or right.');
      }
      return `Prenda la ${ordinalText(instruction.n)} strada a ${instruction.side === 'left' ? 'sinistra' : 'destra'}.`;
    case 'TURN_AT': {
      if (instruction.side !== 'left' && instruction.side !== 'right') {
        throw new RangeError('TURN_AT requires left or right.');
      }
      const landmark = requireLandmark(town, instruction.landmark);
      return `Giri a ${instruction.side === 'left' ? 'sinistra' : 'destra'} ${aPhrase(landmark)}.`;
    }
    case 'UNTIL':
      if (instruction.target === 'junction') {
        return 'Vada fino al prossimo incrocio.';
      }
      if (typeof instruction.landmark === 'string') {
        return `Vada fino ${aPhrase(requireLandmark(town, instruction.landmark))}.`;
      }
      throw new TypeError('UNTIL requires a landmark or junction target.');
    case 'PASS':
      return `Passi davanti ${aPhrase(requireLandmark(town, instruction.landmark))}.`;
    case 'CROSS':
      if (instruction.kind === 'bridge') return 'Attraversi il ponte.';
      if (instruction.kind === 'street') return 'Attraversi la strada.';
      throw new RangeError('CROSS requires bridge or street.');
    case 'ALONG':
      if (instruction.feature !== 'river') throw new RangeError('ALONG requires the river feature.');
      return 'Vada lungo il fiume.';
    case 'ARRIVE':
      return 'È arrivato.';
    default:
      throw new RangeError(`Unknown instruction type "${instruction.type}".`);
  }
}

function validateArrivePosition(instructions) {
  if (
    instructions.some(
      (instruction, index) => instruction?.type === 'ARRIVE' && index !== instructions.length - 1,
    )
  ) {
    throw new RangeError('ARRIVE must be the final instruction.');
  }
}

// A sentence that follows "Poi" is no longer capitalized.
function continueSentence(sentence) {
  return lowerFirst(sentence);
}

/**
 * Normalize text using the spelling tolerance supported by the Italian pack.
 * Accents stay: the parser splits clauses before it strips them.
 */
export function normalize(text) {
  if (typeof text !== 'string') throw new TypeError('Text to normalize must be a string.');
  return text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Render abstract instructions as concise formal Italian.
 */
export function render(instructions, town) {
  if (!Array.isArray(instructions)) throw new TypeError('Instructions must be an array.');
  validateArrivePosition(instructions);
  return instructions
    .map((instruction, index) => {
      const sentence = renderInstruction(instruction, town);
      return index === 0 ? sentence : `Poi ${continueSentence(sentence)}`;
    })
    .join(' ');
}

/**
 * Parse Italian directions into abstract instructions.
 * The full parser lands in step 4; until then every input fails all-or-nothing.
 */
export function parse(text, town) {
  if (typeof text !== 'string') {
    return parseFailure([makeDiagnostic(DIAGNOSTIC_CODES.INVALID_TEXT, DIAGNOSTIC_MESSAGES.invalidText)]);
  }
  if (!isValidTownContext(town)) {
    return parseFailure([
      makeDiagnostic(DIAGNOSTIC_CODES.INVALID_TOWN_CONTEXT, DIAGNOSTIC_MESSAGES.invalidTown),
    ]);
  }
  return parseFailure([
    makeDiagnostic(DIAGNOSTIC_CODES.UNRECOGNIZED_TEXT, DIAGNOSTIC_MESSAGES.unrecognizedText),
  ]);
}

function textPart(text) {
  return Object.freeze({ type: 'text', text });
}

function slotPart(slotType, value, renderValue) {
  return Object.freeze({ type: 'slot', slotType, value, renderValue });
}

function makeTemplate(instruction, parts) {
  return Object.freeze({
    instructionType: instruction.type,
    parts: Object.freeze(parts),
  });
}

function makeCommandTemplate(instruction, town) {
  return makeTemplate(instruction, [
    slotPart(SLOT_TYPES.COMMAND, instruction, (value) => renderInstruction(value, town)),
  ]);
}

function landmarkSlot(slotType, landmark, town) {
  return slotPart(slotType, landmark.id, (landmarkId) => aPhrase(requireLandmark(town, landmarkId)));
}

/**
 * Create typed, language-aware gap-fill templates for an instruction sequence.
 */
export function gapFillTemplates(instructions, town) {
  if (!Array.isArray(instructions)) throw new TypeError('Instructions must be an array.');
  validateArrivePosition(instructions);
  return Object.freeze(
    instructions.map((instruction) => {
      renderInstruction(instruction, town);
      switch (instruction.type) {
        case 'TURN':
          return makeTemplate(instruction, [
            slotPart(SLOT_TYPES.TURN, instruction.turn, (turn) =>
              renderInstruction({ type: 'TURN', turn }, town),
            ),
          ]);
        case 'STRAIGHT':
        case 'ALONG':
        case 'ARRIVE':
          return makeCommandTemplate(instruction, town);
        case 'TAKE_NTH':
          return makeTemplate(instruction, [
            textPart('Prenda la '),
            slotPart(SLOT_TYPES.ORDINAL, instruction.n, (n) => {
              if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Ordinal must be positive.');
              return ordinalText(n);
            }),
            textPart(' strada a '),
            slotPart(SLOT_TYPES.SIDE, instruction.side, (side) => {
              if (side !== 'left' && side !== 'right') throw new RangeError('Side must be left or right.');
              return side === 'left' ? 'sinistra' : 'destra';
            }),
            textPart('.'),
          ]);
        case 'TURN_AT': {
          const landmark = requireLandmark(town, instruction.landmark);
          return makeTemplate(instruction, [
            textPart('Giri a '),
            slotPart(SLOT_TYPES.SIDE, instruction.side, (side) => {
              if (side !== 'left' && side !== 'right') throw new RangeError('Side must be left or right.');
              return side === 'left' ? 'sinistra' : 'destra';
            }),
            textPart(' '),
            landmarkSlot(SLOT_TYPES.LANDMARK, landmark, town),
            textPart('.'),
          ]);
        }
        case 'UNTIL':
          if (instruction.target === 'junction') return makeCommandTemplate(instruction, town);
          return makeTemplate(instruction, [
            textPart('Vada fino '),
            landmarkSlot(SLOT_TYPES.LANDMARK, requireLandmark(town, instruction.landmark), town),
            textPart('.'),
          ]);
        case 'PASS':
          return makeTemplate(instruction, [
            textPart('Passi davanti '),
            landmarkSlot(SLOT_TYPES.LANDMARK, requireLandmark(town, instruction.landmark), town),
            textPart('.'),
          ]);
        case 'CROSS':
          return makeTemplate(instruction, [
            textPart('Attraversi '),
            slotPart(SLOT_TYPES.CROSSING, instruction.kind, (kind) => {
              if (kind === 'bridge') return 'il ponte';
              if (kind === 'street') return 'la strada';
              throw new RangeError('Crossing must be bridge or street.');
            }),
            textPart('.'),
          ]);
        default:
          throw new RangeError(`Unknown instruction type "${instruction.type}".`);
      }
    }).map((template, index) => Object.freeze({
      ...template,
      prefix: index === 0 ? '' : 'Poi ',
      formatFirstPart: index === 0 ? (text) => text : continueSentence,
    })),
  );
}

/**
 * Word the opening question of a Task: where the walker is, and where they want to go.
 */
export function taskQuestion(start, destination) {
  for (const landmark of [start, destination]) {
    if (!labels.landmarks[landmark?.kind] || !landmarkGenders[landmark.kind]) {
      throw new RangeError('Task landmarks need an Italian label and gender.');
    }
  }
  return `Scusi! Sono ${aPhrase(start)}. Come arrivo ${aPhrase(destination)}?`;
}

/** Italian language pack implementing the shared language-pack contract. */
export const italianLanguagePack = Object.freeze({
  labels,
  normalize,
  parse,
  render,
  gapFillTemplates,
  taskQuestion,
});
