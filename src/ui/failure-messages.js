import { FAILURE_REASONS } from '../core/failure-reasons.js';

/**
 * Learner-facing text for each simulation failure reason.
 *
 * Kept apart from the DOM code in main.js so a test can check that every reason
 * the simulation can return has a message. Without one, the learner sees the raw code.
 */
const INVALID_INPUT = 'The directions could not be followed as written.';
const NOT_AT_DESTINATION = 'The walker has not reached the destination.';

// Reasons a learner can act on. Everything else falls back to the generic message.
const SPECIFIC_MESSAGES = Object.freeze({
  [FAILURE_REASONS.ARRIVE_NOT_AT_DESTINATION]: NOT_AT_DESTINATION,
  [FAILURE_REASONS.ARRIVE_NOT_FINAL]: 'Arrival must be the final instruction.',
  [FAILURE_REASONS.CONSECUTIVE_TURNS]: 'You cannot turn twice in a row. Move on first.',
  [FAILURE_REASONS.CROSS_NOT_AT_JUNCTION]: 'Crossing starts at a junction.',
  [FAILURE_REASONS.DESTINATION_IS_NOT_FINAL]: 'The destination must be the final instruction.',
  [FAILURE_REASONS.DESTINATION_NOT_DESCRIBED]: 'The destination is not where the directions say.',
  [FAILURE_REASONS.DESTINATION_NOT_REACHED]: NOT_AT_DESTINATION,
  [FAILURE_REASONS.LANDMARK_NOT_AHEAD]: 'That landmark is not ahead on this street.',
  [FAILURE_REASONS.LANDMARK_NOT_AT_JUNCTION]: 'That landmark is not at a junction.',
  [FAILURE_REASONS.LANDMARK_NOT_FOUND]: 'That landmark is not on this map.',
  [FAILURE_REASONS.NO_CROSSING]: 'There is nothing to cross ahead.',
  [FAILURE_REASONS.NO_EXIT]: 'There is no street ahead.',
  [FAILURE_REASONS.NO_RIVER_AHEAD]: 'There is no river beside the street ahead.',
  [FAILURE_REASONS.NO_SUCH_INTERSECTION]: 'There is no such crossing on this route.',
  [FAILURE_REASONS.NO_SUCH_STREET]: 'That numbered street is not on this route.',
  [FAILURE_REASONS.NO_TURN]: 'There is no street in that direction.',
  [FAILURE_REASONS.NOT_AT_LANDMARK]: 'The walker is not at that landmark.',
  [FAILURE_REASONS.SIDE_NOT_APPLICABLE]: 'Only a landmark on a street can be passed on one side.',
  [FAILURE_REASONS.TURN_NOT_AT_JUNCTION]: 'You can turn only at a junction.',
  [FAILURE_REASONS.UNKNOWN_INSTRUCTION]: 'This instruction is not one the walker knows.',
  [FAILURE_REASONS.WRONG_CROSSING_KIND]: 'That crossing does not match the street ahead.',
  [FAILURE_REASONS.WRONG_SIDE]: 'That landmark is on the other side of the street.',
});

export const FAILURE_MESSAGES = Object.freeze({
  ...Object.fromEntries(
    Object.values(FAILURE_REASONS).map((reason) => [reason, INVALID_INPUT]),
  ),
  ...SPECIFIC_MESSAGES,
});

/** Message for a simulation reason, with a generic fallback for reasons not yet listed. */
export function failureMessage(reason) {
  return FAILURE_MESSAGES[reason] ?? `The route cannot continue (${reason}).`;
}
