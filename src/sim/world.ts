// Runs the match: mining, training, building, combat, and the wave director.
import { type GameData, type SconcePath, type TrainDef, type UnitDef } from './data';
import { resolveHit } from './damage';
import { circleBlocked, circleHitsAabb, idx, inBounds, nearestWalkable, tileBlocked } from './grid';
import { segmentClear } from './pathfind';
import { makeRng } from './rng';
import { edgeGap, inWeaponRange } from './rules';
import { parseMap, type ParsedMap } from './mapA';
import { liveRoster, rosterThreat, weltCount, type WaveRoster } from './waves';

export type Kind =
  | 'rigger'
  | 'carbine'
  | 'gaff'
  | 'burr'
  | 'scute'
  | 'quill'
  | 'stake'
  | 'seam'
  | 'thicket'
  | 'billet'
  | 'yard'
  | 'range'
  | 'sconce'
  | 'wattle'
  | 'gate'
  | 'welt'
  | 'mortar'
  | 'sighter'
  | 'fray'
  | 'lamp'
  | 'vent'
  | 'hardpan'
  | 'derrick'
  | 'cairn'
  | 'ledger'
  | 'pit'
  | 'rubble'
  | 'ashlar'
  | 'trench'
  | 'granuloma'
  | 'pearl'
  | 'etcher'
  | 'plug';
export type Team = 'player' | 'bug' | 'neutral';
export type Anim = 'idle' | 'move' | 'mine' | 'attack' | 'death' | 'repair' | 'brace' | 'construction' | 'gather_sedge' | 'carry_idle' | 'carry_move' | 'carry_sedge_idle' | 'carry_sedge_move' | 'quarry' | 'carry_hardpan_idle' | 'carry_hardpan_move' | 'working' | 'idle_dry';
export type Job = 'none' | 'toSeam' | 'mining' | 'waiting' | 'toStake' | 'dropping' | 'repair';

export interface Order {
  type: 'move' | 'attack' | 'attackMove' | 'stop' | 'hold' | 'gather' | 'return' | 'patrol' | 'repair' | 'deploy';
  x: number;
  y: number;
  targetId: number;
  seamId: number;
  queue?: boolean;
  /** Where this unit is walking. The shared click stays in x and y. */
  slotX?: number;
  slotY?: number;
}

export interface ProdItem {
  unit: string;
  remaining: number;
  total: number;
  cost: number;
  costN: number;
}

export interface SimEvent {
  kind: 'sound' | 'alert' | 'tracer' | 'stake-lost' | 'supply-full' | 'shot';
  id: string;
  x: number;
  y: number;
  text: string;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
}

export interface PathRequest {
  id: number;
  unitId: number;
  sx: number;
  sy: number;
  gx: number;
  gy: number;
  ex: number;
  ey: number;
  radius: number;
  enemy?: boolean;
  plug?: boolean;
}

export interface Entity {
  id: number;
  kind: Kind;
  team: Team;
  name: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  hp: number;
  maxHp: number;
  armor: number;
  radius: number;
  speed: number;
  sight: number;
  supply: number;
  damage: number;
  range: number;
  attackInterval: number;
  hitscan: boolean;
  autoAcquire: boolean;
  attacks: boolean;
  accelTicks: number;
  decelTicks: number;
  aggroRange: number;
  leash: number;
  prefer: string;
  facing: number;
  vx: number;
  vy: number;
  cooldown: number;
  cargo: number;
  hold: boolean;
  dead: boolean;
  deathTick: number;
  seamAmount: number;
  tileX: number;
  tileY: number;
  orders: Order[];
  path: { x: number; y: number }[] | null;
  pathIndex: number;
  pathToken: number;
  goalX: number;
  goalY: number;
  hasGoal: boolean;
  targetId: number;
  attackMove: boolean;
  job: Job;
  jobTimer: number;
  seamId: number;
  anim: Anim;
  attackTick: number;
  phase: number;
  wander: boolean;
  pushImmune: boolean;
  ignoreCollision: boolean;
  wantsStop: boolean;
  patrolAx: number;
  patrolAy: number;
  patrolBx: number;
  patrolBy: number;
  patrolToB: boolean;
  chasing: boolean;
  chaseX: number;
  chaseY: number;
  mark: string;
  sprite: string;
  armorType: string;
  baseArmor: number;
  structure: boolean;
  footW: number;
  footH: number;
  constructLeft: number;
  constructTotal: number;
  operational: boolean;
  pathName: string;
  gateOpen: boolean;
  gateLocked: boolean;
  gateAxis: string;
  braced: boolean;
  braceLeft: number;
  braceArmor: number;
  cargoKind: string;
  windup: number;
  /** How many ticks the wind-up lasts. Read from the unit data. */
  windupMax: number;
  /** Ticks left on the attack picture. A move order sets this to 0. It does not stop the unit. */
  backswing: number;
  backswingMax: number;
  /** Ticks spent without moving while a goal is set. A repath clears it. */
  stuck: number;
  /** How many fresh paths this goal has asked for without the unit getting closer. */
  repaths: number;
  /** Closest this unit has been to its current goal. */
  progress: number;
  /** True when the last nudge could not find open ground. */
  wedged: boolean;
  /** Ticks this Rigger has spent with nothing to do. */
  idleTicks: number;
  /** Who last hit this Rigger. 0 if nobody has. */
  retaliate: number;
  /** Walking back to where a chase started. */
  returning: boolean;
  /** A camp bug gives up a chase at its leash. Wave bugs do not. */
  camp: boolean;
  /** This bug gave up on a target it could not reach and is going for the Stake. */
  ignorePrey: boolean;
  hasRally: boolean;
  rallyX: number;
  rallyY: number;
  rallySeam: number;
  slowTicks: number;
  beamTime: number;
  beamId: number;
  naphthaPerShot: number;
  bonusLight: number;
  bonusStructure: number;
  cleave: number;
  cleaveRadius: number;
  weapon: string;
  threat: number;
  elite: boolean;
  prefersHigh: boolean;
  stopAtRange: boolean;
  costS: number;
  costD: number;
  costN: number;
  costH: number;
  /** Rich Ring 2 node. A trip hauls 7 instead of 5. */
  richNode: boolean;
  trenchState: string;
  trenchFill: number;
  trenchCap: number;
  trenchTier: string;
  trenchLine: number;
  trenchLeft: number;
  trenchSpikes: boolean;
  upgradeLeft: number;
  upgradeTo: string;
  shredUntil: number;
  campRing: number;
  campId: number;
  stationX: number;
  stationY: number;
  alarmUntil: number;
  cracked: boolean;
  regrowIn: number;
  pearlKind: string;
  pearlLeft: number;
  pearlHome: number;
  carrying: string;
  mass: number;
  supplyProvided: number;
  queue: ProdItem[];
  breaching: boolean;
  breachId: number;
  poolRadius: number;
  poolDps: number;
  poolTicks: number;
  poolSlow: number;
  beamTo: number;
  beamTicks: number;
  sticky: boolean;
  targeting: string;
  /** mobile, deploying, deployed, or undeploying. Only a deployed Mortar fires. */
  deployState: string;
  deployLeft: number;
  minRange: number;
  shellSpeed: number;
  structureBonus: number;
  /** How many enemies sit in this Mortar's chosen clump. */
  cluster: number;
  recrustLeft: number;
  /** True once a dry node has started its slow refill. */
  banking: boolean;
  /** The vent a Derrick caps, or the drop-off a Rigger is walking to. */
  nodeId: number;
  dropId: number;
  /** Ticks left on a planted Lamp. */
  lifeLeft: number;
  /** sinter, sedge, naphtha, or hardpan. */
  resource: string;
  /** How many Riggers may work this node at once. */
  workMax: number;
  /** Tick this Rigger started waiting for a free swing. */
  waitSince: number;
  /** Ticks with no gather progress. The watchdog reads this. */
  gatherStill: number;
  /** Last gather snapshot, so a real change resets the watchdog. */
  gatherKey: string;
  /** True while a gather job is stuck long enough to show on the idle chip. */
  stalled: boolean;
  /** How many loads this Rigger has dropped off. */
  drops: number;
  /** Tick the current swing's wind-up began. -1 when no swing is playing. */
  swingStart: number;
  /** Tick the damage of the current swing lands. */
  swingHit: number;
  /** Who this swing is aimed at. Facing and the lunge read this. */
  swingTarget: number;
}

export type PlayerCommand =
  | { kind: 'order'; ids: number[]; order: Order }
  | { kind: 'train'; unit: string; count: number; buildingId?: number }
  | { kind: 'cancel'; index?: number; buildingId?: number }
  | { kind: 'rally'; x: number; y: number; seamId: number; ids: number[] }
  | { kind: 'demolish'; id: number }
  | { kind: 'build'; building: string; tiles: { x: number; y: number }[] }
  | { kind: 'upgrade'; id: number; path: string }
  | { kind: 'gate'; id: number }
  | { kind: 'lock'; id: number }
  | { kind: 'flare'; x: number; y: number }
  | { kind: 'brace'; ids: number[] }
  | { kind: 'call-early' }
  | { kind: 'cancel-build'; id: number }
  | { kind: 'deploy'; ids: number[] }
  | { kind: 'lamp'; id: number; x: number; y: number }
  | { kind: 'lock-all' };

export interface CreateOptions {
  seed?: number;
  dummies?: number;
  bench?: number;
  /** One seam and exactly this many Riggers. Spawner stays off. */
  miningRiggers?: number;
  enableSpawner?: boolean;
  /** Start as if waves before this one were already cleared. 0 leaves the normal opener. */
  startWave?: number;
  /** Override the starting Sinter. Omit to use the data file. */
  startSinter?: number;
  /** Override the starting Naphtha. Omit to use the map. */
  startNaphtha?: number;
  /** Multiplies the opener, the calm, and a skipped-wave prep. */
  calmScale?: number;
  /** Which ground to build. The game defaults to Six Spokes. Tests that omit this stay on the 3A map. */
  map?: '3a' | 'A';
  /** The Six Spokes file, required when map is A. */
  mapText?: string;
  etcher?: boolean;
  plug?: boolean;
}

interface IncomingPath {
  id: number;
  points: { x: number; y: number }[];
}

const CELL = 2;

export class World {
  readonly data: GameData;
  readonly width: number;
  readonly height: number;
  readonly grid: Uint8Array;
  /** Per-tile walk cost for friendlies. Blocked tiles are still the grid. */
  readonly moveCost: Float64Array;
  /** Per-tile walk cost for enemies. Trenches cost them more. */
  readonly enemyCost: Float64Array;
  readonly elevation: Uint8Array;
  readonly fog: Uint8Array;
  readonly rockTiles: { x: number; y: number }[] = [];
  readonly entities: Entity[] = [];
  readonly pending: PlayerCommand[] = [];
  readonly events: SimEvent[] = [];
  readonly production: ProdItem[] = [];

  tickCount = 0;
  sinter: number;
  gained = 0;
  burrsKilled = 0;
  stakeLost = false;
  stakeId = 0;
  nextPack = 1;
  nextPackTick: number;
  gridVersion = 1;
  rallyX = 0;
  rallyY = 0;
  rallySeam = 0;
  hasRally = false;
  /** Tick the current rally was set. The marker pulses for half a second after this. */
  rallySetTick = -1;
  lastAlertX = 0;
  lastAlertY = 0;
  lastAlertText = '';
  hasAlert = false;
  supplyLatched = false;
  sedge: number;
  naphtha: number;
  hardpan = 0;
  /** False until the first Naphtha drop, so the slot can read as a dash. */
  naphthaSeen = false;
  hardpanSeen = false;
  /** Tick when Flare may be cast again. */
  flareReady = 0;
  flareReady2 = 0;
  readonly feed: { text: string; id: string }[] = [];
  cairnHinted = false;
  pulseCount = 0;
  readonly deliveries: { tick: number; resource: string; amount: number }[] = [];
  wavesCleared = 0;
  fighting = false;
  waveRoster: WaveRoster | null = null;
  pulsesDone = 0;
  nextPulseTick = 0;
  packSpawnTick = -1;
  packSpawned = true;
  fightUntil = 0;
  remainBurr = 0;
  remainScute = 0;
  remainQuill = 0;
  remainHard = 0;
  readonly welts: { x: number; y: number }[] = [];
  readonly announcedWelts: { x: number; y: number }[] = [];
  readonly flares: { x: number; y: number; until: number; radius: number }[] = [];
  readonly pools: { x: number; y: number; r: number; dps: number; slow: number; ticks: number; cauter: boolean }[] = [];
  enemiesKilled = 0;
  naphthaAlert = false;
  sealText = '';
  /** Last reason a train was refused. Empty when the last train was accepted. */
  notice = '';
  /** How many Riggers were idle long enough the last time we said so. */
  idleAlerted = 0;
  /** Times the gather watchdog had to re-issue a job. Tests expect zero. */
  gatherStalls = 0;
  /** One line per pulse, so a wave test can check who spawned where. */
  readonly spawnLog: { wave: number; pulse: number; counts: Record<string, number>; hp: number }[] = [];
  /** First bug of this wave, for the intercept note. */
  firstSpawn: { x: number; y: number; wave: number } | null = null;
  private calmScale = 1;
  mapId: '3a' | 'A' = '3a';
  readonly voidTiles: Uint8Array;
  pearls = 0;
  mothers = 0;
  pearlGround = 0;
  pearlCarried = 0;
  pearlBanked = 0;
  pearlSpent = 0;
  pearlReturned = 0;
  inflammation = 0;
  inflamWaves = 0;
  inflamShown = '';
  sunk = 0;
  waveSpawned = 0;
  waveKilled = 0;
  waveSunk = 0;
  victory = false;
  drillLevel = 0;
  readonly learned = new Set<string>();
  research: { id: string; left: number; s: number; n: number; p: number; m: number } | null = null;
  etcherOn = false;
  plugOn = false;
  fightBegan = 0;
  bossWeltIds: string[] = [];
  private trenchSerial = 1;
  /** Bodies still to spawn before the elite or boss pack. */
  private regularLeft = 0;
  readonly plugCost: Float64Array;

  private readonly rng: () => number;
  private readonly enableSpawner: boolean;
  private nextId = 1;
  private pathSeq = 1;
  private readonly pathRequests: PathRequest[] = [];
  private readonly incoming: IncomingPath[] = [];
  private readonly index = new Map<number, Entity>();
  private readonly buckets = new Map<number, Entity[]>();
  private readonly bucketKeys: number[] = [];
  private readonly near: Entity[] = [];
  /** Bodies waiting for a free slot, in the wave's original order. */
  private readonly spawnQueue: string[] = [];
  /** Bodies the next pulses have not released yet. */
  private readonly pulseQueue: string[] = [];
  readonly shells: { x: number; y: number; tx: number; ty: number; damage: number; bonus: number; left: number; sx: number; sy: number }[] = [];
  /** Splash rings the view draws for a moment. */
  readonly impacts: { x: number; y: number; until: number }[] = [];
  private cairnAlarm = new Map<number, number>();
  private baseCursor = 0;
  private snapVent: Entity | null = null;

  constructor(data: GameData, opts: CreateOptions = {}) {
    this.data = data;
    const six = opts.map === 'A' ? parseMap(opts.mapText ?? '') : null;
    if (opts.map === 'A' && !opts.mapText) throw new Error('Six Spokes needs the map text');
    this.mapId = six ? 'A' : '3a';
    this.width = six?.width ?? data.map.width;
    this.height = six?.height ?? data.map.height;
    this.grid = new Uint8Array(this.width * this.height);
    this.moveCost = new Float64Array(this.width * this.height);
    this.moveCost.fill(data.phase3.pathOpen);
    this.enemyCost = new Float64Array(this.width * this.height);
    this.enemyCost.fill(data.phase3.pathOpen);
    this.plugCost = new Float64Array(this.width * this.height);
    this.plugCost.fill(data.phase3.pathOpen);
    this.elevation = new Uint8Array(this.width * this.height);
    this.voidTiles = new Uint8Array(this.width * this.height);
    this.fog = new Uint8Array(this.width * this.height);
    this.sinter = opts.startSinter ?? data.resources.start;
    this.sedge = data.phase2.sedgeStart;
    this.naphtha = opts.startNaphtha ?? data.map.startNaphtha ?? data.phase2.naphthaStart;
    this.naphthaSeen = this.naphtha > 0;
    this.rng = makeRng(opts.seed ?? 1);
    this.enableSpawner = opts.enableSpawner !== false && opts.miningRiggers === undefined;
    this.calmScale = opts.calmScale && opts.calmScale > 0 ? opts.calmScale : 1;
    this.etcherOn = opts.etcher === true || this.data.phase3b.etcher.enabledInWaves;
    this.plugOn = opts.plug === true || this.data.phase3b.plug.enabledInWaves;
    const opener = opts.startWave && opts.startWave > 1 ? data.phase3.prepCalmSeconds : data.phase2.waves.firstCalmSeconds;
    this.nextPackTick = Math.round(opener * this.calmScale * data.sim.tickHz);
    if (opts.startWave && opts.startWave > 1) {
      this.nextPack = Math.floor(opts.startWave);
      this.wavesCleared = this.nextPack - 1;
    }
    if (six) this.installSixSpokes(six);
    else this.buildTerrain(opts.miningRiggers !== undefined);
    const [sx, sy] = six ? [six.stake.x, six.stake.y] : data.map.stakeTile;
    const fw = data.stake.footprint[0];
    const fh = data.stake.footprint[1];
    const stake = this.spawnStake(sx + fw / 2, sy + fh / 2, sx, sy, fw, fh);
    this.rallyX = stake.x + fw / 2 + 1;
    this.rallyY = stake.y;
    if (opts.miningRiggers !== undefined) {
      this.addSeam(55, 48);
      for (let i = 0; i < opts.miningRiggers; i++) {
        this.spawnUnit('rigger', 'player', 50.7, 46.4 + i * 0.7, false);
      }
    } else if (!six) {
      for (const [tx, ty] of data.map.seams) this.addSeam(tx, ty);
      for (const [tx, ty] of data.map.thickets) this.addThicket(tx, ty);
      for (const [tx, ty] of data.map.vents ?? []) this.addVent(tx, ty, data.phase3.homeVent);
      for (const pan of data.map.hardpan ?? []) this.addHardpan(pan.x, pan.y, pan.w, pan.h);
      for (const site of data.map.cairnSites ?? []) {
        for (const [tx, ty] of site.seams) this.addSeam(tx, ty, data.phase3.cairnSeam);
        this.addVent(site.vent[0], site.vent[1], data.phase3.homeVent);
      }
      for (const [x, y] of data.map.welts) this.addWelt(x, y);
      for (const [x, y] of data.map.startRiggers) this.spawnUnit('rigger', 'player', x, y, false);
      const dummies = opts.dummies ?? 0;
      for (let i = 0; i < dummies; i++) {
        const spot = this.randomOpen(8, 8, 30, 70);
        this.spawnUnit('carbine', 'player', spot.x, spot.y, true);
      }
      const bench = opts.bench ?? 0;
      for (let i = 0; i < bench; i++) {
        const bug = this.spawnUnit('fray', 'bug', 20 + (i % 20) * 0.8, 20 + Math.floor(i / 20) * 0.8, false);
        if (this.stake) this.setGoal(bug, this.stake.x, this.stake.y);
      }
    }
      this.announceWelts();
    this.rallyOnHomeSeam();
    this.updateFog();
  }

  /** Six Spokes: resources, camps, and high ground from the text grid. */
  private installSixSpokes(map: ParsedMap): void {
    this.bossWeltIds = map.bossWelts.slice();
    this.grid.set(map.grid);
    this.elevation.set(map.elevation);
    this.voidTiles.set(map.voidTiles);
    this.rockTiles.push(...map.rocks);
    for (let i = 0; i < map.ramp.length; i++) {
      if (!map.ramp[i]) continue;
      this.moveCost[i] = this.data.phase3.pathRamp;
      this.enemyCost[i] = this.data.phase3.pathRamp;
    }
    const nearCairn = (x: number, y: number) => map.cairnSites.some((site) => Math.hypot(x - (site.x + site.w / 2), y - (site.y + site.h / 2)) < 16);
    for (const seam of map.seams) {
      const rich = seam.char === 'S';
      const amount = rich ? 1200 : nearCairn(seam.x, seam.y) ? this.data.phase3.cairnSeam : this.data.resources.seamAmount;
      const node = this.addSeam(seam.x, seam.y, amount);
      node.richNode = rich;
      node.footW = seam.w;
      node.footH = seam.h;
    }
    for (const vent of map.vents) {
      const amount = vent.char === 'N' ? this.data.phase3.richVent : this.data.phase3.homeVent;
      this.addVent(vent.x, vent.y, amount);
    }
    for (const pan of map.hardpan) this.addHardpan(pan.x, pan.y, pan.w, pan.h);
    for (const thicket of map.thickets) this.addThicket(thicket.x, thicket.y);
    for (const site of map.cairnSites) this.addCairnMark(site);
    for (const camp of map.camps) this.addCamp(camp);
    for (const welt of map.welts) this.addWelt(welt.x + 0.5, welt.y + 0.5);
    const stake = map.stake;
    for (let i = 0; i < 6; i++) {
      const x = stake.x + 0.8 + (i % 3) * 0.9;
      const y = stake.y + stake.h + 1.2 + Math.floor(i / 3) * 0.9;
      this.spawnUnit('rigger', 'player', x, y, false);
    }
  }

  private addCairnMark(site: { x: number; y: number; w: number; h: number }): void {
    const mark = this.makeEntity('cairn', 'neutral', site.x + site.w / 2, site.y + site.h / 2);
    mark.name = 'Cairn site';
    mark.sprite = 'cairn_site_marker';
    mark.radius = 1.2;
    mark.tileX = site.x;
    mark.tileY = site.y;
    mark.footW = site.w;
    mark.footH = site.h;
    mark.hp = 1;
    mark.maxHp = 1;
    mark.ignoreCollision = true;
    mark.attacks = false;
    this.entities.push(mark);
    this.index.set(mark.id, mark);
  }

  private addCamp(camp: { char: string; x: number; y: number; w: number; h: number }): void {
    const ring = camp.char === '1' ? 1 : camp.char === '2' ? 2 : 3;
    const spec = ring === 1 ? this.data.phase3b.camps.r1 : ring === 2 ? this.data.phase3b.camps.r2 : this.data.phase3b.camps.r3;
    const body = this.makeEntity('granuloma', 'bug', camp.x + camp.w / 2, camp.y + camp.h / 2);
    body.name = ring === 3 ? 'Granuloma R3' : ring === 2 ? 'Granuloma R2' : 'Granuloma R1';
    body.sprite = ring === 3 ? 'granuloma_r3' : ring === 2 ? 'granuloma_r2' : 'granuloma_r1';
    body.hp = spec.hp;
    body.maxHp = spec.hp;
    body.armor = spec.armor;
    body.radius = spec.radius;
    body.tileX = camp.x;
    body.tileY = camp.y;
    body.footW = camp.w;
    body.footH = camp.h;
    body.structure = true;
    body.campRing = ring;
    body.attacks = false;
    body.armorType = 'Structure';
    this.entities.push(body);
    this.index.set(body.id, body);
    const guards = spec.guards as Record<string, number>;
    let n = 0;
    for (const [kind, count] of Object.entries(guards)) {
      for (let i = 0; i < count; i++) {
        const ang = (n / 12) * Math.PI * 2;
        n += 1;
        const guard = this.spawnUnit(kind, 'bug', body.x + Math.cos(ang) * (camp.w / 2 + 1.4), body.y + Math.sin(ang) * (camp.h / 2 + 1.4), false);
        guard.camp = true;
        guard.campId = body.id;
        guard.stationX = guard.x;
        guard.stationY = guard.y;
        guard.mass = this.data.phase3b.mass[kind as keyof typeof this.data.phase3b.mass] ?? guard.mass;
      }
    }
  }

  private buildTerrain(skipDressing: boolean): void {
    const { map } = this.data;
    if (skipDressing) return;
    for (const rock of map.rocks) {
      for (const [dx, dy] of rock.tiles) {
        const x = rock.x + dx;
        const y = rock.y + dy;
        this.block(x, y);
        this.rockTiles.push({ x, y });
      }
    }
    const p = map.plateau;
    for (let y = p.y; y < p.y + p.h; y++) {
      for (let x = p.x; x < p.x + p.w; x++) {
        const edge = x === p.x || y === p.y || x === p.x + p.w - 1 || y === p.y + p.h - 1;
        const ramp = x === p.rampX && y === p.rampY;
        if (edge && !ramp) this.block(x, y);
        if (!ramp) this.elevation[idx(x, y, this.width)] = 1;
        if (ramp) {
          const at = idx(x, y, this.width);
          this.moveCost[at] = this.data.phase3.pathRamp;
          this.enemyCost[at] = this.data.phase3.pathRamp;
        }
      }
    }
  }

  private block(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.grid[idx(x, y, this.width)] = 1;
  }

  private spawnStake(x: number, y: number, tileX: number, tileY: number, fw: number, fh: number): Entity {
    const def = this.data.stake;
    const e = this.makeEntity('stake', 'player', x, y);
    e.name = def.name;
    e.hp = def.hp;
    e.maxHp = def.hp;
    e.armor = def.armor;
    e.radius = def.radius;
    e.sight = def.sight;
    e.mark = def.mark;
    e.sprite = 'stake';
    e.armorType = 'Structure';
    e.baseArmor = def.armor;
    e.structure = true;
    e.operational = true;
    e.footW = fw;
    e.footH = fh;
    e.tileX = tileX;
    e.tileY = tileY;
    for (let ty = tileY; ty < tileY + fh; ty++) {
      for (let tx = tileX; tx < tileX + fw; tx++) this.block(tx, ty);
    }
    this.stakeId = e.id;
    this.entities.push(e);
    this.index.set(e.id, e);
    return e;
  }

  private addSeam(tileX: number, tileY: number, amount = this.data.resources.seamAmount): Entity {
    const e = this.makeEntity('seam', 'neutral', tileX + 0.5, tileY + 0.5);
    e.name = 'Sinter seam';
    e.radius = 0.5;
    e.resource = 'sinter';
    e.seamAmount = amount;
    e.hp = e.seamAmount;
    e.maxHp = e.seamAmount;
    e.tileX = tileX;
    e.tileY = tileY;
    e.mark = 'Si';
    e.sprite = 'node_sinter_seam';
    e.structure = true;
    e.armorType = 'Structure';
    this.block(tileX, tileY);
    this.entities.push(e);
    this.index.set(e.id, e);
    return e;
  }

