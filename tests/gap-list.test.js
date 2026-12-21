import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseTask, createTaskPool, seededRandom } from '../src/core/gameplay.js';
import { germanLanguagePack } from '../src/languages/de/index.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import { mountGapList } from '../src/ui/gap-list.js';

// A fake DOM just wide enough for mountGapList: elements, attributes, class
// toggling, listeners and the four selector forms the module uses.
class FakeClassList {
  constructor(element) {
    this.element = element;
  }

  toggle(name, force) {
    const classes = new Set(this.element.className.split(/\s+/).filter(Boolean));
    const on = force === undefined ? !classes.has(name) : force;
    if (on) classes.add(name);
    else classes.delete(name);
    this.element.className = [...classes].join(' ');
    return on;
  }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.childNodes = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.className = '';
    this.textContent = '';
    this.disabled = false;
    this.id = '';
    this.parent = null;
    this.style = { setProperty() {} };
    this.classList = new FakeClassList(this);
  }

  get children() {
    return this.childNodes.filter((node) => node instanceof FakeElement);
  }

  get firstElementChild() {
    return this.children[0] ?? null;
  }

  append(...nodes) {
    for (const node of nodes) {
      if (node instanceof FakeElement) node.parent = this;
      this.childNodes.push(node);
    }
  }

  replaceChildren() {
    for (const node of this.childNodes) if (node instanceof FakeElement) node.parent = null;
    this.childNodes = [];
  }

  remove() {
    if (!this.parent) return;
    this.parent.childNodes = this.parent.childNodes.filter((node) => node !== this);
    this.parent = null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(listener);
  }

  removeEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? [];
    this.listeners.set(type, listeners.filter((entry) => entry !== listener));
  }

  dispatch(type, event = {}) {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  focus() {
    globalThis.activeElement = this;
  }

  matches(selector) {
    if (selector.startsWith('#')) return this.id === selector.slice(1);
    if (selector.startsWith('.')) return this.className.split(/\s+/).includes(selector.slice(1));
    const attribute = selector.match(/^\[([^=]+)="(.*)"\]$/);
    if (attribute) return this.getAttribute(attribute[1]) === attribute[2];
    throw new Error(`Unsupported selector ${selector}`);
  }

  querySelector(selector) {
    for (const child of this.children) {
      if (child.matches(selector)) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }
}

// mountGapList creates elements through the global document.
globalThis.document = { createElement: (tagName) => new FakeElement(tagName) };

function makeForm() {
  const form = new FakeElement('form');
  const gaps = new FakeElement('div');
  gaps.id = 'gaps';
  const hint = new FakeElement('p');
  hint.id = 'gap-hint';
  form.append(gaps, hint);
  return { form, gaps, hint };
}

function firstTask() {
  const pool = createTaskPool(riversideGridTown, germanLanguagePack);
  return chooseTask(pool, seededRandom('gap-list-test'));
}

test('mounts one row per instruction and locks rows below the first unfilled gap', () => {
  const { form } = makeForm();
  const task = firstTask();
  const changes = [];

  mountGapList(form, task, (change) => changes.push(change));

  const rows = form.querySelector('#gaps').children;
  assert.equal(rows.length, task.templates.length);
  const slots = rows.map((row) => row.querySelector('.gap-slot'));
  assert.equal(slots[0].disabled, false);
  assert.equal(slots[1].disabled, true);
  assert.equal(rows[1].className.includes('is-locked'), true);
  assert.deepEqual(changes.at(-1), { picks: task.templates.map(() => null), complete: false });
});

test('picking a choice fills the slot, unlocks the next row and reports completeness', () => {
  const { form, hint } = makeForm();
  const task = firstTask();
  const changes = [];
  const list = mountGapList(form, task, (change) => changes.push(change));

  const firstRow = form.querySelector('#gaps').children[0];
  firstRow.querySelector('.gap-slot').dispatch('click');
  const menu = firstRow.querySelector('.gap-menu');
  assert.ok(menu, 'opening a slot shows its menu');
  assert.equal(menu.getAttribute('role'), 'listbox');
  const options = menu.children;
  assert.equal(options.length, task.gaps[0].choices.length);

  options[0].dispatch('click');
  assert.equal(list.values()[0], 0);
  assert.equal(firstRow.querySelector('.gap-menu'), null);
  assert.equal(hint.textContent.includes('left to fill'), true);
  assert.equal(changes.at(-1).picks[0], 0);

  const secondRow = form.querySelector('#gaps').children[1];
  assert.equal(secondRow.querySelector('.gap-slot').disabled, false);
});

test('Escape closes the open menu and returns focus to its slot', () => {
  const { form } = makeForm();
  const task = firstTask();
  mountGapList(form, task, () => {});

  const firstRow = form.querySelector('#gaps').children[0];
  const slot = firstRow.querySelector('.gap-slot');
  slot.dispatch('click');
  assert.ok(firstRow.querySelector('.gap-menu'));

  let prevented = false;
  form.dispatch('keydown', { key: 'Escape', preventDefault: () => { prevented = true; } });

  assert.equal(prevented, true);
  assert.equal(firstRow.querySelector('.gap-menu'), null);
  assert.equal(globalThis.activeElement, slot);
  assert.equal(slot.getAttribute('aria-expanded'), 'false');
});

test('destroy clears the form and stops listening', () => {
  const { form, gaps, hint } = makeForm();
  const task = firstTask();
  const list = mountGapList(form, task, () => {});

  list.destroy();

  assert.deepEqual(gaps.children, []);
  assert.equal(hint.textContent, '');
  assert.equal((form.listeners.get('keydown') ?? []).length, 0);
});

test('markSent shows Sent in the hint and keeps it there after a later edit', () => {
  const { form, hint } = makeForm();
  const task = firstTask();
  const list = mountGapList(form, task, () => {});
  assert.equal(hint.textContent, `${task.templates.length} ${task.templates.length === 1 ? 'gap' : 'gaps'} left to fill`);

  list.markSent();
  assert.equal(hint.textContent, 'Sent');

  const firstRow = form.querySelector('#gaps').children[0];
  firstRow.querySelector('.gap-slot').dispatch('click');
  firstRow.querySelector('.gap-menu').children[0].dispatch('click');
  assert.equal(hint.textContent, 'Sent');
});

test('lock freezes every slot and closes an open menu', () => {
  const { form } = makeForm();
  const list = mountGapList(form, firstTask(), () => {});
  const rows = form.querySelector('#gaps').children;
  const firstSlot = rows[0].querySelector('.gap-slot');
  firstSlot.dispatch('click');
  assert.ok(rows[0].querySelector('.gap-menu'));

  list.lock();

  for (const row of rows) assert.equal(row.querySelector('.gap-slot').disabled, true);
  assert.equal(rows[0].querySelector('.gap-menu'), null);
  assert.equal(firstSlot.getAttribute('aria-expanded'), 'false');
});
