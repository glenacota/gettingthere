/** Slot types shared by every pack's gap-fill templates. */
export const SLOT_TYPES = Object.freeze({
  COMMAND: 'command',
  CROSSING: 'crossing',
  LANDMARK: 'landmark',
  ORDINAL: 'ordinal',
  SIDE: 'side',
  TURN: 'turn',
});

/** A literal text part of a gap-fill template. */
export function textPart(text) {
  return Object.freeze({ type: 'text', text });
}

/** A fillable slot: `renderValue` turns the picked value into display text. */
export function slotPart(slotType, value, renderValue) {
  return Object.freeze({ type: 'slot', slotType, value, renderValue });
}

/** A typed template for one instruction. */
export function makeTemplate(instruction, parts) {
  return Object.freeze({
    instructionType: instruction.type,
    parts: Object.freeze(parts),
  });
}
