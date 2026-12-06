// Training from the Stake, Yard, and Range, plus repeated move clicks.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { runTicks, settlePaths } from '../src/sim/settle';
import { type Entity, World } from '../src/sim/world';

describe('training', () => {
  it('trains a Rigger, a Gaff, and a Carbine from the right buildings', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    expect(world.supplyUsed()).toBe(6);
    expect(world.supplyCap()).toBe(12);
    world.issueTrain('rigger', 1);
    world.tick();
    expect(world.production).toHaveLength(1);
    runTicks(world, 280);
    const riggers = world.entities.filter((entity) => entity.kind === 'rigger' && !entity.dead);
    expect(riggers).toHaveLength(7);
    expect(world.supplyUsed()).toBe(7);
    expect(Math.hypot(riggers[6].x - world.stake!.x, riggers[6].y - world.stake!.y)).toBeLessThan(6);

    world.sinter = 800;
    const billet = world.placeBuilding('billet', 60, 60, true);
    expect(billet).not.toBeNull();
    expect(world.supplyCap()).toBe(20);
    const yard = world.placeBuilding('yard', 64, 60, true)!;
    world.issueTrain('gaff', 1, yard.id);
    world.tick();
    expect(yard.queue).toHaveLength(1);
    runTicks(world, 420);
    const gaff = world.entities.find((entity) => entity.kind === 'gaff' && !entity.dead);
    expect(gaff).toBeTruthy();
    expect(Math.hypot(gaff!.x - yard.x, gaff!.y - yard.y)).toBeLessThan(6);

    const range = world.placeBuilding('range', 20, 74, true)!;
    world.issueTrain('carbine', 1, range.id);
    world.tick();
    expect(range.queue).toHaveLength(1);
    runTicks(world, 420);
    const carbine = world.entities.find((entity) => entity.kind === 'carbine' && !entity.dead);
    expect(carbine).toBeTruthy();
    expect(Math.hypot(carbine!.x - range.x, carbine!.y - range.y)).toBeLessThan(6);
  });

  it('refuses a broke train and a train at the supply cap, and refunds a cancel', () => {
    const world = new World(loadGameData(), { seed: 2, enableSpawner: false });
    world.sinter = 0;
    world.issueTrain('rigger', 1);
    world.tick();
    expect(world.production).toHaveLength(0);
    expect(world.notice).toBe('Not enough Sinter');

    world.sinter = 200;
    world.issueTrain('rigger', 1);
    world.tick();
    expect(world.production).toHaveLength(1);
    world.issueCancel();
    world.tick();
    expect(world.production).toHaveLength(0);
    expect(world.sinter).toBe(200);

    for (let i = 0; i < 6; i++) world.spawn('carbine', 'player', 8 + i, 8);
    expect(world.supplyUsed()).toBe(12);
    world.issueTrain('rigger', 1);
    world.tick();
    expect(world.production).toHaveLength(1);
    expect(world.production[0].remaining).toBe(world.production[0].total);
    expect(world.notice).toBe('Supply blocked — build a Billet');
  });
});

describe('repeated move clicks', () => {
  it('arrives like one click when the same point is spammed, nudged, or shift-queued', () => {
    const once = march('same', false);
    const spam = march('same', true);
    const nudged = march('near', true);
    const queued = march('shift', true);
    const limit = Math.round(0.5 * loadGameData().sim.tickHz);
    expect(Math.abs(spam.ticks - once.ticks)).toBeLessThanOrEqual(limit);
    expect(Math.abs(nudged.ticks - once.ticks)).toBeLessThanOrEqual(limit);
    expect(Math.abs(queued.ticks - once.ticks)).toBeLessThanOrEqual(limit);
    expect(spam.reverses).toBeLessThanOrEqual(1);
    expect(nudged.reverses).toBeLessThanOrEqual(1);
    expect(queued.reverses).toBeLessThanOrEqual(1);
  });
});

function march(kind: 'same' | 'near' | 'shift', repeat: boolean): { ticks: number; reverses: number } {
  const world = new World(loadGameData(), { seed: 4, enableSpawner: false });
  const units = Array.from({ length: 12 }, (_, index) => world.spawn('carbine', 'player', 8 + (index % 4) * 1.4, 78 + Math.floor(index / 4) * 1.4));
  const goal = { x: 16, y: 62 };
  const order = (x: number, y: number, queue: boolean) => {
    world.issueOrder(
      units.map((unit) => unit.id),
      { type: 'move', x, y, targetId: 0, seamId: 0, queue },
    );
  };
  order(goal.x, goal.y, false);
  const heading = units.map(() => ({ x: 0, y: 0, ready: false, reverses: 0 }));
  let ticks = 0;
  let extra = 0;
  for (; ticks < 500; ticks++) {
    world.tick();
    settlePaths(world);
    extra++;
    if (repeat && extra === 2 && ticks < 40) {
      extra = 0;
      const jx = kind === 'near' || kind === 'shift' ? ((ticks % 5) - 2) * 0.35 : 0;
      const jy = kind === 'near' || kind === 'shift' ? ((ticks % 3) - 1) * 0.3 : 0;
      order(goal.x + jx, goal.y + jy, kind === 'shift');
    }
    noteHeading(units, heading);
    if (units.every((unit) => !unit.hasGoal && Math.hypot(unit.x - goal.x, unit.y - goal.y) < 3.2)) break;
  }
  return { ticks, reverses: Math.max(...heading.map((item) => item.reverses)) };
}

function noteHeading(units: Entity[], heading: { x: number; y: number; ready: boolean; reverses: number }[]): void {
  units.forEach((unit, index) => {
    const note = heading[index];
    const dx = unit.x - unit.prevX;
    const dy = unit.y - unit.prevY;
    if (dx * dx + dy * dy < 0.0004) return;
    if (note.ready && dx * note.x + dy * note.y < 0) note.reverses++;
    note.x = dx;
    note.y = dy;
    note.ready = true;
  });
}
