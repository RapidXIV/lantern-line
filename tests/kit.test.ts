// Wave 10 kits. One seed of each is part of check. The old pack fight stays in phase2.test.ts.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { type Entity, World } from '../src/sim/world';
import { liveRoster } from '../src/sim/waves';

const data = loadGameData();

function place(world: World, kind: string, x: number, y: number, path = ''): Entity {
  const entity = world.placeBuilding(kind, x, y, true);
  if (!entity) throw new Error(`could not place ${kind} at ${x},${y}`);
  if (path) {
    world.issueUpgrade(entity.id, path);
    runTicks(world, 1);
    entity.constructLeft = 1;
    runTicks(world, 1);
  }
  return entity;
}

function fight(seed: number, kit: 'a' | 'mid' | 'small'): { hold: boolean; ticks: number; stuck: number; bugs: number; stakeHp: number; contact: number } {
  const world = new World(data, { seed, enableSpawner: false, map: '3a' });
  world.sinter = 20000;
  world.naphtha = 5000;
  place(world, 'yard', 70, 70);
  place(world, 'range', 74, 70);
  place(world, 'derrick', 60, 42);
  place(world, 'ledger', 78, 70);
  place(world, 'pit', 82, 70);
  const counts = kit === 'a'
    ? { hail: 7, lens: 5, pitch: 3, base: 4, carbine: 42, gaff: 13 }
    : kit === 'mid'
      ? { hail: 5, lens: 4, pitch: 2, base: 3, carbine: 32, gaff: 10 }
      : { hail: 2, lens: 0, pitch: 0, base: 2, carbine: 20, gaff: 8 };
  const spots = [
    [24, 42], [24, 46], [24, 50], [28, 42], [28, 46], [28, 50],
    [32, 42], [32, 46], [32, 50], [32, 54], [36, 42], [36, 46],
    [36, 50], [36, 54], [28, 56], [32, 58], [36, 58], [24, 58], [28, 60],
  ];
  let n = 0;
  const spot = () => {
    const at = spots[n] ?? [24 + (n % 4) * 4, 64];
    n += 1;
    return { x: at[0], y: at[1] };
  };
  const put = (path = '') => {
    const at = spot();
    place(world, 'sconce', at.x, at.y, path);
  };
  for (let i = 0; i < counts.hail; i++) put('hail');
  for (let i = 0; i < counts.lens; i++) put('lens');
  for (let i = 0; i < counts.pitch; i++) put('pitch');
  for (let i = 0; i < counts.base; i++) put();
  for (let i = 0; i < counts.carbine; i++) world.spawn('carbine', 'player', 34 + (i % 7) * 0.8, 44 + Math.floor(i / 7) * 0.8);
  for (let i = 0; i < counts.gaff; i++) world.spawn('gaff', 'player', 22, 42 + i * 0.9);
  const roster = liveRoster(10);
  const kinds: string[] = [];
  const push = (kind: string, count: number) => {
    for (let i = 0; i < count; i++) kinds.push(kind);
  };
  push('scuteHardened', roster.hardened);
  push('scute', roster.scute);
  push('quill', roster.quill);
  push('burr', roster.burr);
  push('fray', roster.fray ?? 0);
  push('scute', roster.packScute);
  push('quill', roster.packQuill);
  push('burr', roster.packBurr);
  world.nextPack = 10;
  world.startBodies(kinds);
  const stake = world.stake!;
  const limit = Math.round(90 * data.sim.tickHz);
  let ticks = 0;
  let contact = -1;
  let contactHp = stake.hp;
  for (; ticks < limit; ticks++) {
    runTicks(world, 1);
    if (contact < 0) {
      const hurt = world.entities.find((entity) => entity.team === 'bug' && !entity.dead && entity.hp < entity.maxHp);
      if (hurt) {
        contact = Math.hypot(hurt.x - stake.x, hurt.y - stake.y);
        contactHp = stake.hp;
      }
    }
    const alive = world.entities.some((entity) => entity.team === 'bug' && !entity.dead);
    if (stake.dead) break;
    if (ticks > 30 && !alive && world.wavePending() === 0) break;
  }
  const bugs = world.entities.filter((entity) => entity.team === 'bug' && !entity.dead);
  const stuck = bugs.filter((bug) => bug.wedged).length;
  const spawn = world.firstSpawn;
  const lane = spawn ? Math.hypot(spawn.x - stake.x, spawn.y - stake.y) : 0;
  console.log(`${kit} seed ${seed} hold=${!stake.dead && bugs.length === 0} ticks=${ticks} stuck=${stuck} left=${bugs.length} stake=${stake.hp.toFixed(0)} contact=${contact.toFixed(1)} contactStake=${contactHp.toFixed(0)} lane=${lane.toFixed(1)}`);
  return { hold: !stake.dead && bugs.length === 0, ticks, stuck, bugs: bugs.length, stakeHp: stake.hp, contact };
}

describe('wave 10 kits', () => {
  it('holds with kit A', () => {
    const result = fight(1, 'a');
    expect(result.stuck).toBe(0);
    expect(result.hold).toBe(true);
    expect(result.contact).toBeGreaterThan(0);
  }, 180000);

  it('logs the 4600-style seeds, including 1 and 4', () => {
    for (const seed of [1, 4]) {
      const result = fight(seed, 'mid');
      console.log(`4600 seed ${seed} stakeHp ${result.stakeHp.toFixed(0)} stuck ${result.stuck} left ${result.bugs}`);
      expect(result.stuck).toBe(0);
    }
  }, 180000);

  it('still loses with the under-built kit', () => {
    const result = fight(1, 'small');
    expect(result.hold).toBe(false);
  }, 180000);
});
