import { germanMapLabels } from './map-labels.js';
import { INSTRUCTION_TYPES } from '../../core/instruction-types.js';
import { SIDES, assertSide, isSide } from '../../core/sides.js';
import {
  DIAGNOSTIC_CODES,
  SLOT_TYPES,
  clauseInstructions,
  createLandmarkLookup,
  createLanguagePack,
  isRecord,
  makeDiagnostic,
  makeTemplate,
  requireSegmentLandmark,
  slotPart,
  textPart,
} from '../shared/index.js';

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

const CARDINAL_WORDS = Object.freeze([
  'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf',
]);

// Same spoken/digit split as the ordinals. One is never written as a count.
function cardinalText(n) {
  if (!Number.isSafeInteger(n) || n < 2) throw new RangeError('Cardinal count must be at least two.');
  return n <= CARDINAL_WORDS.length + 1 ? CARDINAL_WORDS[n - 2] : String(n);
}

function cardinalValue(token) {
  const digits = token.match(/^(\d+)$/);
  if (digits) {
    const n = Number(digits[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  const index = CARDINAL_WORDS.indexOf(token);
  return index === -1 ? null : index + 2;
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
  return assertSide(side) === SIDES.LEFT ? 'links' : 'rechts';
}

// "auf der linken Seite": the seat phrase needs the dative feminine ending.
function sideSeatWord(side) {
  return assertSide(side) === SIDES.LEFT ? 'linken' : 'rechten';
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
  typoSuggestion: (suggestion) => `Did you mean “${suggestion}”?`,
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

const requireLandmark = createLandmarkLookup({ labels, landmarkGenders, languageName: 'German' });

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

function renderInstruction(instruction, town, context = {}) {
  if (!isRecord(instruction) || typeof instruction.type !== 'string') {
    throw new TypeError('Instruction must be an object with a type.');
  }

  switch (instruction.type) {
    case INSTRUCTION_TYPES.TURN:
      if (instruction.turn === 'left') return 'Biegen Sie links ab.';
      if (instruction.turn === 'right') return 'Biegen Sie rechts ab.';
      if (instruction.turn === 'around') return 'Kehren Sie um.';
      throw new RangeError('TURN requires left, right, or around.');
    case INSTRUCTION_TYPES.STRAIGHT: {
      const count = instruction.n ?? 1;
      if (!Number.isSafeInteger(count) || count < 1) {
        throw new RangeError('STRAIGHT requires a positive integer count.');
      }
      if (count === 1) {
        // A second straight sentence in a row reads as a continuation, not a new command.
        return context.previous?.type === INSTRUCTION_TYPES.STRAIGHT ? 'Weiter geradeaus.' : 'Gehen Sie geradeaus.';
      }
      return `Gehen Sie ${cardinalText(count)} Kreuzungen geradeaus.`;
    }
    case INSTRUCTION_TYPES.TAKE_NTH:
      if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
        throw new RangeError('TAKE_NTH requires a positive integer n.');
      }
      assertSide(instruction.side, 'TAKE_NTH requires left or right.');
      return `Nehmen Sie die ${ordinalText(instruction.n)} Straße ${instruction.side === SIDES.LEFT ? 'links' : 'rechts'}.`;
    case INSTRUCTION_TYPES.TURN_AT: {
      assertSide(instruction.side, 'TURN_AT requires left or right.');
      const landmark = requireLandmark(town, instruction.landmark);
      return `Biegen Sie ${atPhrase(landmark)} ${instruction.side === SIDES.LEFT ? 'links' : 'rechts'} ab.`;
    }
    case INSTRUCTION_TYPES.UNTIL:
      if (instruction.target === 'junction') {
        return 'Gehen Sie bis zur nächsten Kreuzung.';
      }
      if (typeof instruction.landmark === 'string') {
        const landmark = requireLandmark(town, instruction.landmark);
        if (instruction.side === undefined) return `Gehen Sie bis ${untilPhrase(landmark)}.`;
        return `Gehen Sie bis ${untilPhrase(requireSegmentLandmark(landmark))} auf der ${sideSeatWord(instruction.side)} Seite.`;
      }
      throw new TypeError('UNTIL requires a landmark or junction target.');
    case INSTRUCTION_TYPES.PASS:
      if (instruction.side !== undefined) {
        const landmark = requireSegmentLandmark(requireLandmark(town, instruction.landmark));
        return `Gehen Sie ${sideWord(instruction.side)} ${atPhrase(landmark)} vorbei.`;
      }
      return `Gehen Sie ${passPhrase(requireLandmark(town, instruction.landmark))}.`;
    case INSTRUCTION_TYPES.TURN_AT_JUNCTION:
      if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
        throw new RangeError('TURN_AT_JUNCTION requires a positive integer n.');
      }
      return `Biegen Sie an der ${ordinalDativeText(instruction.n)} Kreuzung ${sideWord(instruction.turn)} ab.`;
    case INSTRUCTION_TYPES.TURN_AT_END:
      return `Biegen Sie am Ende der Straße ${sideWord(instruction.turn)} ab.`;
    case INSTRUCTION_TYPES.DESTINATION_IS:
      if (instruction.relation === 'ahead') return 'Ihr Ziel liegt vor Ihnen.';
      if (isSide(instruction.relation)) {
        return `Ihr Ziel liegt auf der ${sideSeatWord(instruction.relation)} Seite.`;
      }
      throw new RangeError('DESTINATION_IS requires ahead, left, or right.');
    case INSTRUCTION_TYPES.CROSS:
      if (instruction.kind === 'bridge') return 'Gehen Sie über die Brücke.';
      if (instruction.kind === 'street') return 'Gehen Sie über die Straße.';
      throw new RangeError('CROSS requires bridge or street.');
    case INSTRUCTION_TYPES.ALONG:
      if (instruction.feature !== 'river') throw new RangeError('ALONG requires the river feature.');
      return 'Gehen Sie am Fluss entlang.';
    case INSTRUCTION_TYPES.ARRIVE:
      return 'Sie sind da.';
    default:
      throw new RangeError(`Unknown instruction type "${instruction.type}".`);
  }
}

// Connectors make each sentence follow from the last: a turn happens where the walker stands.
// "Dort" points back at the place the previous row named, whether or not the next row turns,
// so it no longer marks the next row as a turn. A composed sentence already carries its own
// "dann", so it gets no connector.
function connectorFor(instructions, index, { composed = false } = {}) {
  if (composed) return '';
  const previous = instructions[index - 1];
  const isTurn = (instruction) => instruction?.type === INSTRUCTION_TYPES.TURN
    || instruction?.type === INSTRUCTION_TYPES.TURN_AT
    || instruction?.type === INSTRUCTION_TYPES.TURN_AT_JUNCTION;
  if (isTurn(previous)) return 'Danach ';
  if (previous?.type === INSTRUCTION_TYPES.PASS || previous?.type === INSTRUCTION_TYPES.UNTIL) return 'Dort ';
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
function normalize(text) {
  if (typeof text !== 'string') throw new TypeError('Text to normalize must be a string.');
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')
    .trim();
}

// Passing a landmark already ends at the next junction, so a turn that follows
// it is exactly a turn at that junction. The sentence says so in one breath.
function composePassAndTurn(instructions, index, town) {
  const pass = instructions[index];
  const turn = instructions[index + 1];
  if (pass?.type !== INSTRUCTION_TYPES.PASS || pass.side === undefined) return null;
  if (turn?.type !== INSTRUCTION_TYPES.TURN || (turn.turn !== 'left' && turn.turn !== 'right')) return null;
  const landmark = requireSegmentLandmark(requireLandmark(town, pass.landmark));
  return `Gehen Sie weiter geradeaus, bis Sie ${sideWord(pass.side)} ${atPhrase(landmark)} vorbei sind, und biegen Sie dann ${sideWord(turn.turn)} ab.`;
}

const COMPOSED_PASS_AND_TURN_PATTERN =
  /^(?:(?:dann|danach|dort) )?gehen sie weiter geradeaus, bis sie (?:(?<side>links|rechts) (?<place>.+)|(?<placeOld>.+) auf der (?<sideOld>linken|rechten) seite) vorbei sind, und biegen sie dann (?<turn>links|rechts) ab$/;

function parseComposedSentence(sentence, town) {
  const match = sentence.match(COMPOSED_PASS_AND_TURN_PATTERN);
  if (!match) return null;
  const side = (match.groups.side ?? match.groups.sideOld)?.startsWith('link') ? SIDES.LEFT : SIDES.RIGHT;
  const landmark = matchLandmarkPhrase(match.groups.place ?? match.groups.placeOld, 'pass', town);
  if (landmark.status !== 'matched' || landmark.landmark.anchor?.type !== 'segment') return null;
  return {
    instructions: [
      { type: INSTRUCTION_TYPES.PASS, landmark: landmark.landmark.id, side },
      { type: INSTRUCTION_TYPES.TURN, turn: match.groups.turn === 'links' ? 'left' : 'right' },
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
  return { instruction: { type: INSTRUCTION_TYPES.CROSS, kind }, diagnostics };
}

function parseClause(clause, town) {
  if (clause === 'biegen sie links ab') {
    return { instruction: { type: INSTRUCTION_TYPES.TURN, turn: 'left' }, diagnostics: [] };
  }
  if (clause === 'biegen sie rechts ab') {
    return { instruction: { type: INSTRUCTION_TYPES.TURN, turn: 'right' }, diagnostics: [] };
  }
  if (clause === 'kehren sie um') {
    return { instruction: { type: INSTRUCTION_TYPES.TURN, turn: 'around' }, diagnostics: [] };
  }
  if (STRAIGHT_PATTERN.test(clause)) {
    return { instruction: { type: INSTRUCTION_TYPES.STRAIGHT }, diagnostics: [] };
  }
  const walkSideMatch = clause.match(WALK_TO_SIDE_PATTERN);
  if (walkSideMatch) {
    return {
      instruction: { type: INSTRUCTION_TYPES.TURN, turn: walkSideMatch[1] === 'links' ? 'left' : 'right' },
      diagnostics: [],
    };
  }
  if (clause === 'gehen sie bis zur naechsten kreuzung') {
    return { instruction: { type: INSTRUCTION_TYPES.UNTIL, target: 'junction' }, diagnostics: [] };
  }
  const riverMatch = clause.match(RIVER_PATTERN);
  if (riverMatch) {
    return {
      instruction: { type: INSTRUCTION_TYPES.ALONG, feature: 'river' },
      diagnostics: RIVER_PHRASES_WITHOUT_NOTE.includes(riverMatch[1])
        ? []
        : [makeDiagnostic(DIAGNOSTIC_CODES.WRONG_ARTICLE_OR_CASE, DIAGNOSTIC_MESSAGES.grammarNote, 'note')],
    };
  }
  if (ARRIVE_PHRASES.includes(clause)) {
    return { instruction: { type: INSTRUCTION_TYPES.ARRIVE }, diagnostics: [] };
  }

  const nthMatch = clause.match(/^nehmen sie die (\S+) strasse (links|rechts)$/);
  if (nthMatch) {
    const n = ordinalValue(nthMatch[1]);
    if (n !== null) {
      return {
        instruction: { type: INSTRUCTION_TYPES.TAKE_NTH, n, side: nthMatch[2] === 'links' ? SIDES.LEFT : SIDES.RIGHT },
        diagnostics: [],
      };
    }
  }

  const colloquialNthMatch = clause.match(TAKE_NTH_COLLOQUIAL_PATTERN);
  if (colloquialNthMatch) {
    const n = ordinalValue(colloquialNthMatch[1]);
    if (n !== null) {
      return {
        instruction: { type: INSTRUCTION_TYPES.TAKE_NTH, n, side: colloquialNthMatch[2] === 'links' ? SIDES.LEFT : SIDES.RIGHT },
        diagnostics: [],
      };
    }
  }

  const junctionTurnMatch = clause.match(TURN_AT_NEXT_JUNCTION_PATTERN);
  if (junctionTurnMatch) {
    return {
      instructions: [
        { type: INSTRUCTION_TYPES.UNTIL, target: 'junction' },
        { type: INSTRUCTION_TYPES.TURN, turn: junctionTurnMatch[1] === 'links' ? 'left' : 'right' },
      ],
      diagnostics: [],
    };
  }

  const turnAtEndMatch = clause.match(/^biegen sie am ende der strasse (links|rechts) ab$/);
  if (turnAtEndMatch) {
    return {
      instruction: { type: INSTRUCTION_TYPES.TURN_AT_END, turn: turnAtEndMatch[1] === 'links' ? 'left' : 'right' },
      diagnostics: [],
    };
  }

  const destinationMatch = clause.match(/^ihr ziel liegt (vor ihnen|auf der (linken|rechten) seite)$/);
  if (destinationMatch) {
    let relation = 'ahead';
    if (destinationMatch[2]) relation = destinationMatch[2] === 'linken' ? SIDES.LEFT : SIDES.RIGHT;
    return { instruction: { type: INSTRUCTION_TYPES.DESTINATION_IS, relation }, diagnostics: [] };
  }

  const shortSidedPassMatch = clause.match(/^gehen sie (links|rechts) (.+) vorbei$/);
  if (shortSidedPassMatch) {
    const landmark = matchLandmarkPhrase(shortSidedPassMatch[2], 'pass', town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched' && landmark.landmark.anchor?.type === 'segment') {
      return {
        instruction: {
          type: INSTRUCTION_TYPES.PASS,
          landmark: landmark.landmark.id,
          side: shortSidedPassMatch[1] === 'links' ? SIDES.LEFT : SIDES.RIGHT,
        },
        diagnostics: landmark.diagnostics,
      };
    }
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
          type: isPass ? INSTRUCTION_TYPES.PASS : INSTRUCTION_TYPES.UNTIL,
          landmark: landmark.landmark.id,
          side: match[2] === 'linken' ? SIDES.LEFT : SIDES.RIGHT,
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
          type: INSTRUCTION_TYPES.TURN_AT,
          landmark: landmark.landmark.id,
          side: turnAtMatch[2] === 'links' ? SIDES.LEFT : SIDES.RIGHT,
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
        instruction: { type: INSTRUCTION_TYPES.UNTIL, landmark: landmark.landmark.id },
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
        instruction: { type: INSTRUCTION_TYPES.PASS, landmark: landmark.landmark.id },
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
    const turn = { type: INSTRUCTION_TYPES.TURN, turn: match[1] === 'links' ? 'left' : 'right' };
    return {
      instructions: clause.includes('kreuzung') ? [{ type: INSTRUCTION_TYPES.UNTIL, target: 'junction' }, turn] : [turn],
      diagnostics: [],
    };
  }
  return null;
}

// "gehen sie zwei kreuzungen geradeaus": one row for a straight run.
const COUNTED_STRAIGHT = /^gehen sie (\S+) kreuzungen geradeaus$/;

function parseCountedStraight(clause) {
  const match = clause.match(COUNTED_STRAIGHT);
  if (!match) return null;
  const n = cardinalValue(match[1]);
  if (n === null || n < 2) return null;
  return { instructions: [{ type: INSTRUCTION_TYPES.STRAIGHT, n }], diagnostics: [] };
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

// "an der zweiten Kreuzung rechts abbiegen": walk there, then turn, as one instruction.
function parseNthJunction(clause) {
  const match = clause.match(NTH_JUNCTION);
  if (!match) return null;
  const n = nthJunctionValue(match[1]);
  if (n === null) return null;
  const rest = `${clause.slice(0, match.index)} ${clause.slice(match.index + match[0].length)}`.replace(/\s+/g, ' ').trim();
  const turn = parseFlexibleTurn(rest);
  if (!turn || turn.instructions.length !== 1 || turn.instructions[0].type !== INSTRUCTION_TYPES.TURN) return null;
  if (turn.instructions[0].turn !== 'left' && turn.instructions[0].turn !== 'right') return null;
  return {
    instructions: [{ type: INSTRUCTION_TYPES.TURN_AT_JUNCTION, n, turn: turn.instructions[0].turn }],
    diagnostics: turn.diagnostics,
  };
}

// "laufen Sie geradeaus", "weiter bis zum Hotel", "gehen Sie geradeaus bis zur Kreuzung".
function parseFlexibleMove(clause, town) {
  if (FLEXIBLE_STRAIGHT.test(clause)) return { instructions: [{ type: INSTRUCTION_TYPES.STRAIGHT }], diagnostics: [] };

  const untilMatch = clause.match(FLEXIBLE_UNTIL);
  if (!untilMatch) return null;
  if (UNTIL_JUNCTION_PHRASE.test(untilMatch[1])) {
    return { instructions: [{ type: INSTRUCTION_TYPES.UNTIL, target: 'junction' }], diagnostics: [] };
  }
  const landmark = matchLandmarkPhrase(untilMatch[1], 'until', town);
  if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
  if (landmark.status !== 'matched') return null;
  return {
    instructions: [{ type: INSTRUCTION_TYPES.UNTIL, landmark: landmark.landmark.id }],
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
  return parseNthJunction(stripped) ?? parseCountedStraight(stripped) ?? parseFlexibleMove(stripped, town) ?? parseFlexibleTurn(stripped);
}

function typoVocabulary(town) {
  const words = new Set(TYPO_VOCABULARY);
  for (const landmark of town.landmarks) {
    for (const word of normalize(landmarkNoun(landmark)).split(' ')) words.add(word);
  }
  return [...words];
}

function makeCommandTemplate(instruction, town, context = {}) {
  return makeTemplate(instruction, [
    slotPart(SLOT_TYPES.COMMAND, instruction, (value) => renderInstruction(value, town, context)),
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
 * Build the gap-fill template for one German instruction.
 */
function gapFillTemplateFor(instruction, town, context = {}) {
  switch (instruction.type) {
    case INSTRUCTION_TYPES.TURN:
      return makeTemplate(instruction, [
        slotPart(SLOT_TYPES.TURN, instruction.turn, (turn) =>
          renderInstruction({ type: INSTRUCTION_TYPES.TURN, turn }, town),
        ),
      ]);
    case INSTRUCTION_TYPES.STRAIGHT:
    case INSTRUCTION_TYPES.ALONG:
    case INSTRUCTION_TYPES.ARRIVE:
      return makeCommandTemplate(instruction, town, context);
    case INSTRUCTION_TYPES.TAKE_NTH:
      return makeTemplate(instruction, [
        textPart('Nehmen Sie die '),
        slotPart(SLOT_TYPES.ORDINAL, instruction.n, (n) => {
          if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Ordinal must be positive.');
          return ordinalText(n);
        }),
        textPart(' Straße '),
        slotPart(SLOT_TYPES.SIDE, instruction.side, (side) =>
          assertSide(side) === SIDES.LEFT ? 'links' : 'rechts'),
        textPart('.'),
      ]);
    case INSTRUCTION_TYPES.TURN_AT: {
      const landmark = requireLandmark(town, instruction.landmark);
      return makeTemplate(instruction, [
        textPart('Biegen Sie '),
        landmarkSlot(SLOT_TYPES.LANDMARK, 'at', landmark, town),
        textPart(' '),
        slotPart(SLOT_TYPES.SIDE, instruction.side, (side) =>
          assertSide(side) === SIDES.LEFT ? 'links' : 'rechts'),
        textPart(' ab.'),
      ]);
    }
    case INSTRUCTION_TYPES.UNTIL:
      if (instruction.target === 'junction') return makeCommandTemplate(instruction, town, context);
      if (instruction.side !== undefined) {
        return sidedLandmarkTemplate(instruction, 'Gehen Sie bis ', 'until', ' Seite.', town);
      }
      return makeTemplate(instruction, [
        textPart('Gehen Sie bis '),
        landmarkSlot(SLOT_TYPES.LANDMARK, 'until', requireLandmark(town, instruction.landmark), town),
        textPart('.'),
      ]);
    case INSTRUCTION_TYPES.PASS:
      if (instruction.side !== undefined) {
        // The side is fixed text: the landmark stays the gap, as in the long form.
        const landmark = requireSegmentLandmark(requireLandmark(town, instruction.landmark));
        return makeTemplate(instruction, [
          textPart('Gehen Sie '),
          textPart(sideWord(instruction.side)),
          textPart(' '),
          landmarkSlot(SLOT_TYPES.LANDMARK, 'at', landmark, town),
          textPart(' vorbei.'),
        ]);
      }
      return makeTemplate(instruction, [
        textPart('Gehen Sie '),
        landmarkSlot(SLOT_TYPES.LANDMARK, 'pass', requireLandmark(town, instruction.landmark), town),
        textPart('.'),
      ]);
    case INSTRUCTION_TYPES.TURN_AT_JUNCTION:
      return makeTemplate(instruction, [
        textPart('Biegen Sie an der '),
        // The direction is the gap; a wrong ordinal would mostly test counting.
        textPart(ordinalDativeText(instruction.n)),
        textPart(' Kreuzung '),
        slotPart(SLOT_TYPES.SIDE, instruction.turn, sideWord),
        textPart(' ab.'),
      ]);
    case INSTRUCTION_TYPES.TURN_AT_END:
      return makeTemplate(instruction, [
        textPart('Biegen Sie am Ende der Straße '),
        slotPart(SLOT_TYPES.SIDE, instruction.turn, sideWord),
        textPart(' ab.'),
      ]);
    case INSTRUCTION_TYPES.DESTINATION_IS:
      return makeCommandTemplate(instruction, town, context);
    case INSTRUCTION_TYPES.CROSS:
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
}

/**
 * Word the opening question of a Task: where the walker is, and where they want to go.
 */
function taskQuestion(start, destination) {
  for (const landmark of [start, destination]) {
    if (!labels.landmarks[landmark?.kind] || !landmarkGenders[landmark.kind]) {
      throw new RangeError('Task landmarks need a German label and gender.');
    }
  }
  return `Entschuldigung! Ich bin ${atPhrase(start)}. Wie komme ich ${untilPhrase(destination)}?`;
}

/** German language pack implementing the shared language-pack contract. */
export const germanLanguagePack = createLanguagePack({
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
    typoVocabulary,
    typoCandidate: (clause, town) => clauseInstructions(parseClause(clause, town)),
  },
  rendering: {
    renderInstruction,
    connectorFor,
    continueSentence,
    composePassAndTurn,
    formatTypoSuggestion: (instructions, town, { render }) => render(instructions, town),
    taskQuestion,
  },
  gapFill: { templateFor: gapFillTemplateFor },
});
