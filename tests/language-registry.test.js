import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_CODES,
  getLanguage,
} from '../src/languages/index.js';
import { germanLanguagePack } from '../src/languages/de/index.js';

test('the default language is registered', () => {
  assert.equal(DEFAULT_LANGUAGE, 'de');
  assert.ok(getLanguage(DEFAULT_LANGUAGE));
});

test('a known code returns its metadata and pack', () => {
  const language = getLanguage('de');
  assert.equal(language.code, 'de');
  assert.equal(language.nativeName, 'Deutsch');
  assert.equal(language.englishName, 'German');
  assert.equal(language.htmlLang, 'de');
  assert.equal(language.composerHeading, 'auf Deutsch');
  assert.equal(language.pack, germanLanguagePack);
  assert.deepEqual(LANGUAGE_CODES, ['de', 'it', 'en']);
});

test('an unknown code returns null', () => {
  assert.equal(getLanguage('xx'), null);
  assert.equal(getLanguage(''), null);
  assert.equal(getLanguage('toString'), null);
});

test('registry entries are frozen', () => {
  assert.ok(Object.isFrozen(LANGUAGES));
  assert.ok(Object.isFrozen(LANGUAGES.de));
  assert.ok(Object.isFrozen(LANGUAGE_CODES));
  assert.throws(() => {
    LANGUAGES.de.englishName = 'Deutsch';
  }, TypeError);
});
