/**
 * Diagnostic codes every pack may emit.
 * One superset: a pack simply never emits codes its grammar has no use for.
 */
export const DIAGNOSTIC_CODES = Object.freeze({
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

/** One diagnostic: a code, a message, a severity and any extra payload. */
export function makeDiagnostic(code, message, severity = 'error', extra = {}) {
  return { code, message, severity, ...extra };
}

/** The all-or-nothing failure result of a parse. */
export function parseFailure(diagnostics) {
  return { success: false, instructions: [], diagnostics };
}
