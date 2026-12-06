// Playtest P2: training spread, Flare, and units pushed out of a building.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { World } from '../src/sim/world';

describe('training spread', () => {
  it('splits six presses across three Yards as 2, 2 and 2', () => {
    const world = new World(loadGameData(), { seed: 2, enableSpawner: false });
    world.sinter = 1000;
    world.placeBuilding('billet', 80, 80, true);
    const yards = [60, 64, 68].map((y) => world.placeBuilding('yard', 84, y, true));
    expect(yards.every((yard) => yard && yard.operational)).toBe(true);
    const ids = yards.map((yard) => yard!.id);
    for (let press = 0; press < 6; press++) {
      const id = world.bestTrainBuilding('gaff', ids);
      world.issueTrain('gaff', 1, id);
    }
    runTicks(world, 1);
    const lengths = ids.map((id) => world.byId(id)!.queue.length);
    expect(lengths).toEqual([2, 2, 2]);
  });
});

describe('flare', () => {
  it('reveals a high tile anywhere on the map and then waits out its cooldown', () => {
    const world = new World(loadGameData(), { seed: 3, enableSpawner: false });
    const x = 80.5;
    const y = 80.5;
    const cell = Math.floor(y) * world.width + Math.floor(x);
    world.fog[cell] = 0;
    world.elevation[cell] = 1;
    world.issueFlare(x, y);
    runTicks(world, 1);
    expect(world.flares).toHaveLength(1);
    expect(world.fog[cell]).toBe(2);
    world.issueFlare(x + 2, y);
    runTicks(world, 1);
    expect(world.flares).toHaveLength(1);
    expect(world.notice.startsWith(world.data.strings.flareRecharging)).toBe(true);
  });
});

describe('trapped units', () => {
  it('pushes a Gaff out from under a new Sconce', () => {
    const world = new World(loadGameData(), { seed: 4, enableSpawner: false });
    const gaff = world.spawn('gaff', 'player', 80.5, 80.5);
    const sconce = world.placeBuilding('sconce', 80, 80, true);
    expect(sconce).not.toBeNull();
    expect(gaff.x < 80 || gaff.x >= 82 || gaff.y < 80 || gaff.y >= 82).toBe(true);
    gaff.x = 80.5;
    gaff.y = 80.5;
    gaff.hasGoal = true;
    gaff.goalX = 90;
    gaff.goalY = 80;
    runTicks(world, 3);
    expect(gaff.x < 80 || gaff.x >= 82 || gaff.y < 80 || gaff.y >= 82).toBe(true);
    expect(gaff.wedged).toBe(false);
  });
});

describe('finished walls', () => {
  it('refunds half the Sedge when a finished Wattle is demolished', () => {
    const world = new World(loadGameData(), { seed: 5, enableSpawner: false });
    const wall = world.placeBuilding('wattle', 20, 80, true);
    expect(wall).not.toBeNull();
    const before = world.sedge;
    world.issueDemolish(wall!.id);
    runTicks(world, 1);
    expect(world.sedge).toBeCloseTo(before + wall!.costD * world.data.sim.terrainRefund);
  });
});

describe('repeat move', () => {
  it('keeps the path when the new order is within one tile', () => {
    const world = new World(loadGameData(), { seed: 6, enableSpawner: false });
    const carbine = world.spawn('carbine', 'player', 30, 70);
    const order = { type: 'move' as const, x: 40, y: 70, targetId: 0, seamId: 0 };
    world.issueOrder([carbine.id], order);
    runTicks(world, 5);
    const path = carbine.path;
    const facing = carbine.facing;
    world.issueOrder([carbine.id], { ...order, x: 40.4, y: 70.2 });
    runTicks(world, 1);
    expect(carbine.path).toBe(path);
    expect(carbine.facing).toBe(facing);
  });
});
