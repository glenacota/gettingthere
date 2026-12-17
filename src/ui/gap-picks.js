export function createGapPicks(count) {
  const picks = Array.from({ length: count }, () => null);
  let open = -1;

  function enabled(index) {
    return index >= 0 && index < picks.length
      && picks.slice(0, index).every((pick) => pick !== null);
  }

  return {
    get open() { return open; },
    get remaining() { return picks.filter((pick) => pick === null).length; },
    values() { return [...picks]; },
    at(index) { return picks[index]; },
    nextIndex() { return picks.indexOf(null); },
    enabled,
    toggle(index) {
      open = open === index ? -1 : index;
      return open;
    },
    close() {
      const closed = open;
      open = -1;
      return closed;
    },
    pick(index, choice) {
      if (!Number.isInteger(index) || index < 0 || index >= picks.length) {
        throw new RangeError('Gap index is out of range.');
      }
      if (!enabled(index)) {
        throw new Error('Gap is locked until the gaps above it are filled.');
      }
      picks[index] = choice;
      if (open === index) open = -1;
    },
  };
}
