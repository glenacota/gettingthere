import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGUAGE_STORAGE_KEY,
  resolveLanguage,
  saveLanguage,
} from '../src/ui/language-preference.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

const blockedStorage = {
  getItem() {
    throw new Error('storage blocked');
  },
  setItem() {
    throw new Error('storage blocked');
  },
};

test('a valid ?lang= wins over the stored choice and is not saved', () => {
  const storage = memoryStorage({ [LANGUAGE_STORAGE_KEY]: 'de' });
  assert.equal(resolveLanguage({ search: '?lang=it', storage }), 'it');
  assert.equal(storage.data.get(LANGUAGE_STORAGE_KEY), 'de');
});

test('an invalid ?lang= falls back to the stored choice', () => {
  const storage = memoryStorage({ [LANGUAGE_STORAGE_KEY]: 'it' });
  assert.equal(resolveLanguage({ search: '?lang=xx', storage }), 'it');
});

test('the stored choice is used when the URL has no language', () => {
  const storage = memoryStorage({ [LANGUAGE_STORAGE_KEY]: 'it' });
  assert.equal(resolveLanguage({ search: '', storage }), 'it');
});

test('invalid stored values fall back to the default', () => {
  const storage = memoryStorage({ [LANGUAGE_STORAGE_KEY]: 'xx' });
  assert.equal(resolveLanguage({ storage }), 'de');
  assert.equal(resolveLanguage({ search: '?lang=xx', storage }), 'de');
});

test('the default is used without a URL or storage value', () => {
  assert.equal(resolveLanguage({}), 'de');
  assert.equal(resolveLanguage({ storage: memoryStorage() }), 'de');
  assert.equal(resolveLanguage({ search: '?lang=', storage: null }), 'de');
});

test('blocked storage still resolves to the default', () => {
  assert.equal(resolveLanguage({ storage: blockedStorage }), 'de');
  assert.equal(resolveLanguage({ search: '?lang=it', storage: blockedStorage }), 'it');
});

test('saveLanguage writes valid codes under the shared key', () => {
  const storage = memoryStorage();
  assert.equal(saveLanguage(storage, 'it'), true);
  assert.equal(storage.data.get(LANGUAGE_STORAGE_KEY), 'it');
});

test('saveLanguage ignores invalid codes', () => {
  const storage = memoryStorage();
  assert.equal(saveLanguage(storage, 'xx'), false);
  assert.equal(storage.data.has(LANGUAGE_STORAGE_KEY), false);
});

test('saveLanguage survives blocked storage', () => {
  assert.equal(saveLanguage(blockedStorage, 'it'), false);
});

test('saveLanguage reports failure without storage', () => {
  assert.equal(saveLanguage(null, 'it'), false);
});
