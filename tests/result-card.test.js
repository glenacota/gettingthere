import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderResultCard, renderTravelerReply } from '../src/ui/result-card.js';
import { resultView } from '../src/ui/result-view.js';
import { germanTravelerLines } from '../src/languages/de/traveler-lines.js';
import { TRAVELER_PORTRAITS } from '../src/ui/traveler-portraits.js';

// Minimal DOM: just enough for the card and reply builders.
class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.className = '';
    this.textContent = '';
    this.childNodes = [];
    this.attributes = new Map();
    this.dataset = {};
    this.markup = '';
  }

  get children() {
    return this.childNodes.filter((node) => node instanceof FakeElement);
  }

  append(...nodes) {
    this.childNodes.push(...nodes);
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  insertAdjacentHTML(_where, html) {
    this.markup += html;
  }

  cloneNode() {
    const copy = new FakeElement(this.tagName);
    copy.className = this.className;
    copy.attributes = new Map(this.attributes);
    return copy;
  }
}

globalThis.document = { createElement: (tagName) => new FakeElement(tagName) };

function textOf(node) {
  if (typeof node === 'string') return node;
  return node.textContent + node.childNodes.map(textOf).join('');
}

const WIN = resultView({
  kind: 'win', points: 1, turns: 4, distance: 5.2, simplest: { turns: 2, distance: 3 },
}, germanTravelerLines);

test('the result card is a collapsed details element with the summary first', () => {
  const card = renderResultCard(WIN, { lang: 'de' });
  assert.equal(card.tagName, 'DETAILS');
  assert.equal(card.children[0].className, 'result-head');
  assert.equal(card.children[0].tagName, 'SUMMARY');
  assert.ok(card.children[1].className.includes('result-body'));
});

test('the summary keeps the title and badge; chips stay in the body', () => {
  const card = renderResultCard(WIN, { lang: 'de' });
  const summaryText = textOf(card.children[0]);
  assert.match(summaryText, /A simpler route exists/);
  assert.match(summaryText, /\+1 point/);
  assert.ok(!textOf(card.children[0]).includes('Turns'));
  assert.ok(textOf(card.children[1]).includes('Turns'));
});

test('extras go after the body inside the card', () => {
  const extra = new FakeElement('div');
  extra.className = 'model-answer';
  const card = renderResultCard(WIN, { lang: 'de', extras: [extra] });
  assert.equal(card.children[1].children.at(-1), extra);
});

test('a lose card renders each step with its mark, status label and note', () => {
  const view = resultView({
    kind: 'blocked',
    location: 'the square',
    failedAt: 1,
    steps: [
      { status: 'ok', text: 'Gehen Sie geradeaus.', note: '' },
      { status: 'bad', text: 'Biegen Sie links ab.', note: 'There is no road there.' },
      { status: 'skipped', text: 'Gehen Sie zur Bäckerei.', note: '' },
    ],
  }, germanTravelerLines);
  const card = renderResultCard(view, { lang: 'de' });
  const steps = card.children[1].children.find((child) => child.className === 'result-steps');
  assert.equal(steps.children.length, 3);
  const [ok, bad, skipped] = steps.children;
  assert.match(ok.className, /step-ok/);
  assert.equal(ok.children[0].textContent, '✓');
  assert.equal(ok.children[0].attributes.get('aria-hidden'), 'true');
  assert.match(textOf(ok), /Followed: Gehen Sie geradeaus\./);
  assert.equal(ok.children[2].children[0].lang, 'de');
  assert.match(bad.className, /step-bad/);
  assert.match(textOf(bad), /There is no road there\./);
  assert.match(skipped.className, /step-skipped/);
});

test('the summary icon is decorative because the title already names the outcome', () => {
  const card = renderResultCard(WIN, { lang: 'de' });
  assert.equal(card.children[0].children[0].attributes.get('aria-hidden'), 'true');
});

test('the traveler reply copies the portrait without its id and draws the answer expression', () => {
  const portrait = new FakeElement('svg');
  portrait.setAttribute('id', 'traveler-portrait');
  const markup = TRAVELER_PORTRAITS[0].markup;
  const reply = renderTravelerReply(WIN, { lang: 'de', portrait, markup });
  const face = reply.children[0];
  assert.equal(face.attributes.has('id'), false);
  assert.equal(face.dataset.expression, 'smile');
  assert.ok(face.innerHTML.startsWith(markup), 'the copy keeps the portrait underneath');
  assert.match(face.innerHTML, /data-expression="smile"/);
  assert.equal(portrait.attributes.get('id'), 'traveler-portrait');
  assert.ok(textOf(reply).includes(WIN.line));
});
