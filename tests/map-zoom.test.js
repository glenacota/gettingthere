import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP_LAYOUT, mountMapZoom } from '../src/ui/map-zoom.js';

function element() {
  const listeners = new Map();
  const attributes = new Map();
  const classes = new Set();
  return {
    style: { setProperty(name, value) { this[name] = value; } }, dataset: {}, hidden: false, disabled: false, children: [],
    clientWidth: 700, clientHeight: 375, clientLeft: 0, clientTop: 0,
    scrollLeft: 0, scrollTop: 0, offsetWidth: 80, offsetHeight: 24,
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
      toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
    },
    addEventListener(type, listener) { listeners.set(type, listener); },
    removeEventListener(type) { listeners.delete(type); },
    dispatch(type, values = {}) {
      listeners.get(type)?.({ type, target: this, closest: () => null, ...values });
    },
    click() { this.dispatch('click'); },
    closest(selector) {
      const name = selector.slice(1);
      return classes.has(name) || this.className?.split(' ').includes(name) ? this : null;
    },
    matches() { return Boolean(this.focusVisible); },
    getContext() {
      return new Proxy({}, { get: () => () => {}, set: () => true });
    },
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
    querySelector(selector) {
      const className = selector.startsWith('.') ? selector.slice(1) : null;
      if (!className) return null;
      const find = (node) => {
        for (const child of node.children) {
          if (child.className?.split(' ').includes(className)) return child;
          const nested = find(child);
          if (nested) return nested;
        }
        return null;
      };
      return find(this);
    },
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

test('exposes the map layout to CSS from one source', () => {
  const content = element();
  const { region } = setup({ content });
  assert.equal(region.style['--map-width'], `${MAP_LAYOUT.width}px`);
  assert.equal(region.style['--map-height'], `${MAP_LAYOUT.height}px`);
  assert.equal(region.style['--map-padding'], '50px');
});

test('river extensions reach viewport edges and stay aligned through zoom and resize', () => {
  const content = element();
  const riverExtension = element();
  const path = element();
  riverExtension.append(path);
  let resize;
  class TestResizeObserver {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  }
  const { region, zoomOut, navigation } = setup({
    content, riverExtension, ResizeObserverImplementation: TestResizeObserver,
  });
  region.clientWidth = 300;
  region.clientHeight = 800;
  navigation.setGeometry({
    labels: [], start: null, destination: null,
    river: {
      start: { point: { x: 1000, y: 0 }, inside: { x: 1010, y: 50 } },
      end: { point: { x: 1400, y: 2400 }, inside: { x: 1390, y: 2350 } },
      width: 50, color: '#A7DCE8',
    },
  });
  while (!zoomOut.disabled) zoomOut.click();
  const coordinates = () => path.getAttribute('d').match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
  const [startX, startY, topX, topY, endX, endY, bottomX, bottomY] = coordinates();

  assert.equal(Number(riverExtension.getAttribute('width')), 300);
  assert.equal(Number(riverExtension.getAttribute('height')), 800);
  // The map is 300 px tall inside an 800 px region, so it is centred 250 px down.
  assert.equal(startY, 300);
  assert.equal(topY, 0);
  assert.equal(endY, 500);
  assert.equal(bottomY, 800);
  assert.ok(Math.abs((topX - startX) / (topY - startY) - 0.2) < 1e-10);
  assert.ok(Math.abs((bottomX - endX) / (bottomY - endY) - 0.2) < 1e-10);
  assert.equal(path.getAttribute('stroke'), '#A7DCE8');
  assert.ok(Math.abs(Number(path.getAttribute('stroke-width')) - 50 / 12) < 1e-10);
  region.clientHeight = 900;
  resize();
  const [, , , , , , , resizedBottomY] = coordinates();
  assert.equal(resizedBottomY, 900);
  navigation.destroy();
  assert.equal(path.getAttribute('d'), null);
});

test('landmark hover, keyboard focus, and touch highlights follow input rules', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const previousDocument = globalThis.document;
  globalThis.document = { activeElement: null, createElement: () => element() };
  try {
    const layer = element();
    const caption = element();
    const { region, zoomIn, navigation } = setup({ labelLayer: layer, caption, shell: element() });
    const landmark = (id, x) => ({
      text: id, fontSize: 12, box: { left: x, right: x + 40, top: 100, bottom: 118 },
      landmark: { id, kind: 'unknown', box: { left: x, right: x + 40, top: 50, bottom: 90 }, marker: { x: x + 20, y: 145 } },
    });
    navigation.setGeometry({ labels: [landmark('A', 50), landmark('B', 150)], start: null, destination: null });
    const [first, second] = layer.children;
    const highlighted = (target) => target.classList.contains('is-highlighted');
    const [, labelHighlight, markerHighlight] = first.children;
    assert.equal(labelHighlight.textContent, 'A');
    assert.equal(labelHighlight.style.top, '50px');
    assert.equal(markerHighlight.style.left, '14px');
    assert.equal(markerHighlight.style.top, '89px');
    markerHighlight.getBoundingClientRect = () => ({ left: 65, right: 74, top: 25, bottom: 34 });

    first.dispatch('pointerenter', { pointerType: 'mouse' });
    assert.equal(highlighted(first), true);
    assert.equal(caption.style.left, '81px');
    first.dispatch('focus');
    first.dispatch('pointerleave', { pointerType: 'mouse' });
    first.click();
    assert.equal(highlighted(first), false);
    assert.equal(caption.hidden, true);
    first.focusVisible = true;
    first.dispatch('focus');
    assert.equal(highlighted(first), true);
    first.dispatch('blur');
    assert.equal(highlighted(first), false);

    const tap = (target) => {
      const event = { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, target };
      region.dispatch('pointerdown', event);
      region.dispatch('pointerup', event);
    };
    tap(first);
    t.mock.timers.tick(3999);
    assert.equal(highlighted(first), true);
    tap(second);
    assert.equal(highlighted(first), false);
    assert.equal(highlighted(second), true);
    t.mock.timers.tick(3999);
    tap(second);
    t.mock.timers.tick(3999);
    assert.equal(highlighted(second), true);
    t.mock.timers.tick(1);
    assert.equal(highlighted(second), false);
    assert.equal(caption.hidden, false);

    tap(first);
    region.dispatch('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 20, clientY: 20, target: region });
    assert.equal(caption.hidden, true);
    assert.equal(highlighted(first), true);
    region.dispatch('pointerup', { pointerId: 2, pointerType: 'touch', clientX: 20, clientY: 20, target: region });
    region.dispatch('pointerdown', { pointerId: 3, pointerType: 'touch', clientX: 100, clientY: 100, target: second });
    region.dispatch('pointermove', { pointerId: 3, pointerType: 'touch', clientX: 120, clientY: 100, target: second });
    region.dispatch('pointerup', { pointerId: 3, pointerType: 'touch', clientX: 120, clientY: 100, target: second });
    assert.equal(highlighted(second), false);
    assert.equal(highlighted(first), true);
    zoomIn.click();
    assert.equal(labelHighlight.style.fontSize, '15px');
    assert.equal(markerHighlight.style.left, '17.5px');
    assert.equal(markerHighlight.style.top, '111.25px');
    navigation.destroy();
    assert.equal(layer.children.length, 0);
    t.mock.timers.tick(4000);
  } finally {
    globalThis.document = previousDocument;
  }
});

test('coarse pointers enlarge label targets only at the legibility floor', () => {
  const previousDocument = globalThis.document;
  globalThis.document = { activeElement: null, createElement: () => element() };
  try {
    const layer = element();
    let coarse = true;
    const { zoomIn, navigation } = setup({
      labelLayer: layer,
      matchMedia: (query) => ({ matches: coarse && query === '(pointer: coarse)' }),
    });
    const labels = [{
      text: 'Rathaus', fontSize: 12, box: { left: 100, right: 120, top: 100, bottom: 118 },
      landmark: {
        id: 'town-hall', kind: 'unknown',
        box: { left: 100, right: 120, top: 100, bottom: 120 }, marker: { x: 110, y: 110 },
      },
    }];
    navigation.setGeometry({ labels, start: null, destination: null });
    const target = layer.children[0];
    // Zoom 1 is below the 1.2 floor (24 / 20 px landmark), so targets stay small.
    assert.equal(target.style.width, '20px');
    assert.equal(target.style.height, '20px');
    while (!zoomIn.disabled) zoomIn.click();
    assert.equal(target.style.width, '44px');
    assert.equal(target.style.height, '44px');
    coarse = false;
    navigation.setGeometry({ labels, start: null, destination: null });
    assert.equal(target.style.width, '30px'); // 20 x 1.5: a mouse keeps the drawn size.
    assert.equal(target.style.height, '27px');
    navigation.destroy();
  } finally {
    globalThis.document = previousDocument;
  }
});

test('the landmark nearest the tap wins when touch targets overlap', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const previousDocument = globalThis.document;
  globalThis.document = { activeElement: null, createElement: () => element() };
  try {
    const layer = element();
    const caption = element();
    const { region, navigation } = setup({
      labelLayer: layer, caption, shell: element(),
      matchMedia: () => ({ matches: true }),
    });
    const landmark = (id, left) => ({
      text: id, fontSize: 12, box: { left, right: left + 40, top: 100, bottom: 118 },
      landmark: {
        id, kind: 'unknown',
        box: { left, right: left + 40, top: 100, bottom: 120 }, marker: { x: left + 20, y: 110 },
      },
    });
    navigation.setGeometry({ labels: [landmark('A', 100), landmark('B', 110)], start: null, destination: null });
    const [, second] = layer.children;
    // Both 44 px targets contain the point, and B is on top in DOM order.
    const event = { pointerId: 1, pointerType: 'touch', clientX: 115, clientY: 110, target: second };
    region.dispatch('pointerdown', event);
    region.dispatch('pointerup', event);
    assert.equal(caption.textContent, 'A');
    navigation.destroy();
    t.mock.timers.tick(4000);
  } finally {
    globalThis.document = previousDocument;
  }
});

