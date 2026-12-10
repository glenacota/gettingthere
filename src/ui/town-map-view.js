import { renderTownMap } from '../render/town-canvas.js';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function getDisplayLabel(labels, collection, key) {
  const label = labels?.[collection]?.[key];
  if (typeof label !== 'string' || label.trim() === '') {
    const error = new TypeError(`Missing ${collection} display label for "${key}".`);
    error.code = 'MISSING_MAP_LABELS';
    throw error;
  }
  return label;
}

export function getAccessibleMapDescription(town, labels) {
  if (!isRecord(town) || typeof town.name !== 'string' || town.name.trim() === '') {
    throw new TypeError('Town must have a display name for its accessible map description.');
  }

  const streetNames = town.streets
    .map(({ id }) => getDisplayLabel(labels, 'streets', id))
    .join(', ');
  const landmarkNames = town.landmarks
    .map((landmark) => {
      const kind = getDisplayLabel(labels, 'landmarks', landmark.kind);
      return landmark.name ? `${kind} ${landmark.name}` : kind;
    })
    .join(', ');
  const bridgeCount = town.segments.filter(({ kind }) => kind === 'bridge').length;
  const bridgeDescription =
    bridgeCount === 1
      ? 'One bridge crosses the river.'
      : `${bridgeCount} bridges cross the river.`;

  return `${town.name} map. North is at the top. A river runs through the town. ${bridgeDescription} Streets: ${streetNames}. Destinations: ${landmarkNames}.`;
}

export function mountTownMap(
  canvas,
  description,
  town,
  labels,
  {
    ResizeObserverImplementation = globalThis.ResizeObserver,
    getPixelRatio = () => globalThis.devicePixelRatio || 1,
    overlay = null,
    layout = null,
    drawMarkers = true,
    onRender = null,
  } = {},
) {
  if (!canvas || typeof canvas.getBoundingClientRect !== 'function') {
    throw new TypeError('A measurable Canvas element is required.');
  }
  if (!description || !('textContent' in description)) {
    throw new TypeError('An element is required for the accessible map description.');
  }
  if (typeof ResizeObserverImplementation !== 'function') {
    throw new Error('ResizeObserver is required to keep the Town map responsive.');
  }

  description.textContent = getAccessibleMapDescription(town, labels);

  const render = () => {
    const { width, height } = canvas.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;

    const geometry = renderTownMap(canvas, town, labels, {
      width,
      height,
      // Avoid oversized Canvas allocations on high-density mobile screens.
      pixelRatio: Math.min(getPixelRatio(), Math.sqrt(16000000 / (width * height))),
      overlay,
      layout,
      drawMarkers,
    });
    onRender?.(geometry);
  };

  render();
  const observer = new ResizeObserverImplementation(render);
  observer.observe(canvas);
  return () => observer.disconnect();
}
