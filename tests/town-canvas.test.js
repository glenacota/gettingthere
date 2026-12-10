import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanMapLabels } from '../src/languages/de/map-labels.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import { renderTownMap } from '../src/render/town-canvas.js';

function makeMockCanvas() {
  const operations = [];
  const state = {
    fillStyle: null,
    strokeStyle: null,
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    dash: [],
  };

  const context = {
    canvas: null,
    operations,
    setTransform(...values) {
      operations.push({ type: 'setTransform', values });
    },
    fillRect(x, y, width, height) {
      operations.push({ type: 'fillRect', x, y, width, height, fillStyle: state.fillStyle });
    },
    beginPath() {
      operations.push({ type: 'beginPath' });
    },
    moveTo(x, y) {
      operations.push({ type: 'moveTo', x, y });
    },
    lineTo(x, y) {
      operations.push({ type: 'lineTo', x, y });
    },
    quadraticCurveTo(...values) {
      operations.push({ type: 'quadraticCurveTo', values });
    },
    arc(x, y, radius) {
      operations.push({ type: 'arc', x, y, radius });
    },
    closePath() {
      operations.push({ type: 'closePath' });
    },
    fill() {
      operations.push({ type: 'fill', fillStyle: state.fillStyle });
    },
    stroke() {
      operations.push({
        type: 'stroke',
        strokeStyle: state.strokeStyle,
        lineWidth: state.lineWidth,
      });
    },
    strokeText(text, x, y) {
      operations.push({ type: 'strokeText', text, x, y });
    },
    fillText(text, x, y) {
      operations.push({ type: 'fillText', text, x, y });
    },
    measureText(text) {
      return { width: text.length * 5.5 };
    },
    save() {
      operations.push({ type: 'save' });
    },
    restore() {
      operations.push({ type: 'restore' });
    },
    translate(x, y) {
      operations.push({ type: 'translate', x, y });
    },
    scale(x, y) {
      operations.push({ type: 'scale', x, y });
    },
    rotate(angle) {
      operations.push({ type: 'rotate', angle });
    },
    setLineDash(values) {
      state.dash = values;
      operations.push({ type: 'setLineDash', values });
    },
  };

  for (const key of Object.keys(state)) {
    Object.defineProperty(context, key, {
      get() {
        return state[key];
      },
      set(value) {
        state[key] = value;
      },
    });
  }

  const canvas = {
    width: 800,
    height: 600,
    getContext(type) {
      assert.equal(type, '2d');
      return context;
    },
  };
  context.canvas = canvas;

  return { canvas, context, operations };
}

test('renderer scales the backing canvas for HiDPI and preserves world aspect ratio', () => {
  const { canvas, operations } = makeMockCanvas();
  renderTownMap(canvas, riversideGridTown, germanMapLabels, {
    width: 800,
    height: 600,
    pixelRatio: 2,
  });

  assert.equal(canvas.width, 1600);
  assert.equal(canvas.height, 1200);
  assert.deepEqual(
    operations.find(({ type }) => type === 'setTransform').values,
    [2, 0, 0, 2, 0, 0],
  );

  const junctionCenters = operations
    .filter(({ type }) => type === 'arc')
    .slice(0, riversideGridTown.junctions.length);
  const horizontalStep = junctionCenters[1].x - junctionCenters[0].x;
  const verticalStep = junctionCenters[5].y - junctionCenters[0].y;
  assert.equal(horizontalStep, verticalStep);
  assert.ok(verticalStep > 0);
  assert.ok(junctionCenters[0].x > 0 && junctionCenters[0].y > 0);
  assert.ok(junctionCenters[4].x < 800 && junctionCenters[14].y < 600);
});

test('task overlay draws start, destination, heading and route after the map', () => {
  const { canvas, operations } = makeMockCanvas();
  renderTownMap(canvas, riversideGridTown, germanMapLabels, {
    width: 800,
    height: 600,
    overlay: {
      start: { type: 'junction', junctionId: 'nw0' },
      destination: { type: 'junction', junctionId: 'mw0' },
      heading: 'south',
      routes: [[{ segmentId: 'west_north', fromPosition: 0, toPosition: 1 }]],
    },
  });
  const lastLabel = operations.map(({ type }) => type).lastIndexOf('fillText');
  const overlay = operations.slice(lastLabel + 1);
  assert.equal(overlay.filter(({ type, radius }) => type === 'arc' && radius === 9).length, 2);
  assert.ok(overlay.some(({ type, strokeStyle }) => type === 'stroke' && strokeStyle === '#255eaa'));
  assert.ok(overlay.some(({ type, strokeStyle }) => type === 'stroke' && strokeStyle === '#a24d18'));
});

test('renderer draws river, streets, bridges, landmarks, and localized labels in layer order', () => {
  const { canvas, operations } = makeMockCanvas();
  renderTownMap(canvas, riversideGridTown, germanMapLabels, {
    width: 800,
    height: 600,
  });

  const strokes = operations
    .filter(({ type }) => type === 'stroke')
    .map(({ strokeStyle }) => strokeStyle);
  const waterIndex = strokes.indexOf('#A7DCE8');
  const roadIndex = strokes.indexOf('#FFF8E6');
  const bridgeIndex = strokes.indexOf('#D4B895');
  const finalMarkerIndex = operations.reduce(
    (lastIndex, operation, index) => (operation.type === 'arc' ? index : lastIndex),
    -1,
  );
  const firstLabelIndex = operations.findIndex(({ type }) => type === 'fillText');
  const labels = operations
    .filter(({ type }) => type === 'fillText')
    .map(({ text }) => text);

  assert.ok(waterIndex >= 0 && waterIndex < roadIndex);
  assert.ok(roadIndex < bridgeIndex);
  assert.ok(finalMarkerIndex < firstLabelIndex);
  assert.ok(labels.includes('Marktstraße'));
  assert.ok(labels.includes('Café Brückenkante'));
  assert.ok(labels.includes('Café Mühlenblick'));
});

test('renderer reports missing localized labels instead of silently omitting them', () => {
  const { canvas } = makeMockCanvas();
  const labels = {
    streets: { ...germanMapLabels.streets },
    landmarks: { ...germanMapLabels.landmarks },
  };
  delete labels.streets.central_street;

  assert.throws(
    () => renderTownMap(canvas, riversideGridTown, labels, { width: 800, height: 600 }),
    (error) => error.code === 'MISSING_MAP_LABELS',
  );
});

test('every Riverside landmark gets an illustration without moving task anchors', () => {
  const { canvas, operations } = makeMockCanvas();
  renderTownMap(canvas, riversideGridTown, germanMapLabels, {
    width: 1000,
    height: 750,
    overlay: {
      start: { type: 'junction', junctionId: 'nw0' },
      destination: { type: 'segment', segmentId: 'n_west_outer', position: 0.5 },
      heading: 'east',
    },
  });
  assert.equal(operations.filter(({ type }) => type === 'scale').length, riversideGridTown.landmarks.length);
  const junction = operations.find(({ type, radius }) => type === 'arc' && radius === 4.5);
  const overlay = operations.filter(({ type, radius }) => type === 'arc' && radius === 9);
  assert.equal(overlay[0].x, junction.x);
  assert.equal(overlay[0].y, junction.y);
  const nextJunction = operations.filter(({ type, radius }) => type === 'arc' && radius === 4.5)[1];
  assert.equal(overlay[1].x, (junction.x + nextJunction.x) / 2);
  assert.equal(overlay[1].y, junction.y);
});
