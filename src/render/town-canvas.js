import { SIDES } from '../core/sides.js';
import { isRecord } from '../core/value-guards.js';
import { validatePlayableTown } from '../maps/validate-playable-town.js';
import { drawLandmarkArt } from './landmark-art.js';

const PALETTE = Object.freeze({
  paper: '#DCEBCF',
  ink: '#48565A',
  water: '#A7DCE8',
  waterLight: '#BFE6EE',
  road: '#FFF8E6',
  bridge: '#D4B895',
  landmark: '#C18B38',
  flag: '#EF8A2B',
  leader: '#85968B',
  signPost: '#7d4f2d',
  signBoard: '#fff8e6',
  treeTrunk: '#8A745B',
  treeCanopy: '#83B98B',
  bench: '#a86e44',
  sail: '#fcfbf8',
});

const ROUTE = Object.freeze({
  start: '#255eaa',
  destination: '#a24d18',
  marker: '#ffffff',
  onRoute: '#1f7a77',
  offRoute: '#b8432c',
});

// Road strokes are drawn outline-first, then surface. Label collision boxes use the outline.
const ROAD_STYLES = Object.freeze({
  street: Object.freeze({
    outline: (scale) => Math.max(7, scale * 0.42),
    surface: (scale) => Math.max(4, scale * 0.28),
  }),
  bridge: Object.freeze({
    outline: (scale) => Math.max(11, scale * 0.68),
    surface: (scale) => Math.max(7, scale * 0.48),
  }),
});

function makeError(message, code, issues = []) {
  const error = new TypeError(message);
  error.code = code;
  error.issues = issues;
  return error;
}

function validateLabels(town, labels) {
  if (!isRecord(labels) || !isRecord(labels.streets) || !isRecord(labels.landmarks)) {
    throw makeError(
      'Map labels must contain street and landmark dictionaries.',
      'INVALID_MAP_LABELS',
    );
  }

  const issues = [];
  for (const street of town.streets) {
    if (typeof labels.streets[street.id] !== 'string' || labels.streets[street.id].trim() === '') {
      issues.push({ path: `streets.${street.id}`, message: 'Missing street display label.' });
    }
  }
  for (const landmark of town.landmarks) {
    if (
      typeof labels.landmarks[landmark.kind] !== 'string' ||
      labels.landmarks[landmark.kind].trim() === ''
    ) {
      issues.push({
        path: `landmarks.${landmark.kind}`,
        message: 'Missing landmark-kind display label.',
      });
    }
  }

  if (issues.length > 0) {
    throw makeError('Map labels are incomplete.', 'MISSING_MAP_LABELS', issues);
  }
}

function getMapProjection(town, width, height) {
  const points = [
    ...town.junctions,
    ...town.river,
  ];
  const minX = Math.min(...points.map(({ x }) => x));
  const maxX = Math.max(...points.map(({ x }) => x));
  const minY = Math.min(...points.map(({ y }) => y));
  const maxY = Math.max(...points.map(({ y }) => y));
  const worldWidth = maxX - minX || 1;
  const worldHeight = maxY - minY || 1;
  const padding = Math.min(36, width / 8, height / 8);
  const scale = Math.min(
    (width - 2 * padding) / worldWidth,
    (height - 2 * padding) / worldHeight,
  );
  const drawnWidth = worldWidth * scale;
  const drawnHeight = worldHeight * scale;
  const left = (width - drawnWidth) / 2;
  const top = (height - drawnHeight) / 2;

  return {
    scale,
    project: (point) => ({
      x: left + (point.x - minX) * scale,
      y: top + (point.y - minY) * scale,
    }),
  };
}

function getJunctionsById(town) {
  return new Map(town.junctions.map((junction) => [junction.id, junction]));
}

function projectSegment(segment, junctionsById, project) {
  return {
    from: project(junctionsById.get(segment.from)),
    to: project(junctionsById.get(segment.to)),
  };
}

function traceLine(context, from, to) {
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
}

