// Searches for walking paths on a background thread.
import { findPath } from '../sim/pathfind';

interface FindJob {
  id: number;
  sx: number;
  sy: number;
  gx: number;
  gy: number;
  ex: number;
  ey: number;
  radius: number;
}

let grid = new Uint8Array(0);
let costs = new Float64Array(0);
let width = 0;
let height = 0;

self.onmessage = (event: MessageEvent) => {
  const msg = event.data as
    | { type: 'grid'; w: number; h: number; cells: Uint8Array; costs?: Float64Array }
    | { type: 'find'; jobs: FindJob[] };
  if (msg.type === 'grid') {
    width = msg.w;
    height = msg.h;
    grid = new Uint8Array(msg.cells);
    costs = msg.costs ? new Float64Array(msg.costs) : new Float64Array(width * height).fill(1);
    return;
  }
  const results = msg.jobs.map((job) => ({
    id: job.id,
    path: findPath(grid, width, height, job.sx, job.sy, job.gx, job.gy, job.radius, { x: job.ex, y: job.ey }, costs),
  }));
  self.postMessage({ type: 'paths', results });
};
