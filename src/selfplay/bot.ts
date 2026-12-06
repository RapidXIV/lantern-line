// Full-game bots. They only use the player commands: build, train, upgrade, and orders.
import selfplay from '../data/selfplay.json';
import { type Entity, type World } from '../sim/world';
import { type GameJob } from './types';

interface Policy {
  freeze?: boolean;
  defenceCapS?: number;
  reinvest?: number;
  cairns?: boolean;
  mortars?: boolean;
  camps?: boolean;
  carbine?: number;
  gaff?: number;
  mortar?: number;
  sconces?: number;
  hail?: number;
  lens?: number;
  pitch?: number;
  base?: number;
}

interface Targets {
  hail: number;
  lens: number;
  pitch: number;
  base: number;
  carbine: number;
  gaff: number;
  mortar: number;
  sconces: number;
}

export interface Book {
  spent: number;
  defence: number;
  startSinter: number;
  step: number;
  campWave: number;
  posted: Set<number>;
  ring: number[][] | null;
}

type Gate = 'ready' | 'wait' | 'missing';
type TrainTry = 'ok' | 'supply' | 'no';

export function openBook(world: World): Book {
  return {
    spent: 0,
    defence: 0,
    startSinter: world.sinter,
    step: 0,
    campWave: -1,
    posted: new Set(),
    ring: null,
  };
}

function policies(): Record<string, Policy> {
  return selfplay.runner.policy;
}

function policy(bot: string): Policy {
  return policies()[bot] ?? {};
}

function perSeam(): number {
  const rates = selfplay.seamIncome.perMinute;
  let best = -1;
  let at = 0;
  for (let i = 0; i < rates.length; i++) {
    if (rates[i] > best) {
      best = rates[i];
      at = i;
    }
  }
  return at + 1;
}

function kitOf(bot: string): { hail: number; lens: number; pitch: number; base: number; carbine: number; gaff: number } | null {
  if (bot !== 'kitA' && bot !== 'kit2000') return null;
  return selfplay.bots[bot];
}

function targetsOf(bot: string): Targets {
  const kit = kitOf(bot);
  if (kit) {
    return { ...kit, mortar: 0, sconces: kit.hail + kit.lens + kit.pitch + kit.base };
  }
  const row = policy(bot);
  return {
    hail: row.hail ?? 0,
    lens: row.lens ?? 0,
    pitch: row.pitch ?? 0,
    base: row.base ?? 0,
    carbine: row.carbine ?? 0,
    gaff: row.gaff ?? 0,
    mortar: row.mortars === false ? 0 : (row.mortar ?? 0),
    sconces: row.sconces ?? 0,
  };
}

function buildings(world: World, kind: string): Entity[] {
  const list: Entity[] = [];
  for (const entity of world.entities) {
    if (entity.dead || entity.kind !== kind) continue;
    if (kind === 'cairn' && entity.maxHp <= 1) continue;
    list.push(entity);
  }
  return list;
}

function countKind(world: World, kind: string): number {
  let n = 0;
  for (const entity of world.entities) if (!entity.dead && entity.kind === kind) n++;
  return n;
}

function countPath(world: World, path: string): number {
  let n = 0;
  for (const entity of world.entities) {
    if (!entity.dead && entity.kind === 'sconce' && entity.pathName === path) n++;
  }
  return n;
}

function countUnit(world: World, unit: string): number {
  let n = 0;
  for (const entity of world.entities) if (!entity.dead && entity.kind === unit) n++;
  for (const item of world.production) if (item.unit === unit) n++;
  for (const entity of world.entities) {
    for (const item of entity.queue) if (item.unit === unit) n++;
  }
  return n;
}

function hostOf(unit: string): string {
  if (unit === 'rigger') return 'stake';
  if (unit === 'gaff') return 'yard';
  if (unit === 'mortar') return 'pit';
  return 'range';
}

function pay(book: Book, defence: boolean, sinter: number): void {
  book.spent += sinter;
  if (defence) book.defence += sinter;
}

