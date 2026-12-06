// Phase 3B: Six Spokes, trenches, camps, pearls, and the switched-off late units.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { mirrorExact, parseMap, routeLength } from '../src/sim/mapA';
import { readMapFile } from '../src/sim/mapFile';
import { runTicks } from '../src/sim/settle';
import { rosterBodies, liveRoster } from '../src/sim/waves';
import { World } from '../src/sim/world';

const data = loadGameData();
const mapText = readMapFile();

describe('phase 3B', () => {
  it('loads Six Spokes, mirrored, with the printed stock', () => {
    expect(mirrorExact(mapText)).toBe(true);
    const parsed = parseMap(mapText);
    expect(parsed.width).toBe(160);
    expect(parsed.welts.length).toBe(6);
    const world = new World(data, { map: 'A', mapText, enableSpawner: false });
    let sinter = 0;
    let naphtha = 0;
    let camps = 0;
    for (const entity of world.entities) {
      if (entity.kind === 'seam') sinter += entity.seamAmount;
      if (entity.kind === 'vent') naphtha += entity.seamAmount;
      if (entity.kind === 'granuloma') camps += 1;
    }
    expect(sinter).toBe(64800);
    expect(naphtha).toBe(15800);
    expect(camps).toBe(14);
    const stake = world.stake!;
    const lengths = parsed.welts.map((welt) => routeLength(world.grid, world.width, world.height, welt, { x: stake.x, y: stake.y }, 0.3));
    const wide = parsed.welts.map((welt) => routeLength(world.grid, world.width, world.height, welt, { x: stake.x, y: stake.y }, 0.75));
    for (const length of [...lengths, ...wide]) {
      expect(length).toBeGreaterThan(40);
      expect(length).toBeLessThan(95);
    }
  });

  it('keeps the 3A map when asked, and wave 10 stays 216 bodies', () => {
    const old = new World(data, { map: '3a', enableSpawner: false });
    expect(old.mapId).toBe('3a');
    expect(old.width).toBe(data.map.width);
    expect(rosterBodies(liveRoster(10))).toBe(216);
    expect(rosterBodies(liveRoster(15))).toBe(436);
    expect(rosterBodies(liveRoster(20))).toBe(756);
    expect(data.phase3b.etcher.enabledInWaves).toBe(false);
    expect(data.phase3b.plug.enabledInWaves).toBe(false);
  });

  it('sinks a Scute into a shallow trench and packs it', () => {
    const world = new World(data, { enableSpawner: false });
    world.sinter = 500;
    world.issueBuild('trench', [{ x: 40, y: 50 }]);
    runTicks(world, Math.ceil(11 * data.sim.tickHz));
    const trench = world.entities.find((entity) => entity.kind === 'trench');
    expect(trench?.trenchState).toBe('empty');
    world.spawn('scute', 'bug', 40.5, 50.5);
    runTicks(world, 3);
    expect(trench?.trenchState).toBe('packed');
    expect(trench?.trenchFill).toBe(12);
    expect(world.sunk).toBe(1);
    expect(world.enemiesKilled).toBe(0);
  });

  it('refuses a re-dig that is not packed, and spikes only an empty trench', () => {
    const world = new World(data, { enableSpawner: false });
    world.sinter = 500;
    world.issueBuild('trench', [{ x: 40, y: 50 }]);
    runTicks(world, Math.ceil(11 * data.sim.tickHz));
    const trench = world.entities.find((entity) => entity.kind === 'trench')!;
    world.redigTrench(trench.id);
    expect(world.notice).toBe('Packed only');
    world.spikeTrench(trench.id);
    runTicks(world, Math.ceil(7 * data.sim.tickHz));
    expect(trench.trenchState).toBe('spiked');
    world.spawn('burr', 'bug', 40.5, 50.5);
    runTicks(world, 3);
    const burr = world.entities.find((entity) => entity.kind === 'burr');
    expect(burr?.dead).toBe(false);
    expect(trench.trenchState).toBe('spiked');
  });

  it('builds Ashlar from Hardpan and refunds half the Hardpan when finished', () => {
    const world = new World(data, { enableSpawner: false });
    world.sinter = 2000;
    world.hardpan = 40;
    world.placeBuilding('yard', 70, 70, true);
    world.issueBuild('ashlar', [{ x: 74, y: 74 }]);
    runTicks(world, 1);
    const wall = world.entities.find((entity) => entity.kind === 'ashlar');
    expect(wall).toBeTruthy();
    expect(wall?.maxHp).toBe(700);
    expect(world.hardpan).toBe(25);
    wall!.constructLeft = 1;
    runTicks(world, 2);
    world.issueDemolish(wall!.id);
    runTicks(world, 1);
    expect(world.hardpan).toBeCloseTo(25 + 7.5);
    expect(world.sinter).toBeLessThan(2000);
  });

  it('banks a common pearl, refunds a cancelled Schema, and caps inflammation', () => {
    const world = new World(data, { enableSpawner: false });
    world.pearls = 2;
    world.issueResearch('hook');
    expect(world.pearls).toBe(1);
    expect(world.research?.id).toBe('hook');
    world.issueCancelResearch();
    expect(world.pearls).toBe(2);
    expect(world.research).toBeNull();
    world.inflammation = 0.2;
    world.inflamWaves = 2;
    world.issueResearch('sabot');
    expect(world.notice).toBe('');
    expect(world.inflammation).toBeLessThanOrEqual(0.3);
  });

  it('shows a fight as bodies left, and victory at the data wave', () => {
    const world = new World(data, { enableSpawner: true });
    world.nextPack = data.phase3b.victoryWave;
    world.startBodies(['burr']);
    runTicks(world, 1);
    const bug = world.entities.find((entity) => entity.kind === 'burr' && !entity.dead);
    if (bug) bug.dead = true;
    runTicks(world, 2);
    expect(world.victory).toBe(true);
    const info = world.waveInfo();
    expect(info.fighting).toBe(false);
    world.issueContinue();
    expect(world.victory).toBe(false);
    world.startBodies(['burr']);
    const fighting = world.waveInfo();
    expect(fighting.fighting).toBe(true);
    expect(fighting.left).toBeGreaterThan(0);
  });

  it('rejects a flare on void and emits a rigger scratch', () => {
    const parsed = parseMap(mapText);
    let tile = 0;
    for (let i = 0; i < parsed.voidTiles.length; i++) if (parsed.voidTiles[i]) tile = i;
    const world = new World(data, { map: 'A', mapText, enableSpawner: false });
    const x = (tile % parsed.width) + 0.5;
    const y = Math.floor(tile / parsed.width) + 0.5;
    world.issueFlare(x, y);
    runTicks(world, 1);
    expect(world.flares.length).toBe(0);
    const rigger = world.spawn('rigger', 'player', 80, 90);
    const bug = world.spawn('burr', 'bug', 80.3, 90);
    world.issueOrder([rigger.id], { type: 'attack', x: bug.x, y: bug.y, targetId: bug.id, seamId: 0 });
    let scratch = false;
    for (let i = 0; i < 50; i++) {
      runTicks(world, 1);
      if (world.events.some((event) => event.kind === 'shot' && event.id === 'rigger-scratch')) scratch = true;
    }
    expect(scratch).toBe(true);
  });

  it('keeps the sim free of browser and clock calls', () => {
    const root = join(process.cwd(), 'src', 'sim');
    const files = readdirSync(root).filter((name) => name.endsWith('.ts'));
    for (const name of files) {
      const text = readFileSync(join(root, name), 'utf8');
      expect(text.includes("from 'pixi.js'")).toBe(false);
      expect(text.includes('document.')).toBe(false);
      expect(text.includes('Math.random')).toBe(false);
      expect(text.includes('Date.now')).toBe(false);
    }
  });
});
