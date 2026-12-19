import { validateArrivePosition } from './guards.js';

/**
 * Build the shared gap-fill template builder for one language.
 *
 * `templateFor(instruction, town, context)` returns one instruction's template,
 * built with the shared template constructors; `context` mirrors the render context.
 * `renderInstruction` validates each instruction before its template is built.
 * `connectorFor` and `continueSentence` word the prefix of later rows.
 */
export function createGapFillTemplates({
  templateFor,
  renderInstruction,
  connectorFor,
  continueSentence,
}) {
  return function gapFillTemplates(instructions, town) {
    if (!Array.isArray(instructions)) throw new TypeError('Instructions must be an array.');
    validateArrivePosition(instructions);
    return Object.freeze(
      instructions
        .map((instruction, index) => {
          const context = { instructions, index, previous: instructions[index - 1] ?? null };
          renderInstruction(instruction, town, context);
          return templateFor(instruction, town, context);
        })
        .map((template, index) => {
          const prefix = index === 0 ? '' : connectorFor(instructions, index);
          return Object.freeze({
            ...template,
            prefix,
            // Only a row that follows a connector is lower-cased.
            formatFirstPart: prefix ? continueSentence : (text) => text,
          });
        }),
    );
  };
}
