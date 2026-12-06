// Click and drag selection. An empty click or an empty box keeps what is already selected.

/** Returns the same selection when nothing was hit. Returns null when the caller should apply a normal pick. */
export function keptIfEmpty(selected: readonly number[], hits: readonly number[]): number[] | null {
  if (hits.length > 0) return null;
  return selected.slice();
}
