import { renderTownMap } from '../render/town-canvas.js';

// Safari documents a 16,777,216 px canvas limit, so stay just under it. Kept at
// 16M until a device pass can compare 8M for memory and sharpness.
const MAX_CANVAS_PIXELS = 16000000;
// Above 2.5x the eye can't tell on a map this stylised, and the bitmap cost
// grows with the square of the ratio.
const MAX_PIXEL_RATIO = 2.5;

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
    zoomActivity = null,
    requestFrame = (callback) => globalThis.requestAnimationFrame(callback),
    cancelFrame = (id) => globalThis.cancelAnimationFrame(id),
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
      pixelRatio: Math.min(getPixelRatio(), MAX_PIXEL_RATIO, Math.sqrt(MAX_CANVAS_PIXELS / (width * height))),
      overlay,
      layout,
      drawMarkers,
    });
    onRender?.(geometry);
  };

  // One render per frame at most: several size changes in a frame collapse.
  let frame = null;
  let renderAfterZoom = false;
  const scheduleRender = () => {
    if (frame !== null) return;
    frame = requestFrame(() => {
      frame = null;
      if (zoomActivity?.isZooming?.()) {
        renderAfterZoom = true;
        return;
      }
      render();
    });
  };
  const handleResize = () => {
    // During a pinch the canvas is stretched by CSS; redrawing every step is
    // what made zooming expensive, so wait for the gesture to settle.
    if (zoomActivity?.isZooming?.()) {
      renderAfterZoom = true;
      return;
    }
    scheduleRender();
  };
  const unsubscribeSettle = zoomActivity?.onZoomSettled?.(() => {
    if (!renderAfterZoom) return;
    renderAfterZoom = false;
    scheduleRender();
  }) ?? null;

  render();
  const observer = new ResizeObserverImplementation(handleResize);
  observer.observe(canvas);
  return () => {
    observer.disconnect();
    unsubscribeSettle?.();
    if (frame !== null) cancelFrame(frame);
  };
}
