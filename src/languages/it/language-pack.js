import { italianMapLabels } from './map-labels.js';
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

// "al secondo incrocio" takes the masculine form; the feminine list serves "la seconda strada".
const ORDINAL_WORDS_MASCULINE = Object.freeze([
  'primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto',
  'settimo', 'ottavo', 'nono', 'decimo', 'undicesimo', 'dodicesimo',
]);

function ordinalValue(token) {
  const digits = token.match(/^(\d+)(?:ª|a|°)$/);
  if (digits) {
    const n = Number(digits[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  const feminine = ORDINAL_WORDS.indexOf(token);
  if (feminine !== -1) return feminine + 1;
  const masculine = ORDINAL_WORDS_MASCULINE.indexOf(token);
  return masculine === -1 ? null : masculine + 1;
}

const CARDINAL_WORDS = Object.freeze([
  'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici',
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
  typoSuggestion: (suggestion) => `Intendeva “${suggestion}”?`,
});

const VOWELS = 'aeiouàèéìòù';
const VOWEL_INITIAL = new RegExp(`^[${VOWELS}]`, 'i');
const MASCULINE_LO = new RegExp(`^(?:s[^${VOWELS}]|z|gn|ps|x|y)`, 'i');
const SILENT_H = /^h/i;

const requireLandmark = createLandmarkLookup({ labels, landmarkGenders, languageName: 'Italian' });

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

// Masculine ordinal with its article: "al secondo", "all'ottavo". Digits take "al" before them.
function junctionOrdinal(n) {
  const word = n <= ORDINAL_WORDS_MASCULINE.length ? ORDINAL_WORDS_MASCULINE[n - 1] : `${n}°`;
  return `${/^[aeiou]/.test(word) ? "all'" : 'al '}${word}`;
}

function sideName(side) {
  return assertSide(side) === SIDES.LEFT ? 'sinistra' : 'destra';
}

// Passing a landmark already ends at the next junction, so a turn after it is the turn there.
// "passa davanti" matches the standalone PASS wording, so one instruction sounds the same everywhere.
function composePassAndTurn(instructions, index, town) {
  const pass = instructions[index];
  const turn = instructions[index + 1];
  if (pass?.type !== INSTRUCTION_TYPES.PASS || pass.side === undefined) return null;
  if (turn?.type !== INSTRUCTION_TYPES.TURN || (turn.turn !== 'left' && turn.turn !== 'right')) return null;
  const landmark = requireSegmentLandmark(requireLandmark(town, pass.landmark));
  return `Vada dritto finché non passa davanti ${aPhrase(landmark)} sulla ${sideName(pass.side)}, poi giri a ${sideName(turn.turn)} all'incrocio successivo.`;
}

// Matched on the accent-stripped sentence, so "finché" and "finche" are the same.
const COMPOSED_PASS_AND_TURN_PATTERN =
  /^(?:poi )?vada dritto finche non passa davanti (.+) sulla (sinistra|destra), poi giri a (sinistra|destra) all'incrocio successivo$/;

function parseComposedSentence(sentence, town) {
  const match = sentence.match(COMPOSED_PASS_AND_TURN_PATTERN);
  if (!match) return null;
  const landmark = matchLandmarkPhrase(match[1], town);
  if (landmark.status !== 'matched' || landmark.landmark.anchor?.type !== 'segment') return null;
  return {
    instructions: [
      { type: INSTRUCTION_TYPES.PASS, landmark: landmark.landmark.id, side: sideOf(match[2]) },
      { type: INSTRUCTION_TYPES.TURN, turn: sideOf(match[3]) },
    ],
  };
}

// Sentences are split first so a composed sentence is read whole; its commas and "poi"
// would otherwise be clause breaks.
function splitUnits(text, town) {
  return normalize(text)
    .split(/\.\s*/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .flatMap((sentence) => {
      const composed = parseComposedSentence(stripAccents(sentence), town);
      return composed ? [composed] : splitClauses(sentence).map(stripAccents);
    });
}

function renderInstruction(instruction, town, context = {}) {
  if (!isRecord(instruction) || typeof instruction.type !== 'string') {
    throw new TypeError('Instruction must be an object with a type.');
  }

  switch (instruction.type) {
    case INSTRUCTION_TYPES.TURN:
      if (instruction.turn === 'left') return 'Giri a sinistra.';
      if (instruction.turn === 'right') return 'Giri a destra.';
      if (instruction.turn === 'around') return 'Torni indietro.';
      throw new RangeError('TURN requires left, right, or around.');
    case INSTRUCTION_TYPES.STRAIGHT: {
      const count = instruction.n ?? 1;
      if (!Number.isSafeInteger(count) || count < 1) {
        throw new RangeError('STRAIGHT requires a positive integer count.');
      }
      if (count === 1) {
        // A second straight sentence in a row reads as a continuation, not a new command.
        return context.previous?.type === INSTRUCTION_TYPES.STRAIGHT ? 'Prosegua dritto.' : 'Vada dritto.';
      }
      return `Vada dritto per ${cardinalText(count)} incroci.`;
    }
    case INSTRUCTION_TYPES.TAKE_NTH:
      if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
        throw new RangeError('TAKE_NTH requires a positive integer n.');
      }
      assertSide(instruction.side, 'TAKE_NTH requires left or right.');
      return `Prenda la ${ordinalText(instruction.n)} strada a ${instruction.side === SIDES.LEFT ? 'sinistra' : 'destra'}.`;
    case INSTRUCTION_TYPES.TURN_AT: {
      assertSide(instruction.side, 'TURN_AT requires left or right.');
      const landmark = requireLandmark(town, instruction.landmark);
      return `Giri a ${instruction.side === SIDES.LEFT ? 'sinistra' : 'destra'} ${aPhrase(landmark)}.`;
    }
    case INSTRUCTION_TYPES.UNTIL:
      if (instruction.target === 'junction') {
        return 'Vada fino al prossimo incrocio.';
      }
      if (typeof instruction.landmark === 'string') {
        const landmark = requireLandmark(town, instruction.landmark);
        if (instruction.side === undefined) return `Vada fino ${aPhrase(landmark)}.`;
        return `Vada fino ${aPhrase(requireSegmentLandmark(landmark))} sulla ${sideName(instruction.side)}.`;
      }
      throw new TypeError('UNTIL requires a landmark or junction target.');
    case INSTRUCTION_TYPES.PASS:
      if (instruction.side !== undefined) {
        const landmark = requireSegmentLandmark(requireLandmark(town, instruction.landmark));
        return `Passi davanti ${aPhrase(landmark)} sulla ${sideName(instruction.side)}.`;
      }
      return `Passi davanti ${aPhrase(requireLandmark(town, instruction.landmark))}.`;
    case INSTRUCTION_TYPES.TURN_AT_JUNCTION:
      if (!Number.isSafeInteger(instruction.n) || instruction.n < 1) {
        throw new RangeError('TURN_AT_JUNCTION requires a positive integer n.');
      }
      return `Giri a ${sideName(instruction.turn)} ${junctionOrdinal(instruction.n)} incrocio.`;
    case INSTRUCTION_TYPES.TURN_AT_END:
      return `Giri a ${sideName(instruction.turn)} alla fine della strada.`;
    case INSTRUCTION_TYPES.DESTINATION_IS:
      if (instruction.relation === 'ahead') return 'La destinazione è davanti a lei.';
      if (isSide(instruction.relation)) {
        return `La destinazione è sulla ${sideName(instruction.relation)}.`;
      }
      throw new RangeError('DESTINATION_IS requires ahead, left, or right.');
    case INSTRUCTION_TYPES.CROSS:
      if (instruction.kind === 'bridge') return 'Attraversi il ponte.';
      if (instruction.kind === 'street') return 'Attraversi la strada.';
      throw new RangeError('CROSS requires bridge or street.');
    case INSTRUCTION_TYPES.ALONG:
      if (instruction.feature !== 'river') throw new RangeError('ALONG requires the river feature.');
      return 'Vada lungo il fiume.';
    case INSTRUCTION_TYPES.ARRIVE:
      return 'È arrivato.';
    default:
      throw new RangeError(`Unknown instruction type "${instruction.type}".`);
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
function normalize(text) {
  if (typeof text !== 'string') throw new TypeError('Text to normalize must be a string.');
  return text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const ARRIVE_SENTINEL = '\uE000';
const ORDINAL_SENTINEL = '\uE001';

// Longer prefixes first: "all'" must win over "al", "a la" over "a".
const LANDMARK_PREFIXES = Object.freeze([
  "a l'", 'alla', 'allo', "all'", 'al',
  'a la', 'a lo', 'a il',
  "l'", 'la', 'lo', 'il',
  'a',
]);

const LEI_FORMS = Object.freeze({
  'giri a sinistra': { type: INSTRUCTION_TYPES.TURN, turn: 'left' },
  'giri a destra': { type: INSTRUCTION_TYPES.TURN, turn: 'right' },
  'torni indietro': { type: INSTRUCTION_TYPES.TURN, turn: 'around' },
  'vada dritto': { type: INSTRUCTION_TYPES.STRAIGHT },
  'vada lungo il fiume': { type: INSTRUCTION_TYPES.ALONG, feature: 'river' },
  'vada fino al prossimo incrocio': { type: INSTRUCTION_TYPES.UNTIL, target: 'junction' },
  'e arrivato': { type: INSTRUCTION_TYPES.ARRIVE },
});

const TU_FORMS = Object.freeze({
  'gira a sinistra': { type: INSTRUCTION_TYPES.TURN, turn: 'left' },
  'gira a destra': { type: INSTRUCTION_TYPES.TURN, turn: 'right' },
  'torna indietro': { type: INSTRUCTION_TYPES.TURN, turn: 'around' },
  'vai dritto': { type: INSTRUCTION_TYPES.STRAIGHT },
  'vai lungo il fiume': { type: INSTRUCTION_TYPES.ALONG, feature: 'river' },
  'vai fino al prossimo incrocio': { type: INSTRUCTION_TYPES.UNTIL, target: 'junction' },
  'sei arrivato': { type: INSTRUCTION_TYPES.ARRIVE },
});

const TYPO_VOCABULARY = Object.freeze([
  'giri', 'gira', 'vada', 'vai', 'torni', 'torna', 'indietro',
  'dritto', 'prenda', 'prendi', 'la', 'strada', 'a', 'sinistra', 'destra',
  'fino', 'passi', 'passa', 'davanti', 'attraversi', 'attraversa',
  'il', 'ponte', 'lungo', 'fiume', 'sei', 'arrivato', 'prossimo', 'incrocio',
  'al', 'allo', 'alla', "all'", 'per', 'favore',
]);

function stripAccents(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function matchText(text) {
  return stripAccents(normalize(text));
}

// Split before stripping accents: "è arrivato" must not become "e arrivato" and then split on "e".
function splitClauses(text) {
  return normalize(text)
    .replace(/(\d+)([ªa°])/g, (_, digits, suffix) => `${digits}${ORDINAL_SENTINEL}${suffix}`)
    .replace(/(^|\s)(?:è|e) arrivato\b/g, (_, before) => `${before}${ARRIVE_SENTINEL}`)
    .split(/(?:[.,;]|\b(?:e|poi|dopo|quindi)\b|\s(?=a\s(?:giri|gira|svolti|svolta)\b))/)
    .map((clause) => clause
      .replaceAll(ORDINAL_SENTINEL, '')
      .replaceAll(ARRIVE_SENTINEL, 'e arrivato')
      .trim())
    .map((clause) => clause.replace(/^per favore(?:\s+|$)/, '').replace(/^a\s+(?=(?:giri|gira|svolti|svolta)\b)/, '').trim())
    .filter(Boolean);
}

function informalNote() {
  return makeDiagnostic(DIAGNOSTIC_CODES.INFORMAL_REGISTER, DIAGNOSTIC_MESSAGES.informalRegister, 'note');
}

function correctPrefix(landmark) {
  const article = definiteArticle(landmark).trimEnd();
  if (article === 'il') return 'al';
  if (article === 'lo') return 'allo';
  if (article === 'la') return 'alla';
  return "all'";
}

function grammarHint(landmark) {
  return `Controlli l’articolo: si dice “${aPhrase(landmark)}”.`;
}

// Elision joins prefix and noun ("all'ospedale"), so prefixes ending in an apostrophe need no space.
function matchLandmarkPhrase(text, town) {
  const prefix = LANDMARK_PREFIXES.find((candidate) => (candidate.endsWith("'")
    ? text.startsWith(candidate)
    : text.startsWith(`${candidate} `)));
  if (!prefix) return { status: 'none' };

  const noun = matchText(text.slice(prefix.length));
  const namedMatches = town.landmarks.filter((landmark) => matchText(landmarkNoun(landmark)) === noun);
  const kindMatches = namedMatches.length > 0
    ? namedMatches
    : town.landmarks.filter((landmark) => matchText(labels.landmarks[landmark.kind]) === noun);

  if (kindMatches.length === 0) return { status: 'none' };
  if (kindMatches.length > 1) return { status: 'ambiguous' };

  const landmark = kindMatches[0];
  return {
    status: 'matched',
    landmark,
    diagnostics: prefix === correctPrefix(landmark)
      ? []
      : [makeDiagnostic(DIAGNOSTIC_CODES.WRONG_ARTICLE_OR_CASE, grammarHint(landmark), 'note')],
  };
}

function matchCrossing(text) {
  const match = text.match(/^(?:(il|lo|la)\s+)?(ponte|strada)$/);
  if (!match) return null;
  const kind = match[2] === 'ponte' ? 'bridge' : 'street';
  const diagnostics = match[1] === (kind === 'bridge' ? 'il' : 'la')
    ? []
    : [makeDiagnostic(DIAGNOSTIC_CODES.WRONG_ARTICLE_OR_CASE, DIAGNOSTIC_MESSAGES.grammarNote, 'note')];
  return { instruction: { type: INSTRUCTION_TYPES.CROSS, kind }, diagnostics };
}

function parseClause(clause, town) {
  if (LEI_FORMS[clause]) return { instruction: LEI_FORMS[clause], diagnostics: [] };
  if (TU_FORMS[clause]) return { instruction: TU_FORMS[clause], diagnostics: [informalNote()] };

  const nthMatch = clause.match(/^(prenda|prendi) la (\S+) strada a (sinistra|destra)$/);
  if (nthMatch) {
    const n = ordinalValue(nthMatch[2]);
    if (n !== null) {
      return {
        instruction: { type: INSTRUCTION_TYPES.TAKE_NTH, n, side: nthMatch[3] === 'sinistra' ? SIDES.LEFT : SIDES.RIGHT },
        diagnostics: nthMatch[1] === 'prenda' ? [] : [informalNote()],
      };
    }
  }

  const sidedPassMatch = clause.match(/^(passi|passa) davanti (.+) sulla (sinistra|destra)$/);
  const sidedUntilMatch = clause.match(/^(vada|vai) fino (.+) sulla (sinistra|destra)$/);
  if (sidedPassMatch || sidedUntilMatch) {
    const match = sidedPassMatch ?? sidedUntilMatch;
    const landmark = matchLandmarkPhrase(match[2], town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched' && landmark.landmark.anchor?.type === 'segment') {
      const informal = match[1] === 'passa' || match[1] === 'vai';
      return {
        instruction: {
          type: sidedPassMatch ? INSTRUCTION_TYPES.PASS : INSTRUCTION_TYPES.UNTIL,
          landmark: landmark.landmark.id,
          side: sideOf(match[3]),
        },
        diagnostics: [...(informal ? [informalNote()] : []), ...landmark.diagnostics],
      };
    }
  }

  const destinationMatch = clause.match(/^la destinazione e (davanti a lei|sulla (sinistra|destra))$/);
  if (destinationMatch) {
    let relation = 'ahead';
    if (destinationMatch[2]) relation = sideOf(destinationMatch[2]);
    return { instruction: { type: INSTRUCTION_TYPES.DESTINATION_IS, relation }, diagnostics: [] };
  }

  const turnAtEndMatch = clause.match(/^(giri|gira) a (sinistra|destra) alla fine della strada$/);
  if (turnAtEndMatch) {
    return {
      instruction: { type: INSTRUCTION_TYPES.TURN_AT_END, turn: sideOf(turnAtEndMatch[2]) },
      diagnostics: turnAtEndMatch[1] === 'giri' ? [] : [informalNote()],
    };
  }

  const turnAtMatch = clause.match(/^(giri|gira) a (sinistra|destra) (.+)$/);
  if (turnAtMatch) {
    const landmark = matchLandmarkPhrase(turnAtMatch[3], town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched') {
      return {
        instruction: {
          type: INSTRUCTION_TYPES.TURN_AT,
          landmark: landmark.landmark.id,
          side: turnAtMatch[2] === 'sinistra' ? SIDES.LEFT : SIDES.RIGHT,
        },
        diagnostics: [
          ...(turnAtMatch[1] === 'giri' ? [] : [informalNote()]),
          ...landmark.diagnostics,
        ],
      };
    }
  }

  const untilMatch = clause.match(/^(vada|vai) fino (.+)$/);
  if (untilMatch) {
    const landmark = matchLandmarkPhrase(untilMatch[2], town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched') {
      return {
        instruction: { type: INSTRUCTION_TYPES.UNTIL, landmark: landmark.landmark.id },
        diagnostics: [
          ...(untilMatch[1] === 'vada' ? [] : [informalNote()]),
          ...landmark.diagnostics,
        ],
      };
    }
  }

  const passMatch = clause.match(/^(passi|passa) davanti (.+)$/);
  if (passMatch) {
    const landmark = matchLandmarkPhrase(passMatch[2], town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched') {
      return {
        instruction: { type: INSTRUCTION_TYPES.PASS, landmark: landmark.landmark.id },
        diagnostics: [
          ...(passMatch[1] === 'passi' ? [] : [informalNote()]),
          ...landmark.diagnostics,
        ],
      };
    }
  }

  const crossMatch = clause.match(/^(attraversi|attraversa) (.+)$/);
  if (crossMatch) {
    const crossing = matchCrossing(crossMatch[2]);
    if (crossing) {
      return {
        instruction: crossing.instruction,
        diagnostics: [
          ...(crossMatch[1] === 'attraversi' ? [] : [informalNote()]),
          ...crossing.diagnostics,
        ],
      };
    }
  }

  return null;
}

// Fillers that only add emphasis or sequencing; "poi" and "e" are already clause separators.
const LEADING_FILLERS = /^(?:(?:ancora|quindi|allora|infine|dopo|poi)\s+)+/;
// Emphasis words that can sit between a verb and its direction: "vada sempre dritto".
const EMPHASIS_WORDS = /\b(?:sempre|ancora|pure)\b/g;
// Formal verbs first, then the tu forms that earn a register note.
const MOVE_VERBS = Object.freeze({
  vada: false, prosegua: false, continui: false, proceda: false,
  vai: true, prosegui: true, continua: true, procedi: true,
});
const TURN_VERBS = Object.freeze({ giri: false, svolti: false, gira: true, svolta: true });
const FORWARD_WORDS = '(?:dritto|diritto|avanti)';
// "al prossimo incrocio", "all'incrocio", "all'incrocio successivo".
const JUNCTION_PHRASE = "(?:al|all')\\s?(?:prossimo )?incrocio(?: successivo| seguente)?";
const JUNCTION_ONLY = new RegExp(`^${JUNCTION_PHRASE}$`);

function sideOf(word) {
  return word === 'sinistra' ? SIDES.LEFT : SIDES.RIGHT;
}

// "a destra", "giri a destra", plus an optional junction: "a destra al prossimo incrocio".
function parseFlexibleTurn(clause) {
  const match = clause.match(/^(?:(giri|svolti|gira|svolta) )?a (sinistra|destra)(?: (.+))?$/);
  if (!match) return null;
  const [, verb, side, rest] = match;
  const turn = { type: INSTRUCTION_TYPES.TURN, turn: sideOf(side) };
  const diagnostics = verb && TURN_VERBS[verb] ? [informalNote()] : [];
  if (rest === undefined) return { instructions: [turn], diagnostics };
  if (!JUNCTION_ONLY.test(rest)) return null;
  return { instructions: [{ type: INSTRUCTION_TYPES.UNTIL, target: 'junction' }, turn], diagnostics };
}

// "vada dritto per due incroci": one row for a straight run.
const COUNTED_STRAIGHT = /^(?:vada|prosegua|continui) dritto per (\S+) incroci$/;

function parseCountedStraight(clause) {
  const match = clause.match(COUNTED_STRAIGHT);
  if (!match) return null;
  const n = cardinalValue(match[1]);
  if (n === null || n < 2) return null;
  return { instructions: [{ type: INSTRUCTION_TYPES.STRAIGHT, n }], diagnostics: [] };
}

// "al secondo incrocio", "all'undicesimo incrocio". "prossimo" and "successivo" are not ordinals here.
const NTH_JUNCTION = /(?:^|\s)(?:al|all')\s?(\S+) incrocio(?=\s|$)/;
const MAX_NTH_JUNCTION = 20;

// "giri a destra al secondo incrocio": walk there, then turn, as one instruction.
function parseNthJunction(clause) {
  const match = clause.match(NTH_JUNCTION);
  if (!match) return null;
  const n = ordinalValue(match[1]);
  if (n === null || n > MAX_NTH_JUNCTION) return null;
  const rest = `${clause.slice(0, match.index)} ${clause.slice(match.index + match[0].length)}`.replace(/\s+/g, ' ').trim();
  const turn = parseFlexibleTurn(rest);
  if (!turn || turn.instructions.length !== 1 || turn.instructions[0].type !== INSTRUCTION_TYPES.TURN) return null;
  if (turn.instructions[0].turn !== 'left' && turn.instructions[0].turn !== 'right') return null;
  return {
    instructions: [{ type: INSTRUCTION_TYPES.TURN_AT_JUNCTION, n, turn: turn.instructions[0].turn }],
    diagnostics: turn.diagnostics,
  };
}

// "all'incrocio svolti a destra": the junction comes first, then a turn.
function parseJunctionThenTurn(clause) {
  const match = clause.match(new RegExp(`^(${JUNCTION_PHRASE}) (.+)$`));
  if (!match) return null;
  const turn = parseFlexibleTurn(match[2]);
  if (!turn || turn.instructions.length !== 1) return null;
  return {
    instructions: [{ type: INSTRUCTION_TYPES.UNTIL, target: 'junction' }, ...turn.instructions],
    diagnostics: turn.diagnostics,
  };
}

// "prosegua dritto", "vada dritto fino all'incrocio", "continui fino all'albergo".
function parseFlexibleMove(clause, town) {
  const match = clause.match(new RegExp(`^(${Object.keys(MOVE_VERBS).join('|')})(?: ${FORWARD_WORDS})?(?: (.+))?$`));
  if (!match) return null;
  const [whole, verb, rest] = match;
  const diagnostics = MOVE_VERBS[verb] ? [informalNote()] : [];
  if (rest === undefined) {
    // A bare verb says nothing about where to stop, so only "dritto" makes it an instruction.
    return new RegExp(`${FORWARD_WORDS}$`).test(whole)
      ? { instructions: [{ type: INSTRUCTION_TYPES.STRAIGHT }], diagnostics }
      : null;
  }
  if (rest.startsWith('fino ')) {
    const target = rest.slice('fino '.length);
    if (JUNCTION_ONLY.test(target)) {
      return { instructions: [{ type: INSTRUCTION_TYPES.UNTIL, target: 'junction' }], diagnostics };
    }
    const landmark = matchLandmarkPhrase(target, town);
    if (landmark.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
    if (landmark.status === 'matched') {
      return {
        instructions: [{ type: INSTRUCTION_TYPES.UNTIL, landmark: landmark.landmark.id }],
        diagnostics: [...diagnostics, ...landmark.diagnostics],
      };
    }
  }
  return null;
}

/**
 * Fallback for clauses the strict forms miss: synonyms, fillers, a missing verb, or one clause
 * that stands for several instructions. It runs only after parseClause finds nothing, so the
 * canonical rendering always parses exactly as before.
 */
function parseFlexibleClause(clause, town) {
  const stripped = clause.replace(LEADING_FILLERS, '').replace(EMPHASIS_WORDS, ' ').replace(/\s+/g, ' ').trim();
  if (!stripped) return null;
  return parseNthJunction(stripped)
    ?? parseCountedStraight(stripped)
    ?? parseFlexibleMove(stripped, town)
    ?? parseFlexibleTurn(stripped)
    ?? parseJunctionThenTurn(stripped);
}

function typoVocabulary(town) {
  const words = new Set(TYPO_VOCABULARY);
  for (const landmark of town.landmarks) {
    for (const word of matchText(landmarkNoun(landmark)).split(' ')) words.add(word);
  }
  return [...words];
}

function makeCommandTemplate(instruction, town, context = {}) {
  return makeTemplate(instruction, [
    slotPart(SLOT_TYPES.COMMAND, instruction, (value) => renderInstruction(value, town, context)),
  ]);
}

function landmarkSlot(slotType, landmark, town) {
  return slotPart(slotType, landmark.id, (landmarkId) => aPhrase(requireLandmark(town, landmarkId)));
}

function sidedLandmarkTemplate(instruction, prefix, suffix, town) {
  const landmark = requireSegmentLandmark(requireLandmark(town, instruction.landmark));
  return makeTemplate(instruction, [
    textPart(prefix),
    landmarkSlot(SLOT_TYPES.LANDMARK, landmark, town),
    textPart(' sulla '),
    slotPart(SLOT_TYPES.SIDE, instruction.side, sideName),
    textPart(suffix),
  ]);
}

/**
 * Build the gap-fill template for one Italian instruction.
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
        textPart('Prenda la '),
        slotPart(SLOT_TYPES.ORDINAL, instruction.n, (n) => {
          if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Ordinal must be positive.');
          return ordinalText(n);
        }),
        textPart(' strada a '),
        slotPart(SLOT_TYPES.SIDE, instruction.side, (side) =>
          assertSide(side) === SIDES.LEFT ? 'sinistra' : 'destra'),
        textPart('.'),
      ]);
    case INSTRUCTION_TYPES.TURN_AT: {
      const landmark = requireLandmark(town, instruction.landmark);
      return makeTemplate(instruction, [
        textPart('Giri a '),
        slotPart(SLOT_TYPES.SIDE, instruction.side, (side) =>
          assertSide(side) === SIDES.LEFT ? 'sinistra' : 'destra'),
        textPart(' '),
        landmarkSlot(SLOT_TYPES.LANDMARK, landmark, town),
        textPart('.'),
      ]);
    }
    case INSTRUCTION_TYPES.UNTIL:
      if (instruction.target === 'junction') return makeCommandTemplate(instruction, town, context);
      if (instruction.side !== undefined) return sidedLandmarkTemplate(instruction, 'Vada fino ', '.', town);
      return makeTemplate(instruction, [
        textPart('Vada fino '),
        landmarkSlot(SLOT_TYPES.LANDMARK, requireLandmark(town, instruction.landmark), town),
        textPart('.'),
      ]);
    case INSTRUCTION_TYPES.PASS:
      if (instruction.side !== undefined) return sidedLandmarkTemplate(instruction, 'Passi davanti ', '.', town);
      return makeTemplate(instruction, [
        textPart('Passi davanti '),
        landmarkSlot(SLOT_TYPES.LANDMARK, requireLandmark(town, instruction.landmark), town),
        textPart('.'),
      ]);
    case INSTRUCTION_TYPES.TURN_AT_JUNCTION:
      return makeTemplate(instruction, [
        textPart('Giri a '),
        slotPart(SLOT_TYPES.SIDE, instruction.turn, sideName),
        textPart(' '),
        slotPart(SLOT_TYPES.ORDINAL, instruction.n, (n) => {
          if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Ordinal must be positive.');
          return junctionOrdinal(n);
        }),
        textPart(' incrocio.'),
      ]);
    case INSTRUCTION_TYPES.TURN_AT_END:
      return makeTemplate(instruction, [
        textPart('Giri a '),
        slotPart(SLOT_TYPES.SIDE, instruction.turn, sideName),
        textPart(' alla fine della strada.'),
      ]);
    case INSTRUCTION_TYPES.DESTINATION_IS:
      return makeCommandTemplate(instruction, town, context);
    case INSTRUCTION_TYPES.CROSS:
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
}

/**
 * Word the opening question of a Task: where the walker is, and where they want to go.
 */
function taskQuestion(start, destination) {
  for (const landmark of [start, destination]) {
    if (!labels.landmarks[landmark?.kind] || !landmarkGenders[landmark.kind]) {
      throw new RangeError('Task landmarks need an Italian label and gender.');
    }
  }
  return `Scusi! Sono ${aPhrase(start)}. Come arrivo ${aPhrase(destination)}?`;
}

/** Italian language pack implementing the shared language-pack contract. */
export const italianLanguagePack = createLanguagePack({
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
    // A composed sentence already contains "poi", so it gets no connector.
    // Draft mix for native review: alternate Poi with no connector, and never before ARRIVE.
    connectorFor: (instructions, index, { composed = false } = {}) => {
      if (composed || instructions[index]?.type === INSTRUCTION_TYPES.ARRIVE) return '';
      return index % 2 === 1 ? 'Poi ' : '';
    },
    continueSentence,
    composePassAndTurn,
    formatTypoSuggestion: (instructions, town, { render }) => render(instructions, town),
    taskQuestion,
  },
  gapFill: { templateFor: gapFillTemplateFor },
});
