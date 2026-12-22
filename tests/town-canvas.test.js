import { test } from 'node:test';
import assert from 'node:assert/strict';
import { germanMapLabels } from '../src/languages/de/map-labels.js';
import { italianMapLabels } from '../src/languages/it/map-labels.js';
import { englishMapLabels } from '../src/languages/en/map-labels.js';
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
      const fontSize = Number.parseFloat(state.font.match(/([\d.]+)px/)?.[1] ?? '12');
      return { width: text.length * 5.5 * fontSize / 12 };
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

test('exposes stable label and task geometry while keeping markers a fixed screen size', () => {
  const overlay = {
    start: { type: 'junction', junctionId: 'nw0' },
    destination: { type: 'junction', junctionId: 'mw0' },
    heading: 'south',
  };
  const layout = { width: 2800, height: 1500 };
  const small = makeMockCanvas();
  const large = makeMockCanvas();
  const smallGeometry = renderTownMap(small.canvas, riversideGridTown, germanMapLabels, {
    width: 700, height: 375, layout, overlay,
  });
  const largeGeometry = renderTownMap(large.canvas, riversideGridTown, germanMapLabels, {
    width: 1400, height: 750, layout, overlay,
  });

  assert.deepEqual(smallGeometry, largeGeometry);
  const streetLabelCount = riversideGridTown.streets.reduce((count, street) =>
    count + Math.ceil(riversideGridTown.segments.filter(({ streetId }) => streetId === street.id).length / 2), 0);
  assert.equal(smallGeometry.labels.length, streetLabelCount + riversideGridTown.landmarks.length);
  assert.ok(smallGeometry.labels.some(({ text, fontSize, box }) =>
    text === 'Marktstraße' && fontSize > 0 && box.right > box.left && box.bottom > box.top));
  const radii = (operations) => operations.filter(({ type }) => type === 'arc').slice(-3).map(({ radius }) => radius);
  assert.deepEqual(radii(small.operations), [36, 36, 12]);
  assert.deepEqual(radii(large.operations), [18, 18, 6]);
});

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
    [2 / 3, 0, 0, 2 / 3, 0, 0],
  );

  const junctionCenters = operations
    .filter(({ type }) => type === 'arc')
    .slice(0, riversideGridTown.junctions.length);
  const horizontalStep = junctionCenters[1].x - junctionCenters[0].x;
  const verticalStep = junctionCenters[5].y - junctionCenters[0].y;
  assert.ok(Math.abs(horizontalStep - verticalStep / 3) < 1e-8);
  assert.ok(verticalStep > 0);
  assert.ok(junctionCenters[0].x > 0 && junctionCenters[0].y > 0);
  assert.ok(junctionCenters[4].x / 3 < 800 && junctionCenters[14].y / 3 < 600);
});

test('task overlay draws start, destination, heading and styled routes after the map', () => {
  const { canvas, operations } = makeMockCanvas();
  renderTownMap(canvas, riversideGridTown, germanMapLabels, {
    width: 800,
    height: 600,
    overlay: {
      start: { type: 'junction', junctionId: 'nw0' },
      destination: { type: 'junction', junctionId: 'mw0' },
      heading: 'south',
      routes: [
        { traversals: [{ segmentId: 'west_north', fromPosition: 0, toPosition: 1 }], style: 'model' },
        { traversals: [{ segmentId: 'west_north', fromPosition: 0, toPosition: 0.5 }], style: 'on-route' },
        { traversals: [{ segmentId: 'west_north', fromPosition: 0.5, toPosition: 1 }], style: 'off-route' },
      ],
      stop: { type: 'junction', junctionId: 'mw0' },
    },
  });
  const lastLabel = operations.map(({ type }) => type).lastIndexOf('fillText');
  const overlay = operations.slice(lastLabel + 1);
  assert.equal(overlay.filter(({ type, radius }) => type === 'arc' && radius === 27).length, 2);
  const strokes = overlay.filter(({ type }) => type === 'stroke');
  assert.ok(strokes.some(({ strokeStyle }) => strokeStyle === '#255eaa'));
  assert.ok(strokes.some(({ strokeStyle }) => strokeStyle === '#1f7a77'));
  assert.ok(strokes.some(({ strokeStyle }) => strokeStyle === '#b8432c'));
  const dashes = overlay.filter(({ type }) => type === 'setLineDash').map(({ values }) => values);
  assert.deepEqual(dashes, [[8, 6], [], [6, 4]]);
  // The stop marker keeps a fixed screen size: 8 layout units at zoom 1/3.
  assert.ok(overlay.some(({ type, radius }) => type === 'arc' && radius === 24));
});

