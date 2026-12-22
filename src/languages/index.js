import { germanLanguagePack } from './de/index.js';
import { germanTravelerLines } from './de/traveler-lines.js';
import { italianLanguagePack } from './it/index.js';
import { italianTravelerLines } from './it/traveler-lines.js';
import { englishLanguagePack } from './en/index.js';
import { englishTravelerLines } from './en/traveler-lines.js';

/**
 * Language metadata and pack, keyed by code.
 * Packs stay pure: display metadata lives here, never on the pack object.
 */
export const LANGUAGES = Object.freeze({
  de: Object.freeze({
    code: 'de',
    nativeName: 'Deutsch',
    englishName: 'German',
    htmlLang: 'de',
    composerHeading: 'auf Deutsch',
    pack: germanLanguagePack,
    travelerLines: germanTravelerLines,
  }),
  it: Object.freeze({
    code: 'it',
    nativeName: 'Italiano',
    englishName: 'Italian',
    htmlLang: 'it',
    composerHeading: 'in italiano',
    pack: italianLanguagePack,
    travelerLines: italianTravelerLines,
  }),
  en: Object.freeze({
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    htmlLang: 'en',
    composerHeading: 'in English',
    pack: englishLanguagePack,
    travelerLines: englishTravelerLines,
  }),
});

/** Code used when no valid preference is available. */
export const DEFAULT_LANGUAGE = 'de';

/** Registered codes in display order. */
export const LANGUAGE_CODES = Object.freeze(Object.keys(LANGUAGES));

/**
 * Look up language metadata by code.
 * @param {string} code
 * @returns the registry entry, or null for an unknown code
 */
export function getLanguage(code) {
  return Object.hasOwn(LANGUAGES, code) ? LANGUAGES[code] : null;
}
