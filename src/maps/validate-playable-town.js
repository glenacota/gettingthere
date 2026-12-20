import { isSide } from '../core/sides.js';
import { isRecord } from '../core/value-guards.js';
import { validateTown } from './validate.js';

const MIN_LANDMARKS = 20;

function addIssue(errors, code, path, message) {
  errors.push({ code, path, message });
}

function validateRiver(river, errors) {
  if (!Array.isArray(river) || river.length < 2) {
    addIssue(errors, 'INVALID_RIVER_PATH', 'river', 'Expected an open path with at least two points.');
    return;
  }

  for (const [index, point] of river.entries()) {
    if (!isRecord(point) || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      addIssue(errors, 'INVALID_RIVER_POINT', `river[${index}]`, 'Expected finite x and y coordinates.');
      continue;
    }

    if (index > 0) {
      const previous = river[index - 1];
      if (isRecord(previous) && point.x === previous.x && point.y === previous.y) {
        addIssue(errors, 'INVALID_RIVER_POINT', `river[${index}]`, 'Consecutive river points must differ.');
      }
    }
  }

  const first = river[0];
  const last = river.at(-1);
  if (
    isRecord(first) &&
    isRecord(last) &&
    Number.isFinite(first.x) &&
    Number.isFinite(first.y) &&
    Number.isFinite(last.x) &&
    Number.isFinite(last.y) &&
    first.x === last.x &&
    first.y === last.y
  ) {
    addIssue(errors, 'CLOSED_RIVER_PATH', 'river', 'The river path must remain open.');
  }
}

function validateStreetGroups(town, errors) {
  if (!Array.isArray(town.streets)) {
    addIssue(errors, 'INVALID_STREETS', 'streets', 'Expected an array of named streets.');
    return;
  }

  const existingIds = new Set();
  for (const collectionName of ['junctions', 'segments', 'landmarks']) {
    for (const entry of Array.isArray(town[collectionName]) ? town[collectionName] : []) {
      if (isRecord(entry) && typeof entry.id === 'string') existingIds.add(entry.id);
    }
  }

  const streetIds = new Set();
  const streetSegments = new Map();
  for (const [index, street] of town.streets.entries()) {
    const path = `streets[${index}]`;
    if (!isRecord(street) || typeof street.id !== 'string' || street.id.trim() === '') {
      addIssue(errors, 'INVALID_STREET', path, 'Expected a named street with a non-empty ID.');
      continue;
    }
    if (streetIds.has(street.id) || existingIds.has(street.id)) {
      addIssue(errors, 'DUPLICATE_STREET_ID', `${path}.id`, `Duplicate ID "${street.id}".`);
      continue;
    }

    streetIds.add(street.id);
    streetSegments.set(street.id, []);
  }

  for (const [index, segment] of (Array.isArray(town.segments) ? town.segments : []).entries()) {
    if (!isRecord(segment)) continue;
    const path = `segments[${index}].streetId`;
    if (typeof segment.streetId !== 'string' || segment.streetId.trim() === '') {
      addIssue(errors, 'MISSING_SEGMENT_STREET', path, 'Every segment must reference a named street.');
      continue;
    }

    const segments = streetSegments.get(segment.streetId);
    if (!segments) {
      addIssue(errors, 'UNKNOWN_STREET', path, `Unknown street "${segment.streetId}".`);
      continue;
    }
    segments.push(segment);
  }

  for (const [streetId, segments] of streetSegments) {
    if (segments.length === 0) {
      addIssue(errors, 'UNUSED_STREET', 'streets', `Street "${streetId}" has no segments.`);
      continue;
    }

    const neighborsByJunction = new Map();
    for (const segment of segments) {
      for (const [junctionId, otherJunctionId] of [
        [segment.from, segment.to],
        [segment.to, segment.from],
      ]) {
        let neighbors = neighborsByJunction.get(junctionId);
        if (!neighbors) {
          neighbors = new Set();
          neighborsByJunction.set(junctionId, neighbors);
        }
        neighbors.add(otherJunctionId);
      }
    }

    for (const [junctionId, neighbors] of neighborsByJunction) {
      if (neighbors.size > 2) {
        addIssue(
          errors,
          'FORKED_STREET',
          `streets.${streetId}`,
          `Street "${streetId}" forks at junction "${junctionId}".`,
        );
      }
    }

    const [start] = neighborsByJunction.keys();
    const visited = new Set([start]);
    const pending = [start];
    while (pending.length > 0) {
      const junctionId = pending.pop();
      for (const neighbor of neighborsByJunction.get(junctionId) ?? []) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);
        pending.push(neighbor);
      }
    }

    if (visited.size !== neighborsByJunction.size) {
      addIssue(
        errors,
        'DISCONNECTED_STREET',
        `streets.${streetId}`,
        `Street "${streetId}" must form one connected path.`,
      );
    }
  }
}

