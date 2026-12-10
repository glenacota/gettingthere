import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSegmentDirection } from '../src/core/graph.js';
import { findSimplestRoute } from '../src/core/routing.js';
import { germanMapLabels } from '../src/languages/de/map-labels.js';
import { riversideGridTown } from '../src/maps/riverside-grid.js';
import { validatePlayableTown } from '../src/maps/validate-playable-town.js';

function landmarkLocation(landmark) {
  if (landmark.anchor.type === 'junction') {
    return { type: 'junction', junctionId: landmark.anchor.junctionId };
  }
  return {
    type: 'segment',
    segmentId: landmark.anchor.segmentId,
    position: landmark.anchor.position,
  };
}

function landmarkStartHeading(landmark, town) {
  if (landmark.anchor.type === 'junction') return 'east';

  const segment = town.segments.find(({ id }) => id === landmark.anchor.segmentId);
  const junctionsById = new Map(town.junctions.map((junction) => [junction.id, junction]));
  return getSegmentDirection(junctionsById.get(segment.from), junctionsById.get(segment.to));
}

test('Riverside grid satisfies the playable Town contract', () => {
  const validation = validatePlayableTown(riversideGridTown);
  assert.deepEqual(validation.errors, []);
  assert.equal(validation.valid, true);
  assert.equal(riversideGridTown.landmarks.length, 37);
  assert.ok(riversideGridTown.landmarks.some(({ anchor }) => anchor.type === 'junction'));
  assert.ok(riversideGridTown.landmarks.some(({ anchor }) => anchor.type === 'segment'));
});

test('Riverside has a nearly square street network and no bridge-anchored landmarks', () => {
  const { junctions, segments, landmarks } = riversideGridTown;
  const width = Math.max(...junctions.map(({ x }) => x)) - Math.min(...junctions.map(({ x }) => x));
  const height = Math.max(...junctions.map(({ y }) => y)) - Math.min(...junctions.map(({ y }) => y));
  assert.ok(width / height <= 1.3 && height / width <= 1.3);
  for (const { id, anchor } of landmarks) {
    if (anchor.type === 'segment') {
      assert.equal(segments.find((segment) => segment.id === anchor.segmentId).kind, 'street', id);
    }
  }
});

test('bridges and adjoining banks have distinct names and new cross streets', () => {
  const { segments, junctions } = riversideGridTown;
  for (const [bridgeId, westId, eastId, names] of [
    ['n_bridge', 'n_west_inner', 'n_east_outer', ['Rosenbrücke', 'Marktstraße', 'Parkstraße']],
    ['m_bridge', 'm_west_inner', 'm_east_outer', ['Mühlenbrücke', 'Brückenstraße', 'Mühlenstraße']],
    ['s_bridge', 's_west_inner', 's_east_outer', ['Hafenbrücke', 'Gartenweg', 'Museumsweg']],
  ]) {
    const [bridge, west, east] = [bridgeId, westId, eastId].map((id) => segments.find((segment) => segment.id === id));
    assert.equal(west.to, bridge.from);
    assert.equal(east.from, bridge.to);
    assert.deepEqual([bridge, west, east].map(({ streetId }) => germanMapLabels.streets[streetId]), names);
  }
  const points = new Map(junctions.map((junction) => [junction.id, junction]));
  for (const [streetId, label] of [['fountain_way', 'Brunnenweg'], ['harbor_way', 'Hafenweg']]) {
    const street = segments.filter((segment) => segment.streetId === streetId);
    assert.ok(street.length > 0);
    assert.equal(germanMapLabels.streets[streetId], label);
    assert.ok(street.every(({ from, to }) => points.get(from).y === points.get(to).y));
  }
  assert.ok(!Object.values(germanMapLabels.streets).includes('Flughafenstraße'));
  assert.ok(!Object.values(germanMapLabels.streets).includes('Schlossallee'));
  const ends = junctions.filter(({ id }) => segments.filter(({ from, to }) => from === id || to === id).length === 1);
  assert.equal(ends.length, 6);
});

test('Riverside includes every non-bridge mockup landmark kind', () => {
  const kinds = new Set(riversideGridTown.landmarks.map(({ kind }) => kind));
  for (const kind of [
    'station', 'harbor', 'theater', 'town_hall', 'cafe', 'cinema', 'post_office',
    'police_station', 'hospital', 'fire_station', 'school', 'university', 'park',
    'monument', 'bank', 'museum', 'library', 'church', 'supermarket', 'restaurant',
    'factory', 'hotel', 'airport', 'bus_station', 'stadium', 'zoo', 'gas_station',
    'pharmacy', 'bakery', 'clock_tower', 'castle',
  ]) {
    assert.ok(kinds.has(kind), `Missing ${kind}`);
  }
});

test('Riverside grid provides German labels for every street and landmark kind', () => {
  const streetIds = riversideGridTown.streets.map(({ id }) => id).sort();
  const labeledStreetIds = Object.keys(germanMapLabels.streets).sort();
  const landmarkKinds = [...new Set(riversideGridTown.landmarks.map(({ kind }) => kind))].sort();
  const labeledLandmarkKinds = Object.keys(germanMapLabels.landmarks).sort();

  assert.deepEqual(labeledStreetIds, streetIds);
  assert.deepEqual(labeledLandmarkKinds, landmarkKinds);
  assert.ok(Object.values(germanMapLabels.streets).every((label) => label.trim() !== ''));
  assert.ok(Object.values(germanMapLabels.landmarks).every((label) => label.trim() !== ''));
});

test('Riverside grid bridge crosses the authored river path', () => {
  const bridge = riversideGridTown.segments.find(({ id }) => id === 'm_bridge');
  const junctionsById = new Map(riversideGridTown.junctions.map((junction) => [junction.id, junction]));
  const from = junctionsById.get(bridge.from);
  const to = junctionsById.get(bridge.to);

  assert.equal(bridge.kind, 'bridge');
  assert.ok(
    riversideGridTown.river.some(
      (point) =>
        point.y === from.y &&
        point.y === to.y &&
        point.x >= Math.min(from.x, to.x) &&
        point.x <= Math.max(from.x, to.x),
    ),
  );
});

test('every Riverside grid landmark works as a route start and destination', () => {
  const start = { type: 'junction', junctionId: 'nw0' };
  const destination = { type: 'junction', junctionId: 'se35' };

  for (const landmark of riversideGridTown.landmarks) {
    const location = landmarkLocation(landmark);
    const routeFromLandmark = findSimplestRoute(
      riversideGridTown,
      location,
      destination,
      landmarkStartHeading(landmark, riversideGridTown),
    );
    const routeToLandmark = findSimplestRoute(riversideGridTown, start, location, 'east');

    assert.ok(routeFromLandmark, `${landmark.id} should be usable as a start`);
    assert.ok(routeToLandmark, `${landmark.id} should be usable as a destination`);
  }
});
