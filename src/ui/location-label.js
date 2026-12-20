import { createTownIndex } from '../core/town-index.js';

/** The display name for a landmark, including its proper name when it has one. */
export function landmarkName(labels, landmark) {
  const label = labels.landmarks[landmark.kind];
  return landmark.name ? `${label} ${landmark.name}` : label;
}

/** A learner-facing phrase for a walker's current position. */
export function describeLocation(town, labels, location) {
  // Describing one location is rare (feedback only), so the index is built here
  // rather than threaded through the render path.
  const index = createTownIndex(town);
  const landmark = index.landmarkAt(location);
  if (landmark) return landmarkName(labels, landmark);
  if (location.type === 'segment') {
    const segment = index.segmentsById.get(location.segmentId);
    return `a point on ${labels.streets[segment.streetId]}`;
  }
  const streets = index.segments
    .filter((segment) => segment.from === location.junctionId || segment.to === location.junctionId)
    .map((segment) => labels.streets[segment.streetId]);
  return `a junction on ${[...new Set(streets)].join(' and ')}`;
}