test('fits task endpoints with padding and refits when requested', () => {
  const content = element();
  const startMarker = element();
  const destinationMarker = element();
  startMarker.setAttribute('hidden', '');
  destinationMarker.setAttribute('hidden', '');
  const { canvas, region, zoomIn, reset, navigation } = setup({ content, startMarker, destinationMarker });
  navigation.setGeometry({ labels: [], start: { x: 0, y: 1200 }, destination: { x: MAP_LAYOUT.width, y: 1200 }, heading: 'east' });
  navigation.fitTask();
  const zoom = parseFloat(canvas.style.width) / MAP_LAYOUT.width;
  // The 375 px short side caps padding at 12% (45 px), below the 50 px cap.
  assert.equal(50 + 0 * zoom - region.scrollLeft, 45);
  assert.equal(50 + MAP_LAYOUT.width * zoom - region.scrollLeft, 655);
  assert.equal(startMarker.style.left, '50px');
  assert.equal(startMarker.getAttribute('hidden'), null);
  assert.equal(destinationMarker.getAttribute('hidden'), null);
  assert.equal(startMarker.style.transform, 'translate(-50%, -50%) rotate(90deg)');
  assert.equal(destinationMarker.style.left, '660px');
  zoomIn.click();
  reset.click();
  assert.equal(parseFloat(canvas.style.width) / MAP_LAYOUT.width, zoom);
  navigation.destroy();
});

