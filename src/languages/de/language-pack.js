import { germanMapLabels } from './map-labels.js';

/** German map labels with the string shape required by the map renderer. */
export const labels = germanMapLabels;

/** German grammatical gender by landmark kind. */
export const landmarkGenders = Object.freeze({
  station: 'masculine',
  market: 'masculine',
  cafe: 'neuter',
  park: 'masculine',
  school: 'feminine',
  library: 'feminine',
  church: 'feminine',
  pharmacy: 'feminine',
  museum: 'neuter',
  restaurant: 'neuter',
  kiosk: 'masculine',
  bookshop: 'feminine',
  hotel: 'neuter',
  fountain: 'masculine',
  bakery: 'feminine',
  post_office: 'feminine',
  flower_shop: 'masculine',
  theater: 'neuter',
  harbor: 'masculine',
  town_hall: 'neuter',
  cinema: 'neuter',
  police_station: 'feminine',
  hospital: 'neuter',
  fire_station: 'feminine',
  university: 'feminine',
  monument: 'neuter',
  bank: 'feminine',
  supermarket: 'masculine',
  factory: 'feminine',
  airport: 'masculine',
  bus_station: 'masculine',
  stadium: 'neuter',
  zoo: 'masculine',
  gas_station: 'feminine',
  clock_tower: 'masculine',
  castle: 'neuter',
});

const AT_PREFIXES = Object.freeze(['an dem', 'an der', 'an den', 'an die', 'an das', 'an des', 'am', 'an']);

const ARTICLE_PREFIXES = Object.freeze({
  at: AT_PREFIXES,
  until: Object.freeze(['zu dem', 'zu der', 'zu den', 'zu die', 'zu das', 'zu des', 'zum', 'zur', 'zu']),
  // "vorbei an" takes the same article forms as "an", so it shares the check.
  pass: AT_PREFIXES,
});

const ORDINAL_WORDS = Object.freeze([
  'erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste',
  'siebte', 'achte', 'neunte', 'zehnte', 'elfte', 'zwölfte',
]);

// Spoken German uses ordinal words; digits are kept for streets beyond twelve.
function ordinalText(n) {
  return n <= ORDINAL_WORDS.length ? ORDINAL_WORDS[n - 1] : `${n}.`;
}