function strokeLine(context, from, to, color, width) {
  traceLine(context, from, to);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
}

const RIVER_WIDTH = 3.2;
const RIVER_CORE_RATIO = 0.6;

function getRiverPoints(town, project, width, height) {
  // The river path ends inside the map, so extend its first and last markers to the
  // viewport edge: take the axis the river runs along, then slide each endpoint along
  // that edge by interpolating from its neighbour. The result lets the drawn river
  // reach the border instead of stopping short.
  const points = town.river.map(project);
  const first = points[0];
  const second = points[1];
  const last = points[points.length - 1];
  const previous = points[points.length - 2];
  const vertical = Math.abs(last.y - first.y) >= Math.abs(last.x - first.x);
  const edge = (point, neighbor, value) => {
    if (vertical) {
      const x = point.y === neighbor.y ? point.x
        : point.x + (neighbor.x - point.x) * (value - point.y) / (neighbor.y - point.y);
      return { x, y: value };
    }
    const y = point.x === neighbor.x ? point.y
      : point.y + (neighbor.y - point.y) * (value - point.x) / (neighbor.x - point.x);
    return { x: value, y };
  };
  const farEdge = vertical ? height : width;
  const forward = vertical ? first.y <= last.y : first.x <= last.x;
  const start = forward ? 0 : farEdge;
  const end = forward ? farEdge : 0;
  return [edge(first, second, start), ...points, edge(last, previous, end)];
}

function traceRiver(context, start, points, end) {
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length - 1; index += 1) {
    const midpoint = {
      x: (points[index].x + points[index + 1].x) / 2,
      y: (points[index].y + points[index + 1].y) / 2,
    };
    context.quadraticCurveTo(points[index].x, points[index].y, midpoint.x, midpoint.y);
  }
  const last = points[points.length - 1];
  context.lineTo(last.x, last.y);
  context.lineTo(end.x, end.y);
}

function drawRiver(context, town, project, scale, width, height) {
  const [start, ...remaining] = getRiverPoints(town, project, width, height);
  const end = remaining.pop();
  const points = remaining;
  const last = points[points.length - 1];
  const riverWidth = scale * RIVER_WIDTH;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  traceRiver(context, start, points, end);
  context.strokeStyle = PALETTE.water;
  context.lineWidth = riverWidth;
  context.stroke();

  traceRiver(context, start, points, end);
  context.strokeStyle = PALETTE.waterLight;
  context.lineWidth = riverWidth * RIVER_CORE_RATIO;
  context.stroke();

  return {
    start: { point: start, inside: points[0] },
    end: { point: end, inside: last },
    width: riverWidth,
    color: PALETTE.water,
    coreWidth: riverWidth * RIVER_CORE_RATIO,
    coreColor: PALETTE.waterLight,
  };
}