  private spawnUnit(kind: string, team: Team, x: number, y: number, wander: boolean): Entity {
    const key = kind === 'scuteHardened' ? 'scute' : kind;
    const def = this.data.units[kind] ?? this.data.units[key];
    const e = this.unitFromDef(key as Kind, team, x, y, def);
    e.wander = wander;
    this.entities.push(e);
    this.index.set(e.id, e);
    return e;
  }

  private addThicket(tileX: number, tileY: number): Entity {
    const e = this.makeEntity('thicket', 'neutral', tileX + 0.5, tileY + 0.5);
    e.name = 'Sedge thicket';
    e.radius = 0.5;
    e.seamAmount = this.data.phase2.sedgeAmount;
    e.hp = e.seamAmount;
    e.maxHp = e.seamAmount;
    e.tileX = tileX;
    e.tileY = tileY;
    e.mark = 'Se';
    e.sprite = 'node_sedge';
    e.structure = true;
    e.cargoKind = 'sedge';
    e.resource = 'sedge';
    this.block(tileX, tileY);
    this.entities.push(e);
    this.index.set(e.id, e);
    return e;
  }

  /** A 2×2 Naphtha seep. It blocks walking until a Derrick is built on the same tiles. */
  private addVent(tileX: number, tileY: number, amount: number): Entity {
    const e = this.makeEntity('vent', 'neutral', tileX + 1, tileY + 1);
    e.name = 'Naphtha vent';
    e.radius = 1;
    e.resource = 'naphtha';
    e.seamAmount = amount;
    e.hp = amount;
    e.maxHp = amount;
    e.tileX = tileX;
    e.tileY = tileY;
    e.footW = 2;
    e.footH = 2;
    e.mark = 'N';
    e.sprite = 'node_naphtha_vent';
    e.structure = true;
    e.workMax = this.data.phase3.ventWorkers;
    for (let y = tileY; y < tileY + 2; y++) {
      for (let x = tileX; x < tileX + 2; x++) this.block(x, y);
    }
    this.entities.push(e);
    this.index.set(e.id, e);
    return e;
  }

  /** Basin rock. Empty outcrops become rubble and stop blocking the path. */
  private addHardpan(tileX: number, tileY: number, w: number, h: number): Entity {
    const large = w > 1 || h > 1;
    const amount = large ? this.data.phase3.hardpanLarge : this.data.phase3.hardpanSmall;
    const e = this.makeEntity('hardpan', 'neutral', tileX + w / 2, tileY + h / 2);
    e.name = 'Hardpan';
    e.radius = large ? 1 : 0.5;
    e.resource = 'hardpan';
    e.seamAmount = amount;
    e.hp = amount;
    e.maxHp = amount;
    e.tileX = tileX;
    e.tileY = tileY;
    e.footW = w;
    e.footH = h;
    e.mark = 'H';
    e.sprite = large ? 'node_hardpan_large' : 'node_hardpan_small';
    e.structure = true;
    e.workMax = this.data.phase3.hardpanWorkers;
    for (let y = tileY; y < tileY + h; y++) {
      for (let x = tileX; x < tileX + w; x++) this.block(x, y);
    }
    this.entities.push(e);
    this.index.set(e.id, e);
    return e;
  }

  private addWelt(x: number, y: number): void {
    this.welts.push({ x, y });
    const e = this.makeEntity('welt', 'neutral', x, y);
    e.name = 'Welt';
    e.sprite = 'welt';
    e.radius = 0.8;
    e.structure = true;
    e.attacks = false;
    e.hp = 1;
    e.maxHp = 1;
    this.entities.push(e);
    this.index.set(e.id, e);
  }

  private unitFromDef(kind: Kind, team: Team, x: number, y: number, def: UnitDef): Entity {
    const e = this.makeEntity(kind, team, x, y);
    e.name = def.name;
    e.hp = def.hp;
    e.maxHp = def.hp;
    e.armor = def.armor;
    e.radius = def.radius;
    e.speed = def.speed;
    e.sight = def.sight;
    e.supply = def.supply;
    e.damage = def.damage;
    e.range = def.range;
    e.attackInterval = def.cooldown;
    e.windupMax = def.windup ?? 0;
    e.backswingMax = def.backswing ?? 0;
    e.minRange = def.minRange ?? 0;
    e.shellSpeed = def.shellSpeed ?? 0;
    e.structureBonus = def.structureBonus ?? 0;
    e.deployLeft = 0;
    if (kind === 'mortar') e.deployState = 'mobile';
    e.hitscan = def.weapon === 'hitscan';
    e.autoAcquire = def.autoAcquire;
    e.attacks = def.attacks;
    e.accelTicks = def.accelTicks;
    e.decelTicks = def.decelTicks;
    e.aggroRange = def.aggroRange ?? 0;
    e.leash = def.leash ?? 0;
    e.prefer = def.prefer ?? '';
    e.mark = def.mark;
    e.sprite = def.sprite || String(kind);
    e.armorType = def.armorType;
    e.baseArmor = def.armor;
    e.weapon = def.weapon;
    e.bonusLight = def.bonusLight ?? 0;
    e.bonusStructure = def.bonusStructure ?? 0;
    e.cleave = def.cleave ?? 0;
    e.cleaveRadius = def.cleaveRadius ?? 0;
    e.braceArmor = def.braceArmor ?? 0;
    e.threat = def.threat ?? 0;
    e.mass = def.mass ?? this.data.phase3b.mass[kind as keyof typeof this.data.phase3b.mass] ?? 0;
    e.stopAtRange = def.stopAtRange === true;
    e.prefersHigh = def.prefersHigh === true;
    e.elite = kind === 'scute' && def.sprite === 'bug_scute_hardened';
    return e;
  }

  private makeEntity(kind: Kind, team: Team, x: number, y: number): Entity {
    return {
      id: this.nextId++,
      kind,
      team,
      name: kind,
      x,
      y,
      prevX: x,
      prevY: y,
      hp: 1,
      maxHp: 1,
      armor: 0,
      radius: 0.3,
      speed: 0,
      sight: 0,
      supply: 0,
      damage: 0,
      range: 0,
      attackInterval: 1,
      hitscan: false,
      autoAcquire: false,
      attacks: false,
      accelTicks: 2,
      decelTicks: 1,
      aggroRange: 0,
      leash: 0,
      prefer: '',
      facing: Math.PI / 2,
      vx: 0,
      vy: 0,
      cooldown: 0,
      cargo: 0,
      hold: false,
      dead: false,
      deathTick: 0,
      seamAmount: 0,
      tileX: -1,
      tileY: -1,
      orders: [],
      path: null,
      pathIndex: 0,
      pathToken: 0,
      goalX: x,
      goalY: y,
      hasGoal: false,
      targetId: 0,
      attackMove: false,
      job: 'none',
      jobTimer: 0,
      seamId: 0,
      anim: 'idle',
      attackTick: -999,
      phase: 0,
      wander: false,
      pushImmune: false,
      ignoreCollision: false,
      wantsStop: false,
      patrolAx: x,
      patrolAy: y,
      patrolBx: x,
      patrolBy: y,
      patrolToB: true,
      chasing: false,
      chaseX: x,
      chaseY: y,
      mark: '',
      sprite: kind,
      armorType: 'Light',
      baseArmor: 0,
      structure: false,
      footW: 0,
      footH: 0,
      constructLeft: 0,
      constructTotal: 0,
      operational: true,
      pathName: '',
      gateOpen: false,
      gateLocked: false,
      gateAxis: 'h',
      braced: false,
      braceLeft: 0,
      braceArmor: 0,
      cargoKind: '',
      windup: 0,
      windupMax: 0,
      backswing: 0,
      backswingMax: 0,
      stuck: 0,
      repaths: 0,
      progress: Infinity,
      wedged: false,
      idleTicks: 0,
      retaliate: 0,
      returning: false,
      camp: false,
      ignorePrey: false,
      hasRally: false,
      rallyX: x,
      rallyY: y,
      rallySeam: 0,
      slowTicks: 0,
      beamTime: 0,
      beamId: 0,
      naphthaPerShot: 0,
      bonusLight: 0,
      bonusStructure: 0,
      cleave: 0,
      cleaveRadius: 0,
      weapon: '',
      threat: 0,
      elite: false,
      prefersHigh: false,
      stopAtRange: false,
      costS: 0,
      costD: 0,
      costN: 0,
      costH: 0,
      richNode: false,
      trenchState: '',
      trenchFill: 0,
      trenchCap: 0,
      trenchTier: '',
      trenchLine: 0,
      trenchLeft: 0,
      trenchSpikes: false,
      upgradeLeft: 0,
      upgradeTo: '',
      shredUntil: 0,
      campRing: 0,
      campId: 0,
      stationX: 0,
      stationY: 0,
      alarmUntil: 0,
      cracked: false,
      regrowIn: 0,
      pearlKind: '',
      pearlLeft: 0,
      pearlHome: 0,
      carrying: '',
      mass: 0,
      supplyProvided: 0,
      queue: [],
      breaching: false,
      breachId: 0,
      poolRadius: 0,
      poolDps: 0,
      poolTicks: 0,
      poolSlow: 0,
      beamTo: 0,
      beamTicks: 90,
      sticky: false,
      targeting: 'nearest',
      deployState: 'mobile',
      deployLeft: 0,
      minRange: 0,
      shellSpeed: 0,
      structureBonus: 0,
      cluster: 0,
      recrustLeft: 0,
      banking: false,
      nodeId: 0,
      dropId: 0,
      lifeLeft: 0,
      resource: '',
      workMax: 1,
      waitSince: 0,
      gatherStill: 0,
      gatherKey: '',
      stalled: false,
      drops: 0,
      swingStart: -1,
      swingHit: -1,
      swingTarget: 0,
    };
  }

  byId(id: number): Entity | undefined {
    return this.index.get(id);
  }

  get stake(): Entity | undefined {
    return this.index.get(this.stakeId);
  }

  supplyUsed(): number {
    let n = 0;
    for (const e of this.entities) {
      if (!e.dead && e.supply > 0) n += e.supply;
    }
    return n;
  }

  supplyCap(): number {
    const stake = this.stake;
    if (!stake || stake.dead) return 0;
    let cap = this.data.stake.supplyProvided;
    for (const entity of this.entities) {
      if (!entity.dead && entity.operational && entity.supplyProvided > 0) cap += entity.supplyProvided;
    }
    return Math.min(this.data.sim.supplyCap, cap);
  }

  issueOrder(ids: number[], order: Order): void {
    this.pending.push({ kind: 'order', ids: ids.slice(), order: { ...order } });
  }

  issueTrain(unit: string, count: number, buildingId = 0): void {
    this.pending.push({ kind: 'train', unit, count, buildingId: buildingId || undefined });
  }

  /** Queue icons, including trains pressed this frame that the tick has not committed yet. */
  queueView(entity: Entity): ProdItem[] {
    const live = entity.kind === 'stake' ? this.production : entity.queue;
    const items = live.map((item) => ({ ...item }));
    for (const cmd of this.pending) {
      if (cmd.kind !== 'train') continue;
      const onThis = cmd.buildingId ? cmd.buildingId === entity.id : entity.kind === 'stake';
      if (!onThis) continue;
      const train = entity.kind === 'stake' ? this.findTrain(cmd.unit) : this.trainOn(entity, cmd.unit);
      if (!train) continue;
      const add = Math.min(this.data.sim.productionQueueMax - items.length, Math.max(0, Math.floor(cmd.count)));
      for (let n = 0; n < add; n++) items.push({ unit: train.unit, remaining: train.time, total: train.time, cost: train.cost, costN: train.costN ?? 0 });
    }
    return items;
  }

  /**
   * The selected building that should take the next unit.
   * Shortest queue wins. A tie goes to the one with the least time left.
   * Returns 0 when none of them can train it.
   */
  bestTrainBuilding(unit: string, ids: number[]): number {
    let best = 0;
    let bestCount = Infinity;
    let bestTime = Infinity;
    for (const id of ids) {
      const entity = this.index.get(id);
      if (!entity || entity.dead || !entity.operational) continue;
      const train = entity.kind === 'stake' ? this.findTrain(unit) : this.trainOn(entity, unit);
      if (!train) continue;
      const items = this.queueView(entity);
      if (items.length >= this.data.sim.productionQueueMax) continue;
      const timeLeft = items.reduce((sum, item) => sum + item.remaining, 0);
      const shorter = items.length < bestCount;
      const quicker = items.length === bestCount && timeLeft < bestTime;
      if (shorter || quicker) {
        best = entity.id;
        bestCount = items.length;
        bestTime = timeLeft;
      }
    }
    return best;
  }

  issueCancel(index?: number, buildingId = 0): void {
    this.pending.push({ kind: 'cancel', index, buildingId: buildingId || undefined });
  }

  issueRally(x: number, y: number, seamId = 0, buildingIds: number[] = []): void {
    this.pending.push({ kind: 'rally', x, y, seamId, ids: buildingIds.slice() });
  }

  /** Remove one of your buildings. The Stake cannot be removed. */
  issueDemolish(id: number): void {
    this.pending.push({ kind: 'demolish', id });
  }

  /** The tile a ghost should lock to. Derricks and Cairns jump onto their sites. */
  snapTile(kind: string, tileX: number, tileY: number): { x: number; y: number } {
    if (kind === 'derrick') {
      const vent = this.ventNear(tileX, tileY);
      if (vent) return { x: vent.tileX, y: vent.tileY };
    }
    if (kind === 'cairn') {
      const site = this.siteNear(tileX, tileY);
      if (site) return { x: site.x, y: site.y };
    }
    return { x: tileX, y: tileY };
  }

  /** True when that footprint is free and the building's requirement is met. */
  canPlace(kind: string, tileX: number, tileY: number): boolean {
    return this.placeRefusal(kind, tileX, tileY) === '';
  }

  /** Why a building cannot go here. Empty when it can. */
  placeRefusal(kind: string, tileX: number, tileY: number): string {
    const def = this.data.structures[kind];
    if (!def) return this.data.strings.cantPlace;
    const missing = this.missingRequirement(def.requires);
    if (missing) return missing;
    if (this.sinter < def.costS) return this.data.strings.notEnoughSinter;
    if (this.sedge < def.costD) return this.data.strings.notEnoughSedge;
    if (this.naphtha < def.costN) return this.data.strings.notEnoughNaphtha;
    if (kind === 'derrick') return this.ventRefusal(tileX, tileY);
    if (kind === 'cairn') return this.cairnRefusal(tileX, tileY);
    if (this.tooClose(tileX, tileY)) return 'Too close to a Granuloma or Welt';
    if (!this.footClear(tileX, tileY, def.footprint[0], def.footprint[1])) return this.data.strings.cantPlace;
    return '';
  }

  /** Sinter after pending trains and refunds, so the HUD can update the same frame. */
  previewSinter(): number {
    return this.projectEconomy(false).sinter;
  }

  previewQueue(): ProdItem[] {
    return this.projectEconomy(false).queue;
  }

  takePathRequests(): PathRequest[] {
    return this.pathRequests.splice(0, this.pathRequests.length);
  }

  submitPath(id: number, points: { x: number; y: number }[]): void {
    this.incoming.push({ id, points });
  }

  /**
   * Rally marker for the player view. Hidden unless the Stake is selected.
   * The flag pulses for one second (two beats) after the point is set. It is not an entity, so it cannot be clicked.
   */
  rallyMarker(stakeSelected: boolean): { x: number; y: number; pulse: boolean } | null {
    if (!this.hasRally || !stakeSelected || this.stakeLost) return null;
    const age = (this.tickCount - this.rallySetTick) / this.data.sim.tickHz;
    return { x: this.rallyX, y: this.rallyY, pulse: age >= 0 && age < this.data.sim.rallyPulseSeconds };
  }

  tick(): void {
    this.gained = 0;
    this.events.length = 0;
    for (const e of this.entities) {
      e.prevX = e.x;
      e.prevY = e.y;
      e.wantsStop = false;
      if (e.phase > 0) e.phase--;
    }
    this.updateGates();
    this.applyOrders();
    this.applyPaths();
    this.tickCount++;
    this.regrowSedge();
    if (this.enableSpawner) this.updateDirector();
    else if (this.fighting) this.spawnWavePieces();
    this.updateProduction();
    this.applyEconomy();
    this.updateConstruction();
    this.updateRepair();
    this.updateBrace();
    this.updatePools();
    this.updateDeploy();
    this.updateShells();
    this.updateLamps();
    this.updateNodes();
    this.rebuildHash();
    this.updateBurrs();
    this.updateJobs();
    this.updateIdle();
    this.updateCombat();
    this.updateMovement();
    this.resolveCollisions();
    this.updateFacingAndAnim();
    this.sweepCorpses();
    this.stepLive();
    this.updateFog();
  }

  private projectEconomy(commit: boolean): { sinter: number; queue: ProdItem[] } {
    let sinter = this.sinter;
    let naphtha = this.naphtha;
    const queue: ProdItem[] = this.production.map((item) => ({ ...item }));
    let announced = this.supplyLatched;
    for (const cmd of this.pending) {
      if (cmd.kind === 'train') {
        const host = cmd.buildingId ? this.index.get(cmd.buildingId) : undefined;
        const onStake = !host || host.kind === 'stake';
        if (host && (host.dead || !host.operational || host.kind === 'stake')) {
          if (host.kind !== 'stake') {
            if (commit) this.say(this.requirementText(cmd.unit));
            continue;
          }
        }
        const train = onStake ? this.findTrain(cmd.unit) : this.trainOn(host!, cmd.unit);
        if (!train) {
          if (commit) this.say(this.requirementText(cmd.unit));
          continue;
        }
        const bucket = onStake ? queue : commit ? host!.queue : host!.queue.map((item) => ({ ...item }));
        const count = Math.max(0, Math.floor(cmd.count));
        let accepted = 0;
        let refused = false;
        let blocked = false;
        for (let n = 0; n < count; n++) {
          if (bucket.length >= this.data.sim.productionQueueMax) break;
          if (sinter < train.cost) {
            if (commit) this.say(this.data.strings.notEnoughSinter);
            refused = true;
            break;
          }
          if (this.supplyUsed() >= this.supplyCap()) {
            if (commit && accepted === 0) this.say(this.data.strings.supplyBlocked);
            announced = true;
            blocked = true;
          }
          const naphthaCost = train.costN ?? 0;
          if (naphtha < naphthaCost) {
            if (commit) this.say(this.data.strings.notEnoughNaphtha);
            refused = true;
            break;
          }
          sinter -= train.cost;
          naphtha -= naphthaCost;
          bucket.push({ unit: train.unit, remaining: train.time, total: train.time, cost: train.cost, costN: naphthaCost });
          accepted++;
        }
        if (commit && accepted > 0 && !refused && !blocked) this.notice = '';
      } else if (cmd.kind === 'cancel') {
        const host = cmd.buildingId ? this.index.get(cmd.buildingId) : undefined;
        // A preview must not remove the icon before the tick commits the refund.
        const bucket = host ? (commit ? host.queue : host.queue.slice()) : queue;
        const index = cmd.index === undefined ? bucket.length - 1 : cmd.index;
        const item = bucket[index];
        if (!item) continue;
        sinter += item.cost;
        naphtha += item.costN ?? 0;
        bucket.splice(index, 1);
      }
    }
    if (commit) {
      this.sinter = sinter;
      this.naphtha = naphtha;
      this.production.splice(0, this.production.length, ...queue);
      this.supplyLatched = announced;
    }
    return { sinter, queue };
  }

  private applyOrders(): void {
    const batch = this.pending.splice(0, this.pending.length);
    const economy: PlayerCommand[] = [];
    for (const cmd of batch) {
      if (cmd.kind === 'order') this.applyOrder(cmd.ids, cmd.order);
      else if (cmd.kind === 'rally') this.setRally(cmd.x, cmd.y, cmd.seamId, cmd.ids);
      else if (cmd.kind === 'demolish') this.demolish(cmd.id);
      else if (cmd.kind === 'build') this.buildAt(cmd.building, cmd.tiles);
      else if (cmd.kind === 'upgrade') this.upgradeSconce(cmd.id, cmd.path);
      else if (cmd.kind === 'gate') this.convertGate(cmd.id);
      else if (cmd.kind === 'lock') this.toggleLock(cmd.id);
      else if (cmd.kind === 'flare') this.castFlare(cmd.x, cmd.y);
      else if (cmd.kind === 'brace') this.toggleBrace(cmd.ids);
      else if (cmd.kind === 'call-early') this.callEarly();
      else if (cmd.kind === 'cancel-build') this.cancelBuild(cmd.id);
      else if (cmd.kind === 'deploy') this.orderDeploy(cmd.ids);
      else if (cmd.kind === 'lamp') this.plantLamp(cmd.id, cmd.x, cmd.y);
      else if (cmd.kind === 'lock-all') this.lockAllGates();
      else economy.push(cmd);
    }
    this.pending.push(...economy);
  }

  private applyEconomy(): void {
    if (this.pending.length === 0) return;
    this.projectEconomy(true);
    this.pending.length = 0;
  }

