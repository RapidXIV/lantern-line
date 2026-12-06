// Finds a route around rocks, cliffs, and other blocked tiles.
import { circleBlocked, idx, inBounds, tileBlocked } from './grid';

export interface Vec {
  x: number;
  y: number;
}

const DIRS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

class Heap {
  private readonly a: { i: number; f: number }[] = [];
  push(i: number, f: number): void {
    const a = this.a;
    a.push({ i, f });
    let n = a.length - 1;
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (a[p].f <= a[n].f) break;
      const tmp = a[p];
      a[p] = a[n];
      a[n] = tmp;
      n = p;
    }
  }
  pop(): number | undefined {
    const a = this.a;
    if (a.length === 0) return undefined;
    const top = a[0].i;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let n = 0;
      for (;;) {
        const l = n * 2 + 1;
        const r = l + 1;
        let s = n;
        if (l < a.length && a[l].f < a[s].f) s = l;
        if (r < a.length && a[r].f < a[s].f) s = r;
        if (s === n) break;
        const tmp = a[s];
        a[s] = a[n];
        a[n] = tmp;
        n = s;
      }
    }
    return top;
  }
  get size(): number {
    return this.a.length;
  }
}

function octile(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
}

/** Centre of a disc stays off blocked tiles, including diagonal corner cuts. */
export function segmentClear(
  grid: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
): boolean {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 0.2));
  let prevTx = Number.NaN;
  let prevTy = Number.NaN;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    if (circleBlocked(grid, w, h, x, y, radius)) return false;
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!Number.isNaN(prevTx) && tx !== prevTx && ty !== prevTy) {
      if (tileBlocked(grid, w, h, prevTx, ty) || tileBlocked(grid, w, h, tx, prevTy)) return false;
    }
    prevTx = tx;
    prevTy = ty;
  }
  return true;
}

function tileCostAt(costs: Float64Array | undefined, w: number, x: number, y: number): number {
  if (!costs) return 1;
  const value = costs[idx(Math.floor(x), Math.floor(y), w)];
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/** A shortcut may not cross a tile that costs more than the route it replaces. */
function shortcutOk(grid: Uint8Array, w: number, h: number, points: Vec[], from: number, to: number, radius: number, costs?: Float64Array): boolean {
  if (!segmentClear(grid, w, h, points[from].x, points[from].y, points[to].x, points[to].y, radius)) return false;
  if (!costs) return true;
  let along = 1;
  for (let i = from; i <= to; i++) along = Math.max(along, tileCostAt(costs, w, points[i].x, points[i].y));
  const dist = Math.hypot(points[to].x - points[from].x, points[to].y - points[from].y);
  const steps = Math.max(1, Math.ceil(dist / 0.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = points[from].x + (points[to].x - points[from].x) * t;
    const y = points[from].y + (points[to].y - points[from].y) * t;
    if (tileCostAt(costs, w, x, y) > along + 0.01) return false;
  }
  return true;
}

function smooth(grid: Uint8Array, w: number, h: number, points: Vec[], radius: number, costs?: Float64Array): Vec[] {
  if (points.length <= 2) return points.slice();
  const out: Vec[] = [points[0]];
  let anchor = 0;
  while (anchor < points.length - 1) {
    let best = anchor + 1;
    for (let i = points.length - 1; i > anchor + 1; i--) {
      if (shortcutOk(grid, w, h, points, anchor, i, radius, costs)) {
        best = i;
        break;
      }
    }
    out.push(points[best]);
    anchor = best;
  }
  return out;
}

/**
 * 8-direction A* on the tile grid. Diagonal steps are rejected when either
 * adjacent cardinal tile is blocked, so paths never cut a corner.
 * The result is in world units (tile centres), string-pulled, then the exact
 * goal is appended when the last segment is clear.
 */
export function findPath(
  grid: Uint8Array,
  w: number,
  h: number,
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  radius = 0.3,
  exact?: Vec,
  costs?: Float64Array,
): Vec[] {
  if (!inBounds(sx, sy, w, h) || !inBounds(gx, gy, w, h)) return exact ? [exact] : [];
  if (sx === gx && sy === gy) {
    const only = exact ? [exact] : [{ x: sx + 0.5, y: sy + 0.5 }];
    return only;
  }
  const total = w * h;
  const gScore = new Float64Array(total);
  gScore.fill(Infinity);
  const came = new Int32Array(total);
  came.fill(-1);
  const closed = new Uint8Array(total);
  const start = idx(sx, sy, w);
  const goal = idx(gx, gy, w);
  gScore[start] = 0;
  const open = new Heap();
  open.push(start, octile(sx, sy, gx, gy));

  while (open.size > 0) {
    const cur = open.pop()!;
    if (closed[cur]) continue;
    if (cur === goal) break;
    closed[cur] = 1;
    const cx = cur % w;
    const cy = (cur - cx) / w;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inBounds(nx, ny, w, h) || tileBlocked(grid, w, h, nx, ny)) continue;
      if (dx !== 0 && dy !== 0) {
        if (tileBlocked(grid, w, h, cx + dx, cy) || tileBlocked(grid, w, h, cx, cy + dy)) continue;
      }
      const ni = idx(nx, ny, w);
      if (closed[ni]) continue;
      const tileCost = costs && Number.isFinite(costs[ni]) && costs[ni] > 0 ? costs[ni] : 1;
      const ng = gScore[cur] + cost * tileCost;
      if (ng < gScore[ni]) {
        gScore[ni] = ng;
        came[ni] = cur;
        open.push(ni, ng + octile(nx, ny, gx, gy));
      }
    }
  }

  if (!Number.isFinite(gScore[goal]) && start !== goal) {
    return exact ? [{ x: sx + 0.5, y: sy + 0.5 }, exact] : [];
  }

  const tiles: Vec[] = [];
  let walk = goal;
  const guard = total + 2;
  let steps = 0;
  while (walk !== -1 && steps++ < guard) {
    const tx = walk % w;
    const ty = (walk - tx) / w;
    tiles.push({ x: tx + 0.5, y: ty + 0.5 });
    if (walk === start) break;
    walk = came[walk];
  }
  tiles.reverse();
  if (exact) tiles.push(exact);
  return smooth(grid, w, h, tiles, radius, costs);
}
