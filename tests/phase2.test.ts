// Phase 2 checks: wave budgets, gates, vision, stutter-step, and the W10 pack.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { edgeGap } from '../src/sim/rules';
import { runTicks, settlePaths } from '../src/sim/settle';
import { type Entity, World } from '../src/sim/world';
import { rosterThreat, waveBudget, waveRoster } from '../src/sim/waves';

const BUDGETS = [10, 17, 27, 38, 74, 65, 80, 97, 114, 212];

describe('wave budgets', () => {
  it('matches the W1–W10 table and the later boss packs', () => {
    BUDGETS.forEach((budget, index) => expect(waveBudget(index + 1)).toBe(budget));
    const w1 = waveRoster(1);
    expect(w1.burr).toBe(10);
    const w5 = waveRoster(5);
    expect(w5.hardened).toBe(2);
    expect(w5.scute).toBe(3);
    expect(w5.quill).toBe(9);
    expect(w5.burr).toBe(32);
    expect(w5.elite).toBe(true);
    const w10 = waveRoster(10);
    expect(w10.scute).toBe(11);
    expect(w10.quill).toBe(28);
    expect(w10.burr).toBe(67);
    expect(w10.packScute).toBe(9);
    expect(w10.packQuill).toBe(3);
    expect(w10.packBurr).toBe(3);
    expect(rosterThreat(w10)).toBe(212);
    const w20 = waveRoster(20);
    expect(w20.packScute).toBe(12);
    expect(w20.packQuill).toBe(4);
    expect(w20.packBurr).toBe(4);
    const w30 = waveRoster(30);
    expect(w30.packScute).toBe(15);
    expect(w30.packQuill).toBe(5);
    expect(w30.packBurr).toBe(5);
  });
});

describe('supply', () => {
  it('starts at 6/12 and a Billet raises the cap to 20', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    expect(world.supplyUsed()).toBe(6);
    expect(world.supplyCap()).toBe(12);
    expect(world.sedge).toBe(60);
    expect(world.naphtha).toBe(0);
    const billet = world.placeBuilding('billet', 60, 60, true);
    expect(billet).not.toBeNull();
    expect(world.supplyCap()).toBe(20);
  });
});

describe('gate transit', () => {
  it('lets a 1-tile clump through an open gate and stops a Scute', () => {
    const world = new World(loadGameData(), { seed: 3, enableSpawner: false });
    const harden = (x: number, y: number) => {
      const wall = world.placeBuilding('wattle', x, y, true);
      expect(wall, `wattle ${x},${y}`).not.toBeNull();
      wall!.hp = 8000;
      wall!.maxHp = 8000;
    };
    for (let x = 70; x <= 78; x++) {
      if (x !== 74) harden(x, 72);
      harden(x, 80);
    }
    for (let y = 73; y <= 79; y++) {
      harden(70, y);
      harden(78, y);
    }
    const gate = world.placeBuilding('gate', 74, 72, true);
    expect(gate).not.toBeNull();
    gate!.hp = 8000;
    const carbines = [0, 1, 2, 3].map((i) => world.spawn('carbine', 'player', 73.2 + (i % 2), 75 + Math.floor(i / 2)));
    const order = { type: 'move' as const, x: 74.5, y: 66, targetId: 0, seamId: 0 };
    world.issueOrder(carbines.map((unit) => unit.id), order);
    runTicks(world, 450);
    for (const unit of carbines) {
      expect(unit.dead, 'carbine died in the gate').toBe(false);
      expect(unit.y, 'carbine did not pass the gate').toBeLessThan(72);
    }
    // Walk the Carbines clear. Once they arrive they would shoot, and this check is about the gate.
    world.issueOrder(
      carbines.map((unit) => unit.id),
      { type: 'move', x: 74.5, y: 50, targetId: 0, seamId: 0 },
    );
    runTicks(world, 120);
    const scute = world.spawn('scute', 'bug', 74.5, 76);
    world.issueOrder([scute.id], order);
    runTicks(world, 300);
    expect(scute.dead, 'scute broke the wall').toBe(false);
    expect(scute.y, 'scute slipped through the gate').toBeGreaterThan(73);
  });

  it('refuses a gate on a corner', () => {
    const world = new World(loadGameData(), { seed: 4, enableSpawner: false });
    world.sinter = 500;
    const corner = world.placeBuilding('wattle', 20, 80, true)!;
    world.placeBuilding('wattle', 19, 80, true);
    world.placeBuilding('wattle', 20, 81, true);
    world.issueGate(corner.id);
    world.tick();
    expect(corner.kind).toBe('wattle');
  });
});

