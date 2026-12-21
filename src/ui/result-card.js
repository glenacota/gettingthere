import { STEP_STATUS } from './result-view.js';
import { expressionMarkup } from './traveler-portraits.js';

// Keyed by the shared status constants so a renamed status cannot silently lose its mark.
const STEP_META = Object.freeze({
  [STEP_STATUS.OK]: { mark: '✓', label: 'Followed' },
  [STEP_STATUS.BAD]: { mark: '✕', label: 'Problem' },
  [STEP_STATUS.SKIPPED]: { mark: '–', label: 'Not reached' },
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderSteps(steps, lang) {
  const list = element('ol', 'result-steps');
  for (const { status, text, note } of steps) {
    const meta = STEP_META[status];
    const item = element('li', `result-step step-${status}`);
    const mark = element('span', 'step-mark', meta.mark);
    mark.setAttribute('aria-hidden', 'true');
    const label = element('span', 'visually-hidden', `${meta.label}: `);
    const body = element('span', 'step-body');
    const phrase = element('span', 'step-text', text);
    phrase.lang = lang;
    body.append(phrase);
    if (note) body.append(element('span', 'step-note', note));
    item.append(mark, label, body);
    list.append(item);
  }
  return list;
}

/**
 * Build the collapsed result details from a view made by resultView().
 *
 * The summary line is always visible; the chips, steps and extras open on tap, so the
 * map and the traveler's line stay in view. `lang` tags the German phrases so screen
 * readers and hyphenation treat them as German. `extras` are optional nodes, such as
 * the model answer, placed after the body.
 */
export function renderResultCard(view, { lang, extras = [] } = {}) {
  const card = element('details', `result-card result-${view.tone}`);

  const summary = element('summary', 'result-head');
  // The title and badge already say the outcome in words; the mark is decoration.
  const icon = element('span', 'result-icon', view.icon);
  icon.setAttribute('aria-hidden', 'true');
  summary.append(
    icon,
    element('span', 'result-title', view.title),
    element('span', `result-badge result-badge-${view.badge.tone}`, view.badge.text),
  );

  const body = element('div', 'result-body');
  body.append(element('p', 'result-text', view.body));

  if (view.chips.length > 0) {
    const chips = element('ul', 'result-chips');
    chips.setAttribute('aria-label', 'Route compared with the simplest route');
    for (const { label, value } of view.chips) {
      const chip = element('li', 'result-chip');
      chip.append(element('b', 'result-chip-label', `${label}: `), value);
      chips.append(chip);
    }
    body.append(chips);
  }

  if (view.steps.length > 0) body.append(renderSteps(view.steps, lang));
  body.append(...extras);
  card.append(summary, body);
  return card;
}

/**
 * Build the traveler's reply turn: a portrait with the expression for this answer, the
 * reaction line and the collapsed result card. `portrait` is the question's portrait
 * element, copied so the question keeps its face; `markup` is that portrait's base markup.
 * The copy's id is dropped so the page keeps one element per id.
 */
export function renderTravelerReply(view, { lang, portrait, markup, extras = [] } = {}) {
  const row = element('div', 'traveler traveler-reply-row');
  const face = portrait.cloneNode(true);
  face.removeAttribute('id');
  face.dataset.expression = view.expression;
  face.innerHTML = markup + expressionMarkup(view.expression, markup);

  const turn = element('div', 'traveler-turn');
  turn.append(element('p', 'turn-label', 'Traveler'));
  const reply = element('div', 'task traveler-reply');
  reply.append(element('p', 'traveler-line', view.line), renderResultCard(view, { lang, extras }));
  turn.append(reply);
  row.append(face, turn);
  return row;
}