  private applyOrder(ids: number[], order: Order): void {
    const units: Entity[] = [];
    for (const id of ids) {
      const e = this.index.get(id);
      if (!e || e.dead) continue;
      if (e.kind !== 'rigger' && e.kind !== 'carbine' && e.kind !== 'gaff' && e.kind !== 'mortar' && e.kind !== 'sighter') continue;
      if (e.team !== 'player') continue;
      if (e.kind === 'mortar' && order.type === 'attack') {
        if (e.deployState === 'deployed') this.say(this.data.strings.mortarAuto);
        else if (e.deployState === 'mobile') {
          this.beginChannel(e, 'deploying');
          e.targetId = order.targetId;
        }
        continue;
      }
      units.push(e);
    }
    if (units.length === 0) return;
    if (order.type === 'stop') {
      for (const u of units) this.stopUnit(u);
      return;
    }
    const clump = order.type === 'move' || order.type === 'attackMove' || order.type === 'patrol';
    // A click on the spot they are already walking to leaves the path and the facing alone.
    if (clump && !order.queue && units.every((unit) => this.sameDestination(unit, order))) return;
    const slots = clump ? this.assignSlots(units, order.x, order.y) : [];
    const placed = this.withFormation(units, order);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      let shaped = this.shapeOrder(u, placed[i]);
      if (u.kind === 'mortar' && shaped.type === 'attackMove' && u.deployState !== 'deployed') {
        shaped = { ...shaped, type: 'move' };
      }
      if (shaped.type === 'move' || shaped.type === 'attackMove' || shaped.type === 'patrol') {
        const spot = this.clampWaypoint(shaped.x, shaped.y);
        if (!spot) continue;
        shaped = { ...shaped, x: spot.x, y: spot.y };
      }
      if (clump) {
        shaped.slotX = slots[i].x;
        shaped.slotY = slots[i].y;
      }
      if (shaped.queue && u.orders.length > 0) {
        const last = u.orders[u.orders.length - 1];
        if (this.samePoint(last, shaped)) continue;
        if (u.orders.length >= this.data.sim.commandQueueMax) {
          this.say(this.data.strings.commandQueueFull);
          continue;
        }
        u.orders.push(shaped);
        continue;
      }
      u.orders = [shaped];
      this.startOrder(u, shaped);
    }
  }

  /** True when this order only refreshes a move the unit is already making. */
  private sameDestination(u: Entity, order: Order): boolean {
    const prev = u.orders[0];
    if (!prev || !u.hasGoal) return false;
    if (prev.type !== order.type) return false;
    return this.samePoint(prev, order);
  }

  private samePoint(a: Order, b: Order): boolean {
    if (a.type !== b.type) return false;
    if (a.type !== 'move' && a.type !== 'attackMove' && a.type !== 'patrol') return false;
    return Math.hypot(a.x - b.x, a.y - b.y) <= this.data.sim.orderRefreshTiles;
  }

  /** Give each unit a free spot around the point. Closest unit to a spot gets it, so neighbours do not cross. */
  private assignSlots(units: Entity[], ox: number, oy: number): { x: number; y: number }[] {
    if (units.length === 1) return [{ x: ox, y: oy }];
    const radius = Math.max(...units.map((unit) => unit.radius));
    const gap = this.data.sim.clumpSpacing * (radius + radius);
    const spots: { x: number; y: number }[] = [{ x: ox, y: oy }];
    for (let ring = 1; spots.length < units.length; ring++) {
      const count = 6 * ring;
      for (let i = 0; i < count && spots.length < units.length + 4; i++) {
        const angle = (i / count) * Math.PI * 2;
        spots.push({ x: ox + Math.cos(angle) * gap * ring, y: oy + Math.sin(angle) * gap * ring });
      }
    }
    const pairs: { unit: number; spot: number; dist: number }[] = [];
    units.forEach((unit, unitIndex) => {
      spots.forEach((spot, spotIndex) => {
        pairs.push({ unit: unitIndex, spot: spotIndex, dist: Math.hypot(unit.x - spot.x, unit.y - spot.y) });
      });
    });
    pairs.sort((a, b) => a.dist - b.dist || a.unit - b.unit);
    const takenUnit = new Set<number>();
    const takenSpot = new Set<number>();
    const assigned: { x: number; y: number }[] = units.map(() => ({ x: ox, y: oy }));
    for (const pair of pairs) {
      if (takenUnit.has(pair.unit) || takenSpot.has(pair.spot)) continue;
      assigned[pair.unit] = spots[pair.spot];
      takenUnit.add(pair.unit);
      takenSpot.add(pair.spot);
      if (takenUnit.size === units.length) break;
    }
    return assigned;
  }

  private shapeOrder(u: Entity, order: Order): Order {
    if (order.type === 'gather' && u.kind !== 'rigger') {
      const seam = this.index.get(order.seamId);
      return { ...order, type: 'move', x: seam?.x ?? order.x, y: seam?.y ?? order.y };
    }
    if (order.type === 'return' && !(u.kind === 'rigger' && u.cargo > 0)) {
      const stake = this.stake;
      return { ...order, type: 'move', x: order.x || stake?.x || u.x, y: order.y || stake?.y || u.y };
    }
    return order;
  }

  private withFormation(units: Entity[], order: Order): Order[] {
    const shaped = order.type === 'gather' ? this.assignSeams(units, order) : units.map(() => ({ ...order }));
    if (units.length <= 1) return shaped;
    // Group moves, attack-moves, and patrols share one point. They clump on arrival.
    if (order.type === 'move' || order.type === 'attackMove' || order.type === 'patrol') return shaped;
    return shaped;
  }

  private assignSeams(units: Entity[], order: Order): Order[] {
    const origin = this.index.get(order.seamId);
    const riggers = units.filter((u) => u.kind === 'rigger');
    if (!origin || riggers.length <= 1) return units.map(() => ({ ...order }));
    const cluster = this.seamCluster(origin);
    const load = new Map<number, number>();
    for (const seam of cluster) load.set(seam.id, 0);
    const assigned = new Map<number, number>();
    const sorted = riggers.slice().sort((a, b) => Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y));
    for (const u of sorted) {
      let best = origin;
      let bestScore = Infinity;
      for (const seam of cluster) {
        if ((seam.seamAmount ?? 0) <= 0 || seam.dead) continue;
        const score = (load.get(seam.id) ?? 0) * 1000 + Math.hypot(u.x - seam.x, u.y - seam.y);
        if (score < bestScore) {
          bestScore = score;
          best = seam;
        }
      }
      load.set(best.id, (load.get(best.id) ?? 0) + 1);
      assigned.set(u.id, best.id);
    }
    return units.map((u) => ({ ...order, seamId: assigned.get(u.id) ?? order.seamId }));
  }

  private seamCluster(origin: Entity): Entity[] {
    const seams = this.entities.filter((e) => e.kind === 'seam' && !e.dead && e.seamAmount > 0);
    const out: Entity[] = [];
    const seen = new Set<number>();
    const queue = [origin];
    seen.add(origin.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      out.push(cur);
      for (const other of seams) {
        if (seen.has(other.id)) continue;
        if (Math.max(Math.abs(other.tileX - cur.tileX), Math.abs(other.tileY - cur.tileY)) <= this.data.resources.switchDistance) {
          seen.add(other.id);
          queue.push(other);
        }
      }
    }
    return out;
  }

  private stopUnit(u: Entity): void {
    u.orders = [];
    u.job = 'none';
    u.hasGoal = false;
    u.hold = false;
    u.pushImmune = false;
    u.ignoreCollision = false;
    u.attackMove = false;
    u.targetId = 0;
    u.path = null;
    u.vx = 0;
    u.vy = 0;
    u.anim = 'idle';
    u.windup = 0;
    u.braced = false;
    u.braceLeft = 0;
    u.armor = u.baseArmor;
  }

  private startOrder(u: Entity, order: Order): void {
    u.hold = false;
    u.pushImmune = false;
    u.ignoreCollision = false;
    u.attackMove = false;
    u.targetId = 0;
    u.job = 'none';
    u.phase = 0;
    u.chasing = false;
    u.returning = false;
    if (u.kind === 'mortar' && (order.type === 'move' || order.type === 'stop')) {
      u.windup = 0;
      if (u.deployState === 'deploying') {
        u.deployState = 'mobile';
        u.deployLeft = 0;
      } else if (u.deployState === 'deployed') {
        this.beginChannel(u, 'undeploying');
        if (order.type === 'stop') u.orders = [];
        return;
      }
    }
    if (u.kind === 'mortar' && (order.type === 'attackMove' || order.type === 'patrol') && u.deployState === 'deployed') {
      u.attackMove = order.type === 'attackMove';
      u.hasGoal = false;
      u.vx = 0;
      u.vy = 0;
      return;
    }
    if (order.type === 'deploy') {
      if (u.kind === 'mortar' && u.deployState === 'mobile') this.beginChannel(u, 'deploying');
      return;
    }
    if (order.type === 'move' || order.type === 'attackMove' || order.type === 'patrol' || order.type === 'gather' || order.type === 'return' || order.type === 'repair') {
      u.windup = 0;
      u.backswing = 0;
      u.swingStart = -1;
      u.swingHit = -1;
      u.braced = false;
      u.braceLeft = 0;
      u.armor = u.baseArmor;
    }
    if (order.type === 'hold') {
      u.orders = [{ ...order, type: 'hold', queue: false }];
      u.hold = true;
      u.pushImmune = true;
      u.hasGoal = false;
      u.vx = 0;
      u.vy = 0;
      u.path = null;
      u.anim = 'idle';
      return;
    }
    const slotX = order.slotX ?? order.x;
    const slotY = order.slotY ?? order.y;
    if (order.type === 'move') this.setGoal(u, slotX, slotY);
    else if (order.type === 'attackMove') {
      u.attackMove = true;
      this.setGoal(u, slotX, slotY);
    } else if (order.type === 'attack') {
      u.targetId = order.targetId;
      const target = this.index.get(order.targetId);
      if (target) this.setGoal(u, target.x, target.y);
    } else if (order.type === 'gather') {
      const seam = this.index.get(order.seamId);
      if (seam?.kind === 'vent' && !this.derrickOn(seam)) {
        this.say(this.data.strings.needsDerrick);
        u.orders = [];
        u.job = 'none';
        return;
      }
      if (seam && (seam.kind === 'vent' || seam.kind === 'hardpan') && this.workersOn(seam.id) >= seam.workMax) {
        u.orders = [];
        u.job = 'none';
        return;
      }
      u.job = 'toSeam';
      u.seamId = order.seamId;
      u.gatherStill = 0;
      if (seam) {
        const c = this.gatherStand(u.x, u.y, seam, u.radius);
        this.setGoal(u, c.x, c.y);
      }
    } else if (order.type === 'return') {
      u.job = 'toStake';
      const stake = this.stake;
      if (stake) {
        const c = this.contact(u.x, u.y, stake, u.radius, this.data.resources.standOff);
        this.setGoal(u, c.x, c.y);
      }
    } else if (order.type === 'repair') {
      u.job = 'repair';
      u.seamId = order.targetId;
      const target = this.index.get(order.targetId);
      if (target) {
        const c = this.contact(u.x, u.y, target, u.radius, 0.15);
        this.setGoal(u, c.x, c.y);
      }
    } else if (order.type === 'patrol') {
      u.attackMove = true;
      u.patrolAx = u.x;
      u.patrolAy = u.y;
      u.patrolBx = order.x;
      u.patrolBy = order.y;
      u.patrolToB = true;
      this.setGoal(u, slotX, slotY);
    }
  }

  /** How wide a body is while it is looking for a path. Wide bugs can use a 2-tile gap. */
  private stepRadius(u: Entity): number {
    const eased = Math.max(0.05, u.radius * 0.85);
    return Math.min(eased, this.data.sim.pathRadiusCap);
  }

  private setGoal(u: Entity, x: number, y: number): void {
    const radius = this.stepRadius(u);
    const spot = this.nudge(x, y, radius, u.x, u.y);
    u.goalX = spot.x;
    u.goalY = spot.y;
    u.hasGoal = true;
    u.progress = Infinity;
    u.path = null;
    u.pathIndex = 0;
    u.anim = 'move';
    const start = nearestWalkable(this.grid, this.width, this.height, u.x, u.y);
    const goal = nearestWalkable(this.grid, this.width, this.height, spot.x, spot.y);
    const id = this.pathSeq++;
    u.pathToken = id;
    this.pathRequests.push({
      id,
      unitId: u.id,
      sx: start.x,
      sy: start.y,
      gx: goal.x,
      gy: goal.y,
      ex: spot.x,
      ey: spot.y,
      radius: Math.max(0.05, radius),
      enemy: u.team === 'bug',
      plug: u.kind === 'plug',
    });
  }

  private applyPaths(): void {
    if (this.incoming.length === 0) return;
    for (const path of this.incoming) {
      for (const e of this.entities) {
        if (e.pathToken === path.id && !e.dead) {
          e.path = path.points;
          e.pathIndex = 0;
        }
      }
    }
    this.incoming.length = 0;
  }

  private updateDirector(): void {
    if (this.stakeLost || !this.stake || this.victory) return;
    if (!this.fighting) {
      if (this.tickCount < this.nextPackTick) return;
      this.beginWave();
    }
    this.spawnWavePieces();
    const roster = this.waveRoster;
    if (!roster) return;
    const queued = this.spawnQueue.length + this.pulseQueue.length;
    const spawned = this.pulsesDone >= this.pulseCount && this.packSpawned && queued === 0;
    const clear = spawned && this.bugsLeft() === 0;
    if (clear) {
      if (clear) this.wavesCleared = Math.max(this.wavesCleared, roster.wave);
      this.fighting = false;
      this.waveRoster = null;
      this.nextPack += 1;
      this.nextPackTick = this.tickCount + this.secs(this.data.phase2.waves.calmSeconds * this.calmScale);
      if (this.wavesCleared >= this.data.phase3b.victoryWave) this.victory = true;
      this.tickCamps();
      this.announceWelts();
    }
  }

  private updateProduction(): void {
    const queues = [this.production, ...this.entities.filter((entity) => entity.queue.length > 0).map((entity) => entity.queue)];
    const busy = queues.some((queue) => queue.length > 0);
    if (!busy) {
      this.supplyLatched = false;
      return;
    }
    const over = this.supplyUsed() >= this.supplyCap();
    if (over && !this.supplyLatched) {
      this.supplyLatched = true;
      this.sound('alert.supply_full', this.stake?.x ?? 0, this.stake?.y ?? 0);
      this.events.push({
        kind: 'supply-full',
        id: 'alert.supply_full',
        x: 0,
        y: 0,
        text: this.data.strings.supplyBlocked,
        fx: 0,
        fy: 0,
        tx: 0,
        ty: 0,
      });
    }
    if (!over) this.supplyLatched = false;
    this.finishTraining(this.production, this.stake ?? null);
    for (const entity of this.entities) {
      if (entity.queue.length > 0) this.finishTraining(entity.queue, entity);
    }
  }

  private finishTraining(queue: ProdItem[], origin: Entity | null): void {
    const item = queue[0];
    if (!item) return;
    // A unit already on the way finishes. The next one waits if supply is full.
    if (item.remaining === item.total && this.supplyUsed() >= this.supplyCap()) return;
    item.remaining--;
    if (item.remaining > 0) return;
    queue.shift();
    const spot = this.spawnPoint(this.data.units[item.unit]?.radius ?? 0.3, origin);
    const unit = this.spawnUnit(item.unit, 'player', spot.x, spot.y, false);
    this.sound('ui.train_complete', unit.x, unit.y);
    const rally = origin?.hasRally
      ? { x: origin.rallyX, y: origin.rallyY, seam: origin.rallySeam }
      : this.hasRally
        ? { x: this.rallyX, y: this.rallyY, seam: this.rallySeam }
        : null;
    if (rally && item.unit === 'rigger' && rally.seam) {
      const seam = this.index.get(rally.seam);
      const gatherable = seam && !seam.dead && seam.seamAmount > 0 && (seam.kind === 'seam' || seam.kind === 'thicket' || seam.kind === 'hardpan' || (seam.kind === 'vent' && this.derrickOn(seam)));
      if (gatherable && seam) {
        const order: Order = { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id };
        unit.orders = [order];
        this.startOrder(unit, order);
        return;
      }
      if (seam && seam.kind === 'vent') {
        const order: Order = { type: 'move', x: seam.x, y: seam.y, targetId: 0, seamId: 0 };
        unit.orders = [order];
        this.startOrder(unit, order);
        return;
      }
    }
    if (rally) {
      const order: Order = { type: 'move', x: rally.x, y: rally.y, targetId: 0, seamId: 0 };
      unit.orders = [order];
      this.startOrder(unit, order);
    }
  }

  private spawnPoint(radius: number, origin: Entity | null): { x: number; y: number } {
    const home = origin ?? this.stake;
    const cx = home?.x ?? this.width / 2;
    const cy = home?.y ?? this.height / 2;
    const base = (home?.radius ?? 2) + radius + this.data.resources.standOff;
    for (let ring = 0; ring < 8; ring++) {
      for (let step = 0; step < 20; step++) {
        const ang = (step / 20) * Math.PI * 2 + ring * 0.4;
        const dist = base + ring * 0.55;
        const x = cx + Math.cos(ang) * dist;
        const y = cy + Math.sin(ang) * dist;
        if (circleBlocked(this.grid, this.width, this.height, x, y, radius)) continue;
        if (this.overlapsUnit(x, y, radius, 0)) continue;
        return { x, y };
      }
    }
    return { x: cx + base + 0.2, y: cy };
  }

  private overlapsUnit(x: number, y: number, radius: number, ignore: number): boolean {
    for (const e of this.entities) {
      if (e.id === ignore || e.dead || e.kind === 'seam') continue;
      if (e.ignoreCollision) continue;
      if (Math.hypot(e.x - x, e.y - y) < e.radius + radius) return true;
    }
    return false;
  }

  private updateBurrs(): void {
    const stake = this.stake;
    if (!stake) return;
    for (const u of this.entities) {
      if (u.dead || u.team !== 'bug') continue;
      if (u.camp && this.tickCount > u.alarmUntil && Math.hypot(u.x - u.stationX, u.y - u.stationY) > u.leash) {
        u.targetId = 0;
        u.chasing = false;
        this.setGoal(u, u.stationX, u.stationY);
        u.hp = Math.min(u.maxHp, u.hp + 4 / this.data.sim.tickHz);
        continue;
      }
      if (u.kind === 'plug') {
        this.seekTrench(u);
        continue;
      }
      const prey = this.burrPrey(u);
      if (prey) {
        if (!u.chasing) {
          u.chasing = true;
          u.chaseX = u.x;
          u.chaseY = u.y;
        }
        // Only a camp bug walks back. A wave bug keeps going.
        if (u.camp && Math.hypot(u.x - u.chaseX, u.y - u.chaseY) > u.leash) {
          u.chasing = false;
          u.targetId = 0;
        } else {
          u.targetId = prey.id;
          if (this.bugInReach(u, prey)) {
            u.hasGoal = false;
            u.vx = 0;
            u.vy = 0;
            continue;
          }
          if (!inWeaponRange(u.x, u.y, u.radius, prey.x, prey.y, prey.radius, u.range)) {
            const c = this.strikePoint(u, prey);
            const stalled = !u.hasGoal || u.repaths > 0;
            if (stalled || Math.hypot(u.goalX - c.x, u.goalY - c.y) > 0.8) this.setGoal(u, c.x, c.y);
          }
          continue;
        }
      } else {
        u.chasing = false;
        u.targetId = 0;
      }
      if (u.camp && this.tickCount > u.alarmUntil) {
        const home = Math.hypot(u.x - u.stationX, u.y - u.stationY);
        if (home > 0.35) this.setGoal(u, u.stationX, u.stationY);
        else {
          u.hasGoal = false;
          u.vx = 0;
          u.vy = 0;
        }
        continue;
      }
      if (stake.dead) continue;
      if (u.breaching) {
        const wall = this.index.get(u.breachId);
        if (wall && !wall.dead) {
          u.targetId = wall.id;
          if (!inWeaponRange(u.x, u.y, u.radius, wall.x, wall.y, wall.radius, u.range) && !u.hasGoal) this.setGoal(u, wall.x, wall.y);
          continue;
        }
        u.breaching = false;
      }
      if (u.path && u.path.length === 0 && !inWeaponRange(u.x, u.y, u.radius, stake.x, stake.y, stake.radius, u.range)) {
        this.orderBreach(u);
        continue;
      }
      const defendersLeft = this.entities.some((e) => !e.dead && e.team === 'player' && e.kind !== 'stake');
      const stalled = !u.hasGoal || u.repaths > 0;
      if (this.bugInReach(u, stake) && this.sees(u, stake)) {
        u.targetId = stake.id;
        u.hasGoal = false;
        u.vx = 0;
        u.vy = 0;
      } else if (stalled || !defendersLeft || Math.hypot(u.goalX - stake.x, u.goalY - stake.y) > stake.radius + 2) {
        const high = defendersLeft && u.prefersHigh && !u.ignorePrey ? this.nearbyPlateau(u) : null;
        if (high) this.setGoal(u, high.x, high.y);
        else {
          const c = this.strikePoint(u, stake);
          if (stalled || !u.hasGoal || Math.hypot(u.goalX - c.x, u.goalY - c.y) > 0.8) this.setGoal(u, c.x, c.y);
        }
      }
    }
  }

  /** True when the bug is clearly inside its reach, not merely touching the edge. */
  private bugInReach(u: Entity, target: Entity): boolean {
    if (!u.stopAtRange && u.range <= this.data.sim.stopEpsilon) {
      return inWeaponRange(u.x, u.y, u.radius, target.x, target.y, target.radius, u.range);
    }
    return inWeaponRange(u.x, u.y, u.radius, target.x, target.y, target.radius, u.range - this.data.sim.stopEpsilon);
  }

  private burrPrey(u: Entity): Entity | null {
    if (u.ignorePrey) return null;
    let rigger: Entity | null = null;
    let riggerD = Infinity;
    let other: Entity | null = null;
    let otherD = Infinity;
    for (const e of this.entities) {
      if (e.dead || e.team !== 'player' || e.kind === 'seam' || e.kind === 'thicket' || e.kind === 'welt') continue;
      if (u.prefer === 'structure' && !e.structure) continue;
      if (u.prefer !== 'structure' && e.structure) continue;
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d > u.aggroRange) continue;
      if (e.kind === u.prefer) {
        if (d < riggerD) {
          riggerD = d;
          rigger = e;
        }
      } else if (d < otherD) {
        otherD = d;
        other = e;
      }
    }
    return rigger ?? other;
  }

  private updateJobs(): void {
    for (const u of this.entities) {
      if (!u.dead && u.kind === 'rigger' && u.job === 'mining') this.stepJob(u);
    }
    for (const u of this.entities) {
      if (u.dead || u.kind !== 'rigger' || u.job === 'none' || u.job === 'mining') continue;
      this.stepJob(u);
    }
    for (const u of this.entities) {
      if (!u.dead && u.kind === 'rigger') this.watchGather(u);
    }
    for (const u of this.entities) {
      if (!u.wander || u.dead || u.orders.length > 0 || u.hasGoal) continue;
      const ang = this.rng() * Math.PI * 2;
      const dist = 3 + this.rng() * 8;
      const spot = this.nudge(u.x + Math.cos(ang) * dist, u.y + Math.sin(ang) * dist, u.radius);
      const order: Order = { type: 'move', x: spot.x, y: spot.y, targetId: 0, seamId: 0 };
      u.orders = [order];
      this.startOrder(u, order);
    }
  }

  private stepJob(u: Entity): void {
    if (u.job === 'repair') return;
    // A gather line overlaps itself so the seam never clogs. Terrain still blocks.
    u.ignoreCollision = true;
    const seam = this.index.get(u.seamId);
    if (u.job === 'toSeam' || u.job === 'waiting' || u.job === 'mining') {
      if (seam && seam.kind === 'thicket' && seam.seamAmount <= 0 && !seam.dead) {
        u.job = 'waiting';
        u.hasGoal = false;
        u.vx = 0;
        u.vy = 0;
        return;
      }
      if (!seam || seam.dead || seam.seamAmount <= 0) {
        this.retargetSeam(u);
        return;
      }
    }
    if (u.job === 'toSeam' && seam) {
      if (this.atResource(u, seam)) {
        if (!this.takeMineSlot(u, seam)) {
          const alt = this.freeSeamNear(seam, u.id);
          if (alt && this.minersOn(seam.id, u.id) >= (seam.workMax || 1)) {
            u.seamId = alt.id;
            u.orders[0] = { ...(u.orders[0] ?? { type: 'gather', targetId: 0, queue: false }), type: 'gather', seamId: alt.id, x: alt.x, y: alt.y };
            const stand = this.gatherStand(u.x, u.y, alt, u.radius);
            this.setGoal(u, stand.x, stand.y);
            return;
          }
          this.parkWait(u);
        }
      } else if (!u.hasGoal) {
        const stand = this.gatherStand(u.x, u.y, seam, u.radius);
        if (Math.hypot(stand.x - u.x, stand.y - u.y) > 0.2) this.setGoal(u, stand.x, stand.y);
      }
      return;
    }
    if (u.job === 'waiting' && seam) {
      u.ignoreCollision = true;
      u.pushImmune = true;
      u.vx = 0;
      u.vy = 0;
      if (!this.takeMineSlot(u, seam)) this.parkWait(u);
      return;
    }
    if (u.job === 'mining' && seam) {
      u.ignoreCollision = true;
      u.pushImmune = true;
      u.vx = 0;
      u.vy = 0;
      u.hasGoal = false;
      u.anim = seam.kind === 'hardpan' ? 'quarry' : seam.kind === 'thicket' ? 'gather_sedge' : 'mine';
      u.jobTimer--;
      if (u.jobTimer <= 0) {
        const carry = this.carryOf(seam);
        const take = Math.min(carry, seam.seamAmount);
        seam.seamAmount -= take;
        seam.hp = seam.seamAmount;
        u.cargo = take;
        u.cargoKind = seam.resource || (seam.kind === 'thicket' ? 'sedge' : 'sinter');
        u.phase = 10;
        u.ignoreCollision = true;
        u.pushImmune = false;
        if (seam.seamAmount <= 0 && seam.kind !== 'thicket') this.emptyNode(seam);
        u.job = 'toStake';
        const drop = this.nearestDropoff(u);
        if (drop) {
          u.dropId = drop.id;
          const c = this.gatherStand(u.x, u.y, drop, u.radius);
          this.setGoal(u, c.x, c.y);
        }
      }
      return;
    }
    if (u.job === 'toStake') {
      const drop = this.index.get(u.dropId) ?? this.nearestDropoff(u);
      if (!drop || drop.dead) return;
      u.dropId = drop.id;
      if (u.phase > 0) u.ignoreCollision = true;
      if (this.atResource(u, drop)) {
        u.job = 'dropping';
        u.jobTimer = this.data.resources.dropoffTicks;
        u.hasGoal = false;
        u.vx = 0;
        u.vy = 0;
        u.ignoreCollision = true;
        u.pushImmune = true;
      } else if (!u.hasGoal) {
        const stand = this.gatherStand(u.x, u.y, drop, u.radius);
        if (Math.hypot(stand.x - u.x, stand.y - u.y) > 0.2) this.setGoal(u, stand.x, stand.y);
      }
      return;
    }
    if (u.job === 'dropping') {
      u.ignoreCollision = true;
      u.pushImmune = true;
      u.vx = 0;
      u.vy = 0;
      u.jobTimer--;
      if (u.jobTimer <= 0) {
        this.depositCargo(u);
        u.cargo = 0;
        u.cargoKind = '';
        u.ignoreCollision = false;
        u.pushImmune = false;
        if (u.orders.length > 1) {
          this.finishOrder(u);
          return;
        }
        const next = this.index.get(u.seamId);
        if (next && !next.dead && next.seamAmount > 0) {
          u.job = 'toSeam';
          const c = this.gatherStand(u.x, u.y, next, u.radius);
          this.setGoal(u, c.x, c.y);
        } else this.retargetSeam(u);
      }
    }
  }

  /** A stand point that is close enough to work. A nudged point past the seam is rejected. */
  private gatherStand(fromX: number, fromY: number, target: Entity, selfR: number): { x: number; y: number } {
    const gap = this.data.resources.standOff;
    const allow = gap + this.data.resources.arriveSlack;
    const dist = target.radius + selfR + gap;
    const base = Math.atan2(fromY - target.y, fromX - target.x);
    const clear = (x: number, y: number) => this.bodyClear(x, y, selfR);
    let fallback: { x: number; y: number } | null = null;
    let fallbackGap = Infinity;
    for (let i = 0; i < 24; i++) {
      const step = Math.ceil(i / 2);
      const sign = i % 2 === 0 ? 1 : -1;
      const ang = base + sign * step * (Math.PI / 12);
      const x = target.x + Math.cos(ang) * dist;
      const y = target.y + Math.sin(ang) * dist;
      if (!clear(x, y)) continue;
      const here = edgeGap(x, y, selfR, target.x, target.y, target.radius);
      if (here < fallbackGap) {
        fallbackGap = here;
        fallback = { x, y };
      }
      if (here <= allow + 1e-6) return { x, y };
    }
    return fallback ?? this.contact(fromX, fromY, target, selfR, gap);
  }

  private bodyClear(x: number, y: number, selfR: number): boolean {
    const radius = Math.min(Math.max(0.05, selfR * 0.85), this.data.sim.pathRadiusCap);
    return !circleBlocked(this.grid, this.width, this.height, x, y, radius);
  }

  /** The longest-waiting Rigger takes the swing. A fresh arrival yields to them. */
  private takeMineSlot(u: Entity, seam: Entity): boolean {
    if (this.minersOn(seam.id, u.id) >= (seam.workMax || 1)) return false;
    if (u.job !== 'waiting' && this.hasWaiter(seam.id, u.id)) return false;
    if (u.job === 'waiting' && this.olderWaiter(seam.id, u)) return false;
    this.beginMine(u);
    return true;
  }

  private hasWaiter(seamId: number, except: number): boolean {
    for (const e of this.entities) {
      if (e.dead || e.id === except) continue;
      if (e.seamId === seamId && e.job === 'waiting') return true;
    }
    return false;
  }

  private olderWaiter(seamId: number, self: Entity): boolean {
    for (const e of this.entities) {
      if (e.dead || e === self || e.seamId !== seamId || e.job !== 'waiting') continue;
      if (e.waitSince < self.waitSince) return true;
    }
    return false;
  }

  private parkWait(u: Entity): void {
    if (u.job !== 'waiting') u.waitSince = this.tickCount;
    u.job = 'waiting';
    u.hasGoal = false;
    u.vx = 0;
    u.vy = 0;
    u.ignoreCollision = true;
    u.pushImmune = true;
  }

  /** Re-issue gather when a Rigger has made no progress. A full queue is not a stall. */
  private watchGather(u: Entity): void {
    if (u.job === 'none' || u.job === 'repair') {
      u.gatherStill = 0;
      u.stalled = false;
      return;
    }
    const seam = this.index.get(u.seamId);
    const queued = u.job === 'waiting' && !!seam && this.minersOn(seam.id, u.id) >= (seam.workMax || 1);
    const key = `${u.job}|${u.cargo}|${u.jobTimer}|${u.hasGoal ? 1 : 0}|${Math.round(u.x * 20)}|${Math.round(u.y * 20)}`;
    if (queued || key !== u.gatherKey) {
      u.gatherKey = key;
      u.gatherStill = 0;
      u.stalled = false;
      return;
    }
    u.gatherStill++;
    const showAt = Math.round(this.data.sim.stallChipSeconds * this.data.sim.tickHz);
    u.stalled = u.gatherStill >= showAt;
    const limit = Math.max(1, Math.round(this.data.sim.gatherWatchdogSeconds * this.data.sim.tickHz));
    if (u.gatherStill < limit) return;
    u.gatherStill = 0;
    u.stalled = false;
    this.gatherStalls++;
    if (typeof process !== 'undefined' && process.env.NODE_ENV === 'development') {
      console.info(`gather watchdog rigger ${u.id} job ${u.job}`);
    }
    this.reissueGather(u);
  }

  private reissueGather(u: Entity): void {
    const current = this.index.get(u.seamId);
    const resource = current?.resource || (current?.kind === 'thicket' ? 'sedge' : 'sinter');
    const next = current && !current.dead && current.seamAmount > 0 ? current : this.nearestNode(u, resource);
    if (!next) {
      u.job = 'none';
      u.orders = [];
      u.hasGoal = false;
      return;
    }
    const order: Order = { type: 'gather', x: next.x, y: next.y, targetId: 0, seamId: next.id };
    u.orders = [order];
    this.startOrder(u, order);
  }

  /** The Stake rally starts on the nearest home Sinter seam. The player can still move it. */
  private rallyOnHomeSeam(): void {
    const stake = this.stake;
    if (!stake) return;
    let best: Entity | null = null;
    let bestD = Infinity;
    for (const seam of this.entities) {
      if (seam.kind !== 'seam' || seam.dead || seam.seamAmount <= 0) continue;
      const dist = Math.hypot(seam.x - stake.x, seam.y - stake.y);
      if (dist < bestD) {
        bestD = dist;
        best = seam;
      }
    }
    if (!best) return;
    stake.hasRally = true;
    stake.rallyX = best.x;
    stake.rallyY = best.y;
    stake.rallySeam = best.id;
    this.rallyX = best.x;
    this.rallyY = best.y;
    this.rallySeam = best.id;
    this.hasRally = true;
    this.rallySetTick = -100000;
  }

  /** Drop the newest queued unit in each of these buildings. */
  cancelNewest(ids: number[]): void {
    for (const id of ids) {
      const entity = this.index.get(id);
      if (!entity || entity.dead) continue;
      const queue = entity.kind === 'stake' ? this.production : entity.queue;
      if (queue.length === 0) continue;
      this.issueCancel(undefined, entity.kind === 'stake' ? 0 : entity.id);
    }
  }

  /** Bodies still waiting to walk on, including the ones held for the cap. */
  wavePending(): number {
    return this.spawnQueue.length + this.pulseQueue.length;
  }

  private beginMine(u: Entity): void {
    const node = this.index.get(u.seamId);
    u.job = 'mining';
    u.jobTimer = this.mineTicksOf(node);
    if (node?.kind === 'hardpan') {
      u.anim = 'quarry';
      this.sound('env.hardpan.quarry', u.x, u.y);
    } else if (node?.kind !== 'thicket') {
      u.anim = node?.kind === 'vent' ? 'mine' : 'mine';
      this.sound('env.sinter.mine', u.x, u.y);
    }
    u.ignoreCollision = true;
    u.pushImmune = true;
    u.hasGoal = false;
    u.vx = 0;
    u.vy = 0;
    u.anim = 'mine';
  }

  private retargetSeam(u: Entity): void {
    const current = this.index.get(u.seamId);
    const resource = current?.resource || (current?.kind === 'thicket' ? 'sedge' : 'sinter');
    const best = this.nearestNode(u, resource);
    if (!best) {
      u.job = 'none';
      u.hasGoal = false;
      u.orders = [];
      return;
    }
    u.seamId = best.id;
    u.job = 'toSeam';
    if (u.orders[0]) u.orders[0] = { ...u.orders[0], seamId: best.id, x: best.x, y: best.y };
    const c = this.gatherStand(u.x, u.y, best, u.radius);
    this.setGoal(u, c.x, c.y);
  }

  private minersOn(seamId: number, except: number): number {
    let count = 0;
    for (const e of this.entities) {
      if (e.dead || e.id === except) continue;
      if (e.seamId === seamId && e.job === 'mining') count++;
    }
    return count;
  }

  private freeSeamNear(origin: Entity, unitId: number): Entity | null {
    let best: Entity | null = null;
    let bestD = Infinity;
    for (const e of this.entities) {
      if (e.kind !== 'seam' || e.dead || e.seamAmount <= 0 || e.id === origin.id) continue;
      if (Math.max(Math.abs(e.tileX - origin.tileX), Math.abs(e.tileY - origin.tileY)) > this.data.resources.switchDistance) continue;
      if (this.seamReserved(e.id, unitId)) continue;
      const d = Math.hypot(e.x - origin.x, e.y - origin.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private seamReserved(seamId: number, except: number): boolean {
    for (const e of this.entities) {
      if (e.dead || e.id === except) continue;
      if (e.seamId !== seamId) continue;
      if (e.job === 'mining' || e.job === 'waiting' || e.job === 'toSeam') return true;
    }
    return false;
  }

  private removeSeam(seam: Entity): void {
    seam.dead = true;
    seam.seamAmount = 0;
    seam.hp = 0;
    if (seam.tileX >= 0) {
      this.grid[idx(seam.tileX, seam.tileY, this.width)] = 0;
      this.gridVersion++;
    }
  }

  private atResource(u: Entity, target: Entity): boolean {
    return edgeGap(u.x, u.y, u.radius, target.x, target.y, target.radius) <= this.data.resources.standOff + this.data.resources.arriveSlack;
  }

  /** Counts Riggers with nothing to do, and says so once they have sat for a while. */
  private updateIdle(): void {
    const alertAt = Math.round(this.data.sim.idleAlertSeconds * this.data.sim.tickHz);
    let resting = 0;
    for (const u of this.entities) {
      if (u.dead || u.kind !== 'rigger') continue;
      const idle = (u.job === 'none' && u.orders.length === 0 && !u.hold && !u.hasGoal) || u.stalled;
      if (!idle) {
        u.idleTicks = 0;
        continue;
      }
      u.idleTicks++;
      if (u.stalled || u.idleTicks >= alertAt) resting++;
    }
    if (resting > this.idleAlerted) {
      this.idleAlerted = resting;
      const stake = this.stake;
      this.events.push({
        kind: 'alert',
        id: 'alert.idle',
        x: stake?.x ?? 0,
        y: stake?.y ?? 0,
        text: `${resting} ${this.data.strings.riggersIdle}`,
        fx: 0,
        fy: 0,
        tx: 0,
        ty: 0,
      });
    }
    if (resting < this.idleAlerted) this.idleAlerted = resting;
  }

  private updateCombat(): void {
    for (const u of this.entities) {
      if (u.dead || !u.attacks || !u.operational) continue;
      if (u.kind === 'mortar' && u.deployState !== 'deployed') continue;
      if (u.cooldown > 0) u.cooldown--;
      // The attack picture can still be playing. It does not hold the unit in place.
      if (u.backswing > 0) u.backswing--;
      if (u.job === 'mining' || u.job === 'dropping' || u.job === 'waiting') continue;
      if (u.weapon === 'beam') {
        this.updateBeam(u);
        continue;
      }
      const target = this.combatTarget(u);
      if (u.windup > 0) {
        const alive = target && !target.dead && this.sees(u, target);
        if (!alive) {
          // The target died or slipped out of sight. The swing is cancelled and no cooldown is spent.
          u.windup = 0;
          continue;
        }
        u.wantsStop = true;
        u.windup--;
        if (u.windup <= 0) this.commitShot(u, target);
        continue;
      }
      if (!target || !this.sees(u, target)) continue;
      const reached = inWeaponRange(u.x, u.y, u.radius, target.x, target.y, target.radius, u.range);
      const order = u.orders[0];
      const chasing = u.team === 'bug' || u.structure || order?.type === 'attack' || u.attackMove || u.hold || u.braced;
      if (reached && (chasing || !order)) u.wantsStop = true;
      if (!reached) {
        const idle = u.orders.length === 0 && u.job === 'none';
        const mayChase = !u.structure && u.kind !== 'mortar' && u.team !== 'bug' && !u.hold && !u.stopAtRange && !u.returning
          && (order?.type === 'attack' || u.attackMove || idle || u.kind === 'rigger');
        if (mayChase) {
          if (!u.chasing) {
            u.chasing = true;
            u.chaseX = u.x;
            u.chaseY = u.y;
          }
          if (Math.hypot(u.x - u.chaseX, u.y - u.chaseY) > this.data.sim.acquireLeash) {
            u.chasing = false;
            u.returning = true;
            u.targetId = 0;
            this.setGoal(u, u.chaseX, u.chaseY);
          } else {
            const c = this.strikePoint(u, target);
            if (!u.hasGoal || Math.hypot(c.x - u.goalX, c.y - u.goalY) > 1) this.setGoal(u, c.x, c.y);
          }
        }
        continue;
      }
      if (u.naphthaPerShot > 0 && this.naphtha < u.naphthaPerShot) {
        if (!this.naphthaAlert) {
          this.naphthaAlert = true;
          this.events.push({ kind: 'alert', id: 'alert.naphtha', x: u.x, y: u.y, text: this.data.strings.outOfNaphtha, fx: 0, fy: 0, tx: 0, ty: 0 });
        }
        continue;
      }
      // The next swing starts in the last wind-up ticks of the cooldown, so damage lands on the cooldown.
      const wind = Math.max(0, u.windupMax);
      if (u.cooldown > wind) continue;
      if (wind <= 0) this.commitShot(u, target);
      else {
        u.windup = u.cooldown > 0 ? u.cooldown : wind;
        u.swingStart = this.tickCount;
        u.swingHit = this.tickCount + u.windup;
        u.swingTarget = target.id;
      }
    }
  }

  private commitShot(u: Entity, target: Entity): void {
    if (u.naphthaPerShot > 0) {
      if (this.naphtha < u.naphthaPerShot) return;
      this.naphtha -= u.naphthaPerShot;
      if (this.naphtha <= 0) {
        this.events.push({ kind: 'alert', id: 'alert.naphtha', x: u.x, y: u.y, text: this.data.strings.outOfNaphtha, fx: 0, fy: 0, tx: 0, ty: 0 });
      }
    }
    if (u.weapon === 'blast') {
      const travel = Math.max(1, Math.round((Math.hypot(target.x - u.x, target.y - u.y) / Math.max(0.1, u.shellSpeed)) * this.data.sim.tickHz));
      this.shells.push({ x: u.x, y: u.y, sx: u.x, sy: u.y, tx: target.x, ty: target.y, damage: u.damage, bonus: u.structureBonus, left: travel });
      this.events.push({ kind: 'shot', id: 'mortar', x: u.x, y: u.y, text: String(target.id), fx: u.x, fy: u.y, tx: target.x, ty: target.y });
      this.sound('weapon.mortar.fire', u.x, u.y);
      u.cooldown = u.attackInterval;
      u.backswing = u.backswingMax;
      u.attackTick = this.tickCount;
      return;
    }
    const melee = u.weapon === 'melee' || u.weapon === 'crush';
    const reach = u.range + this.data.sim.whiffExtra;
    const landed = !melee || inWeaponRange(u.x, u.y, u.radius, target.x, target.y, target.radius, reach);
    if (landed) this.applyHit(u, target, u.damage);
    this.events.push({
      kind: 'shot',
      id: u.kind === 'rigger' ? 'rigger-scratch' : u.kind,
      x: u.x,
      y: u.y,
      text: landed ? String(target.id) : '',
      fx: u.x,
      fy: u.y,
      tx: target.x,
      ty: target.y,
    });
    if (landed && u.cleave > 0) {
      for (const other of this.entities) {
        if (other === target || other.dead || other.team === u.team || other.team === 'neutral') continue;
        if (Math.hypot(other.x - target.x, other.y - target.y) <= u.cleaveRadius) this.applyHit(u, other, u.damage * u.cleave);
      }
    }
    if (landed && u.weapon === 'fire' && u.poolRadius > 0) {
      this.pools.push({ x: target.x, y: target.y, r: u.poolRadius, dps: u.poolDps, slow: u.poolSlow, ticks: u.poolTicks, cauter: u.pathName === 'cauter' });
    }
    u.cooldown = u.attackInterval;
    u.backswing = u.backswingMax;
    u.attackTick = this.tickCount;
    if (landed && (u.weapon === 'hitscan' || u.kind === 'carbine')) {
      this.sound('weapon.carbine.fire', u.x, u.y);
      this.events.push({ kind: 'tracer', id: 'weapon.carbine.fire', x: u.x, y: u.y, text: '', fx: u.x, fy: u.y, tx: target.x, ty: target.y });
      this.sound('weapon.carbine.impact', target.x, target.y);
    }
    if (landed && target.kind === 'stake') this.sound('env.stake.attacked', target.x, target.y);
  }

  private applyHit(u: Entity, target: Entity, damage: number): void {
    if (target.dead || target.cracked || target.kind === 'trench' || target.kind === 'pearl') return;
    if (target.kind === 'rigger' && target.team === 'player' && u.team !== target.team) target.retaliate = u.id;
    if (target.kind === 'cairn' && u.team !== 'player') this.cairnHit(target);
    let dealt = damage + this.drillHit(u, target);
    if (u.kind === 'carbine' && this.learned.has('sabot') && target.armorType === 'Armored') dealt += 4;
    let armor = target.armor;
    if (u.weapon === 'acid') armor = 0;
    if (target.kind === 'ashlar') {
      const claw = u.weapon === 'claw' || u.weapon === 'crush';
      armor = claw ? target.armor : 0;
      if (u.weapon === 'acid' && this.learned.has('buttress')) dealt *= this.data.phase3b.ashlar.acidFraction;
    }
    target.hp -= resolveHit(
      { damage: dealt, weapon: u.weapon, bonusLight: u.bonusLight, bonusStructure: u.bonusStructure },
      { armor, armorType: target.armorType },
    );
    if (u.kind === 'etcher') {
      target.shredUntil = this.tickCount + 112;
      target.armor = Math.max(0, target.baseArmor - 2);
    }
    if (target.kind === 'granuloma') this.alertCamp(target);
    if (u.pathName === 'chain') this.chainJump(u, target, dealt);
    if (target.hp <= 0) this.kill(target);
  }

  /** Flat drill damage on a discrete shot. Beams add their cap when the path is chosen. */
  private drillHit(u: Entity, target: Entity): number {
    if (u.team !== 'player' || this.drillLevel <= 0 || u.weapon === 'beam') return 0;
    const bonus = this.data.phase3b.research.weaponBonus;
    if (u.kind === 'carbine') return bonus.carbine * this.drillLevel;
    if (u.kind === 'gaff') return bonus.gaff * this.drillLevel;
    if (u.kind === 'mortar') return bonus.mortar * this.drillLevel;
    if (u.kind === 'sconce' && (u.pathName === 'hail' || u.pathName === 'chain') && target.armorType === 'Light') return bonus.hail * this.drillLevel;
    if (u.kind === 'sconce' && !u.pathName) return bonus.sconce * this.drillLevel;
    return 0;
  }

  /** Chain: up to three more bodies, each the nearest new one within 2 tiles, at 75%. */
  private chainJump(u: Entity, first: Entity, damage: number): void {
    const spec = this.data.phase3b.t2.chain;
    let from = first;
    let dealt = damage;
    const seen = new Set<number>([first.id]);
    for (let jump = 0; jump < spec.jumps; jump++) {
      dealt *= spec.jumpFalloff;
      let next: Entity | null = null;
      let best = spec.jumpTiles;
      for (const other of this.entities) {
        if (other.dead || other.team === u.team || other.team === 'neutral' || seen.has(other.id)) continue;
        const dist = Math.hypot(other.x - from.x, other.y - from.y);
        if (dist <= best) {
          best = dist;
          next = other;
        }
      }
      if (!next) break;
      seen.add(next.id);
      next.hp -= resolveHit(
        { damage: dealt, weapon: u.weapon, bonusLight: u.bonusLight, bonusStructure: 0 },
        { armor: next.armor, armorType: next.armorType },
      );
      this.events.push({ kind: 'shot', id: 'chain', x: from.x, y: from.y, text: String(next.id), fx: from.x, fy: from.y, tx: next.x, ty: next.y });
      if (next.hp <= 0) this.kill(next);
      from = next;
    }
  }

  private updateBeam(u: Entity): void {
    let target = this.index.get(u.beamId);
    if (!target || target.dead || !this.sees(u, target) || !inWeaponRange(u.x, u.y, u.radius, target.x, target.y, target.radius, u.range)) {
      if (u.sticky && target && !target.dead) {
        u.beamTime = 0;
      }
      target = this.combatTarget(u) ?? undefined;
      if (!target || !this.sees(u, target) || !inWeaponRange(u.x, u.y, u.radius, target.x, target.y, target.radius, u.range)) {
        u.beamId = 0;
        u.beamTime = 0;
        return;
      }
      if (u.beamId !== target.id) u.beamTime = 0;
      u.beamId = target.id;
    }
    const span = Math.max(1, u.beamTicks);
    const ramp = Math.min(1, u.beamTime / span);
    const dps = u.damage + (u.beamTo - u.damage) * ramp;
    this.applyHit(u, target, dps / this.data.sim.tickHz);
    u.beamTime = Math.min(span, u.beamTime + 1);
    u.attackTick = this.tickCount;
    this.events.push({ kind: 'tracer', id: 'fx_lens_beam', x: u.x, y: u.y, text: '', fx: u.x, fy: u.y, tx: target.x, ty: target.y });
  }

  private combatTarget(u: Entity): Entity | null {
    if (u.team === 'bug') {
      if (u.kind === 'etcher') return this.etcherTarget(u);
      if (u.kind === 'plug') return null;
      const target = this.index.get(u.targetId);
      return target && !target.dead ? target : null;
    }
    if (u.structure && u.targeting === 'cluster') return this.densest(u);
    if (u.structure) return this.acquire(u, u.range, true);
    const order = u.orders[0];
    // A plain move ignores enemies until it arrives, so stutter-step still works.
    if (order?.type === 'move') return null;
    if (u.returning) {
      if (!u.hasGoal) u.returning = false;
      else return null;
    }
    if (order?.type === 'attack') {
      if (u.kind === 'mortar') return null;
      const target = this.index.get(order.targetId);
      if (!target || target.dead) {
        this.finishOrder(u);
        return null;
      }
      return target;
    }
    if (u.kind === 'rigger' && u.job === 'repair' && this.learned.has('fieldkit')) return null;
    if (u.kind === 'rigger') {
      const foe = this.index.get(u.retaliate);
      if (!foe || foe.dead || !this.sees(u, foe)) return null;
      const limit = u.range + this.data.sim.acquireExtra;
      return inWeaponRange(u.x, u.y, u.radius, foe.x, foe.y, foe.radius, limit) ? foe : null;
    }
    if (u.kind === 'mortar') return this.mortarTarget(u);
    const idle = u.orders.length === 0 && u.job === 'none';
    if (u.attackMove || u.hold || idle) return this.acquire(u, u.range + this.data.sim.acquireExtra, true);
    return null;
  }

  private acquire(u: Entity, limit: number, weaponEdges: boolean): Entity | null {
    let best: Entity | null = null;
    let bestScore = Infinity;
    for (const e of this.entities) {
      if (e.dead || e.team === u.team || e.team === 'neutral' || e.kind === 'seam' || e.kind === 'thicket' || e.kind === 'welt') continue;
      if (!this.sees(u, e)) continue;
      const center = Math.hypot(e.x - u.x, e.y - u.y);
      if (weaponEdges) {
        if (!inWeaponRange(u.x, u.y, u.radius, e.x, e.y, e.radius, limit)) continue;
      } else if (center > limit) continue;
      const score = (e.attacks ? 0 : 100000) + center;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private updateMovement(): void {
    const hz = this.data.sim.tickHz;
    for (const u of this.entities) {
      if (u.dead || u.speed <= 0 || u.braced || u.braceLeft > 0) {
        if (!u.dead && u.speed > 0) {
          u.vx = 0;
          u.vy = 0;
        }
        continue;
      }
      if (!u.structure && this.centerInFootprint(u)) {
        this.freeUnit(u);
        if (u.team === 'bug') u.ignorePrey = true;
      }
      if (u.hold || u.wantsStop || u.job === 'mining' || u.job === 'dropping' || u.job === 'waiting') {
        this.coast(u, true);
        if (u.hold || u.job === 'mining' || u.job === 'dropping' || u.job === 'waiting') {
          u.vx = 0;
          u.vy = 0;
        }
        continue;
      }
      if (!u.hasGoal) {
        this.coast(u, true);
        if (Math.hypot(u.vx, u.vy) < 0.05) this.arrive(u);
        continue;
      }
      this.settleSlot(u);
      let tx = u.goalX;
      let ty = u.goalY;
      const mouth = this.gateMouth(u);
      if (mouth) {
        tx = mouth.x;
        ty = mouth.y;
      }
      const goalDist = Math.hypot(u.goalX - u.x, u.goalY - u.y);
      const clear = segmentClear(this.grid, this.width, this.height, u.x, u.y, u.goalX, u.goalY, this.stepRadius(u));
      if (!clear && u.path && u.path.length > 0) {
        while (u.pathIndex < u.path.length - 1) {
          const wp = u.path[u.pathIndex];
          const next = u.path[u.pathIndex + 1];
          const here = Math.hypot(wp.x - u.x, wp.y - u.y);
          const there = Math.hypot(next.x - u.x, next.y - u.y);
          // Skip a point the unit is already standing on, and a point behind the next one.
          if (here >= this.data.sim.waypointArrive && there >= here) break;
          u.pathIndex++;
        }
        const wp = u.path[Math.min(u.pathIndex, u.path.length - 1)];
        tx = wp.x;
        ty = wp.y;
      } else if (!clear && Math.hypot(u.vx, u.vy) > 0.05) {
        // The new path is not back yet. Keep the current heading instead of turning into the obstacle.
        tx = u.x + u.vx;
        ty = u.y + u.vy;
      }
      const dx = tx - u.x;
      const dy = ty - u.y;
      const dist = Math.hypot(dx, dy);
      if (goalDist <= Math.max(0.08, u.speed / hz)) {
        u.x = u.goalX;
        u.y = u.goalY;
        u.vx = 0;
        u.vy = 0;
        u.hasGoal = false;
        this.arrive(u);
        continue;
      }
      let dirX = dist > 1e-6 ? dx / dist : 0;
      let dirY = dist > 1e-6 ? dy / dist : 0;
      if (!u.ignoreCollision && u.phase <= 0 && !this.groupTravel(u)) {
        const sep = this.separation(u);
        dirX += sep.x * 1.6;
        dirY += sep.y * 1.6;
        const len = Math.hypot(dirX, dirY) || 1;
        dirX /= len;
        dirY /= len;
      }
      const slow = (u.slowTicks > 0 ? 0.7 : 1) * (u.carrying === 'mother' ? this.data.phase3b.pearls.carrySlow : 1);
      const desiredX = dirX * u.speed * slow;
      const desiredY = dirY * u.speed * slow;
      const delta = u.speed / Math.max(1, u.accelTicks);
      const stepped = approach(u.vx, u.vy, desiredX, desiredY, delta);
      u.vx = stepped.x;
      u.vy = stepped.y;
      this.integrate(u, hz);
      this.noteProgress(u);
    }
  }

  /** A unit that is not getting anywhere asks for a fresh path, then steps out of the jam. */
  private noteProgress(u: Entity): void {
    if (this.centerInFootprint(u)) {
      this.freeUnit(u);
      if (u.team === 'bug') u.ignorePrey = true;
      u.repaths = 0;
      return;
    }
    if (!u.hasGoal || u.hold || u.braced || u.job === 'mining' || u.job === 'dropping' || u.job === 'waiting') {
      u.stuck = 0;
      return;
    }
    const dist = Math.hypot(u.x - u.goalX, u.y - u.goalY);
    const gained = u.progress < Infinity && dist < u.progress - this.data.sim.progressTiles;
    if (u.progress === Infinity) u.progress = dist;
    if (gained) {
      u.progress = dist;
      u.stuck = 0;
      u.repaths = 0;
    } else u.stuck++;
    const limit = Math.max(1, Math.round(this.data.sim.stuckSeconds * this.data.sim.tickHz));
    if (u.stuck < limit) return;
    u.stuck = 0;
    u.repaths++;
    if (u.repaths >= 2) {
      this.freeUnit(u);
      if (u.team === 'bug') u.ignorePrey = true;
      u.repaths = 0;
      return;
    }
    this.setGoal(u, u.goalX, u.goalY);
  }

  /** True when this unit's center sits on a building's tiles. */
  private centerInFootprint(u: Entity): boolean {
    return this.centerInFootprintAt(u.x, u.y);
  }

  private centerInFootprintAt(x: number, y: number): boolean {
    for (const e of this.entities) {
      if (e.dead || !e.structure || e.footW <= 0) continue;
      if (e.kind === 'gate' && e.gateOpen) continue;
      if (x >= e.tileX && x < e.tileX + e.footW && y >= e.tileY && y < e.tileY + e.footH) return true;
    }
    return false;
  }

  /** The nearest tile this body can stand on, outside the blocked rectangle when one is given. */
  private nearestFree(u: Entity, block?: { x: number; y: number; w: number; h: number }): { x: number; y: number } | null {
    const r = this.stepRadius(u);
    const blocked = (x: number, y: number) => {
      if (circleBlocked(this.grid, this.width, this.height, x, y, r)) return true;
      if (block && circleHitsAabb(x, y, r, block.x, block.y, block.x + block.w, block.y + block.h)) return true;
      if (this.centerInFootprintAt(x, y)) return true;
      return false;
    };
    if (!blocked(u.x, u.y)) return { x: u.x, y: u.y };
    for (let ring = 1; ring <= 16; ring++) {
      const steps = ring * 8;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const x = u.x + Math.cos(ang) * ring * 0.5;
        const y = u.y + Math.sin(ang) * ring * 0.5;
        if (!blocked(x, y)) return { x, y };
      }
    }
    return null;
  }

  /** Move a trapped unit onto open ground and keep its destination. */
  private freeUnit(u: Entity): void {
    const spot = this.nearestFree(u);
    if (!spot) {
      u.wedged = true;
      return;
    }
    u.x = spot.x;
    u.y = spot.y;
    u.prevX = spot.x;
    u.prevY = spot.y;
    u.vx = 0;
    u.vy = 0;
    u.wedged = false;
    u.stuck = 0;
    if (u.hasGoal) this.setGoal(u, u.goalX, u.goalY);
  }

  /** Anyone standing on a new building is pushed clear before the tiles close. */
  private pushUnitsOut(tileX: number, tileY: number, fw: number, fh: number): void {
    const block = { x: tileX, y: tileY, w: fw, h: fh };
    for (const u of this.entities) {
      if (u.dead || u.structure || u.speed <= 0) continue;
      if (!circleHitsAabb(u.x, u.y, u.radius, tileX, tileY, tileX + fw, tileY + fh)) continue;
      const spot = this.nearestFree(u, block);
      if (!spot) {
        u.wedged = true;
        continue;
      }
      u.x = spot.x;
      u.y = spot.y;
      u.prevX = u.x;
      u.prevY = u.y;
      u.wedged = false;
      if (u.hasGoal) this.setGoal(u, u.goalX, u.goalY);
    }
  }

  /** True while a group move is still on its way. Spacing waits until the unit arrives. */
  private groupTravel(u: Entity): boolean {
    if (!u.hasGoal) return false;
    const order = u.orders[0];
    return !!order && (order.type === 'move' || order.type === 'attackMove' || order.type === 'patrol');
  }

  /** Step aside only after arriving, or when the slot itself is blocked. Travelling units keep their slot. */
  private settleSlot(u: Entity): void {
    const order = u.orders[0];
    if (!order || (order.type !== 'move' && order.type !== 'attackMove' && order.type !== 'patrol')) return;
    if (order.type === 'attackMove' && u.targetId) return;
    if (!u.hasGoal || !this.shouldClump(u, order.x, order.y)) return;
    const dist = Math.hypot(u.x - u.goalX, u.y - u.goalY);
    const blocked = circleBlocked(this.grid, this.width, this.height, u.goalX, u.goalY, u.radius);
    if (dist > 0.35 && !blocked) return;
    if (!blocked && this.slotOpen(u, u.goalX, u.goalY, order.x, order.y)) return;
    const slot = this.looseSlot(u, order.x, order.y);
    if (Math.hypot(slot.x - u.goalX, slot.y - u.goalY) < 0.04) return;
    u.goalX = slot.x;
    u.goalY = slot.y;
    u.path = null;
    u.pathIndex = 0;
  }

  private shouldClump(u: Entity, ox: number, oy: number): boolean {
    for (const o of this.entities) {
      if (o === u || o.dead || o.team !== 'player') continue;
      if (o.kind !== 'rigger' && o.kind !== 'carbine' && o.kind !== 'gaff') continue;
      const other = o.orders[0];
      const sameOrder = !!other && (other.type === 'move' || other.type === 'attackMove' || other.type === 'patrol') && Math.hypot(other.x - ox, other.y - oy) < 0.2;
      const arrived = !o.hasGoal && Math.hypot(o.x - ox, o.y - oy) < 2.2;
      if (sameOrder || arrived) return true;
    }
    return false;
  }

  private looseSlot(u: Entity, ox: number, oy: number): { x: number; y: number } {
    if (this.slotOpen(u, ox, oy, ox, oy)) return { x: ox, y: oy };
    const gap = this.data.sim.clumpSpacing * (u.radius + u.radius);
    for (let ring = 1; ring <= 4; ring++) {
      const count = 6 * ring;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const x = ox + Math.cos(angle) * gap * ring;
        const y = oy + Math.sin(angle) * gap * ring;
        if (this.slotOpen(u, x, y, ox, oy)) return { x, y };
      }
    }
    return { x: u.x, y: u.y };
  }

  /** True when this spot leaves about 1.2 radii of room around units that are already here or ahead of us. */
  private slotOpen(u: Entity, x: number, y: number, ox: number, oy: number): boolean {
    if (circleBlocked(this.grid, this.width, this.height, x, y, u.radius)) return false;
    for (const o of this.entities) {
      const claim = this.claimedPoint(u, o, ox, oy);
      if (!claim) continue;
      const need = this.data.sim.clumpSpacing * (u.radius + o.radius);
      if (Math.hypot(claim.x - x, claim.y - y) < need - 0.001) return false;
    }
    return true;
  }

  private claimedPoint(u: Entity, o: Entity, ox: number, oy: number): { x: number; y: number } | null {
    if (o === u || o.dead || o.kind === 'seam' || o.kind === 'stake') return null;
    const myDist = Math.hypot(u.x - ox, u.y - oy);
    const otherDist = Math.hypot(o.x - ox, o.y - oy);
    if (!o.hasGoal) return { x: o.x, y: o.y };
    const closer = otherDist + 0.05 < myDist;
    const tie = Math.abs(otherDist - myDist) <= 0.2 && o.id < u.id;
    if (closer || tie) return { x: o.goalX, y: o.goalY };
    return null;
  }

  private arrive(u: Entity): void {
    const order = u.orders[0];
    if (!order) return;
    if (order.type === 'move') this.finishOrder(u);
    else if (order.type === 'attackMove' && !this.acquire(u, u.sight, false)) this.finishOrder(u);
    else if (order.type === 'patrol') {
      u.patrolToB = !u.patrolToB;
      const x = u.patrolToB ? u.patrolBx : u.patrolAx;
      const y = u.patrolToB ? u.patrolBy : u.patrolAy;
      this.setGoal(u, x, y);
    }
  }

  private finishOrder(u: Entity): void {
    u.orders.shift();
    u.hasGoal = false;
    u.path = null;
    u.attackMove = false;
    u.targetId = 0;
    const next = u.orders[0];
    if (next) this.startOrder(u, next);
  }

  private coast(u: Entity, stopping: boolean): void {
    const delta = u.speed / Math.max(1, stopping ? u.decelTicks : u.accelTicks);
    const stepped = approach(u.vx, u.vy, 0, 0, delta);
    u.vx = stepped.x;
    u.vy = stepped.y;
    if (Math.hypot(u.vx, u.vy) > 0.02) this.integrate(u, this.data.sim.tickHz);
    else {
      u.vx = 0;
      u.vy = 0;
    }
  }

  private integrate(u: Entity, hz: number): void {
    const nx = u.x + u.vx / hz;
    const ny = u.y + u.vy / hz;
    const radius = this.stepRadius(u);
    if (u.ignoreCollision || u.phase > 0 || !circleBlocked(this.grid, this.width, this.height, nx, ny, radius)) {
      if (!circleBlocked(this.grid, this.width, this.height, nx, ny, radius * 0.4)) {
        u.x = nx;
        u.y = ny;
        return;
      }
    }
    if (!circleBlocked(this.grid, this.width, this.height, nx, u.y, radius)) u.x = nx;
    else if (!circleBlocked(this.grid, this.width, this.height, u.x, ny, radius)) u.y = ny;
  }

  private separation(u: Entity): { x: number; y: number } {
    if (this.nearOpenGate(u)) return { x: 0, y: 0 };
    this.collectNear(u.x, u.y, u.radius + 0.9);
    let sx = 0;
    let sy = 0;
    for (const o of this.near) {
      if (o === u || o.dead || o.ignoreCollision || o.kind === 'seam') continue;
      const dx = u.x - o.x;
      const dy = u.y - o.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const min = u.radius + o.radius + (o.pushImmune ? 0.12 : 0.04);
      if (d < min) {
        const push = (min - d) / min;
        sx += (dx / d) * push;
        sy += (dy / d) * push;
      }
    }
    return { x: sx, y: sy };
  }

  private resolveCollisions(): void {
    this.rebuildHash();
    const list = this.entities;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead || a.kind === 'seam' || a.kind === 'stake' || a.ignoreCollision || a.phase > 0) continue;
        this.collectNear(a.x, a.y, a.radius + 0.8);
        for (const b of this.near) {
          if (b.id <= a.id || b.dead || b.kind === 'seam' || b.kind === 'stake') continue;
          if (b.ignoreCollision || b.phase > 0) continue;
          if (this.nearOpenGate(a) || this.nearOpenGate(b)) continue;
          if (this.groupTravel(a) || this.groupTravel(b)) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.0001;
          const min = a.radius + b.radius;
          const overlap = min - d;
          if (overlap <= 0) continue;
          const nx = dx / d;
          const ny = dy / d;
          if (a.pushImmune && b.pushImmune) continue;
          if (a.pushImmune) this.shove(b, nx * overlap, ny * overlap);
          else if (b.pushImmune) this.shove(a, -nx * overlap, -ny * overlap);
          else {
            this.shove(a, -nx * overlap * 0.5, -ny * overlap * 0.5);
            this.shove(b, nx * overlap * 0.5, ny * overlap * 0.5);
          }
        }
      }
    }
  }

  private shove(u: Entity, dx: number, dy: number): void {
    const nx = u.x + dx;
    const ny = u.y + dy;
    if (!circleBlocked(this.grid, this.width, this.height, nx, ny, u.radius * 0.9)) {
      u.x = nx;
      u.y = ny;
    }
  }

  private updateFacingAndAnim(): void {
    const maxTurn = ((this.data.sim.turnDegreesPerSecond * Math.PI) / 180) / this.data.sim.tickHz;
    for (const u of this.entities) {
      if (u.dead) {
        u.anim = 'death';
        continue;
      }
      if (u.constructLeft > 0) {
        u.anim = 'construction';
        continue;
      }
      let desired = u.facing;
      const aimed = this.index.get(u.swingTarget) ?? this.index.get(u.targetId);
      if (aimed && !aimed.dead && (u.windup > 0 || u.backswing > 0 || u.attackTick === this.tickCount || u.wantsStop)) {
        desired = screenAngle(aimed.x - u.x, aimed.y - u.y);
      } else if (Math.hypot(u.vx, u.vy) > 0.15) {
        desired = screenAngle(u.vx, u.vy);
      }
      u.facing = turnTo(u.facing, desired, maxTurn);
      if (u.job === 'repair') u.anim = 'repair';
      else if (u.braced || u.braceLeft > 0) u.anim = 'brace';
      else if (u.job === 'mining' || u.job === 'dropping') u.anim = u.cargoKind === 'sedge' || this.index.get(u.seamId)?.kind === 'thicket' ? 'gather_sedge' : 'mine';
      else if ((u.windup > 0 || u.backswing > 0 || u.attackTick === this.tickCount) && Math.hypot(u.vx, u.vy) < u.speed * 0.45) u.anim = 'attack';
      else if (Math.hypot(u.vx, u.vy) > 0.2 || u.hasGoal) u.anim = u.cargo > 0 ? this.carryAnim(u, true) : 'move';
      else u.anim = u.cargo > 0 ? this.carryAnim(u, false) : 'idle';
    }
  }

  private sweepCorpses(): void {
    const fade = Math.round(this.data.sim.deathFadeSeconds * this.data.sim.tickHz);
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (!e.dead || e.kind === 'stake') continue;
      if (this.tickCount - e.deathTick < fade) continue;
      this.entities.splice(i, 1);
      this.index.delete(e.id);
    }
  }

  private kill(e: Entity): void {
    if (e.dead) return;
    if (e.carrying === 'mother') this.spillPearl(e);
    e.dead = true;
    e.hp = 0;
    e.deathTick = this.tickCount;
    e.vx = 0;
    e.vy = 0;
    e.hasGoal = false;
    e.orders = [];
    e.ignoreCollision = true;
    e.pushImmune = true;
    e.anim = 'death';
    e.job = 'none';
    if (e.kind === 'burr') {
      this.burrsKilled++;
      this.sound('unit.burr.death', e.x, e.y);
    }
    if (e.kind === 'fray') this.sound('unit.fray.death', e.x, e.y);
    if (e.team === 'bug' && e.kind !== 'granuloma' && e.campId === 0) {
      this.enemiesKilled++;
      this.waveKilled++;
    }
    if (e.kind === 'derrick') {
      this.postFeed(`! ${this.data.strings.derrickLost}`, 'alert.derrick');
      this.sound('alert.derrick', e.x, e.y);
    }
    if (e.kind === 'cairn') this.repathFrom(e.id);
    if (e.structure && e.footW > 0 && e.kind !== 'derrick' && e.kind !== 'vent') this.paintFoot(e, false);
    if (e.kind === 'seam') this.removeSeam(e);
    if (e.kind === 'stake') {
      this.stakeLost = true;
      this.events.push({
        kind: 'stake-lost',
        id: 'stake-lost',
        x: e.x,
        y: e.y,
        text: this.data.strings.stakeLost,
        fx: 0,
        fy: 0,
        tx: 0,
        ty: 0,
      });
    }
  }

  private updateFog(): void {
    for (let i = 0; i < this.fog.length; i++) {
      if (this.fog[i] === 2) this.fog[i] = 1;
    }
    for (const e of this.entities) {
      if (e.dead || e.team !== 'player' || e.sight <= 0) continue;
      if (e.kind === 'seam') continue;
      const r = e.sight;
      const x0 = Math.max(0, Math.floor(e.x - r));
      const x1 = Math.min(this.width - 1, Math.floor(e.x + r));
      const y0 = Math.max(0, Math.floor(e.y - r));
      const y1 = Math.min(this.height - 1, Math.floor(e.y + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const cx = x + 0.5;
          const cy = y + 0.5;
          if ((cx - e.x) * (cx - e.x) + (cy - e.y) * (cy - e.y) <= r * r && this.tileVisibleTo(e, x, y)) {
            this.fog[idx(x, y, this.width)] = 2;
          }
        }
      }
    }
    for (const flare of this.flares) {
      if (flare.until < this.tickCount) continue;
      const radius = flare.radius;
      const fx0 = Math.max(0, Math.floor(flare.x - radius));
      const fx1 = Math.min(this.width - 1, Math.floor(flare.x + radius));
      const fy0 = Math.max(0, Math.floor(flare.y - radius));
      const fy1 = Math.min(this.height - 1, Math.floor(flare.y + radius));
      for (let y = fy0; y <= fy1; y++) {
        for (let x = fx0; x <= fx1; x++) {
          const dx = x + 0.5 - flare.x;
          const dy = y + 0.5 - flare.y;
          if (dx * dx + dy * dy <= radius * radius) this.fog[idx(x, y, this.width)] = 2;
        }
      }
    }
  }

  private strikePoint(u: Entity, target: Entity): { x: number; y: number } {
    const gap = Math.max(0.02, Math.min(u.range * 0.75, Math.max(0.02, u.range - 0.04)));
    return this.contact(u.x, u.y, target, this.stepRadius(u), gap);
  }

  private contact(fromX: number, fromY: number, target: Entity, selfR: number, gap: number): { x: number; y: number } {
    let dx = fromX - target.x;
    let dy = fromY - target.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const dist = target.radius + selfR + gap;
    const x = target.x + dx * dist;
    const y = target.y + dy * dist;
    if (!circleBlocked(this.grid, this.width, this.height, x, y, selfR * 0.8)) return { x, y };
    const nudged = this.nudge(x, y, selfR, fromX, fromY);
    if (!circleBlocked(this.grid, this.width, this.height, nudged.x, nudged.y, selfR * 0.8)) return nudged;
    const base = Math.atan2(dy, dx);
    for (let i = 1; i < 16; i++) {
      const ang = base + (i / 16) * Math.PI * 2;
      const px = target.x + Math.cos(ang) * dist;
      const py = target.y + Math.sin(ang) * dist;
      if (!circleBlocked(this.grid, this.width, this.height, px, py, selfR * 0.8)) return { x: px, y: py };
    }
    const tile = nearestWalkable(this.grid, this.width, this.height, target.x, target.y);
    return { x: tile.x + 0.5, y: tile.y + 0.5 };
  }

  private nudge(x: number, y: number, radius: number, biasX = x, biasY = y): { x: number; y: number } {
    if (!circleBlocked(this.grid, this.width, this.height, x, y, radius)) return { x, y };
    const bias = Math.atan2(biasY - y, biasX - x);
    for (let r = 0.35; r <= 3.2; r += 0.35) {
      for (let step = 0; step < 10; step++) {
        const ang = bias + (step / 10) * Math.PI * 2;
        const nx = x + Math.cos(ang) * r;
        const ny = y + Math.sin(ang) * r;
        if (!circleBlocked(this.grid, this.width, this.height, nx, ny, radius)) return { x: nx, y: ny };
      }
    }
    return { x, y };
  }

  private randomOpen(x0: number, y0: number, x1: number, y1: number): { x: number; y: number } {
    for (let n = 0; n < 40; n++) {
      const x = x0 + this.rng() * (x1 - x0);
      const y = y0 + this.rng() * (y1 - y0);
      if (!circleBlocked(this.grid, this.width, this.height, x, y, 0.3)) return { x, y };
    }
    return { x: x0 + 1, y: y0 + 1 };
  }

  private rebuildHash(): void {
    for (const key of this.bucketKeys) {
      const list = this.buckets.get(key);
      if (list) list.length = 0;
    }
    this.bucketKeys.length = 0;
    for (const e of this.entities) {
      if (e.dead && e.kind !== 'stake') continue;
      const key = Math.floor(e.x / CELL) * 10007 + Math.floor(e.y / CELL);
      let list = this.buckets.get(key);
      if (!list) {
        list = [];
        this.buckets.set(key, list);
      }
      if (list.length === 0) this.bucketKeys.push(key);
      list.push(e);
    }
  }

  private collectNear(x: number, y: number, rad: number): void {
    this.near.length = 0;
    const reach = Math.ceil(rad / CELL);
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const list = this.buckets.get((cx + dx) * 10007 + (cy + dy));
        if (!list) continue;
        for (const e of list) this.near.push(e);
      }
    }
  }


  private secs(seconds: number): number {
    return Math.round(seconds * this.data.sim.tickHz);
  }

  /** Spawns a unit for tests and for the wave director. */
  spawn(kind: string, team: Team, x: number, y: number): Entity {
    return this.spawnUnit(kind, team, x, y, false);
  }

  /** Places a vent for a test or a scripted site. */
  placeVent(tileX: number, tileY: number, amount = this.data.phase3.homeVent): Entity {
    return this.addVent(tileX, tileY, amount);
  }

  /** Places a building. A completed building is ready immediately. */
  placeBuilding(id: string, tileX: number, tileY: number, complete = false): Entity | null {
    return this.placeStructure(id, tileX, tileY, complete);
  }

  issueBuild(building: string, tiles: { x: number; y: number }[]): void {
    this.pending.push({ kind: 'build', building, tiles });
  }

  issueUpgrade(id: number, path: string): void {
    this.pending.push({ kind: 'upgrade', id, path });
  }

  issueGate(id: number): void {
    this.pending.push({ kind: 'gate', id });
  }

  issueLock(id: number): void {
    this.pending.push({ kind: 'lock', id });
  }

  issueFlare(x: number, y: number): void {
    this.pending.push({ kind: 'flare', x, y });
  }

  /** Victory Continue. The next wave keeps the normal calm. */
  issueContinue(): void {
    this.victory = false;
  }

  /** Start a Ledger lesson. One slot, paid up front, cancel refunds all of it. */
  issueResearch(id: string): void {
    if (this.research) {
      this.notice = 'Research busy';
      return;
    }
    if (this.learned.has(id)) {
      this.notice = 'Already learned';
      return;
    }
    const drills = this.data.phase3b.research.drills;
    if (id.startsWith('drill-')) {
      const level = Number(id.slice(6));
      const cost = drills[level - 1];
      if (!cost || level !== this.drillLevel + 1) return;
      if (this.sinter < cost.costS || this.naphtha < cost.costN) {
        this.notice = 'Not enough Sinter';
        return;
      }
      this.sinter -= cost.costS;
      this.naphtha -= cost.costN;
      this.research = { id, left: this.secs(cost.seconds), s: cost.costS, n: cost.costN, p: 0, m: 0 };
      return;
    }
    const schema = this.data.phase3b.research.schemas[id as keyof typeof this.data.phase3b.research.schemas];
    if (!schema) return;
    const common = schema.mother ? 0 : schema.pearls;
    const mother = schema.mother ? schema.pearls : 0;
    if (this.pearls < common || this.mothers < mother) {
      this.notice = 'Not enough Pearls';
      return;
    }
    this.pearls -= common;
    this.mothers -= mother;
    this.pearlSpent += common + mother;
    const seconds = schema.mother ? this.data.phase3b.research.motherSeconds : this.data.phase3b.research.schemaSeconds;
    this.research = { id, left: this.secs(seconds), s: 0, n: 0, p: common, m: mother };
  }

  issueCancelResearch(): void {
    const job = this.research;
    if (!job) return;
    this.sinter += job.s;
    this.naphtha += job.n;
    this.pearls += job.p;
    this.mothers += job.m;
    this.pearlSpent = Math.max(0, this.pearlSpent - job.p - job.m);
    this.research = null;
  }

  issueBrace(ids: number[]): void {
    this.pending.push({ kind: 'brace', ids: ids.slice() });
  }

  issueCallEarly(): void {
    this.pending.push({ kind: 'call-early' });
  }

  issueCancelBuild(id: number): void {
    this.pending.push({ kind: 'cancel-build', id });
  }

  sees(viewer: Entity, target: Entity): boolean {
    return this.tileVisibleTo(viewer, Math.floor(target.x), Math.floor(target.y));
  }

  waveInfo(): { wave: number; seconds: number; threat: number; fighting: boolean; eliteSoon: boolean; bossSoon: boolean; left: number; up: number; inflammation: number } {
    const wave = this.fighting && this.waveRoster ? this.waveRoster.wave : this.nextPack;
    const ahead = liveRoster(wave + 2);
    const until = this.nextPackTick;
    const roster = this.waveRoster ?? liveRoster(Math.max(1, this.nextPack));
    return {
      wave,
      seconds: Math.max(0, (until - this.tickCount) / this.data.sim.tickHz),
      threat: rosterThreat(roster),
      fighting: this.fighting,
      eliteSoon: ahead.elite,
      bossSoon: ahead.boss,
      left: this.bugsLeft() + this.spawnQueue.length + this.pulseQueue.length,
      up: Math.max(0, (this.tickCount - this.fightBegan) / this.data.sim.tickHz),
      inflammation: this.inflammation,
    };
  }

  /** Shows a one-line reason. ui.error has no recording, so this stays silent. */
  private say(text: string): void {
    this.notice = text;
    this.events.push({ kind: 'alert', id: 'ui.error', x: 0, y: 0, text, fx: 0, fy: 0, tx: 0, ty: 0 });
  }

  private requirementText(unit: string): string {
    if (unit === 'carbine' || unit === 'sighter') return this.data.strings.requiresRange;
    if (unit === 'mortar') return this.data.strings.requiresPit;
    if (unit === 'gaff') return this.data.strings.requiresYard;
    return this.data.strings.requiresYard;
  }

  /** Only the Stake's own list. A Carbine or Gaff never falls back onto the Stake. */
  private findTrain(unit: string): TrainDef | undefined {
    return this.data.stake.trains.find((entry) => entry.unit === unit);
  }

  /** Rally for the selected production buildings. An empty list still sets the Stake rally. */
  private setRally(x: number, y: number, seamId: number, ids: number[]): void {
    const seam = seamId ? this.index.get(seamId) : undefined;
    const node = seam && !seam.dead && (seam.kind === 'seam' || seam.kind === 'thicket') ? seam : undefined;
    const hosts = ids.length > 0 ? ids.map((id) => this.index.get(id)).filter((e): e is Entity => !!e && !e.dead) : [];
    if (hosts.length === 0 && this.stake) hosts.push(this.stake);
    for (const host of hosts) {
      host.hasRally = true;
      host.rallyX = node ? node.x : x;
      host.rallyY = node ? node.y : y;
      host.rallySeam = node ? node.id : 0;
      if (host.kind === 'stake') {
        this.rallyX = host.rallyX;
        this.rallyY = host.rallyY;
        this.rallySeam = host.rallySeam;
        this.hasRally = true;
        this.rallySetTick = this.tickCount + 1;
      }
    }
  }

  /** Under construction refunds the whole cost. A finished Sinter building refunds nothing. */
  private demolish(id: number): void {
    const entity = this.index.get(id);
    if (!entity || entity.dead || entity.kind === 'stake' || !entity.structure || entity.team !== 'player') return;
    const paid = this.refundOf(entity);
    this.sinter += paid.s;
    this.sedge += paid.d;
    this.naphtha += paid.n;
    this.hardpan += paid.h;
    for (const item of entity.queue) this.sinter += item.cost;
    entity.queue = [];
    this.paintFoot(entity, false);
    this.kill(entity);
  }

  /** What Demolish pays back. A wall under construction pays the whole cost. */
  private refundOf(entity: Entity): { s: number; d: number; n: number; h: number } {
    if (entity.kind === 'ashlar' && entity.constructLeft <= 0) {
      return { s: 0, d: 0, n: 0, h: entity.costH * this.data.phase3b.ashlar.demolishHardpan };
    }
    if (entity.constructLeft > 0) {
      const ratio = this.data.sim.constructRefund;
      return { s: entity.costS * ratio, d: entity.costD * ratio, n: entity.costN * ratio, h: entity.costH * ratio };
    }
    const kind = entity.kind as string;
    if (kind === 'wattle' || kind === 'gate' || kind === 'ashlar') {
      const ratio = this.data.sim.terrainRefund;
      return { s: entity.costS * ratio, d: entity.costD * ratio, n: 0, h: 0 };
    }
    const ratio = this.data.sim.finishedRefund;
    return { s: entity.costS * ratio, d: entity.costD * ratio, n: entity.costN * ratio, h: 0 };
  }

  private trainOn(host: Entity, unit: string): TrainDef | undefined {
    return this.data.structures[host.kind]?.trains?.find((entry) => entry.unit === unit);
  }

  /** Places each tile or says why it cannot. A missing requirement refuses the whole order. */
  /** A dragged trench line. Each tile is one segment of the same ditch. */
  private digLine(tier: 'shallow' | 'deep', tiles: { x: number; y: number }[]): void {
    const spec = this.data.phase3b.trench[tier];
    const line = this.trenchSerial++;
    for (const tile of tiles) {
      if (this.sinter < spec.costS) {
        this.say(this.data.strings.notEnoughSinter);
        break;
      }
      if (!inBounds(tile.x, tile.y, this.width, this.height) || this.grid[idx(tile.x, tile.y, this.width)] !== 0 || this.tooClose(tile.x, tile.y)) {
        this.say(this.data.strings.cantPlace);
        continue;
      }
      this.sinter -= spec.costS;
      const trench = this.makeEntity('trench', 'player', tile.x + 0.5, tile.y + 0.5);
      trench.name = tier === 'deep' ? 'Deep Trench' : 'Shallow Trench';
      trench.trenchTier = tier;
      trench.trenchState = 'digging';
      trench.trenchCap = spec.capacity;
      trench.trenchLine = line;
      trench.trenchLeft = this.secs(spec.digSeconds);
      trench.tileX = tile.x;
      trench.tileY = tile.y;
      trench.costS = spec.costS;
      trench.radius = 0.4;
      trench.structure = true;
      trench.ignoreCollision = true;
      trench.sprite = 'trench';
      trench.hp = 1;
      trench.maxHp = 1;
      this.entities.push(trench);
      this.index.set(trench.id, trench);
    }
  }

  private buildAt(building: string, tiles: { x: number; y: number }[]): void {
    if (building === 'trench' || building === 'trench-deep') {
      this.digLine(building === 'trench-deep' ? 'deep' : 'shallow', tiles);
      return;
    }
    const def = this.data.structures[building];
    if (!def) return;
    const missing = this.missingRequirement(def.requires);
    if (missing) {
      this.say(missing);
      return;
    }
    let placedAny = false;
    let refused = false;
    for (const tile of tiles) {
      if (this.sinter < def.costS) {
        this.say(this.data.strings.notEnoughSinter);
        refused = true;
        break;
      }
      if (this.sedge < def.costD) {
        this.say(this.data.strings.notEnoughSedge);
        refused = true;
        break;
      }
      if (this.naphtha < def.costN) {
        this.say(this.data.strings.notEnoughNaphtha);
        refused = true;
        break;
      }
      if ((def.costH ?? 0) > this.hardpan) {
        this.say('Not enough Hardpan');
        refused = true;
        break;
      }
      const standing = this.entities.find((entity) => !entity.dead && entity.tileX === tile.x && entity.tileY === tile.y && (entity.kind === 'wattle' || entity.kind === 'gate'));
      if (building === 'ashlar' && standing) {
        this.refaceAshlar(standing);
        placedAny = true;
        continue;
      }
      const why = this.placeSpotRefusal(building, tile.x, tile.y);
      if (why) {
        this.say(why);
        refused = true;
        continue;
      }
      const placed = this.placeStructure(building, tile.x, tile.y, false);
      if (!placed) {
        this.say(this.data.strings.cantPlace);
        refused = true;
        continue;
      }
      this.sinter -= def.costS;
      this.sedge -= def.costD;
      this.naphtha -= def.costN;
      this.hardpan -= def.costH ?? 0;
      if (building === 'ashlar') {
        placed.costH = def.costH ?? 0;
        placed.constructLeft = this.secs(this.data.phase3b.ashlar.timeSeconds);
        placed.constructTotal = placed.constructLeft;
        placed.maxHp = this.data.phase3b.ashlar.hp;
        placed.hp = placed.maxHp;
        placed.armor = this.data.phase3b.ashlar.armor;
        placed.baseArmor = placed.armor;
        if (this.learned.has('buttress')) this.growWall(placed, this.data.phase3b.ashlar.buttressHp);
      }
      placedAny = true;
    }
    if (placedAny && !refused) this.notice = '';
  }

  private placeStructure(id: string, tileX: number, tileY: number, complete: boolean): Entity | null {
    const def = this.data.structures[id];
    if (!def) return null;
    const snapped = this.snapBuilding(id, tileX, tileY);
    if (!snapped) return null;
    tileX = snapped.x;
    tileY = snapped.y;
    const [fw, fh] = def.footprint;
    if (id !== 'derrick' && !this.footClear(tileX, tileY, fw, fh)) return null;
    const seals = this.wouldSeal(tileX, tileY, fw, fh);
    const entity = this.makeEntity(id as Kind, 'player', tileX + fw / 2, tileY + fh / 2);
    entity.name = def.name;
    entity.hp = def.hp;
    entity.maxHp = def.hp;
    entity.armor = def.armor;
    entity.baseArmor = def.armor;
    entity.armorType = def.armorType;
    entity.radius = def.radius;
    entity.sight = id === 'sconce' ? this.data.phase2.lampRadius : def.sight;
    entity.sprite = def.sprite;
    entity.mark = def.mark;
    entity.structure = true;
    entity.footW = fw;
    entity.footH = fh;
    entity.tileX = tileX;
    entity.tileY = tileY;
    entity.costS = def.costS;
    entity.costD = def.costD;
    entity.costN = def.costN;
    entity.supplyProvided = def.supplyProvided;
    entity.constructTotal = def.time;
    entity.constructLeft = complete ? 0 : def.time;
    entity.operational = complete;
    if (def.attacks) {
      entity.attacks = complete;
      entity.damage = def.damage ?? 0;
      entity.range = def.range ?? 0;
      entity.attackInterval = def.cooldown ?? 1;
      entity.weapon = def.weapon ?? '';
      entity.hitscan = def.weapon === 'hitscan' || def.weapon === 'kinetic';
      entity.autoAcquire = true;
      entity.targeting = 'nearest';
      entity.windupMax = this.data.sim.structureWindup;
      entity.backswingMax = def.backswing ?? 0;
    }
    if (id === 'derrick' && this.snapVent) {
      entity.nodeId = this.snapVent.id;
      this.snapVent = null;
    }
    this.pushUnitsOut(tileX, tileY, fw, fh);
    if (id !== 'derrick') this.paintFoot(entity, true);
    this.entities.push(entity);
    this.index.set(entity.id, entity);
    if (seals) {
      this.sealText = this.data.strings.sealsStake;
      this.events.push({ kind: 'alert', id: 'alert.seal', x: entity.x, y: entity.y, text: this.sealText, fx: 0, fy: 0, tx: 0, ty: 0 });
    }
    return entity;
  }

  private footClear(tileX: number, tileY: number, fw: number, fh: number): boolean {
    for (let y = tileY; y < tileY + fh; y++) {
      for (let x = tileX; x < tileX + fw; x++) {
        if (!inBounds(x, y, this.width, this.height) || this.grid[idx(x, y, this.width)] !== 0) return false;
      }
    }
    return true;
  }

  private wouldSeal(tileX: number, tileY: number, fw: number, fh: number): boolean {
    if (this.sealed()) return false;
    const saved: number[] = [];
    for (let y = tileY; y < tileY + fh; y++) {
      for (let x = tileX; x < tileX + fw; x++) {
        const at = idx(x, y, this.width);
        saved.push(this.grid[at]);
        this.grid[at] = 1;
      }
    }
    const closed = this.sealed();
    let n = 0;
    for (let y = tileY; y < tileY + fh; y++) {
      for (let x = tileX; x < tileX + fw; x++) this.grid[idx(x, y, this.width)] = saved[n++];
    }
    return closed;
  }

  private sealed(): boolean {
    const stake = this.stake;
    if (!stake) return false;
    const start = this.nearestOpen(Math.floor(stake.x), Math.floor(stake.y));
    if (!start) return true;
    const seen = new Uint8Array(this.width * this.height);
    const queue: { x: number; y: number }[] = [start];
    seen[idx(start.x, start.y, this.width)] = 1;
    const steps = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.x === 0 || cur.y === 0 || cur.x === this.width - 1 || cur.y === this.height - 1) return false;
      for (const step of steps) {
        const x = cur.x + step[0];
        const y = cur.y + step[1];
        if (!inBounds(x, y, this.width, this.height) || seen[idx(x, y, this.width)]) continue;
        if (this.grid[idx(x, y, this.width)] !== 0) continue;
        seen[idx(x, y, this.width)] = 1;
        queue.push({ x, y });
      }
    }
    return true;
  }

  private nearestOpen(x: number, y: number): { x: number; y: number } | null {
    for (let rad = 1; rad < 8; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (!inBounds(nx, ny, this.width, this.height)) continue;
          if (this.grid[idx(nx, ny, this.width)] === 0) return { x: nx, y: ny };
        }
      }
    }
    return null;
  }

  private paintFoot(entity: Entity, blocked: boolean): void {
    for (let y = entity.tileY; y < entity.tileY + entity.footH; y++) {
      for (let x = entity.tileX; x < entity.tileX + entity.footW; x++) {
        if (!inBounds(x, y, this.width, this.height)) continue;
        const openGate = entity.kind === 'gate' && entity.gateOpen && x === entity.tileX && y === entity.tileY;
        this.grid[idx(x, y, this.width)] = blocked && !openGate ? 1 : 0;
      }
    }
    this.gridVersion++;
  }

  private hasReady(kind: Kind): boolean {
    return this.entities.some((entity) => entity.kind === kind && !entity.dead && entity.operational);
  }

  private convertGate(id: number): void {
    const wall = this.index.get(id);
    if (!wall || wall.dead || wall.kind !== 'wattle' || !wall.operational) {
      this.sound('ui.error', 0, 0);
      return;
    }
    const axis = this.gateAxis(wall.tileX, wall.tileY);
    if (!axis) {
      this.events.push({ kind: 'alert', id: 'alert.gate', x: wall.x, y: wall.y, text: this.data.strings.gateRefused, fx: 0, fy: 0, tx: 0, ty: 0 });
      this.sound('ui.error', wall.x, wall.y);
      return;
    }
    const def = this.data.structures.gate;
    if (this.sinter < def.costS) {
      this.sound('ui.error', wall.x, wall.y);
      return;
    }
    this.sinter -= def.costS;
    wall.kind = 'gate';
    wall.name = def.name;
    wall.mark = def.mark;
    wall.sprite = axis === 'h' ? 'gate_u' : 'gate_v';
    wall.gateAxis = axis;
    wall.costS += def.costS;
    wall.constructTotal = def.time;
    wall.constructLeft = def.time;
    wall.operational = false;
    wall.gateOpen = false;
    wall.gateLocked = false;
  }

  private gateAxis(x: number, y: number): string | null {
    const wall = (tx: number, ty: number) => this.entities.some((entity) => !entity.dead && entity.tileX === tx && entity.tileY === ty && (entity.kind === 'wattle' || entity.kind === 'gate'));
    const horizontal = wall(x - 1, y) && wall(x + 1, y) && !wall(x, y - 1) && !wall(x, y + 1);
    const vertical = wall(x, y - 1) && wall(x, y + 1) && !wall(x - 1, y) && !wall(x + 1, y);
    if (horizontal) return 'h';
    if (vertical) return 'v';
    return null;
  }

  private toggleLock(id: number): void {
    const gate = this.index.get(id);
    if (!gate || gate.kind !== 'gate' || gate.dead) return;
    gate.gateLocked = !gate.gateLocked;
    if (gate.gateLocked) {
      gate.gateOpen = false;
      this.grid[idx(gate.tileX, gate.tileY, this.width)] = 1;
    }
  }

  private updateGates(): void {
    for (const gate of this.entities) {
      if (gate.dead || gate.kind !== 'gate' || gate.constructLeft > 0) continue;
      const open = !gate.gateLocked && this.friendlyNear(gate, this.data.phase2.gateOpenTiles);
      if (open === gate.gateOpen) continue;
      gate.gateOpen = open;
      this.grid[idx(gate.tileX, gate.tileY, this.width)] = open ? 0 : 1;
      this.gridVersion++;
    }
  }

  private friendlyNear(gate: Entity, reach: number): boolean {
    for (const unit of this.entities) {
      if (unit.dead || unit.team !== 'player' || unit.structure || unit.speed <= 0) continue;
      if (Math.hypot(unit.x - gate.x, unit.y - gate.y) <= reach) return true;
    }
    return false;
  }

  private nearOpenGate(unit: Entity): boolean {
    return this.closestOpenGate(unit, 1.8) !== null;
  }

  /** Pulls a unit through the open tile so a clump files through instead of catching the jamb. */
  private gateMouth(unit: Entity): { x: number; y: number } | null {
    const gate = this.closestOpenGate(unit, 1.8);
    if (!gate) return null;
    const dx = unit.goalX - gate.x;
    const dy = unit.goalY - gate.y;
    const len = Math.hypot(dx, dy) || 1;
    const past = dx * (unit.x - gate.x) + dy * (unit.y - gate.y);
    if (past > 0.15 * len) return null;
    return { x: gate.x + (dx / len) * 0.7, y: gate.y + (dy / len) * 0.7 };
  }

  private closestOpenGate(unit: Entity, reach: number): Entity | null {
    let best: Entity | null = null;
    let bestD = reach;
    for (const gate of this.entities) {
      if (gate.dead || gate.kind !== 'gate' || !gate.gateOpen) continue;
      const dist = Math.hypot(gate.x - unit.x, gate.y - unit.y);
      if (dist < bestD) {
        bestD = dist;
        best = gate;
      }
    }
    return best;
  }

  private updateConstruction(): void {
    for (const entity of this.entities) {
      if (entity.dead) continue;
      if (entity.upgradeLeft > 0) {
        entity.upgradeLeft--;
        if (entity.upgradeLeft <= 0) this.finishT2(entity);
      }
      if (entity.constructLeft <= 0) continue;
      entity.constructLeft--;
      if (entity.constructLeft > 0) continue;
      entity.operational = true;
      if (entity.weapon) entity.attacks = true;
      if (entity.kind === 'cairn') this.postFeed(`. ${this.data.strings.expansionEstablished}`, 'alert.expansion');
    }
  }

  private updateRepair(): void {
    for (const unit of this.entities) {
      if (unit.dead || unit.kind !== 'rigger' || unit.job !== 'repair') continue;
      const target = this.index.get(unit.seamId);
      if (!target || target.dead || target.hp >= target.maxHp) {
        this.finishOrder(unit);
        unit.job = 'none';
        continue;
      }
      if (!this.atResource(unit, target)) continue;
      const spec = this.repairOf(target);
      if (!spec) continue;
      const ticks = Math.max(1, this.secs(spec.seconds));
      const sinterStep = spec.sinter / ticks;
      const sedgeStep = spec.sedge / ticks;
      const hardpanStep = target.kind === 'ashlar' ? (target.costH * this.data.phase3b.ashlar.repairFraction) / ticks : 0;
      if (this.sinter < sinterStep || this.sedge < sedgeStep || this.hardpan < hardpanStep) continue;
      this.sinter -= sinterStep;
      this.sedge -= sedgeStep;
      this.hardpan -= hardpanStep;
      const rate = this.learned.has('fieldkit') ? this.data.phase3b.abilities.repairRate : 1;
      target.hp = Math.min(target.maxHp, target.hp + (target.maxHp / ticks) * rate);
      if (target.hp >= target.maxHp - 0.01) {
        target.hp = target.maxHp;
        this.finishOrder(unit);
        unit.job = 'none';
      }
    }
  }

  private repairOf(target: Entity): { sinter: number; sedge: number; seconds: number } | null {
    const table = this.data.phase2.repair;
    if (target.kind === 'stake') return table.stake;
    if (target.kind === 'wattle') return table.wattle;
    if (target.kind === 'gate') return table.gate;
    if (target.kind === 'sconce') return table.sconce;
    if (target.kind === 'ashlar') return { sinter: target.costS * this.data.phase3b.ashlar.repairFraction, sedge: 0, seconds: this.data.phase3b.ashlar.timeSeconds };
    return null;
  }

  private updateBrace(): void {
    for (const unit of this.entities) {
      if (unit.dead || unit.kind !== 'gaff' || unit.braceLeft <= 0) continue;
      unit.vx = 0;
      unit.vy = 0;
      unit.braceLeft--;
      if (unit.braceLeft > 0) continue;
      unit.braced = true;
      unit.armor = unit.baseArmor + unit.braceArmor;
      unit.pushImmune = true;
      unit.hasGoal = false;
    }
  }

  private toggleBrace(ids: number[]): void {
    for (const id of ids) {
      const unit = this.index.get(id);
      if (!unit || unit.dead || unit.kind !== 'gaff') continue;
      if (unit.braced || unit.braceLeft > 0) {
        unit.braced = false;
        unit.braceLeft = 0;
        unit.armor = unit.baseArmor;
        unit.pushImmune = false;
      } else {
        unit.braceLeft = this.secs(this.data.units.gaff?.braceSeconds ?? 1);
        unit.vx = 0;
        unit.vy = 0;
        unit.hasGoal = false;
      }
    }
  }

  private updatePools(): void {
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const pool = this.pools[i];
      pool.ticks--;
      for (const entity of this.entities) {
        if (entity.dead || entity.cracked || entity.team !== 'bug') continue;
        if (Math.hypot(entity.x - pool.x, entity.y - pool.y) > pool.r + entity.radius) continue;
        entity.slowTicks = 2;
        const fire = entity.armorType === 'Armored' || entity.armorType === 'Massive' ? 0.5 : 1;
        entity.hp -= (pool.dps / this.data.sim.tickHz) * fire;
        if (entity.hp <= 0) this.kill(entity);
      }
      if (pool.ticks <= 0) this.pools.splice(i, 1);
    }
  }

  private castFlare(x: number, y: number): void {
    const flare = this.data.phase2.flare;
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    const off = x < 0 || y < 0 || x >= this.width || y >= this.height;
    const empty = !off && this.voidTiles[idx(tx, ty, this.width)] === 1;
    if (off || empty) {
      this.say(this.data.strings.flareBounds);
      this.sound('ui.error', x, y);
      return;
    }
    const charges = this.learned.has('flareplus') ? this.data.phase3b.flareCharges : 1;
    const ready = this.flareReady <= this.tickCount || (charges > 1 && this.flareReady2 <= this.tickCount);
    if (!ready) {
      const soon = charges > 1 ? Math.min(this.flareReady, this.flareReady2) : this.flareReady;
      const left = Math.ceil((soon - this.tickCount) / this.data.sim.tickHz);
      this.say(`${this.data.strings.flareRecharging} ${left}s`);
      return;
    }
    const wait = this.secs(this.data.sim.flareCooldownSeconds);
    if (this.flareReady <= this.tickCount) this.flareReady = this.tickCount + wait;
    else this.flareReady2 = this.tickCount + wait;
    this.flares.push({ x, y, radius: flare.radius, until: this.tickCount + this.secs(flare.durationSeconds) });
    this.sound('struct.flare', x, y);
  }

  private callEarly(): void {
    if (this.fighting || this.stakeLost) return;
    const skipped = Math.max(0, (this.nextPackTick - this.tickCount) / this.data.sim.tickHz);
    this.sinter += skipped * this.data.phase2.waves.callEarlySinterPerSecond;
    this.nextPackTick = this.tickCount;
    this.sound('ui.wave.call_early', this.stake?.x ?? 0, this.stake?.y ?? 0);
    this.events.push({
      kind: 'alert',
      id: 'alert.call',
      x: this.stake?.x ?? 0,
      y: this.stake?.y ?? 0,
      text: this.data.strings.callEarly,
      fx: 0,
      fy: 0,
      tx: 0,
      ty: 0,
    });
  }

  private cancelBuild(id: number): void {
    const entity = this.index.get(id);
    if (!entity || entity.dead || entity.constructLeft <= 0) return;
    if (entity.kind === 'gate') {
      this.sinter += this.data.structures.gate.costS;
      entity.kind = 'wattle';
      entity.name = this.data.structures.wattle.name;
      entity.sprite = 'wattle';
      entity.mark = this.data.structures.wattle.mark;
      entity.constructLeft = 0;
      entity.operational = true;
      return;
    }
    this.sinter += entity.costS * this.data.sim.constructRefund;
    this.sedge += entity.costD * this.data.sim.constructRefund;
    this.naphtha += entity.costN * this.data.sim.constructRefund;
    if (entity.kind !== 'derrick') this.paintFoot(entity, false);
    entity.footW = 0;
    this.kill(entity);
  }

  private upgradeSconce(id: number, path: string): void {
    const sconce = this.index.get(id);
    if (path === 'chain' || path === 'transit' || path === 'cauter') {
      this.beginT2(sconce, path);
      return;
    }
    const def = this.data.structures.sconce?.paths?.[path] as SconcePath | undefined;
    if (!sconce || sconce.dead || sconce.kind !== 'sconce' || !sconce.operational || sconce.pathName || !def) {
      this.sound('ui.error', sconce?.x ?? 0, sconce?.y ?? 0);
      return;
    }
    if (path === 'lens' && !this.hasReady('ledger')) {
      this.say(this.data.strings.requiresLedger);
      return;
    }
    if (path === 'pitch' && !this.hasReady('pit')) {
      this.say(this.data.strings.requiresPit);
      return;
    }
    if (this.sinter < def.costS) {
      this.say(this.data.strings.notEnoughSinter);
      return;
    }
    if (this.naphtha < def.costN) {
      this.say(this.data.strings.notEnoughNaphtha);
      return;
    }
    this.sinter -= def.costS;
    this.naphtha -= def.costN;
    sconce.pathName = path;
    sconce.constructLeft = def.time;
    sconce.constructTotal = def.time;
    sconce.operational = false;
    sconce.attacks = false;
    sconce.name = def.name;
    sconce.sprite = def.sprite;
    sconce.maxHp = def.hp;
    sconce.hp = def.hp;
    sconce.damage = def.damage;
    sconce.range = def.range;
    sconce.attackInterval = def.cooldown;
    sconce.weapon = def.weapon;
    sconce.hitscan = def.weapon === 'hitscan';
    sconce.bonusLight = def.bonusLight ?? 0;
    sconce.beamTo = def.beamTo ?? def.damage;
    sconce.beamTicks = def.beamTicks ?? 90;
    sconce.sticky = def.sticky === true;
    sconce.naphthaPerShot = def.naphtha ?? 0;
    sconce.poolRadius = def.poolRadius ?? 0;
    sconce.poolDps = def.poolDps ?? 0;
    sconce.poolTicks = def.poolTicks ?? 0;
    sconce.poolSlow = def.poolSlow ?? 0;
    sconce.targeting = def.targeting ?? 'nearest';
    sconce.backswingMax = def.backswing ?? 0;
    sconce.autoAcquire = true;
  }

  private regrowSedge(): void {
    const perTick = this.data.phase2.sedgeRegrowPerMinute / 60 / this.data.sim.tickHz;
    for (const entity of this.entities) {
      if (entity.dead || entity.kind !== 'thicket') continue;
      entity.seamAmount = Math.min(entity.maxHp, entity.seamAmount + perTick);
      entity.hp = entity.seamAmount;
    }
  }

  private beginWave(): void {
    const roster = liveRoster(this.nextPack);
    this.fightBegan = this.tickCount;
    this.waveSpawned = 0;
    this.waveKilled = 0;
    this.waveSunk = 0;
    const bodies = this.bodiesOf(roster);
    this.addInflammation(roster, bodies);
    this.armWave(roster, bodies);
    if (this.inflamWaves > 0) this.inflamWaves -= 1;
    if (this.inflamWaves <= 0) this.inflammation = 0;
    const sting = roster.boss ? 'ui.wave.boss' : roster.elite ? 'ui.wave.elite' : 'ui.wave.telegraph';
    this.sound(sting, this.stake?.x ?? 0, this.stake?.y ?? 0);
  }

  /** Start a wave from an explicit body list. Tests use this for the spawn cap. */
  startBodies(kinds: string[]): void {
    this.armWave(liveRoster(Math.max(1, this.nextPack)), kinds);
  }

  private armWave(roster: WaveRoster, kinds: string[]): void {
    this.waveSpawned = kinds.length;
    const packs = roster.packBurr + roster.packScute + roster.packQuill;
    this.regularLeft = Math.max(0, kinds.length - packs);
    this.waveRoster = roster;
    this.fighting = true;
    this.spawnQueue.length = 0;
    this.pulseQueue.splice(0, this.pulseQueue.length, ...kinds);
    const bodies = kinds.length;
    this.pulseCount = Math.max(1, Math.ceil(bodies / this.data.phase3.pulseBodies));
    this.pulsesDone = 0;
    this.nextPulseTick = this.tickCount;
    this.packSpawned = true;
    this.fightUntil = this.tickCount + this.secs(this.data.phase2.waves.maxWaveSeconds);
    this.announceWelts();
    const welt = this.announcedWelts[0];
    if (!welt) return;
    this.lastAlertX = welt.x;
    this.lastAlertY = welt.y;
    this.lastAlertText = this.data.strings.packAlert;
    this.hasAlert = true;
    this.events.push({ kind: 'alert', id: 'alert.pack_spawned', x: welt.x, y: welt.y, text: this.data.strings.packAlert, fx: 0, fy: 0, tx: 0, ty: 0 });
  }

  private bodiesOf(roster: WaveRoster): string[] {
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
    return kinds;
  }

  /** Extra Fray and Burr bought with the inflammation budget, after D(N). */
  private addInflammation(roster: WaveRoster, kinds: string[]): void {
    if (this.inflammation <= 0) return;
    const extra = rosterThreat(roster) * this.inflammation;
    const burrs = Math.floor(extra / 2);
    const frays = Math.floor((extra - burrs) / 0.5);
    const filler: string[] = [];
    for (let i = 0; i < burrs; i++) filler.push('burr');
    for (let i = 0; i < frays; i++) filler.push('fray');
    const packs = roster.packBurr + roster.packScute + roster.packQuill;
    kinds.splice(Math.max(0, kinds.length - packs), 0, ...filler);
    const shown = this.inflammation >= 0.3 ? '+30% · cap' : `+${Math.round(this.inflammation * 100)}%`;
    if (shown !== this.inflamShown) {
      this.inflamShown = shown;
      this.postFeed(`. Inflammation ${shown}`, 'ui.wave.telegraph');
    }
  }

  private spawnWavePieces(): void {
    if (this.pulsesDone < this.pulseCount && this.tickCount >= this.nextPulseTick && this.pulseQueue.length > 0) {
      const left = this.pulseCount - this.pulsesDone;
      const take = Math.ceil(this.pulseQueue.length / left);
      const group = this.pulseQueue.splice(0, take);
      this.notePulse(group);
      this.spawnQueue.push(...group);
      this.pulsesDone++;
      this.nextPulseTick += this.secs(this.data.phase3.pulseGapSeconds);
    }
    while (this.spawnQueue.length > 0 && this.livePressure() < this.data.phase3.enemyCap) {
      const kind = this.spawnQueue.shift()!;
      this.spawnBug(kind);
    }
  }

  private spawnBug(kind: string): void {
    if (this.announcedWelts.length === 0) return;
    const pack = this.regularLeft <= 0;
    if (this.regularLeft > 0) this.regularLeft -= 1;
    const bosses = pack ? this.bossWeltSpots() : [];
    const pool = bosses.length > 0 ? bosses : this.announcedWelts;
    const welt = pool[Math.floor(this.rng() * pool.length)];
    const unit = this.spawnUnit(kind, 'bug', welt.x, welt.y, false);
    const spot = this.nearestFree(unit) ?? { x: welt.x, y: welt.y };
    const jx = spot.x + (this.rng() - 0.5) * 0.6;
    const jy = spot.y + (this.rng() - 0.5) * 0.6;
    const clear = !circleBlocked(this.grid, this.width, this.height, jx, jy, unit.radius);
    unit.x = clear ? jx : spot.x;
    unit.y = clear ? jy : spot.y;
    unit.prevX = unit.x;
    unit.prevY = unit.y;
    if (kind === 'fray') this.sound('unit.fray.hiss', unit.x, unit.y);
    else if (kind === 'burr') this.sound('unit.burr.hiss', unit.x, unit.y);
    if (this.stake) this.setGoal(unit, this.stake.x, this.stake.y);
    if (!this.firstSpawn) this.firstSpawn = { x: unit.x, y: unit.y, wave: this.waveRoster?.wave ?? this.nextPack };
  }

  /** Remember who left in this pulse, and say so while developing. */
  private notePulse(group: string[]): void {
    const counts: Record<string, number> = {};
    let hp = 0;
    for (const kind of group) {
      counts[kind] = (counts[kind] ?? 0) + 1;
      const def = this.data.units[kind] ?? this.data.units[kind === 'scuteHardened' ? 'scute' : kind];
      hp += def?.hp ?? 0;
    }
    const wave = this.waveRoster?.wave ?? this.nextPack;
    const row = { wave, pulse: this.pulsesDone + 1, counts, hp };
    this.spawnLog.push(row);
    if (typeof process !== 'undefined' && process.env.NODE_ENV === 'development') {
      console.info(`wave ${row.wave} pulse ${row.pulse} hp ${row.hp} ${JSON.stringify(counts)}`);
    }
  }

  private announceWelts(): void {
    const wave = this.fighting && this.waveRoster ? this.waveRoster.wave : this.nextPack;
    const count = weltCount(wave);
    this.announcedWelts.splice(0, this.announcedWelts.length, ...this.welts.slice(0, count));
  }

  private bugsLeft(): number {
    let count = 0;
    for (const entity of this.entities) {
      if (entity.dead || entity.team !== 'bug') continue;
      if (entity.kind === 'granuloma' || entity.campId > 0) continue;
      count++;
    }
    return count;
  }

  /** Wave enemies plus camp guards. The 250 cap counts both and never culls. */
  private livePressure(): number {
    let count = 0;
    for (const entity of this.entities) {
      if (entity.dead || entity.team !== 'bug' || entity.kind === 'granuloma') continue;
      count++;
    }
    return count;
  }

  private orderBreach(unit: Entity): void {
    let best: Entity | null = null;
    let bestCost = Infinity;
    for (const entity of this.entities) {
      if (entity.dead || (entity.kind !== 'wattle' && entity.kind !== 'gate')) continue;
      const cost = entity.costS + entity.costD + entity.hp / 1000;
      if (cost < bestCost) {
        bestCost = cost;
        best = entity;
      }
    }
    if (!best) return;
    unit.breaching = true;
    unit.breachId = best.id;
    unit.targetId = best.id;
    this.setGoal(unit, best.x, best.y);
  }

  private nearbyPlateau(unit: Entity): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    const stake = this.stake;
    for (let y = Math.floor(unit.y) - 8; y <= Math.floor(unit.y) + 8; y++) {
      for (let x = Math.floor(unit.x) - 8; x <= Math.floor(unit.x) + 8; x++) {
        if (!inBounds(x, y, this.width, this.height) || this.elevation[idx(x, y, this.width)] === 0) continue;
        if (this.grid[idx(x, y, this.width)] !== 0) continue;
        const cx = x + 0.5;
        const cy = y + 0.5;
        const score = Math.hypot(cx - unit.x, cy - unit.y) + (stake ? Math.hypot(cx - stake.x, cy - stake.y) * 0.15 : 0);
        if (score < bestD) {
          bestD = score;
          best = { x: cx, y: cy };
        }
      }
    }
    return best;
  }

  private densest(unit: Entity): Entity | null {
    let best: Entity | null = null;
    let bestScore = -1;
    for (const enemy of this.entities) {
      if (enemy.dead || enemy.team === unit.team || enemy.team === 'neutral' || enemy.kind === 'seam' || enemy.kind === 'thicket' || enemy.kind === 'welt') continue;
      if (!this.sees(unit, enemy) || !inWeaponRange(unit.x, unit.y, unit.radius, enemy.x, enemy.y, enemy.radius, unit.range)) continue;
      let near = 0;
      for (const other of this.entities) {
        if (other.dead || other.team !== 'bug') continue;
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= (unit.poolRadius || 1.25)) near++;
      }
      if (near > bestScore) {
        bestScore = near;
        best = enemy;
      }
    }
    return best;
  }

  private elevationAt(x: number, y: number): number {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!inBounds(tx, ty, this.width, this.height)) return 0;
    return this.elevation[idx(tx, ty, this.width)];
  }

  private tileVisibleTo(viewer: Entity, tx: number, ty: number): boolean {
    if (!inBounds(tx, ty, this.width, this.height)) return false;
    const tileHigh = this.elevation[idx(tx, ty, this.width)] > 0;
    const viewerHigh = this.elevationAt(viewer.x, viewer.y) > 0;
    if (tileHigh && !viewerHigh && !this.flareCovers(tx, ty) && !this.highCovered(tx, ty)) return false;
    return true;
  }

  private flareCovers(tx: number, ty: number): boolean {
    for (const flare of this.flares) {
      if (flare.until < this.tickCount) continue;
      const dx = tx + 0.5 - flare.x;
      const dy = ty + 0.5 - flare.y;
      if (dx * dx + dy * dy <= flare.radius * flare.radius) return true;
    }
    return false;
  }

  /** Pull an off-map or blocked click onto the nearest walkable tile. A clear click stays put. */
  private clampWaypoint(x: number, y: number): { x: number; y: number } | null {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (inBounds(tx, ty, this.width, this.height) && !tileBlocked(this.grid, this.width, this.height, tx, ty)) return { x, y };
    const tile = nearestWalkable(this.grid, this.width, this.height, x, y);
    if (tileBlocked(this.grid, this.width, this.height, tile.x, tile.y)) return null;
    return { x: tile.x + 0.5, y: tile.y + 0.5 };
  }

  private missingRequirement(req: string): string {
    if (!req || req === 'vent' || req === 'site' || req === 'wattle') return '';
    for (const part of req.split('+')) {
      if (part === 'yard' && !this.hasReady('yard')) return this.data.strings.requiresYard;
      if (part === 'range' && !this.hasReady('range')) return this.data.strings.requiresRange;
      if (part === 'derrick' && !this.hasReady('derrick')) return this.data.strings.requiresDerrick;
      if (part === 'pit' && !this.hasReady('pit')) return this.data.strings.requiresPit;
      if (part === 'ledger' && !this.hasReady('ledger')) return this.data.strings.requiresLedger;
      if (part === 'stake' && (!this.stake || this.stake.dead)) return this.data.strings.requiresStake;
    }
    return '';
  }

  private placeSpotRefusal(kind: string, tileX: number, tileY: number): string {
    if (kind === 'derrick') return this.ventRefusal(tileX, tileY);
    if (kind === 'cairn') return this.cairnRefusal(tileX, tileY);
    if (this.tooClose(tileX, tileY)) return 'Too close to a Granuloma or Welt';
    const def = this.data.structures[kind];
    if (!def) return this.data.strings.cantPlace;
    if (!this.footClear(tileX, tileY, def.footprint[0], def.footprint[1])) return this.data.strings.cantPlace;
    return '';
  }

  private ventRefusal(tileX: number, tileY: number): string {
    const vent = this.ventNear(tileX, tileY);
    if (!vent || this.derrickOn(vent)) return this.data.strings.needsFreeVent;
    if (vent.seamAmount <= 0) return this.data.strings.ventDry;
    return '';
  }

  private cairnRefusal(tileX: number, tileY: number): string {
    const site = this.siteNear(tileX, tileY);
    if (!site) return this.data.strings.notACairnSite;
    if (this.siteTaken(site.x, site.y)) return this.data.strings.siteTaken;
    if (!this.footClear(site.x, site.y, 3, 3)) return this.data.strings.cantPlace;
    return '';
  }

  private snapBuilding(id: string, tileX: number, tileY: number): { x: number; y: number } | null {
    this.snapVent = null;
    if (id === 'derrick') {
      const vent = this.ventNear(tileX, tileY);
      if (!vent || vent.seamAmount <= 0 || this.derrickOn(vent)) return null;
      this.snapVent = vent;
      return { x: vent.tileX, y: vent.tileY };
    }
    if (id === 'cairn') {
      const site = this.siteNear(tileX, tileY);
      if (!site || this.siteTaken(site.x, site.y)) return null;
      return { x: site.x, y: site.y };
    }
    return { x: tileX, y: tileY };
  }

  private ventNear(tileX: number, tileY: number): Entity | null {
    let best: Entity | null = null;
    let bestD = this.data.phase3.ventMagnet;
    for (const vent of this.entities) {
      if (vent.dead || vent.kind !== 'vent') continue;
      const inside = tileX >= vent.tileX && tileX < vent.tileX + vent.footW && tileY >= vent.tileY && tileY < vent.tileY + vent.footH;
      if (inside) return vent;
      const dist = Math.hypot(tileX - vent.tileX, tileY - vent.tileY);
      if (dist <= bestD) {
        bestD = dist;
        best = vent;
      }
    }
    return best;
  }

  private siteNear(tileX: number, tileY: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = this.data.phase3.cairnMagnet;
    if (this.mapId === 'A') {
      for (const site of this.entities) {
        if (site.dead || site.kind !== 'cairn' || site.operational) continue;
        const dist = Math.hypot(tileX - site.tileX, tileY - site.tileY);
        if (dist <= bestD) {
          bestD = dist;
          best = { x: site.tileX, y: site.tileY };
        }
      }
      return best;
    }
    for (const site of this.data.map.cairnSites ?? []) {
      const dist = Math.hypot(tileX - site.x, tileY - site.y);
      if (dist <= bestD) {
        bestD = dist;
        best = site;
      }
    }
    return best;
  }

  private siteTaken(x: number, y: number): boolean {
    return this.entities.some((entity) => !entity.dead && entity.kind === 'cairn' && entity.operational && entity.tileX === x && entity.tileY === y);
  }

  derrickOn(vent: Entity): boolean {
    return this.entities.some((entity) => !entity.dead && entity.kind === 'derrick' && entity.nodeId === vent.id);
  }

  private workersOn(nodeId: number): number {
    let count = 0;
    for (const unit of this.entities) {
      if (unit.dead || unit.seamId !== nodeId) continue;
      if (unit.job === 'toSeam' || unit.job === 'mining' || unit.job === 'waiting') count++;
    }
    return count;
  }

  private carryAnim(unit: Entity, moving: boolean): Anim {
    if (unit.cargoKind === 'sedge') return moving ? 'carry_sedge_move' : 'carry_sedge_idle';
    if (unit.cargoKind === 'hardpan') return moving ? 'carry_hardpan_move' : 'carry_hardpan_idle';
    return moving ? 'carry_move' : 'carry_idle';
  }

  private carryOf(node: Entity): number {
    if (node.kind === 'vent') return this.data.phase3.naphthaCarry;
    if (node.kind === 'hardpan') return this.data.phase3.hardpanCarry;
    if (node.kind === 'thicket') return this.data.phase2.sedgeCarry;
    if (node.richNode) return this.data.phase3b.richYield;
    return this.data.resources.carry;
  }

  private mineTicksOf(node: Entity | undefined): number {
    if (node?.kind === 'vent') return this.secs(this.data.phase3.naphthaPullSeconds);
    if (node?.kind === 'hardpan') return this.secs(this.data.phase3.hardpanQuarrySeconds);
    if (node?.kind === 'thicket') return this.data.phase2.sedgeMineTicks;
    return this.data.resources.mineTicks;
  }

  private nearestDropoff(unit: Entity): Entity | null {
    let best: Entity | null = this.stake && !this.stake.dead ? this.stake : null;
    let bestD = best ? Math.hypot(best.x - unit.x, best.y - unit.y) : Infinity;
    for (const entity of this.entities) {
      if (entity.dead || entity.kind !== 'cairn' || !entity.operational) continue;
      const dist = Math.hypot(entity.x - unit.x, entity.y - unit.y);
      if (dist < bestD) {
        bestD = dist;
        best = entity;
      }
    }
    return best;
  }

  private depositCargo(unit: Entity): void {
    const kind = unit.cargoKind;
    const amount = unit.cargo;
    if (kind === 'sedge') this.sedge += amount;
    else if (kind === 'naphtha') {
      this.naphtha += amount;
      this.naphthaSeen = true;
    } else if (kind === 'hardpan') {
      this.hardpan += amount;
      this.hardpanSeen = true;
    } else {
      this.sinter += amount;
      this.gained += amount;
      this.sound('env.sinter.deposit', unit.x, unit.y);
    }
    if (amount > 0) {
      unit.drops++;
      this.deliveries.push({ tick: this.tickCount, resource: kind || 'sinter', amount });
    }
  }

  /** Naphtha or Hardpan gained per minute over the rolling window. */
  incomePerMinute(resource: string): number {
    const window = this.secs(this.data.phase3.incomeWindowSeconds);
    const start = this.tickCount - window;
    let sum = 0;
    for (const drop of this.deliveries) {
      if (drop.resource === resource && drop.tick >= start) sum += drop.amount;
    }
    return sum * (60 / this.data.phase3.incomeWindowSeconds);
  }

  private nearestNode(unit: Entity, resource: string): Entity | null {
    const limit = this.data.phase3.searchTiles;
    let fresh: Entity | null = null;
    let freshD = Infinity;
    let bank: Entity | null = null;
    let bankD = Infinity;
    for (const node of this.entities) {
      if (node.dead || node.seamAmount <= 0 || node.resource !== resource) continue;
      if (node.kind === 'vent' && !this.derrickOn(node)) continue;
      const dist = Math.hypot(node.x - unit.x, node.y - unit.y);
      if (dist > limit) continue;
      if (node.banking && dist < bankD) {
        bankD = dist;
        bank = node;
      } else if (!node.banking && dist < freshD) {
        freshD = dist;
        fresh = node;
      }
    }
    return fresh ?? bank;
  }

  private emptyNode(node: Entity): void {
    node.seamAmount = 0;
    node.hp = 0;
    if (node.kind === 'hardpan') {
      this.paintFoot(node, false);
      node.kind = 'rubble';
      node.footW = 0;
      this.postFeed(`. ${this.data.strings.hardpanOut}`, 'alert.hardpan');
      return;
    }
    node.recrustLeft = this.secs(this.data.phase3.recrustSeconds);
    node.banking = false;
    const line = node.kind === 'vent' ? this.data.strings.ventDepleted : this.data.strings.seamDepleted;
    this.postFeed(`. ${line}`, node.kind === 'vent' ? 'alert.vent' : 'alert.seam');
    if (node.kind === 'seam' && !this.cairnHinted) {
      this.cairnHinted = true;
      this.postFeed(`. ${this.data.strings.cairnHint}`, 'alert.hint');
    }
  }

  private updateNodes(): void {
    const sinterRate = (this.data.phase3.recrustSinterPerMinute * this.data.phase3.recrustFraction) / 60 / this.data.sim.tickHz;
    const naphthaRate = (this.data.phase3.recrustNaphthaPerMinute * this.data.phase3.recrustFraction) / 60 / this.data.sim.tickHz;
    for (const node of this.entities) {
      if (node.dead || (node.kind !== 'seam' && node.kind !== 'vent')) continue;
      if (node.seamAmount > 0 && !node.banking) continue;
      if (node.recrustLeft > 0) {
        node.recrustLeft--;
        if (node.recrustLeft === 0) {
          node.banking = true;
          this.postFeed(`. ${this.data.strings.recrustStarted}`, 'alert.recrust');
        }
        continue;
      }
      if (!node.banking || node.seamAmount >= this.data.phase3.recrustCap) continue;
      const step = node.kind === 'vent' ? naphthaRate : sinterRate;
      node.seamAmount = Math.min(this.data.phase3.recrustCap, node.seamAmount + step);
      node.hp = node.seamAmount;
    }
    for (const derrick of this.entities) {
      if (derrick.dead || derrick.kind !== 'derrick') continue;
      if (!derrick.operational) {
        derrick.anim = 'construction';
        continue;
      }
      const vent = this.index.get(derrick.nodeId);
      const working = this.entities.some((unit) => !unit.dead && unit.seamId === derrick.nodeId && unit.job === 'mining');
      derrick.anim = vent && vent.seamAmount <= 0 ? 'idle_dry' : working ? 'working' : 'idle';
    }
  }

  private updateDeploy(): void {
    for (const unit of this.entities) {
      if (unit.dead || unit.kind !== 'mortar' || unit.deployLeft <= 0) continue;
      unit.deployLeft--;
      unit.vx = 0;
      unit.vy = 0;
      unit.hasGoal = false;
      if (unit.deployLeft > 0) continue;
      if (unit.deployState === 'deploying') unit.deployState = 'deployed';
      else if (unit.deployState === 'undeploying') {
        unit.deployState = 'mobile';
        const next = unit.orders[0];
        if (next && (next.type === 'move' || next.type === 'attackMove')) this.setGoal(unit, next.slotX ?? next.x, next.slotY ?? next.y);
      }
    }
  }

  private updateShells(): void {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const shell = this.shells[i];
      shell.left--;
      if (shell.left > 0) continue;
      this.shells.splice(i, 1);
      this.impacts.push({ x: shell.tx, y: shell.ty, until: this.tickCount + 8 });
      this.sound('weapon.mortar.impact', shell.tx, shell.ty);
      this.splash(shell.tx, shell.ty, shell.damage, shell.bonus);
    }
  }

  /** Shells hurt enemies only. Friends inside the blast are left alone. */
  private splash(x: number, y: number, damage: number, structureBonus: number): void {
    const far = this.data.phase3.splashFarTiles;
    for (const enemy of this.entities) {
      if (enemy.dead || enemy.team !== 'bug') continue;
      const dist = Math.hypot(enemy.x - x, enemy.y - y);
      if (dist > far + enemy.radius) continue;
      let scale = this.data.phase3.splashFar;
      if (dist <= this.data.phase3.splashNearTiles) scale = this.data.phase3.splashNear;
      else if (dist <= this.data.phase3.splashMidTiles) scale = this.data.phase3.splashMid;
      const bonus = enemy.armorType === 'Structure' ? structureBonus : 0;
      enemy.hp -= resolveHit(
        { damage: (damage + bonus) * scale, weapon: 'blast', bonusLight: 0, bonusStructure: 0 },
        { armor: enemy.armor, armorType: enemy.armorType },
      );
      if (enemy.hp <= 0) this.kill(enemy);
      this.events.push({ kind: 'shot', id: 'splash', x: enemy.x, y: enemy.y, text: String(enemy.id), fx: x, fy: y, tx: enemy.x, ty: enemy.y });
    }
  }

  private mortarTarget(unit: Entity): Entity | null {
    let best: Entity | null = null;
    let bestNear = -1;
    let bestDist = Infinity;
    const cluster = this.data.phase3.clusterTiles;
    for (const enemy of this.entities) {
      if (enemy.dead || enemy.team !== 'bug') continue;
      if (!this.sees(unit, enemy)) continue;
      const dist = Math.hypot(enemy.x - unit.x, enemy.y - unit.y);
      if (dist < unit.minRange) continue;
      if (!inWeaponRange(unit.x, unit.y, unit.radius, enemy.x, enemy.y, enemy.radius, unit.range)) continue;
      let near = 0;
      for (const other of this.entities) {
        if (other.dead || other.team !== 'bug') continue;
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= cluster) near++;
      }
      const closer = near === bestNear && dist < bestDist;
      if (near > bestNear || closer) {
        bestNear = near;
        bestDist = dist;
        best = enemy;
      }
    }
    unit.cluster = best ? bestNear : 0;
    return best;
  }

  private updateLamps(): void {
    for (const lamp of this.entities) {
      if (lamp.dead || lamp.kind !== 'lamp') continue;
      lamp.lifeLeft--;
      if (lamp.lifeLeft <= 0) this.kill(lamp);
    }
  }

  private highCovered(tx: number, ty: number): boolean {
    const cx = tx + 0.5;
    const cy = ty + 0.5;
    for (const unit of this.entities) {
      if (unit.dead || unit.team !== 'player' || unit.sight <= 0) continue;
      if (this.elevationAt(unit.x, unit.y) <= 0 && unit.kind !== 'lamp') continue;
      if (Math.hypot(unit.x - cx, unit.y - cy) <= unit.sight) return true;
    }
    return false;
  }

  private beginChannel(unit: Entity, state: string): void {
    unit.deployState = state;
    unit.deployLeft = this.data.units.mortar.deployTicks ?? 1;
    unit.windup = 0;
    unit.cooldown = 0;
    unit.hasGoal = false;
    unit.vx = 0;
    unit.vy = 0;
    this.sound('weapon.mortar.deploy', unit.x, unit.y);
  }

  private orderDeploy(ids: number[]): void {
    for (const id of ids) {
      const unit = this.index.get(id);
      if (!unit || unit.dead || unit.kind !== 'mortar') continue;
      const order: Order = { type: 'deploy', x: unit.x, y: unit.y, targetId: 0, seamId: 0, queue: unit.orders.length > 0 };
      this.applyOrder([id], order);
    }
  }

  private plantLamp(id: number, x: number, y: number): void {
    const sighter = this.index.get(id);
    if (!sighter || sighter.dead || sighter.kind !== 'sighter') return;
    const def = this.data.units.lamp;
    if (Math.hypot(x - sighter.x, y - sighter.y) > this.data.phase3.lampPlantTiles) return;
    const alive = this.entities.filter((entity) => !entity.dead && entity.kind === 'lamp').length;
    if (alive >= this.data.phase3.lampMax) {
      this.say(this.data.strings.lampsFull);
      return;
    }
    const cost = def.costS ?? 0;
    if (this.sinter < cost) {
      this.say(this.data.strings.notEnoughSinter);
      return;
    }
    this.sinter -= cost;
    const lamp = this.spawnUnit('lamp', 'player', x, y, false);
    lamp.structure = true;
    lamp.attacks = false;
    lamp.ignoreCollision = true;
    lamp.lifeLeft = this.secs(this.data.phase3.lampSeconds);
    lamp.sprite = '';
    this.sound('unit.sighter.lamp', x, y);
  }

  private lockAllGates(): void {
    const gates = this.entities.filter((entity) => !entity.dead && entity.kind === 'gate' && entity.operational);
    if (gates.length === 0) return;
    const lock = gates.some((gate) => !gate.gateLocked);
    for (const gate of gates) gate.gateLocked = lock;
    this.sound('ui.gate.lock_all', gates[0].x, gates[0].y);
  }

  private repathFrom(id: number): void {
    for (const unit of this.entities) {
      if (unit.dead || unit.dropId !== id) continue;
      const drop = this.nearestDropoff(unit);
      if (!drop) continue;
      unit.dropId = drop.id;
      if (unit.job === 'toStake' || unit.job === 'dropping') {
        const spot = this.contact(unit.x, unit.y, drop, unit.radius, this.data.resources.standOff);
        this.setGoal(unit, spot.x, spot.y);
      }
    }
  }

  private cairnHit(cairn: Entity): void {
    const last = this.cairnAlarm.get(cairn.id) ?? -9999;
    if (this.tickCount - last < this.secs(10)) return;
    this.cairnAlarm.set(cairn.id, this.tickCount);
    this.postFeed(`! ${this.data.strings.cairnAttack}`, 'alert.cairn');
    this.lastAlertX = cairn.x;
    this.lastAlertY = cairn.y;
    this.hasAlert = true;
  }

  private postFeed(text: string, id: string): void {
    this.feed.push({ text, id });
    if (this.feed.length > 12) this.feed.shift();
  }

  /** Digging, sinking, spikes, camps, pearls, and research. Runs after movement. */
  private stepLive(): void {
    const rules = this.data.phase3b;
    const hz = this.data.sim.tickHz;
    for (const trench of this.entities) {
      if (trench.dead || trench.kind !== 'trench') continue;
      if (trench.trenchState === 'digging' || trench.trenchState === 'redig') {
        trench.trenchLeft -= 1;
        if (trench.trenchLeft <= 0) {
          trench.trenchFill = 0;
          trench.trenchState = trench.trenchSpikes ? 'spiked' : 'empty';
          this.paintTrench(trench);
          this.sound('env.trench.dig', trench.x, trench.y);
        }
        continue;
      }
      if (trench.trenchState === 'spiking') {
        trench.trenchLeft -= 1;
        if (trench.trenchLeft <= 0) {
          trench.trenchState = 'spiked';
          trench.trenchSpikes = true;
          this.paintTrench(trench);
          this.sound('env.trench.spike', trench.x, trench.y);
        }
        continue;
      }
      const open = trench.trenchState === 'empty' || trench.trenchState === 'filling' || trench.trenchState === 'spikedFill';
      if (open) this.sinkInto(trench);
      if (trench.trenchState === 'spiked') this.spikeDamage(trench);
      const burn = this.pitchOn(trench);
      if (burn > 0 && trench.trenchFill > 0 && trench.trenchState !== 'packed') {
        trench.trenchFill = Math.max(0, trench.trenchFill - burn / hz);
        if (trench.trenchFill <= 0 && trench.trenchState === 'filling') trench.trenchState = 'empty';
        if (trench.trenchFill <= 0 && trench.trenchState === 'spikedFill') trench.trenchState = 'spiked';
        this.paintTrench(trench);
      }
    }
    for (const unit of this.entities) {
      if (unit.shredUntil > 0 && this.tickCount >= unit.shredUntil) {
        unit.armor = unit.baseArmor;
        unit.shredUntil = 0;
      }
    }
    for (const camp of this.entities) {
      if (camp.dead || camp.kind !== 'granuloma') continue;
      if (!camp.cracked && camp.campRing === 3 && !this.regenBlocked(camp)) {
        camp.hp = Math.min(camp.maxHp, camp.hp + rules.camps.r3.regenPerSecond / hz);
      }
      if (!camp.cracked && camp.hp < camp.maxHp) this.alertCamp(camp);
      if (!camp.cracked && camp.hp <= 0) this.crackCamp(camp);
    }
    this.bankPearls();
    if (this.research && this.research.left > 0) {
      this.research.left -= 1;
      if (this.research.left <= 0) this.finishResearch();
    }
  }

  private paintTrench(trench: Entity): void {
    const at = idx(trench.tileX, trench.tileY, this.width);
    const friend = this.data.phase3b.trench.friendCost;
    const packed = trench.trenchState === 'packed';
    const spiked = trench.trenchState === 'spiked';
    this.moveCost[at] = friend;
    this.enemyCost[at] = packed ? this.data.phase3b.trench.packedCost : spiked ? this.data.phase3b.trench.enemyCostSpiked : this.data.phase3b.trench.enemyCostEmpty;
    this.plugCost[at] = packed ? this.data.phase3b.trench.packedCost : this.data.phase3b.trench.plugCost;
    this.gridVersion++;
  }

  private sinkInto(trench: Entity): void {
    for (const unit of this.entities) {
      if (unit.dead || unit.team !== 'bug' || unit.structure) continue;
      if (Math.floor(unit.x) !== trench.tileX || Math.floor(unit.y) !== trench.tileY) continue;
      const mass = unit.mass || this.data.phase3b.mass[unit.kind as keyof typeof this.data.phase3b.mass] || 1;
      this.pourMass(trench, mass);
      this.sink(unit);
      this.sound('env.trench.sink', trench.x, trench.y);
      return;
    }
  }

  private pourMass(trench: Entity, mass: number): void {
    let left = mass;
    const line = this.entities.filter((entity) => entity.kind === 'trench' && entity.trenchLine === trench.trenchLine && entity.trenchState !== 'packed' && entity.trenchState !== 'digging' && entity.trenchState !== 'spiking');
    line.sort((a, b) => Math.hypot(a.x - trench.x, a.y - trench.y) - Math.hypot(b.x - trench.x, b.y - trench.y));
    for (const segment of line) {
      if (left <= 0) break;
      const room = segment.trenchCap - segment.trenchFill;
      const take = Math.min(room, left);
      segment.trenchFill += take;
      left -= take;
      if (segment.trenchState === 'empty') segment.trenchState = 'filling';
      if (segment.trenchState === 'spiked') segment.trenchState = 'spikedFill';
      if (segment.trenchFill >= segment.trenchCap - 0.001) {
        segment.trenchFill = segment.trenchCap;
        segment.trenchState = 'packed';
        this.sound('env.trench.packed', segment.x, segment.y);
      }
      this.paintTrench(segment);
    }
  }

  private spikeDamage(trench: Entity): void {
    if (this.tickCount % this.data.phase3b.trench.spikeEveryTicks !== 0) return;
    for (const unit of this.entities) {
      if (unit.dead || unit.team !== 'bug' || unit.structure) continue;
      if (Math.floor(unit.x) !== trench.tileX || Math.floor(unit.y) !== trench.tileY) continue;
      unit.hp -= resolveHit({ damage: this.data.phase3b.trench.spikeDamage, weapon: 'spike', bonusLight: 0, bonusStructure: 0 }, unit);
      if (unit.hp <= 0) this.kill(unit);
    }
  }

  private pitchOn(trench: Entity): number {
    let best = 0;
    for (const pool of this.pools) {
      if (pool.ticks <= 0) continue;
      if (Math.hypot(pool.x - trench.x, pool.y - trench.y) > pool.r) continue;
      const rate = pool.cauter ? this.data.phase3b.trench.cauterMassPerSecond : this.data.phase3b.trench.pitchMassPerSecond;
      best = Math.max(best, rate);
    }
    return best;
  }

  private regenBlocked(camp: Entity): boolean {
    return this.pools.some((pool) => pool.ticks > 0 && pool.cauter && Math.hypot(pool.x - camp.x, pool.y - camp.y) <= pool.r);
  }

  private alertCamp(camp: Entity): void {
    const until = this.tickCount + this.secs(this.data.phase3b.camps.alarmSeconds);
    for (const guard of this.entities) {
      if (guard.dead || guard.campId !== camp.id) continue;
      guard.alarmUntil = Math.max(guard.alarmUntil, until);
    }
  }

  private crackCamp(camp: Entity): void {
    camp.cracked = true;
    camp.hp = 1;
    camp.ignoreCollision = true;
    camp.regrowIn = camp.campRing === 1 ? this.data.phase3b.camps.r1.regrowWaves : camp.campRing === 2 ? this.data.phase3b.camps.r2.regrowWaves : this.data.phase3b.camps.r3.regrowWaves;
    const spec = camp.campRing === 1 ? this.data.phase3b.camps.r1 : camp.campRing === 2 ? this.data.phase3b.camps.r2 : this.data.phase3b.camps.r3;
    this.sinter += 'rewardS' in spec ? spec.rewardS : 0;
    if ('rewardN' in spec) this.naphtha += spec.rewardN;
    if (camp.campRing === 1 && this.rng() < this.data.phase3b.camps.r1.pearlChance) this.dropPearl(camp, 'common');
    if (camp.campRing === 2) this.dropPearl(camp, 'common');
    if (camp.campRing === 3) {
      this.dropPearl(camp, 'mother');
      this.dropPearl(camp, 'common');
      this.dropPearl(camp, 'common');
    }
    const add = camp.campRing === 2 ? this.data.phase3b.inflammation.r2 : camp.campRing === 3 ? this.data.phase3b.inflammation.r3 : 0;
    const waves = camp.campRing === 2 ? this.data.phase3b.inflammation.r2Waves : camp.campRing === 3 ? this.data.phase3b.inflammation.r3Waves : 0;
    this.inflammation = Math.min(this.data.phase3b.inflammation.cap, this.inflammation + add);
    this.inflamWaves = Math.max(this.inflamWaves, waves);
    this.grid[idx(camp.tileX, camp.tileY, this.width)] = 0;
    this.postFeed(camp.campRing === 3 ? '* Granuloma cracked: mother-pearl freed' : '* Granuloma cracked: Pearls freed', 'ui.confirm');
  }

  private dropPearl(camp: Entity, kind: 'common' | 'mother'): void {
    const pearl = this.makeEntity('pearl', 'neutral', camp.x, camp.y);
    pearl.pearlKind = kind;
    pearl.pearlHome = camp.id;
    pearl.radius = this.data.phase3b.pearls.clickRadius;
    pearl.sprite = kind === 'mother' ? 'pearl_mother' : 'pearl_common';
    pearl.name = kind === 'mother' ? 'Mother-pearl' : 'Pearl';
    pearl.ignoreCollision = true;
    pearl.attacks = false;
    pearl.hp = 1;
    pearl.maxHp = 1;
    this.entities.push(pearl);
    this.index.set(pearl.id, pearl);
    this.pearlGround++;
  }

  private bankPearls(): void {
    const reach = this.data.phase3b.pearls.bankTiles;
    for (const pearl of this.entities) {
      if (pearl.dead || pearl.kind !== 'pearl' || pearl.carrying) continue;
      if (pearl.pearlLeft > 0) {
        pearl.pearlLeft -= 1;
        if (pearl.pearlLeft <= 0) {
          pearl.dead = true;
          this.pearlGround = Math.max(0, this.pearlGround - 1);
          this.pearlReturned++;
        }
      }
      if (pearl.pearlKind !== 'common') continue;
      for (const unit of this.entities) {
        if (unit.dead || unit.team !== 'player' || unit.structure) continue;
        if (Math.hypot(unit.x - pearl.x, unit.y - pearl.y) > reach) continue;
        pearl.dead = true;
        this.pearlGround = Math.max(0, this.pearlGround - 1);
        this.pearls++;
        this.pearlBanked++;
        this.postFeed('+1', 'ui.confirm');
        break;
      }
    }
  }

  private finishResearch(): void {
    const job = this.research;
    if (!job) return;
    if (job.id.startsWith('drill-')) {
      this.drillLevel = Number(job.id.slice(6));
      this.applyDrills();
    } else {
      this.learned.add(job.id);
      this.applySchema(job.id);
    }
    this.research = null;
    this.postFeed('. Research complete', 'ui.confirm');
  }

  private sink(unit: Entity): void {
    if (unit.dead) return;
    unit.dead = true;
    unit.hp = 0;
    unit.deathTick = this.tickCount;
    unit.anim = 'idle';
    unit.hasGoal = false;
    unit.ignoreCollision = true;
    if (unit.campId === 0) this.waveSunk++;
    this.sunk++;
  }

  private tooClose(tileX: number, tileY: number): boolean {
    const limit = this.data.phase3b.noBuildTiles;
    for (const site of this.entities) {
      if (site.dead && site.kind !== 'granuloma') continue;
      if (site.kind !== 'granuloma' && site.kind !== 'welt') continue;
      if (Math.hypot(tileX + 0.5 - site.x, tileY + 0.5 - site.y) < limit) return true;
    }
    return false;
  }

  private bossWeltSpots(): { x: number; y: number }[] {
    const names = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'];
    return this.welts.filter((_, index) => this.bossWeltIds.includes(names[index]));
  }

  /** A barrier on the route, then any structure, then a unit. Never a trench. */
  private etcherTarget(u: Entity): Entity | null {
    let barrier: Entity | null = null;
    let structure: Entity | null = null;
    let unit: Entity | null = null;
    let barrierD = u.range;
    let structureD = u.range;
    let unitD = u.range;
    for (const other of this.entities) {
      if (other.dead || other.team !== 'player' || other.kind === 'trench') continue;
      const dist = Math.hypot(other.x - u.x, other.y - u.y);
      const wall = other.kind === 'wattle' || other.kind === 'ashlar' || other.kind === 'gate';
      if (wall && dist <= barrierD) {
        barrierD = dist;
        barrier = other;
      } else if (other.structure && dist <= structureD) {
        structureD = dist;
        structure = other;
      } else if (!other.structure && dist <= unitD) {
        unitD = dist;
        unit = other;
      }
    }
    const pick = barrier ?? structure ?? unit;
    if (pick) u.targetId = pick.id;
    return pick;
  }

  /** Walk into the nearest unfilled trench within 15 tiles. Otherwise block the choke. */
  private seekTrench(u: Entity): void {
    let best: Entity | null = null;
    let bestD = this.data.phase3b.plug.seekTiles;
    for (const trench of this.entities) {
      if (trench.dead || trench.kind !== 'trench') continue;
      if (trench.trenchState === 'packed' || trench.trenchState === 'digging' || trench.trenchState === 'spiking') continue;
      const dist = Math.hypot(trench.x - u.x, trench.y - u.y);
      if (dist < bestD) {
        bestD = dist;
        best = trench;
      }
    }
    if (!best) {
      if (this.stake) this.setGoal(u, this.stake.x, this.stake.y);
      return;
    }
    this.setGoal(u, best.x, best.y);
  }

  private refaceAshlar(wall: Entity): void {
    const spec = this.data.phase3b.ashlar;
    if (this.sinter < spec.costS || this.hardpan < spec.costH) {
      this.say(this.hardpan < spec.costH ? 'Not enough Hardpan' : this.data.strings.notEnoughSinter);
      return;
    }
    this.sinter -= spec.costS;
    this.hardpan -= spec.costH;
    wall.costS += spec.costS;
    wall.costH += spec.costH;
    wall.constructLeft = this.secs(spec.refaceSeconds);
    wall.constructTotal = wall.constructLeft;
    wall.maxHp = spec.hp;
    wall.hp = spec.hp;
    wall.armor = spec.armor;
    wall.baseArmor = spec.armor;
    if (wall.kind === 'gate') wall.sprite = 'gate_ashlar_u';
    else {
      wall.kind = 'ashlar';
      wall.name = 'Ashlar';
      wall.sprite = 'ashlar';
    }
    this.sound('env.ashlar.place', wall.x, wall.y);
  }

  private growWall(wall: Entity, scale: number): void {
    const fraction = wall.maxHp > 0 ? wall.hp / wall.maxHp : 1;
    wall.maxHp *= scale;
    wall.hp = wall.maxHp * fraction;
  }

  private applyDrills(): void {
    const bonus = this.data.phase3b.research.armorBonus * this.drillLevel;
    for (const unit of this.entities) {
      if (unit.dead) continue;
      if (unit.kind === 'rigger' || unit.kind === 'gaff' || unit.kind === 'carbine' || unit.kind === 'sighter' || unit.kind === 'mortar') {
        unit.baseArmor = (this.data.units[unit.kind]?.armor ?? unit.baseArmor) + bonus;
        if (!unit.braced) unit.armor = unit.baseArmor;
      }
    }
  }

  private applySchema(id: string): void {
    if (id === 'buttress') {
      for (const wall of this.entities) if (!wall.dead && wall.kind === 'ashlar') this.growWall(wall, this.data.phase3b.ashlar.buttressHp);
    }
    if (id === 'withy') {
      for (const wall of this.entities) {
        if (wall.dead) continue;
        if (wall.kind === 'wattle' || (wall.kind === 'gate' && wall.sprite.startsWith('gate') && !wall.sprite.includes('ashlar'))) this.growWall(wall, 1.5);
      }
    }
  }

  private beginT2(sconce: Entity | undefined, path: string): void {
    const spec = this.data.phase3b.t2;
    if (!sconce || sconce.dead || sconce.kind !== 'sconce' || !sconce.operational || sconce.upgradeTo) {
      this.sound('ui.error', sconce?.x ?? 0, sconce?.y ?? 0);
      return;
    }
    const from = path === 'chain' ? 'hail' : path === 'transit' ? 'lens' : 'pitch';
    if (sconce.pathName !== from) return;
    if (!this.learned.has(path)) {
      this.notice = `Requires ${path[0].toUpperCase()}${path.slice(1)} Schema`;
      return;
    }
    const costN = spec.costN[path as keyof typeof spec.costN];
    if (this.sinter < spec.costS) {
      this.say(this.data.strings.notEnoughSinter);
      return;
    }
    if (this.naphtha < costN) {
      this.say(this.data.strings.notEnoughNaphtha);
      return;
    }
    if (this.pearls < spec.pearls) {
      this.notice = 'Not enough Pearls';
      return;
    }
    this.sinter -= spec.costS;
    this.naphtha -= costN;
    this.pearls -= spec.pearls;
    this.pearlSpent += spec.pearls;
    sconce.upgradeTo = path;
    sconce.upgradeLeft = this.secs(spec.seconds);
    sconce.costS += spec.costS;
    sconce.costN += costN;
  }

  private finishT2(sconce: Entity): void {
    const path = sconce.upgradeTo;
    const spec = this.data.phase3b.t2;
    sconce.pathName = path;
    sconce.upgradeTo = '';
    if (path === 'chain') {
      sconce.maxHp = spec.chain.hp;
      sconce.hp = spec.chain.hp;
      sconce.damage = spec.chain.damage;
      sconce.bonusLight = spec.chain.bonusLight;
      sconce.range = spec.chain.range;
      sconce.name = 'Chain Sconce';
    } else if (path === 'transit') {
      sconce.maxHp = spec.transit.hp;
      sconce.hp = spec.transit.hp;
      sconce.damage = spec.transit.dpsStart;
      sconce.beamTo = spec.transit.dpsEnd;
      sconce.beamTicks = spec.transit.rampTicks;
      sconce.range = spec.transit.range;
      sconce.weapon = 'beam';
      sconce.name = 'Transit Sconce';
    } else if (path === 'cauter') {
      sconce.maxHp = spec.cauter.hp;
      sconce.hp = spec.cauter.hp;
      sconce.damage = spec.cauter.damage;
      sconce.poolRadius = spec.cauter.poolRadius;
      sconce.poolDps = spec.cauter.poolDps;
      sconce.poolTicks = this.secs(spec.cauter.poolSeconds);
      sconce.poolSlow = spec.cauter.slow;
      sconce.naphthaPerShot = spec.cauter.naphtha;
      sconce.range = spec.cauter.range;
      sconce.weapon = 'fire';
      sconce.name = 'Cauter Sconce';
    }
  }

  /** Cracked camps count down between waves, and pause while Charter is within 12 tiles. */
  private tickCamps(): void {
    const limit = this.data.phase3b.camps.pauseTiles;
    for (const camp of this.entities) {
      if (camp.kind !== 'granuloma' || !camp.cracked || camp.regrowIn <= 0) continue;
      const near = this.entities.some((entity) => !entity.dead && entity.team === 'player' && Math.hypot(entity.x - camp.x, entity.y - camp.y) < limit);
      if (near) continue;
      camp.regrowIn -= 1;
      if (camp.regrowIn > 0) continue;
      camp.cracked = false;
      camp.hp = camp.maxHp;
      camp.dead = false;
      for (const pearl of this.entities) {
        if (pearl.kind === 'pearl' && pearl.pearlHome === camp.id && !pearl.dead && !pearl.carrying) {
          pearl.dead = true;
          this.pearlGround = Math.max(0, this.pearlGround - 1);
          this.pearlReturned++;
        }
      }
    }
  }

  private spillPearl(unit: Entity): void {
    unit.carrying = '';
    const pearl = this.makeEntity('pearl', 'neutral', unit.x, unit.y);
    pearl.pearlKind = 'mother';
    pearl.pearlLeft = this.secs(this.data.phase3b.pearls.returnSeconds);
    pearl.sprite = 'pearl_mother';
    pearl.name = 'Mother-pearl';
    pearl.ignoreCollision = true;
    pearl.attacks = false;
    pearl.hp = 1;
    pearl.maxHp = 1;
    this.entities.push(pearl);
    this.index.set(pearl.id, pearl);
    this.pearlCarried = Math.max(0, this.pearlCarried - 1);
    this.pearlGround++;
    this.postFeed('! Mother-pearl dropped', 'ui.error');
  }

  /** Pick up a mother-pearl. Commons bank themselves. */
  pickupPearl(unitId: number): string {
    const unit = this.index.get(unitId);
    if (!unit || unit.dead) return '';
    if (unit.kind !== 'rigger' && unit.kind !== 'gaff' && unit.kind !== 'carbine') return 'Only Riggers, Gaffs and Carbines can carry';
    if (unit.cargo > 0) return 'Return cargo first';
    let pearl: Entity | null = null;
    for (const item of this.entities) {
      if (item.dead || item.kind !== 'pearl' || item.pearlKind !== 'mother' || item.carrying) continue;
      if (Math.hypot(item.x - unit.x, item.y - unit.y) <= this.data.phase3b.pearls.bankTiles) pearl = item;
    }
    if (!pearl) return '';
    pearl.carrying = String(unit.id);
    pearl.pearlLeft = 0;
    unit.carrying = 'mother';
    unit.attacks = false;
    this.pearlGround = Math.max(0, this.pearlGround - 1);
    this.pearlCarried++;
    this.postFeed('* Carry the mother-pearl to the Stake or Ledger', 'ui.confirm');
    return '';
  }

  dropCarried(unitId: number): void {
    const unit = this.index.get(unitId);
    if (!unit || unit.carrying !== 'mother') return;
    for (const pearl of this.entities) {
      if (pearl.kind === 'pearl' && pearl.carrying === String(unit.id)) pearl.dead = true;
    }
    this.spillPearl(unit);
  }

  deliverPearl(unitId: number, buildingId: number): void {
    const unit = this.index.get(unitId);
    const building = this.index.get(buildingId);
    if (!unit || unit.carrying !== 'mother' || !building) return;
    if (building.kind !== 'stake' && building.kind !== 'ledger') return;
    if (Math.hypot(unit.x - building.x, unit.y - building.y) > 1.5) return;
    for (const pearl of this.entities) {
      if (pearl.kind === 'pearl' && pearl.carrying === String(unit.id)) pearl.dead = true;
    }
    unit.carrying = '';
    unit.attacks = unit.kind !== 'rigger' ? true : unit.attacks;
    this.pearlCarried = Math.max(0, this.pearlCarried - 1);
    this.mothers++;
    this.pearlBanked++;
    this.postFeed('+1 mother-pearl banked', 'ui.confirm');
  }

  redigTrench(id: number): void {
    const trench = this.index.get(id);
    if (!trench || trench.kind !== 'trench') return;
    if (trench.trenchState !== 'packed') {
      this.notice = 'Packed only';
      this.sound('ui.error', trench.x, trench.y);
      return;
    }
    for (const enemy of this.entities) {
      if (enemy.dead || enemy.team !== 'bug' || enemy.structure) continue;
      if (Math.hypot(enemy.x - trench.x, enemy.y - trench.y) <= this.data.phase3b.trench.enemyNearTiles) {
        this.notice = 'Enemy within 10 tiles';
        this.sound('ui.error', trench.x, trench.y);
        return;
      }
    }
    const spec = trench.trenchTier === 'deep' ? this.data.phase3b.trench.deep : this.data.phase3b.trench.shallow;
    if (this.sinter < spec.redigCostS) {
      this.say(this.data.strings.notEnoughSinter);
      return;
    }
    this.sinter -= spec.redigCostS;
    trench.trenchState = 'redig';
    trench.trenchLeft = this.secs(spec.redigSeconds);
  }

  spikeTrench(id: number): void {
    const trench = this.index.get(id);
    if (!trench || trench.kind !== 'trench') return;
    if (trench.trenchState !== 'empty') {
      this.notice = 'Empty dug Trench only';
      this.sound('ui.error', trench.x, trench.y);
      return;
    }
    const spec = trench.trenchTier === 'deep' ? this.data.phase3b.trench.deep : this.data.phase3b.trench.shallow;
    if (this.sinter < spec.spikeCostS) {
      this.say(this.data.strings.notEnoughSinter);
      return;
    }
    this.sinter -= spec.spikeCostS;
    trench.trenchState = 'spiking';
    trench.trenchLeft = this.secs(spec.spikeSeconds);
  }

  /** Pull one non-massive enemy up to 5 tiles. Walls and fog still block the line. */
  hookEnemy(id: number): void {
    const gaff = this.index.get(id);
    if (!gaff || gaff.dead || gaff.kind !== 'gaff' || !this.learned.has('hook')) {
      this.notice = 'Requires Hook';
      return;
    }
    let best: Entity | null = null;
    let bestD = this.data.phase3b.abilities.hookRange;
    for (const enemy of this.entities) {
      if (enemy.dead || enemy.team !== 'bug' || enemy.structure || enemy.radius > 0.5) continue;
      const dist = Math.hypot(enemy.x - gaff.x, enemy.y - gaff.y);
      if (dist < bestD) {
        bestD = dist;
        best = enemy;
      }
    }
    if (!best) return;
    const dx = gaff.x - best.x;
    const dy = gaff.y - best.y;
    const len = Math.hypot(dx, dy) || 1;
    const step = Math.min(len, this.data.phase3b.abilities.hookRange);
    best.x += (dx / len) * step;
    best.y += (dy / len) * step;
  }

  starShell(id: number): void {
    const mortar = this.index.get(id);
    if (!mortar || mortar.dead || !this.learned.has('starshell')) {
      this.notice = 'Requires Star Shell';
      return;
    }
    const spec = this.data.phase3b.abilities;
    this.flares.push({ x: mortar.x, y: mortar.y, radius: spec.starRadius, until: this.tickCount + this.secs(spec.starSeconds) });
  }

  /** Stamp one tile as an unfilled trench so enemies pay more to cross it. */
  markTrench(x: number, y: number): void {
    if (!inBounds(x, y, this.width, this.height)) return;
    const at = idx(x, y, this.width);
    this.moveCost[at] = this.data.phase3.pathTrenchFriend;
    this.enemyCost[at] = this.data.phase3.pathTrenchEnemy;
    this.gridVersion++;
  }

  /** Half the Burr bounty. Zero when the Burr has none. */
  frayBounty(): number {
    return (this.data.units.burr.bounty ?? 0) / 2;
  }

  /** Stake first, then each finished Cairn. Backspace walks this list. */
  bases(): Entity[] {
    const list: Entity[] = [];
    if (this.stake && !this.stake.dead) list.push(this.stake);
    for (const entity of this.entities) {
      if (!entity.dead && entity.kind === 'cairn' && entity.operational) list.push(entity);
    }
    return list;
  }

  nextBase(): Entity | null {
    const list = this.bases();
    if (list.length === 0) return null;
    this.baseCursor = (this.baseCursor + 1) % list.length;
    return list[this.baseCursor];
  }

  issueDeploy(ids: number[]): void {
    this.pending.push({ kind: 'deploy', ids: ids.slice() });
  }

  issueLamp(id: number, x: number, y: number): void {
    this.pending.push({ kind: 'lamp', id, x, y });
  }

  issueLockAll(): void {
    this.pending.push({ kind: 'lock-all' });
  }

  /** Derricks with at least one Rigger pulling, for the pump loop. */
  pumpingDerricks(): Entity[] {
    return this.entities.filter((entity) => {
      if (entity.dead || entity.kind !== 'derrick' || !entity.operational) return false;
      return this.entities.some((unit) => !unit.dead && unit.kind === 'rigger' && unit.seamId === entity.nodeId && unit.job === 'mining');
    }).slice(0, 2);
  }

  private sound(id: string, x: number, y: number): void {
    this.events.push({ kind: 'sound', id, x, y, text: '', fx: x, fy: y, tx: 0, ty: 0 });
  }
}

