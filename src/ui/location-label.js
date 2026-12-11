/**
 * Format a landmark's display name, e.g. "Schloss" or "Café Sonnenschein".
 * Proper names are kept as authored, never translated.
 */
export function landmarkName(labels, landmark) {
  const label = labels.landmarks[landmark.kind];
  return landmark.name ? `${label} ${landmark.name}` : label;
}

/**
 * Describe a walker location as a noun phrase that reads correctly after "at",
 * e.g. "the post office", "a point on Marktstraße" or "a junction on A and B".
 */
export function describeLocation(town, labels, location) {
  const landmark = town.landmarks.find(({ anchor }) =>
    anchor.type === location.type && (anchor.type === 'junction'
      ? anchor.junctionId === location.junctionId
      : anchor.segmentId === location.segmentId && anchor.position === location.position));
  if (landmark) return landmarkName(labels, landmark);
  if (location.type === 'segment') {
    const segment = town.segments.find(({ id }) => id === location.segmentId);
    return `a point on ${labels.streets[segment.streetId]}`;
  }
  const streets = town.segments
    .filter((segment) => segment.from === location.junctionId || segment.to === location.junctionId)
    .map((segment) => labels.streets[segment.streetId]);
  return `a junction on ${[...new Set(streets)].join(' and ')}`;
}
