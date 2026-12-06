// Checks that routes go around walls and do not cut corners.
import { describe, expect, it } from 'vitest';
import { findPath } from '../src/sim/pathfind';

describe('A*', () => {
  it('walks around a wall and never enters a blocked tile', () => {
    const w = 12;
    const h = 12;
    const grid = new Uint8Array(w * h);
    for (let y = 0; y <= 8; y++) grid[y * w + 5] = 1;
    const path = findPath(grid, w, h, 2, 4, 8, 4, 0.2);
    expect(path.length).toBeGreaterThan(2);
    const end = path[path.length - 1];
    expect(end.x).toBeCloseTo(8.5, 1);
    expect(end.y).toBeCloseTo(4.5, 1);
    for (const point of path) {
      const tx = Math.floor(point.x);
      const ty = Math.floor(point.y);
      expect(grid[ty * w + tx]).toBe(0);
    }
    const straight = Math.hypot(8.5 - 2.5, 0);
    const length = path.reduce((sum, point, index) => {
      if (index === 0) return 0;
      const prev = path[index - 1];
      return sum + Math.hypot(point.x - prev.x, point.y - prev.y);
    }, 0);
    expect(length).toBeGreaterThan(straight + 1);
  });

  it('does not cut a blocked corner', () => {
    const w = 5;
    const h = 5;
    const grid = new Uint8Array(w * h);
    grid[1] = 1;
    const path = findPath(grid, w, h, 0, 0, 1, 1, 0.2);
    expect(path.length).toBeGreaterThan(2);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const samples = 8;
      for (let s = 0; s <= samples; s++) {
        const t = s / samples;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const tx = Math.floor(x);
        const ty = Math.floor(y);
        if (tx >= 0 && ty >= 0 && tx < w && ty < h) expect(grid[ty * w + tx]).toBe(0);
      }
    }
  });
});