function approach(vx: number, vy: number, dx: number, dy: number, maxDelta: number): { x: number; y: number } {
  const ex = dx - vx;
  const ey = dy - vy;
  const len = Math.hypot(ex, ey);
  if (len <= maxDelta || len === 0) return { x: dx, y: dy };
  const scale = maxDelta / len;
  return { x: vx + ex * scale, y: vy + ey * scale };
}

export function screenAngle(vx: number, vy: number): number {
  return Math.atan2((vx + vy) * 0.5, vx - vy);
}

function turnTo(current: number, desired: number, maxStep: number): number {
  let diff = desired - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return desired;
  return current + Math.sign(diff) * maxStep;
}

export function hashState(world: World): string {
  let h = 2166136261;
  const mix = (n: number) => {
    h ^= n | 0;
    h = Math.imul(h, 16777619);
  };
  mix(world.tickCount);
  mix(Math.round(world.sinter));
  mix(world.burrsKilled);
  mix(world.nextPack);
  mix(world.production.length);
  for (const item of world.production) mix(item.remaining);
  for (const e of world.entities) {
    mix(e.id);
    mix(e.kind.charCodeAt(0));
    mix(Math.round(e.x * 1000));
    mix(Math.round(e.y * 1000));
    mix(Math.round(e.hp * 10));
    mix(e.cargo);
    mix(e.seamAmount);
    mix(e.dead ? 1 : 0);
    mix(e.job.charCodeAt(0));
  }
  return (h >>> 0).toString(16);
}