function ordinalValue(token) {
  const digits = token.match(/^(\d+)\.$/);
  if (digits) {
    const n = Number(digits[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  const index = ORDINAL_WORDS.indexOf(token);
  return index === -1 ? null : index + 1;
}

// After "an der" the ordinal takes -en: "an der zweiten Kreuzung".
function ordinalDativeText(n) {
  const text = ordinalText(n);
  return text.endsWith('.') ? text : `${text}n`;
}

function sideWord(side) {
  if (side !== 'left' && side !== 'right') throw new RangeError('Side must be left or right.');
  return side === 'left' ? 'links' : 'rechts';
}

// "auf der linken Seite": the seat phrase needs the dative feminine ending.
function sideSeatWord(side) {
  if (side !== 'left' && side !== 'right') throw new RangeError('Side must be left or right.');
  return side === 'left' ? 'linken' : 'rechten';
}

function requireSegmentLandmark(landmark) {
  if (landmark.anchor?.type !== 'segment') {
    throw new RangeError('A side needs a landmark on a street segment.');
  }
  return landmark;
}

// Only these article forms are idiomatic for the river; others are accepted with a note.
const RIVER_PATTERN = /^gehen sie (am|an dem|den|an den|an der|an die|an das|an des|dem|der|die|das) fluss entlang$/;
const RIVER_PHRASES_WITHOUT_NOTE = Object.freeze(['am', 'an dem', 'den']);

const ARRIVE_PHRASES = Object.freeze([
  'sie sind da', 'sind sie da', 'sie sind angekommen', 'sind sie angekommen',
]);

// "weiter" is optional filler in spoken German; it does not change the instruction.
const STRAIGHT_PATTERN = /^gehen sie (?:weiter )?geradeaus$/;

// The next junction is not a landmark, so this is UNTIL junction + TURN instead of TURN_AT.
// A TURN only works at a junction, so the walk to it has to be part of the instruction.
const TURN_AT_NEXT_JUNCTION_PATTERN = /^biegen sie an der naechsten kreuzung (links|rechts) ab$/;

// Colloquial German drops "Straße" after the ordinal. Rendering still writes it.
const TAKE_NTH_COLLOQUIAL_PATTERN = /^nehmen sie die (\S+) (links|rechts)$/;

// "nach links" names a direction, not a landmark, so no landmark clause can be meant.
const WALK_TO_SIDE_PATTERN = /^gehen sie nach (links|rechts)$/;

const TYPO_VOCABULARY = Object.freeze([
  'biegen',
  'sie',
  'links',
  'rechts',
  'ab',
  'kehren',
  'um',
  'gehen',
  'weiter',
  'geradeaus',
  'nehmen',
  'die',
  'zweite',
  'dritte',
  'strasse',
  'bis',
  'zum',
  'zur',
  'zu',
  'dem',
  'der',
  'den',
  'das',
  'des',
  'am',
  'an',
  'vorbei',
  'überqueren',
  'brücke',
  'fluss',
  'entlang',
  'sind',
  'angekommen',
  'naechsten',
  'kreuzung',
  'über',
]);

// User-facing diagnostics stay in the interface language (English), never the target language.
const DIAGNOSTIC_MESSAGES = Object.freeze({
  ambiguousLandmark: 'Name the landmark by its proper name.',
  arriveNotFinal: '"Arrived" must be the last instruction.',
  emptyDirections: 'Enter some directions.',
  invalidTown: 'The landmarks in this town could not be resolved.',
  invalidText: 'Directions must be text.',
  grammarNote: 'Check the article and case.',
  unrecognizedText: 'This phrasing was not recognized.',
});

// Each hint names the rule and quotes the correct phrase for this landmark, so it is never generic.
const GRAMMAR_HINTS = Object.freeze({
  at: (landmark) =>
    landmarkGender(landmark) === 'feminine'
      ? `After “an” use “an der” for a feminine place, e.g. “${atPhrase(landmark)}”.`
      : `After “an” use “am” for a masculine or neuter place, e.g. “${atPhrase(landmark)}”.`,
  until: (landmark) =>
    landmarkGender(landmark) === 'feminine'
      ? `After “bis” use “zur” for a feminine place, e.g. “bis ${untilPhrase(landmark)}”.`
      : `After “bis” use “zum” for a masculine or neuter place, e.g. “bis ${untilPhrase(landmark)}”.`,
  pass: (landmark) =>
    landmarkGender(landmark) === 'feminine'
      ? `Before “vorbei” use “an der” for a feminine place, e.g. “${passPhrase(landmark)}”.`
      : `Before “vorbei” use “am” for a masculine or neuter place, e.g. “${passPhrase(landmark)}”.`,
});

const DIAGNOSTIC_CODES = Object.freeze({
  AMBIGUOUS_LANDMARK: 'AMBIGUOUS_LANDMARK',
  ARRIVE_NOT_FINAL: 'ARRIVE_NOT_FINAL',
  EMPTY_DIRECTIONS: 'EMPTY_DIRECTIONS',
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
    throw new RangeError(`No German label or gender for landmark kind "${landmark.kind}".`);
  }
  return landmark;
}

function landmarkNoun(landmark) {
  const label = labels.landmarks[landmark.kind];
  if (!landmark.name) return label;
  // A name that already ends in the kind ("Rosenpark") reads as one word, so the kind is not repeated.
  if (normalize(landmark.name).endsWith(normalize(label))) return landmark.name;
  return `${label} ${landmark.name}`;
}

function landmarkGender(landmark) {
  return landmarkGenders[landmark.kind];
}

function atPhrase(landmark) {
  return landmarkGender(landmark) === 'feminine'
    ? `an der ${landmarkNoun(landmark)}`
    : `am ${landmarkNoun(landmark)}`;
}

function untilPhrase(landmark) {
  return landmarkGender(landmark) === 'feminine'
    ? `zur ${landmarkNoun(landmark)}`
    : `zum ${landmarkNoun(landmark)}`;
}

function passPhrase(landmark) {
  return `${atPhrase(landmark)} vorbei`;
}

function renderInstruction(instruction, town) {
  if (!isRecord(instruction) || typeof instruction.type !== 'string') {
    throw new TypeError('Instruction must be an object with a type.');
  }

  switch (instruction.type) {
    case 'TURN':
      if (instruction.turn === 'left') return 'Biegen Sie links ab.';
      if (instruction.turn === 'right') return 'Biegen Sie rechts ab.';
      if (instruction.turn === 'around') return 'Kehren Sie um.';
      throw new RangeError('TURN requires left, right, or around.');
    case 'STRAIGHT':
      return 'Gehen Sie geradeaus.';
    case 'TAKE_NTH':
      if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
        throw new RangeError('TAKE_NTH requires a positive integer n.');
      }
      if (instruction.side !== 'left' && instruction.side !== 'right') {
        throw new RangeError('TAKE_NTH requires left or right.');
      }
      return `Nehmen Sie die ${ordinalText(instruction.n)} Straße ${instruction.side === 'left' ? 'links' : 'rechts'}.`;
    case 'TURN_AT': {
      if (instruction.side !== 'left' && instruction.side !== 'right') {
        throw new RangeError('TURN_AT requires left or right.');
      }
      const landmark = requireLandmark(town, instruction.landmark);
      return `Biegen Sie ${atPhrase(landmark)} ${instruction.side === 'left' ? 'links' : 'rechts'} ab.`;
    }
    case 'UNTIL':
      if (instruction.target === 'junction') {
        return 'Gehen Sie bis zur nächsten Kreuzung.';
      }
      if (typeof instruction.landmark === 'string') {
        const landmark = requireLandmark(town, instruction.landmark);
        if (instruction.side === undefined) return `Gehen Sie bis ${untilPhrase(landmark)}.`;
        return `Gehen Sie bis ${untilPhrase(requireSegmentLandmark(landmark))} auf der ${sideSeatWord(instruction.side)} Seite.`;
      }
      throw new TypeError('UNTIL requires a landmark or junction target.');
    case 'PASS':
      if (instruction.side !== undefined) {
        const landmark = requireSegmentLandmark(requireLandmark(town, instruction.landmark));
        return `Gehen Sie ${atPhrase(landmark)} auf der ${sideSeatWord(instruction.side)} Seite vorbei.`;
      }
      return `Gehen Sie ${passPhrase(requireLandmark(town, instruction.landmark))}.`;
    case 'TURN_AT_JUNCTION':
      if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
        throw new RangeError('TURN_AT_JUNCTION requires a positive integer n.');
      }
      return `Biegen Sie an der ${ordinalDativeText(instruction.n)} Kreuzung ${sideWord(instruction.turn)} ab.`;
    case 'TURN_AT_END':
      return `Biegen Sie am Ende der Straße ${sideWord(instruction.turn)} ab.`;
    case 'DESTINATION_IS':
      if (instruction.relation === 'ahead') return 'Ihr Ziel liegt vor Ihnen.';
      if (instruction.relation === 'left' || instruction.relation === 'right') {
        return `Ihr Ziel liegt auf der ${sideSeatWord(instruction.relation)} Seite.`;
      }
      throw new RangeError('DESTINATION_IS requires ahead, left, or right.');
    case 'CROSS':
      if (instruction.kind === 'bridge') return 'Gehen Sie über die Brücke.';
      if (instruction.kind === 'street') return 'Gehen Sie über die Straße.';
      throw new RangeError('CROSS requires bridge or street.');
    case 'ALONG':
      if (instruction.feature !== 'river') throw new RangeError('ALONG requires the river feature.');
      return 'Gehen Sie am Fluss entlang.';
    case 'ARRIVE':
      return 'Sie sind da.';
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

// Connectors make each sentence follow from the last: a turn happens where the walker stands.
function connectorFor(instructions, index) {
  const isTurn = (instruction) => instruction?.type === 'TURN' || instruction?.type === 'TURN_AT';
  if (isTurn(instructions[index]) && !isTurn(instructions[index - 1])) return 'Dort ';
  if (isTurn(instructions[index - 1])) return 'Danach ';
  return 'Dann ';
}

// A sentence that follows a connector is no longer capitalized, and "Sie sind" becomes "sind Sie".
function continueSentence(sentence) {
  if (sentence.startsWith('Sie sind')) return sentence.replace('Sie sind', 'sind Sie');
  return sentence.charAt(0).toLowerCase() + sentence.slice(1);
}

/**
 * Normalize text using the spelling tolerance supported by the German pack.
 */
export function normalize(text) {
  if (typeof text !== 'string') throw new TypeError('Text to normalize must be a string.');
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Render abstract instructions as concise formal German.
 */
/**
 * Render instructions as German directions.
 * With `compose: true`, a pass-by followed by a turn becomes one connected sentence.
 * Plain rendering stays one sentence per instruction.
 */
export function render(instructions, town, { compose = false } = {}) {
  if (!Array.isArray(instructions)) throw new TypeError('Instructions must be an array.');
  validateArrivePosition(instructions);
  const sentences = [];
  for (let index = 0; index < instructions.length; index += 1) {
    const composed = compose ? composePassAndTurn(instructions, index, town) : null;
    const sentence = composed ?? renderInstruction(instructions[index], town);
    sentences.push(index === 0 ? sentence : `${connectorFor(instructions, index)}${continueSentence(sentence)}`);
    if (composed) index += 1;
  }
  return sentences.join(' ');
}

// Passing a landmark already ends at the next junction, so a turn that follows
// it is exactly a turn at that junction. The sentence says so in one breath.
function composePassAndTurn(instructions, index, town) {
  const pass = instructions[index];
  const turn = instructions[index + 1];
  if (pass?.type !== 'PASS' || pass.side === undefined) return null;
  if (turn?.type !== 'TURN' || (turn.turn !== 'left' && turn.turn !== 'right')) return null;
  const landmark = requireSegmentLandmark(requireLandmark(town, pass.landmark));
  return `Gehen Sie weiter geradeaus, bis Sie ${atPhrase(landmark)} auf der ${sideSeatWord(pass.side)} Seite vorbei sind, und biegen Sie dann ${sideWord(turn.turn)} ab.`;
}

const COMPOSED_PASS_AND_TURN_PATTERN =
  /^(?:(?:dann|danach|dort) )?gehen sie weiter geradeaus, bis sie (.+) auf der (linken|rechten) seite vorbei sind, und biegen sie dann (links|rechts) ab$/;

function parseComposedSentence(sentence, town) {
  const match = sentence.match(COMPOSED_PASS_AND_TURN_PATTERN);
  if (!match) return null;
  const landmark = matchLandmarkPhrase(match[1], 'pass', town);
  if (landmark.status !== 'matched' || landmark.landmark.anchor?.type !== 'segment') return null;
  return {
    instructions: [
      { type: 'PASS', landmark: landmark.landmark.id, side: match[2] === 'linken' ? 'left' : 'right' },
      { type: 'TURN', turn: match[3] === 'links' ? 'left' : 'right' },
    ],
  };
}

// Sentences are split first so a composed sentence is seen whole; its commas and
// "und" would otherwise be taken as clause breaks. Ordinal dots ("2. Kreuzung") stay.
function splitUnits(text, town) {
  return normalize(text)
    .split(/(?<!\d)\.\s*/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .flatMap((sentence) => {
      const composed = parseComposedSentence(sentence, town);
      return composed ? [composed] : splitClauses(sentence);
    });
}

function splitClauses(text) {
  const ordinalProtected = normalize(text).replace(/\b(\d+)\./g, '$1\uE000');
  return ordinalProtected
    .split(/(?:[.,;]|\b(?:und|dann|danach|dort|anschliessend|zuerst)\b)/)
    .map((clause) => clause.replace(/\uE000/g, '.').trim())
    .map((clause) => clause.replace(/^bitte(?:\s+|$)/, '').trim())
    .filter(Boolean);
}

function expectedPrefix(role, landmark) {
  if (role === 'until') {
    return landmarkGender(landmark) === 'feminine' ? 'zur' : 'zum';
  }
  return landmarkGender(landmark) === 'feminine' ? 'an der' : 'am';
}

function matchLandmarkPhrase(text, role, town) {
  const prefixes = ARTICLE_PREFIXES[role];
  const prefix = prefixes.find((candidate) => text.startsWith(`${candidate} `));
  if (!prefix) return { status: 'none' };

  const noun = text.slice(prefix.length + 1);
  const namedMatches = town.landmarks.filter((landmark) => normalize(landmarkNoun(landmark)) === noun);
  const kindMatches =
    namedMatches.length > 0
      ? namedMatches
      : town.landmarks.filter((landmark) => normalize(labels.landmarks[landmark.kind]) === noun);

  if (kindMatches.length === 0) return { status: 'none' };
  if (kindMatches.length > 1) return { status: 'ambiguous' };

  const landmark = kindMatches[0];
  const correct = expectedPrefix(role, landmark);
  const equivalentPrefixes =
    correct === 'am' ? ['am', 'an dem'] : correct === 'zum' ? ['zum', 'zu dem'] : [correct, correct === 'zur' ? 'zu der' : 'an der'];
  return {
    status: 'matched',
    landmark,
    diagnostics: equivalentPrefixes.includes(prefix)
      ? []
      : [makeDiagnostic(DIAGNOSTIC_CODES.WRONG_ARTICLE_OR_CASE, GRAMMAR_HINTS[role](landmark), 'note')],
  };
}

function matchCrossing(text) {
  const match = text.match(/^(?:(die|der|den|dem|das|des)\s+)?(brücke|strasse)$/);
  if (!match) return null;
  const kind = match[2] === 'brücke' ? 'bridge' : 'street';
  const diagnostics =
    match[1] === 'die'
      ? []
      : [makeDiagnostic(DIAGNOSTIC_CODES.WRONG_ARTICLE_OR_CASE, DIAGNOSTIC_MESSAGES.grammarNote, 'note')];
  return { instruction: { type: 'CROSS', kind }, diagnostics };
}

function parseClause(clause, town) {
  if (clause === 'biegen sie links ab') {
    return { instruction: { type: 'TURN', turn: 'left' }, diagnostics: [] };
  }
  if (clause === 'biegen sie rechts ab') {
    return { instruction: { type: 'TURN', turn: 'right' }, diagnostics: [] };
  }
  if (clause === 'kehren sie um') {
    return { instruction: { type: 'TURN', turn: 'around' }, diagnostics: [] };
  }
  if (STRAIGHT_PATTERN.test(clause)) {
    return { instruction: { type: 'STRAIGHT' }, diagnostics: [] };
  }
  const walkSideMatch = clause.match(WALK_TO_SIDE_PATTERN);
  if (walkSideMatch) {
    return {
      instruction: { type: 'TURN', turn: walkSideMatch[1] === 'links' ? 'left' : 'right' },
      diagnostics: [],
    };
  }
  if (clause === 'gehen sie bis zur naechsten kreuzung') {
    return { instruction: { type: 'UNTIL', target: 'junction' }, diagnostics: [] };
  }
  const riverMatch = clause.match(RIVER_PATTERN);
  if (riverMatch) {
    return {
      instruction: { type: 'ALONG', feature: 'river' },
      diagnostics: RIVER_PHRASES_WITHOUT_NOTE.includes(riverMatch[1])
        ? []
        : [makeDiagnostic(DIAGNOSTIC_CODES.WRONG_ARTICLE_OR_CASE, DIAGNOSTIC_MESSAGES.grammarNote, 'note')],
    };
  }
  if (ARRIVE_PHRASES.includes(clause)) {
    return { instruction: { type: 'ARRIVE' }, diagnostics: [] };
  }

  const nthMatch = clause.match(/^nehmen sie die (\S+) strasse (links|rechts)$/);
  if (nthMatch) {
    const n = ordinalValue(nthMatch[1]);
    if (n !== null) {
      return {
        instruction: { type: 'TAKE_NTH', n, side: nthMatch[2] === 'links' ? 'left' : 'right' },
        diagnostics: [],
      };
    }
  }

  const colloquialNthMatch = clause.match(TAKE_NTH_COLLOQUIAL_PATTERN);
  if (colloquialNthMatch) {
    const n = ordinalValue(colloquialNthMatch[1]);
    if (n !== null) {
      return {
        instruction: { type: 'TAKE_NTH', n, side: colloquialNthMatch[2] === 'links' ? 'left' : 'right' },
        diagnostics: [],
      };
    }
  }

  const junctionTurnMatch = clause.match(TURN_AT_NEXT_JUNCTION_PATTERN);
  if (junctionTurnMatch) {
    return {
      instructions: [
        { type: 'UNTIL', target: 'junction' },
        { type: 'TURN', turn: junctionTurnMatch[1] === 'links' ? 'left' : 'right' },
      ],
      diagnostics: [],
    };
  }

  const turnAtEndMatch = clause.match(/^biegen sie am ende der strasse (links|rechts) ab$/);
  if (turnAtEndMatch) {
    return {
      instruction: { type: 'TURN_AT_END', turn: turnAtEndMatch[1] === 'links' ? 'left' : 'right' },
      diagnostics: [],
    };
  }

  const destinationMatch = clause.match(/^ihr ziel liegt (vor ihnen|auf der (linken|rechten) seite)$/);
  if (destinationMatch) {
    let relation = 'ahead';
    if (destinationMatch[2]) relation = destinationMatch[2] === 'linken' ? 'left' : 'right';
    return { instruction: { type: 'DESTINATION_IS', relation }, diagnostics: [] };
  }

  const sidedPassMatch = clause.match(/^gehen sie (.+) auf der (linken|rechten) seite vorbei$/);
  const sidedUntilMatch = clause.match(/^gehen sie bis (.+) auf der (linken|rechten) seite$/);
  if (sidedPassMatch || sidedUntilMatch) {
    const isPass = Boolean(sidedPassMatch);
    const match = sidedPassMatch ?? sidedUntilMatch;
    const landmark = matchLandmarkPhrase(match[1], isPass ? 'pass' : 'until', town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched' && landmark.landmark.anchor?.type === 'segment') {
      return {
        instruction: {
          type: isPass ? 'PASS' : 'UNTIL',
          landmark: landmark.landmark.id,
          side: match[2] === 'linken' ? 'left' : 'right',
        },
        diagnostics: landmark.diagnostics,
      };
    }
  }

  const turnAtMatch = clause.match(/^biegen sie (.+) (links|rechts) ab$/);
  if (turnAtMatch) {
    const landmark = matchLandmarkPhrase(turnAtMatch[1], 'at', town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched') {
      return {
        instruction: {
          type: 'TURN_AT',
          landmark: landmark.landmark.id,
          side: turnAtMatch[2] === 'links' ? 'left' : 'right',
        },
        diagnostics: landmark.diagnostics,
      };
    }
  }

  const untilMatch = clause.match(/^gehen sie bis (.+)$/);
  if (untilMatch) {
    const landmark = matchLandmarkPhrase(untilMatch[1], 'until', town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched') {
      return {
        instruction: { type: 'UNTIL', landmark: landmark.landmark.id },
        diagnostics: landmark.diagnostics,
      };
    }
  }

  const passMatch = clause.match(/^gehen sie (.+) vorbei$/);
  if (passMatch) {
    const landmark = matchLandmarkPhrase(passMatch[1], 'pass', town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched') {
      return {
        instruction: { type: 'PASS', landmark: landmark.landmark.id },
        diagnostics: landmark.diagnostics,
      };
    }
  }

  const crossMatch = clause.match(/^(?:überqueren sie|gehen sie über) (.+)$/);
  if (crossMatch) {
    const crossing = matchCrossing(crossMatch[1]);
    if (crossing) return crossing;
  }

  return null;
}

// Fillers that only add emphasis or sequencing; "und", "dann" and "danach" already split clauses.
const LEADING_FILLERS = /^(?:(?:wieder|erneut|noch einmal|nun|jetzt|schliesslich|weiter)\s+)+/;
// Emphasis words that can sit inside a walk: "gehen Sie immer geradeaus".
const EMPHASIS_WORDS = /\b(?:immer|ruhig)\b/g;
// Formal Sie-imperatives only: du forms stay out of German v1.
const MOVE_VERBS = 'gehen|laufen|fahren';
const MOVE_VERB = `(?:${MOVE_VERBS}) sie`;
const TURN_VERB = `(?:biegen|${MOVE_VERBS}) sie`;
const SIDE = '(links|rechts)';
// "an der Kreuzung" and "an der nächsten Kreuzung" mean the same: walk to the next junction.
const AT_JUNCTION = 'an der (?:naechsten )?kreuzung';
const UNTIL_JUNCTION_PHRASE = /^(?:zur|zu der) (?:naechsten )?kreuzung$/;
const FLEXIBLE_STRAIGHT = new RegExp(`^(?:${MOVE_VERB} )?geradeaus$`);
const FLEXIBLE_UNTIL = new RegExp(`^(?:${MOVE_VERB} )?(?:geradeaus )?bis (.+)$`);
// Verb, "nach", "ab"/"abbiegen" and the junction are all optional; only the side is required.
const FLEXIBLE_TURNS = Object.freeze([
  new RegExp(`^(?:${TURN_VERB} )?(?:nach )?${SIDE}(?: ${AT_JUNCTION})?(?: ab(?:biegen)?)?$`),
  new RegExp(`^${AT_JUNCTION} (?:${TURN_VERB} )?(?:nach )?${SIDE}(?: ab(?:biegen)?)?$`),
  new RegExp(`^${TURN_VERB} ${AT_JUNCTION} (?:nach )?${SIDE}(?: ab(?:biegen)?)?$`),
]);

function parseFlexibleTurn(clause) {
  for (const pattern of FLEXIBLE_TURNS) {
    const match = clause.match(pattern);
    if (!match) continue;
    const turn = { type: 'TURN', turn: match[1] === 'links' ? 'left' : 'right' };
    return {
      instructions: clause.includes('kreuzung') ? [{ type: 'UNTIL', target: 'junction' }, turn] : [turn],
      diagnostics: [],
    };
  }
  return null;
}

// "an der zweiten Kreuzung" in dative (-en) or nominative (-e) form; digits such as "2." also work.
const NTH_JUNCTION = /(?:^|\s)an der (\S+) kreuzung(?=\s|$)/;
const MAX_NTH_JUNCTION = 20;

function nthJunctionValue(token) {
  const digits = token.match(/^(\d+)\.$/);
  if (digits) {
    const n = Number(digits[1]);
    return Number.isSafeInteger(n) && n > 0 && n <= MAX_NTH_JUNCTION ? n : null;
  }
  const index = ORDINAL_WORDS.findIndex((word) => token === word || token === `${word}n`);
  return index === -1 ? null : index + 1;
}

// "an der zweiten Kreuzung rechts abbiegen": two hops, then the turn. A "gehen Sie geradeaus"
// right before it is the first hop, so the caller replaces it instead of adding another.
function parseNthJunction(clause) {
  const match = clause.match(NTH_JUNCTION);
  if (!match) return null;
  const n = nthJunctionValue(match[1]);
  if (n === null) return null;
  const rest = `${clause.slice(0, match.index)} ${clause.slice(match.index + match[0].length)}`.replace(/\s+/g, ' ').trim();
  const turn = parseFlexibleTurn(rest);
  if (!turn || turn.instructions.length !== 1 || turn.instructions[0].type !== 'TURN') return null;
  return {
    instructions: [...Array.from({ length: n }, () => ({ type: 'STRAIGHT' })), turn.instructions[0]],
    diagnostics: turn.diagnostics,
    replacesLeadingStraight: true,
  };
}

// "laufen Sie geradeaus", "weiter bis zum Hotel", "gehen Sie geradeaus bis zur Kreuzung".
function parseFlexibleMove(clause, town) {
  if (FLEXIBLE_STRAIGHT.test(clause)) return { instructions: [{ type: 'STRAIGHT' }], diagnostics: [] };

  const untilMatch = clause.match(FLEXIBLE_UNTIL);
  if (!untilMatch) return null;
  if (UNTIL_JUNCTION_PHRASE.test(untilMatch[1])) {
    return { instructions: [{ type: 'UNTIL', target: 'junction' }], diagnostics: [] };
  }
  const landmark = matchLandmarkPhrase(untilMatch[1], 'until', town);
  if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
  if (landmark.status !== 'matched') return null;
  return {
    instructions: [{ type: 'UNTIL', landmark: landmark.landmark.id }],
    diagnostics: landmark.diagnostics,
  };
}

/**
 * Fallback for clauses the strict forms miss: fillers, Sie-synonyms, a missing verb, or one clause
 * that stands for several instructions. It runs only after parseClause finds nothing, so the
 * canonical rendering always parses exactly as before.
 */
function parseFlexibleClause(clause, town) {
  const stripped = clause.replace(LEADING_FILLERS, '').replace(EMPHASIS_WORDS, ' ').replace(/\s+/g, ' ').trim();
  if (!stripped) return null;
  return parseNthJunction(stripped) ?? parseFlexibleMove(stripped, town) ?? parseFlexibleTurn(stripped);
}

// A clause yields one instruction, or several when it names a walk and a turn together.
function clauseInstructions(parsed) {
  return parsed?.instructions ?? (parsed?.instruction ? [parsed.instruction] : null);
}

function editDistanceIsOne(first, second) {
  if (Math.abs(first.length - second.length) > 1) return false;
  let firstIndex = 0;
  let secondIndex = 0;
  let edits = 0;
  while (firstIndex < first.length && secondIndex < second.length) {
    if (first[firstIndex] === second[secondIndex]) {
      firstIndex += 1;
      secondIndex += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (first.length > second.length) firstIndex += 1;
    else if (second.length > first.length) secondIndex += 1;
    else {
      firstIndex += 1;
      secondIndex += 1;
    }
  }
  if (firstIndex < first.length || secondIndex < second.length) edits += 1;
  return edits === 1;
}

function typoVocabulary(town) {
  const words = new Set(TYPO_VOCABULARY);
  for (const landmark of town.landmarks) {
    for (const word of normalize(landmarkNoun(landmark)).split(' ')) words.add(word);
  }
  return [...words];
}

function findTypoSuggestion(clause, town) {
  const words = clause.split(' ');
  const vocabulary = typoVocabulary(town);
  const corrections = new Map();

  for (let index = 0; index < words.length; index += 1) {
    if (/\d/.test(words[index])) continue;
    for (const candidate of vocabulary) {
      if (!editDistanceIsOne(words[index], candidate)) continue;
      const correctedWords = [...words];
      correctedWords[index] = candidate;
      const correctedClause = correctedWords.join(' ');
      const instructions = clauseInstructions(parseClause(correctedClause, town));
      if (instructions) corrections.set(correctedClause, instructions);
    }
  }

  if (corrections.size !== 1) return null;
  const [instructions] = corrections.values();
  return render(instructions, town);
}

/**
 * Parse German directions into abstract instructions.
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

  const clauses = splitUnits(text, town);
  if (clauses.length === 0) {
    return parseFailure([
      makeDiagnostic(DIAGNOSTIC_CODES.EMPTY_DIRECTIONS, DIAGNOSTIC_MESSAGES.emptyDirections),
    ]);
  }

  const parsedInstructions = [];
  const diagnostics = [];
  let failed = false;

  for (const [index, unit] of clauses.entries()) {
    if (typeof unit !== 'string') {
      parsedInstructions.push(...unit.instructions);
      continue;
    }
    const clause = unit;
    const parsed = parseClause(clause, town) ?? parseFlexibleClause(clause, town);
    const instructions = clauseInstructions(parsed);
    if (instructions) {
      if (parsed.replacesLeadingStraight && parsedInstructions.at(-1)?.type === 'STRAIGHT') parsedInstructions.pop();
      parsedInstructions.push(...instructions);
      diagnostics.push(...parsed.diagnostics.map((diagnostic) => ({ ...diagnostic, clauseIndex: index })));
      continue;
    }

    failed = true;
    if (parsed?.error === DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK) {
      diagnostics.push(
        makeDiagnostic(DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK, DIAGNOSTIC_MESSAGES.ambiguousLandmark, 'error', {
          clauseIndex: index,
          clause,
        }),
      );
      continue;
    }

    const suggestion = findTypoSuggestion(clause, town);
    diagnostics.push(
      suggestion
        ? makeDiagnostic(DIAGNOSTIC_CODES.TYPO_SUGGESTION, `Did you mean “${suggestion}”?`, 'error', {
            clauseIndex: index,
            clause,
            suggestion,
          })
        : makeDiagnostic(DIAGNOSTIC_CODES.UNRECOGNIZED_TEXT, DIAGNOSTIC_MESSAGES.unrecognizedText, 'error', {
            clauseIndex: index,
            clause,
          }),
    );
  }

  const arriveIndex = parsedInstructions.findIndex(({ type }) => type === 'ARRIVE');
  if (arriveIndex !== -1 && arriveIndex !== parsedInstructions.length - 1) {
    failed = true;
    diagnostics.push(
      makeDiagnostic(DIAGNOSTIC_CODES.ARRIVE_NOT_FINAL, DIAGNOSTIC_MESSAGES.arriveNotFinal),
    );
  }

  if (failed) return parseFailure(diagnostics);
  return { success: true, instructions: parsedInstructions, diagnostics };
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

function landmarkSlot(slotType, role, landmark, town) {
  return slotPart(slotType, landmark.id, (landmarkId) => {
    const candidate = requireLandmark(town, landmarkId);
    if (role === 'at') return atPhrase(candidate);
    if (role === 'until') return untilPhrase(candidate);
    return passPhrase(candidate);
  });
}

function sidedLandmarkTemplate(instruction, prefix, role, suffix, town) {
  const landmark = requireSegmentLandmark(requireLandmark(town, instruction.landmark));
  return makeTemplate(instruction, [
    textPart(prefix),
    landmarkSlot(SLOT_TYPES.LANDMARK, role, landmark, town),
    textPart(' auf der '),
    slotPart(SLOT_TYPES.SIDE, instruction.side, sideSeatWord),
    textPart(suffix),
  ]);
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
            textPart('Nehmen Sie die '),
            slotPart(SLOT_TYPES.ORDINAL, instruction.n, (n) => {
              if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Ordinal must be positive.');
              return ordinalText(n);
            }),
            textPart(' Straße '),
            slotPart(SLOT_TYPES.SIDE, instruction.side, (side) => {
              if (side !== 'left' && side !== 'right') throw new RangeError('Side must be left or right.');
              return side === 'left' ? 'links' : 'rechts';
            }),
            textPart('.'),
          ]);
        case 'TURN_AT': {
          const landmark = requireLandmark(town, instruction.landmark);
          return makeTemplate(instruction, [
            textPart('Biegen Sie '),
            landmarkSlot(SLOT_TYPES.LANDMARK, 'at', landmark, town),
            textPart(' '),
            slotPart(SLOT_TYPES.SIDE, instruction.side, (side) => {
              if (side !== 'left' && side !== 'right') throw new RangeError('Side must be left or right.');
              return side === 'left' ? 'links' : 'rechts';
            }),
            textPart(' ab.'),
          ]);
        }
        case 'UNTIL':
          if (instruction.target === 'junction') return makeCommandTemplate(instruction, town);
          if (instruction.side !== undefined) {
            return sidedLandmarkTemplate(instruction, 'Gehen Sie bis ', 'until', ' Seite.', town);
          }
          return makeTemplate(instruction, [
            textPart('Gehen Sie bis '),
            landmarkSlot(SLOT_TYPES.LANDMARK, 'until', requireLandmark(town, instruction.landmark), town),
            textPart('.'),
          ]);
        case 'PASS':
          if (instruction.side !== undefined) {
            return sidedLandmarkTemplate(instruction, 'Gehen Sie ', 'at', ' Seite vorbei.', town);
          }
          return makeTemplate(instruction, [
            textPart('Gehen Sie '),
            landmarkSlot(SLOT_TYPES.LANDMARK, 'pass', requireLandmark(town, instruction.landmark), town),
            textPart('.'),
          ]);
        case 'TURN_AT_JUNCTION':
          return makeTemplate(instruction, [
            textPart('Biegen Sie an der '),
            slotPart(SLOT_TYPES.ORDINAL, instruction.n, (n) => {
              if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Ordinal must be positive.');
              return ordinalDativeText(n);
            }),
            textPart(' Kreuzung '),
            slotPart(SLOT_TYPES.SIDE, instruction.turn, sideWord),
            textPart(' ab.'),
          ]);
        case 'TURN_AT_END':
          return makeTemplate(instruction, [
            textPart('Biegen Sie am Ende der Straße '),
            slotPart(SLOT_TYPES.SIDE, instruction.turn, sideWord),
            textPart(' ab.'),
          ]);
        case 'DESTINATION_IS':
          return makeCommandTemplate(instruction, town);
        case 'CROSS':
          return makeTemplate(instruction, [
            textPart('Gehen Sie über '),
            slotPart(SLOT_TYPES.CROSSING, instruction.kind, (kind) => {
              if (kind === 'bridge') return 'die Brücke';
              if (kind === 'street') return 'die Straße';
              throw new RangeError('Crossing must be bridge or street.');
            }),
            textPart('.'),
          ]);
        default:
          throw new RangeError(`Unknown instruction type "${instruction.type}".`);
      }
    }).map((template, index) => Object.freeze({
      ...template,
      prefix: index === 0 ? '' : connectorFor(instructions, index),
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
      throw new RangeError('Task landmarks need a German label and gender.');
    }
  }
  return `Entschuldigung! Ich bin ${atPhrase(start)}. Wie komme ich ${untilPhrase(destination)}?`;
}

/** German language pack implementing the shared language-pack contract. */
export const germanLanguagePack = Object.freeze({
  labels,
  normalize,
  parse,
  render,
  gapFillTemplates,
  taskQuestion,
});
