// The phrasing toolkit's interface. Packs import only from here; the stage
// files behind it are implementation and may move without touching a pack.
export { DIAGNOSTIC_CODES, makeDiagnostic, parseFailure } from './diagnostics.js';
export {
  createLandmarkLookup,
  isRecord,
  isValidTownContext,
  requireSegmentLandmark,
  validateArrivePosition,
} from './guards.js';
export { SLOT_TYPES, makeTemplate, slotPart, textPart } from './templates.js';
export { createTypoSuggestion } from './typo-search.js';
export { clauseInstructions, createParse, landmarkParseResult } from './parse-pipeline.js';
export { createRender } from './render-pipeline.js';
export { createGapFillTemplates } from './gap-fill.js';
export { createLanguagePack, PACK_KEYS } from './pack.js';
export { createNumberWords } from './number-words.js';
export { normalizeText } from './normalize.js';
export { splitUnitsIntoClauses } from './split-units.js';
