/** A four-junction Town with a bridge, a segment landmark and a junction landmark. */
export function makeSmallTown() {
  return {
    junctions: [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 10, y: 0 },
      { id: 'c', x: 10, y: -10 },
      { id: 'd', x: 10, y: 10 },
    ],
    segments: [
      { id: 'ab', from: 'a', to: 'b', length: 5, kind: 'street', streetId: 'main' },
      { id: 'bc', from: 'b', to: 'c', length: 10, kind: 'bridge', riverAdjacent: true, streetId: 'hill' },
      { id: 'bd', from: 'b', to: 'd', length: 8, kind: 'street', streetId: 'main' },
    ],
    landmarks: [
      { id: 'station', kind: 'station', anchor: { type: 'junction', junctionId: 'b' } },
      {
        id: 'cafe',
        kind: 'cafe',
        anchor: { type: 'segment', segmentId: 'ab', position: 0.5, side: 'left' },
      },
    ],
  };
}

export function makeCoreTown() {
  return {
    junctions: [
      { id: 's', x: 0, y: 0 },
      { id: 'a', x: 10, y: 0 },
      { id: 'b', x: 20, y: 0 },
      { id: 'c', x: 30, y: 0 },
      { id: 'a-north', x: 10, y: -10 },
      { id: 'a-south', x: 10, y: 10 },
      { id: 'b-north', x: 20, y: -10 },
      { id: 'c-north', x: 30, y: -10 },
    ],
    segments: [
      { id: 'sa', from: 's', to: 'a', length: 10, kind: 'street', riverAdjacent: true },
      { id: 'ab', from: 'a', to: 'b', length: 10, kind: 'street', riverAdjacent: true },
      { id: 'bc', from: 'b', to: 'c', length: 10, kind: 'street' },
      { id: 'an-bridge', from: 'a', to: 'a-north', length: 10, kind: 'bridge' },
      { id: 'as-street', from: 'a', to: 'a-south', length: 10, kind: 'street' },
      { id: 'bn-street', from: 'b', to: 'b-north', length: 10, kind: 'street' },
      { id: 'cn-street', from: 'c', to: 'c-north', length: 10, kind: 'street' },
    ],
    landmarks: [
      { id: 'station', kind: 'station', anchor: { type: 'junction', junctionId: 'a' } },
      { id: 'market', kind: 'market', anchor: { type: 'junction', junctionId: 'b' } },
      {
        id: 'cafe',
        kind: 'cafe',
        anchor: { type: 'segment', segmentId: 'ab', position: 0.5, side: 'left' },
      },
      { id: 'post', kind: 'post_office', anchor: { type: 'junction', junctionId: 'c' } },
    ],
  };
}
