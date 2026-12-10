import { getSegmentDirection } from '../core/graph.js';
import { validatePlayableTown } from '../maps/validate-playable-town.js';
import { drawLandmarkArt } from './landmark-art.js';

const palette = Object.freeze({
  paper: '#DCEBCF',
  ink: '#48565A',
  water: '#A7DCE8',
  road: '#FFF8E6',
  bridge: '#D4B895',
  landmark: '#C18B38',
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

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

function drawRiver(context, town, project, scale) {
  const points = town.river.map(project);
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length - 1; index += 1) {
    const midpoint = {
      x: (points[index].x + points[index + 1].x) / 2,
      y: (points[index].y + points[index + 1].y) / 2,
    };
    context.quadraticCurveTo(points[index].x, points[index].y, midpoint.x, midpoint.y);
  }
  const last = points[points.length - 1];
  context.lineTo(last.x, last.y);
  context.strokeStyle = palette.water;
  context.lineWidth = Math.max(8, Math.min(28, scale * 0.8));
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
}

function drawStreets(context, town, junctionsById, project, scale) {
  for (const segment of town.segments) {
    if (segment.kind !== 'street') continue;
    const { from, to } = projectSegment(segment, junctionsById, project);
    strokeLine(context, from, to, palette.ink, Math.max(7, scale * 0.42));
    strokeLine(context, from, to, palette.road, Math.max(4, scale * 0.28));
  }
}

function drawBridges(context, town, junctionsById, project, scale) {
  for (const segment of town.segments) {
    if (segment.kind !== 'bridge') continue;
    const { from, to } = projectSegment(segment, junctionsById, project);
    strokeLine(context, from, to, palette.ink, Math.max(11, scale * 0.68));
    strokeLine(context, from, to, palette.bridge, Math.max(7, scale * 0.48));
    context.save();
    context.setLineDash([3, 4]);
    strokeLine(context, from, to, palette.paper, 1.5);
    context.restore();
  }
}

function drawJunctions(context, town, project) {
  for (const junction of town.junctions) {
    const point = project(junction);
    context.beginPath();
    context.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    context.fillStyle = palette.paper;
    context.fill();
    context.strokeStyle = palette.ink;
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
  const direction = getSegmentDirection(
    junctionsById.get(segment.from),
    junctionsById.get(segment.to),
  );
  const side = anchor.side === 'left' ? 1 : -1;
  const normal = {
    x: ((to.y - from.y) / length) * side,
    y: (-(to.x - from.x) / length) * side,
  };

  return { point: anchorPoint, normal };
}

function drawTextWithHalo(context, text, x, y) {
  context.lineJoin = 'round';
  context.strokeStyle = palette.paper;
  context.lineWidth = 2.5;
  context.strokeText(text, x, y);
  context.fillStyle = palette.ink;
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
      strokeLine(context, anchorPoint, marker, palette.ink, 1.25);
    }

    context.beginPath();
    context.arc(marker.x, marker.y, 6, 0, Math.PI * 2);
    context.fillStyle = palette.ink;
    context.fill();
    context.beginPath();
    context.arc(marker.x, marker.y, 3.5, 0, Math.PI * 2);
    context.fillStyle = palette.landmark;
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
  const left =
    align === 'center' ? x - boxWidth / 2 : align === 'right' ? x - boxWidth : x;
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

function getLandmarkLabelCandidates(marker, normal) {
  if (!normal) {
    return [
      { x: marker.x, y: marker.y - 27, align: 'center' },
      { x: marker.x, y: marker.y - 42, align: 'center' },
      { x: marker.x + 10, y: marker.y - 10, align: 'left' },
      { x: marker.x - 10, y: marker.y - 10, align: 'right' },
      { x: marker.x + 10, y: marker.y + 10, align: 'left' },
      { x: marker.x - 10, y: marker.y + 10, align: 'right' },
      { x: marker.x, y: marker.y - 14, align: 'center' },
      { x: marker.x, y: marker.y + 14, align: 'center' },
    ];
  }

  const tangent = { x: -normal.y, y: normal.x };
  const offsets = [
    [13, 0],
    [18, 8],
    [18, -8],
    [24, 12],
    [24, -12],
    [-16, 0],
  ];

  return offsets.map(([normalDistance, tangentDistance]) => {
    const x = marker.x + normal.x * normalDistance + tangent.x * tangentDistance;
    const y = marker.y + normal.y * normalDistance + tangent.y * tangentDistance;
    return { x, y, align: x < marker.x ? 'right' : 'left' };
  });
}

function drawLandmarkLabels(context, labels, labelPositions, width, height, occupiedBoxes = [], draw = true, targets = null) {
  const fontSize = 12;
  context.font = `600 ${fontSize}px system-ui, sans-serif`;
  context.textBaseline = 'middle';

  const orderedLabels = [...labelPositions].sort(
    (first, second) => first.marker.y - second.marker.y || first.marker.x - second.marker.x,
  );
  for (const { landmark, marker, normal } of orderedLabels) {
    const text = landmark.name
      ? `${labels.landmarks[landmark.kind]} ${landmark.name}`
      : labels.landmarks[landmark.kind];
    const candidates = getLandmarkLabelCandidates(marker, normal);
    let selected = null;
    let bestScore = Infinity;

    for (const candidate of candidates) {
      const box = getTextBox(context, text, candidate.x, candidate.y, candidate.align, fontSize);
      const collisionCount = occupiedBoxes.filter((occupied) => overlaps(box, occupied)).length;
      const score =
        collisionCount * 1000 +
        (isInsideViewport(box, width, height) ? 0 : 100);
      if (score < bestScore) {
        selected = { ...candidate, box };
        bestScore = score;
      }
      if (score === 0) break;
    }

    if (draw) {
      context.textAlign = selected.align;
      const edgeX = Math.max(selected.box.left, Math.min(marker.x, selected.box.right));
      const edgeY = Math.max(selected.box.top, Math.min(marker.y, selected.box.bottom));
      if (Math.hypot(edgeX - marker.x, edgeY - marker.y) > 7) {
        strokeLine(context, marker, { x: edgeX, y: edgeY }, palette.ink, 1);
      }
      drawTextWithHalo(context, text, selected.x, selected.y);
      targets?.push({ text, box: selected.box, fontSize });
    }
    occupiedBoxes.push(selected.box);
  }
  return occupiedBoxes;
}

function chooseLabelPosition(segment, landmarks) {
  const occupied = landmarks
    .filter(
      ({ anchor }) =>
        anchor.type === 'segment' && anchor.segmentId === segment.id,
    )
    .map(({ anchor }) => anchor.position);

  if (occupied.length === 0) return 0.5;
  const candidates = [0.35, 0.65, 0.4, 0.6, 0.5];
  return candidates.reduce((best, candidate) => {
    const distance = Math.min(...occupied.map((position) => Math.abs(candidate - position)));
    const bestDistance = Math.min(...occupied.map((position) => Math.abs(best - position)));
    return distance > bestDistance ? candidate : best;
  });
}

function drawStreetLabels(context, town, labels, junctionsById, project, scale, draw = true, targets = null) {
  const labelBoxes = [];
  for (const street of town.streets) {
    const segments = town.segments
      .filter(({ streetId }) => streetId === street.id)
      .sort((first, second) => second.length - first.length || first.id.localeCompare(second.id));
    const segment = segments[0];
    const position = chooseLabelPosition(segment, town.landmarks);
    const from = junctionsById.get(segment.from);
    const to = junctionsById.get(segment.to);
    const worldPoint = {
      x: from.x + (to.x - from.x) * position,
      y: from.y + (to.y - from.y) * position,
    };
    const point = project(worldPoint);
    const projected = projectSegment(segment, junctionsById, project);
    const segmentLength = Math.hypot(
      projected.to.x - projected.from.x,
      projected.to.y - projected.from.y,
    );
    const text = labels.streets[street.id];
    let fontSize = Math.max(8, Math.min(13, scale * 0.62));
    context.font = `600 ${fontSize}px system-ui, sans-serif`;
    const availableWidth = Math.max(20, segmentLength - 14);
    const textWidth = context.measureText(text).width;
    if (textWidth > availableWidth) {
      fontSize = Math.max(7, fontSize * (availableWidth / textWidth));
      context.font = `600 ${fontSize}px system-ui, sans-serif`;
    }

    const rotation = from.x === to.x ? -Math.PI / 2 : 0;
    if (draw) {
      context.save();
      context.translate(point.x, point.y);
      if (rotation !== 0) context.rotate(rotation);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      drawTextWithHalo(context, text, 0, 0);
      context.restore();
    }

    const box = getTextBox(context, text, point.x, point.y, 'center', fontSize, rotation);
    labelBoxes.push(box);
    if (draw) targets?.push({ text, box, fontSize });
  }
  return labelBoxes;
}

function drawLandmarkIllustrations(context, town, labels, junctionsById, project, scale, positions, labelBoxes, width, height) {
  const roadHalfWidth = Math.max(11, scale * 0.68) / 2;
  const occupied = [
    ...labelBoxes,
    ...positions.map(({ marker }) => ({
      left: marker.x - 8, right: marker.x + 8, top: marker.y - 8, bottom: marker.y + 8,
    })),
    ...town.segments.map((segment) => {
      const { from, to } = projectSegment(segment, junctionsById, project);
      return {
        left: Math.min(from.x, to.x) - roadHalfWidth,
        right: Math.max(from.x, to.x) + roadHalfWidth,
        top: Math.min(from.y, to.y) - roadHalfWidth,
        bottom: Math.max(from.y, to.y) + roadHalfWidth,
      };
    }),
    ...town.river.slice(1).map((point, index) => {
      const from = project(town.river[index]);
      const to = project(point);
      return {
        left: Math.min(from.x, to.x) - 16, right: Math.max(from.x, to.x) + 16,
        top: Math.min(from.y, to.y) - 16, bottom: Math.max(from.y, to.y) + 16,
      };
    }),
  ];
  const directions = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const omitted = [];

  for (const { landmark, marker, normal } of positions) {
    const ordered = [...directions].sort((a, b) => normal
      ? (b[0] * normal.x + b[1] * normal.y) - (a[0] * normal.x + a[1] * normal.y)
      : 0);
    let selected = null;
    // Keep details visible at the Town's normal scale while avoiding the graph.
    for (const size of [112, 96, 80, 64, 54, 42, 32, 22]) {
      for (const distance of [72, 96, 120, 144, 168, 192]) {
        for (const [dx, dy] of ordered) {
          const center = { x: marker.x + dx * distance, y: marker.y + dy * distance };
          const box = {
            left: center.x - size / 2, right: center.x + size / 2,
            top: center.y - size / 2, bottom: center.y + size / 2,
          };
          if (isInsideViewport(box, width, height) && !occupied.some((other) => overlaps(box, other, 2))) {
            selected = { box, size };
            break;
          }
        }
        if (selected) break;
      }
      if (selected) break;
    }
    if (!selected) {
      omitted.push(landmark.id);
      continue;
    }
    const edge = {
      x: Math.max(selected.box.left, Math.min(marker.x, selected.box.right)),
      y: Math.max(selected.box.top, Math.min(marker.y, selected.box.bottom)),
    };
    strokeLine(context, marker, edge, '#85968B', 1);
    drawLandmarkArt(context, landmark.kind, selected.box.left, selected.box.top, selected.size, labels.signs);
    occupied.push(selected.box);
  }
  if (omitted.length) console.warn(`Not enough space to illustrate landmarks: ${omitted.join(', ')}.`);

  // Small, unlabelled foliage fills empty blocks without suggesting extra Landmarks.
  for (let y = 110, row = 0; y < height - 40; y += 150, row += 1) {
    for (let x = 70 + (row % 2) * 55; x < width - 40; x += 150) {
      const box = { left: x - 12, right: x + 12, top: y - 12, bottom: y + 16 };
      if (occupied.some((other) => overlaps(box, other, 8))) continue;
      strokeLine(context, { x, y: y + 1 }, { x, y: y + 12 }, '#8A745B', 2);
      context.beginPath();
      context.arc(x, y, 8, 0, Math.PI * 2);
      context.fillStyle = '#A8D49F';
      context.fill();
      context.beginPath();
      context.arc(x - 5, y + 2, 4, 0, Math.PI * 2);
      context.fillStyle = '#83B98B';
      context.fill();
    }
  }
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

function drawTaskOverlay(context, town, junctionsById, project, overlay, zoom, drawMarkers) {
  for (const [index, route] of (overlay.routes ?? []).entries()) {
    context.save();
    if (index === 1) context.setLineDash([8, 6]);
    for (const traversal of route) {
      const from = pointAtLocation({ type: 'segment', segmentId: traversal.segmentId, position: traversal.fromPosition }, town, junctionsById, project);
      const to = pointAtLocation({ type: 'segment', segmentId: traversal.segmentId, position: traversal.toPosition }, town, junctionsById, project);
      strokeLine(context, from, to, index === 0 ? '#255eaa' : '#a24d18', index === 0 ? 6 : 3);
    }
    context.restore();
  }
  if (!drawMarkers) return;
  const start = pointAtLocation(overlay.start, town, junctionsById, project);
  const destination = pointAtLocation(overlay.destination, town, junctionsById, project);
  for (const [point, color] of [[start, '#255eaa'], [destination, '#a24d18']]) {
    context.beginPath();
    context.arc(point.x, point.y, 9 / zoom, 0, Math.PI * 2);
    context.fillStyle = '#fff';
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 3 / zoom;
    context.stroke();
  }
  const vectors = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
  const [dx, dy] = vectors[overlay.heading];
  const tip = { x: start.x + dx * 23 / zoom, y: start.y + dy * 23 / zoom };
  strokeLine(context, start, tip, '#255eaa', 3 / zoom);
  strokeLine(context, tip, { x: tip.x - (dx * 7 + dy * 5) / zoom, y: tip.y - (dy * 7 - dx * 5) / zoom }, '#255eaa', 3 / zoom);
  strokeLine(context, tip, { x: tip.x - (dx * 7 - dy * 5) / zoom, y: tip.y - (dy * 7 + dx * 5) / zoom }, '#255eaa', 3 / zoom);
  context.beginPath();
  context.arc(destination.x, destination.y, 3 / zoom, 0, Math.PI * 2);
  context.fillStyle = '#a24d18';
  context.fill();
}

/** Render the Town and return label and task positions in layout coordinates. */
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
  const layoutWidth = layout?.width ?? width;
  const layoutHeight = layout?.height ?? height;
  const zoom = width / layoutWidth;
  context.setTransform(pixelRatio * zoom, 0, 0, pixelRatio * zoom, 0, 0);
  context.fillStyle = palette.paper;
  context.fillRect(0, 0, layoutWidth, layoutHeight);

  const { project, scale } = getMapProjection(town, layoutWidth, layoutHeight);
  const junctionsById = getJunctionsById(town);

  drawRiver(context, town, project, scale);
  drawStreets(context, town, junctionsById, project, scale);
  drawBridges(context, town, junctionsById, project, scale);
  drawJunctions(context, town, project);
  const landmarkLabels = drawLandmarks(context, town, junctionsById, project);
  const streetLabelBoxes = drawStreetLabels(context, town, labels, junctionsById, project, scale, false);
  const labelBoxes = drawLandmarkLabels(context, labels, landmarkLabels, layoutWidth, layoutHeight, [...streetLabelBoxes], false);
  drawLandmarkIllustrations(context, town, labels, junctionsById, project, scale, landmarkLabels, labelBoxes, layoutWidth, layoutHeight);
  const targets = [];
  drawStreetLabels(context, town, labels, junctionsById, project, scale, true, targets);
  drawLandmarkLabels(context, labels, landmarkLabels, layoutWidth, layoutHeight, [...streetLabelBoxes], true, targets);
  if (overlay) drawTaskOverlay(context, town, junctionsById, project, overlay, zoom, drawMarkers);
  return {
    labels: targets,
    start: overlay ? pointAtLocation(overlay.start, town, junctionsById, project) : null,
    destination: overlay ? pointAtLocation(overlay.destination, town, junctionsById, project) : null,
    heading: overlay?.heading ?? null,
  };
}