function ringOf(world: World, book: Book): number[][] {
  if (book.ring) return book.ring;
  const list: number[][] = [];
  const stake = world.stake;
  if (stake) {
    const min = Math.max(stake.footW, stake.footH) + 2;
    const max = selfplay.runner.placeRingMax;
    for (let radius = min; radius <= max; radius++) {
      for (let dx = -radius; dx <= radius; dx++) {
        list.push([stake.tileX + dx, stake.tileY - radius]);
        list.push([stake.tileX + dx, stake.tileY + radius]);
      }
      for (let dy = -radius + 1; dy <= radius - 1; dy++) {
        list.push([stake.tileX - radius, stake.tileY + dy]);
        list.push([stake.tileX + radius, stake.tileY + dy]);
      }
    }
  }
  book.ring = list;
  return list;
}

function spotsFor(world: World, book: Book, kind: string): number[][] {
  const list: number[][] = [];
  const fixed = selfplay.runner.buildSpots[world.mapId as '3a']?.[kind as 'yard'];
  if (fixed) list.push(fixed);
  if (kind === 'sconce') {
    const drawn = selfplay.runner.sconceSpots[world.mapId as '3a'];
    const extra = drawn ?? selfplay.defenseSlots[world.mapId];
    for (const spot of extra) list.push(spot);
  }
  if (kind === 'derrick') {
    for (const entity of world.entities) {
      if (!entity.dead && entity.kind === 'vent') list.push([entity.tileX, entity.tileY]);
    }
  }
  if (kind === 'cairn') {
    for (const entity of world.entities) {
      if (!entity.dead && entity.kind === 'cairn' && entity.maxHp <= 1) list.push([entity.tileX, entity.tileY]);
    }
    for (const site of world.data.map.cairnSites ?? []) list.push([site.x, site.y]);
  }
  for (const spot of ringOf(world, book)) list.push(spot);
  return list;
}

function tryPlace(world: World, book: Book, kind: string, defence: boolean): boolean {
  const def = world.data.structures[kind];
  if (!def) return false;
  if (world.sinter < def.costS || world.naphtha < def.costN || world.sedge < def.costD) return false;
  if (world.hardpan < (def.costH ?? 0)) return false;
  for (const [x, y] of spotsFor(world, book, kind)) {
    if (!world.canPlace(kind, x, y)) continue;
    world.issueBuild(kind, [{ x, y }]);
    pay(book, defence, def.costS);
    return true;
  }
  return false;
}

function ensure(world: World, book: Book, kind: string): Gate {
  const have = buildings(world, kind);
  if (have.some((entity) => entity.operational)) return 'ready';
  if (have.length > 0) return 'wait';
  const def = world.data.structures[kind];
  if (def && world.sinter < def.costS) return 'wait';
  if (tryPlace(world, book, kind, false)) return 'wait';
  return 'missing';
}

function queuedSupply(world: World): number {
  let n = 0;
  const add = (unit: string) => {
    n += world.data.units[unit]?.supply ?? 1;
  };
  for (const item of world.production) add(item.unit);
  for (const entity of world.entities) for (const item of entity.queue) add(item.unit);
  return n;
}

function train(world: World, book: Book, unit: string, defence: boolean): TrainTry {
  const hostKind = hostOf(unit);
  const host = hostKind === 'stake'
    ? world.stake
    : buildings(world, hostKind).find((entity) => entity.operational);
  if (!host || !host.operational) return 'no';
  const rows = hostKind === 'stake' ? world.data.stake.trains : world.data.structures[hostKind]?.trains;
  const row = rows?.find((item) => item.unit === unit);
  if (!row) return 'no';
  if (world.sinter < row.cost || world.naphtha < (row.costN ?? 0)) return 'no';
  const queue = hostKind === 'stake' ? world.production : host.queue;
  if (queue.length >= world.data.sim.productionQueueMax) return 'no';
  const supply = world.data.units[unit]?.supply ?? 1;
  if (world.supplyUsed() + queuedSupply(world) + supply > world.supplyCap()) return 'supply';
  world.issueTrain(unit, 1, hostKind === 'stake' ? 0 : host.id);
  pay(book, defence, row.cost);
  return 'ok';
}