test('task overlay rejects unknown route styles', () => {
  const { canvas } = makeMockCanvas();
  assert.throws(() => renderTownMap(canvas, riversideGridTown, germanMapLabels, {
    width: 800,
    height: 600,
    overlay: {
      start: { type: 'junction', junctionId: 'nw0' },
      destination: { type: 'junction', junctionId: 'mw0' },
      heading: 'south',
      routes: [{ traversals: [], style: 'mystery' }],
    },
  }), /Unknown route style/);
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
  const firstLabelIndex = operations.findIndex(({ type, text }) => type === 'fillText' && text === 'Marktstraße');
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

test('river is a wide bank stroke with a narrower lighter core on top', () => {
  const { canvas, operations } = makeMockCanvas();
  renderTownMap(canvas, riversideGridTown, germanMapLabels, { width: 800, height: 600 });

  const waterStrokes = operations.filter(({ type, strokeStyle }) =>
    type === 'stroke' && (strokeStyle === '#A7DCE8' || strokeStyle === '#BFE6EE'));
  assert.equal(waterStrokes.length, 2);
  const [bank, core] = waterStrokes;
  assert.equal(bank.strokeStyle, '#A7DCE8');
  assert.equal(core.strokeStyle, '#BFE6EE');
  assert.ok(core.lineWidth < bank.lineWidth, 'core sits inside the banks');
  assert.ok(core.lineWidth > bank.lineWidth / 2, 'core stays a highlight, not a thread');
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

test('renderer reports missing illustration signs', () => {
  const { canvas } = makeMockCanvas();
  const labels = { ...germanMapLabels, signs: {} };
  assert.throws(
    () => renderTownMap(canvas, riversideGridTown, labels, { width: 2800, height: 1500 }),
    /Missing localized landmark sign/,
  );
});

test('zoom redraws the same map layout at different display sizes', () => {
  const first = makeMockCanvas();
  const second = makeMockCanvas();
  const layout = { width: 2800, height: 1500 };
  renderTownMap(first.canvas, riversideGridTown, germanMapLabels, {
    width: 2800, height: 1500, layout,
  });
  renderTownMap(second.canvas, riversideGridTown, germanMapLabels, {
    width: 1400, height: 750, layout,
  });
  assert.deepEqual(
    first.operations.filter(({ type }) => type === 'translate'),
    second.operations.filter(({ type }) => type === 'translate'),
  );
  assert.deepEqual(
    second.operations.find(({ type }) => type === 'setTransform').values,
    [0.5, 0, 0, 0.5, 0, 0],
  );
});

test('river reaches both canvas edges and its boat remains inside the water', () => {
  const { canvas, operations } = makeMockCanvas();
  const geometry = renderTownMap(canvas, riversideGridTown, germanMapLabels, { width: 2400, height: 2400 });
  const riverEnd = operations.findIndex(({ type, strokeStyle }) => type === 'stroke' && strokeStyle === '#A7DCE8');
  const river = operations.slice(0, riverEnd + 1);
  const paths = river.filter(({ type }) => type === 'moveTo' || type === 'lineTo');
  assert.equal(paths[0].y, 0);
  assert.equal(paths.at(-1).y, 2400);
  assert.deepEqual(geometry.river.start.point, { x: paths[0].x, y: paths[0].y });
  assert.deepEqual(geometry.river.start.inside, { x: paths[1].x, y: paths[1].y });
  assert.deepEqual(geometry.river.end.point, { x: paths.at(-1).x, y: paths.at(-1).y });
  assert.deepEqual(geometry.river.end.inside, { x: paths.at(-2).x, y: paths.at(-2).y });

  const junctions = operations.filter(({ type, radius }) => type === 'arc' && radius === 4.5);
  const scale = (junctions[1].x - junctions[0].x) / 10;
  const waterWidth = operations[riverEnd].lineWidth;
  assert.equal(geometry.river.width, waterWidth);
  assert.equal(geometry.river.color, operations[riverEnd].strokeStyle);
  assert.ok(waterWidth > scale * 0.8);
  assert.ok(waterWidth < scale * 10);

  const boatStart = operations.findIndex(({ type }, index) => index > riverEnd && type === 'translate');
  const boatEnd = operations.findIndex(({ type }, index) => index > boatStart && type === 'restore');
  const boatCenter = operations[boatStart];
  const boatPoints = operations.slice(boatStart, boatEnd).filter(({ type }) => type === 'moveTo' || type === 'lineTo');
  assert.ok(boatPoints.length > 0);
  const riverSamples = [];
  let current = null;
  for (const operation of river) {
    if (operation.type === 'moveTo' || operation.type === 'lineTo') {
      current = { x: operation.x, y: operation.y };
      riverSamples.push(current);
    } else if (operation.type === 'quadraticCurveTo') {
      const [cx, cy, x, y] = operation.values;
      for (let i = 1; i <= 100; i += 1) {
        const t = i / 100;
        riverSamples.push({
          x: (1 - t) ** 2 * current.x + 2 * (1 - t) * t * cx + t ** 2 * x,
          y: (1 - t) ** 2 * current.y + 2 * (1 - t) * t * cy + t ** 2 * y,
        });
      }
      current = { x, y };
    }
  }
  for (const point of boatPoints) {
    const x = boatCenter.x + point.x;
    const y = boatCenter.y + point.y;
    const distance = Math.min(...riverSamples.map((sample) => Math.hypot(x - sample.x, y - sample.y)));
    assert.ok(distance < waterWidth / 2, `Boat point ${x},${y} is outside the river`);
  }
});

test('landmark labels avoid roads and street names alternate along a named street', () => {
  const { canvas, operations } = makeMockCanvas();
  const geometry = renderTownMap(canvas, riversideGridTown, germanMapLabels, { width: 2400, height: 2400 });
  const centers = operations.filter(({ type, radius }) => type === 'arc' && radius === 4.5);
  const junctions = new Map(riversideGridTown.junctions.map((junction, index) => [junction.id, centers[index]]));
  const scale = (centers[1].x - centers[0].x) / 10;
  const streetCount = geometry.labels.length - riversideGridTown.landmarks.length;
  const landmarks = geometry.labels.slice(streetCount);
  assert.equal(landmarks.length, riversideGridTown.landmarks.length);
  const firstMarker = operations.find(({ type, radius }) => type === 'arc' && radius === 6);
  assert.deepEqual(landmarks[0].landmark.marker, { x: firstMarker.x, y: firstMarker.y });
  const separate = (a, b) =>
    a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
  for (const [index, { text, box, landmark }] of landmarks.entries()) {
    assert.equal(landmark.id, riversideGridTown.landmarks[index].id);
    assert.ok(box.top >= landmark.box.bottom, `${text} must be below its artwork`);
    for (const other of landmarks.slice(index + 1)) {
      for (const a of [box, landmark.box]) {
        for (const b of [other.box, other.landmark.box]) {
          assert.ok(separate(a, b), `${text} overlaps ${other.text}`);
        }
      }
    }
    for (const segment of riversideGridTown.segments) {
      const from = junctions.get(segment.from);
      const to = junctions.get(segment.to);
      const halfWidth = segment.kind === 'bridge' ? Math.max(11, scale * 0.68) / 2 : Math.max(7, scale * 0.42) / 2;
      const road = {
        left: Math.min(from.x, to.x) - halfWidth,
        right: Math.max(from.x, to.x) + halfWidth,
        top: Math.min(from.y, to.y) - halfWidth,
        bottom: Math.max(from.y, to.y) + halfWidth,
      };
      for (const part of [box, landmark.box]) {
        assert.ok(separate(part, road), `${text} overlaps ${segment.id}`);
      }
    }
  }
  const streetLabels = geometry.labels.filter(({ text }) => text === germanMapLabels.streets.north_quay);
  const segments = riversideGridTown.segments.filter(({ streetId }) => streetId === 'north_quay')
    .sort((a, b) => junctions.get(a.from).x - junctions.get(b.from).x);
  const labeled = segments.map((segment) => {
    const from = junctions.get(segment.from);
    const to = junctions.get(segment.to);
    return streetLabels.some(({ box }) => (box.left + box.right) / 2 > Math.min(from.x, to.x) &&
      (box.left + box.right) / 2 < Math.max(from.x, to.x));
  });
  assert.equal(streetLabels.length, Math.ceil(segments.length / 2));
  assert.ok(labeled.every((value, index) => index === 0 || value !== labeled[index - 1]));
  assert.ok(operations.some(({ type, text }) => type === 'fillText' && text === 'Riverside'));
});

test('harbour illustration sits between the river and its street', () => {
  const { canvas, operations } = makeMockCanvas();
  renderTownMap(canvas, riversideGridTown, germanMapLabels, { width: 2400, height: 2400 });
  const junctions = operations.filter(({ type, radius }) => type === 'arc' && radius === 4.5);
  const scale = (junctions[1].x - junctions[0].x) / 10;
  const artwork = operations.flatMap((operation, index) =>
    operation.type === 'translate' && operations[index + 1]?.type === 'scale'
      ? [{ x: operation.x, y: operation.y, size: operations[index + 1].x * 160 }]
      : []);
  const harborIndex = riversideGridTown.landmarks.findIndex(({ kind }) => kind === 'harbor');
  const harbor = artwork[harborIndex];
  const eastBankRoad = junctions[8].x;
  const riverEastEdge = junctions[7].x + (20 + 3.2 / 2 - 15) * scale;
  assert.ok(harbor.x >= riverEastEdge);
  assert.ok(harbor.x + harbor.size < eastBankRoad);
  assert.ok(harbor.size >= 80);
});

test('every Riverside landmark gets an illustration without moving task anchors', () => {
  const { canvas, operations } = makeMockCanvas();
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (message) => warnings.push(message);
  try {
    renderTownMap(canvas, riversideGridTown, germanMapLabels, {
      width: 2800,
      height: 1500,
      layout: { width: 2800, height: 1500 },
      overlay: {
        start: { type: 'junction', junctionId: 'nw0' },
        destination: { type: 'segment', segmentId: 'n_west_outer', position: 0.5 },
        heading: 'east',
      },
    });
  } finally {
    console.warn = originalWarn;
  }
  assert.deepEqual(warnings, []);
  assert.ok(operations.some(({ type, text }) => type === 'fillText' && text === 'POLIZEI'));
  const junction = operations.find(({ type, radius }) => type === 'arc' && radius === 4.5);
  const overlay = operations.filter(({ type, radius }) => type === 'arc' && radius === 9);
  assert.equal(overlay[0].x, junction.x);
  assert.equal(overlay[0].y, junction.y);
  const nextJunction = operations.filter(({ type, radius }) => type === 'arc' && radius === 4.5)[1];
  assert.equal(overlay[1].x, (junction.x + nextJunction.x) / 2);
  assert.equal(overlay[1].y, junction.y);
});

test('Italian labels render at 2400x2400 and draw Italian sign text', () => {
  const { canvas, operations } = makeMockCanvas();
  assert.doesNotThrow(() => renderTownMap(canvas, riversideGridTown, italianMapLabels, {
    width: 2400,
    height: 2400,
  }));
  const texts = operations.filter(({ type }) => type === 'fillText').map(({ text }) => text);
  for (const [key, value] of Object.entries(italianMapLabels.signs)) {
    if (key === 'cinema') {
      // The cinema sign is drawn vertically, one character at a time.
      for (const character of value) assert.ok(texts.includes(character), `cinema character ${character}`);
    } else {
      assert.ok(texts.includes(value), `sign ${key} “${value}”`);
    }
  }
});

test('English labels render at 2400x2400 without overflow and draw English sign text', () => {
  const { canvas, operations } = makeMockCanvas();
  assert.doesNotThrow(() => renderTownMap(canvas, riversideGridTown, englishMapLabels, {
    width: 2400,
    height: 2400,
  }));
  const texts = operations.filter(({ type }) => type === 'fillText').map(({ text }) => text);
  for (const [key, value] of Object.entries(englishMapLabels.signs)) {
    if (key === 'cinema') {
      for (const character of value) assert.ok(texts.includes(character), `cinema character ${character}`);
    } else {
      assert.ok(texts.includes(value), `sign ${key} “${value}”`);
    }
  }
});

test('reports the stop point in layout coordinates so the map can pan to a failed route', () => {
  const layout = { width: 2800, height: 1500 };
  const { canvas } = makeMockCanvas();
  const withStop = renderTownMap(canvas, riversideGridTown, germanMapLabels, {
    width: 700, height: 375, layout,
    overlay: {
      start: { type: 'junction', junctionId: 'nw0' },
      destination: { type: 'junction', junctionId: 'mw0' },
      heading: 'south',
      stop: { type: 'junction', junctionId: 'mw0' },
    },
  });
  assert.ok(withStop.stop, 'a stop location gives a point');
  assert.equal(typeof withStop.stop.x, 'number');
  assert.equal(typeof withStop.stop.y, 'number');

  const { canvas: plain } = makeMockCanvas();
  const withoutStop = renderTownMap(plain, riversideGridTown, germanMapLabels, {
    width: 700, height: 375, layout,
    overlay: { start: { type: 'junction', junctionId: 'nw0' }, destination: { type: 'junction', junctionId: 'mw0' }, heading: 'south' },
  });
  assert.equal(withoutStop.stop, null);
});