test('fit-task padding scales down in a short map region', () => {
  const content = element();
  const startMarker = element();
  const destinationMarker = element();
  const { region, navigation } = setup({ content, startMarker, destinationMarker });
  region.clientWidth = 345;
  region.clientHeight = 138;
  navigation.setGeometry({ labels: [], start: { x: 0, y: 1200 }, destination: { x: MAP_LAYOUT.width, y: 1200 }, heading: 'east' });
  navigation.fitTask();
  const padding = 0.12 * 138;
  const viewportLeft = (marker) => parseFloat(marker.style.left) - region.scrollLeft;
  assert.ok(Math.abs(viewportLeft(startMarker) - padding) < 1e-6);
  assert.ok(Math.abs(viewportLeft(destinationMarker) - (345 - padding)) < 1e-6);
  navigation.destroy();
});

test('fit-task keeps both endpoints below the zoom buttons', () => {
  const content = element();
  const startMarker = element();
  const destinationMarker = element();
  const { region, navigation } = setup({ content, startMarker, destinationMarker });
  navigation.setGeometry({ labels: [], start: { x: 1200, y: 0 }, destination: { x: 1200, y: 600 }, heading: 'north' });
  navigation.fitTask();
  // The zoom buttons occupy about the top 54 px of the map, so the top endpoint must sit below 58 px.
  const startOnScreen = parseFloat(startMarker.style.top) - region.scrollTop;
  assert.ok(startOnScreen >= 58, `start marker sits at ${startOnScreen}px, under the zoom buttons`);
  navigation.destroy();
});

test('edge indicators never rise into the zoom button band', () => {
  const startEdge = element();
  const destinationEdge = element();
  startEdge.dataset.label = 'Start';
  destinationEdge.dataset.label = 'Destination';
  const { navigation } = setup({ shell: element(), startEdge, destinationEdge });
  // Far above the top edge and slightly right of centre, so the indicator would otherwise land near y 18.
  navigation.setGeometry({ labels: [], start: { x: 300, y: -1000 }, destination: { x: 600, y: 200 }, heading: 'north' });
  assert.equal(startEdge.hidden, false);
  assert.ok(parseFloat(startEdge.style.top) >= 58, `indicator sits at ${startEdge.style.top}, under the zoom buttons`);
  navigation.destroy();
});

