// Playtest P3: workers, attack clicks, queues, rally, and the new wave table.
import { describe, expect, it } from 'vitest';
import { attackClickAction, firstEnemy, rightClickAction } from '../src/input/orders';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { World } from '../src/sim/world';
import { liveRoster, rosterBodies, waveDensity } from '../src/sim/waves';

const data = loadGameData();
const quiet = { enableSpawner: false as const };

function seamIncome(riggers: number): { rate: number; stalls: number; drops: number[] } {
  const world = new World(data, { seed: 1, miningRiggers: riggers, enableSpawner: false });
  const seam = world.entities.find((entity) => entity.kind === 'seam');
  if (!seam) throw new Error('missing seam');
  const ids = world.entities.filter((entity) => entity.kind === 'rigger').map((entity) => entity.id);
  world.issueOrder(ids, { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
  const hz = data.sim.tickHz;
  runTicks(world, Math.round(5 * 60 * hz));
  const rate = ((world.sinter - data.resources.start) / (5 * 60 * hz)) * hz * 60;
  const drops = world.entities.filter((entity) => entity.kind === 'rigger').map((entity) => entity.drops);
  return { rate, stalls: world.gatherStalls, drops };
}

describe('rigger gather', () => {
  it('keeps a normal crew and an over-full crew cycling for five minutes', () => {
    for (const count of [3, 8]) {
      const result = seamIncome(count);
      console.log(`riggers ${count}: ${result.rate.toFixed(1)} S/min stalls ${result.stalls} drops ${result.drops.join(',')}`);
      expect(result.stalls).toBe(0);
      expect(result.drops.every((drops) => drops > 0)).toBe(true);
    }
  });

  it('logs the seam cap', () => {
    const rates: number[] = [];
    for (let count = 1; count <= 6; count++) {
      const world = new World(data, { seed: 1, miningRiggers: count, enableSpawner: false });
      const seam = world.entities.find((entity) => entity.kind === 'seam')!;
      const ids = world.entities.filter((entity) => entity.kind === 'rigger').map((entity) => entity.id);
      world.issueOrder(ids, { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
      const hz = data.sim.tickHz;
      runTicks(world, Math.round(30 * hz));
      const start = world.sinter;
      const measured = Math.round(60 * hz);
      runTicks(world, measured);
      rates.push(((world.sinter - start) / measured) * hz * 60);
    }
    rates.forEach((rate, index) => console.log(`saturation ${index + 1} riggers ${rate.toFixed(1)} S/min`));
    const cap = rates.findIndex((rate, index) => index > 0 && rate < rates[index - 1] * 1.05);
    console.log(`useful riggers per sinter seam ${cap === -1 ? rates.length : cap}`);
    expect(rates[2]).toBeGreaterThan(rates[1]);
    expect(rates[3]).toBeLessThan(rates[2] * 1.05);
  });
});

describe('attack click', () => {
  it('treats an enemy under the cursor as an attack for both clicks', () => {
    const enemy = { kind: 'scute', team: 'bug', dead: false };
    expect(attackClickAction(enemy)).toBe('attack');
    expect(rightClickAction(enemy, data.resources.nodes)).toBe('attack');
    expect(attackClickAction(null)).toBe('attackMove');
    expect(firstEnemy([enemy])).toBe(enemy);
  });

  it('makes every eligible unit fire, and a mortar deploy instead of walking off', () => {
    for (const kind of ['carbine', 'gaff', 'rigger', 'sighter'] as const) {
      const world = new World(data, quiet);
      const unit = world.spawn(kind, 'player', 40, 40);
      const bug = world.spawn('burr', 'bug', 40.4, 40);
      world.issueOrder([unit.id], { type: 'attack', x: bug.x, y: bug.y, targetId: bug.id, seamId: 0 });
      runTicks(world, 120);
      expect(bug.hp, kind).toBeLessThan(bug.maxHp);
      expect(Math.hypot(unit.x - 40, unit.y - 40), kind).toBeLessThan(8);
    }
    const world = new World(data, quiet);
    const mortar = world.spawn('mortar', 'player', 40, 40);
    const bug = world.spawn('burr', 'bug', 48, 40);
    world.issueOrder([mortar.id], { type: 'attack', x: bug.x, y: bug.y, targetId: bug.id, seamId: 0 });
    runTicks(world, 2);
    expect(mortar.deployState).toBe('deploying');
    expect(mortar.hasGoal).toBe(false);
    runTicks(world, mortar.deployLeft + 30);
    expect(mortar.deployState).toBe('deployed');
    const deployed = world.spawn('mortar', 'player', 30, 40);
    deployed.deployState = 'deployed';
    world.issueOrder([deployed.id], { type: 'attack', x: bug.x, y: bug.y, targetId: bug.id, seamId: 0 });
    runTicks(world, 2);
    expect(deployed.deployState).toBe('deployed');
    expect(deployed.hasGoal).toBe(false);
  });
});

describe('queues and rally', () => {
  it('cancels the newest item in every selected yard', () => {
    const world = new World(data, quiet);
    world.sinter = 500;
    const first = world.placeBuilding('yard', 70, 70, true)!;
    const second = world.placeBuilding('yard', 76, 70, true)!;
    world.issueTrain('gaff', 1, first.id);
    world.issueTrain('gaff', 1, second.id);
    runTicks(world, 1);
    expect(first.queue).toHaveLength(1);
    expect(second.queue).toHaveLength(1);
    world.cancelNewest([first.id, second.id]);
    runTicks(world, 1);
    expect(first.queue).toHaveLength(0);
    expect(second.queue).toHaveLength(0);
    expect(first.dead).toBe(false);
    expect(second.dead).toBe(false);
  });

  it('sends a new Rigger to the home seam when the rally is untouched', () => {
    const world = new World(data, quiet);
    const stake = world.stake!;
    expect(stake.rallySeam).toBeGreaterThan(0);
    const before = world.entities.filter((entity) => entity.kind === 'rigger').map((entity) => entity.id);
    world.sinter = 500;
    world.issueTrain('rigger', 1, 0);
    runTicks(world, data.stake.trains[0].time + 5);
    const trained = world.entities.find((entity) => entity.kind === 'rigger' && !before.includes(entity.id));
    expect(trained).toBeTruthy();
    runTicks(world, 80);
    expect(trained!.job === 'toSeam' || trained!.job === 'mining' || trained!.job === 'waiting' || trained!.drops > 0).toBe(true);
    expect(trained!.seamId).toBe(stake.rallySeam);
  });

  it('starts a queued unit when supply frees, without another press', () => {
    const world = new World(data, quiet);
    world.sinter = 5000;
    const range = world.placeBuilding('range', 74, 70, true)!;
    const cap = world.supplyCap();
    for (let i = 0; i < cap; i++) world.spawn('carbine', 'player', 20 + (i % 10), 20);
    expect(world.supplyUsed()).toBeGreaterThanOrEqual(cap);
    world.issueTrain('carbine', 1, range.id);
    runTicks(world, 5);
    expect(range.queue).toHaveLength(1);
    expect(range.queue[0].remaining).toBe(range.queue[0].total);
    while (world.supplyUsed() >= world.supplyCap()) {
      const extra = world.entities.find((entity) => entity.kind === 'carbine' && !entity.dead);
      if (!extra) break;
      extra.dead = true;
    }
    runTicks(world, 3);
    expect(range.queue[0].remaining).toBeLessThan(range.queue[0].total);
  });
});

describe('wave table', () => {
  it('matches the new W5 and W10 counts', () => {
    const hpOf = (roster: ReturnType<typeof liveRoster>) => {
      const unit = (kind: string) => data.units[kind]?.hp ?? data.units.scute.hp;
      return roster.burr * unit('burr') + (roster.fray ?? 0) * unit('fray')
        + (roster.scute + roster.packScute) * unit('scute')
        + (roster.quill + roster.packQuill) * unit('quill')
        + roster.hardened * unit('scuteHardened')
        + roster.packBurr * unit('burr');
    };
    const w5 = liveRoster(5);
    expect(rosterBodies(w5)).toBe(65);
    expect(w5.hardened).toBe(2);
    const w10 = liveRoster(10);
    expect(rosterBodies(w10)).toBe(216);
    expect(w10.burr).toBe(49);
    expect(w10.fray).toBe(94);
    expect(w10.scute).toBe(18);
    expect(w10.quill).toBe(44);
    expect(w10.packBurr).toBe(2);
    expect(w10.packScute).toBe(7);
    expect(w10.packQuill).toBe(2);
    expect(hpOf(w10)).toBe(10112);
    expect(waveDensity(10)).toBe(1.4);
    expect(data.units.scute.range).toBe(0.25);
    expect(data.units.scuteHardened.range).toBe(0.25);
    for (let wave = 1; wave <= 15; wave++) {
      const roster = liveRoster(wave);
      console.log(`W${wave} bodies ${rosterBodies(roster)} hp ${hpOf(roster)} burr ${roster.burr}+${roster.packBurr} fray ${roster.fray ?? 0} scute ${roster.scute}+${roster.packScute} quill ${roster.quill}+${roster.packQuill} hardened ${roster.hardened} pulses ${Math.ceil(rosterBodies(roster) / data.phase3.pulseBodies)} D ${waveDensity(wave)}`);
    }
    console.log(`W20 bodies ${rosterBodies(liveRoster(20))} hp ${hpOf(liveRoster(20))} D ${waveDensity(20)}`);
  });

  it('logs each pulse of wave 10', () => {
    const world = new World(data, quiet);
    world.nextPack = 10;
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
    world.startBodies(kinds);
    runTicks(world, Math.round(40 * data.sim.tickHz));
    const totals: Record<string, number> = {};
    let hp = 0;
    for (const row of world.spawnLog) {
      console.log(`spawn W${row.wave} pulse ${row.pulse} hp ${row.hp} ${JSON.stringify(row.counts)}`);
      hp += row.hp;
      for (const [kind, count] of Object.entries(row.counts)) totals[kind] = (totals[kind] ?? 0) + count;
    }
    expect(world.spawnLog.length).toBe(6);
    expect(hp).toBe(10112);
    expect(totals.burr).toBe(51);
  });

  it('skips to a later wave with a short prep and the chosen bank', () => {
    const world = new World(data, { enableSpawner: false, startWave: 15, startSinter: 5000, startNaphtha: 0 });
    expect(world.nextPack).toBe(15);
    expect(world.wavesCleared).toBe(14);
    expect(world.sinter).toBe(5000);
    expect(world.naphtha).toBe(0);
    expect(world.nextPackTick).toBe(Math.round(data.phase3.prepCalmSeconds * data.sim.tickHz));
  });
});
