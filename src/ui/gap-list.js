import { choiceText } from '../core/gameplay.js';
import { DOM_EVENTS } from './dom-events.js';

/**
 * Mount the gap-fill rows for one task inside its form.
 *
 * Owns rows, menus, row locking, focus within the list, ARIA and the
 * "gaps left" hint, which reads "Sent" once `markSent()` is called.
 * `onChange({ picks, complete })` fires once on mount and after every change.
 * Returns the picks, `markSent`, `lock` and the teardown.
 */
export function mountGapList(form, task, onChange) {
  const container = form.querySelector('#gaps');
  const hint = form.querySelector('#gap-hint');
  const picks = Array.from({ length: task.templates.length }, () => null);
  let openMenuIndex = -1;
  let sent = false;
  let locked = false;

  const row = (index) => container.children[index];
  const slot = (index) => row(index).querySelector('.gap-slot');

  function enabled(index) {
    return index >= 0 && index < picks.length
      && picks.slice(0, index).every((choice) => choice !== null);
  }

  function remaining() {
    return picks.filter((choice) => choice === null).length;
  }

  function hintText(left) {
    if (sent) return 'Sent';
    if (left > 0) return `${left} ${left === 1 ? 'gap' : 'gaps'} left to fill`;
    return 'Ready to send';
  }

  function notify() {
    const left = remaining();
    hint.textContent = hintText(left);
    onChange({ picks: [...picks], complete: left === 0 });
  }

  function makeMenu(index) {
    const menu = document.createElement('div');
    menu.className = 'gap-menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', `Instruction ${index + 1}, choices`);
    task.gaps[index].choices.forEach((choice, choiceIndex) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(picks[index] === choiceIndex));
      option.textContent = choiceText(task, index, choiceIndex);
      option.addEventListener(DOM_EVENTS.CLICK, () => {
        pick(index, choiceIndex);
        refresh(index);
        if (index + 1 < task.templates.length) refresh(index + 1);
        notify();
        slot(index).focus();
      });
      menu.append(option);
    });
    return menu;
  }

  function refresh(index) {
    const currentRow = row(index);
    const currentSlot = slot(index);
    const picked = picks[index];
    const unlocked = enabled(index);
    const label = picked === null ? 'Choose…' : choiceText(task, index, picked);
    currentSlot.textContent = label;
    currentSlot.classList.toggle('is-filled', picked !== null);
    currentSlot.disabled = locked || !unlocked;
    currentRow.classList.toggle('is-locked', !unlocked);
    currentSlot.setAttribute('aria-expanded', String(openMenuIndex === index));
    currentSlot.setAttribute('aria-label', `Instruction ${index + 1}: ${picked === null ? 'choose a phrase' : label}`);
    currentRow.classList.toggle('is-complete', picked !== null);
    currentRow.querySelector('.gap-menu')?.remove();
    if (openMenuIndex === index) {
      const menu = makeMenu(index);
      currentRow.append(menu);
      (menu.querySelector('[aria-selected="true"]') ?? menu.firstElementChild).focus();
    }
  }

  function toggle(index) {
    const previousOpenIndex = openMenuIndex;
    openMenuIndex = openMenuIndex === index ? -1 : index;
    if (previousOpenIndex >= 0 && previousOpenIndex !== index) refresh(previousOpenIndex);
    refresh(index);
  }

  function pick(index, choice) {
    if (!Number.isInteger(index) || index < 0 || index >= picks.length) {
      throw new RangeError('Gap index is out of range.');
    }
    if (!enabled(index)) {
      throw new Error('Gap is locked until the gaps above it are filled.');
    }
    picks[index] = choice;
    if (openMenuIndex === index) openMenuIndex = -1;
  }

  function onKeydown(event) {
    if (event.key !== 'Escape' || openMenuIndex < 0) return;
    event.preventDefault();
    const index = openMenuIndex;
    openMenuIndex = -1;
    refresh(index);
    slot(index).focus();
  }

  form.addEventListener(DOM_EVENTS.KEYDOWN, onKeydown);

  function buildRow(index, template) {
    const currentRow = document.createElement('div');
    // The row is the bubble: one node carries the sentence, its edges and its animation.
    currentRow.className = 'gap-row gap-bubble';
    currentRow.style.setProperty('--i', String(index));
    currentRow.append(template.prefix);
    for (const [partIndex, part] of template.parts.entries()) {
      if (part.type === 'text') {
        currentRow.append(partIndex === 0 ? template.formatFirstPart(part.text) : part.text);
      } else if (partIndex === task.gaps[index].index) {
        const currentSlot = document.createElement('button');
        currentSlot.type = 'button';
        currentSlot.className = 'gap-slot';
        currentSlot.setAttribute('aria-haspopup', 'listbox');
        currentSlot.addEventListener(DOM_EVENTS.CLICK, () => toggle(index));
        currentRow.append(currentSlot);
      } else {
        currentRow.append(part.renderValue(part.value));
      }
    }
    return currentRow;
  }

  for (const [index, template] of task.templates.entries()) {
    container.append(buildRow(index, template));
    refresh(index);
  }
  notify();

  return {
    values() {
      return [...picks];
    },
    markSent() {
      sent = true;
      hint.textContent = hintText(remaining());
    },
    lock() {
      locked = true;
      openMenuIndex = -1;
      for (let index = 0; index < picks.length; index += 1) refresh(index);
    },
    destroy() {
      form.removeEventListener(DOM_EVENTS.KEYDOWN, onKeydown);
      container.replaceChildren();
      hint.textContent = '';
    },
  };
}
