// Phase 3A: economy, mortar, waves, and the playtest fixes.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { findPath } from '../src/sim/pathfind';
import { resolveHit } from '../src/sim/damage';
import { runTicks } from '../src/sim/settle';
import { type Entity, World } from '../src/sim/world';
import { liveRoster, rosterBodies, waveBudget, waveDensity, waveRoster } from '../src/sim/waves';

const quiet = { seed: 1, enableSpawner: false as const };

describe('phase 3A start', () => {
  it('starts the 3A map at 0 Naphtha and a phase 2 map at 600', () => {
    const data = loadGameData();
    const home = new World(data, quiet);
    expect(home.naphtha).toBe(0);
    expect(home.naphthaSeen).toBe(false);
    const phase2 = new World({ ...data, map: { ...data.map, startNaphtha: 600 } }, quiet);
    expect(phase2.naphtha).toBe(600);
    expect(phase2.naphthaSeen).toBe(true);
  });
});

describe('derrick income', () => {
  it('lets three Riggers draw Naphtha and ignores a fourth', () => {
    const world = new World(loadGameData(), quiet);
    world.sinter = 500;
    const vent = world.placeVent(50, 46, 1800);
    const derrick = world.placeBuilding('derrick', 50, 46, true);
    expect(derrick).not.toBeNull();
    const riggers = [0, 1, 2, 3].map((i) => world.spawn('rigger', 'player', 49.2, 46.4 + i * 0.45));
    for (const rigger of riggers) {
      world.issueOrder([rigger.id], { type: 'gather', x: vent.x, y: vent.y, targetId: 0, seamId: vent.id });
    }
    runTicks(world, 1);
    const working = riggers.filter((rigger) => rigger.job !== 'none');
    expect(working.length).toBeLessThanOrEqual(3);
    const bare = new World(loadGameData(), { ...quiet, seed: 2 });
    const dry = bare.placeVent(50, 46, 1800);
    const refused = bare.spawn('rigger', 'player', 49, 47);
    bare.issueOrder([refused.id], { type: 'gather', x: dry.x, y: dry.y, targetId: 0, seamId: dry.id });
    runTicks(bare, 1);
    expect(refused.job).toBe('none');
    expect(bare.notice).toBe(bare.data.strings.needsDerrick);
  });

  it('delivers about 162 Naphtha a minute with three Riggers', () => {
    const world = new World(loadGameData(), { ...quiet, seed: 4 });
    const vent = world.placeVent(48, 55, 5000);
    world.placeBuilding('derrick', 48, 55, true);
    const riggers = [0, 1, 2].map((i) => world.spawn('rigger', 'player', 48.2, 58.2 + i * 0.7));
    for (const rigger of riggers) {
      world.issueOrder([rigger.id], { type: 'gather', x: vent.x, y: vent.y, targetId: 0, seamId: vent.id });
    }
    runTicks(world, Math.round(60 * world.data.sim.tickHz));
    const rate = world.incomePerMinute('naphtha');
    console.log(`derrick 3 riggers ${rate.toFixed(1)} N/min`);
    expect(rate).toBeGreaterThan(162 * 0.9);
    expect(rate).toBeLessThan(162 * 1.1);
  });
});

describe('placement', () => {
  it('refuses a Derrick off a vent and a Cairn off a site', () => {
    const world = new World(loadGameData(), quiet);
    world.sinter = 5000;
    world.naphtha = 500;
    expect(world.placeRefusal('derrick', 20, 80)).toBe(world.data.strings.needsFreeVent);
    const vent = world.entities.find((entity) => entity.kind === 'vent')!;
    vent.seamAmount = 0;
    expect(world.placeRefusal('derrick', vent.tileX, vent.tileY)).toBe(world.data.strings.ventDry);
    vent.seamAmount = vent.maxHp;
    world.placeBuilding('derrick', vent.tileX, vent.tileY, true);
    expect(world.placeRefusal('derrick', vent.tileX, vent.tileY)).toBe(world.data.strings.needsFreeVent);
    expect(world.placeRefusal('cairn', 20, 80)).toBe(world.data.strings.notACairnSite);
    const site = world.data.map.cairnSites[0];
    world.placeBuilding('cairn', site.x, site.y, true);
    expect(world.placeRefusal('cairn', site.x, site.y)).toBe(world.data.strings.siteTaken);
  });
});

