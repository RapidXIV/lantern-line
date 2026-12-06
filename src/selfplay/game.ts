// One headless match. The same function runs in the main process and in a worker.
import selfplay from '../data/selfplay.json';
import { loadGameData } from '../sim/data';
import { parseMap, routeLength } from '../sim/mapA';
import { readMapFile } from '../sim/mapFile';
import { runTicks } from '../sim/settle';
import { liveRoster, rosterBodies } from '../sim/waves';
import { hashState, type Entity, World } from '../sim/world';
import { act, openBook } from './bot';
import { checkInvariants } from './invariants';
import { type Census, type GameJob, type GameResult } from './types';

const data = loadGameData();
const mapText = readMapFile();

export function makeWorld(map: '3a' | 'A', seed: number, spawner = true): World {
  return new World(data, {
    seed,
    map,
    mapText: map === 'A' ? mapText : undefined,
    enableSpawner: spawner,
  });
}

function emptyCensus(): Census {
  return { sinter: 0, riggers: 0, carbines: 0, gaffs: 0, mortars: 0, sconces: 0, cairns: 0, yard: 0, range: 0 };
}

function censusOf(world: World): Census {
  const census = emptyCensus();
  census.sinter = Math.round(world.sinter);
  for (const entity of world.entities) {
    if (entity.dead) continue;
    if (entity.kind === 'rigger') census.riggers++;
    else if (entity.kind === 'carbine') census.carbines++;
    else if (entity.kind === 'gaff') census.gaffs++;
    else if (entity.kind === 'mortar') census.mortars++;
    else if (entity.kind === 'sconce') census.sconces++;
    else if (entity.kind === 'cairn' && entity.maxHp > 1) census.cairns++;
    else if (entity.kind === 'yard') census.yard++;
    else if (entity.kind === 'range') census.range++;
  }
  return census;
}

function noteHits(world: World, into: string[], skip: string[] = []): void {
  for (const hit of checkInvariants(world)) {
    if (skip.includes(hit.reason)) continue;
    if (into.length >= 24) return;
    if (!into.includes(hit.reason)) into.push(hit.reason);
  }
}

function stuckBugs(world: World): number {
  let n = 0;
  for (const entity of world.entities) {
    if (entity.dead || entity.team !== 'bug' || entity.kind === 'granuloma' || entity.campId !== 0) continue;
    if (entity.wedged) n++;
  }
  return n;
}

function maxWaveOf(bot: string): number {
  const table: Record<string, number> = selfplay.runner.maxWave;
  return table[bot] ?? 20;
}

function blank(job: GameJob, reason: string): GameResult {
  return {
    bot: job.bot,
    map: job.map,
    seed: job.seed,
    scenario: job.scenario,
    result: 'stop',
    hold: false,
    wave: 0,
    seconds: 0,
    wallMs: 0,
    tickMsAvg: 0,
    tickMsWorst: 0,
    watchdog: 0,
    stuck: 0,
    invariants: [reason],
    waveStarts: {},
    hash: '',
    census: emptyCensus(),
  };
}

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

