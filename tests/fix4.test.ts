// Building chain, right-click gather, and the construction and training bars.
import { describe, expect, it } from 'vitest';
import { rightClickAction } from '../src/input/orders';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { World } from '../src/sim/world';

describe('attacking units', () => {
  it('builds a Billet, a Yard, and a Range, then trains a Gaff and a Carbine', () => {
    const data = loadGameData();
    const world = new World(data, { seed: 1, enableSpawner: false });
    expect(world.sinter).toBe(300);
    world.sinter = 200;

    world.issueBuild('range', [{ x: 20, y: 74 }]);
    world.tick();
    expect(world.entities.some((entity) => entity.kind === 'range')).toBe(false);
    expect(world.notice).toBe('Requires Yard');

    world.issueBuild('billet', [{ x: 60, y: 60 }]);
    world.tick();
    const billet = world.entities.find((entity) => entity.kind === 'billet' && !entity.dead);
    expect(billet).toBeTruthy();
    const billetTime = data.structures.billet.time;
    expect(billet!.constructTotal).toBe(billetTime);
    expect(billet!.constructLeft).toBe(billetTime - 1);
    runTicks(world, billetTime - 2);
    expect(billet!.constructLeft).toBe(1);
    expect(billet!.operational).toBe(false);
    runTicks(world, 1);
    expect(billet!.constructLeft).toBe(0);
    expect(billet!.operational).toBe(true);
    expect(world.supplyCap()).toBe(20);

    world.issueBuild('yard', [{ x: 64, y: 60 }]);
    world.tick();
    expect(world.entities.some((entity) => entity.kind === 'yard')).toBe(false);
    expect(world.notice).toBe('Not enough Sinter');

    world.sinter = 500;
    world.issueBuild('yard', [{ x: 64, y: 60 }]);
    world.tick();
    const yard = world.entities.find((entity) => entity.kind === 'yard' && !entity.dead)!;
    runTicks(world, data.structures.yard.time - 1);
    expect(yard.operational).toBe(true);

    world.issueBuild('range', [{ x: 20, y: 74 }]);
    world.tick();
    const range = world.entities.find((entity) => entity.kind === 'range' && !entity.dead)!;
    runTicks(world, data.structures.range.time - 1);
    expect(range.operational).toBe(true);

    world.issueTrain('gaff', 1, yard.id);
    world.tick();
    expect(yard.queue).toHaveLength(1);
    expect(yard.queue[0].remaining).toBe(yard.queue[0].total);
    runTicks(world, yard.queue[0].total);
    const gaff = world.entities.find((entity) => entity.kind === 'gaff' && !entity.dead);
    expect(gaff).toBeTruthy();
    expect(Math.hypot(gaff!.x - yard.x, gaff!.y - yard.y)).toBeLessThan(6);
    world.issueOrder([gaff!.id], { type: 'move', x: gaff!.x + 3, y: gaff!.y, targetId: 0, seamId: 0 });
    world.tick();
    expect(gaff!.hasGoal).toBe(true);

    world.issueTrain('carbine', 1, range.id);
    world.tick();
    const carbineTime = range.queue[0].total;
    expect(range.queue[0].remaining).toBe(carbineTime);
    world.issueCancel(0, range.id);
    world.tick();
    expect(range.queue).toHaveLength(0);
    const afterCancel = world.sinter;
    world.issueTrain('carbine', 1, range.id);
    world.tick();
    expect(world.sinter).toBe(afterCancel - 50);
    runTicks(world, carbineTime);
    const carbine = world.entities.find((entity) => entity.kind === 'carbine' && !entity.dead);
    expect(carbine).toBeTruthy();
    expect(Math.hypot(carbine!.x - range.x, carbine!.y - range.y)).toBeLessThan(6);
    world.issueOrder([carbine!.id], { type: 'move', x: carbine!.x + 3, y: carbine!.y, targetId: 0, seamId: 0 });
    world.tick();
    expect(carbine!.hasGoal).toBe(true);
  });
});

