// Playtest P1: selection, demolish, training, pathing, and attack timing.
import { describe, expect, it } from 'vitest';
import { clearedIfEmpty } from '../src/input/selection';
import { loadGameData } from '../src/sim/data';
import { findPath } from '../src/sim/pathfind';
import { runTicks } from '../src/sim/settle';
import { World } from '../src/sim/world';

describe('selection rule', () => {
  it('clears on an empty click and keeps a click that hit something', () => {
    expect(clearedIfEmpty([1, 2], [])).toEqual([]);
    expect(clearedIfEmpty([1, 2], [9])).toBeNull();
  });
});

describe('training and demolish', () => {
  it('does not train a Carbine on the Stake', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    const before = world.sinter;
    world.issueTrain('carbine', 1);
    world.tick();
    expect(world.sinter).toBe(before);
    expect(world.production).toHaveLength(0);
  });

  it('refunds 75% while building and nothing once finished', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    const yard = world.placeBuilding('yard', 64, 60, false);
    expect(yard).toBeTruthy();
    const before = world.sinter;
    world.issueDemolish(yard!.id);
    world.tick();
    expect(yard!.dead).toBe(true);
    expect(world.sinter).toBeCloseTo(before + yard!.costS * world.data.sim.constructRefund);
    const billet = world.placeBuilding('billet', 60, 60, true);
    const mid = world.sinter;
    world.issueDemolish(billet!.id);
    world.tick();
    expect(billet!.dead).toBe(true);
    expect(world.sinter).toBeCloseTo(mid + billet!.costS * world.data.sim.finishedRefund);
    const stake = world.stake!;
    world.issueDemolish(stake.id);
    world.tick();
    expect(stake.dead).toBe(false);
  });
});

describe('pathing', () => {
  it('walks around a wall and reads the move cost', () => {
    const w = 20;
    const h = 20;
    const grid = new Uint8Array(w * h);
    const costs = new Float64Array(w * h).fill(1);
    for (let y = 1; y < h - 1; y++) grid[y * w + 10] = 1;
    const path = findPath(grid, w, h, 2.5, 10.5, 16.5, 10.5, 0.2, { x: 16.5, y: 10.5 }, costs);
    expect(path.length).toBeGreaterThan(1);
    expect(path.some((point) => Math.floor(point.x) === 10)).toBe(false);
  });

  it('sends a mixed group of 10 toward the far side of the Stake', () => {
    const world = new World(loadGameData(), { seed: 4, enableSpawner: false });
    const units = [];
    for (let i = 0; i < 5; i++) units.push(world.spawn('gaff', 'player', 34, 50 + i * 0.8));
    for (let i = 0; i < 5; i++) units.push(world.spawn('carbine', 'player', 32.5, 50 + i * 0.8));
    const start = units.reduce((sum, unit) => sum + unit.x, 0) / units.length;
    world.issueOrder(units.map((unit) => unit.id), { type: 'attackMove', x: 62, y: 52, targetId: 0, seamId: 0 });
    runTicks(world, 80);
    const later = units.reduce((sum, unit) => sum + unit.x, 0) / units.length;
    expect(later).toBeGreaterThan(start + 0.4);
    for (const unit of units) {
      expect(Math.hypot(unit.x - 46, unit.y - 46)).toBeGreaterThan(2);
    }
  });
});

describe('attack timing', () => {
  it('cancels a Carbine wind-up when a move arrives, with no cooldown spent', () => {
    const world = new World(loadGameData(), { seed: 2, enableSpawner: false });
    const carbine = world.spawn('carbine', 'player', 50, 48);
    const burr = world.spawn('burr', 'bug', 52, 48);
    const hp = burr.hp;
    world.issueOrder([carbine.id], { type: 'attack', x: burr.x, y: burr.y, targetId: burr.id, seamId: 0 });
    runTicks(world, 1);
    expect(burr.hp).toBe(hp);
    expect(carbine.windup).toBeGreaterThan(0);
    world.issueOrder([carbine.id], { type: 'move', x: 50, y: 44, targetId: 0, seamId: 0 });
    world.tick();
    expect(carbine.windup).toBe(0);
    expect(carbine.cooldown).toBe(0);
  });

  it('spends the cooldown when a melee swing misses', () => {
    const world = new World(loadGameData(), { seed: 2, enableSpawner: false });
    const gaff = world.spawn('gaff', 'player', 50, 50);
    const burr = world.spawn('burr', 'bug', 51.2, 50);
    const hp = burr.hp;
    world.issueOrder([gaff.id], { type: 'attack', x: burr.x, y: burr.y, targetId: burr.id, seamId: 0 });
    let guard = 0;
    while (gaff.windup === 0 && guard++ < 20) runTicks(world, 1);
    expect(gaff.windup).toBeGreaterThan(0);
    burr.x = 56;
    while (gaff.cooldown === 0 && guard++ < 30) runTicks(world, 1);
    expect(burr.hp).toBe(hp);
    expect(gaff.cooldown).toBeGreaterThan(0);
  });
});
