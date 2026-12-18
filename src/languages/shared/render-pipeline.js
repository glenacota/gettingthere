import { validateArrivePosition } from './guards.js';

/**
 * Build the shared renderer for one language.
 *
 * `renderInstruction(instruction, town)` words one instruction.
 * `connectorFor(instructions, index)` words the link to the previous sentence.
 * `continueSentence(sentence)` adjusts a sentence that follows a connector.
 * `composePassAndTurn(instructions, index, town)` optionally merges two instructions.
 */
export function createRender({
  renderInstruction,
  connectorFor,
  continueSentence,
  composePassAndTurn,
}) {
  return function render(instructions, town, { compose = false } = {}) {
    if (!Array.isArray(instructions)) throw new TypeError('Instructions must be an array.');
    validateArrivePosition(instructions);
    const sentences = [];
    for (let index = 0; index < instructions.length; index += 1) {
      const composed = compose && composePassAndTurn
        ? composePassAndTurn(instructions, index, town)
        : null;
      const sentence = composed ?? renderInstruction(instructions[index], town);
      sentences.push(index === 0 ? sentence : `${connectorFor(instructions, index)}${continueSentence(sentence)}`);
      if (composed) index += 1;
    }
    return sentences.join(' ');
  };
}