function billetWaiting(world: World): boolean {
  return buildings(world, 'billet').some((entity) => !entity.operational);
}

function trainOrSupply(world: World, book: Book, unit: string, defence: boolean): boolean {
  const tried = train(world, book, unit, defence);
  if (tried === 'ok') return true;
  if (tried !== 'supply' || billetWaiting(world)) return false;
  return tryPlace(world, book, 'billet', false);
}

function riggerTarget(world: World, cairns: boolean): number {
  const reach = selfplay.runner.seamScanTiles;
  const ids = new Set<number>();
  const take = (x: number, y: number) => {
    for (const entity of world.entities) {
      if (entity.dead || entity.kind !== 'seam' || entity.seamAmount <= 0) continue;
      if (Math.hypot(entity.x - x, entity.y - y) <= reach) ids.add(entity.id);
    }
  };
  if (world.stake) take(world.stake.x, world.stake.y);
  if (cairns) {
    for (const entity of buildings(world, 'cairn')) {
      if (entity.operational) take(entity.x, entity.y);
    }
  }
  return ids.size * perSeam();
}

function cairnSites(world: World): number {
  let marks = 0;
  for (const entity of world.entities) {
    if (!entity.dead && entity.kind === 'cairn' && entity.maxHp <= 1) marks++;
  }
  if (marks > 0) return marks;
  return world.data.map.cairnSites?.length ?? 0;
}

function budget(world: World, book: Book, bot: string): number {
  const row = policy(bot);
  if (typeof row.defenceCapS === 'number') return row.defenceCapS - book.defence;
  if (typeof row.reinvest === 'number') {
    const earned = world.sinter + book.spent - book.startSinter;
    return row.reinvest * Math.max(0, earned) - book.defence;
  }
  return Number.POSITIVE_INFINITY;
}

function kitMet(world: World, goal: Targets): boolean {
  return countKind(world, 'sconce') >= goal.sconces
    && countPath(world, 'hail') >= goal.hail
    && countPath(world, 'lens') >= goal.lens
    && countPath(world, 'pitch') >= goal.pitch
    && countUnit(world, 'carbine') >= goal.carbine
    && countUnit(world, 'gaff') >= goal.gaff;
}

function frozen(world: World, book: Book, bot: string, goal: Targets): boolean {
  const row = policy(bot);
  if (typeof row.defenceCapS === 'number' && book.defence >= row.defenceCapS) return true;
  if (!row.freeze) return false;
  return kitMet(world, goal);
}

function findBareSconce(world: World): Entity | undefined {
  for (const entity of world.entities) {
    if (entity.dead || entity.kind !== 'sconce' || !entity.operational || entity.pathName) continue;
    return entity;
  }
  return undefined;
}

type UpgradeTry = 'done' | 'acted' | 'save' | 'skip';

function tryUpgrade(world: World, book: Book, path: string, want: number, room: number): UpgradeTry {
  if (countPath(world, path) >= want) return 'done';
  if (path === 'lens' && !buildings(world, 'ledger').some((entity) => entity.operational)) return 'skip';
  if (path === 'pitch' && !buildings(world, 'pit').some((entity) => entity.operational)) return 'skip';
  const def = world.data.structures.sconce?.paths?.[path];
  if (!def) return 'skip';
  if (!findBareSconce(world)) return 'skip';
  if (room < def.costS || world.sinter < def.costS || world.naphtha < def.costN) return 'save';
  const sconce = findBareSconce(world);
  if (!sconce) return 'skip';
  world.issueUpgrade(sconce.id, path);
  pay(book, true, def.costS);
  return 'acted';
}

