import assert from 'node:assert/strict';
import test from 'node:test';
import { drawLandmarkArt } from '../src/render/landmark-art.js';

const DETAILED_KINDS = [
  'station', 'harbor', 'theater', 'town_hall', 'cafe', 'cinema', 'post_office', 'police_station',
  'hospital', 'fire_station', 'school', 'university', 'park', 'monument', 'bank', 'museum', 'library',
  'church', 'supermarket', 'restaurant', 'factory', 'hotel', 'airport', 'bus_station', 'stadium',
  'zoo', 'gas_station', 'pharmacy', 'bakery', 'clock_tower', 'castle',
];

const RETAINED_KINDS = ['market', 'kiosk', 'bookshop', 'fountain', 'flower_shop'];

const SIGN_KEYS_BY_KIND = {
  theater: ['theater'],
  cinema: ['cinema', 'cinema_now_showing'],
  post_office: ['post_office'],
  police_station: ['police'],
  bank: ['bank'],
  museum: ['museum'],
  library: ['library'],
  supermarket: ['supermarket'],
  restaurant: ['restaurant'],
  hotel: ['hotel'],
  zoo: ['zoo'],
  pharmacy: ['pharmacy'],
};

const SIGN_TEXT = {
  theater: 'THEATER-LANG',
  cinema: 'KINO',
  cinema_now_showing: 'JETZT IM KINO',
  post_office: 'POST-LANG',
  police: 'POLIZEI-LANG',
  bank: 'BANK-LANG',
  museum: 'MUSEUM-LANG',
  library: 'BIBLIOTHEK-LANG',
  supermarket: 'MARKT-LANG',
  restaurant: 'GASTHAUS-LANG',
  hotel: 'HOTEL-LANG',
  zoo: 'TIERPARK-LANG',
  pharmacy: 'APOTHEKE-LANG',
};

function createContext() {
  const calls = [];
  const context = new Proxy({}, {
    get(target, name) {
      if (!(name in target)) target[name] = (...args) => calls.push([name, ...args]);
      return target[name];
    },
  });
  return { context, calls };
}

test('draws every non-bridge detailed landmark', () => {
  for (const kind of DETAILED_KINDS) {
    const { context, calls } = createContext();
    drawLandmarkArt(context, kind, 12, 18, 50, SIGN_TEXT);
    assert.ok(calls.some(([name]) => name === 'fill' || name === 'fillRect'), `${kind} should draw filled artwork`);
    assert.ok(calls.some(([name]) => name === 'stroke' || name === 'strokeRect'), `${kind} should draw outlined artwork`);
  }
});

test('keeps the existing artwork path for the five retained kinds', () => {
  for (const kind of RETAINED_KINDS) {
    const { context, calls } = createContext();
    drawLandmarkArt(context, kind, 12, 18, 50);
    assert.ok(calls.some(([name]) => name === 'fill' || name === 'fillRect'), `${kind} should draw artwork`);
    assert.equal(calls.filter(([name]) => name === 'scale').length, 1, `${kind} should not use the mockup scale`);
  }
});

test('requires a nonempty localized value for each illustration sign', () => {
  for (const [kind, keys] of Object.entries(SIGN_KEYS_BY_KIND)) {
    for (const missingKey of keys) {
      const signs = { ...SIGN_TEXT };
      delete signs[missingKey];
      const { context } = createContext();
      assert.throws(
        () => drawLandmarkArt(context, kind, 0, 0, 50, signs),
        new RegExp(`Missing localized landmark sign "${missingKey}"`),
      );
    }
  }

  const { context } = createContext();
  assert.throws(
    () => drawLandmarkArt(context, 'theater', 0, 0, 50, { theater: '   ' }),
    /Missing localized landmark sign "theater"/,
  );
});

test('missing signs throw before any canvas state is saved', () => {
  const { context, calls } = createContext();
  assert.throws(() => drawLandmarkArt(context, 'theater', 0, 0, 50, {}), RangeError);
  assert.equal(calls.filter(([name]) => name === 'save').length, 0);
});

test('draws the generic building for unknown kinds', () => {
  const { context, calls } = createContext();
  drawLandmarkArt(context, 'unknown_kind', 0, 0, 50);
  assert.ok(calls.some(([name]) => name === 'fill'));
  assert.equal(calls.filter(([name]) => name === 'fillText').length, 0);
});

test('does not draw untranslated text in illustrations without signs', () => {
  const signedKinds = new Set(Object.keys(SIGN_KEYS_BY_KIND));
  for (const kind of DETAILED_KINDS.filter((item) => !signedKinds.has(item))) {
    const { context, calls } = createContext();
    drawLandmarkArt(context, kind, 0, 0, 50);
    assert.deepEqual(calls.filter(([name]) => name === 'fillText'), [], `${kind} should not show a hard-coded label`);
  }
});

test('uses supplied localized sign values, including the vertical cinema sign', () => {
  const renderedText = [];

  for (const [kind, keys] of Object.entries(SIGN_KEYS_BY_KIND)) {
    const { context, calls } = createContext();
    drawLandmarkArt(context, kind, 0, 0, 50, SIGN_TEXT);
    const text = calls.filter(([name]) => name === 'fillText').map(([, value]) => value);
    if (kind === 'cinema') {
      assert.deepEqual(text.slice(0, 4), [...SIGN_TEXT.cinema]);
      assert.ok(text.includes(SIGN_TEXT.cinema_now_showing));
    } else {
      assert.deepEqual(text, keys.map((key) => SIGN_TEXT[key]));
    }
    renderedText.push(...text);
  }

  assert.ok(renderedText.includes(SIGN_TEXT.theater));
  assert.equal(Object.keys(SIGN_TEXT).length, 13);

  const { context, calls } = createContext();
  drawLandmarkArt(context, 'cinema', 0, 0, 50, {
    ...SIGN_TEXT,
    cinema: 'LICHTSPIELE',
  });
  assert.deepEqual(
    calls.filter(([name]) => name === 'fillText').slice(0, 11).map(([, character]) => character),
    [...'LICHTSPIELE'],
  );
});