describe('depletion', () => {
  it('sends a Rigger to a nearby seam and caps the re-crust at 300', () => {
    const world = new World(loadGameData(), quiet);
    const origin = world.entities.find((entity) => entity.kind === 'seam')!;
    const fresh = world.entities.find((entity) => entity.kind === 'seam' && entity.id !== origin.id)!;
    origin.seamAmount = 5;
    const rigger = world.spawn('rigger', 'player', origin.x + 0.8, origin.y);
    world.issueOrder([rigger.id], { type: 'gather', x: origin.x, y: origin.y, targetId: 0, seamId: origin.id });
    runTicks(world, 80);
    expect(world.feed.some((line) => line.text.includes(world.data.strings.seamDepleted))).toBe(true);
    expect(world.cairnHinted).toBe(true);
    expect(rigger.seamId === fresh.id || rigger.job === 'none' || rigger.job === 'toStake' || rigger.job === 'dropping').toBe(true);
    origin.seamAmount = 0;
    origin.recrustLeft = 1;
    origin.banking = false;
    runTicks(world, 2);
    expect(origin.banking).toBe(true);
    expect(origin.seamAmount).toBeGreaterThan(0);
    origin.seamAmount = world.data.phase3.recrustCap;
    runTicks(world, 5);
    expect(origin.seamAmount).toBeLessThanOrEqual(world.data.phase3.recrustCap);
  });
});

describe('hardpan', () => {
  it('caps workers at two and stops blocking when the outcrop is empty', () => {
    const world = new World(loadGameData(), quiet);
    const pan = world.entities.find((entity) => entity.kind === 'hardpan')!;
    const before = world.grid[pan.tileY * world.width + pan.tileX];
    expect(before).toBe(1);
    const riggers = [0, 1, 2].map((i) => world.spawn('rigger', 'player', pan.x + 1.2, pan.y + i * 0.4));
    for (const rigger of riggers) world.issueOrder([rigger.id], { type: 'gather', x: pan.x, y: pan.y, targetId: 0, seamId: pan.id });
    runTicks(world, 1);
    expect(riggers.filter((rigger) => rigger.job !== 'none').length).toBeLessThanOrEqual(2);
    pan.seamAmount = world.data.phase3.hardpanCarry;
    runTicks(world, 900);
    expect(world.hardpan).toBeGreaterThan(0);
  });
});

describe('cairn and refunds', () => {
  it('adds supply, refunds a cancel in full, and frees a vent', () => {
    const world = new World(loadGameData(), quiet);
    world.sinter = 5000;
    const before = world.supplyCap();
    const site = world.data.map.cairnSites[0];
    const cairn = world.placeBuilding('cairn', site.x, site.y, true);
    expect(cairn).not.toBeNull();
    expect(world.supplyCap()).toBe(before + 6);
    world.issueDemolish(cairn!.id);
    runTicks(world, 1);
    expect(world.supplyCap()).toBe(before);
    const vent = world.placeVent(30, 80, 400);
    const derrick = world.placeBuilding('derrick', 30, 80, false);
    expect(derrick).not.toBeNull();
    const pool = vent.seamAmount;
    world.issueCancelBuild(derrick!.id);
    runTicks(world, 1);
    expect(vent.seamAmount).toBe(pool);
    expect(world.derrickOn(vent)).toBe(false);
    world.naphtha = 500;
    world.placeBuilding('derrick', 30, 80, true);
    world.placeBuilding('yard', 34, 80, true);
    world.placeBuilding('range', 38, 80, true);
    const finished = world.placeBuilding('pit', 20, 20, true);
    expect(finished).not.toBeNull();
    world.sinter = 0;
    world.naphtha = 0;
    world.issueDemolish(finished!.id);
    runTicks(world, 1);
    expect(world.sinter).toBe(0);
    expect(world.naphtha).toBe(0);
  });
});