function unitCost(world: World, unit: string): number {
  const host = hostOf(unit);
  const rows = host === 'stake' ? world.data.stake.trains : world.data.structures[host]?.trains;
  return rows?.find((item) => item.unit === unit)?.cost ?? 0;
}

function tryUnit(world: World, book: Book, unit: string, want: number, room: number): boolean {
  if (want <= 0 || countUnit(world, unit) >= want) return false;
  if (room < unitCost(world, unit)) return false;
  return trainOrSupply(world, book, unit, true);
}

function tryPaths(world: World, book: Book, goal: Targets, room: number, kit: boolean): boolean {
  let saving = false;
  for (const path of ['hail', 'lens', 'pitch'] as const) {
    const step = tryUpgrade(world, book, path, goal[path], room);
    if (step === 'acted') return true;
    if (step === 'save') saving = true;
  }
  return kit && saving;
}

function tryDefence(world: World, book: Book, bot: string, goal: Targets): boolean {
  const room = budget(world, book, bot);
  const kit = kitOf(bot);
  const opening = kit?.base ?? 0;
  const placed = countKind(world, 'sconce');
  const sconceCost = world.data.structures.sconce?.costS ?? 0;
  if (kit) {
    // Base sconces, then the same number of carbines, then the rest of the towers before the infantry.
    if (placed < opening) {
      if (room >= sconceCost && tryPlace(world, book, 'sconce', true)) return true;
      return false;
    }
    if (countUnit(world, 'carbine') < opening) {
      if (tryUnit(world, book, 'carbine', opening, room)) return true;
      return false;
    }
    if (placed < goal.sconces) {
      if (room >= sconceCost && tryPlace(world, book, 'sconce', true)) return true;
      return false;
    }
    if (tryPaths(world, book, goal, room, true)) return true;
  } else if (placed < goal.sconces && room >= sconceCost && tryPlace(world, book, 'sconce', true)) return true;
  else if (tryPaths(world, book, goal, room, false)) return true;
  if (tryUnit(world, book, 'carbine', goal.carbine, room)) return true;
  if (tryUnit(world, book, 'gaff', goal.gaff, room)) return true;
  if (tryUnit(world, book, 'mortar', goal.mortar, room)) return true;
  return false;
}

function military(world: World): number[] {
  const ids: number[] = [];
  for (const entity of world.entities) {
    if (entity.dead || entity.team !== 'player') continue;
    if (entity.kind === 'carbine' || entity.kind === 'gaff' || entity.kind === 'mortar') ids.push(entity.id);
  }
  return ids;
}

function nearestCamp(world: World): Entity | undefined {
  const stake = world.stake;
  if (!stake) return undefined;
  let best: Entity | undefined;
  let bestD = Infinity;
  for (const entity of world.entities) {
    if (entity.dead || entity.kind !== 'granuloma') continue;
    const dist = Math.hypot(entity.x - stake.x, entity.y - stake.y);
    if (dist < bestD || (dist === bestD && best && entity.id < best.id)) {
      best = entity;
      bestD = dist;
    }
  }
  return best;
}

function sendMilitary(world: World, job: GameJob, book: Book): void {
  const row = policy(job.bot);
  if (row.camps && !world.fighting && book.campWave !== world.nextPack) {
    const camp = nearestCamp(world);
    const ids = military(world);
    if (camp && ids.length > 0) {
      world.issueOrder(ids, { type: 'attack', x: camp.x, y: camp.y, targetId: camp.id, seamId: 0 });
      book.campWave = world.nextPack;
      for (const id of ids) book.posted.add(id);
      return;
    }
  }
  const slot = selfplay.defenseSlots[job.map][0];
  if (!slot) return;
  const fresh: number[] = [];
  for (const entity of world.entities) {
    if (entity.dead || book.posted.has(entity.id)) continue;
    if (entity.kind !== 'carbine' && entity.kind !== 'gaff' && entity.kind !== 'mortar') continue;
    fresh.push(entity.id);
    book.posted.add(entity.id);
  }
  if (fresh.length === 0) return;
  world.issueOrder(fresh, { type: 'attackMove', x: slot[0] + 1, y: slot[1] + 1, targetId: 0, seamId: 0 });
}

