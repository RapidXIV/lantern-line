// Checks the three playtest fixes: rally marker, group clump, and keeping a selection.
import { describe, expect, it } from 'vitest';
import { clearedIfEmpty } from '../src/input/selection';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { World } from '../src/sim/world';

describe('rally marker', () => {
  it('appears when a rally is set, pulses, and hides when the Stake is not selected', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    const opener = world.rallyMarker(true);
    expect(opener).not.toBeNull();
    expect(opener!.pulse).toBe(false);
    const seam = world.entities.find((entity) => entity.kind === 'seam');
    expect(seam).toBeTruthy();
    world.issueRally(1, 1, seam!.id);
    runTicks(world, 1);
    const shown = world.rallyMarker(true);
    expect(shown).not.toBeNull();
    expect(shown!.x).toBeCloseTo(seam!.x);
    expect(shown!.y).toBeCloseTo(seam!.y);
    expect(shown!.pulse).toBe(true);
    expect(world.rallyMarker(false)).toBeNull();
    // 1.0 second is about 23 ticks. Fourteen more ticks is still inside the pulse.
    runTicks(world, 14);
    expect(world.rallyMarker(true)!.pulse).toBe(true);
    runTicks(world, 10);
    expect(world.rallyMarker(true)!.pulse).toBe(false);
    expect(world.rallyMarker(true)!.x).toBeCloseTo(seam!.x);
  });
});

describe('group move clump', () => {
  it('settles a group in a tight clump without overlap or jitter', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    const units = world.entities.filter((entity) => entity.kind === 'rigger').slice(0, 4);
    expect(units.length).toBe(4);
    const target = { x: 52, y: 60 };
    units.forEach((unit, index) => {
      unit.x = 50 + index * 2;
      unit.y = 70;
      unit.prevX = unit.x;
      unit.prevY = unit.y;
      unit.vx = 0;
      unit.vy = 0;
    });
    world.issueOrder(units.map((unit) => unit.id), { type: 'move', x: target.x, y: target.y, targetId: 0, seamId: 0 });
    runTicks(world, 500);
    for (const unit of units) {
      expect(unit.hasGoal, `unit ${unit.id} still moving`).toBe(false);
      expect(Math.hypot(unit.x - target.x, unit.y - target.y)).toBeLessThan(1.6);
    }
    for (let i = 0; i < units.length; i++) {
      for (let j = i + 1; j < units.length; j++) {
        const gap = Math.hypot(units[i].x - units[j].x, units[i].y - units[j].y);
        const need = world.data.sim.clumpSpacing * (units[i].radius + units[j].radius);
        expect(gap).toBeGreaterThanOrEqual(need - 0.05);
      }
    }
    const settled = units.map((unit) => ({ x: unit.x, y: unit.y }));
    runTicks(world, 40);
    units.forEach((unit, index) => {
      expect(Math.hypot(unit.x - settled[index].x, unit.y - settled[index].y)).toBeLessThan(0.08);
    });
  });
});

describe('empty ground selection', () => {
  it('clears the selection on an empty click and an empty drag', () => {
    const selected = [4, 8, 9];
    expect(clearedIfEmpty(selected, [])).toEqual([]);
    expect(clearedIfEmpty(selected, [2])).toBeNull();
  });
});