describe('right-click gather', () => {
  it('gathers Sinter and Sedge, moves on ground, and attacks an enemy', () => {
    const data = loadGameData();
    const nodes = data.resources.nodes;
    const world = new World(data, { seed: 1, enableSpawner: false });
    const rigger = world.entities.find((entity) => entity.kind === 'rigger' && !entity.dead)!;
    const seam = world.entities.find((entity) => entity.kind === 'seam' && !entity.dead)!;
    const thicket = world.entities.find((entity) => entity.kind === 'thicket' && !entity.dead)!;

    expect(rightClickAction(null, nodes)).toBe('move');
    const startX = rigger.x;
    world.issueOrder([rigger.id], { type: 'move', x: rigger.x + 3, y: rigger.y, targetId: 0, seamId: 0 });
    runTicks(world, 30);
    expect(rigger.x).not.toBeCloseTo(startX, 1);

    expect(rightClickAction(seam, nodes)).toBe('gather');
    const beforeSinter = world.sinter;
    world.issueOrder([rigger.id], { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
    world.tick();
    expect(rigger.job === 'toSeam' || rigger.job === 'mining').toBe(true);
    let guard = 0;
    while (world.sinter <= beforeSinter && guard++ < 4000) runTicks(world, 20);
    expect(world.sinter).toBeGreaterThan(beforeSinter);

    expect(rightClickAction(thicket, nodes)).toBe('gather');
    const beforeSedge = world.sedge;
    world.issueOrder([rigger.id], { type: 'gather', x: thicket.x, y: thicket.y, targetId: 0, seamId: thicket.id });
    world.tick();
    expect(rigger.seamId).toBe(thicket.id);
    guard = 0;
    while (world.sedge <= beforeSedge && guard++ < 4000) runTicks(world, 20);
    expect(world.sedge).toBeGreaterThan(beforeSedge);

    const carbine = world.spawn('carbine', 'player', rigger.x + 1, rigger.y);
    world.issueOrder([rigger.id, carbine.id], { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
    world.tick();
    expect(rigger.job === 'toSeam' || rigger.job === 'mining' || rigger.job === 'waiting').toBe(true);
    expect(carbine.job).toBe('none');
    expect(carbine.hasGoal).toBe(true);

    const burr = world.spawn('burr', 'bug', carbine.x + 1.2, carbine.y);
    expect(rightClickAction(burr, nodes)).toBe('attack');
    const hp = burr.hp;
    world.issueOrder([carbine.id], { type: 'attack', x: burr.x, y: burr.y, targetId: burr.id, seamId: 0 });
    runTicks(world, 40);
    expect(burr.hp).toBeLessThan(hp);
  });
});

describe('progress bars', () => {
  it('matches the build time and the train time, and a cancel refunds in full', () => {
    const data = loadGameData();
    const world = new World(data, { seed: 3, enableSpawner: false });
    world.sinter = 400;
    const time = data.structures.billet.time;
    world.issueBuild('billet', [{ x: 60, y: 60 }]);
    const fraction = (left: number) => 1 - left / time;
    expect(fraction(time)).toBe(0);
    world.tick();
    const billet = world.entities.find((entity) => entity.kind === 'billet')!;
    expect(fraction(billet.constructLeft)).toBeCloseTo(1 / time);
    runTicks(world, time - 1);
    expect(billet.constructLeft).toBe(0);
    expect(fraction(0)).toBe(1);
    expect(billet.operational).toBe(true);

    const paid = world.sinter;
    world.issueTrain('rigger', 1);
    world.tick();
    const item = world.production[0];
    expect(item.remaining).toBe(item.total);
    expect(1 - item.remaining / item.total).toBe(0);
    world.issueCancel();
    world.tick();
    expect(world.production).toHaveLength(0);
    expect(world.sinter).toBe(paid);
  });
});