describe('high ground vision', () => {
  it('lets a plateau Sconce shoot down and hides a high Quill from low ground', () => {
    const world = new World(loadGameData(), { seed: 5, enableSpawner: false });
    const sconce = world.placeBuilding('sconce', 16, 23, true);
    expect(sconce).not.toBeNull();
    const burr = world.spawn('burr', 'bug', 17.5, 27.2);
    const before = burr.hp;
    runTicks(world, 80);
    expect(burr.hp).toBeLessThan(before);

    const quill = world.spawn('quill', 'bug', 26.2, 23.8);
    const carbine = world.spawn('carbine', 'player', 26.2, 26.4);
    const quillHp = quill.hp;
    runTicks(world, 40);
    expect(world.sees(carbine, quill)).toBe(false);
    expect(quill.hp).toBe(quillHp);
    carbine.x = 24.2;
    carbine.y = 23.8;
    carbine.prevX = carbine.x;
    carbine.prevY = carbine.y;
    runTicks(world, 40);
    expect(world.sees(carbine, quill)).toBe(true);
    expect(quill.hp).toBeLessThan(quillHp);
  });
});

describe('stutter-step', () => {
  it('takes less damage than attack-move and still wins', () => {
    const standing = fightBurrs('attack');
    const stutter = fightBurrs('stutter');
    console.log(
      `stutter-step damage taken ${stutter.taken.toFixed(1)} dealt ${stutter.dealt.toFixed(1)} kills ${stutter.kills} in ${stutter.ticks} ticks, lost ${stutter.lost}; attack-move damage taken ${standing.taken.toFixed(1)} dealt ${standing.dealt.toFixed(1)} kills ${standing.kills} in ${standing.ticks} ticks, lost ${standing.lost}`,
    );
    expect(stutter.kills).toBeGreaterThan(0);
    expect(stutter.taken).toBeLessThan(standing.taken);
    expect(stutter.lost).toBeLessThanOrEqual(standing.lost);
    expect(stutter.cleared).toBe(true);
    expect(stutter.ticks).toBeLessThanOrEqual(standing.ticks + 80);
  });
});

describe('W10 reference', () => {
  it('holds with the listed army, and the under-built pack dies once stragglers can walk', () => {
    const held = fightPack(true);
    const failed = fightPack(false);
    console.log(
      `W10 pack hold=${held.holds} ticks=${held.ticks} losses=${held.losses} stake=${held.stakeHp.toFixed(0)} bugs=${held.bugs}; under-built hold=${failed.holds} ticks=${failed.ticks} losses=${failed.losses} stake=${failed.stakeHp.toFixed(0)} bugs=${failed.bugs}`,
    );
    expect(held.holds).toBe(true);
    // The old fail was two Scutes jammed on the first path point. They now walk in and die.
    expect(failed.holds).toBe(true);
    expect(failed.bugs).toBe(0);
    expect(failed.stakeHp).toBeGreaterThan(0);
  }, 60000);
});

function fightBurrs(mode: 'attack' | 'stutter'): { taken: number; dealt: number; kills: number; ticks: number; lost: number; cleared: boolean } {
  const world = new World(loadGameData(), { seed: 9, enableSpawner: false });
  const carbines = [0, 1, 2, 3].map((i) => world.spawn('carbine', 'player', 12 + i * 1.2, 78));
  const burrs = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => world.spawn('burr', 'bug', 11.5 + (i % 4) * 1.1, 74.5 + Math.floor(i / 4)));
  const start = carbines.reduce((sum, unit) => sum + unit.hp, 0);
  const bugStart = burrs.reduce((sum, bug) => sum + bug.hp, 0);
  if (mode === 'attack') {
    world.issueOrder(
      carbines.map((unit) => unit.id),
      { type: 'attackMove', x: 13.5, y: 74, targetId: 0, seamId: 0 },
    );
  }
  const fired = new Map<number, number>();
  let ticks = 0;
  for (; ticks < 700; ticks++) {
    world.tick();
    settlePaths(world);
    if (burrs.every((bug) => bug.dead)) break;
    if (mode !== 'stutter') continue;
    for (const unit of carbines) {
      if (unit.dead) continue;
      if (unit.attackTick > (fired.get(unit.id) ?? -1)) {
        fired.set(unit.id, unit.attackTick);
        world.issueOrder([unit.id], { type: 'move', x: unit.x, y: unit.y + 1.4, targetId: 0, seamId: 0 });
      } else if (unit.cooldown === 0 && unit.windup === 0) {
        const target = nearest(unit, burrs);
        if (target) world.issueOrder([unit.id], { type: 'attack', x: target.x, y: target.y, targetId: target.id, seamId: 0 });
      }
    }
  }
  const taken = carbines.reduce((sum, unit) => sum + (start / carbines.length - (unit.dead ? 0 : unit.hp)), 0);
  const dealt = bugStart - burrs.reduce((sum, bug) => sum + (bug.dead ? 0 : bug.hp), 0);
  const kills = burrs.filter((bug) => bug.dead).length;
  return { taken, dealt, kills, ticks, lost: carbines.filter((unit) => unit.dead).length, cleared: burrs.every((bug) => bug.dead) };
}

function nearest(unit: Entity, bugs: Entity[]): Entity | null {
  let best: Entity | null = null;
  let dist = Infinity;
  for (const bug of bugs) {
    if (bug.dead) continue;
    const gap = Math.hypot(bug.x - unit.x, bug.y - unit.y);
    if (gap < dist) {
      dist = gap;
      best = bug;
    }
  }
  return best;
}

