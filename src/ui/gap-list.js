const EVENTS = Object.freeze({ CLICK: 'click', KEYDOWN: 'keydown' });

function choiceText(task, index, choiceIndex) {
  const text = task.gaps[index].choices[choiceIndex].text;
  return task.gaps[index].index === 0 ? task.templates[index].formatFirstPart(text) : text;
}

/**
 * Mount the gap-fill rows for one task inside its form.
 *
 * Owns rows, menus, row locking, focus within the list, ARIA and the
 * "gaps left" hint. `onChange({ picks, complete })` fires once on mount and
 * after every change. Returns the picks and the teardown.
 */
export function mountGapList(form, task, onChange) {
  const container = form.querySelector('#gaps');
  const hint = form.querySelector('#gap-hint');
  const picks = Array.from({ length: task.templates.length }, () => null);
  let open = -1;

  const row = (index) => container.children[index];
  const slot = (index) => row(index).querySelector('.gap-slot');

  function enabled(index) {
    return index >= 0 && index < picks.length
      && picks.slice(0, index).every((choice) => choice !== null);
  }

  function remaining() {
    return picks.filter((choice) => choice === null).length;
  }

  function notify() {
    const left = remaining();
    hint.textContent = left > 0
      ? `${left} ${left === 1 ? 'gap' : 'gaps'} left to fill`
      : 'Ready to send';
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
      option.addEventListener(EVENTS.CLICK, () => {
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
    currentSlot.disabled = !unlocked;
    currentRow.classList.toggle('is-locked', !unlocked);
    currentSlot.setAttribute('aria-expanded', String(open === index));
    currentSlot.setAttribute('aria-label', `Instruction ${index + 1}: ${picked === null ? 'choose a phrase' : label}`);
    currentRow.querySelector('.gap-bubble').classList.toggle('is-complete', picked !== null);
    currentRow.querySelector('.gap-menu')?.remove();
    if (open === index) {
      const menu = makeMenu(index);
      currentRow.append(menu);
      (menu.querySelector('[aria-selected="true"]') ?? menu.firstElementChild).focus();
    }
  }

  function toggle(index) {
    const previousOpen = open;
    open = open === index ? -1 : index;
    if (previousOpen >= 0 && previousOpen !== index) refresh(previousOpen);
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
    if (open === index) open = -1;
  }

  function onKeydown(event) {
    if (event.key !== 'Escape' || open < 0) return;
    event.preventDefault();
    const index = open;
    open = -1;
    refresh(index);
    slot(index).focus();
  }

  form.addEventListener(EVENTS.KEYDOWN, onKeydown);

  for (const [index, template] of task.templates.entries()) {
    const currentRow = document.createElement('div');
    currentRow.className = 'gap-row';
    currentRow.style.setProperty('--i', String(index));
    const bubble = document.createElement('div');
    bubble.className = 'gap-bubble';
    bubble.append(template.prefix);
    for (const [partIndex, part] of template.parts.entries()) {
      if (part.type === 'text') {
        const text = partIndex === 0 ? template.formatFirstPart(part.text) : part.text;
        bubble.append(text);
      } else if (partIndex === task.gaps[index].index) {
        const currentSlot = document.createElement('button');
        currentSlot.type = 'button';
        currentSlot.className = 'gap-slot';
        currentSlot.setAttribute('aria-haspopup', 'listbox');
        currentSlot.addEventListener(EVENTS.CLICK, () => toggle(index));
        bubble.append(currentSlot);
      } else {
        bubble.append(part.renderValue(part.value));
      }
    }
    currentRow.append(bubble);
    container.append(currentRow);
    refresh(index);
  }
  notify();

  return {
    values() {
      return [...picks];
    },
    destroy() {
      form.removeEventListener(EVENTS.KEYDOWN, onKeydown);
      container.replaceChildren();
      hint.textContent = '';
    },
  };
}
