/**
 * Learner-facing text for each simulation failure reason.
 *
 * Kept apart from the DOM code in main.js so a test can check that every reason
 * the simulation can return has a message. Without one, the learner sees the raw code.
 */
const INVALID_INPUT = 'The directions could not be followed as written.';

export const FAILURE_MESSAGES = Object.freeze({
  no_exit: 'There is no street ahead.',
  no_turn: 'There is no street in that direction.',
  turn_not_at_junction: 'You can turn only at a junction.',
  consecutive_turns: 'You cannot turn twice in a row. Move on first.',
  no_such_street: 'That numbered street is not on this route.',
  no_such_intersection: 'There is no such crossing on this route.',
  landmark_not_ahead: 'That landmark is not ahead on this street.',
  landmark_not_at_junction: 'That landmark is not at a junction.',
  landmark_not_found: 'That landmark is not on this map.',
  not_at_landmark: 'The walker is not at that landmark.',
  wrong_side: 'That landmark is on the other side of the street.',
  side_not_applicable: 'Only a landmark on a street can be passed on one side.',
  no_river_ahead: 'There is no river beside the street ahead.',
  no_crossing: 'There is nothing to cross ahead.',
  wrong_crossing_kind: 'That crossing does not match the street ahead.',
  cross_not_at_junction: 'Crossing starts at a junction.',
  destination_not_described: 'The destination is not where the directions say.',
  destination_is_not_final: 'The destination must be the final instruction.',
  destination_not_reached: 'The walker has not reached the destination.',
  arrive_not_at_destination: 'The walker has not reached the destination.',
  arrive_not_final: 'Arrival must be the final instruction.',
  unknown_instruction: 'This instruction is not one the walker knows.',
  invalid_town: INVALID_INPUT,
  invalid_heading: INVALID_INPUT,
  invalid_start: INVALID_INPUT,
  invalid_start_heading: INVALID_INPUT,
  invalid_destination: INVALID_INPUT,
  invalid_instructions: INVALID_INPUT,
  invalid_instruction: INVALID_INPUT,
  invalid_side: INVALID_INPUT,
  invalid_feature: INVALID_INPUT,
  invalid_turn: INVALID_INPUT,
  invalid_street_number: INVALID_INPUT,
  invalid_crossing_kind: INVALID_INPUT,
  invalid_relation: INVALID_INPUT,
});

/** Message for a simulation reason, with a generic fallback for reasons not yet listed. */
export function failureMessage(reason) {
  return FAILURE_MESSAGES[reason] ?? `The route cannot continue (${reason}).`;
}