function afford(world: World, kind: string): boolean {
  const def = world.data.structures[kind];
  if (!def) return false;
  return world.sinter >= def.costS && world.naphtha >= def.costN && world.sedge >= def.costD && world.hardpan >= (def.costH ?? 0);
}

/** Starting riggers are not given a gather order by the rally. Send idle ones to nearby seams. */
function sendGather(world: World): void {
  const stake = world.stake;
  if (!stake) return;
  const reach = selfplay.runner.seamScanTiles;
  const seams: Entity[] = [];
  for (const entity of world.entities) {
    if (entity.dead || entity.kind !== 'seam' || entity.seamAmount <= 0) continue;
    if (Math.hypot(entity.x - stake.x, entity.y - stake.y) > reach) continue;
    seams.push(entity);
  }
  seams.sort((a, b) => a.id - b.id);
  if (seams.length === 0) return;
  const load = new Map<number, number>();
  for (const seam of seams) load.set(seam.id, 0);
  const idle: Entity[] = [];
  for (const entity of world.entities) {
    if (entity.dead || entity.kind !== 'rigger') continue;
    if (load.has(entity.seamId)) load.set(entity.seamId, (load.get(entity.seamId) ?? 0) + 1);
    if (entity.orders.length > 0 || entity.job !== 'none' || entity.hold) continue;
    idle.push(entity);
  }
  for (const rigger of idle) {
    let best = seams[0];
    let bestN = Infinity;
    for (const seam of seams) {
      const n = load.get(seam.id) ?? 0;
      if (n < bestN) {
        best = seam;
        bestN = n;
      }
    }
    world.issueOrder([rigger.id], { type: 'gather', x: best.x, y: best.y, targetId: 0, seamId: best.id });
    load.set(best.id, bestN + 1);
  }
}

/** One command, once a second. Buildings come first, then a mix of riggers and the kit. */
export function act(world: World, job: GameJob, book: Book): void {
  if (job.scenario !== 'full' || job.bot === 'idle' || world.stakeLost || world.victory) return;
  sendGather(world);
  sendMilitary(world, job, book);
  const goal = targetsOf(job.bot);
  const row = policy(job.bot);
  if (frozen(world, book, job.bot, goal)) return;

  if (row.cairns && buildings(world, 'cairn').length < cairnSites(world)) {
    if (tryPlace(world, book, 'cairn', false)) return;
  }

  const yard = ensure(world, book, 'yard');
  if (yard === 'wait') return;
  if (yard === 'ready') {
    const range = ensure(world, book, 'range');
    if (range === 'wait') return;
  }

  const needsNaphtha = goal.lens > 0 || goal.pitch > 0 || goal.mortar > 0;
  if (needsNaphtha && buildings(world, 'derrick').length === 0 && afford(world, 'derrick')) {
    if (tryPlace(world, book, 'derrick', false)) return;
  }
  if (goal.lens > 0 && buildings(world, 'ledger').length === 0 && afford(world, 'ledger')) {
    if (tryPlace(world, book, 'ledger', false)) return;
  }
  if ((goal.pitch > 0 || goal.mortar > 0) && buildings(world, 'pit').length === 0 && afford(world, 'pit')) {
    if (tryPlace(world, book, 'pit', false)) return;
  }

  const goalRiggers = riggerTarget(world, row.cairns === true);
  book.step += 1;
  if (row.cairns && countUnit(world, 'rigger') < goalRiggers) {
    if (trainOrSupply(world, book, 'rigger', false)) return;
  }
  if (tryDefence(world, book, job.bot, goal)) return;
  if (countUnit(world, 'rigger') < goalRiggers) trainOrSupply(world, book, 'rigger', false);
}