function validateLandmarkAnchors(landmarks, errors) {
  const anchors = new Set();
  const anchorsByType = new Set();
  const landmarksByKind = new Map();

  for (const [index, landmark] of landmarks.entries()) {
    if (!isRecord(landmark)) continue;

    if (typeof landmark.kind === 'string' && landmark.kind.trim() !== '') {
      const sameKind = landmarksByKind.get(landmark.kind) ?? [];
      sameKind.push({ landmark, index });
      landmarksByKind.set(landmark.kind, sameKind);
    }

    const anchor = landmark.anchor;
    if (!isRecord(anchor)) continue;

    let anchorKey;
    if (anchor.type === 'junction' && typeof anchor.junctionId === 'string') {
      anchorsByType.add('junction');
      anchorKey = `junction:${anchor.junctionId}`;
    } else if (
      anchor.type === 'segment' &&
      typeof anchor.segmentId === 'string' &&
      Number.isFinite(anchor.position) &&
      isSide(anchor.side)
    ) {
      anchorsByType.add('segment');
      anchorKey = `segment:${anchor.segmentId}:${anchor.position}:${anchor.side}`;
    }

    if (anchorKey) {
      if (anchors.has(anchorKey)) {
        addIssue(errors, 'DUPLICATE_LANDMARK_ANCHOR', `landmarks[${index}].anchor`, 'Landmark anchors must be unique.');
      } else {
        anchors.add(anchorKey);
      }
    }
  }

  if (!anchorsByType.has('junction') || !anchorsByType.has('segment')) {
    addIssue(
      errors,
      'MISSING_LANDMARK_ANCHOR_TYPE',
      'landmarks',
      'Playable Towns need both junction and segment-side landmarks.',
    );
  }

  for (const [kind, entries] of landmarksByKind) {
    if (entries.length < 2) continue;

    const names = new Set();
    for (const { landmark, index } of entries) {
      if (typeof landmark.name !== 'string' || landmark.name.trim() === '') {
        addIssue(
          errors,
          'MISSING_REPEATED_LANDMARK_NAME',
          `landmarks[${index}].name`,
          `Repeated landmark kind "${kind}" needs a proper name.`,
        );
        continue;
      }
      if (names.has(landmark.name)) {
        addIssue(
          errors,
          'DUPLICATE_REPEATED_LANDMARK_NAME',
          `landmarks[${index}].name`,
          `Names for landmark kind "${kind}" must be unique.`,
        );
      } else {
        names.add(landmark.name);
      }
    }
  }
}

/** Validate a Town and the extra rules that make it playable, reporting every issue found. */
export function validatePlayableTown(town) {
  const result = validateTown(town);
  const errors = [...result.errors];
  if (!isRecord(town)) return { valid: false, errors };

  if (Array.isArray(town.landmarks) && town.landmarks.length < MIN_LANDMARKS) {
    addIssue(
      errors,
      'TOO_FEW_PLAYABLE_LANDMARKS',
      'landmarks',
      `A playable Town needs at least ${MIN_LANDMARKS} landmarks.`,
    );
  }

  validateLandmarkAnchors(Array.isArray(town.landmarks) ? town.landmarks : [], errors);
  validateStreetGroups(town, errors);
  validateRiver(town.river, errors);

  return { valid: errors.length === 0, errors };
}