function runW10(job: GameJob): GameResult {
  const counts = selfplay.bots[job.bot as 'kitA'];
  const spec = selfplay.runner.w10;
  const world = new World(data, { seed: job.seed, enableSpawner: false, map: '3a' });
  world.sinter = spec.sinter;
  world.naphtha = spec.naphtha;
  place(world, 'yard', spec.yard[0], spec.yard[1]);
  place(world, 'range', spec.range[0], spec.range[1]);
  place(world, 'derrick', spec.derrick[0], spec.derrick[1]);
  place(world, 'ledger', spec.ledger[0], spec.ledger[1]);
  place(world, 'pit', spec.pit[0], spec.pit[1]);
  let n = 0;
  const spot = () => spec.spots[n++] ?? spec.fallback;
  const put = (path = '') => {
    const at = spot();
    place(world, 'sconce', at[0], at[1], path);
  };
  for (let i = 0; i < counts.hail; i++) put('hail');
  for (let i = 0; i < counts.lens; i++) put('lens');
  for (let i = 0; i < counts.pitch; i++) put('pitch');
  for (let i = 0; i < counts.base; i++) put();
  for (let i = 0; i < counts.carbine; i++) {
    world.spawn(
      'carbine',
      'player',
      spec.carbineOrigin[0] + (i % spec.carbineCols) * spec.carbineStep[0],
      spec.carbineOrigin[1] + Math.floor(i / spec.carbineCols) * spec.carbineStep[1],
    );
  }
  for (let i = 0; i < counts.gaff; i++) world.spawn('gaff', 'player', spec.gaffOrigin[0], spec.gaffOrigin[1] + i * spec.gaffStep);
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
  const opened = world.tickCount;
  const limit = Math.round(spec.capSeconds * data.sim.tickHz);
  const hits: string[] = [];
  let wall = 0;
  let worst = 0;
  let ticks = 0;
  for (; ticks < limit; ticks++) {
    const t0 = performance.now();
    runTicks(world, 1);
    const dt = performance.now() - t0;
    wall += dt;
    if (dt > worst) worst = dt;
    // The reference kit is spawned in place, not trained, so it stands above the supply cap.
    if (ticks % 22 === 0) noteHits(world, hits, ['supply over cap']);
    if (world.stake?.dead) break;
    const alive = world.entities.some((entity) => entity.team === 'bug' && !entity.dead && entity.kind !== 'granuloma' && entity.campId === 0);
    if (ticks > 30 && !alive && world.wavePending() === 0) break;
  }
  noteHits(world, hits, ['supply over cap']);
  const bugs = world.entities.filter((entity) => entity.team === 'bug' && !entity.dead && entity.campId === 0);
  const stuck = bugs.filter((bug) => bug.wedged).length;
  const hold = !world.stake?.dead && bugs.length === 0;
  const seconds = (world.tickCount - opened) / data.sim.tickHz;
  return {
    bot: job.bot,
    map: '3a',
    seed: job.seed,
    scenario: 'w10',
    result: hold ? 'hold' : 'loss',
    hold,
    wave: 10,
    seconds,
    wallMs: wall,
    tickMsAvg: ticks > 0 ? wall / ticks : 0,
    tickMsWorst: worst,
    watchdog: world.gatherStalls,
    stuck,
    invariants: hits,
    waveStarts: {},
    hash: hashState(world),
    census: censusOf(world),
  };
}

function runFullGame(job: GameJob, maxTicks: number): GameResult {
  const world = makeWorld(job.map, job.seed, true);
  const book = openBook(world);
  const hz = data.sim.tickHz;
  const step = Math.max(1, Math.round(selfplay.runner.actSeconds * hz));
  const cap = maxTicks > 0 ? maxTicks : Math.round(selfplay.runner.simCapSeconds * hz);
  const goal = maxWaveOf(job.bot);
  const hits: string[] = [];
  const waveStarts: GameResult['waveStarts'] = {};
  let wall = 0;
  let worst = 0;
  let ticks = 0;
  const done = () => world.stakeLost || world.victory || world.wavesCleared >= goal;
  while (ticks < cap && !done()) {
    if (ticks % step === 0) act(world, job, book);
    const t0 = performance.now();
    runTicks(world, 1);
    const dt = performance.now() - t0;
    wall += dt;
    if (dt > worst) worst = dt;
    ticks++;
    if (world.fighting && world.waveRoster) {
      const wave = world.waveRoster.wave;
      if ((wave === 10 || wave === 15 || wave === 20) && waveStarts[wave] === undefined) {
        waveStarts[wave] = world.fightBegan / hz;
      }
    }
    if (ticks % step === 0) noteHits(world, hits);
  }
  noteHits(world, hits);
  let wave = world.wavesCleared;
  if (world.fighting && world.waveRoster) wave = Math.max(wave, world.waveRoster.wave);
  let result: GameResult['result'] = 'stop';
  if (world.stakeLost) result = 'loss';
  else if (world.victory || world.wavesCleared >= goal) result = 'win';
  const seconds = world.tickCount / hz;
  return {
    bot: job.bot,
    map: job.map,
    seed: job.seed,
    scenario: 'full',
    result,
    hold: result === 'win',
    wave,
    seconds,
    wallMs: wall,
    tickMsAvg: ticks > 0 ? wall / ticks : 0,
    tickMsWorst: worst,
    watchdog: world.gatherStalls,
    stuck: stuckBugs(world),
    invariants: hits,
    waveStarts,
    hash: hashState(world),
    census: censusOf(world),
  };
}