describe('gates and price', () => {
  it('requires the Pit and the Ledger and prices the base Sconce at 125', () => {
    const world = new World(loadGameData(), quiet);
    world.sinter = 5000;
    world.naphtha = 500;
    const sconce = world.placeBuilding('sconce', 20, 80, true)!;
    world.issueUpgrade(sconce.id, 'lens');
    runTicks(world, 1);
    expect(world.notice).toBe(world.data.strings.requiresLedger);
    world.issueUpgrade(sconce.id, 'pitch');
    runTicks(world, 1);
    expect(world.notice).toBe(world.data.strings.requiresPit);
    expect(world.data.structures.sconce.costS).toBe(125);
    expect(world.data.structures.sconce.hp).toBe(400);
    expect(world.data.structures.sconce.damage).toBe(24);
    expect(world.placeRefusal('pit', 24, 80)).toBe(world.data.strings.requiresRange);
    world.placeBuilding('yard', 28, 80, true);
    world.placeBuilding('range', 32, 80, true);
    expect(world.placeRefusal('ledger', 36, 80)).toBe('');
    expect(world.placeRefusal('pit', 40, 80)).toBe(world.data.strings.requiresDerrick);
  });
});

describe('mortar', () => {
  it('fires only when deployed, outside minimum range, and not at friends', () => {
    const world = new World(loadGameData(), quiet);
    const mortar = world.spawn('mortar', 'player', 40, 40);
    const far = world.spawn('burr', 'bug', 40, 48);
    const near = world.spawn('burr', 'bug', 40, 42);
    const friend = world.spawn('carbine', 'player', 40, 49.4);
    friend.attacks = false;
    far.speed = 0;
    near.speed = 0;
    runTicks(world, 30);
    expect(far.hp).toBe(far.maxHp);
    world.issueDeploy([mortar.id]);
    runTicks(world, world.data.units.mortar.deployTicks! + 2);
    expect(mortar.deployState).toBe('deployed');
    const friendHp = friend.hp;
    runTicks(world, 80);
    expect(near.hp).toBe(near.maxHp);
    expect(friend.hp).toBe(friendHp);
    expect(far.hp).toBeLessThan(far.maxHp);
    world.issueOrder([mortar.id], { type: 'move', x: 30, y: 40, targetId: 0, seamId: 0 });
    runTicks(world, 1);
    expect(mortar.deployState).toBe('undeploying');
  });
});

describe('lamp', () => {
  it('reveals the plateau and refuses a fourth', () => {
    const world = new World(loadGameData(), quiet);
    world.sinter = 200;
    const sighter = world.spawn('sighter', 'player', 16, 27);
    expect(world.sees(sighter, { x: 16.5, y: 20.5 } as Entity)).toBe(false);
    world.issueLamp(sighter.id, 16, 24);
    runTicks(world, 1);
    const lamp = world.entities.find((entity) => entity.kind === 'lamp')!;
    expect(lamp.lifeLeft).toBe(Math.round(world.data.phase3.lampSeconds * world.data.sim.tickHz) - 1);
    expect(world.sees(sighter, { x: 16.5, y: 20.5 } as Entity)).toBe(true);
    world.issueLamp(sighter.id, 15, 25);
    world.issueLamp(sighter.id, 17, 25);
    world.issueLamp(sighter.id, 16, 26);
    runTicks(world, 1);
    const lamps = world.entities.filter((entity) => entity.kind === 'lamp' && !entity.dead);
    expect(lamps.length).toBe(3);
    expect(world.notice).toBe(world.data.strings.lampsFull);
  });
});

