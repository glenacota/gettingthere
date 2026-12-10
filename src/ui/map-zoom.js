// This layout gives all Riverside landmarks room for recognizable illustrations.
export const MAP_LAYOUT = Object.freeze({ width: 2800, height: 1500 });

const EVENTS = Object.freeze({
  CLICK: 'click', WHEEL: 'wheel', SCROLL: 'scroll', POINTER_DOWN: 'pointerdown',
  POINTER_MOVE: 'pointermove', POINTER_UP: 'pointerup', POINTER_CANCEL: 'pointercancel',
  POINTER_ENTER: 'pointerenter', POINTER_LEAVE: 'pointerleave', FOCUS: 'focus',
  BLUR: 'blur', DOUBLE_CLICK: 'dblclick', KEY_DOWN: 'keydown',
});
const HEADING_ROTATION = Object.freeze({ north: 0, east: 90, south: 180, west: 270 });
// Leave space for the task markers without requiring a full-Town overview.
const TASK_PADDING = 50;
// Below this rendered size, expose a readable caption and larger hit target.
const CAPTION_THRESHOLD = 13;
const MIN_TARGET_SIZE = 20;
// Match the existing zoom range while keeping wheel gestures gradual.
const ZOOM_STEP = 1.25;
const MAX_ZOOM = 1.5;
const WHEEL_ZOOM_RATE = 0.002;
// Allow ordinary double taps without treating a drag as a tap.
const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_DISTANCE = 30;
const DRAG_DISTANCE = 5;
const EDGE_MARGIN = 30;
const EDGE_GAP = 4;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Mount map navigation and return methods for updating and framing a task. */
export function mountMapZoom(canvas, region, { zoomIn, zoomOut, reset }, {
  content = canvas,
  shell = null,
  labelLayer = null,
  caption = null,
  startEdge = null,
  destinationEdge = null,
  startMarker = null,
  destinationMarker = null,
  ResizeObserverImplementation = globalThis.ResizeObserver,
} = {}) {
  let zoom = 1;
  let geometry = null;
  let targets = [];
  let activeTarget = null;
  let gesture = null;
  let lastTap = null;
  let lastTouchZoom = -Infinity;
  const pointers = new Map();
  const mapPadding = content === canvas ? 0 : TASK_PADDING;

  function minimumZoom() {
    if (!region.clientWidth || !region.clientHeight) return 1;
    return Math.min(
      1,
      Math.max(1, region.clientWidth - 2 * mapPadding) / MAP_LAYOUT.width,
      Math.max(1, region.clientHeight - 2 * mapPadding) / MAP_LAYOUT.height,
    );
  }

  function hideCaption() {
    if (activeTarget) activeTarget.removeAttribute('aria-describedby');
    activeTarget = null;
    if (caption) caption.hidden = true;
  }

  function showCaption(target) {
    if (!caption || !shell || Number(target.dataset.fontSize) * zoom >= CAPTION_THRESHOLD) {
      hideCaption();
      return;
    }
    if (activeTarget && activeTarget !== target) activeTarget.removeAttribute('aria-describedby');
    activeTarget = target;
    target.setAttribute('aria-describedby', caption.id);
    caption.textContent = target.getAttribute('aria-label');
    caption.hidden = false;
    const targetRect = target.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    const left = targetRect.left - shellRect.left;
    const top = targetRect.top - shellRect.top;
    caption.style.left = `${Math.max(0, Math.min(shell.clientWidth - caption.offsetWidth, left))}px`;
    caption.style.top = `${Math.max(0, Math.min(shell.clientHeight - caption.offsetHeight, top - caption.offsetHeight))}px`;
  }

  function createTargets(labels) {
    labelLayer.replaceChildren();
    targets = labels.map(({ text, fontSize }) => {
      const target = document.createElement('button');
      target.type = 'button';
      target.className = 'map-label-target';
      target.setAttribute('aria-label', text);
      target.dataset.fontSize = String(fontSize);
      target.addEventListener(EVENTS.POINTER_ENTER, (event) => {
        if (event.pointerType === 'mouse') showCaption(target);
      });
      target.addEventListener(EVENTS.POINTER_LEAVE, (event) => {
        if (event.pointerType === 'mouse' && event.relatedTarget !== caption && document.activeElement !== target) hideCaption();
      });
      target.addEventListener(EVENTS.FOCUS, () => showCaption(target));
      target.addEventListener(EVENTS.BLUR, hideCaption);
      target.addEventListener(EVENTS.CLICK, () => showCaption(target));
      labelLayer.append(target);
      return target;
    });
  }

  function positionTargets() {
    if (!labelLayer || !geometry) return;
    geometry.labels.forEach(({ box, fontSize }, index) => {
      const target = targets[index];
      const width = Math.max(MIN_TARGET_SIZE, (box.right - box.left) * zoom);
      const height = Math.max(MIN_TARGET_SIZE, (box.bottom - box.top) * zoom);
      target.dataset.fontSize = String(fontSize);
      target.style.left = `${(box.left + box.right) * zoom / 2 - width / 2}px`;
      target.style.top = `${(box.top + box.bottom) * zoom / 2 - height / 2}px`;
      target.style.width = `${width}px`;
      target.style.height = `${height}px`;
      target.hidden = fontSize * zoom >= CAPTION_THRESHOLD;
    });
    if (activeTarget) {
      if (activeTarget.hidden) hideCaption();
      else showCaption(activeTarget);
    }
  }

  function positionEdge(button, point) {
    if (!button || !point || !shell) return;
    const x = mapPadding + point.x * zoom - region.scrollLeft;
    const y = mapPadding + point.y * zoom - region.scrollTop;
    const width = region.clientWidth;
    const height = region.clientHeight;
    const margin = EDGE_MARGIN;
    button.hidden = x >= margin && x <= width - margin && y >= margin && y <= height - margin;
    if (button.hidden) return;
    const dx = x - width / 2;
    const dy = y - height / 2;
    const factor = Math.min(
      (width / 2 - margin) / Math.max(Math.abs(dx), 0.001),
      (height / 2 - margin) / Math.max(Math.abs(dy), 0.001),
      1,
    );
    const direction = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? '◀' : '▶') : (dy < 0 ? '▲' : '▼');
    button.textContent = `${direction} ${button.dataset.label}`;
    button.style.left = `${Math.max(0, Math.min(width - button.offsetWidth, width / 2 + dx * factor - button.offsetWidth / 2))}px`;
    button.style.top = `${Math.max(0, Math.min(height - button.offsetHeight, height / 2 + dy * factor - button.offsetHeight / 2))}px`;
  }

  function updateEdges() {
    if (!geometry) return;
    positionEdge(startEdge, geometry.start);
    positionEdge(destinationEdge, geometry.destination);
    if (startEdge && destinationEdge && !startEdge.hidden && !destinationEdge.hidden) {
      const start = startEdge.getBoundingClientRect();
      const destination = destinationEdge.getBoundingClientRect();
      if (start.left < destination.right && start.right > destination.left &&
          start.top < destination.bottom && start.bottom > destination.top) {
        const top = parseFloat(destinationEdge.style.top);
        const below = top + startEdge.offsetHeight + EDGE_GAP;
        destinationEdge.style.top = `${below + destinationEdge.offsetHeight <= region.clientHeight
          ? below : Math.max(0, top - destinationEdge.offsetHeight - EDGE_GAP)}px`;
      }
    }
    if (activeTarget) showCaption(activeTarget);
  }

  function positionMarkers() {
    for (const [marker, point] of [[startMarker, geometry?.start], [destinationMarker, geometry?.destination]]) {
      if (!marker) continue;
      marker.toggleAttribute('hidden', !point);
      if (!point) continue;
      marker.style.left = `${mapPadding + point.x * zoom}px`;
      marker.style.top = `${mapPadding + point.y * zoom}px`;
    }
    if (startMarker && geometry?.heading) {
      startMarker.style.transform = `translate(-50%, -50%) rotate(${HEADING_ROTATION[geometry.heading]}deg)`;
    }
  }

  function setZoom(requested, x = region.clientWidth / 2, y = region.clientHeight / 2) {
    const next = Math.max(minimumZoom(), Math.min(MAX_ZOOM, requested));
    const mapX = (region.scrollLeft + x - mapPadding) / zoom;
    const mapY = (region.scrollTop + y - mapPadding) / zoom;
    zoom = next;
    canvas.style.width = `${MAP_LAYOUT.width * zoom}px`;
    canvas.style.height = `${MAP_LAYOUT.height * zoom}px`;
    if (content !== canvas) {
      content.style.width = `${MAP_LAYOUT.width * zoom + 2 * mapPadding}px`;
      content.style.height = `${MAP_LAYOUT.height * zoom + 2 * mapPadding}px`;
    }
    region.scrollLeft = mapPadding + mapX * zoom - x;
    region.scrollTop = mapPadding + mapY * zoom - y;
    zoomIn.disabled = zoom >= MAX_ZOOM;
    zoomOut.disabled = zoom <= minimumZoom();
    positionTargets();
    positionMarkers();
    updateEdges();
  }

  function fitTask() {
    if (!geometry?.start || !geometry?.destination) return;
    const { start, destination } = geometry;
    const width = Math.max(1, region.clientWidth - TASK_PADDING * 2);
    const height = Math.max(1, region.clientHeight - TASK_PADDING * 2);
    const next = Math.min(
      MAX_ZOOM,
      width / Math.max(1, Math.abs(start.x - destination.x)),
      height / Math.max(1, Math.abs(start.y - destination.y)),
    );
    setZoom(next);
    region.scrollLeft = mapPadding + (start.x + destination.x) * zoom / 2 - region.clientWidth / 2;
    region.scrollTop = mapPadding + (start.y + destination.y) * zoom / 2 - region.clientHeight / 2;
    hideCaption();
    updateEdges();
  }

  function centerOn(point) {
    if (!point) return;
    region.scrollLeft = mapPadding + point.x * zoom - region.clientWidth / 2;
    region.scrollTop = mapPadding + point.y * zoom - region.clientHeight / 2;
    updateEdges();
  }

  function localPoint(event) {
    const rect = region.getBoundingClientRect();
    return { x: event.clientX - rect.left - region.clientLeft, y: event.clientY - rect.top - region.clientTop };
  }

  const onZoomIn = () => setZoom(zoom * ZOOM_STEP);
  const onZoomOut = () => setZoom(zoom / ZOOM_STEP);
  const onWheel = (event) => {
    event.preventDefault();
    const point = localPoint(event);
    setZoom(zoom * Math.exp(-event.deltaY * WHEEL_ZOOM_RATE), point.x, point.y);
  };
  const onDoubleClick = (event) => {
    if (event.target.closest('.map-label-target') || performance.now() - lastTouchZoom < 500) return;
    const point = localPoint(event);
    setZoom(zoom * ZOOM_STEP, point.x, point.y);
  };
  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!event.target.closest('.map-label-target')) hideCaption();
    event.target.setPointerCapture(event.pointerId);
    const point = localPoint(event);
    pointers.set(event.pointerId, point);
    if (pointers.size === 1) {
      gesture = { start: point, moved: false };
    } else if (pointers.size === 2) {
      lastTap = null;
      const [a, b] = [...pointers.values()];
      gesture = { center: midpoint(a, b), distance: distance(a, b), moved: true };
    }
  };
  const onPointerMove = (event) => {
    if (!pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    const point = localPoint(event);
    pointers.set(event.pointerId, point);
    if (pointers.size === 1) {
      if (!gesture.moved && distance(point, gesture.start) <= DRAG_DISTANCE) return;
      const from = gesture.moved ? previous : gesture.start;
      if (!gesture.moved) {
        gesture.moved = true;
        lastTap = null;
        region.setPointerCapture(event.pointerId);
        region.classList.add('dragging');
        hideCaption();
      }
      region.scrollLeft -= point.x - from.x;
      region.scrollTop -= point.y - from.y;
      updateEdges();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const center = midpoint(a, b);
      const span = distance(a, b);
      region.scrollLeft -= center.x - gesture.center.x;
      region.scrollTop -= center.y - gesture.center.y;
      setZoom(zoom * span / Math.max(gesture.distance, 1), center.x, center.y);
      gesture = { center, distance: span, moved: true };
    }
  };
  const onPointerEnd = (event) => {
    if (!pointers.has(event.pointerId)) return;
    const point = pointers.get(event.pointerId);
    if (event.type === EVENTS.POINTER_UP && event.pointerType === 'touch' &&
        pointers.size === 1 && !gesture.moved) {
      const now = performance.now();
      if (lastTap && now - lastTap.time < DOUBLE_TAP_MS && distance(point, lastTap.point) < DOUBLE_TAP_DISTANCE) {
        setZoom(zoom * ZOOM_STEP, point.x, point.y);
        lastTouchZoom = now;
        lastTap = null;
      } else {
        lastTap = { time: now, point };
      }
    }
    pointers.delete(event.pointerId);
    if (pointers.size === 1) gesture = { start: [...pointers.values()][0], moved: true };
    if (!pointers.size) {
      gesture = null;
      region.classList.remove('dragging');
    }
  };
  const onStartEdge = () => { centerOn(geometry?.start); region.focus(); };
  const onDestinationEdge = () => { centerOn(geometry?.destination); region.focus(); };
  const onCaptionLeave = (event) => {
    if (event.relatedTarget !== activeTarget && document.activeElement !== activeTarget) hideCaption();
  };
  const onKeyDown = (event) => {
    if (event.key === 'Escape' && activeTarget) {
      hideCaption();
      event.preventDefault();
    }
  };

  zoomIn.addEventListener(EVENTS.CLICK, onZoomIn);
  zoomOut.addEventListener(EVENTS.CLICK, onZoomOut);
  reset.addEventListener(EVENTS.CLICK, fitTask);
  region.addEventListener(EVENTS.WHEEL, onWheel, { passive: false });
  region.addEventListener(EVENTS.DOUBLE_CLICK, onDoubleClick);
  region.addEventListener(EVENTS.POINTER_DOWN, onPointerDown);
  region.addEventListener(EVENTS.POINTER_MOVE, onPointerMove);
  region.addEventListener(EVENTS.POINTER_UP, onPointerEnd);
  region.addEventListener(EVENTS.POINTER_CANCEL, onPointerEnd);
  region.addEventListener(EVENTS.SCROLL, updateEdges);
  region.addEventListener(EVENTS.KEY_DOWN, onKeyDown);
  startEdge?.addEventListener(EVENTS.CLICK, onStartEdge);
  destinationEdge?.addEventListener(EVENTS.CLICK, onDestinationEdge);
  caption?.addEventListener(EVENTS.POINTER_LEAVE, onCaptionLeave);
  setZoom(1);
  const observer = ResizeObserverImplementation
    ? new ResizeObserverImplementation(() => setZoom(zoom))
    : null;
  observer?.observe(region);

  return {
    setGeometry(next) {
      geometry = next;
      if (labelLayer && (targets.length !== next.labels.length ||
          targets.some((target, index) => target.getAttribute('aria-label') !== next.labels[index].text))) {
        hideCaption();
        createTargets(next.labels);
      }
      positionTargets();
      positionMarkers();
      updateEdges();
    },
    fitTask,
    destroy() {
      zoomIn.removeEventListener(EVENTS.CLICK, onZoomIn);
      zoomOut.removeEventListener(EVENTS.CLICK, onZoomOut);
      reset.removeEventListener(EVENTS.CLICK, fitTask);
      region.removeEventListener(EVENTS.WHEEL, onWheel);
      region.removeEventListener(EVENTS.DOUBLE_CLICK, onDoubleClick);
      region.removeEventListener(EVENTS.POINTER_DOWN, onPointerDown);
      region.removeEventListener(EVENTS.POINTER_MOVE, onPointerMove);
      region.removeEventListener(EVENTS.POINTER_UP, onPointerEnd);
      region.removeEventListener(EVENTS.POINTER_CANCEL, onPointerEnd);
      region.removeEventListener(EVENTS.SCROLL, updateEdges);
      region.removeEventListener(EVENTS.KEY_DOWN, onKeyDown);
      startEdge?.removeEventListener(EVENTS.CLICK, onStartEdge);
      destinationEdge?.removeEventListener(EVENTS.CLICK, onDestinationEdge);
      caption?.removeEventListener(EVENTS.POINTER_LEAVE, onCaptionLeave);
      observer?.disconnect();
      hideCaption();
      labelLayer?.replaceChildren();
    },
  };
}
