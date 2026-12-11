import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riversideGridTown as town } from '../src/maps/riverside-grid.js';
import { germanLanguagePack as pack } from '../src/languages/de/index.js';
import { describeLocation, landmarkName } from '../src/ui/location-label.js';

test('segment locations read as a noun phrase after "at"', () => {
  const segment = town.segments.find(({ id }) =>
    !town.landmarks.some(({ anchor }) => anchor.type === 'segment' && anchor.segmentId === id));
  const description = describeLocation(town, pack.labels, {
    type: 'segment',
    segmentId: segment.id,
    position: 0.5,
  });

  assert.equal(description, `a point on ${pack.labels.streets[segment.streetId]}`);
});

test('landmark locations use the landmark display name', () => {
  const landmark = town.landmarks.find(({ anchor }) =>
    anchor.type === 'junction' &&
    town.landmarks.filter(({ anchor: other }) =>
      other.type === 'junction' && other.junctionId === anchor.junctionId).length === 1);

  assert.equal(
    describeLocation(town, pack.labels, { type: 'junction', junctionId: landmark.anchor.junctionId }),
    landmarkName(pack.labels, landmark),
  );
});

test('plain junctions describe the streets that meet there', () => {
  const junction = town.junctions.find(({ id }) =>
    !town.landmarks.some(({ anchor }) => anchor.type === 'junction' && anchor.junctionId === id));

  assert.match(
    describeLocation(town, pack.labels, { type: 'junction', junctionId: junction.id }),
    /^a junction on /,
  );
});
