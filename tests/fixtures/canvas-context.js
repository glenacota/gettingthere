/** A CanvasRenderingContext2D stand-in that records every call, for draw-code tests. */
export function createCanvasContext() {
  const calls = [];
  const context = new Proxy({}, {
    get(target, name) {
      if (!(name in target)) target[name] = (...args) => calls.push([name, ...args]);
      return target[name];
    },
  });
  return { context, calls };
}
