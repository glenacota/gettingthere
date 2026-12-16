import { createRoutePlanner } from '../../src/core/routing.js';

/** One-off route query through a fresh planner. Used by tests, not by the game. */
export function planRoute(town, start, destination, startHeading) {
  return createRoutePlanner(town).route(start, destination, startHeading);
}
