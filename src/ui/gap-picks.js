/**
 * Track the choice picked for each gap and which gap menu is open.
 * Kept free of DOM code so the rules can be tested with node:test.
 * @param {number} count Number of gaps in the task.
 */
export function createGapPicks(count) {
  const picks = Array.from({ length: count }, () => null);
  let open = -1;

  return {
    /** Index of the gap whose menu is open, or -1. */
    get open() { return open; },
    /** How many gaps still have no choice. */
    get remaining() { return picks.filter((pick) => pick === null).length; },
    /** Choice indexes in gap order; null marks an empty gap. */
    values() { return [...picks]; },
    at(index) { return picks[index]; },
    /** Open the menu of one gap, or close it when it is already open. */
    toggle(index) {
      open = open === index ? -1 : index;
      return open;
    },
    /** Close any open menu and return the index that was open, or -1. */
    close() {
      const closed = open;
      open = -1;
      return closed;
    },
    /** Store a choice and close that gap's menu. */
    pick(index, choice) {
      if (!Number.isInteger(index) || index < 0 || index >= picks.length) {
        throw new RangeError('Gap index is out of range.');
      }
      picks[index] = choice;
      if (open === index) open = -1;
    },
  };
}
