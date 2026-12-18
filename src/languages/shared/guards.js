/** True for plain objects, false for arrays and null. */
export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** The minimum a Town must be for a pack to read its landmarks. */
export function isValidTownContext(town) {
  return isRecord(town) && Array.isArray(town.landmarks);
}

/** A side phrase only makes sense for a landmark on a street segment. */
export function requireSegmentLandmark(landmark) {
  if (landmark.anchor?.type !== 'segment') {
    throw new RangeError('A side needs a landmark on a street segment.');
  }
  return landmark;
}

/** ARRIVE is a position statement, so it may only be the last instruction. */
export function validateArrivePosition(instructions) {
  if (
    instructions.some(
      (instruction, index) => instruction?.type === 'ARRIVE' && index !== instructions.length - 1,
    )
  ) {
    throw new RangeError('ARRIVE must be the final instruction.');
  }
}

/**
 * Build the landmark lookup for one language.
 * Language data decides which kinds are renderable; the mechanics are shared.
 */
export function createLandmarkLookup({ labels, landmarkGenders, languageName }) {
  return function requireLandmark(town, landmarkId) {
    if (!isValidTownContext(town)) {
      throw new TypeError('A Town with landmarks is required to render landmark instructions.');
    }

    const landmark = town.landmarks.find(({ id }) => id === landmarkId);
    if (!landmark) throw new RangeError(`Unknown landmark "${landmarkId}".`);
    if (!labels.landmarks[landmark.kind] || !landmarkGenders[landmark.kind]) {
      throw new RangeError(`No ${languageName} label or gender for landmark kind "${landmark.kind}".`);
    }
    return landmark;
  };
}
