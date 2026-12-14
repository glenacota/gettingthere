import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanMapLabels } from '../src/languages/de/map-labels.js';
import { italianMapLabels } from '../src/languages/it/map-labels.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import {
  getAccessibleMapDescription,
  mountTownMap,
} from '../src/ui/town-map-view.js';

function makeCanvas() {
  const size = { width: 800, height: 600 };
  const canvas = {
    width: 800,
    height: 600,
    getBoundingClientRect: () => ({ ...size }),
    setSize(width, height) {
      size.width = width;
      size.height = height;
    },
  };
  const context = new Proxy(
    {
      canvas,
      measureText: (text) => ({ width: text.length * 5 }),
    },
    {
      get(target, key) {
        return key in target ? target[key] : () => {};
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      },
    },
  );
  canvas.getContext = () => context;
  return canvas;
}

test('accessible map description lists German streets and all destinations', () => {
  const description = getAccessibleMapDescription(riversideGridTown, germanMapLabels);

  assert.match(description, /Riverside Grid map/);
  assert.match(description, /North is at the top/);
  assert.match(description, /3 bridges cross the river/);
  assert.match(description, /Marktstraße/);
  assert.match(description, /Café Brückenkante/);
  assert.match(description, /Hafen/);
  for (const street of riversideGridTown.streets) {
    assert.ok(description.includes(germanMapLabels.streets[street.id]));
  }
  for (const landmark of riversideGridTown.landmarks) {
    assert.ok(description.includes(germanMapLabels.landmarks[landmark.kind]));
  }
});

test('map view redraws at observed dimensions and disconnects cleanly', () => {
  const canvas = makeCanvas();
  const description = { textContent: '' };
  let resizeCallback;
  let observedElement;
  let disconnected = false;
  const geometries = [];

  class TestResizeObserver {
    constructor(callback) {
      resizeCallback = callback;
    }

    observe(element) {
      observedElement = element;
    }

    disconnect() {
      disconnected = true;
    }
  }

  const disconnect = mountTownMap(canvas, description, riversideGridTown, germanMapLabels, {
    ResizeObserverImplementation: TestResizeObserver,
    getPixelRatio: () => 2,
    onRender: (geometry) => geometries.push(geometry),
  });

  assert.equal(observedElement, canvas);
  assert.equal(canvas.width, 1600);
  assert.equal(canvas.height, 1200);
  assert.match(description.textContent, /Marktstraße/);
  const streetLabelCount = riversideGridTown.streets.reduce((count, street) =>
    count + Math.ceil(riversideGridTown.segments.filter(({ streetId }) => streetId === street.id).length / 2), 0);
  assert.equal(geometries[0].labels.length, streetLabelCount + riversideGridTown.landmarks.length);

  canvas.setSize(320, 240);
  resizeCallback([{ target: canvas }]);
  assert.equal(canvas.width, 640);
  assert.equal(canvas.height, 480);
  assert.equal(geometries.length, 2);

  disconnect();
  assert.equal(disconnected, true);
});

test('accessible map description lists Italian streets and all destinations', () => {
  const description = getAccessibleMapDescription(riversideGridTown, italianMapLabels);

  assert.match(description, /Riverside Grid map/);
  assert.match(description, /Via del Mercato/);
  assert.match(description, /Caffè Brückenkante/);
  assert.match(description, /Porto/);
  for (const street of riversideGridTown.streets) {
    assert.ok(description.includes(italianMapLabels.streets[street.id]));
  }
  for (const landmark of riversideGridTown.landmarks) {
    assert.ok(description.includes(italianMapLabels.landmarks[landmark.kind]));
  }
});