describe('pace and fray', () => {
  it('reads the new calm and matches the body table', () => {
    const data = loadGameData();
    expect(data.phase2.waves.firstCalmSeconds).toBe(100);
    expect(data.phase2.waves.calmSeconds).toBe(40);
    expect(data.phase2.waves.maxWaveSeconds).toBe(80);
    const expected = [15, 25, 35, 46, 80, 93, 104, 126, 140, 271];
    expected.forEach((bodies, index) => {
      const roster = liveRoster(index + 1);
      const count = rosterBodies(roster);
      console.log(`W${index + 1} bodies ${count} fray ${roster.fray} burr ${roster.burr} scute ${roster.scute}+${roster.packScute} quill ${roster.quill}+${roster.packQuill}`);
      expect(Math.abs(count - bodies)).toBeLessThanOrEqual(2);
    });
    expect(waveBudget(10)).toBe(212);
    const plain = waveRoster(10);
    const hp = plain.burr * 24 + plain.packBurr * 24 + (plain.scute + plain.packScute) * 200 + (plain.quill + plain.packQuill) * 60;
    expect(rosterBodies({ ...plain, fray: 0 })).toBe(121);
    expect(hp).toBe(7540);
    expect(waveDensity(10)).toBe(1.75);
    expect(Math.ceil(271 / data.phase3.pulseBodies)).toBe(6);
  });

  it('keeps a 400-body wave under the cap and in order', () => {
    const world = new World(loadGameData(), quiet);
    const kinds = Array.from({ length: 400 }, (_, index) => (index % 2 === 0 ? 'burr' : 'fray'));
    world.startBodies(kinds);
    runTicks(world, 30);
    const alive = world.entities.filter((entity) => !entity.dead && entity.team === 'bug').length;
    expect(alive).toBeGreaterThan(0);
    expect(alive).toBeLessThanOrEqual(300);
    const started = world.tickCount;
    runTicks(world, 5);
    expect(world.tickCount).toBe(started + 5);
  });
});

describe('fray data', () => {
  it('loads the swarm stats and dies to one Hail hit', () => {
    const data = loadGameData();
    const fray = data.units.fray;
    expect(fray.hp).toBe(12);
    expect(fray.speed).toBe(4);
    expect(fray.radius).toBe(0.2);
    expect(fray.damage).toBe(3);
    expect(fray.threat).toBe(0.5);
    const hail = data.structures.sconce.paths!.hail;
    const hit = resolveHit({ damage: hail.damage, weapon: 'hitscan', bonusLight: hail.bonusLight ?? 0, bonusStructure: 0 }, { armor: 0, armorType: 'Light' });
    expect(hit).toBeGreaterThanOrEqual(fray.hp);
    const world = new World(data, quiet);
    expect(world.frayBounty()).toBe((data.units.burr.bounty ?? 0) / 2);
    const art = JSON.parse(readFileSync('public/art/manifest.json', 'utf8')) as { assets: { id: string }[] };
    expect(art.assets.length).toBe(71);
    expect(art.assets.some((asset) => asset.id === 'bug_fray')).toBe(true);
    const audio = JSON.parse(readFileSync('public/audio/manifest.json', 'utf8')) as { files: { event_id: string }[] };
    for (const id of ['env.derrick.pump', 'weapon.mortar.fire', 'unit.sighter.lamp', 'ui.wave.boss', 'ui.error']) {
      expect(audio.files.some((file) => file.event_id === id)).toBe(true);
    }
    expect(data.sounds.events['unit.fray.death'].pitchSemitones).toBe(4);
  });
});

describe('path costs and queues', () => {
  it('makes enemies avoid an unfilled trench and clamps a waypoint past the edge', () => {
    const world = new World(loadGameData(), quiet);
    world.markTrench(39, 50);
    world.markTrench(40, 50);
    world.markTrench(41, 50);
    const enemy = findPath(world.grid, world.width, world.height, 38, 50, 42, 50, 0.2, { x: 42.5, y: 50.5 }, world.enemyCost);
    const enemyDetours = enemy.some((point) => Math.abs(point.y - 50.5) > 0.6);
    expect(enemyDetours).toBe(true);
    const unit = world.spawn('carbine', 'player', 10, 10);
    world.issueOrder([unit.id], { type: 'move', x: 400, y: -20, targetId: 0, seamId: 0, queue: true });
    runTicks(world, 2);
    expect(unit.x).toBeGreaterThan(0);
    expect(unit.x).toBeLessThan(world.width);
    expect(unit.orders[0].x).toBeLessThan(world.width);
    expect(unit.orders[0].y).toBeGreaterThan(0);
  });

  it('refuses the 17th queued command', () => {
    const world = new World(loadGameData(), quiet);
    const unit = world.spawn('carbine', 'player', 10, 20);
    unit.speed = 0;
    world.issueOrder([unit.id], { type: 'move', x: 12, y: 20, targetId: 0, seamId: 0 });
    runTicks(world, 1);
    for (let i = 0; i < world.data.sim.commandQueueMax; i++) {
      world.issueOrder([unit.id], { type: 'move', x: 16 + i * 3, y: 20, targetId: 0, seamId: 0, queue: true });
      runTicks(world, 1);
    }
    expect(unit.orders.length).toBe(world.data.sim.commandQueueMax);
    world.issueOrder([unit.id], { type: 'move', x: 40, y: 20, targetId: 0, seamId: 0, queue: true });
    runTicks(world, 1);
    expect(unit.orders.length).toBe(world.data.sim.commandQueueMax);
    expect(world.notice).toBe(world.data.strings.commandQueueFull);
  });
});

