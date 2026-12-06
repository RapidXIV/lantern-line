// Turns map coordinates into the isometric diamond picture.
export const TILE_W = 64;
export const TILE_H = 32;

/** True 2:1 isometric projection. One tile unit is 64×32 px at zoom 1. */
export function worldToIso(x: number, y: number): { x: number; y: number } {
  return { x: (x - y) * (TILE_W / 2), y: (x + y) * (TILE_H / 2) };
}

export function isoToWorld(ix: number, iy: number): { x: number; y: number } {
  const a = ix / (TILE_W / 2);
  const b = iy / (TILE_H / 2);
  return { x: (b + a) / 2, y: (b - a) / 2 };
}

export function ellipseRadii(radiusTiles: number): { a: number; b: number } {
  return {
    a: (TILE_W / 2) * Math.SQRT2 * radiusTiles,
    b: (TILE_H / 2) * Math.SQRT2 * radiusTiles,
  };
}

export interface MapBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function mapIsoBounds(tilesX: number, tilesY: number, marginTiles = 0): MapBounds {
  const m = marginTiles;
  const corners = [
    worldToIso(-m, -m),
    worldToIso(tilesX + m, -m),
    worldToIso(tilesX + m, tilesY + m),
    worldToIso(-m, tilesY + m),
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x);
    maxY = Math.max(maxY, c.y);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}
