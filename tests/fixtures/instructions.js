import { riversideGridTown as town } from '../../src/maps/riverside-grid.js';

const landmarkOfKind = (kind) => town.landmarks.find((landmark) => landmark.kind === kind);
const market = landmarkOfKind('market');
const station = landmarkOfKind('station');
const cafe = town.landmarks.find(({ name }) => name === 'Brückenkante');

/**
 * One instruction of every parseable form.
 *
 * Landmark ids are language-independent, so every language pack round-trips the same list.
 */
export const ROUND_TRIP_INSTRUCTIONS = Object.freeze([
  { type: 'TURN', turn: 'left' },
  { type: 'TURN', turn: 'right' },
  { type: 'TURN', turn: 'around' },
  { type: 'STRAIGHT' },
  { type: 'TAKE_NTH', n: 12, side: 'right' },
  { type: 'TURN_AT', landmark: market.id, side: 'left' },
  { type: 'UNTIL', landmark: station.id },
  { type: 'UNTIL', target: 'junction' },
  { type: 'PASS', landmark: cafe.id },
  { type: 'CROSS', kind: 'bridge' },
  { type: 'CROSS', kind: 'street' },
  { type: 'ALONG', feature: 'river' },
  { type: 'ARRIVE' },
]);