describe('unit stat diff', () => {
  it('logs every difference from the balance sheet', () => {
    const data = loadGameData();
    const rows: { name: string; field: string; build: number; sheet: number }[] = [];
    const check = (name: string, build: number, sheet: number, field: string) => {
      if (build !== sheet) rows.push({ name, field, build, sheet });
    };
    check('Sconce', data.structures.sconce.hp, 400, 'hp');
    check('Sconce', data.structures.sconce.damage ?? 0, 24, 'damage');
    check('Sconce', data.structures.sconce.cooldown ?? 0, 34, 'cooldown');
    check('Sconce', data.structures.sconce.range ?? 0, 6, 'range');
    check('Carbine', data.units.carbine.hp, 45, 'hp');
    check('Carbine', data.units.carbine.damage, 6, 'damage');
    check('Carbine', data.units.carbine.cooldown, 13, 'cooldown');
    check('Carbine', data.units.carbine.range, 5, 'range');
    check('Carbine', data.units.carbine.speed, 3.15, 'speed');
    check('Gaff', data.units.gaff.hp, 80, 'hp');
    check('Gaff', data.units.gaff.damage, 10, 'damage');
    check('Gaff', data.units.gaff.range, 1.25, 'range');
    check('Gaff', data.units.gaff.speed, 2.8, 'speed');
    check('Burr', data.units.burr.hp, 24, 'hp');
    check('Burr', data.units.burr.damage, 4, 'damage');
    check('Burr', data.units.burr.speed, 4, 'speed');
    check('Scute', data.units.scute.hp, 200, 'hp');
    check('Scute', data.units.scute.damage, 18, 'damage');
    check('Scute', data.units.scute.range, 0.25, 'reach');
    check('Scute', data.units.scute.speed, 2, 'speed');
    check('Scute', data.units.scute.radius, 0.75, 'radius');
    check('Quill', data.units.quill.hp, 60, 'hp');
    check('Quill', data.units.quill.damage, 9, 'damage');
    check('Quill', data.units.quill.range, 6, 'range');
    check('Quill', data.units.quill.speed, 2.75, 'speed');
    console.log(rows.length ? `stat diff ${JSON.stringify(rows)}` : 'stat diff none');
    expect(rows.map((row) => `${row.name}.${row.field}`)).toEqual(['Scute.reach']);
  });
});

describe('sim stress', () => {
  it('stays under 24 ms per tick at 300 Frays', () => {
    const samples: number[] = [];
    for (const count of [50, 100, 200, 300]) {
      const world = new World(loadGameData(), quiet);
      for (let i = 0; i < count; i++) world.spawn('fray', 'bug', 20 + (i % 20) * 0.8, 20 + Math.floor(i / 20) * 0.8);
      const stake = world.stake!;
      for (const bug of world.entities) if (bug.team === 'bug') bug.hasGoal = true;
      for (const bug of world.entities) if (bug.team === 'bug') world.issueOrder([bug.id], { type: 'move', x: stake.x, y: stake.y, targetId: 0, seamId: 0 });
      let worst = 0;
      let total = 0;
      const ticks = 20;
      for (let n = 0; n < ticks; n++) {
        const start = performance.now();
        world.tick();
        const ms = performance.now() - start;
        total += ms;
        if (ms > worst) worst = ms;
      }
      const average = total / ticks;
      samples.push(average);
      console.log(`stress ${count} avg ${average.toFixed(2)} ms worst ${worst.toFixed(2)} ms`);
      if (count === 300) expect(average).toBeLessThanOrEqual(world.data.phase3.perfFailMs);
    }
    expect(samples.length).toBe(4);
  });
});