function fightPack(full: boolean): { holds: boolean; ticks: number; losses: number; stakeHp: number; bugs: number } {
  const world = new World(loadGameData(), { seed: 11, enableSpawner: false });
  world.sinter = 20000;
  world.naphtha = 5000;
  world.placeBuilding('yard', 70, 70, true);
  world.placeBuilding('range', 74, 70, true);
  world.placeBuilding('derrick', 60, 42, true);
  world.placeBuilding('ledger', 78, 70, true);
  world.placeBuilding('pit', 82, 70, true);
  const defenders: Entity[] = [];
  const finish = (entity: Entity | null, path = '') => {
    expect(entity).not.toBeNull();
    if (path) {
      world.issueUpgrade(entity!.id, path);
      world.tick();
      settlePaths(world);
      entity!.constructLeft = 1;
      world.tick();
      settlePaths(world);
    }
    defenders.push(entity!);
  };
  if (full) {
    finish(world.placeBuilding('sconce', 24, 42, true), 'hail');
    finish(world.placeBuilding('sconce', 24, 46, true), 'hail');
    finish(world.placeBuilding('sconce', 24, 50, true), 'hail');
    finish(world.placeBuilding('sconce', 28, 42, true), 'hail');
    finish(world.placeBuilding('sconce', 28, 48, true), 'hail');
    finish(world.placeBuilding('sconce', 32, 42, true), 'lens');
    finish(world.placeBuilding('sconce', 32, 46, true), 'lens');
    finish(world.placeBuilding('sconce', 32, 50, true), 'lens');
    finish(world.placeBuilding('sconce', 32, 54, true), 'lens');
    finish(world.placeBuilding('sconce', 36, 44, true), 'pitch');
    finish(world.placeBuilding('sconce', 36, 48, true), 'pitch');
    finish(world.placeBuilding('sconce', 28, 52, true));
    finish(world.placeBuilding('sconce', 36, 52, true));
    finish(world.placeBuilding('sconce', 24, 54, true));
    for (let i = 0; i < 32; i++) defenders.push(world.spawn('carbine', 'player', 40 + (i % 8) * 0.7, 43 + Math.floor(i / 8) * 0.8));
    for (let i = 0; i < 10; i++) defenders.push(world.spawn('gaff', 'player', 21.5, 43 + i * 1.1));
  } else {
    finish(world.placeBuilding('sconce', 24, 46, true), 'hail');
    finish(world.placeBuilding('sconce', 28, 46, true), 'hail');
    finish(world.placeBuilding('sconce', 32, 46, true));
    finish(world.placeBuilding('sconce', 36, 46, true));
    for (let i = 0; i < 20; i++) defenders.push(world.spawn('carbine', 'player', 40 + (i % 5) * 0.8, 44 + Math.floor(i / 5) * 0.9));
    for (let i = 0; i < 8; i++) defenders.push(world.spawn('gaff', 'player', 21.5, 44 + i * 1.2));
  }
  const bugs: Entity[] = [];
  for (let i = 0; i < 9; i++) bugs.push(world.spawn('scute', 'bug', 16, 40 + i * 1.7));
  for (let i = 0; i < 3; i++) bugs.push(world.spawn('quill', 'bug', 13, 44 + i * 2));
  for (let i = 0; i < 3; i++) bugs.push(world.spawn('burr', 'bug', 18, 45 + i * 2));
  let ticks = 0;
  for (; ticks < 2016; ticks++) {
    world.tick();
    settlePaths(world);
    const stakeDead = world.stake?.dead === true;
    const clear = bugs.every((bug) => bug.dead);
    if (stakeDead || clear) break;
  }
  const stake = world.stake!;
  const losses = defenders.filter((unit) => unit.dead).length;
  let stuckCount = 0;
  for (const bug of bugs) {
    if (bug.dead) continue;
    const target = world.byId(bug.targetId);
    const foe = target && !target.dead ? target : stake;
    const gap = edgeGap(bug.x, bug.y, bug.radius, foe.x, foe.y, foe.radius);
    const pathLen = bug.path ? bug.path.length : -1;
    if (bug.wedged) stuckCount++;
    console.log(
      `enemy ${bug.name} at ${bug.x.toFixed(1)},${bug.y.toFixed(1)} goalAt ${bug.goalX.toFixed(1)},${bug.goalY.toFixed(1)} vel=${Math.hypot(bug.vx, bug.vy).toFixed(2)} state=${bug.anim} stuck=${bug.stuck} repaths=${bug.repaths} target=${target && !target.dead ? target.name : 'none'} path=${pathLen} edge=${gap.toFixed(2)} reach=${bug.range}`,
    );
  }
  console.log(`W10 ${full ? 'full' : 'under-built'} stuckCount=${stuckCount} ticks=${ticks}`);
  expect(stuckCount).toBe(0);
  return { holds: !stake.dead && bugs.every((bug) => bug.dead), ticks, losses, stakeHp: stake.hp, bugs: bugs.filter((bug) => !bug.dead).length };
}