/** Play one job. `maxTicks` above 0 stops a full game early. The hash still matches a worker. */
export function runGame(job: GameJob, maxTicks = 0): GameResult {
  try {
    if (job.scenario === 'w10') return runW10(job);
    return runFullGame(job, maxTicks);
  } catch (err) {
    return blank(job, err instanceof Error ? err.message : String(err));
  }
}

/** A short idle slice. Used to prove a worker matches the main process. */
export function runSlice(seed: number, ticks: number): string {
  const world = makeWorld('3a', seed, true);
  runTicks(world, ticks);
  return hashState(world);
}

export function seamRates(): number[] {
  const rates: number[] = [];
  const hz = data.sim.tickHz;
  const warmup = Math.round(45 * hz);
  const measured = Math.round(300 * hz);
  for (const count of [1, 2, 3, 4]) {
    const world = new World(data, { miningRiggers: count, seed: 1, enableSpawner: false });
    const ids = world.entities.filter((entity) => entity.kind === 'rigger').map((entity) => entity.id);
    const seam = world.entities.find((entity) => entity.kind === 'seam');
    if (!seam) throw new Error('missing seam');
    world.issueOrder(ids, { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
    runTicks(world, warmup);
    const start = world.sinter;
    runTicks(world, measured);
    rates.push(((world.sinter - start) / measured) * hz * 60);
  }
  return rates;
}

function rosterHp(wave: number): number {
  const roster = liveRoster(wave);
  const hp = (kind: string) => data.units[kind]?.hp ?? data.units.scute.hp;
  return roster.burr * hp('burr') + (roster.fray ?? 0) * hp('fray') + (roster.scute + roster.packScute) * hp('scute')
    + (roster.quill + roster.packQuill) * hp('quill') + roster.hardened * hp('scuteHardened') + roster.packBurr * hp('burr');
}

export function checkBooks(): void {
  for (const wave of [10, 15, 20] as const) {
    const expect = selfplay.expect.waves[String(wave) as '10'];
    const bodies = rosterBodies(liveRoster(wave));
    const hp = rosterHp(wave);
    if (bodies !== expect.bodies || hp !== expect.hp) {
      throw new Error(`wave ${wave} is ${bodies} bodies / ${hp} hp, expected ${expect.bodies} / ${expect.hp}`);
    }
  }
}

export function checkPaths(): void {
  const parsed = parseMap(mapText);
  const world = makeWorld('A', 1);
  const stake = world.stake;
  if (!stake) throw new Error('map A has no stake');
  for (const welt of parsed.welts) {
    for (const radius of [0.3, 0.75]) {
      const length = routeLength(world.grid, world.width, world.height, welt, { x: stake.x, y: stake.y }, radius);
      if (length < 0 || length >= 95) throw new Error(`welt path ${length}`);
    }
  }
  if (makeWorld('3a', 1).mapId !== '3a') throw new Error('3a map did not load');
}

export function idleLoses(map: '3a' | 'A'): boolean {
  const world = makeWorld(map, 1);
  const cap = Math.round(1200 * data.sim.tickHz);
  for (let i = 0; i < cap; i++) {
    runTicks(world, 1);
    if (world.stakeLost) return world.wavesCleared < 10;
    if (world.wavesCleared >= 10) return false;
  }
  return false;
}
