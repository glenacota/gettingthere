import { getLanguage } from '../languages/index.js';
import { DOM_EVENTS } from './dom-events.js';

const OPTION_SELECTOR = '[role="option"]';
const SVG_NS = 'http://www.w3.org/2000/svg';

/** The option index a menu key moves to, or null when the key is not a menu key. */
export function nextOptionIndex(current, key, count) {
  if (count <= 0) return null;
  switch (key) {
    case 'ArrowDown': return current < 0 ? 0 : (current + 1) % count;
    case 'ArrowUp': return current < 0 ? count - 1 : (current - 1 + count) % count;
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return null;
  }
}

function checkIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'language-check');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.4');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'm5 13 4 4L19 7');
  svg.append(path);
  return svg;
}

/** Wire the language menu and return its API for updating the selection. */
export function mountLanguageSwitcher({ trigger, menu, label, codes, selected, onSelect }) {
  const options = new Map();
  let active = selected;

  function focusOption(code) {
    options.get(code)?.focus();
  }

  function focusedCode() {
    return document.activeElement?.closest?.(OPTION_SELECTOR)?.dataset.code ?? null;
  }

  function closeMenu({ focusTrigger = false } = {}) {
    if (menu.hidden) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener(DOM_EVENTS.POINTER_DOWN, onOutside, true);
    if (focusTrigger) trigger.focus();
  }

  function onOutside(event) {
    if (!menu.contains(event.target) && !trigger.contains(event.target)) closeMenu();
  }

  function openMenu() {
    if (!menu.hidden) return;
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener(DOM_EVENTS.POINTER_DOWN, onOutside, true);
    focusOption(active);
  }

  function setLanguage(code) {
    const metadata = getLanguage(code);
    if (!metadata) return;
    active = code;
    label.textContent = metadata.nativeName;
    label.lang = metadata.htmlLang;
    for (const [optionCode, option] of options) {
      option.setAttribute('aria-selected', String(optionCode === code));
    }
  }

  function choose(code) {
    setLanguage(code);
    closeMenu({ focusTrigger: true });
    onSelect(code);
  }

  for (const code of codes) {
    const metadata = getLanguage(code);
    if (!metadata) continue;

    const option = document.createElement('li');
    option.id = `language-option-${code}`;
    option.className = 'language-option';
    option.setAttribute('role', 'option');
    option.dataset.code = code;
    option.tabIndex = -1;

    const badge = document.createElement('span');
    badge.className = 'language-code';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = code.toUpperCase();

    const text = document.createElement('span');
    text.className = 'language-option-text';
    const nativeName = document.createElement('strong');
    nativeName.lang = metadata.htmlLang;
    nativeName.textContent = metadata.nativeName;
    const englishName = document.createElement('small');
    englishName.textContent = metadata.englishName;
    text.append(nativeName, englishName);

    option.append(badge, text, checkIcon());
    option.addEventListener(DOM_EVENTS.CLICK, () => choose(code));
    menu.append(option);
    options.set(code, option);
  }

  setLanguage(selected);

  trigger.addEventListener(DOM_EVENTS.CLICK, () => {
    if (menu.hidden) openMenu();
    else closeMenu();
  });

  trigger.addEventListener(DOM_EVENTS.KEYDOWN, (event) => {
    if (event.key === 'Escape') {
      closeMenu();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const wasClosed = menu.hidden;
    openMenu();
    if (wasClosed) return;
    const next = nextOptionIndex(codes.indexOf(focusedCode()), event.key, codes.length);
    if (next !== null) focusOption(codes[next]);
  });

  menu.addEventListener(DOM_EVENTS.KEYDOWN, (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu({ focusTrigger: true });
      return;
    }
    if (event.key === 'Tab') {
      closeMenu();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      const code = focusedCode();
      if (!code) return;
      event.preventDefault();
      choose(code);
      return;
    }
    const next = nextOptionIndex(codes.indexOf(focusedCode()), event.key, codes.length);
    if (next === null) return;
    event.preventDefault();
    focusOption(codes[next]);
  });

  return { setLanguage };
}
