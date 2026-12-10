// This layout gives all Riverside landmarks room for recognizable illustrations.
export const MAP_LAYOUT = Object.freeze({ width: 2800, height: 1500 });

const EVENTS = Object.freeze({ CLICK: 'click' });
// A 25% step gives useful control without requiring many button presses.
const ZOOM_STEP = 1.25;
// Limit the backing canvas size while still allowing inspection of artwork.
const MAX_ZOOM = 1.5;

/** Mount zoom buttons while keeping the current viewport center in place. */
export function mountMapZoom(canvas, region, { zoomIn, zoomOut, reset }, {
  ResizeObserverImplementation = globalThis.ResizeObserver,
} = {}) {
  let zoom = 1;

  function minimumZoom() {
    if (!region.clientWidth || !region.clientHeight) return 1;
    return Math.min(1, region.clientWidth / MAP_LAYOUT.width, region.clientHeight / MAP_LAYOUT.height);
  }

  function setZoom(requested) {
    const next = Math.max(minimumZoom(), Math.min(MAX_ZOOM, requested));
    const centerX = (region.scrollLeft + region.clientWidth / 2) / (MAP_LAYOUT.width * zoom);
    const centerY = (region.scrollTop + region.clientHeight / 2) / (MAP_LAYOUT.height * zoom);
    zoom = next;
    canvas.style.width = `${MAP_LAYOUT.width * zoom}px`;
    canvas.style.height = `${MAP_LAYOUT.height * zoom}px`;
    region.scrollLeft = centerX * MAP_LAYOUT.width * zoom - region.clientWidth / 2;
    region.scrollTop = centerY * MAP_LAYOUT.height * zoom - region.clientHeight / 2;
    zoomIn.disabled = zoom >= MAX_ZOOM;
    zoomOut.disabled = zoom <= minimumZoom();
    reset.disabled = zoom === 1;
  }

  const onZoomIn = () => setZoom(zoom * ZOOM_STEP);
  const onZoomOut = () => setZoom(zoom / ZOOM_STEP);
  const onReset = () => setZoom(1);
  zoomIn.addEventListener(EVENTS.CLICK, onZoomIn);
  zoomOut.addEventListener(EVENTS.CLICK, onZoomOut);
  reset.addEventListener(EVENTS.CLICK, onReset);
  setZoom(1);
  region.scrollLeft = (MAP_LAYOUT.width - region.clientWidth) / 2;
  region.scrollTop = (MAP_LAYOUT.height - region.clientHeight) / 2;
  const observer = ResizeObserverImplementation
    ? new ResizeObserverImplementation(() => setZoom(zoom))
    : null;
  observer?.observe(region);

  return () => {
    zoomIn.removeEventListener(EVENTS.CLICK, onZoomIn);
    zoomOut.removeEventListener(EVENTS.CLICK, onZoomOut);
    reset.removeEventListener(EVENTS.CLICK, onReset);
    observer?.disconnect();
  };
}
