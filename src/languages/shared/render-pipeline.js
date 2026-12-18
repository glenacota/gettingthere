import { validateArrivePosition } from './guards.js';

/**
 * Build the shared renderer for one language.
 *
 * `renderInstruction(instruction, town, context)` words one instruction;
 * `context` carries the full list, the index and the previous instruction.
 * `connectorFor(instructions, index, { composed })` words the link to the previous sentence.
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
      // Packs vary wording by position, e.g. "Weiter geradeaus" after another straight.
      const context = { instructions, index, previous: instructions[index - 1] ?? null };
      const sentence = composed ?? renderInstruction(instructions[index], town, context);
      const connector = index === 0
        ? ''
        : connectorFor(instructions, index, { composed: composed !== null });
      // An empty connector keeps the sentence capitalized: it stands on its own.
      sentences.push(connector ? `${connector}${continueSentence(sentence)}` : sentence);
      if (composed) index += 1;
    }
    return sentences.join(' ');
  };
}