test('fit-task zoom never drops below the landmark legibility floor', () => {
  const content = element();
  const { canvas, region, navigation } = setup({ content });
  region.clientWidth = 345;
  region.clientHeight = 138;
  const landmarkLabel = (left, width) => ({
    text: `Landmark ${left}`, fontSize: 12,
    box: { left, right: left + width, top: 100, bottom: 118 },
    landmark: { id: `landmark-${left}`, kind: 'unknown', box: { left, right: left + width, top: 50, bottom: 90 }, marker: { x: left + width / 2, y: 145 } },
  });
  navigation.setGeometry({
    // The street label is wider than any landmark but must not affect the floor.
    labels: [landmarkLabel(0, 40), landmarkLabel(100, 60), landmarkLabel(200, 80), { text: 'Street', fontSize: 12, box: { left: 0, right: 300, top: 0, bottom: 20 } }],
    start: { x: 0, y: 1200 }, destination: { x: MAP_LAYOUT.width, y: 1200 }, heading: 'east',
  });
  navigation.fitTask();
  // Median landmark width is 60, so the floor is 24 / 60.
  const zoom = 0.4;
  assert.ok(Math.abs(parseFloat(canvas.style.width) / MAP_LAYOUT.width - zoom) < 1e-9);
  // At the floor the far task no longer fits, so it is centred on the midpoint.
  assert.ok(Math.abs(region.scrollLeft - (50 + 1200 * zoom - 345 / 2)) < 1e-9);
  assert.ok(Math.abs(region.scrollTop - (50 + 1200 * zoom - 138 / 2)) < 1e-9);
  navigation.destroy();
});

test('centres the map when the canvas is smaller than the region', () => {
  const previousDocument = globalThis.document;
  globalThis.document = { activeElement: null, createElement: () => element() };
  try {
    const layer = element();
    const content = element();
    const startMarker = element();
    const destinationMarker = element();
    const { region, zoomOut, navigation } = setup({ content, labelLayer: layer, startMarker, destinationMarker });
    region.clientWidth = 1000;
    region.clientHeight = 600;
    navigation.setGeometry({
      labels: [{ text: 'Markt', fontSize: 12, box: { left: 0, right: 40, top: 10, bottom: 20 } }],
      start: { x: 0, y: 1200 }, destination: { x: MAP_LAYOUT.width, y: 1200 },
    });
    while (!zoomOut.disabled) zoomOut.click();
    // At the minimum zoom the 2400-wide map is 500 px, so the 1000 px region
    // leaves 200 px of centring offset on each side.
    const zoom = 500 / MAP_LAYOUT.width;
    const offsetX = 200;
    assert.equal(startMarker.style.left, `${offsetX + 50}px`);
    assert.equal(destinationMarker.style.left, `${offsetX + 50 + MAP_LAYOUT.width * zoom}px`);
    assert.equal(startMarker.style.top, '300px');
    const target = layer.children[0];
    const centre = parseFloat(target.style.left) + parseFloat(target.style.width) / 2;
    assert.ok(Math.abs(centre - (offsetX + 20 * zoom)) < 1e-9);
    navigation.destroy();
  } finally {
    globalThis.document = previousDocument;
  }
});

