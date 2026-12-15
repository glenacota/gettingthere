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

function makeFrames() {
  let next = 0;
  const callbacks = new Map();
  return {
    request(callback) {
      next += 1;
      callbacks.set(next, callback);
      return next;
    },
    cancel(id) {
      callbacks.delete(id);
    },
    flush() {
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const callback of pending) callback();
    },
    get pending() {
      return callbacks.size;
    },
  };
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
  const frames = makeFrames();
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
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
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
  // No zoom is active, so one frame is queued right away.
  assert.equal(frames.pending, 1);
  frames.flush();
  assert.equal(canvas.width, 640);
  assert.equal(canvas.height, 480);
  assert.equal(geometries.length, 2);

  disconnect();
  assert.equal(disconnected, true);
});

test('caps the backing-store ratio at 2.5 on dense screens', () => {
  const canvas = makeCanvas();
  const description = { textContent: '' };
  class TestResizeObserver {
    observe() {}

    disconnect() {}
  }
  mountTownMap(canvas, description, riversideGridTown, germanMapLabels, {
    ResizeObserverImplementation: TestResizeObserver,
    getPixelRatio: () => 3,
  });
  assert.equal(canvas.width, 2000);
  assert.equal(canvas.height, 1500);
});

test('keeps the canvas pixel budget cap', () => {
  const canvas = makeCanvas();
  canvas.setSize(4000, 4000);
  const description = { textContent: '' };
  class TestResizeObserver {
    observe() {}

    disconnect() {}
  }
  mountTownMap(canvas, description, riversideGridTown, germanMapLabels, {
    ResizeObserverImplementation: TestResizeObserver,
    getPixelRatio: () => 2,
  });
  // 4000 x 4000 is already the 16M budget, so the ratio drops to 1.
  assert.equal(canvas.width, 4000);
  assert.equal(canvas.height, 4000);
});

test('coalesces several size changes in one frame', () => {
  const canvas = makeCanvas();
  const description = { textContent: '' };
  const frames = makeFrames();
  let resizeCallback;
  const geometries = [];

  class TestResizeObserver {
    constructor(callback) {
      resizeCallback = callback;
    }

    observe() {}

    disconnect() {}
  }

  const disconnect = mountTownMap(canvas, description, riversideGridTown, germanMapLabels, {
    ResizeObserverImplementation: TestResizeObserver,
    getPixelRatio: () => 2,
    onRender: (geometry) => geometries.push(geometry),
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  });

  canvas.setSize(320, 240);
  resizeCallback([{ target: canvas }]);
  canvas.setSize(300, 200);
  resizeCallback([{ target: canvas }]);
  canvas.setSize(280, 180);
  resizeCallback([{ target: canvas }]);
  assert.equal(frames.pending, 1);
  assert.equal(geometries.length, 1);
  frames.flush();
  assert.equal(geometries.length, 2);
  assert.equal(canvas.width, 560); // The last size wins.
  disconnect();
});

test('defers a redraw while zooming and renders once after settle', () => {
  const canvas = makeCanvas();
  const description = { textContent: '' };
  const frames = makeFrames();
  let resizeCallback;
  let zooming = true;
  let settle = null;
  const geometries = [];

  class TestResizeObserver {
    constructor(callback) {
      resizeCallback = callback;
    }

    observe() {}

    disconnect() {}
  }

  const zoomActivity = {
    isZooming: () => zooming,
    onZoomSettled: (callback) => {
      settle = callback;
      return () => {};
    },
  };

  const disconnect = mountTownMap(canvas, description, riversideGridTown, germanMapLabels, {
    ResizeObserverImplementation: TestResizeObserver,
    getPixelRatio: () => 2,
    onRender: (geometry) => geometries.push(geometry),
    zoomActivity,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  });

  canvas.setSize(320, 240);
  resizeCallback([{ target: canvas }]);
  assert.equal(frames.pending, 0);
  assert.equal(geometries.length, 1);
  zooming = false;
  settle();
  assert.equal(frames.pending, 1);
  frames.flush();
  assert.equal(geometries.length, 2);
  disconnect();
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
