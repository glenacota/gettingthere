/**
 * Every reason the simulator can reject or stop a set of Directions.
 *
 * The simulator and the learner-facing messages in `ui/failure-messages.js` share
 * this map, so a reason cannot exist in one place and be missing from the other.
 */
export const FAILURE_REASONS = Object.freeze({
  ARRIVE_NOT_AT_DESTINATION: 'arrive_not_at_destination',
  ARRIVE_NOT_FINAL: 'arrive_not_final',
  CONSECUTIVE_TURNS: 'consecutive_turns',
  CROSS_NOT_AT_JUNCTION: 'cross_not_at_junction',
  DESTINATION_IS_NOT_FINAL: 'destination_is_not_final',
  DESTINATION_NOT_DESCRIBED: 'destination_not_described',
  DESTINATION_NOT_REACHED: 'destination_not_reached',
  INVALID_CROSSING_KIND: 'invalid_crossing_kind',
  INVALID_DESTINATION: 'invalid_destination',
  INVALID_FEATURE: 'invalid_feature',
  INVALID_HEADING: 'invalid_heading',
  INVALID_INSTRUCTION: 'invalid_instruction',
  INVALID_INSTRUCTIONS: 'invalid_instructions',
  INVALID_RELATION: 'invalid_relation',
  INVALID_SIDE: 'invalid_side',
  INVALID_START: 'invalid_start',
  INVALID_START_HEADING: 'invalid_start_heading',
  INVALID_STREET_NUMBER: 'invalid_street_number',
  INVALID_TOWN: 'invalid_town',
  INVALID_TURN: 'invalid_turn',
  LANDMARK_NOT_AHEAD: 'landmark_not_ahead',
  LANDMARK_NOT_AT_JUNCTION: 'landmark_not_at_junction',
  LANDMARK_NOT_FOUND: 'landmark_not_found',
  NO_CROSSING: 'no_crossing',
  NO_EXIT: 'no_exit',
  NO_RIVER_AHEAD: 'no_river_ahead',
  NO_SUCH_INTERSECTION: 'no_such_intersection',
  NO_SUCH_STREET: 'no_such_street',
  NO_TURN: 'no_turn',
  NOT_AT_LANDMARK: 'not_at_landmark',
  SIDE_NOT_APPLICABLE: 'side_not_applicable',
  TURN_NOT_AT_JUNCTION: 'turn_not_at_junction',
  UNKNOWN_INSTRUCTION: 'unknown_instruction',
  WRONG_CROSSING_KIND: 'wrong_crossing_kind',
  WRONG_SIDE: 'wrong_side',
});
