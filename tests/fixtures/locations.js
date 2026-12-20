/** Anchor helpers for tests that name a start or destination by id. */
export const junction = (junctionId) => ({ type: 'junction', junctionId });
export const segment = (segmentId, position) => ({ type: 'segment', segmentId, position });
