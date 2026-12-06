// Completes path searches immediately so tests do not need a browser.
import { findPath } from './pathfind';
import { type World } from './world';

/** Resolve every queued search before the next tick. Tests and the headless runner use this. */
export function settlePaths(world: World): void {
  const jobs = world.takePathRequests();
  for (const job of jobs) {
    const path = findPath(
      world.grid,
      world.width,
      world.height,
      job.sx,
      job.sy,
      job.gx,
      job.gy,
      job.radius,
      { x: job.ex, y: job.ey },
      job.plug ? world.plugCost : job.enemy ? world.enemyCost : world.moveCost,
    );
    world.submitPath(job.id, path);
  }
}

export function runTicks(world: World, count: number): void {
  for (let i = 0; i < count; i++) {
    world.tick();
    settlePaths(world);
  }
}
