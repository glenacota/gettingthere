// Positions are fractions along a segment, so overlap checks need a small tolerance.
const EPSILON = 1e-9;

function directionOf(traversal) {
  return Math.sign(traversal.toPosition - traversal.fromPosition);
}

function mergeIntervals(intervals) {
  const sorted = [...intervals].sort((first, second) => first[0] - second[0]);
  const merged = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1] + EPSILON) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

function modelCoverage(model) {
  const intervals = new Map();
  for (const traversal of model) {
    const key = `${traversal.segmentId}:${directionOf(traversal)}`;
    if (!intervals.has(key)) intervals.set(key, []);
    intervals.get(key).push([
      Math.min(traversal.fromPosition, traversal.toPosition),
      Math.max(traversal.fromPosition, traversal.toPosition),
    ]);
  }
  for (const [key, ranges] of intervals) intervals.set(key, mergeIntervals(ranges));
  return intervals;
}

/**
 * Mark each attempted traversal as on or off the model route.
 * A traversal is on the route only when the model covers its whole span on the
 * same segment in the same travel direction, so detours and backtracking stand out.
 * @param {Array<{segmentId: string, fromPosition: number, toPosition: number}>} attempted
 * @param {Array<{segmentId: string, fromPosition: number, toPosition: number}>} model
 * @returns {Array<{traversal: object, onRoute: boolean}>}
 */
export function classifyRoute(attempted, model) {
  const coverage = modelCoverage(model);
  return attempted.map((traversal) => {
    const ranges = coverage.get(`${traversal.segmentId}:${directionOf(traversal)}`) ?? [];
    const start = Math.min(traversal.fromPosition, traversal.toPosition);
    const end = Math.max(traversal.fromPosition, traversal.toPosition);
    const onRoute = ranges.some(([from, to]) => from <= start + EPSILON && to >= end - EPSILON);
    return { traversal, onRoute };
  });
}

/**
 * Build the map overlay for a checked walk: optional dashed model route, the
 * walk split into followed and diverging pieces, and the stop point of a blocked walk.
 * @returns {{routes: Array<{traversals: object[], style: string}>, stop: object|null}}
 */
export function routeOverlay(attempted, model, { showModel = false, stop = null } = {}) {
  const routes = showModel ? [{ traversals: model, style: 'model' }] : [];
  for (const { traversal, onRoute } of classifyRoute(attempted, model)) {
    routes.push({ traversals: [traversal], style: onRoute ? 'on-route' : 'off-route' });
  }
  return { routes, stop };
}
