/**
 * The instruction vocabulary shared by language packs, the simulator and task generation.
 *
 * One canonical map keeps a typo from becoming a silent "unknown instruction" in a
 * `switch` default branch. Values are the wire format used in Tasks and tests.
 */
export const INSTRUCTION_TYPES = Object.freeze({
  ALONG: 'ALONG',
  ARRIVE: 'ARRIVE',
  CROSS: 'CROSS',
  DESTINATION_IS: 'DESTINATION_IS',
  PASS: 'PASS',
  STRAIGHT: 'STRAIGHT',
  TAKE_NTH: 'TAKE_NTH',
  TURN: 'TURN',
  TURN_AT: 'TURN_AT',
  TURN_AT_END: 'TURN_AT_END',
  TURN_AT_JUNCTION: 'TURN_AT_JUNCTION',
  UNTIL: 'UNTIL',
});
