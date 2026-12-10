import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mountMapZoom } from '../src/ui/map-zoom.js';

function button() {
  const listeners = new Map();
  return {
    disabled: false,
    addEventListener(type, listener) { listeners.set(type, listener); },
    removeEventListener(type) { listeners.delete(type); },
    click() { listeners.get('click')(); },
  };
}

test('zoom keeps the viewport centered, fits the whole map, and resets', () => {
  const canvas = { style: {} };
  const region = { clientWidth: 700, clientHeight: 375, scrollLeft: 350, scrollTop: 200 };
  const zoomIn = button();
  const zoomOut = button();
  const reset = button();
  const disconnect = mountMapZoom(canvas, region, { zoomIn, zoomOut, reset });

  assert.equal(canvas.style.width, '2800px');
  assert.equal(canvas.style.height, '1500px');
  assert.equal(region.scrollLeft, 1050);
  assert.equal(region.scrollTop, 562.5);
  region.scrollLeft = 350;
  region.scrollTop = 200;
  zoomIn.click();
  assert.equal(canvas.style.width, '3500px');
  assert.equal(region.scrollLeft, 525);
  assert.ok(Math.abs(region.scrollTop - 296.875) < 0.001);

  for (let i = 0; i < 20; i += 1) zoomOut.click();
  assert.equal(canvas.style.width, '700px');
  assert.equal(canvas.style.height, '375px');
  assert.equal(zoomOut.disabled, true);

  reset.click();
  assert.equal(canvas.style.width, '2800px');
  assert.equal(reset.disabled, true);
  disconnect();
});

test('zoom-out becomes available again when the viewport gets narrower', () => {
  const canvas = { style: {} };
  const region = { clientWidth: 700, clientHeight: 375, scrollLeft: 0, scrollTop: 0 };
  const zoomIn = button();
  const zoomOut = button();
  const reset = button();
  let resize;
  class Observer {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  }
  mountMapZoom(canvas, region, { zoomIn, zoomOut, reset }, { ResizeObserverImplementation: Observer });
  for (let i = 0; i < 20; i += 1) zoomOut.click();
  assert.equal(zoomOut.disabled, true);
  region.clientWidth = 350;
  resize();
  assert.equal(zoomOut.disabled, false);
  for (let i = 0; i < 20; i += 1) zoomOut.click();
  assert.equal(canvas.style.width, '350px');
});

test('zoom respects the height-limited overview and maximum zoom', () => {
  const canvas = { style: {} };
  const region = { clientWidth: 1200, clientHeight: 375, scrollLeft: 0, scrollTop: 0 };
  const zoomIn = button();
  const zoomOut = button();
  const reset = button();
  mountMapZoom(canvas, region, { zoomIn, zoomOut, reset });

  for (let i = 0; i < 20; i += 1) zoomOut.click();
  assert.equal(canvas.style.width, '700px');
  assert.equal(canvas.style.height, '375px');
  for (let i = 0; i < 20; i += 1) zoomIn.click();
  assert.equal(canvas.style.width, '4200px');
  assert.equal(zoomIn.disabled, true);
});