test('fit task still frames both markers when they are close', () => {
  const content = element();
  const startMarker = element();
  const destinationMarker = element();
  const { canvas, region, navigation } = setup({ content, startMarker, destinationMarker });
  region.clientWidth = 345;
  region.clientHeight = 138;
  navigation.setGeometry({
    labels: [], start: { x: 1200, y: 1200 }, destination: { x: 1220, y: 1210 }, heading: 'east',
  });
  navigation.fitTask();
  const zoom = parseFloat(canvas.style.width) / MAP_LAYOUT.width;
  assert.equal(zoom, 1.5); // A close task hits the maximum zoom.
  const viewport = (marker) => ({
    left: parseFloat(marker.style.left) - region.scrollLeft,
    top: parseFloat(marker.style.top) - region.scrollTop,
  });
  const start = viewport(startMarker);
  const destination = viewport(destinationMarker);
  for (const { left, top } of [start, destination]) {
    assert.ok(left >= 0 && left <= region.clientWidth);
    assert.ok(top >= 0 && top <= region.clientHeight);
  }
  assert.ok(Math.abs((destination.left - start.left) - 20 * zoom) < 1e-9);
  assert.ok(Math.abs((destination.top - start.top) - 10 * zoom) < 1e-9);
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

test('ctrl or meta wheel zoom preserves the point under the pointer and cleanup removes handlers', () => {
  const { canvas, region, navigation } = setup();
  region.scrollLeft = 400;
  region.scrollTop = 300;
  let prevented = false;
  region.dispatch('wheel', { clientX: 120, clientY: 90, deltaY: -120, ctrlKey: true, preventDefault() { prevented = true; } });
  const zoom = parseFloat(canvas.style.width) / MAP_LAYOUT.width;
  assert.ok(prevented);
  assert.ok(Math.abs((region.scrollLeft + 120) / zoom - 520) < 1e-8);
  assert.ok(Math.abs((region.scrollTop + 90) / zoom - 390) < 1e-8);
  const width = canvas.style.width;
  region.dispatch('wheel', { clientX: 120, clientY: 90, deltaY: -120, metaKey: true, preventDefault() {} });
  assert.notEqual(canvas.style.width, width);
  navigation.destroy();
  const afterDestroy = canvas.style.width;
  region.dispatch('wheel', { clientX: 120, clientY: 90, deltaY: -120, ctrlKey: true, preventDefault() {} });
  assert.equal(canvas.style.width, afterDestroy);
});

test('a plain wheel scrolls the map region instead of zooming', () => {
  const { canvas, region, navigation } = setup();
  const width = canvas.style.width;
  let prevented = false;
  region.dispatch('wheel', { clientX: 120, clientY: 90, deltaY: -120, preventDefault() { prevented = true; } });

  // No preventDefault so the browser can scroll the region natively; overscroll-behavior keeps it off the page.
  assert.equal(prevented, false);
  assert.equal(canvas.style.width, width);
  navigation.destroy();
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
  assert.ok(Math.abs(parseFloat(canvas.style.width) - MAP_LAYOUT.width * 1.4) < 1e-8);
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
  assert.equal(parseFloat(canvas.style.width), MAP_LAYOUT.width * 1.25);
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

test('reports zooming until the gesture settles', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { zoomIn, navigation } = setup();
  let settled = 0;
  const unsubscribe = navigation.onZoomSettled(() => { settled += 1; });
  assert.equal(navigation.isZooming(), false);
  zoomIn.click();
  assert.equal(navigation.isZooming(), true);
  t.mock.timers.tick(149);
  assert.equal(settled, 0);
  zoomIn.click(); // Resets the settle window.
  t.mock.timers.tick(149);
  assert.equal(settled, 0);
  t.mock.timers.tick(1);
  assert.equal(navigation.isZooming(), false);
  assert.equal(settled, 1);
  unsubscribe();
  zoomIn.click();
  t.mock.timers.tick(150);
  assert.equal(settled, 1);
  navigation.destroy();
});

test('setSigns redraws landmark highlights with the new signs', () => {
  const previousDocument = globalThis.document;
  globalThis.document = {
    activeElement: null,
    createElement: () => {
      const node = element();
      const calls = [];
      node.contextCalls = calls;
      node.getContext = () => new Proxy({}, {
        get: (_, key) => (key === 'fillText' ? (text) => calls.push(text) : () => {}),
        set: () => true,
      });
      return node;
    },
  };
  try {
    const layer = element();
    const { navigation } = setup({ labelLayer: layer, signs: { theater: 'THEATER' } });
    navigation.setGeometry({
      labels: [{
        text: 'Teatro',
        fontSize: 12,
        box: { left: 50, right: 90, top: 100, bottom: 118 },
        landmark: {
          id: 'theater',
          kind: 'theater',
          box: { left: 50, right: 90, top: 50, bottom: 90 },
          marker: { x: 70, y: 145 },
        },
      }],
      start: null,
      destination: null,
    });
    const first = layer.children[0];
    assert.deepEqual(first.children[0].contextCalls, ['THEATER']);

    navigation.setSigns({ theater: 'TEATRO' });
    const second = layer.children[0];
    assert.notEqual(second, first);
    assert.deepEqual(second.children[0].contextCalls, ['TEATRO']);
    navigation.destroy();
  } finally {
    globalThis.document = previousDocument;
  }
});

test('can centre the view on a layout point, which the map uses to show a failed route', () => {
  const { region, navigation } = setup();
  navigation.centerOn({ x: 1000, y: 500 });
  // Region is 700x375 at zoom 1 with no padding: the point lands in the middle.
  assert.equal(region.scrollLeft, 1000 - 700 / 2);
  assert.equal(region.scrollTop, 500 - 375 / 2);
});
