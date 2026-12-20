/** True for plain objects; false for arrays, null and primitives. */
export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
