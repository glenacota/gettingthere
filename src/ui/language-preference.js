import { DEFAULT_LANGUAGE, getLanguage } from '../languages/index.js';

export const LANGUAGE_STORAGE_KEY = 'getting-there:language';

function validCode(code) {
  return typeof code === 'string' && getLanguage(code) !== null ? code : null;
}

function storedCode(storage) {
  try {
    return storage?.getItem(LANGUAGE_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** The language from the URL or saved preference, falling back to the default. */
export function resolveLanguage({ search = '', storage = null } = {}) {
  const fromSearch = validCode(new URLSearchParams(search).get('lang'));
  if (fromSearch) return fromSearch;
  const fromStorage = validCode(storedCode(storage));
  if (fromStorage) return fromStorage;
  return DEFAULT_LANGUAGE;
}

/** Persist the chosen language, ignoring unavailable storage. */
export function saveLanguage(storage, code) {
  if (!storage || !validCode(code)) return false;
  try {
    storage.setItem(LANGUAGE_STORAGE_KEY, code);
    return true;
  } catch {
    return false;
  }
}
