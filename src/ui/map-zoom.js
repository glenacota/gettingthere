import { drawLandmarkArt } from '../render/landmark-art.js';

// This layout gives all Riverside landmarks room for recognizable illustrations.
export const MAP_LAYOUT = Object.freeze({ width: 2400, height: 2400 });

const EVENTS = Object.freeze({
  CLICK: 'click', WHEEL: 'wheel', SCROLL: 'scroll', POINTER_DOWN: 'pointerdown',
  POINTER_MOVE: 'pointermove', POINTER_UP: 'pointerup', POINTER_CANCEL: 'pointercancel',
  POINTER_ENTER: 'pointerenter', POINTER_LEAVE: 'pointerleave', FOCUS: 'focus',
  BLUR: 'blur', DOUBLE_CLICK: 'dblclick', KEY_DOWN: 'keydown',
});
const HEADING_ROTATION = Object.freeze({ north: 0, east: 90, south: 180, west: 270 });
// Leave space for the task markers without requiring a full-Town overview.
const TASK_PADDING = 50;
// On a short region, 50 px each side would leave no map; 12% of the shorter
// side keeps markers off the edge without eating the region.
const TASK_PADDING_RATIO = 0.12;
// Below this rendered size, expose a readable caption and larger hit target.
const CAPTION_THRESHOLD = 13;
const MIN_TARGET_SIZE = 20;
// A finger needs 44 px. Only used at or above the legibility floor: below it
// the landmark targets would overlap so much that they cover each other.
const MIN_TOUCH_TARGET_SIZE = 44;
// Keep touch highlights long enough to identify a landmark without making them permanent.
const TOUCH_HIGHLIGHT_MS = 4000;
// Match the existing zoom range while keeping wheel gestures gradual.
const ZOOM_STEP = 1.25;
const MAX_ZOOM = 1.5;
// A pinch pauses between moves; 150 ms is long enough to treat the pause as
// the end of the gesture and short enough that the sharp redraw feels immediate.
const ZOOM_SETTLE_MS = 150;
// A landmark illustration stays recognizable at 24 px wide. The fit floor
// keeps the median landmark from shrinking below that on a small map.
const TARGET_LANDMARK_PX = 24;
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

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Mount map navigation and return methods for updating and framing a task. */
export function mountMapZoom(canvas, region, { zoomIn, zoomOut, reset }, {
  content = canvas,
  riverExtension = null,
  shell = null,
  labelLayer = null,
  caption = null,
  startEdge = null,
  destinationEdge = null,
  startMarker = null,
  destinationMarker = null,
  signs = {},
  ResizeObserverImplementation = globalThis.ResizeObserver,
  matchMedia = globalThis.matchMedia,
} = {}) {
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;
  let geometry = null;
  let targets = [];
  let activeTarget = null;
  let hoveredTarget = null;
  let focusedTarget = null;
  let touchedTarget = null;
  let touchTimer = null;
  let gesture = null;
  let lastTap = null;
  let lastTouchZoom = -Infinity;
  let zoomSettling = false;
  let zoomSettleTimer = null;
  const zoomSettleListeners = new Set();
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

  function updateHighlights() {
    for (const target of targets) {
      if (target.dataset.landmarkId) {
        target.classList.toggle('is-highlighted',
          target === hoveredTarget || target === focusedTarget || target === touchedTarget);
      }
    }
  }

  function selectTouchTarget(target) {
    clearTimeout(touchTimer);
    touchedTarget = target;
    updateHighlights();
    showCaption(target);
    touchTimer = setTimeout(() => {
      touchedTarget = null;
      touchTimer = null;
      updateHighlights();
    }, TOUCH_HIGHLIGHT_MS);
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
    const maxLeft = Math.max(0, shell.clientWidth - caption.offsetWidth);
    const maxTop = Math.max(0, shell.clientHeight - caption.offsetHeight);
    let left = Math.max(0, Math.min(maxLeft, targetRect.left - shellRect.left));
    let top = Math.max(0, Math.min(maxTop, targetRect.top - shellRect.top - caption.offsetHeight));
    if (target.dataset.landmarkId) {
      const marker = target.children[2].getBoundingClientRect();
      // Leave room for the marker's white and black outline.
      const gap = 7;
      const markerLeft = marker.left - shellRect.left - gap;
      const markerRight = marker.right - shellRect.left + gap;
      const markerTop = marker.top - shellRect.top - gap;
      const markerBottom = marker.bottom - shellRect.top + gap;
      const overlapsMarker = (x, y) => x < markerRight && x + caption.offsetWidth > markerLeft &&
        y < markerBottom && y + caption.offsetHeight > markerTop;
      if (overlapsMarker(left, top)) {
        const candidates = [
          [markerRight, top],
          [markerLeft - caption.offsetWidth, top],
          [left, markerTop - caption.offsetHeight],
          [left, markerBottom],
        ];
        const position = candidates.find(([x, y]) =>
          x >= 0 && x <= maxLeft && y >= 0 && y <= maxTop && !overlapsMarker(x, y));
        if (position) [left, top] = position;
      }
    }
    caption.style.left = `${left}px`;
    caption.style.top = `${top}px`;
  }

  function createTargets(labels) {
    labelLayer.replaceChildren();
    targets = labels.map(({ text, fontSize, landmark }) => {
      const target = document.createElement('button');
      target.type = 'button';
      target.className = 'map-label-target';
      target.setAttribute('aria-label', text);
      target.dataset.fontSize = String(fontSize);
      if (landmark) {
        target.classList.add('map-landmark-target');
        target.dataset.landmarkId = landmark.id;
        const highlight = document.createElement('canvas');
        highlight.className = 'map-landmark-highlight';
        const size = landmark.box.right - landmark.box.left;
        highlight.width = Math.ceil(size * 2);
        highlight.height = Math.ceil(size * 2);
        const context = highlight.getContext('2d');
        if (!context) throw new Error('Unable to render a landmark highlight.');
        context.scale(2, 2);
        drawLandmarkArt(context, landmark.kind, 0, 0, size, signs);
        target.append(highlight);
        const labelHighlight = document.createElement('span');
        labelHighlight.className = 'map-landmark-label-highlight';
        labelHighlight.textContent = text;
        labelHighlight.setAttribute('aria-hidden', 'true');
        target.append(labelHighlight);
        const markerHighlight = document.createElement('span');
        markerHighlight.className = 'map-landmark-marker-highlight';
        markerHighlight.setAttribute('aria-hidden', 'true');
        target.append(markerHighlight);
      }
      target.addEventListener(EVENTS.POINTER_ENTER, (event) => {
        if (event.pointerType !== 'mouse') return;
        if (landmark) {
          hoveredTarget = target;
          updateHighlights();
        }
        showCaption(target);
      });
      target.addEventListener(EVENTS.POINTER_LEAVE, (event) => {
        if (event.pointerType !== 'mouse') return;
        if (hoveredTarget === target) {
          hoveredTarget = null;
          updateHighlights();
        }
        if (event.relatedTarget !== caption &&
            (landmark ? focusedTarget !== target : document.activeElement !== target)) hideCaption();
      });
      target.addEventListener(EVENTS.FOCUS, () => {
        if (landmark) {
          if (!target.matches(':focus-visible')) return;
          focusedTarget = target;
          updateHighlights();
        }
        showCaption(target);
      });
      target.addEventListener(EVENTS.BLUR, () => {
        if (focusedTarget === target) {
          focusedTarget = null;
          updateHighlights();
        }
        hideCaption();
      });
      if (!landmark) target.addEventListener(EVENTS.CLICK, () => showCaption(target));
      labelLayer.append(target);
      return target;
    });
  }

  function positionTargets() {
    if (!labelLayer || !geometry) return;
    const minimumSize = targetMinimumSize();
    geometry.labels.forEach(({ box, fontSize, landmark }, index) => {
      const target = targets[index];
      const bounds = landmark ? {
        left: Math.min(box.left, landmark.box.left),
        right: Math.max(box.right, landmark.box.right),
        top: landmark.box.top,
        bottom: box.bottom,
      } : box;
      const width = Math.max(minimumSize, (bounds.right - bounds.left) * zoom);
      const height = Math.max(minimumSize, (bounds.bottom - bounds.top) * zoom);
      target.dataset.fontSize = String(fontSize);
      const left = offsetX + (bounds.left + bounds.right) * zoom / 2 - width / 2;
      const top = offsetY + (bounds.top + bounds.bottom) * zoom / 2 - height / 2;
      target.style.left = `${left}px`;
      target.style.top = `${top}px`;
      target.style.width = `${width}px`;
      target.style.height = `${height}px`;
      target.hidden = !landmark && fontSize * zoom >= CAPTION_THRESHOLD;
      if (landmark) {
        const [highlight, labelHighlight, markerHighlight] = target.children;
        highlight.style.left = `${landmark.box.left * zoom - left}px`;
        highlight.style.top = `${landmark.box.top * zoom - top}px`;
        highlight.style.width = `${(landmark.box.right - landmark.box.left) * zoom}px`;
        highlight.style.height = `${(landmark.box.bottom - landmark.box.top) * zoom}px`;
        labelHighlight.style.left = `${box.left * zoom - left}px`;
        labelHighlight.style.top = `${box.top * zoom - top}px`;
        labelHighlight.style.width = `${(box.right - box.left) * zoom}px`;
        labelHighlight.style.height = `${(box.bottom - box.top) * zoom}px`;
        labelHighlight.style.fontSize = `${fontSize * zoom}px`;
        markerHighlight.style.left = `${(landmark.marker.x - 6) * zoom - left}px`;
        markerHighlight.style.top = `${(landmark.marker.y - 6) * zoom - top}px`;
        markerHighlight.style.width = `${12 * zoom}px`;
        markerHighlight.style.height = `${12 * zoom}px`;
        markerHighlight.style.borderWidth = `${2.5 * zoom}px`;
      }
    });
    if (activeTarget) {
      if (activeTarget.hidden) hideCaption();
      else showCaption(activeTarget);
    }
  }

  // Overlapping 44 px targets stack in DOM order; the landmark closest to the
  // tap point is the one the player meant.
  function landmarkTargetAt(point) {
    const x = point.x + region.scrollLeft;
    const y = point.y + region.scrollTop;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const target of targets) {
      if (!target.dataset.landmarkId || target.hidden) continue;
      const left = parseFloat(target.style.left);
      const top = parseFloat(target.style.top);
      const width = parseFloat(target.style.width);
      const height = parseFloat(target.style.height);
      if (![left, top, width, height].every(Number.isFinite)) continue;
      if (x < left || x > left + width || y < top || y > top + height) continue;
      const targetDistance = Math.hypot(x - (left + width / 2), y - (top + height / 2));
      if (targetDistance < nearestDistance) {
        nearestDistance = targetDistance;
        nearest = target;
      }
    }
    return nearest;
  }

  function positionEdge(button, point) {
    if (!button || !point || !shell) return;
    const x = offsetX + mapPadding + point.x * zoom - region.scrollLeft;
    const y = offsetY + mapPadding + point.y * zoom - region.scrollTop;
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
      marker.style.left = `${offsetX + mapPadding + point.x * zoom}px`;
      marker.style.top = `${offsetY + mapPadding + point.y * zoom}px`;
    }
    if (startMarker && geometry?.heading) {
      startMarker.style.transform = `translate(-50%, -50%) rotate(${HEADING_ROTATION[geometry.heading]}deg)`;
    }
  }

  function positionRiverExtension() {
    if (!riverExtension || !geometry?.river) return;
    const { river } = geometry;
    const width = Math.max(region.clientWidth, MAP_LAYOUT.width * zoom + 2 * mapPadding);
    const height = Math.max(region.clientHeight, MAP_LAYOUT.height * zoom + 2 * mapPadding);
    const project = ({ x, y }) => ({ x: offsetX + mapPadding + x * zoom, y: offsetY + mapPadding + y * zoom });
    const extend = ({ point, inside }) => {
      const edge = project(point);
      const inner = project(inside);
      const dx = edge.x - inner.x;
      const dy = edge.y - inner.y;
      const xDistance = dx > 0 ? (width - edge.x) / dx : dx < 0 ? -edge.x / dx : Infinity;
      const yDistance = dy > 0 ? (height - edge.y) / dy : dy < 0 ? -edge.y / dy : Infinity;
      const distance = Math.min(xDistance, yDistance);
      return { edge, outer: { x: edge.x + dx * distance, y: edge.y + dy * distance } };
    };
    const start = extend(river.start);
    const end = extend(river.end);
    riverExtension.setAttribute('width', width);
    riverExtension.setAttribute('height', height);
    // The canvas river is a bank stroke with a lighter core; mirror both here.
    const layers = [
      { path: riverExtension.children[0], color: river.color, strokeWidth: river.width },
      { path: riverExtension.children[1], color: river.coreColor, strokeWidth: river.coreWidth },
    ];
    const d = `M ${start.edge.x} ${start.edge.y} L ${start.outer.x} ${start.outer.y} M ${end.edge.x} ${end.edge.y} L ${end.outer.x} ${end.outer.y}`;
    for (const { path, color, strokeWidth } of layers) {
      if (!path || !color || !strokeWidth) continue;
      path.setAttribute('d', d);
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', strokeWidth * zoom);
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('fill', 'none');
    }
  }

  function setZoom(requested, x = region.clientWidth / 2, y = region.clientHeight / 2) {
    const next = Math.max(minimumZoom(), Math.min(MAX_ZOOM, requested));
    const mapX = (region.scrollLeft + x - offsetX - mapPadding) / zoom;
    const mapY = (region.scrollTop + y - offsetY - mapPadding) / zoom;
    zoom = next;
    // When the map is narrower than the region, centre it instead of leaving
    // empty green on the right (or bottom).
    offsetX = Math.max(0, (region.clientWidth - (MAP_LAYOUT.width * zoom + 2 * mapPadding)) / 2);
    offsetY = Math.max(0, (region.clientHeight - (MAP_LAYOUT.height * zoom + 2 * mapPadding)) / 2);
    canvas.style.width = `${MAP_LAYOUT.width * zoom}px`;
    canvas.style.height = `${MAP_LAYOUT.height * zoom}px`;
    if (content !== canvas) {
      content.style.width = `${MAP_LAYOUT.width * zoom + 2 * mapPadding}px`;
      content.style.height = `${MAP_LAYOUT.height * zoom + 2 * mapPadding}px`;
    }
    region.scrollLeft = offsetX + mapPadding + mapX * zoom - x;
    region.scrollTop = offsetY + mapPadding + mapY * zoom - y;
    zoomIn.disabled = zoom >= MAX_ZOOM;
    zoomOut.disabled = zoom <= minimumZoom();
    positionTargets();
    positionMarkers();
    positionRiverExtension();
    updateEdges();
  }

  function minimumFitZoom() {
    const widths = (geometry?.labels ?? [])
      .filter(({ landmark }) => landmark)
      .map(({ landmark }) => landmark.box.right - landmark.box.left)
      .filter((width) => width > 0);
    const medianWidth = median(widths);
    return medianWidth > 0 ? TARGET_LANDMARK_PX / medianWidth : 0;
  }

  function targetMinimumSize() {
    const coarse = Boolean(matchMedia?.('(pointer: coarse)')?.matches);
    return coarse && zoom >= minimumFitZoom() ? MIN_TOUCH_TARGET_SIZE : MIN_TARGET_SIZE;
  }

  function fitTask() {
    if (!geometry?.start || !geometry?.destination) return;
    beginZoomChange();
    const { start, destination } = geometry;
    const padding = Math.min(TASK_PADDING, TASK_PADDING_RATIO * Math.min(region.clientWidth, region.clientHeight));
    const width = Math.max(1, region.clientWidth - padding * 2);
    const height = Math.max(1, region.clientHeight - padding * 2);
    const fitted = Math.min(
      MAX_ZOOM,
      width / Math.max(1, Math.abs(start.x - destination.x)),
      height / Math.max(1, Math.abs(start.y - destination.y)),
    );
    const next = Math.min(MAX_ZOOM, Math.max(fitted, minimumFitZoom()));
    setZoom(next);
    region.scrollLeft = offsetX + mapPadding + (start.x + destination.x) * zoom / 2 - region.clientWidth / 2;
    region.scrollTop = offsetY + mapPadding + (start.y + destination.y) * zoom / 2 - region.clientHeight / 2;
    hideCaption();
    updateEdges();
  }

  function centerOn(point) {
    if (!point) return;
    region.scrollLeft = offsetX + mapPadding + point.x * zoom - region.clientWidth / 2;
    region.scrollTop = offsetY + mapPadding + point.y * zoom - region.clientHeight / 2;
    updateEdges();
  }

  function localPoint(event) {
    const rect = region.getBoundingClientRect();
    return { x: event.clientX - rect.left - region.clientLeft, y: event.clientY - rect.top - region.clientTop };
  }

  // The map view holds its redraws while this is true and renders once on settle.
  function beginZoomChange() {
    zoomSettling = true;
    clearTimeout(zoomSettleTimer);
    zoomSettleTimer = setTimeout(() => {
      zoomSettleTimer = null;
      zoomSettling = false;
      for (const listener of zoomSettleListeners) listener();
    }, ZOOM_SETTLE_MS);
  }

  const onZoomIn = () => { beginZoomChange(); setZoom(zoom * ZOOM_STEP); };
  const onZoomOut = () => { beginZoomChange(); setZoom(zoom / ZOOM_STEP); };
  const onWheel = (event) => {
    // Ctrl/⌘ + wheel (and trackpad pinch, which reports ctrlKey) zooms the map.
    // A plain wheel scrolls the map region natively so the page is not trapped.
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    beginZoomChange();
    const point = localPoint(event);
    setZoom(zoom * Math.exp(-event.deltaY * WHEEL_ZOOM_RATE), point.x, point.y);
  };
  const onDoubleClick = (event) => {
    if (event.target.closest('.map-label-target') || performance.now() - lastTouchZoom < 500) return;
    beginZoomChange();
    const point = localPoint(event);
    setZoom(zoom * ZOOM_STEP, point.x, point.y);
  };
  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!event.target.closest('.map-label-target')) hideCaption();
    if (event.target.closest('.map-landmark-target')) lastTap = null;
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
      beginZoomChange();
      setZoom(zoom * span / Math.max(gesture.distance, 1), center.x, center.y);
      gesture = { center, distance: span, moved: true };
    }
  };
  const onPointerEnd = (event) => {
    if (!pointers.has(event.pointerId)) return;
    const point = pointers.get(event.pointerId);
    if (event.type === EVENTS.POINTER_UP && event.pointerType === 'touch' &&
        pointers.size === 1 && !gesture.moved) {
      const target = landmarkTargetAt(point) ?? event.target.closest('.map-landmark-target');
      if (target) {
        selectTouchTarget(target);
        lastTap = null;
      } else {
        const now = performance.now();
        if (lastTap && now - lastTap.time < DOUBLE_TAP_MS && distance(point, lastTap.point) < DOUBLE_TAP_DISTANCE) {
          beginZoomChange();
          setZoom(zoom * ZOOM_STEP, point.x, point.y);
          lastTouchZoom = now;
          lastTap = null;
        } else {
          lastTap = { time: now, point };
        }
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
    if (event.relatedTarget !== activeTarget &&
        (activeTarget?.dataset.landmarkId ? focusedTarget !== activeTarget : document.activeElement !== activeTarget)) {
      hideCaption();
    }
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

  function resetTargetState() {
    clearTimeout(touchTimer);
    touchTimer = null;
    touchedTarget = null;
    hoveredTarget = null;
    focusedTarget = null;
    hideCaption();
  }

  return {
    setGeometry(next) {
      geometry = next;
      if (labelLayer && (targets.length !== next.labels.length ||
          targets.some((target, index) => target.getAttribute('aria-label') !== next.labels[index].text))) {
        resetTargetState();
        createTargets(next.labels);
      }
      positionTargets();
      positionMarkers();
      positionRiverExtension();
      updateEdges();
    },
    // Highlight canvases bake their sign text at creation, so a language change needs fresh targets.
    setSigns(nextSigns) {
      signs = nextSigns;
      if (!labelLayer || !geometry) return;
      resetTargetState();
      createTargets(geometry.labels);
      positionTargets();
    },
    fitTask,
    isZooming() {
      return zoomSettling;
    },
    onZoomSettled(listener) {
      zoomSettleListeners.add(listener);
      return () => zoomSettleListeners.delete(listener);
    },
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
      clearTimeout(touchTimer);
      clearTimeout(zoomSettleTimer);
      zoomSettleListeners.clear();
      hideCaption();
      for (const path of riverExtension?.children ?? []) path.removeAttribute('d');
      labelLayer?.replaceChildren();
    },
  };
}
