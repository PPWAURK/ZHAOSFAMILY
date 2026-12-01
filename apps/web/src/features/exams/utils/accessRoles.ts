/** Adds the role when absent, removes it when present; never mutates. */
export function toggleRole(ids: readonly number[], id: number): number[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}
