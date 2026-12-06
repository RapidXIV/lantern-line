// Click and drag selection. An empty click or an empty box clears the selection.
// Esc never uses this. It only cancels a targeting mode or the last queued item.

/** Returns an empty selection when nothing was hit. Returns null when the caller should apply a normal pick. */
export function clearedIfEmpty(selected: readonly number[], hits: readonly number[]): number[] | null {
  if (hits.length > 0) return null;
  void selected;
  return [];
}
