import { createGapFillTemplates } from './gap-fill.js';
import { createParse } from './parse-pipeline.js';
import { createRender } from './render-pipeline.js';
import { createTypoSuggestion } from './typo-search.js';

/** The keys every language pack exposes; together they are the pack contract. */
export const PACK_KEYS = Object.freeze([
  'gapFillTemplates', 'labels', 'normalize', 'parse', 'render', 'taskQuestion',
]);

/**
 * Assemble one language pack from its hooks.
 *
 * `data`: labels, landmarkGenders, diagnosticMessages.
 * `parsing`: normalize, splitUnits, splitClauses, parseClause,
 *            parseFlexibleClause, typoVocabulary, typoCandidate.
 * `rendering`: renderInstruction, connectorFor, continueSentence,
 *              composePassAndTurn (optional), formatTypoSuggestion, taskQuestion.
 * `gapFill`: templateFor(instruction, town).
 */
export function createLanguagePack({ data, parsing, rendering, gapFill }) {
  const render = createRender({
    renderInstruction: rendering.renderInstruction,
    connectorFor: rendering.connectorFor,
    continueSentence: rendering.continueSentence,
    composePassAndTurn: rendering.composePassAndTurn,
  });

  const findTypoSuggestion = createTypoSuggestion({
    vocabulary: parsing.typoVocabulary,
    candidate: parsing.typoCandidate,
    format: (value, town) => rendering.formatTypoSuggestion(value, town, {
      render,
      renderInstruction: rendering.renderInstruction,
    }),
  });

  return Object.freeze({
    labels: data.labels,
    normalize: parsing.normalize,
    parse: createParse({
      messages: data.diagnosticMessages,
      splitUnits: parsing.splitUnits,
      parseClause: parsing.parseClause,
      parseFlexibleClause: parsing.parseFlexibleClause,
      findTypoSuggestion,
    }),
    render,
    gapFillTemplates: createGapFillTemplates({
      templateFor: gapFill.templateFor,
      renderInstruction: rendering.renderInstruction,
      connectorFor: rendering.connectorFor,
      continueSentence: rendering.continueSentence,
    }),
    taskQuestion: rendering.taskQuestion,
  });
}
