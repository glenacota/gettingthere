import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mountMapZoom } from '../src/ui/map-zoom.js';

function element() {
  const listeners = new Map();
  const attributes = new Map();
  return {
    style: {}, dataset: {}, hidden: false, disabled: false, children: [],
    clientWidth: 700, clientHeight: 375, clientLeft: 0, clientTop: 0,
    scrollLeft: 0, scrollTop: 0, offsetWidth: 80, offsetHeight: 24,
    classList: { add() {}, remove() {} },
    addEventListener(type, listener) { listeners.set(type, listener); },
    removeEventListener(type) { listeners.delete(type); },
    dispatch(type, values = {}) {
      listeners.get(type)?.({ type, target: this, closest: () => null, ...values });
    },
    click() { this.dispatch('click'); },
    closest() { return null; },
    getBoundingClientRect() {
      const left = parseFloat(this.style.left) || 0;
      const top = parseFloat(this.style.top) || 0;
      return { left, top, right: left + this.offsetWidth, bottom: top + this.offsetHeight };
    },
    setPointerCapture() {},
    focus() {},
    setAttribute(name, value) { attributes.set(name, value); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    removeAttribute(name) { attributes.delete(name); },
    toggleAttribute(name, enabled) {
      if (enabled) attributes.set(name, '');
      else attributes.delete(name);
    },
    append(child) { this.children.push(child); },
    replaceChildren() { this.children = []; },
  };
}

function setup(options = {}) {
  const canvas = element();
  const region = element();
  const zoomIn = element();
  const zoomOut = element();
  const reset = element();
  const navigation = mountMapZoom(canvas, region, { zoomIn, zoomOut, reset }, {
    ResizeObserverImplementation: null,
    ...options,
  });
  return { canvas, region, zoomIn, zoomOut, reset, navigation };
}

test('fits task endpoints with padding and refits when requested', () => {
  const content = element();
  const startMarker = element();
  const destinationMarker = element();
  startMarker.setAttribute('hidden', '');
  destinationMarker.setAttribute('hidden', '');
  const { canvas, region, zoomIn, reset, navigation } = setup({ content, startMarker, destinationMarker });
  navigation.setGeometry({ labels: [], start: { x: 0, y: 750 }, destination: { x: 2800, y: 750 }, heading: 'east' });
  navigation.fitTask();
  const zoom = parseFloat(canvas.style.width) / 2800;
  assert.equal(50 + 0 * zoom - region.scrollLeft, 50);
  assert.equal(50 + 2800 * zoom - region.scrollLeft, 650);
  assert.equal(startMarker.style.left, '50px');
  assert.equal(startMarker.getAttribute('hidden'), null);
  assert.equal(destinationMarker.getAttribute('hidden'), null);
  assert.equal(startMarker.style.transform, 'translate(-50%, -50%) rotate(90deg)');
  assert.equal(destinationMarker.style.left, '650px');
  zoomIn.click();
  reset.click();
  assert.equal(parseFloat(canvas.style.width) / 2800, zoom);
  navigation.destroy();
});

test('off-screen indicators remain distinct and return to their locations', () => {
  const startEdge = element();
  const destinationEdge = element();
  startEdge.dataset.label = 'Start';
  destinationEdge.dataset.label = 'Destination';
  const { region, navigation } = setup({ shell: element(), startEdge, destinationEdge });
  navigation.setGeometry({
    labels: [], start: { x: -1000, y: 180 }, destination: { x: -800, y: 180 },
  });
  assert.equal(startEdge.hidden, false);
  assert.equal(destinationEdge.hidden, false);
  assert.ok(parseFloat(destinationEdge.style.top) >= parseFloat(startEdge.style.top) + startEdge.offsetHeight);
  startEdge.click();
  assert.equal(region.scrollLeft, -1350);
  assert.equal(startEdge.hidden, true);
  navigation.destroy();
});

test('wheel zoom preserves the point under the pointer and cleanup removes handlers', () => {
  const { canvas, region, navigation } = setup();
  region.scrollLeft = 400;
  region.scrollTop = 300;
  let prevented = false;
  region.dispatch('wheel', { clientX: 120, clientY: 90, deltaY: -120, preventDefault() { prevented = true; } });
  const zoom = parseFloat(canvas.style.width) / 2800;
  assert.ok(prevented);
  assert.ok(Math.abs((region.scrollLeft + 120) / zoom - 520) < 1e-8);
  assert.ok(Math.abs((region.scrollTop + 90) / zoom - 390) < 1e-8);
  navigation.destroy();
  const width = canvas.style.width;
  region.dispatch('wheel', { clientX: 120, clientY: 90, deltaY: -120, preventDefault() {} });
  assert.equal(canvas.style.width, width);
});

test('drag pans and a two-pointer pinch zooms', () => {
  const { canvas, region, navigation } = setup();
  region.scrollLeft = 300;
  region.scrollTop = 200;
  const pointer = (id, x, y) => ({ pointerId: id, pointerType: 'touch', clientX: x, clientY: y });
  region.dispatch('pointerdown', pointer(1, 100, 100));
  region.dispatch('pointermove', pointer(1, 130, 120));
  assert.equal(region.scrollLeft, 270);
  assert.equal(region.scrollTop, 180);
  region.dispatch('pointerup', pointer(1, 130, 120));
  region.dispatch('pointerdown', pointer(1, 100, 100));
  region.dispatch('pointerdown', pointer(2, 200, 100));
  region.dispatch('pointermove', pointer(2, 240, 100));
  assert.ok(Math.abs(parseFloat(canvas.style.width) - 3920) < 1e-8);
  region.dispatch('pointerup', pointer(2, 240, 100));
  region.dispatch('pointerup', pointer(1, 100, 100));
  navigation.destroy();
});

test('double-tap zooms around the touch position', () => {
  const { canvas, region, navigation } = setup();
  const pointer = { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100 };
  region.dispatch('pointerdown', pointer);
  region.dispatch('pointerup', pointer);
  region.dispatch('pointerdown', pointer);
  region.dispatch('pointerup', pointer);
  assert.equal(parseFloat(canvas.style.width), 3500);
  navigation.destroy();
});

test('captions appear only below the readable threshold', () => {
  const previousDocument = globalThis.document;
  const fakeDocument = { activeElement: null, createElement: () => element() };
  globalThis.document = fakeDocument;
  try {
    const layer = element();
    const caption = element();
    caption.id = 'caption';
    const shell = element();
    const { region, zoomIn, navigation } = setup({ labelLayer: layer, caption, shell });
    navigation.setGeometry({
      labels: [{ text: 'Marktstraße', fontSize: 12.99, box: { left: 10, top: 10, right: 60, bottom: 20 } }],
      start: null, destination: null,
    });
    const target = layer.children[0];
    target.dispatch('pointerenter', { pointerType: 'mouse' });
    target.dispatch('pointerleave', { pointerType: 'mouse', relatedTarget: caption });
    assert.equal(caption.hidden, false);
    caption.dispatch('pointerleave', { relatedTarget: null });
    assert.equal(caption.hidden, true);
    target.dispatch('focus');
    assert.equal(caption.hidden, false);
    assert.equal(caption.textContent, 'Marktstraße');
    let prevented = false;
    region.dispatch('keydown', { key: 'Escape', preventDefault() { prevented = true; } });
    assert.equal(caption.hidden, true);
    assert.equal(prevented, true);
    target.dispatch('focus');
    zoomIn.click();
    assert.equal(caption.hidden, true);
    assert.equal(target.hidden, true);
    navigation.setGeometry({
      labels: [{ text: 'Marktstraße', fontSize: 13 / 1.25, box: { left: 10, top: 10, right: 60, bottom: 20 } }],
      start: null, destination: null,
    });
    assert.equal(target.hidden, true);
    navigation.destroy();
  } finally {
    globalThis.document = previousDocument;
  }
});
