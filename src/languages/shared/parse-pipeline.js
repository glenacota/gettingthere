import { INSTRUCTION_TYPES } from '../../core/instruction-types.js';
import { DIAGNOSTIC_CODES, makeDiagnostic, parseFailure } from './diagnostics.js';
import { isValidTownContext } from './guards.js';

/** A parsed clause yields one instruction, or several when it names a walk and a turn together. */
export function clauseInstructions(parsed) {
  return parsed?.instructions ?? (parsed?.instruction ? [parsed.instruction] : null);
}

/**
 * Turn a landmark match into a parse result.
 *
 * `build(landmark)` returns an instruction, or null when the match is not the right
 * shape for the clause (for example a side on a junction landmark). Diagnostics from
 * the match follow any the caller adds (such as an informal-register note).
 */
export function landmarkParseResult(match, build, extraDiagnostics = []) {
  if (match.status === 'ambiguous') return { error: DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK };
  if (match.status !== 'matched') return null;
  const instruction = build(match.landmark);
  if (!instruction) return null;
  return { instruction, diagnostics: [...extraDiagnostics, ...match.diagnostics] };
}

/**
 * Build the shared parser for one language.
 *
 * `messages` is the pack's diagnostic copy.
 * `splitUnits(text, town)` splits sentences, handling composed sentences whole.
 * `parseClause` and `parseFlexibleClause` are the strict and fallback matchers.
 * `findTypoSuggestion(clause, town)` returns suggestion text or null.
 */
export function createParse({
  messages,
  splitUnits,
  parseClause,
  parseFlexibleClause,
  findTypoSuggestion,
}) {
  return function parse(text, town) {
    if (typeof text !== 'string') {
      return parseFailure([makeDiagnostic(DIAGNOSTIC_CODES.INVALID_TEXT, messages.invalidText)]);
    }
    if (!isValidTownContext(town)) {
      return parseFailure([
        makeDiagnostic(DIAGNOSTIC_CODES.INVALID_TOWN_CONTEXT, messages.invalidTown),
      ]);
    }

    const clauses = splitUnits(text, town);
    if (clauses.length === 0) {
      return parseFailure([
        makeDiagnostic(DIAGNOSTIC_CODES.EMPTY_DIRECTIONS, messages.emptyDirections),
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
        parsedInstructions.push(...instructions);
        diagnostics.push(...parsed.diagnostics.map((diagnostic) => ({ ...diagnostic, clauseIndex: index })));
        continue;
      }

      failed = true;
      if (parsed?.error === DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK) {
        diagnostics.push(
          makeDiagnostic(DIAGNOSTIC_CODES.AMBIGUOUS_LANDMARK, messages.ambiguousLandmark, 'error', {
            clauseIndex: index,
            clause,
          }),
        );
        continue;
      }

      const suggestion = findTypoSuggestion(clause, town);
      diagnostics.push(
        suggestion
          ? makeDiagnostic(DIAGNOSTIC_CODES.TYPO_SUGGESTION, messages.typoSuggestion(suggestion), 'error', {
              clauseIndex: index,
              clause,
              suggestion,
            })
          : makeDiagnostic(DIAGNOSTIC_CODES.UNRECOGNIZED_TEXT, messages.unrecognizedText, 'error', {
              clauseIndex: index,
              clause,
            }),
      );
    }

    const arriveIndex = parsedInstructions.findIndex(({ type }) => type === INSTRUCTION_TYPES.ARRIVE);
    if (arriveIndex !== -1 && arriveIndex !== parsedInstructions.length - 1) {
      failed = true;
      diagnostics.push(
        makeDiagnostic(DIAGNOSTIC_CODES.ARRIVE_NOT_FINAL, messages.arriveNotFinal),
      );
    }

    if (failed) return parseFailure(diagnostics);
    return { success: true, instructions: parsedInstructions, diagnostics };
  };
}
