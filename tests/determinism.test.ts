// Checks that the same seed and orders always end on the same result.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { settlePaths } from '../src/sim/settle';
import { hashState, World } from '../src/sim/world';

function scripted(seed: number): { mid: string; end: string } {
  const world = new World(loadGameData(), { seed, enableSpawner: true });
  const riggers = world.entities.filter((e) => e.kind === 'rigger').map((e) => e.id);
  const seam = world.entities.find((e) => e.kind === 'seam');
  let mid = '';
  for (let tick = 0; tick < 5000; tick++) {
    if (tick === 5 && seam) {
      world.issueOrder(riggers, { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
    }
    if (tick === 800) world.issueTrain('rigger', 1);
    if (tick === 2000) {
      world.issueOrder(riggers.slice(0, 2), { type: 'move', x: 40, y: 40, targetId: 0, seamId: 0 });
    }
    world.tick();
    settlePaths(world);
    if (tick === 2600) mid = hashState(world);
  }
  return { mid, end: hashState(world) };
}

describe('determinism', () => {
  it('matches after 5,000 ticks with the same seed and orders', () => {
    expect(scripted(7)).toEqual(scripted(7));
  });

  it('diverges when the seed changes', () => {
    expect(scripted(7).mid).not.toBe(scripted(8).mid);
  });
});
