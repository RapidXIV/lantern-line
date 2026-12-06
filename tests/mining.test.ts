// Checks that Riggers mine Sinter at the expected rate.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { World } from '../src/sim/world';

const TARGETS: Record<number, number> = { 1: 59, 2: 118, 3: 149, 4: 149 };

function sinterPerMinute(riggers: number): number {
  const world = new World(loadGameData(), { seed: 1, miningRiggers: riggers, enableSpawner: false });
  const ids = world.entities.filter((e) => e.kind === 'rigger').map((e) => e.id);
  const seam = world.entities.find((e) => e.kind === 'seam');
  if (!seam) throw new Error('missing seam');
  world.issueOrder(ids, { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
  const hz = world.data.sim.tickHz;
  const warmup = Math.round(45 * hz);
  const measured = Math.round(240 * hz);
  runTicks(world, warmup);
  const start = world.sinter;
  runTicks(world, measured);
  return ((world.sinter - start) / measured) * hz * 60;
}

describe('mining rates', () => {
  for (const count of [1, 2, 3, 4]) {
    it(`${count} Rigger(s) on one seam`, () => {
      const rate = sinterPerMinute(count);
      const target = TARGETS[count];
      console.log(`riggers ${count}: ${rate.toFixed(1)} / min (target ${target})`);
      expect(rate).toBeGreaterThan(target * 0.95);
      expect(rate).toBeLessThan(target * 1.05);
    });
  }
});