function drawHarborBoat(context, town, project, scale) {
  if (!town.landmarks.some(({ kind }) => kind === 'harbor')) return;
  const middle = Math.floor((town.river.length - 1) / 2);
  const from = town.river[middle];
  const to = town.river[middle + 1];
  const point = project({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  const size = scale * RIVER_WIDTH * 0.55;
  context.save();
  context.translate(point.x, point.y);
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = Math.max(1, size * 0.035);
  context.fillStyle = PALETTE.flag;
  context.beginPath();
  context.moveTo(-size / 2, size * 0.25);
  context.lineTo(size / 2, size * 0.25);
  context.lineTo(size * 0.35, size * 0.42);
  context.lineTo(-size * 0.35, size * 0.42);
  context.closePath();
  context.fill();
  context.stroke();
  context.fillStyle = PALETTE.sail;
  context.beginPath();
  context.moveTo(0, -size * 0.42);
  context.lineTo(0, size * 0.2);
  context.lineTo(-size * 0.4, size * 0.2);
  context.closePath();
  context.fill();
  context.stroke();
  context.restore();
}

function drawStreets(context, town, junctionsById, project, scale) {
  for (const segment of town.segments) {
    if (segment.kind !== 'street') continue;
    const { from, to } = projectSegment(segment, junctionsById, project);
    const { outline, surface } = ROAD_STYLES.street;
    strokeLine(context, from, to, PALETTE.ink, outline(scale));
    strokeLine(context, from, to, PALETTE.road, surface(scale));
  }
}

function drawBridges(context, town, junctionsById, project, scale) {
  for (const segment of town.segments) {
    if (segment.kind !== 'bridge') continue;
    const { from, to } = projectSegment(segment, junctionsById, project);
    const { outline, surface } = ROAD_STYLES.bridge;
    strokeLine(context, from, to, PALETTE.ink, outline(scale));
    strokeLine(context, from, to, PALETTE.bridge, surface(scale));
    context.save();
    context.setLineDash([3, 4]);
    strokeLine(context, from, to, PALETTE.paper, 1.5);
    context.restore();
  }
}

function drawJunctions(context, town, project) {
  for (const junction of town.junctions) {
    const point = project(junction);
    context.beginPath();
    context.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    context.fillStyle = PALETTE.paper;
    context.fill();
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 1.5;
    context.stroke();
  }
}

function getLandmarkPoint(landmark, town, junctionsById, project) {
  const { anchor } = landmark;
  if (anchor.type === 'junction') {
    return { point: project(junctionsById.get(anchor.junctionId)), normal: null };
  }

  const segment = town.segments.find(({ id }) => id === anchor.segmentId);
  const from = project(junctionsById.get(segment.from));
  const to = project(junctionsById.get(segment.to));
  const anchorPoint = {
    x: from.x + (to.x - from.x) * anchor.position,
    y: from.y + (to.y - from.y) * anchor.position,
  };
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const side = anchor.side === SIDES.LEFT ? 1 : -1;
  const normal = {
    x: ((to.y - from.y) / length) * side,
    y: (-(to.x - from.x) / length) * side,
  };

  return { point: anchorPoint, normal };
}

function drawTextWithHalo(context, text, x, y) {
  context.lineJoin = 'round';
  context.strokeStyle = PALETTE.paper;
  context.lineWidth = 2.5;
  context.strokeText(text, x, y);
  context.fillStyle = PALETTE.ink;
  context.fillText(text, x, y);
}

function drawLandmarks(context, town, junctionsById, project) {
  const labelPositions = [];
  for (const landmark of town.landmarks) {
    const { point: anchorPoint, normal } = getLandmarkPoint(
      landmark,
      town,
      junctionsById,
      project,
    );
    const marker = normal
      ? { x: anchorPoint.x + normal.x * 10, y: anchorPoint.y + normal.y * 10 }
      : anchorPoint;

    if (normal) {
      strokeLine(context, anchorPoint, marker, PALETTE.ink, 1.25);
    }

    context.beginPath();
    context.arc(marker.x, marker.y, 6, 0, Math.PI * 2);
    context.fillStyle = PALETTE.ink;
    context.fill();
    context.beginPath();
    context.arc(marker.x, marker.y, 3.5, 0, Math.PI * 2);
    context.fillStyle = PALETTE.landmark;
    context.fill();

    labelPositions.push({
      landmark,
      marker,
      normal,
    });
  }

  return labelPositions;
}

function getTextBox(context, text, x, y, align, fontSize, rotation = 0) {
  const width = context.measureText(text).width;
  const height = fontSize * 1.5;
  const boxWidth = Math.abs(rotation) === Math.PI / 2 ? height : width;
  const boxHeight = Math.abs(rotation) === Math.PI / 2 ? width : height;
  const alignOffset = { center: boxWidth / 2, right: boxWidth }[align] ?? 0;
  const left = x - alignOffset;
  return {
    left,
    top: y - boxHeight / 2,
    right: left + boxWidth,
    bottom: y + boxHeight / 2,
  };
}

function overlaps(first, second, gap = 4) {
  return !(
    first.right + gap <= second.left ||
    first.left - gap >= second.right ||
    first.bottom + gap <= second.top ||
    first.top - gap >= second.bottom
  );
}

function isInsideViewport(box, width, height) {
  return box.left >= 2 && box.top >= 2 && box.right <= width - 2 && box.bottom <= height - 2;
}

function getRoadBoxes(town, junctionsById, project, scale) {
  return town.segments.map((segment) => {
    const { from, to } = projectSegment(segment, junctionsById, project);
    const halfWidth = ROAD_STYLES[segment.kind].outline(scale) / 2;
    return {
      left: Math.min(from.x, to.x) - halfWidth,
      right: Math.max(from.x, to.x) + halfWidth,
      top: Math.min(from.y, to.y) - halfWidth,
      bottom: Math.max(from.y, to.y) + halfWidth,
    };
  });
}

// Prefer off-center spots that keep street names clear of landmarks; the middle is the fallback.
const LABEL_POSITIONS = Object.freeze([0.35, 0.65, 0.4, 0.6, 0.5]);

function distanceToNearest(position, occupied) {
  return Math.min(...occupied.map((other) => Math.abs(position - other)));
}

function chooseLabelPosition(segment, landmarks) {
  const occupied = landmarks
    .filter(({ anchor }) => anchor.type === 'segment' && anchor.segmentId === segment.id)
    .map(({ anchor }) => anchor.position);

  if (occupied.length === 0) return 0.5;
  let best = LABEL_POSITIONS[0];
  let bestDistance = distanceToNearest(best, occupied);
  for (const candidate of LABEL_POSITIONS.slice(1)) {
    const candidateDistance = distanceToNearest(candidate, occupied);
    if (candidateDistance > bestDistance) {
      best = candidate;
      bestDistance = candidateDistance;
    }
  }
  return best;
}

function orderedStreetSegments(town, streetId) {
  const segments = town.segments.filter((segment) => segment.streetId === streetId);
  const byJunction = new Map();
  for (const segment of segments) {
    for (const id of [segment.from, segment.to]) {
      if (!byJunction.has(id)) byJunction.set(id, []);
      byJunction.get(id).push(segment);
    }
  }
  const endpoints = [...byJunction.entries()]
    .filter(([, connected]) => connected.length === 1)
    .map(([id]) => id)
    .sort();
  let junction = endpoints[0] ?? [...byJunction.keys()].sort()[0];
  const ordered = [];
  const visited = new Set();
  while (junction !== undefined) {
    const segment = byJunction.get(junction).find(({ id }) => !visited.has(id));
    if (!segment) break;
    ordered.push(segment);
    visited.add(segment.id);
    junction = segment.from === junction ? segment.to : segment.from;
  }
  return ordered;
}

// Street names shrink to fit their segment, within readable bounds.
const STREET_LABEL = Object.freeze({
  minFontSize: 8,
  maxFontSize: 13,
  fontScale: 0.62,
  edgeInset: 14,
});

function layoutStreetLabels(context, town, labels, junctionsById, project, scale) {
  const entries = [];
  for (const street of town.streets) {
    const segments = orderedStreetSegments(town, street.id);
    for (const [index, segment] of segments.entries()) {
      if (index % 2 !== 0) continue;
      const position = chooseLabelPosition(segment, town.landmarks);
      const from = junctionsById.get(segment.from);
      const to = junctionsById.get(segment.to);
      const point = project({
        x: from.x + (to.x - from.x) * position,
        y: from.y + (to.y - from.y) * position,
      });
      const projected = projectSegment(segment, junctionsById, project);
      const segmentLength = Math.hypot(
        projected.to.x - projected.from.x,
        projected.to.y - projected.from.y,
      );
      const text = labels.streets[street.id];
      let fontSize = Math.max(
        STREET_LABEL.minFontSize,
        Math.min(STREET_LABEL.maxFontSize, scale * STREET_LABEL.fontScale),
      );
      context.font = `600 ${fontSize}px system-ui, sans-serif`;
      const availableWidth = Math.max(1, segmentLength - STREET_LABEL.edgeInset);
      const textWidth = context.measureText(text).width;
      if (textWidth > availableWidth) {
        fontSize *= availableWidth / textWidth;
        context.font = `600 ${fontSize}px system-ui, sans-serif`;
      }
      const rotation = from.x === to.x ? -Math.PI / 2 : 0;
      entries.push({
        text,
        point,
        fontSize,
        rotation,
        box: getTextBox(context, text, point.x, point.y, 'center', fontSize, rotation),
      });
    }
  }
  return entries;
}

function paintStreetLabel(context, { text, point, fontSize, rotation }) {
  context.save();
  context.translate(point.x, point.y);
  if (rotation !== 0) context.rotate(rotation);
  context.font = `600 ${fontSize}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  drawTextWithHalo(context, text, 0, 0);
  context.restore();
}

function distanceToRiver(point, river, project) {
  return Math.min(...river.slice(1).map((end, index) => {
    const from = project(river[index]);
    const to = project(end);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const position = Math.max(0, Math.min(1,
      ((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(point.x - from.x - position * dx, point.y - from.y - position * dy);
  }));
}

// Try the largest illustration first, then shrink until one fits between roads and labels.
const ILLUSTRATION_SIZES = Object.freeze([112, 96, 80, 64, 54, 42, 32, 22]);
// Placement distances from the marker, nearest first. The harbor hugs the river.
const PLACEMENT_DISTANCES = Object.freeze({
  harbor: Object.freeze([24, 36, 48, 54, 60, 72, 96, 120, 144, 168, 192]),
  default: Object.freeze([72, 96, 120, 144, 168, 192, 240, 288, 336, 384, 480]),
});
// Clockwise from north; sorted per landmark so the illustration leans away from its street.
const PLACEMENT_DIRECTIONS = Object.freeze([
  Object.freeze([0, -1]), Object.freeze([1, -1]), Object.freeze([1, 0]), Object.freeze([1, 1]),
  Object.freeze([0, 1]), Object.freeze([-1, 1]), Object.freeze([-1, 0]), Object.freeze([-1, -1]),
]);
const LABEL_FONT_SIZE = 12;

function drawLandmarkIllustrations(context, town, labels, junctionsById, project, scale, positions, labelBoxes, width, height) {
  const riverPoints = getRiverPoints(town, project, width, height);
  const occupied = [
    ...labelBoxes,
    ...positions.map(({ marker }) => ({
      left: marker.x - 8, right: marker.x + 8, top: marker.y - 8, bottom: marker.y + 8,
    })),
    ...getRoadBoxes(town, junctionsById, project, scale),
    ...riverPoints.slice(1).map((to, index) => {
      const from = riverPoints[index];
      return {
        left: Math.min(from.x, to.x) - scale * RIVER_WIDTH / 2,
        right: Math.max(from.x, to.x) + scale * RIVER_WIDTH / 2,
        top: Math.min(from.y, to.y) - scale * RIVER_WIDTH / 2,
        bottom: Math.max(from.y, to.y) + scale * RIVER_WIDTH / 2,
      };
    }),
  ];
  const targets = [];

  for (const { landmark, marker, normal } of positions) {
    const text = landmark.name
      ? `${labels.landmarks[landmark.kind]} ${landmark.name}`
      : labels.landmarks[landmark.kind];
    const fontSize = LABEL_FONT_SIZE;
    context.font = `600 ${fontSize}px system-ui, sans-serif`;
    const ordered = [...PLACEMENT_DIRECTIONS].sort((a, b) => normal
      ? (b[0] * normal.x + b[1] * normal.y) - (a[0] * normal.x + a[1] * normal.y)
      : 0);
    let selected = null;
    let bestHarborDistance = Infinity;
    for (const size of ILLUSTRATION_SIZES) {
      const distances = PLACEMENT_DISTANCES[landmark.kind] ?? PLACEMENT_DISTANCES.default;
      for (const distance of distances) {
        for (const [dx, dy] of ordered) {
          const center = { x: marker.x + dx * distance, y: marker.y + dy * distance };
          const box = {
            left: center.x - size / 2, right: center.x + size / 2,
            top: center.y - size / 2, bottom: center.y + size / 2,
          };
          const labelY = box.bottom + 5 + fontSize * 0.75;
          const labelBox = getTextBox(context, text, center.x, labelY, 'center', fontSize);
          if (isInsideViewport(box, width, height) && isInsideViewport(labelBox, width, height) &&
              !occupied.some((other) => overlaps(box, other, 2) || overlaps(labelBox, other, 2))) {
            if (landmark.kind === 'harbor') {
              const riverDistance = distanceToRiver(center, town.river, project) + distance * 0.1;
              if (riverDistance >= bestHarborDistance) continue;
              bestHarborDistance = riverDistance;
            }
            selected = { box, size, labelBox, labelY, x: center.x };
            if (landmark.kind !== 'harbor') break;
          }
        }
        if (selected && landmark.kind !== 'harbor') break;
      }
      if (selected) break;
    }
    if (!selected) {
      throw new Error(`Not enough space for landmark illustration and label: ${landmark.id}.`);
    }
    const edge = {
      x: Math.max(selected.box.left, Math.min(marker.x, selected.box.right)),
      y: Math.max(selected.box.top, Math.min(marker.y, selected.box.bottom)),
    };
    strokeLine(context, marker, edge, PALETTE.leader, 1);
    drawLandmarkArt(context, landmark.kind, selected.box.left, selected.box.top, selected.size, labels.signs);
    context.font = `600 ${fontSize}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    drawTextWithHalo(context, text, selected.x, selected.labelY);
    occupied.push(selected.box, selected.labelBox);
    targets.push({ text, box: selected.labelBox, fontSize, landmark: { id: landmark.id, kind: landmark.kind, box: selected.box, marker } });
  }

  const entrance = project([...town.junctions].sort((a, b) => a.x - b.x || a.y - b.y)[0]);
  const signWidth = 188;
  const signOffsets = [];
  for (let distance = 48; distance <= 480; distance += 24) {
    for (let direction = 0; direction < 16; direction += 1) {
      const angle = direction * Math.PI / 8;
      signOffsets.push([Math.cos(angle) * distance, Math.sin(angle) * distance]);
    }
  }
  let signDrawn = false;
  for (const [dx, dy] of town.signName ? signOffsets : []) {
    const x = entrance.x + dx;
    const y = entrance.y + dy;
    const box = { left: x - signWidth / 2, right: x + signWidth / 2, top: y - 32, bottom: y + 48 };
    if (!isInsideViewport(box, width, height) || occupied.some((other) => overlaps(box, other, 8))) continue;
    strokeLine(context, { x: x - 60, y: y + 10 }, { x: x - 60, y: y + 46 }, PALETTE.signPost, 8);
    strokeLine(context, { x: x + 60, y: y + 10 }, { x: x + 60, y: y + 46 }, PALETTE.signPost, 8);
    context.fillStyle = PALETTE.signBoard;
    context.fillRect(box.left, y - 32, signWidth, 50);
    context.font = 'bold 28px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    drawTextWithHalo(context, town.signName, x, y - 6);
    occupied.push(box);
    signDrawn = true;
    break;
  }
  if (town.signName && !signDrawn) throw new Error(`Not enough space for town sign: ${town.signName}.`);

  for (let y = 110, row = 0; y < height - 40; y += 150, row += 1) {
    for (let x = 70 + (row % 2) * 55, column = 0; x < width - 40; x += 150, column += 1) {
      const box = { left: x - 15, right: x + 15, top: y - 16, bottom: y + 18 };
      if (occupied.some((other) => overlaps(box, other, 8))) continue;
      const kind = (row + column) % 4;
      if (kind === 0) {
        strokeLine(context, { x, y: y + 1 }, { x, y: y + 12 }, PALETTE.treeTrunk, 2);
        context.fillStyle = PALETTE.treeCanopy;
        context.beginPath();
        context.arc(x, y, 8, 0, Math.PI * 2);
        context.fill();
      } else if (kind === 1) {
        context.fillStyle = PALETTE.treeCanopy;
        for (const offset of [-7, 0, 7]) {
          context.beginPath();
          context.arc(x + offset, y + 5, 6, 0, Math.PI * 2);
          context.fill();
        }
      } else if (kind === 2) {
        strokeLine(context, { x: x - 11, y: y + 3 }, { x: x + 11, y: y + 3 }, PALETTE.bench, 4);
        for (const offset of [-8, 8]) {
          strokeLine(context, { x: x + offset, y: y + 5 }, { x: x + offset, y: y + 12 }, PALETTE.signPost, 2);
        }
      } else {
        context.fillStyle = PALETTE.flag;
        for (const [dx, dy] of [[-8, 4], [0, 0], [8, 5]]) {
          context.beginPath();
          context.arc(x + dx, y + dy, 3, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
  }
  return targets;
}

function pointAtLocation(location, town, junctionsById, project) {
  if (location.type === 'junction') return project(junctionsById.get(location.junctionId));
  const segment = town.segments.find(({ id }) => id === location.segmentId);
  const from = junctionsById.get(segment.from);
  const to = junctionsById.get(segment.to);
  return project({
    x: from.x + (to.x - from.x) * location.position,
    y: from.y + (to.y - from.y) * location.position,
  });
}

const ROUTE_STYLES = Object.freeze({
  model: Object.freeze({ color: ROUTE.start, width: 3, dash: Object.freeze([8, 6]) }),
  'on-route': Object.freeze({ color: ROUTE.onRoute, width: 6, dash: Object.freeze([]) }),
  'off-route': Object.freeze({ color: ROUTE.offRoute, width: 6, dash: Object.freeze([6, 4]) }),
});
const STOP_COLOR = ROUTE.offRoute;

function drawRoutes(context, town, junctionsById, project, routes) {
  for (const { traversals = [], style } of routes) {
    const routeStyle = ROUTE_STYLES[style];
    if (!routeStyle) throw new TypeError(`Unknown route style: "${style}".`);
    context.save();
    context.setLineDash([...routeStyle.dash]);
    for (const traversal of traversals) {
      const from = pointAtLocation({ type: 'segment', segmentId: traversal.segmentId, position: traversal.fromPosition }, town, junctionsById, project);
      const to = pointAtLocation({ type: 'segment', segmentId: traversal.segmentId, position: traversal.toPosition }, town, junctionsById, project);
      strokeLine(context, from, to, routeStyle.color, routeStyle.width);
    }
    context.restore();
  }
}

function drawStopMarker(context, point, zoom) {
  const radius = 8 / zoom;
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fillStyle = ROUTE.marker;
  context.fill();
  context.strokeStyle = STOP_COLOR;
  context.lineWidth = 3 / zoom;
  context.stroke();
  const arm = 3.5 / zoom;
  strokeLine(context, { x: point.x - arm, y: point.y - arm }, { x: point.x + arm, y: point.y + arm }, STOP_COLOR, 2.5 / zoom);
  strokeLine(context, { x: point.x - arm, y: point.y + arm }, { x: point.x + arm, y: point.y - arm }, STOP_COLOR, 2.5 / zoom);
}

function drawTaskOverlay(context, town, junctionsById, project, overlay, zoom, drawMarkers) {
  drawRoutes(context, town, junctionsById, project, overlay.routes ?? []);
  if (overlay.stop) drawStopMarker(context, pointAtLocation(overlay.stop, town, junctionsById, project), zoom);
  if (!drawMarkers) return;
  const start = pointAtLocation(overlay.start, town, junctionsById, project);
  const destination = pointAtLocation(overlay.destination, town, junctionsById, project);
  for (const [point, color] of [[start, ROUTE.start], [destination, ROUTE.destination]]) {
    context.beginPath();
    context.arc(point.x, point.y, 9 / zoom, 0, Math.PI * 2);
    context.fillStyle = ROUTE.marker;
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 3 / zoom;
    context.stroke();
  }
  const vectors = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
  const [dx, dy] = vectors[overlay.heading];
  const tip = { x: start.x + dx * 23 / zoom, y: start.y + dy * 23 / zoom };
  strokeLine(context, start, tip, ROUTE.start, 3 / zoom);
  strokeLine(context, tip, { x: tip.x - (dx * 7 + dy * 5) / zoom, y: tip.y - (dy * 7 - dx * 5) / zoom }, ROUTE.start, 3 / zoom);
  strokeLine(context, tip, { x: tip.x - (dx * 7 - dy * 5) / zoom, y: tip.y - (dy * 7 + dx * 5) / zoom }, ROUTE.start, 3 / zoom);
  context.beginPath();
  context.arc(destination.x, destination.y, 3 / zoom, 0, Math.PI * 2);
  context.fillStyle = ROUTE.destination;
  context.fill();
}

/** Draw the Town map at the given size and return the geometry that labels and markers are placed from. */
export function renderTownMap(canvas, town, labels, { width, height, pixelRatio = 1, overlay = null, layout = null, drawMarkers = true } = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('A Canvas element is required.');
  }
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    throw new RangeError('Canvas width and height must be positive finite numbers.');
  }
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0) {
    throw new RangeError('Pixel ratio must be a positive finite number.');
  }
  if (layout && (!Number.isFinite(layout.width) || layout.width <= 0 ||
      !Number.isFinite(layout.height) || layout.height <= 0)) {
    throw new RangeError('Map layout dimensions must be positive finite numbers.');
  }

  const validation = validatePlayableTown(town);
  if (!validation.valid) {
    throw makeError('Cannot render an invalid playable Town.', 'INVALID_TOWN', validation.errors);
  }
  validateLabels(town, labels);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to get a 2D Canvas context.');

  canvas.width = Math.max(1, Math.round(width * pixelRatio));
  canvas.height = Math.max(1, Math.round(height * pixelRatio));
  const layoutScale = layout ? 1 : Math.max(1, 2400 / width, 1800 / height);
  const layoutWidth = layout?.width ?? width * layoutScale;
  const layoutHeight = layout?.height ?? height * layoutScale;
  const zoom = width / layoutWidth;
  context.setTransform(pixelRatio * zoom, 0, 0, pixelRatio * zoom, 0, 0);
  context.fillStyle = PALETTE.paper;
  context.fillRect(0, 0, layoutWidth, layoutHeight);

  const { project, scale } = getMapProjection(town, layoutWidth, layoutHeight);
  const junctionsById = getJunctionsById(town);

  const river = drawRiver(context, town, project, scale, layoutWidth, layoutHeight);
  drawHarborBoat(context, town, project, scale);
  drawStreets(context, town, junctionsById, project, scale);
  drawBridges(context, town, junctionsById, project, scale);
  drawJunctions(context, town, project);
  const landmarkLabels = drawLandmarks(context, town, junctionsById, project);
  const streetLabels = layoutStreetLabels(context, town, labels, junctionsById, project, scale);
  const landmarkTargets = drawLandmarkIllustrations(
    context,
    town,
    labels,
    junctionsById,
    project,
    scale,
    landmarkLabels,
    streetLabels.map(({ box }) => box),
    layoutWidth,
    layoutHeight,
  );
  const targets = [];
  for (const label of streetLabels) {
    paintStreetLabel(context, label);
    targets.push({ text: label.text, box: label.box, fontSize: label.fontSize });
  }
  targets.push(...landmarkTargets);
  if (overlay) drawTaskOverlay(context, town, junctionsById, project, overlay, zoom, drawMarkers);
  return {
    labels: targets,
    river,
    start: overlay ? pointAtLocation(overlay.start, town, junctionsById, project) : null,
    destination: overlay ? pointAtLocation(overlay.destination, town, junctionsById, project) : null,
    stop: overlay?.stop ? pointAtLocation(overlay.stop, town, junctionsById, project) : null,
    heading: overlay?.heading ?? null,
  };
}
