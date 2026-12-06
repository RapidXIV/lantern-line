// Knows which tiles are blocked and whether a unit fits.
export function idx(x: number, y: number, w: number): number {
  return y * w + x;
}

export function inBounds(x: number, y: number, w: number, h: number): boolean {
  return x >= 0 && y >= 0 && x < w && y < h;
}

export function tileBlocked(grid: Uint8Array, w: number, h: number, x: number, y: number): boolean {
  if (!inBounds(x, y, w, h)) return true;
  return grid[idx(x, y, w)] !== 0;
}

export function circleHitsAabb(
  cx: number,
  cy: number,
  r: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): boolean {
  const nx = Math.max(x0, Math.min(cx, x1));
  const ny = Math.max(y0, Math.min(cy, y1));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r - 1e-8;
}

/** True when a disc overlaps any blocked tile, including tiles off the map. */
export function circleBlocked(
  grid: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number,
  r: number,
): boolean {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const blocked = !inBounds(tx, ty, w, h) || grid[idx(tx, ty, w)] !== 0;
      if (blocked && circleHitsAabb(x, y, r, tx, ty, tx + 1, ty + 1)) return true;
    }
  }
  return false;
}

export function nearestWalkable(
  grid: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number,
): { x: number; y: number } {
  const tx = Math.max(0, Math.min(w - 1, Math.floor(x)));
  const ty = Math.max(0, Math.min(h - 1, Math.floor(y)));
  if (!tileBlocked(grid, w, h, tx, ty)) return { x: tx, y: ty };
  for (let rad = 1; rad < 12; rad++) {
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (!tileBlocked(grid, w, h, nx, ny)) return { x: nx, y: ny };
      }
    }
  }
  return { x: tx, y: ty };
}
