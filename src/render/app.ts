// The playable page: mouse, keys, drawing, and the frame loop.
import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { AudioBus } from '../audio/audio';
import { cardCommandIds, formatChord, hotkeyLabel, isReserved, loadSession, matchCommands, readScheme } from '../input/bindings';
import { CODE_ENTER, CODE_ESCAPE, CODE_NUMPAD_ENTER, normalizeKey, wheelDelta, type NormalizedKey } from '../input/normalize';
import { attackClickAction, rightClickAction } from '../input/orders';
import { clearedIfEmpty } from '../input/selection';
import mapAText from '../data/maps/map_A_v2.txt?raw';
import { loadGameData, type GameData } from '../sim/data';
import { type Chord } from '../sim/keylint';
import { findPath } from '../sim/pathfind';
import { type Entity, type Order, World } from '../sim/world';
import { Camera } from './camera';
import { attackTime, hexColor, lungePixels, tintMix } from './fightFx';
import { ellipseRadii, mapIsoBounds, worldToIso } from './iso';
import { SpriteLibrary } from './sprites';

interface Marker { x: number; y: number; at: number; color: number }
interface Bill {
  s: number;
  d: number;
  n: number;
  time: number;
  supply: number;
  grants: number;
  requires: string;
  blurb: string;
}
interface Ping { x: number; y: number; at: number }
interface Rect { x: number; y: number; w: number; h: number; id: string; command?: string }

const GROUP_HINT = 'lantern-line-hint';

export async function startGame(root: HTMLElement): Promise<void> {
  const params = new URLSearchParams(location.search);
  const base = loadGameData();
  const session = loadSession(base);
  const game = new Game(root, session.data, session.errors, readBoot(params, base.view.match1080pView));
  await game.init();
}

interface Boot {
  seed: number;
  dummies: number;
  bench: number;
  match1080: boolean;
  wave: number;
  bank: number | null;
  naphtha: number | null;
  calm: number;
  test: boolean;
  map: '3a' | 'A';
  etcher: boolean;
  plug: boolean;
}

interface Burst {
  id: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  at: number;
  tint: number;
  rank: number;
}

class Game {
  private readonly app = new Application();
  private readonly worldLayer = new Container();
  private readonly paneMask = new Graphics();
  private readonly overlay = new Graphics();
  private readonly hud = new Container();
  private readonly ground = new Sprite();
  private readonly fogSprite = new Sprite();
  private readonly unitLayer = new Container();
  private readonly sprites = new Map<number, Sprite>();
  private library!: SpriteLibrary;
  private world: World;
  private readonly camera: Camera;
  private readonly audio: AudioBus;
  private worker: Worker | null = null;
  private gridVersion = -1;
  private readonly paths: { id: number; path: { x: number; y: number }[] }[] = [];
  private useWorker = true;

  private selected: number[] = [];
  private activeKind: Entity['kind'] | null = null;
  private readonly groups: number[][] = Array.from({ length: 10 }, () => []);
  private targeting: 'move' | 'attack' | 'gather' | 'patrol' | 'rally' | 'flare' | 'repair' | 'wattle' | 'build' | 'lamp' | null = null;
  private economy = false;
  private buildId = '';
  /** First corner of a Wattle line. The second click places it. */
  private wattleFrom: { x: number; y: number } | null = null;
  /** First Demolish press. A second press before this time removes the building. */
  private demolishArm: { id: number; until: number } | null = null;
  /** Draw the click rectangles. Toggled from the F10 menu. */
  private showClicks = false;
  private readonly flashes = new Map<number, number>();
  private ghost: Sprite | null = null;
  private ghostNote: Text | null = null;
  private wattleNote: Text | null = null;
  /** The Rigger build list is open. Escape closes it and does not clear the selection. */
  private buildMenu = false;
  private lineBuild = 'wattle';
  private nest = '';
  private schemaArm: { id: string; until: number } | null = null;
  private victorySealed = false;
  private uiScale = readUiScale();
  private pressedCommand = '';
  private tip: { text: string; color: number }[] = [];
  private callTap = 0;
  private box: { x: number; y: number; x2: number; y2: number } | null = null;
  private pointer = { x: 0, y: 0, down: false, button: -1, sx: 0, sy: 0, dragged: false, inside: false };
  private miniDrag = false;
  private middle = false;
  private shift = false;
  private focused = true;
  private readonly held = new Set<string>();
  private readonly pulses = new Map<number, number>();
  private readonly markers: Marker[] = [];
  private readonly pings: Ping[] = [];
  private lastGroup = { n: 0, at: 0 };
  private lastClick = { id: 0, at: 0 };
  private scheme: string;
  private menu = false;
  private cheat = false;
  private debug = false;
  private banner = { text: '', until: 0 };
  private incomeUntil = 0;
  private shortageUntil = 0;
  private readonly ui: Rect[] = [];
  private lastTickMs = 0;
  private frameMs = 0;
  private fps = 0;
  private fpsCount = 0;
  private fpsStamp = 0;
  private inputStamp = 0;
  private inputLatency = 0;
  private wheelAcc = 0;
  private wheelLock = 0;
  private readonly keyPan = { up: false, down: false, left: false, right: false };
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapTexture: Texture | null = null;
  private fogCanvas: HTMLCanvasElement | null = null;
  private fogCtx: CanvasRenderingContext2D | null = null;
  private fogOffset = { x: 0, y: 0 };
  private readonly fogSeen: Uint8Array;
  private layout = { scale: 1.25, edge: 30, button: 80, gap: 10, top: 76, bottom: 300, cssW: 1, cssH: 1 };
  private readonly started = performance.now();
  private animClock = 0;
  private hintUntil = 0;
  private outcomeSealed = false;
  private readonly bursts: Burst[] = [];
  private readonly hitUntil = new Map<number, number>();
  private readonly hurtUntil = new Map<number, number>();

  constructor(
    private readonly root: HTMLElement,
    private data: GameData,
    errors: string[],
    private readonly boot: Boot,
  ) {
    this.world = new World(data, worldOptions(boot));
    if (boot.bench > 0) this.debug = true;
    const stake = this.world.stake;
    this.camera = new Camera(data.view, this.world.width, this.world.height, stake?.x ?? 48, stake?.y ?? 48);
    this.audio = new AudioBus(data.sounds);
    this.scheme = readScheme(data);
    this.fogSeen = new Uint8Array(this.world.width * this.world.height);
    this.fogSeen.fill(255);
    if (errors.length) console.warn(errors.join('\n'));
  }

  async init(): Promise<void> {
    await this.app.init({
      antialias: false,
      autoDensity: true,
      resolution: window.devicePixelRatio || 1,
      resizeTo: window,
      background: 0x0b0d12,
      preference: 'webgl',
      roundPixels: true,
    });
    this.root.appendChild(this.app.canvas);
    this.library = new SpriteLibrary(this.data.sprites);
    await this.library.loadArt();
    this.paintGround();
    this.worldLayer.addChild(this.ground);
    this.worldLayer.addChild(this.unitLayer);
    this.worldLayer.addChild(this.overlay);
    this.worldLayer.addChild(this.fogSprite);
    this.worldLayer.sortableChildren = true;
    this.ground.zIndex = 0;
    this.unitLayer.zIndex = 10;
    this.overlay.zIndex = 100000;
    this.fogSprite.zIndex = 200000;
    this.app.stage.addChild(this.paneMask);
    this.worldLayer.mask = this.paneMask;
    this.app.stage.addChild(this.worldLayer);
    this.app.stage.addChild(this.hud);
    this.resize();
    this.bindInput();
    this.bootWorker();
    window.addEventListener('resize', () => this.resize());
    let last = performance.now();
    this.fpsStamp = last;
    const loop = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      this.frameMs = dt;
      this.animClock = (now - this.started) / 1000;
      this.step(dt, now);
      this.fpsCount++;
      if (now - this.fpsStamp >= 500) {
        this.fps = (this.fpsCount * 1000) / (now - this.fpsStamp);
        this.fpsCount = 0;
        this.fpsStamp = now;
      }
      if (this.inputStamp > 0) {
        this.inputLatency = now - this.inputStamp;
        this.inputStamp = 0;
      }
    };
    this.app.ticker.add(() => loop(performance.now()));
    this.app.ticker.maxFPS = 0;
  }

  private bootWorker(): void {
    try {
      this.worker = new Worker(new URL('../worker/pathWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event: MessageEvent<{ results: { id: number; path: { x: number; y: number }[] }[] }>) => {
        for (const result of event.data.results) this.paths.push(result);
      };
      this.worker.onerror = () => {
        this.useWorker = false;
      };
    } catch {
      this.useWorker = false;
    }
  }

  private resize(): void {
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    const view = this.data.view;
    const scale = this.uiScale;
    const edge = Math.max(view.hudEdgePx, Math.round(view.hudEdgePx * scale));
    const button = Math.round(view.commandButtonPx * scale);
    const gap = Math.round(view.commandGapPx * scale);
    const gridH = view.commandRows * button + (view.commandRows - 1) * gap;
    const font = Math.round(15 * scale);
    const top = edge + font + edge;
    const bottom = gridH + edge + Math.round(12 * scale);
    // The match1080 address keeps a fixed 1920×1080 world frame. The HUD scale is unchanged.
    const framed = this.boot.match1080 && cssW >= 1920 && cssH >= 1080;
    const pane = framed
      ? { x: Math.floor((cssW - 1920) / 2), y: 0, w: 1920, h: 1080 }
      : { x: 0, y: top, w: cssW, h: Math.max(1, cssH - top - bottom) };
    this.layout = { scale, edge, button, gap, top, bottom, cssW: framed ? 1920 : cssW, cssH: framed ? 1080 : cssH };
    this.hud.position.set(framed ? pane.x : 0, 0);
    this.camera.resize(cssW, cssH, pane, false);
    this.syncFogTexture();
  }

  private step(dt: number, now: number): void {
    const tickMs = 1000 / this.world.data.sim.tickHz;
    let acc = (this.step as { acc?: number }).acc ?? 0;
    acc += dt;
    let guard = 0;
    while (acc >= tickMs && guard++ < 5) {
      this.flushPaths();
      const t0 = performance.now();
      this.world.tick();
      this.lastTickMs = performance.now() - t0;
      this.consumeEvents(now);
      this.dispatchPaths();
      acc -= tickMs;
    }
    (this.step as { acc?: number }).acc = acc;
    const alpha = Math.min(1, acc / tickMs);
    this.camera.update(dt, {
      focused: this.focused,
      dragging: this.middle || this.pointer.dragged,
      shift: this.shift,
      pointerX: this.pointer.x,
      pointerY: this.pointer.y,
      pointerInside: this.pointer.inside,
      up: this.keyPan.up,
      down: this.keyPan.down,
      left: this.keyPan.left,
      right: this.keyPan.right,
    });
    this.drawWorld(alpha, now);
    this.drawHud(now);
  }

  private flushPaths(): void {
    for (const path of this.paths) this.world.submitPath(path.id, path.path);
    this.paths.length = 0;
  }

  private dispatchPaths(): void {
    const jobs = this.world.takePathRequests();
    if (this.world.gridVersion !== this.gridVersion) {
      this.gridVersion = this.world.gridVersion;
      this.worker?.postMessage({ type: 'grid', w: this.world.width, h: this.world.height, cells: this.world.grid.slice(), costs: this.world.moveCost.slice(), enemyCosts: this.world.enemyCost.slice(), plugCosts: this.world.plugCost.slice() });
    }
    if (jobs.length === 0) return;
    if (this.worker && this.useWorker) this.worker.postMessage({ type: 'find', jobs });
    else {
      for (const job of jobs) {
        const costs = job.enemy ? this.world.enemyCost : this.world.moveCost;
        this.world.submitPath(job.id, findPath(this.world.grid, this.world.width, this.world.height, job.sx, job.sy, job.gx, job.gy, job.radius, { x: job.ex, y: job.ey }, costs));
      }
    }
  }

  private consumeEvents(now: number): void {
    for (const event of this.world.events) {
      if (event.kind === 'shot') this.noteShot(event, now);
      else if (event.kind === 'sound') this.audio.play(event.id);
      else if (event.kind === 'alert') {
        this.pings.push({ x: event.x, y: event.y, at: now });
        this.banner = { text: event.text, until: now + 4000 };
        this.audio.play(event.id);
      }       else if (event.kind === 'supply-full') {
        this.banner = { text: event.text || this.data.strings.supplyFull, until: now + 2200 };
        this.shortageUntil = now + this.data.view.incomeFlashMs;
      } else if (event.kind === 'stake-lost') {
        this.banner = { text: this.data.strings.stakeLost, until: now + 999999 };
      }
    }
    if (this.world.gained > 0) this.incomeUntil = now + this.data.view.incomeFlashMs;
  }

  /** A shot just landed. Flash the victim and keep a short muzzle, tracer, or boom. */
  private noteShot(event: { id: string; x: number; y: number; text: string; tx: number; ty: number }, now: number): void {
    const combat = this.data.view.combat;
    const victim = Number(event.text);
    if (victim) {
      const frames = combat.hitFlashFrames / this.data.sim.tickHz;
      this.hitUntil.set(victim, now + frames * 1000);
      const body = this.world.byId(victim);
      if (body && body.team !== 'bug') {
        const gap = 1000 / combat.flashCapHz;
        const last = this.hurtUntil.get(victim) ?? 0;
        if (now + combat.friendlyTintSeconds * 1000 > last && now > last - combat.friendlyTintSeconds * 1000 + gap) {
          this.hurtUntil.set(victim, now + combat.friendlyTintSeconds * 1000);
        }
      }
    }
    const rank = shotRank(event.id);
    if (rank < 0) return;
    const bugs = this.world.entities.filter((entity) => !entity.dead && entity.team === 'bug').length;
    if (bugs > combat.lodEnemies && rank >= 5) return;
    this.bursts.push({ id: event.id, x: event.x, y: event.y, tx: event.tx, ty: event.ty, at: now, tint: 0xffffff, rank });
    const cap = combat.fxTransient;
    if (this.bursts.length > cap) {
      this.bursts.sort((a, b) => a.rank - b.rank || a.at - b.at);
      this.bursts.length = cap;
    }
  }

  private clipTime(entity: Entity, anim: string): number {
    if (anim === 'death') return Math.max(0, (this.world.tickCount - entity.deathTick) / this.data.sim.tickHz);
    if (anim !== 'attack') return this.animClock;
    const key = entity.sprite.startsWith('sconce') ? 'sconce' : entity.sprite.includes('scute') ? 'scute' : entity.kind;
    const sheet = this.data.view.combat.sheets[key as keyof typeof this.data.view.combat.sheets];
    if (!sheet) return 0;
    return attackTime(this.world.tickCount, entity.swingStart, entity.swingHit, entity.backswingMax, sheet);
  }

  private lungeOf(entity: Entity): { x: number; y: number } {
    const melee = entity.weapon === 'melee' || entity.weapon === 'crush';
    if (!melee || entity.kind === 'quill') return { x: 0, y: 0 };
    const pixels = lungePixels(this.world.tickCount, entity.swingHit, entity.backswingMax, this.data.view.combat.lungePx);
    if (pixels <= 0) return { x: 0, y: 0 };
    const target = this.world.byId(entity.swingTarget);
    if (!target) return { x: 0, y: 0 };
    const from = worldToIso(entity.x, entity.y);
    const to = worldToIso(target.x, target.y);
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: ((to.x - from.x) / len) * pixels, y: ((to.y - from.y) / len) * pixels };
  }

  private bodyTint(entity: Entity, now: number, anim: string): number {
    if ((this.flashes.get(entity.id) ?? 0) > now) return hexColor(this.data.view.combat.targetFlash);
    if ((this.hitUntil.get(entity.id) ?? 0) > now) return hexColor(this.data.view.combat.hitFlash);
    if ((this.pulses.get(entity.id) ?? 0) > now) return 0xc5f6f0;
    if ((entity.kind === 'sconce' || entity.sprite.startsWith('sconce')) && this.world.tickCount - entity.attackTick <= 1) {
      return hexColor(this.data.view.combat.beacon);
    }
    if (entity.kind === 'sighter' && anim === 'attack') return hexColor(this.data.view.combat.sighterTint);
    if (entity.kind === 'sighter') return 0xe7c36a;
    const hurt = this.hurtUntil.get(entity.id) ?? 0;
    if (hurt > now && entity.team !== 'bug') return tintMix(this.data.view.combat.hitFlash, this.data.view.combat.friendlyTint);
    return 0xffffff;
  }

  /** Defeat clears every other panel so the message is the thing you can click. */
  private sealOutcome(): void {
    if (!this.world.stakeLost || this.outcomeSealed) return;
    this.outcomeSealed = true;
    this.menu = false;
    this.cheat = false;
    this.buildMenu = false;
    this.economy = false;
    this.targeting = null;
    this.wattleFrom = null;
    this.demolishArm = null;
    this.selected = [];
    this.activeKind = null;
  }

  private paintGround(): void {
    const bounds = mapIsoBounds(this.world.width, this.world.height, 0);
    const pad = 64;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(bounds.width + pad * 2);
    canvas.height = Math.ceil(bounds.height + pad * 2 + this.data.view.plateauLift);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    this.fogOffset = { x: -bounds.minX + pad, y: -bounds.minY + pad };
    const ox = this.fogOffset.x;
    const oy = this.fogOffset.y;
    const colors = this.data.view.colors.ground;
    const plateau = this.data.view.colors.plateau;
    const order: { x: number; y: number }[] = [];
    for (let y = 0; y < this.world.height; y++) {
      for (let x = 0; x < this.world.width; x++) order.push({ x, y });
    }
    order.sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
    for (const tile of order) {
      const elev = this.world.elevation[tile.y * this.world.width + tile.x] ? this.data.view.plateauLift : 0;
      const rock = this.world.rockTiles.some((rock) => rock.x === tile.x && rock.y === tile.y);
      const palette = elev ? plateau : colors;
      const color = rock ? '#1A1612' : palette[(tile.x * 3 + tile.y * 5) % palette.length];
      const pts = tilePoly(tile.x, tile.y, elev, ox, oy);
      if (elev) this.cliff(ctx, tile.x, tile.y, pts);
      fillPoly(ctx, pts, color);
      if (elev) {
        ctx.strokeStyle = this.data.view.colors.plateauLip;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[3].x, pts[3].y);
        ctx.stroke();
      }
    }
    const stake = this.data.map.stakeTile;
    const [fw, fh] = this.data.stake.footprint;
    const apron = [
      worldToIso(stake[0], stake[1]),
      worldToIso(stake[0] + fw, stake[1]),
      worldToIso(stake[0] + fw, stake[1] + fh),
      worldToIso(stake[0], stake[1] + fh),
    ].map((p) => ({ x: p.x + ox, y: p.y + oy }));
    fillPoly(ctx, apron, '#157A8033');
    ctx.strokeStyle = '#157A80';
    ctx.stroke();
    const texture = Texture.from(canvas);
    texture.source.scaleMode = 'nearest';
    this.ground.texture = texture;
    this.ground.position.set(-ox, -oy);
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = canvas.width;
    this.fogCanvas.height = canvas.height;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.syncFogTexture();
  }

  private cliff(ctx: CanvasRenderingContext2D, tx: number, ty: number, pts: { x: number; y: number }[]): void {
    const depth = this.data.view.plateauLift;
    const east = tx + 1 < this.world.width ? this.world.elevation[ty * this.world.width + tx + 1] : 0;
    const south = ty + 1 < this.world.height ? this.world.elevation[(ty + 1) * this.world.width + tx] : 0;
    ctx.fillStyle = '#6E7C72';
    if (!east) fillPoly(ctx, [pts[1], pts[2], { x: pts[2].x, y: pts[2].y + depth }, { x: pts[1].x, y: pts[1].y + depth }], '#6E7C72');
    if (!south) fillPoly(ctx, [pts[2], pts[3], { x: pts[3].x, y: pts[3].y + depth }, { x: pts[2].x, y: pts[2].y + depth }], '#8AA090');
  }

  private syncFogTexture(): void {
    if (!this.fogCanvas) return;
    if (!this.fogSprite.texture || this.fogSprite.texture === Texture.EMPTY) {
      const texture = Texture.from(this.fogCanvas);
      texture.source.scaleMode = 'nearest';
      this.fogSprite.texture = texture;
      this.fogSprite.position.set(-this.fogOffset.x, -this.fogOffset.y);
    }
  }

  private updateFog(): void {
    const ctx = this.fogCtx;
    if (!ctx) return;
    const w = this.world.width;
    let changed = false;
    for (let i = 0; i < this.world.fog.length; i++) {
      const state = this.world.fog[i];
      if (state === this.fogSeen[i]) continue;
      this.fogSeen[i] = state;
      changed = true;
      const x = i % w;
      const y = (i - x) / w;
      const pts = tilePoly(x, y, 0, this.fogOffset.x, this.fogOffset.y);
      ctx.globalCompositeOperation = 'destination-out';
      fillPoly(ctx, pts, '#000');
      ctx.globalCompositeOperation = 'source-over';
      if (state === 0) fillPoly(ctx, pts, this.data.view.colors.unexplored);
      else if (state === 1) fillPoly(ctx, pts, 'rgba(11,13,18,0.55)');
    }
    if (changed && this.fogSprite.texture?.source) this.fogSprite.texture.source.update();
  }

  private drawWorld(alpha: number, now: number): void {
    const dpr = window.devicePixelRatio || 1;
    const pos = this.camera.containerPosition(dpr);
    this.worldLayer.position.set(pos.x, pos.y);
    this.worldLayer.scale.set(this.camera.zoom);
    const pane = this.camera.pane;
    this.paneMask.clear();
    this.paneMask.rect(pane.x, pane.y, pane.w, pane.h).fill(0xffffff);
    this.updateFog();
    const seen = new Set<number>();
    const draw: Entity[] = [];
    for (const entity of this.world.entities) {
      if (!this.visibleEntity(entity)) continue;
      draw.push(entity);
      seen.add(entity.id);
    }
    draw.sort((a, b) => {
      const pa = worldToIso(a.x, a.y);
      const pb = worldToIso(b.x, b.y);
      return pa.y - pb.y || pa.x - pb.x;
    });
    for (const entity of draw) {
      let sprite = this.sprites.get(entity.id);
      if (!sprite) {
        sprite = new Sprite();
        sprite.roundPixels = true;
        this.sprites.set(entity.id, sprite);
        this.unitLayer.addChild(sprite);
      }
      const shown = this.displayEntity(entity, alpha);
      const id = spriteId(entity);
      const metrics = this.library.metrics(id);
      const anim = this.displayAnim(entity);
      const facing = facingName(entity.facing);
      const time = this.clipTime(entity, anim);
      const frame = this.picture(entity, id, anim, facing, time);
      if (frame.texture) {
        sprite.texture = frame.texture;
        sprite.anchor.set(metrics.pivot[0] / metrics.cell[0], metrics.pivot[1] / metrics.cell[1]);
        const stand = entity.kind === 'sighter' ? this.data.phase3.sighterScale : 1;
        sprite.scale.set((frame.flip ? -1 : 1) * stand, stand);
        const lunge = this.lungeOf(entity);
        sprite.position.set(shown.x + lunge.x, shown.y + lunge.y);
        sprite.visible = entity.kind !== 'lamp';
        sprite.alpha = entity.dead ? Math.max(0, 1 - (this.world.tickCount - entity.deathTick) / (this.world.data.sim.tickHz * 0.8)) : 1;
        sprite.tint = this.bodyTint(entity, now, anim);
      }
    }
    for (const [id, sprite] of this.sprites) {
      if (!seen.has(id)) sprite.visible = false;
    }
    this.drawGhost();
    this.drawOverlay(alpha, now);
  }

  /** A see-through picture of the building under the cursor. */
  private drawGhost(): void {
    if (!this.ghost) {
      this.ghost = new Sprite();
      this.ghost.alpha = 0.65;
      this.unitLayer.addChild(this.ghost);
    }
    if (this.targeting !== 'build' || !this.buildId) {
      this.ghost.visible = false;
      if (this.ghostNote) this.ghostNote.visible = false;
      return;
    }
    const world = this.camera.screenToWorld(this.pointer.x, this.pointer.y);
    const rawX = Math.floor(world.x);
    const rawY = Math.floor(world.y);
    const snapped = this.world.snapTile(this.buildId, rawX, rawY);
    const tx = snapped.x;
    const ty = snapped.y;
    const def = this.data.structures[this.buildId];
    if (!def) {
      this.ghost.visible = false;
      return;
    }
    const frame = this.library.frame(def.sprite, 'idle', 'south', 0);
    const metrics = this.library.metrics(def.sprite);
    this.ghost.texture = frame.texture;
    this.ghost.anchor.set(metrics.pivot[0] / metrics.cell[0], metrics.pivot[1] / metrics.cell[1]);
    this.ghost.scale.x = frame.flip ? -1 : 1;
    const shown = worldToIso(tx + def.footprint[0] / 2, ty + def.footprint[1] / 2);
    this.ghost.position.set(shown.x, shown.y);
    this.ghost.tint = this.world.canPlace(this.buildId, tx, ty) ? 0x3cc86a : 0xe03c38;
    this.ghost.visible = true;
    if (!this.ghostNote) {
      this.ghostNote = new Text({ text: '', style: { fill: 0xfff4c8, fontSize: 14 } });
      this.unitLayer.addChild(this.ghostNote);
    }
    const bits = [def.costS ? `${def.costS} ${this.data.strings.sinter}` : '', def.costN ? `${def.costN} ${this.data.strings.naphtha}` : '', def.costD ? `${def.costD} ${this.data.strings.sedge}` : ''].filter(Boolean);
    const chip = this.buildId === 'cairn' ? 'Cairn · 300 S · 60 s · +6 supply · 6 seams, 1 vent in reach' : `${def.name}  ${bits.join('  ')}`;
    this.ghostNote.text = chip;
    this.ghostNote.position.set(shown.x + 12, shown.y - 28);
    this.ghostNote.visible = true;
  }

  private displayEntity(entity: Entity, alpha: number): { x: number; y: number } {
    const jump = (entity.x - entity.prevX) ** 2 + (entity.y - entity.prevY) ** 2 > 9;
    const x = jump ? entity.x : entity.prevX + (entity.x - entity.prevX) * alpha;
    const y = jump ? entity.y : entity.prevY + (entity.y - entity.prevY) * alpha;
    return worldToIso(x, y);
  }

  private picture(entity: Entity, id: string, anim: string, facing: string, time: number): { texture: Texture; flip: boolean } {
    if (entity.kind === 'seam' || entity.kind === 'thicket' || entity.kind === 'vent' || entity.kind === 'hardpan' || entity.kind === 'rubble') {
      const ratio = entity.maxHp > 0 ? entity.seamAmount / entity.maxHp : 0;
      let index = ratio <= 0 ? 3 : ratio <= 1 / 3 ? 2 : ratio <= 2 / 3 ? 1 : 0;
      if (entity.kind === 'vent' && entity.banking) index = 4;
      return this.library.sheet(id, 'states', index);
    }
    if (entity.kind === 'sighter') return this.library.frame('carbine', anim === 'attack' ? 'attack' : anim, facing, time);
    if (anim === 'attack' && (entity.kind === 'sconce' || entity.sprite.startsWith('sconce'))) return this.library.frame(id, 'fire', facing, time);
    if (entity.kind === 'wattle') return this.library.sheet(id, entity.hp <= entity.maxHp * 0.5 ? 'damaged' : 'autotile', this.wallMask(entity));
    if (entity.kind === 'gate') return this.library.sheet(id, 'states', entity.gateLocked ? 2 : entity.gateOpen ? 1 : 0);
    return this.library.frame(id, anim, facing, time);
  }

  private wallMask(entity: Entity): number {
    const neighbor = (x: number, y: number) => this.world.entities.some((other) => !other.dead && other.tileX === x && other.tileY === y && (other.kind === 'wattle' || other.kind === 'gate'));
    let mask = 0;
    if (neighbor(entity.tileX, entity.tileY - 1)) mask += 1;
    if (neighbor(entity.tileX + 1, entity.tileY)) mask += 2;
    if (neighbor(entity.tileX, entity.tileY + 1)) mask += 4;
    if (neighbor(entity.tileX - 1, entity.tileY)) mask += 8;
    return mask;
  }

  private displayAnim(entity: Entity): string {
    for (const cmd of this.world.pending) {
      if (cmd.kind !== 'order' || !cmd.ids.includes(entity.id)) continue;
      if (cmd.order.type === 'move' || cmd.order.type === 'attackMove' || cmd.order.type === 'gather' || cmd.order.type === 'patrol' || cmd.order.type === 'return') {
        return 'move';
      }
    }
    if (entity.dead) return 'death';
    return entity.anim === 'death' ? 'idle' : entity.anim;
  }

  private visibleEntity(entity: Entity): boolean {
    if (entity.kind === 'seam' && entity.dead && entity.seamAmount <= 0) return false;
    const tx = Math.floor(entity.x);
    const ty = Math.floor(entity.y);
    if (tx < 0 || ty < 0 || tx >= this.world.width || ty >= this.world.height) return false;
    const fog = this.world.fog[ty * this.world.width + tx];
    if (entity.kind === 'stake' || entity.kind === 'seam' || entity.kind === 'thicket' || entity.structure) return fog !== 0;
    if (entity.dead) return fog !== 0;
    return fog === 2;
  }

  private drawOverlay(alpha: number, now: number): void {
    const g = this.overlay;
    g.clear();
    const zoom = this.camera.zoom;
    const px = (screen: number) => screen / zoom;
    const selected = new Set(this.selected);
    const fadeTicks = this.world.data.sim.tickHz * this.world.data.sim.deathFadeSeconds;
    const corpses = this.world.entities.filter((entity) => entity.dead && entity.team === 'bug').length;
    const stainScale = corpses > this.data.phase3.stainShared ? 0 : corpses > this.data.phase3.stainFull ? 0.45 : 1;
    for (const entity of this.world.entities) {
      if (stainScale === 0) break;
      if (!entity.dead || entity.kind === 'stake' || !this.visibleEntity(entity)) continue;
      const age = (this.world.tickCount - entity.deathTick) / fadeTicks;
      if (age >= 1) continue;
      const stain = this.displayEntity(entity, alpha);
      const blot = ellipseRadii(Math.max(0.28, entity.radius * 1.6));
      g.ellipse(stain.x, stain.y, blot.a * stainScale, blot.b * stainScale).fill({ color: entity.team === 'bug' ? 0x3c1c2c : 0x12343a, alpha: 0.7 * (1 - age) });
    }
    for (const entity of this.world.entities) {
      if (!this.visibleEntity(entity) || entity.dead && entity.kind !== 'stake') continue;
      const shown = this.displayEntity(entity, alpha);
      if (selected.has(entity.id)) {
        const ring = ellipseRadii(Math.max(0.2, entity.radius));
        g.ellipse(shown.x, shown.y, ring.a + px(2), ring.b + px(2)).stroke({ width: px(2), color: 0x3ed0c8 });
      }
      const hurt = entity.hp < entity.maxHp || selected.has(entity.id);
      const metrics = this.library.metrics(spriteId(entity));
      const barW = metrics.cell[0] * 0.75;
      const barH = px(3 * Math.max(zoom, 2));
      const x = shown.x - barW / 2;
      const hpY = shown.y - (entity.kind === 'stake' ? 70 : 28);
      if (hurt && entity.maxHp > 0 && entity.kind !== 'seam' && entity.kind !== 'thicket') {
        const ratio = Math.max(0, entity.hp / entity.maxHp);
        const color = ratio <= 0.33 ? 0xe03c38 : ratio <= 0.66 ? 0xe8b030 : 0x3cc86a;
        g.rect(x, hpY, barW, barH).fill({ color: 0x12161c });
        g.rect(x, hpY, barW * ratio, barH).fill({ color });
      }
      const work = this.workRatio(entity);
      if (work !== null) {
        const y = hpY - barH - px(3);
        g.rect(x, y, barW, barH).fill({ color: 0x12161c });
        g.rect(x, y, barW * work, barH).fill({ color: 0x3ed0c8 });
      }
    }
    if (this.activeKind === 'carbine') {
      const range = ellipseRadii(0.3 + (this.data.units.carbine?.range ?? 5));
      for (const id of this.selected) {
        const entity = this.world.byId(id);
        if (!entity || entity.kind !== 'carbine' || entity.dead) continue;
        const shown = this.displayEntity(entity, alpha);
        dashEllipse(g, shown.x, shown.y, range.a, range.b, px(2), 0x3ed0c8);
      }
    }
    this.drawSconceRings(g);
    this.drawFlares(g);
    this.drawBursts(g);
    this.drawRally(g, px);
    this.drawWattlePreview(g, px);
    this.drawPhaseMarks(g, px);
    this.drawHover(g, px);
    if (this.targeting === 'attack') this.drawAttackCross(g);
    if (this.shift) this.drawQueues(g, px(2));
    for (let i = this.markers.length - 1; i >= 0; i--) {
      const marker = this.markers[i];
      const age = (now - marker.at) / this.data.view.moveMarkerMs;
      if (age >= 1) {
        this.markers.splice(i, 1);
        continue;
      }
      const iso = worldToIso(marker.x, marker.y);
      const ring = ellipseRadii(0.45 * (1 - age) + 0.15);
      g.ellipse(iso.x, iso.y, ring.a, ring.b).stroke({ width: px(2), color: marker.color, alpha: 1 - age });
      if (marker.color === 0xe0484a) {
        g.moveTo(iso.x - 6, iso.y - 6).lineTo(iso.x + 6, iso.y + 6);
        g.moveTo(iso.x + 6, iso.y - 6).lineTo(iso.x - 6, iso.y + 6);
        g.stroke({ width: px(2), color: marker.color, alpha: 1 - age });
      }
    }
    }

  /** Weapon range and lamp sight, both read from data so Balance can change them. */
  private drawSconceRings(g: Graphics): void {
    for (const id of this.selected) {
      const entity = this.world.byId(id);
      if (!entity || entity.kind !== 'sconce' || entity.dead || entity.constructLeft > 0) continue;
      const shown = worldToIso(entity.x, entity.y);
      const weapon = ellipseRadii(entity.range);
      const lamp = ellipseRadii(this.data.phase2.lampRadius);
      g.ellipse(shown.x, shown.y, weapon.a, weapon.b).stroke({ width: 1.5, color: 0xe7c36a, alpha: 0.85 });
      g.ellipse(shown.x, shown.y, lamp.a, lamp.b).stroke({ width: 1, color: 0xf4efe4, alpha: 0.35 });
    }
  }

  /** Lamp-gold ring while a Flare is burning. */
  /** Lamps, mortar rings, and Cairn site markers. Numbers come from the phase data. */
  private drawPhaseMarks(g: Graphics, px: (screen: number) => number): void {
    for (const lamp of this.world.entities) {
      if (lamp.dead || lamp.kind !== 'lamp') continue;
      const at = worldToIso(lamp.x, lamp.y);
      g.moveTo(at.x, at.y - 14).lineTo(at.x + 6, at.y).lineTo(at.x, at.y + 8).lineTo(at.x - 6, at.y).fill({ color: 0xe7c36a });
      g.moveTo(at.x, at.y).lineTo(at.x, at.y + 10).stroke({ width: px(2), color: 0x8a7040 });
      if (this.selected.includes(lamp.id)) {
        const ring = ellipseRadii(lamp.sight);
        g.ellipse(at.x, at.y, ring.a, ring.b).stroke({ width: px(1), color: 0xe7c36a, alpha: 0.7 });
      }
    }
    const mortars = this.selected.map((id) => this.world.byId(id)).filter((unit): unit is Entity => !!unit && unit.kind === 'mortar' && !unit.dead);
    const shown = mortars.length > this.data.phase3.mortarRingLimit ? mortars.slice(0, this.data.phase3.mortarRingLimit) : mortars;
    for (const mortar of shown) {
      const at = worldToIso(mortar.x, mortar.y);
      const ring = ellipseRadii(mortar.range);
      const deployed = mortar.deployState === 'deployed';
      g.ellipse(at.x, at.y, ring.a, ring.b).stroke({ width: px(1), color: 0xf4efe4, alpha: deployed ? 0.9 : 0.35 });
      if (deployed) {
        const dead = ellipseRadii(mortar.minRange);
        g.ellipse(at.x, at.y, dead.a, dead.b).stroke({ width: px(1), color: 0xe8b030, alpha: 0.8 });
      }
    }
    for (const impact of this.world.impacts) {
      if (impact.until < this.world.tickCount) continue;
      const at = worldToIso(impact.x, impact.y);
      for (const radius of [this.data.phase3.splashNearTiles, this.data.phase3.splashMidTiles, this.data.phase3.splashFarTiles]) {
        const ring = ellipseRadii(radius);
        g.ellipse(at.x, at.y, ring.a, ring.b).stroke({ width: px(1), color: 0xe8b030, alpha: 0.6 });
      }
    }
    const showSites = this.buildId === 'cairn' || this.economy;
    if (!showSites) return;
    for (const site of this.data.map.cairnSites ?? []) {
      const at = worldToIso(site.x + 1.5, site.y + 1.5);
      const ring = ellipseRadii(2.2);
      g.ellipse(at.x, at.y, ring.a, ring.b).stroke({ width: px(2), color: 0xe7c36a, alpha: 0.85 });
    }
  }

  private drawFlares(g: Graphics): void {
    for (const flare of this.world.flares) {
      const shown = worldToIso(flare.x, flare.y);
      const ring = ellipseRadii(flare.radius);
      g.ellipse(shown.x, shown.y, ring.a, ring.b).stroke({ width: 2, color: 0xe7c36a, alpha: 0.9 });
    }
    if (this.targeting !== 'flare') return;
    const world = this.camera.screenToWorld(this.pointer.x, this.pointer.y);
    const tx = Math.floor(world.x);
    const ty = Math.floor(world.y);
    const onMap = tx >= 0 && ty >= 0 && tx < this.world.width && ty < this.world.height;
    const voidTile = onMap && this.world.voidTiles[ty * this.world.width + tx] === 1;
    const shown = worldToIso(world.x, world.y);
    const ring = ellipseRadii(this.data.phase2.flare.radius);
    g.ellipse(shown.x, shown.y, ring.a, ring.b).stroke({ width: 2, color: onMap && !voidTile ? 0xe7c36a : 0xe03c38, alpha: 0.95 });
  }

  /** Muzzle, tracer, hook, and boom. Extra effects drop when the cap is full. */
  private drawBursts(g: Graphics): void {
    const now = performance.now();
    const keep: Burst[] = [];
    let tracers = 0;
    for (const burst of this.bursts) {
      const age = (now - burst.at) / 1000;
      if (age > 0.45) continue;
      if (burst.rank >= 4 && tracers >= this.data.view.combat.fxTracers) continue;
      if (burst.rank >= 4) tracers++;
      keep.push(burst);
      const from = worldToIso(burst.x, burst.y);
      const to = worldToIso(burst.tx, burst.ty);
      const gold = hexColor(this.data.view.combat.lampGold);
      const amber = hexColor(this.data.view.combat.splash);
      if (burst.id === 'rigger-scratch') {
        g.moveTo(to.x - 4, to.y - 2).lineTo(to.x + 3, to.y + 2).stroke({ width: 1, color: 0xffa850 });
        g.moveTo(to.x - 2, to.y + 3).lineTo(to.x + 4, to.y - 1).stroke({ width: 1, color: 0xffa850 });
      } else if (burst.id === 'mortar') {
        const t = Math.min(1, age / 0.35);
        const arc = Math.sin(t * Math.PI) * -18;
        g.circle(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + arc, 3).fill({ color: amber });
      } else if (burst.id === 'splash') {
        g.circle(to.x, to.y, 4 + age * 10).stroke({ width: 1, color: amber, alpha: 1 - age });
      } else {
        g.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({ width: 1, color: burst.id === 'sighter' ? hexColor(this.data.view.combat.sighterTint) : gold, alpha: 0.9 });
        g.circle(from.x, from.y, 3).fill({ color: gold, alpha: 1 - age });
      }
    }
    this.bursts.length = 0;
    this.bursts.push(...keep);
  }

  /** Cyan flag and dashed line for every selected building that has a rally. */
  private drawRally(g: Graphics, px: (screen: number) => number): void {
    const hosts = this.selected
      .map((id) => this.world.byId(id))
      .filter((entity): entity is Entity => !!entity && !entity.dead && entity.hasRally && (entity.kind === 'stake' || entity.kind === 'yard' || entity.kind === 'range'));
    for (const host of hosts) this.paintRally(g, px, host.x, host.y, host.rallyX, host.rallyY, host.kind === 'stake');
  }

  private paintRally(g: Graphics, px: (screen: number) => number, x: number, y: number, rx: number, ry: number, pulse: boolean): void {
    const from = worldToIso(x, y);
    const to = worldToIso(rx, ry);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.floor(dist / 10));
    for (let i = 0; i < steps; i += 2) {
      const t0 = i / steps;
      const t1 = Math.min(1, (i + 1) / steps);
      g.moveTo(from.x + (to.x - from.x) * t0, from.y + (to.y - from.y) * t0);
      g.lineTo(from.x + (to.x - from.x) * t1, from.y + (to.y - from.y) * t1);
    }
    g.stroke({ width: px(1.5), color: 0x3ed0c8, alpha: 0.95 });
    const beating = pulse && !!this.world.rallyMarker(true)?.pulse;
    const scale = beating ? 1 + 0.45 * Math.max(0, Math.sin((performance.now() / 1000) * Math.PI * 4)) : 1;
    g.moveTo(to.x, to.y).lineTo(to.x, to.y - 16 * scale).stroke({ width: px(2), color: 0x3ed0c8 });
    g.ellipse(to.x, to.y - 16 * scale, 7 * scale, 4 * scale).fill({ color: 0x3ed0c8, alpha: 0.95 });
  }

  /** The Wattle line follows the mouse until the button is released. */
  private drawWattlePreview(g: Graphics, px: (screen: number) => number): void {
    if (this.targeting !== 'wattle' || !this.wattleFrom) {
      if (this.wattleNote) this.wattleNote.visible = false;
      return;
    }
    const world = this.camera.screenToWorld(this.pointer.x, this.pointer.y);
    const end = snapEnd(this.wattleFrom, { x: Math.floor(world.x), y: Math.floor(world.y) });
    const tiles = lineTiles(this.wattleFrom.x + 0.5, this.wattleFrom.y + 0.5, end.x + 0.5, end.y + 0.5);
    const cost = this.data.structures.wattle?.costD ?? 0;
    for (const tile of tiles) {
      const shown = worldToIso(tile.x + 0.5, tile.y + 0.5);
      const ring = ellipseRadii(0.35);
      const open = this.world.canPlace('wattle', tile.x, tile.y);
      g.ellipse(shown.x, shown.y, ring.a, ring.b).stroke({ width: px(2), color: open ? 0x3cc86a : 0xe03c38, alpha: 0.9 });
    }
    const label = worldToIso(end.x + 0.5, end.y + 0.5);
    if (!this.wattleNote) {
      this.wattleNote = new Text({ text: '', style: { fill: 0xfff4c8, fontSize: 14 } });
      this.unitLayer.addChild(this.wattleNote);
    }
    this.wattleNote.text = `${tiles.length}  ${tiles.length * cost} ${this.data.strings.sedge}`;
    this.wattleNote.position.set(label.x + 8, label.y - 18);
    this.wattleNote.visible = true;
  }

  /** Faint outline for the thing the current selection would act on. */
  private drawHover(g: Graphics, px: (screen: number) => number): void {
    if (!this.pointer.inside || this.menu) return;
    const hit = this.pick(this.pointer.x, this.pointer.y);
    if (!hit || hit.dead) return;
    const friendly = hit.team === 'player';
    const enemy = hit.team === 'bug';
    const node = this.data.resources.nodes.includes(hit.kind);
    const wouldGather = node && this.selected.some((id) => this.world.byId(id)?.kind === 'rigger');
    const wouldAttack = enemy && this.selected.some((id) => {
      const unit = this.world.byId(id);
      return !!unit && !unit.dead && !unit.structure;
    });
    if (!friendly && !wouldGather && !wouldAttack) return;
    const shown = worldToIso(hit.x, hit.y);
    const ring = ellipseRadii(Math.max(0.35, hit.radius + 0.12));
    const color = wouldAttack ? 0xe0484a : wouldGather ? 0xe8b030 : 0xf4efe4;
    g.ellipse(shown.x, shown.y, ring.a, ring.b).stroke({ width: px(1.5), color, alpha: 0.55 });
  }

  /** A red cross drawn on top of the crosshair cursor. */
  private drawAttackCross(g: Graphics): void {
    const world = this.camera.screenToWorld(this.pointer.x, this.pointer.y);
    const shown = worldToIso(world.x, world.y);
    g.moveTo(shown.x - 8, shown.y).lineTo(shown.x + 8, shown.y).stroke({ width: 2, color: 0xe0484a });
    g.moveTo(shown.x, shown.y - 8).lineTo(shown.x, shown.y + 8).stroke({ width: 2, color: 0xe0484a });
  }

  private drawQueues(g: Graphics, width: number): void {
    for (const id of this.selected) {
      const entity = this.world.byId(id);
      if (!entity) continue;
      const points = [{ x: entity.x, y: entity.y }];
      if (entity.hasGoal) points.push({ x: entity.goalX, y: entity.goalY });
      for (const order of entity.orders) {
        if (order.x || order.y) points.push({ x: order.x, y: order.y });
      }
      for (let i = 1; i < points.length; i++) {
        const a = worldToIso(points[i - 1].x, points[i - 1].y);
        const b = worldToIso(points[i].x, points[i].y);
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.max(1, Math.floor(dist / 8));
        for (let s = 0; s < steps; s += 2) {
          const t = s / steps;
          g.circle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, width).fill({ color: 0x3ed0c8, alpha: 0.9 });
        }
        g.circle(b.x, b.y, width * 2).stroke({ width, color: 0x3ed0c8 });
      }
    }
  }

  private drawHud(now: number): void {
    this.sealOutcome();
    const { scale, edge, top, bottom, cssW, cssH } = this.layout;
    const bottomY = cssH - bottom;
    for (const child of this.hud.removeChildren()) child.destroy({ children: true, texture: false });
    this.ui.length = 0;
    this.tip = [];
    const bg = new Graphics();
    bg.rect(0, 0, cssW, top).fill({ color: 0x16130f });
    bg.rect(0, bottomY, cssW, bottom).fill({ color: 0x16130f });
    bg.moveTo(0, top).lineTo(cssW, top).stroke({ width: 1, color: 0x3ed0c8 });
    this.hud.addChild(bg);
    this.drawTop(now, cssW, top);
    this.drawMinimap(bottomY, bottom);
    this.drawInfo(bottomY);
    this.drawCard(bottomY, cssW, now);
    this.drawBox();
    const font = Math.round(15 * scale);
    if (this.banner.text && now < this.banner.until) {
      this.hud.addChild(text(this.banner.text, cssW / 2, top + edge * 0.45, font, 0xfff4c8, 0.5));
    }
    if (now < this.hintUntil) {
      this.hud.addChild(text(this.data.strings.groupHint, cssW / 2, top + edge * 0.45 + font + 4, Math.round(13 * scale), 0xe8b030, 0.5));
    }
    if (this.showClicks) this.drawClickDebug();
    if (this.tip.length === 0 && this.pointer.inside) {
      const hit = this.pick(this.pointer.x, this.pointer.y);
      if (hit?.kind === 'welt') this.tip = [{ text: this.data.strings.weltTip, color: 0xf4efe4 }];
    }
    this.drawTip(cssW, cssH);
    if (this.menu) this.drawMenu(cssW, cssH);
    if (this.cheat) this.drawCheat(cssW, cssH);
    if (this.world.victory && !this.world.stakeLost) this.drawVictory(cssW, cssH);
    if (this.world.stakeLost) this.drawDefeat(cssW, cssH, now);
    if (this.debug) this.drawDebug(now);
    this.updateCursor();
  }

  private drawTop(now: number, cssW: number, barH: number): void {
    const { scale, edge } = this.layout;
    const font = Math.round(14 * scale);
    const stake = this.world.stake;
    const menuW = Math.round(72 * scale);
    const fullW = Math.round(28 * scale);
    const fullX = edge + menuW + Math.round(8 * scale);
    this.hitButton(edge, edge * 0.35, menuW, Math.max(font + 8, barH - edge), 'menu', () => {});
    this.hud.addChild(text(this.data.strings.menu, edge + menuW / 2, barH / 2, font, 0xf4efe4, 0.5, 0.5));
    this.hitButton(fullX, edge * 0.35, fullW, Math.max(font + 8, barH - edge), 'fullscreen', () => {});
    this.hud.addChild(text(document.fullscreenElement ? '▣' : '▢', fullX + fullW / 2, barH / 2, font, 0xf4efe4, 0.5, 0.5));
    if (stake) {
      const ratio = Math.max(0, stake.hp / stake.maxHp);
      const g = new Graphics();
      const barX = fullX + fullW + Math.round(12 * scale);
      g.rect(barX, barH / 2 - 6, Math.round(140 * scale), 12).fill({ color: 0x12161c });
      g.rect(barX, barH / 2 - 6, Math.round(140 * scale) * ratio, 12).fill({ color: ratio <= 0.33 ? 0xe03c38 : 0x3cc86a });
      this.hud.addChild(g);
      this.hud.addChild(text(`${stake.hp | 0}`, barX + Math.round(70 * scale), barH / 2, Math.round(12 * scale), 0xf4efe4, 0.5, 0.5));
    }
    const secs = this.world.tickCount / this.world.data.sim.tickHz;
    const info = this.world.waveInfo();
    const flag = info.bossSoon ? '  BOSS' : info.eliteSoon ? '  ELITE' : '';
    const welts = this.world.announcedWelts
      .map((welt) => (welt.x < 16 ? 'W' : welt.x > this.world.width - 16 ? 'E' : welt.y < 16 ? 'N' : 'S'))
      .join(' ');
    const calm = `Next wave in ${Math.max(0, Math.ceil(info.seconds))} s`;
    const fight = `Wave ${info.wave} · ${info.left} left  ${formatClock(info.up)}`;
    const center = info.fighting ? `${fight}${flag}` : `${formatClock(secs)}  ${this.data.strings.wave} ${info.wave}  ${calm}${flag}${welts ? `  ${welts}` : ''}`;
    const sinterColor = now < this.shortageUntil ? 0xe03c38 : now < this.incomeUntil ? 0xfff4c8 : 0xf4efe4;
    const resourceLeft = this.drawResources(cssW, barH, font, sinterColor);
    if (this.boot.test) this.hud.addChild(text('TEST', resourceLeft - Math.round(36 * scale), barH / 2, font, 0xe8b030, 1, 0.5));
    const leftLimit = edge + menuW + fullW + Math.round(180 * scale);
    const room = resourceLeft - leftLimit;
    const plateFont = room < center.length * font * 0.5 ? Math.max(11, Math.round(font * 0.8)) : font;
    const mid = leftLimit + room / 2;
    this.hud.addChild(text(center, mid, barH / 2, plateFont, 0xf4efe4, 0.5, 0.5));
  }

  /** Five resource slots, from the right. Naphtha and Hardpan read as a dash until the first delivery. */
  private drawResources(cssW: number, barH: number, font: number, sinterColor: number): number {
    const gap = Math.round(8 * this.layout.scale);
    const slotW = Math.round(112 * this.layout.scale);
    const naphtha = this.world.naphthaSeen ? `${Math.floor(this.world.naphtha)}` : this.data.strings.dash;
    const hardpan = this.world.hardpanSeen ? `${Math.floor(this.world.hardpan)}` : this.data.strings.dash;
    const naphthaRate = this.world.naphthaSeen ? `+${Math.round(this.world.incomePerMinute('naphtha'))}/m` : this.data.strings.buildDerrick;
    const hardpanRate = this.world.hardpanSeen ? `+${Math.round(this.world.incomePerMinute('hardpan'))}/m` : this.data.strings.sendHardpan;
    const items = [
      { id: 'sinter', label: this.data.strings.sinter, value: `${Math.floor(this.world.previewSinter())}`, line2: '', color: sinterColor },
      { id: 'naphtha', label: this.data.strings.naphtha, value: naphtha, line2: naphthaRate, color: 0xe7c36a },
      { id: 'sedge', label: this.data.strings.sedge, value: `${Math.floor(this.world.sedge)}`, line2: '', color: 0xf4efe4 },
      { id: 'hardpan', label: this.data.strings.hardpan, value: hardpan, line2: hardpanRate, color: 0xd8d0c4 },
      { id: 'pearls', label: 'Pearls', value: `${this.world.pearls} · ${this.world.mothers}`, line2: this.world.pearlCarried > 0 ? '1 carried' : '', color: this.world.pearls + this.world.mothers === 0 ? 0x8a8494 : 0xf4d8ff },
      { id: 'supply', label: this.data.strings.supply, value: `${this.world.supplyUsed()}/${this.world.supplyCap()}`, line2: '', color: 0xf4efe4 },
    ];
    let x = cssW - this.layout.edge;
    const narrow = cssW < 1400;
    for (let i = items.length - 1; i >= 0; i--) {
      x -= slotW;
      const item = items[i];
      this.ui.push({ x, y: 4, w: slotW - gap, h: barH - 8, id: `slot-${item.id}` });
      this.hud.addChild(text(`${item.label} ${item.value}`, x + slotW - gap, barH * 0.38, font, item.color, 1, 0.5));
      if (item.line2 && !narrow) this.hud.addChild(text(item.line2, x + slotW - gap, barH * 0.72, Math.max(11, font - 2), 0xc8c0b4, 1, 0.5));
      if (item.id === 'naphtha' && this.world.naphthaSeen) {
        const bar = new Graphics();
        bar.rect(x + 8, barH - 8, slotW - gap - 12, 3).fill({ color: 0x3a342c });
        bar.rect(x + 8, barH - 8, (slotW - gap - 12) * this.ventFraction(), 3).fill({ color: 0xe7c36a });
        this.hud.addChild(bar);
      }
    }
    this.drawBases(x - gap);
    if (this.economy) this.drawEconomy(x);
    this.drawFeed();
    return x;
  }

  private ventFraction(): number {
    let left = 0;
    let pool = 0;
    for (const vent of this.world.entities) {
      if (vent.dead || vent.kind !== 'vent' || !this.world.derrickOn(vent)) continue;
      left += vent.seamAmount;
      pool += vent.maxHp;
    }
    return pool > 0 ? Math.max(0, Math.min(1, left / pool)) : 0;
  }

  private drawBases(left: number): void {
    const bases = this.world.bases();
    bases.forEach((base, index) => {
      const x = this.layout.edge + index * Math.round(36 * this.layout.scale);
      const y = this.layout.top + 8;
      this.ui.push({ x, y, w: 32, h: 32, id: `base-${base.id}` });
      this.hud.addChild(text(base.kind === 'stake' ? 'S' : 'C', x + 16, y + 16, 14, 0xe7c36a, 0.5, 0.5));
    });
    void left;
  }

  private drawFeed(): void {
    const lines = this.world.feed.slice(-6);
    lines.forEach((line, index) => {
      this.hud.addChild(text(line.text, this.layout.edge, this.layout.top + 48 + index * 16, 13, line.text.startsWith('!') ? 0xe0484a : 0xf4efe4, 0, 0));
    });
  }

  private drawEconomy(left: number): void {
    const rows = this.world.entities.filter((entity) => !entity.dead && (entity.kind === 'seam' || entity.kind === 'vent' || entity.kind === 'hardpan'));
    const panel = new Graphics();
    panel.roundRect(left - 280, this.layout.top + 8, 270, Math.min(280, 24 + rows.length * 16), 4).fill({ color: 0x16130f, alpha: 0.94 });
    this.hud.addChild(panel);
    rows.slice(0, 14).forEach((node, index) => {
      const workers = this.world.entities.filter((unit) => !unit.dead && unit.seamId === node.id && unit.job !== 'none').length;
      this.hud.addChild(text(`${node.name} ${Math.floor(node.seamAmount)}  ${workers}`, left - 268, this.layout.top + 20 + index * 16, 12, 0xf4efe4, 0, 0));
    });
  }

  private drawMinimap(bottomY: number, bottom: number): void {
    const { scale, edge } = this.layout;
    const mw = Math.round(this.data.view.minimapWPx * scale);
    const mh = Math.min(bottom - edge, Math.round(this.data.view.minimapHPx * scale));
    const x = edge;
    const y = bottomY + bottom - edge - mh;
    if (!this.minimapCanvas || this.minimapCanvas.width !== mw) {
      this.minimapCanvas = document.createElement('canvas');
      this.minimapCanvas.width = mw;
      this.minimapCanvas.height = mh;
      this.minimapTexture?.destroy(true);
      this.minimapTexture = Texture.from(this.minimapCanvas);
      this.minimapTexture.source.scaleMode = 'nearest';
    }
    paintMinimap(this.minimapCanvas, this.world, this.data);
    this.minimapTexture?.source.update();
    const sprite = new Sprite(this.minimapTexture!);
    sprite.position.set(x, y);
    this.hud.addChild(sprite);
    this.ui.push({ x, y, w: mw, h: mh, id: 'minimap' });
    this.drawIdleChip(x, y);
    const g = new Graphics();
    const bounds = mapIsoBounds(this.world.width, this.world.height, 0);
    const project = (wx: number, wy: number) => {
      const iso = worldToIso(wx, wy);
      return {
        x: x + ((iso.x - bounds.minX) / bounds.width) * mw,
        y: y + ((iso.y - bounds.minY) / bounds.height) * mh,
      };
    };
    const corners = [
      this.camera.screenToWorld(this.camera.pane.x, this.camera.pane.y),
      this.camera.screenToWorld(this.camera.pane.x + this.camera.pane.w, this.camera.pane.y),
      this.camera.screenToWorld(this.camera.pane.x + this.camera.pane.w, this.camera.pane.y + this.camera.pane.h),
      this.camera.screenToWorld(this.camera.pane.x, this.camera.pane.y + this.camera.pane.h),
    ].map((p) => project(p.x, p.y));
    g.poly(corners.flatMap((p) => [p.x, p.y])).stroke({ width: 1, color: 0xf4efe4 });
    const now = performance.now();
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const ping = this.pings[i];
      const age = (now - ping.at) / 1500;
      if (age >= 1) {
        this.pings.splice(i, 1);
        continue;
      }
      const p = project(ping.x, ping.y);
      g.circle(p.x, p.y, 4 + age * 16).stroke({ width: 2, color: 0xc47a9a, alpha: 1 - age });
    }
    this.hud.addChild(g);
  }

  /** F1 chip in the left column. It shows Riggers that have been idle for a few seconds. */
  private drawIdleChip(x: number, y: number): void {
    const idle = this.idleRiggers();
    if (idle.length === 0) return;
    const { scale } = this.layout;
    const w = Math.round(132 * scale);
    const h = Math.round(28 * scale);
    const top = y - h - Math.round(8 * scale);
    const g = new Graphics();
    g.roundRect(x, top, w, h, 4).fill({ color: 0x16130f, alpha: 0.95 });
    g.roundRect(x, top, w, h, 4).stroke({ width: 1, color: 0xe8b030 });
    this.hud.addChild(g);
    this.hud.addChild(text(`F1  ${idle.length} idle`, x + 8, top + h / 2, Math.round(13 * scale), 0xe8b030, 0, 0.5));
    this.ui.push({ x, y: top, w, h, id: 'idle-chip' });
  }

  private drawInfo(bottomY: number): void {
    const { scale, edge } = this.layout;
    const entities = this.selected.map((id) => this.world.byId(id)).filter((e): e is Entity => !!e && !e.dead);
    const mw = Math.round(this.data.view.minimapWPx * scale);
    const x = edge + mw + Math.round(16 * scale);
    if (entities.length === 0) return;
    const font = Math.round(16 * scale);
    const small = Math.round(13 * scale);
    if (entities.length === 1) {
      const entity = entities[0];
      let y = bottomY + edge * 0.4;
      this.hud.addChild(text(entity.name, x, y, font, 0xf4efe4, 0, 0));
      y += font + 4;
      this.hud.addChild(text(`${Math.ceil(entity.hp)} / ${entity.maxHp}`, x, y, small, 0xc9d4dc, 0, 0));
      y += small + 2;
      this.hud.addChild(text(`Armor ${entity.armor}`, x, y, small, 0xc9d4dc, 0, 0));
      y += small + 4;
      statLines(entity, this.data, this.world).forEach((line) => {
        this.hud.addChild(text(line, x, y, small, 0xc9d4dc, 0, 0));
        y += small + 2;
      });
      this.drawWork(entity, x, y);
      return;
    }
    const size = Math.round(28 * scale);
    entities.slice(0, 24).forEach((entity, i) => {
      const col = i % 12;
      const row = Math.floor(i / 12);
      const bx = x + col * (size + 6);
      const by = bottomY + edge * 0.35 + row * (size + 10);
      const g = new Graphics();
      g.rect(bx, by, size, size).fill({ color: entity.team === 'bug' ? 0x3c1c2c : 0x157a80 });
      g.rect(bx, by, size, size).stroke({ width: 1, color: 0x12161c });
      const ratio = Math.max(0, entity.hp / entity.maxHp);
      g.rect(bx, by + size + 1, size, 3).fill({ color: 0x12161c });
      g.rect(bx, by + size + 1, size * ratio, 3).fill({ color: 0x3cc86a });
      this.hud.addChild(g);
      this.hud.addChild(text(entity.mark || entity.name.slice(0, 1), bx + size / 2, by + size / 2, small, 0xf4efe4, 0.5, 0.5));
      this.ui.push({ x: bx, y: by, w: size, h: size, id: `pick-${entity.id}` });
      if (entity.structure) {
        const queued = this.world.queueView(entity).length;
        if (queued > 0) this.hud.addChild(text(String(queued), bx + size - 2, by + 2, Math.max(10, small - 1), 0xe8b030, 1, 0));
      }
    });
    const producers = entities.filter((entity) => entity.kind === 'yard' || entity.kind === 'range' || entity.kind === 'stake');
    if (producers.length > 1) {
      let y = bottomY + edge * 0.35 + Math.ceil(Math.min(entities.length, 24) / 12) * (size + 10) + 4;
      producers.slice(0, 4).forEach((entity) => {
        this.hud.addChild(text(entity.name, x, y, small, 0xf4efe4, 0, 0));
        const queue = this.world.queueView(entity);
        this.drawQueue(x + Math.round(70 * scale), y - 8, queue, entity.kind === 'stake' ? 0 : entity.id);
        y += Math.round(36 * scale) + 8;
      });
    }
  }

  /** Selected building: a large bar, seconds left, and the queue. Clicking an icon cancels it. */
  private drawWork(entity: Entity, x: number, y: number): void {
    const { scale } = this.layout;
    const hz = this.world.data.sim.tickHz;
    const queue = this.world.queueView(entity);
    const g = new Graphics();
    const barW = Math.round(180 * scale);
    const barH = Math.round(10 * scale);
    if (entity.constructLeft > 0 && entity.constructTotal > 0) {
      const ratio = 1 - entity.constructLeft / entity.constructTotal;
      const secs = (entity.constructLeft / hz).toFixed(1);
      g.rect(x, y, barW, barH).fill({ color: 0x12161c });
      g.rect(x, y, barW * ratio, barH).fill({ color: 0x3ed0c8 });
      this.hud.addChild(g);
      this.hud.addChild(text(`${secs}s`, x + barW + 8, y + barH / 2, Math.round(13 * scale), 0xf4efe4, 0, 0.5));
      return;
    }
    if (queue.length === 0) return;
    const item = queue[0];
    const ratio = item.total > 0 ? 1 - item.remaining / item.total : 0;
    const secs = (Math.max(0, item.remaining) / hz).toFixed(1);
    g.rect(x, y, barW, barH).fill({ color: 0x12161c });
    g.rect(x, y, barW * ratio, barH).fill({ color: 0x3ed0c8 });
    this.hud.addChild(g);
    this.hud.addChild(text(`${item.unit}  ${secs}s`, x + barW + 8, y + barH / 2, Math.round(13 * scale), 0xf4efe4, 0, 0.5));
    this.drawQueue(x, y + barH + 8, queue, entity.kind === 'stake' ? 0 : entity.id);
  }

  private drawQueue(x: number, y: number, queue: { unit: string; remaining: number; total: number }[], buildingId: number): void {
    const { scale } = this.layout;
    const size = Math.round(36 * scale);
    queue.slice(0, 5).forEach((item, index) => {
      const bx = x + index * (size + 6);
      const g = new Graphics();
      g.roundRect(bx, y, size, size, 3).fill({ color: 0x241c16 });
      g.roundRect(bx, y, size, size, 3).stroke({ width: 1, color: 0x3ed0c8 });
      const ratio = item.total > 0 ? 1 - item.remaining / item.total : 0;
      g.rect(bx, y + size - 5, size * ratio, 4).fill({ color: 0x3ed0c8 });
      this.hud.addChild(g);
      this.hud.addChild(text(item.unit.slice(0, 1).toUpperCase(), bx + size / 2, y + size / 2 - 2, Math.round(16 * scale), 0xf4efe4, 0.5, 0.5));
      this.ui.push({ x: bx, y, w: size, h: size, id: `queue-${buildingId}-${index}` });
    });
  }

  private drawCard(bottomY: number, cssW: number, now: number): void {
    const { edge, button, gap } = this.layout;
    const cols = this.data.view.commandCols;
    const gridW = cols * button + (cols - 1) * gap;
    const x0 = cssW - edge - gridW;
    const y0 = bottomY + this.layout.bottom - edge - (this.data.view.commandRows * button + (this.data.view.commandRows - 1) * gap);
    const card = this.currentCard();
    const ids = this.data.keys.cards[card ?? ''] ?? [];
    for (const id of ids) {
      const command = this.data.commands.find((entry) => entry.id === id);
      if (!command || command.slot === undefined) continue;
      const col = (command.slot - 1) % cols;
      const row = Math.floor((command.slot - 1) / cols);
      const x = x0 + col * (button + gap);
      const y = y0 + row * (button + gap);
      const bill = this.billFor(id);
      const reason = this.buttonReason(id);
      const afford = reason === '';
      const hovered = this.inHud(this.pointer.x, this.pointer.y, { x, y, w: button, h: button, id: '' });
      const pressed = this.held.has(id) || this.pressedCommand === id;
      const g = new Graphics();
      const armed = id === 'demolish' && !!this.demolishArm && this.selected.includes(this.demolishArm.id) && now < this.demolishArm.until;
      const unfinished = id === 'demolish' && this.selected.some((sid) => {
        const entity = this.world.byId(sid);
        return !!entity && entity.constructLeft > 0 && entity.kind !== 'stake';
      });
      const face = unfinished ? this.data.strings.demolishCancel : armed ? this.data.strings.pressAgain : command.label;
      const fill = armed ? 0x8a2428 : afford ? (pressed ? 0x157a80 : hovered ? 0x2a4038 : 0x241c16) : 0x3a342c;
      const stroke = armed ? 0xe0484a : afford ? (hovered || pressed ? 0xc5f6f0 : 0x3ed0c8) : 0x6a6458;
      g.roundRect(x, y, button, button, 4).fill({ color: fill });
      g.roundRect(x, y, button, button, 4).stroke({ width: hovered || pressed ? 2 : 1, color: stroke });
      this.hud.addChild(g);
      const labelColor = afford ? 0xf4efe4 : 0xe4e0d8;
      const faceSize = Math.max(11, Math.min(Math.round(button * 0.16), Math.floor((button - 12) / Math.max(face.length, 1) * 1.7)));
      this.hud.addChild(text(face, x + button / 2, y + button * 0.28, faceSize, armed ? 0xfff4c8 : labelColor, 0.5, 0.5));
      const key = hotkeyLabel(command, this.scheme);
      this.hud.addChild(text(key, x + button - 6, y + 4, Math.max(11, Math.round(button * 0.16)), 0xe8b030, 1, 0));
      if (bill && (bill.s > 0 || bill.d > 0 || bill.n > 0)) this.drawCost(g, x + 6, y + button - 8, bill);
      if (!afford) {
        const reasonSize = Math.max(8, Math.min(Math.round(button * 0.13), Math.floor((button - 8) / reason.length * 1.55)));
        this.hud.addChild(text(reason, x + button / 2, y + button * 0.55, reasonSize, 0xe03c38, 0.5, 0.5));
      }
      if (id === 'flare' && this.world.tickCount < this.world.flareReady) {
        const total = this.data.sim.flareCooldownSeconds * this.data.sim.tickHz;
        const left = this.world.flareReady - this.world.tickCount;
        const wipe = new Graphics();
        wipe.rect(x, y, button, button * Math.max(0, Math.min(1, left / total))).fill({ color: 0x0b0d12, alpha: 0.55 });
        this.hud.addChild(wipe);
        this.hud.addChild(text(`${Math.ceil(left / this.data.sim.tickHz)}s`, x + button / 2, y + button * 0.72, 12, 0xfff4c8, 0.5, 0.5));
      }
      this.ui.push({ x, y, w: button, h: button, id: `cmd-${id}`, command: id });
      if (hovered) {
        this.tip = this.tipLines(command.label, key, bill, command.description, reason);
        if (!afford) this.shortageUntil = Math.max(this.shortageUntil, now);
      }
    }
  }

  /** Small resource marks and numbers, read from the building and unit tables. */
  private drawCost(g: Graphics, x: number, y: number, bill: Bill): void {
    const { scale } = this.layout;
    const size = Math.max(10, Math.round(11 * scale));
    let cursor = x;
    const mark = (amount: number, color: number) => {
      if (amount <= 0) return;
      const dot = Math.max(3, Math.round(3.5 * scale));
      g.roundRect(cursor, y - dot, dot * 2, dot * 2, 1).fill({ color });
      const node = text(String(amount), cursor + dot * 2 + 2, y, size, 0xf4efe4, 0, 0.5);
      this.hud.addChild(node);
      cursor += dot * 2 + 2 + String(amount).length * size * 0.65 + 6;
    };
    mark(bill.s, 0xc9d4dc);
    mark(bill.d, 0x7a9a40);
    mark(bill.n, 0xe8b030);
  }

  private drawBox(): void {
    if (!this.box) return;
    const x = Math.min(this.box.x, this.box.x2);
    const y = Math.min(this.box.y, this.box.y2);
    const w = Math.abs(this.box.x2 - this.box.x);
    const h = Math.abs(this.box.y2 - this.box.y);
    if (w < 1 && h < 1) return;
    const g = new Graphics();
    g.rect(x, y, w, h).stroke({ width: 1, color: 0x3ed0c8, pixelLine: true });
    this.hud.addChild(g);
  }

  private drawMenu(cssW: number, cssH: number): void {
    const { scale } = this.layout;
    const panelW = Math.round(420 * scale);
    const panelH = Math.min(Math.round(520 * scale), Math.max(280, cssH - this.layout.edge * 2));
    const g = new Graphics();
    g.rect(0, 0, cssW, cssH).fill({ color: 0x0b0d12, alpha: 0.72 });
    g.roundRect(cssW / 2 - panelW / 2, cssH / 2 - panelH / 2, panelW, panelH, 4).fill({ color: 0x16130f });
    this.hud.addChild(g);
    const left = cssW / 2 - panelW / 2 + Math.round(28 * scale);
    const buttonW = panelW - Math.round(56 * scale);
    let y = cssH / 2 - panelH / 2 + Math.round(24 * scale);
    this.hud.addChild(text(this.data.strings.gameTitle, cssW / 2, y, Math.round(22 * scale), 0xf4efe4, 0.5));
    y += Math.round(40 * scale);
    const rows = [
      ['resume', this.data.strings.resume],
      ['fullscreen', document.fullscreenElement ? this.data.strings.fullscreenOff : this.data.strings.fullscreenOn],
      ['scheme', this.scheme === 'grid' ? this.data.strings.schemeGrid : this.data.strings.schemeMnemonic],
      ['restart', this.data.strings.restart],
    ];
    const rowH = Math.round(40 * scale);
    rows.forEach((row) => {
      this.paintMenuButton(left, y, buttonW, rowH - 6, row[0], row[1], false);
      y += rowH;
    });
    y += Math.round(8 * scale);
    this.hud.addChild(text(this.data.strings.uiSize, cssW / 2, y, Math.round(14 * scale), 0xc9d4dc, 0.5));
    y += Math.round(24 * scale);
    const scales = this.data.view.uiScales;
    const scaleW = Math.round(buttonW / scales.length) - 8;
    scales.forEach((value, i) => {
      const sx = left + i * (scaleW + 8);
      this.paintMenuButton(sx, y, scaleW, rowH - 6, `scale-${value}`, `${Math.round(value * 100)}%`, value === this.uiScale);
    });
    y += rowH + Math.round(8 * scale);
    this.paintMenuButton(left, y, buttonW, rowH - 6, 'click-areas', this.data.strings.clickAreas, this.showClicks);
    y += rowH;
    this.data.sounds.channels.forEach((channel, i) => {
      const x = left + i * Math.round(90 * scale);
      this.hud.addChild(text(channel, x + 30, y, Math.round(12 * scale), 0xc9d4dc, 0.5));
      const vol = this.audio.volume(channel);
      const bar = new Graphics();
      bar.rect(x, y + 16, 60, 8).fill({ color: 0x2a241c });
      bar.rect(x, y + 16, 60 * vol, 8).fill({ color: 0x3ed0c8 });
      this.hud.addChild(bar);
      this.ui.push({ x, y: y + 12, w: 60, h: 16, id: `vol-${channel}` });
    });
  }

  private paintMenuButton(x: number, y: number, w: number, h: number, id: string, label: string, on: boolean): void {
    const hovered = this.inHud(this.pointer.x, this.pointer.y, { x, y, w, h, id });
    const box = new Graphics();
    box.roundRect(x, y, w, h, 3).fill({ color: on ? 0x157a80 : hovered ? 0x2a4038 : 0x241c16 });
    box.roundRect(x, y, w, h, 3).stroke({ width: 1, color: 0x3ed0c8 });
    this.hud.addChild(box);
    this.hud.addChild(text(label, x + w / 2, y + h / 2, Math.round(15 * this.layout.scale), on ? 0x0b0d12 : 0xf4efe4, 0.5, 0.5));
    this.ui.push({ x, y, w, h, id });
  }

  private drawCheat(cssW: number, cssH: number): void {
    const g = new Graphics();
    g.rect(cssW - 360, 40, 340, cssH - 160).fill({ color: 0x0b0d12, alpha: 0.88 });
    this.hud.addChild(g);
    this.hud.addChild(text(this.data.strings.cheatTitle, cssW - 190, 58, 16, 0xe8b030, 0.5));
    this.hud.addChild(text(this.data.strings.selectionHint, cssW - 344, 78, 12, 0xc5f6f0, 0));
    const lines = this.data.commands.filter((command) => command.global || this.currentCard() && (this.data.keys.cards[this.currentCard()!] ?? []).includes(command.id));
    lines.slice(0, 28).forEach((command, i) => {
      const chord = (this.scheme === 'grid' ? command.defaults.grid : command.defaults.mnemonic)[0];
      const label = `${command.label}  ${chord ? formatChord(chord) : ''}`;
      this.hud.addChild(text(label, cssW - 344, 100 + i * 16, 12, 0xf4efe4, 0));
    });
  }

  private drawDefeat(cssW: number, cssH: number, _now: number): void {
    const g = new Graphics();
    g.rect(0, 0, cssW, cssH).fill({ color: 0x0b0d12, alpha: 0.78 });
    this.hud.addChild(g);
    const secs = this.world.tickCount / this.world.data.sim.tickHz;
    this.hud.addChild(text(this.data.strings.stakeLost, cssW / 2, cssH / 2 - 40, 32, 0xe03c38, 0.5, 0.5));
    this.hud.addChild(text(`${this.data.strings.timeSurvived} ${formatClock(secs)}`, cssW / 2, cssH / 2, 16, 0xf4efe4, 0.5, 0.5));
    this.hud.addChild(text(`${this.data.strings.wavesSurvived} ${this.world.wavesCleared}`, cssW / 2, cssH / 2 + 24, 16, 0xf4efe4, 0.5, 0.5));
    this.hud.addChild(text(`${this.data.strings.burrsKilled} ${this.world.burrsKilled}`, cssW / 2, cssH / 2 + 48, 16, 0xf4efe4, 0.5, 0.5));
    this.ui.push({ x: cssW / 2 - 70, y: cssH / 2 + 72, w: 140, h: 36, id: 'restart' });
    const box = new Graphics();
    box.roundRect(cssW / 2 - 70, cssH / 2 + 72, 140, 36, 3).fill({ color: 0x157a80 });
    this.hud.addChild(box);
    this.hud.addChild(text(this.data.strings.restart, cssW / 2, cssH / 2 + 66, 16, 0x0b0d12, 0.5, 0.5));
  }

  /** Wave 30. Continue keeps the calm that already started. Esc does not clear the selection. */
  private drawVictory(cssW: number, cssH: number): void {
    if (!this.victorySealed) {
      this.victorySealed = true;
      this.menu = false;
      this.cheat = false;
      this.buildMenu = false;
      this.economy = false;
      this.targeting = null;
      this.wattleFrom = null;
    }
    const g = new Graphics();
    g.rect(0, 0, cssW, cssH).fill({ color: 0x0b0d12, alpha: 0.78 });
    this.hud.addChild(g);
    const secs = this.world.tickCount / this.world.data.sim.tickHz;
    this.hud.addChild(text('The line held', cssW / 2, cssH / 2 - 56, 32, 0xe7c36a, 0.5, 0.5));
    this.hud.addChild(text(`Wave ${this.world.wavesCleared} cleared`, cssW / 2, cssH / 2 - 16, 16, 0xf4efe4, 0.5, 0.5));
    this.hud.addChild(text(`${formatClock(secs)}   Kills ${this.world.enemiesKilled}   Sunk ${this.world.sunk}`, cssW / 2, cssH / 2 + 12, 16, 0xf4efe4, 0.5, 0.5));
    this.ui.push({ x: cssW / 2 - 150, y: cssH / 2 + 48, w: 140, h: 36, id: 'continue' });
    this.ui.push({ x: cssW / 2 + 10, y: cssH / 2 + 48, w: 140, h: 36, id: 'restart' });
    const box = new Graphics();
    box.roundRect(cssW / 2 - 150, cssH / 2 + 48, 140, 36, 3).fill({ color: 0x157a80 });
    box.roundRect(cssW / 2 + 10, cssH / 2 + 48, 140, 36, 3).fill({ color: 0x2a3038 });
    this.hud.addChild(box);
    this.hud.addChild(text('Continue', cssW / 2 - 80, cssH / 2 + 66, 16, 0x0b0d12, 0.5, 0.5));
    this.hud.addChild(text(this.data.strings.restart, cssW / 2 + 80, cssH / 2 + 66, 16, 0xf4efe4, 0.5, 0.5));
  }

  private drawDebug(now: number): void {
    const lines = [
      `fps ${this.fps.toFixed(0)}`,
      `frame ${this.frameMs.toFixed(2)} ms`,
      `tick ${this.lastTickMs.toFixed(2)} ms`,
      `input ${this.inputLatency.toFixed(1)} ms`,
      ...this.audio.log.slice(-6).map((entry) => `${((now - entry.at) / 1000).toFixed(1)} ${entry.id}`),
    ];
    lines.forEach((line, i) => this.hud.addChild(text(line, 8, (this.camera.pane.y || 32) + 8 + i * 14, 12, 0xc5f6f0, 0)));
  }

  private hitButton(x: number, y: number, w: number, h: number, id: string, _fn: () => void): void {
    this.ui.push({ x, y, w, h, id });
  }

  private currentCard(): string | null {
    if (this.buildMenu && this.activeKind === 'rigger') return 'build';
    const kind = this.activeKind;
    if (!kind) return null;
    if (kind === 'ledger' && this.nest === 'drills') return 'ledger-drills';
    if (kind === 'ledger' && this.nest === 'schemas') return 'ledger-schemas';
    if (kind === 'sconce') {
      const body = this.world.byId(this.selected[0] ?? 0);
      if (body?.pathName === 'hail') return 'sconce-hail';
      if (body?.pathName === 'lens') return 'sconce-lens';
      if (body?.pathName === 'pitch') return 'sconce-pitch';
    }
    if (kind === 'trench') return 'trench';
    return this.data.keys.cards[kind] ? kind : null;
  }

  private bindInput(): void {
    const canvas = this.app.canvas;
    window.addEventListener('keydown', (event) => this.onKey(event, true));
    window.addEventListener('keyup', (event) => this.onKey(event, false));
    window.addEventListener('blur', () => {
      this.focused = false;
      this.held.clear();
      this.keyPan.up = this.keyPan.down = this.keyPan.left = this.keyPan.right = false;
    });
    window.addEventListener('focus', () => {
      this.focused = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('wheel', (event) => this.onWheel(event), { passive: false });
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    window.addEventListener('pointermove', (event) => this.onPointerMove(event));
    window.addEventListener('pointerleave', () => {
      this.pointer.inside = false;
    });
    window.addEventListener('pointerup', (event) => this.onPointerUp(event));
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 1) event.preventDefault();
    });
  }

  private onKey(event: KeyboardEvent, down: boolean): void {
    const key = normalizeKey(event);
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (key.repeat) return;
    if (down && this.world.stakeLost) {
      if (key.code === CODE_ESCAPE) this.restart();
      return;
    }
    if (down && this.world.victory && key.code === CODE_ESCAPE) return;
    if (down && this.schemaArm && (key.code === CODE_ENTER || key.code === CODE_NUMPAD_ENTER)) {
      this.armSchema(this.schemaArm.id);
      return;
    }
    this.shift = key.shift;
    if (!down) {
      this.releaseKey(key);
      return;
    }
    if (isReserved(this.data.keys.browserReserved, key)) return;
    const cardIds = cardCommandIds(this.data, this.currentCard());
    const cardHit = this.menu || this.targeting ? null : matchCommands(this.data.commands, key, this.scheme, cardIds);
    const globalIds = new Set(this.data.commands.filter((command) => command.global).map((command) => command.id));
    const globalHit = matchCommands(this.data.commands, key, this.scheme, globalIds);
    const anyHit = matchCommands(this.data.commands, key, this.scheme);
    const hit = cardHit ?? globalHit;
    const prevent = key.code !== CODE_ESCAPE && (this.data.keys.alwaysPrevent.includes(key.code) || anyHit !== null);
    if (prevent) event.preventDefault();
    if (this.menu) {
      if (hit?.command.id === 'menu' || hit?.command.id === 'cancel' || key.code === CODE_ESCAPE) this.menu = false;
      return;
    }
    // Esc closes the open layer first. It never clears the selection.
    if (key.code === CODE_ESCAPE) {
      if (this.cheat) {
        this.cheat = false;
        return;
      }
      if (this.buildMenu) {
        this.buildMenu = false;
        return;
      }
      if (this.targeting || this.wattleFrom) {
        this.targeting = null;
        this.wattleFrom = null;
        this.demolishArm = null;
        return;
      }
      this.demolishArm = null;
    }
    if (!hit) return;
    this.held.add(hit.command.id);
    this.audio.play('ui.button');
    this.dispatchCommand(hit.command.id, hit.chord, key);
  }

  private releaseKey(key: NormalizedKey): void {
    const hit = matchCommands(this.data.commands, key, this.scheme);
    if (!hit) return;
    this.held.delete(hit.command.id);
    if (hit.command.id === 'camera-up') this.keyPan.up = false;
    if (hit.command.id === 'camera-down') this.keyPan.down = false;
    if (hit.command.id === 'camera-left') this.keyPan.left = false;
    if (hit.command.id === 'camera-right') this.keyPan.right = false;
  }

  private dispatchCommand(id: string, chord: Chord, key: NormalizedKey): void {
    this.shift = key.shift;
    if (id === 'camera-up') this.keyPan.up = true;
    else if (id === 'camera-down') this.keyPan.down = true;
    else if (id === 'camera-left') this.keyPan.left = true;
    else if (id === 'camera-right') this.keyPan.right = true;
    else if (id === 'zoom-in') this.camera.zoomAt(this.pointer.x, this.pointer.y, 1);
    else if (id === 'zoom-out') this.camera.zoomAt(this.pointer.x, this.pointer.y, -1);
    else if (id === 'zoom-reset') this.camera.resetZoom();
    else if (id === 'center-stake') {
      const base = this.world.nextBase();
      if (base) this.camera.centerOn(base.x, base.y);
    }
    else if (id === 'center-selection') this.centerSelection();
    else if (id === 'jump-alert' && this.world.hasAlert) this.camera.centerOn(this.world.lastAlertX, this.world.lastAlertY);
    else if (id === 'cycle-type') this.cycleType();
    else if (id === 'idle-rigger') {
      if (key.ctrl) this.selectIdle(true);
      else this.cycleIdle();
    }
    else if (id === 'idle-riggers-all') this.selectIdle(true);
    else if (id === 'select-army') this.selectArmy();
    else if (id === 'menu') this.menu = !this.menu;
    else if (id === 'cheat-sheet') this.cheat = !this.cheat;
    else if (id === 'debug-overlay') this.debug = !this.debug;
    else if (id.startsWith('camera-recall-')) this.camera.recallSpot(Number(id.slice('camera-recall-'.length)) - 5);
    else if (id.startsWith('camera-save-')) this.camera.saveSpot(Number(id.slice('camera-save-'.length)) - 5);
    else if (id.startsWith('group-recall-')) this.recallGroup(Number(id.slice('group-recall-'.length)));
    else if (id.startsWith('group-set-')) this.setGroup(Number(id.slice('group-set-'.length)), chord.steal === true || key.alt);
    else if (id.startsWith('group-add-')) this.addGroup(Number(id.slice('group-add-'.length)));
    else if (id === 'move') this.targeting = 'move';
    else if (id === 'attack') this.targeting = 'attack';
    else if (id === 'patrol') this.targeting = 'patrol';
    else if (id === 'build') this.buildMenu = true;
    else if (id === 'back') this.buildMenu = false;
    else if (id === 'gather') this.targeting = 'gather';
    else if (id === 'rally') this.targeting = 'rally';
    else if (id === 'stop') this.orderUnits({ type: 'stop', x: 0, y: 0, targetId: 0, seamId: 0 });
    else if (id === 'hold') this.orderUnits({ type: 'hold', x: 0, y: 0, targetId: 0, seamId: 0 });
    else if (id === 'return') this.orderUnits({ type: 'return', x: this.world.stake?.x ?? 0, y: this.world.stake?.y ?? 0, targetId: 0, seamId: 0 });
    else if (id === 'cancel') {
      if (this.nest) {
        this.nest = '';
        this.schemaArm = null;
        return;
      }
      this.cancelSelection();
    }
    else if (id === 'demolish') this.armDemolish();
    else if (id === 'train-rigger') this.train('rigger');
    else if (id === 'train-carbine') this.train('carbine');
    else if (id === 'train-sighter') this.train('sighter');
    else if (id === 'train-mortar') this.train('mortar');
    else if (id === 'train-gaff') this.train('gaff');
    else if (id === 'flare') this.targeting = 'flare';
    else if (id === 'deploy') this.world.issueDeploy(this.selected);
    else if (id === 'lamp') this.targeting = 'lamp';
    else if (id === 'economy') this.economy = !this.economy;
    else if (id === 'lock-all-gates') this.world.issueLockAll();
    else if (id === 'brace') this.world.issueBrace(this.selected);
    else if (id === 'build-billet') this.armBuild('billet');
    else if (id === 'build-yard') this.armBuild('yard');
    else if (id === 'build-range') this.armBuild('range');
    else if (id === 'build-sconce') this.armBuild('sconce');
    else if (id === 'build-derrick') this.armBuild('derrick');
    else if (id === 'build-cairn') this.armBuild('cairn');
    else if (id === 'build-ledger') this.armBuild('ledger');
    else if (id === 'build-pit') this.armBuild('pit');
    else if (id === 'build-wattle' || id === 'build-trench' || id === 'build-trench-deep') {
      this.lineBuild = id === 'build-trench' ? 'trench' : id === 'build-trench-deep' ? 'trench-deep' : 'wattle';
      this.wattleFrom = null;
      this.targeting = 'wattle';
    }
    else if (id === 'build-ashlar') this.armBuild('ashlar');
    else if (id === 'open-drills') this.nest = 'drills';
    else if (id === 'open-schemas') this.nest = 'schemas';
    else if (id === 'drill-next') this.world.issueResearch(`drill-${this.world.drillLevel + 1}`);
    else if (id.startsWith('learn-')) this.armSchema(id.slice(6));
    else if (id === 'redig') this.selected.forEach((trenchId) => this.world.redigTrench(trenchId));
    else if (id === 'spike') this.selected.forEach((trenchId) => this.world.spikeTrench(trenchId));
    else if (id === 'drop-pearl') this.selected.forEach((unitId) => this.world.dropCarried(unitId));
    else if (id === 'hook') this.selected.forEach((unitId) => this.world.hookEnemy(unitId));
    else if (id === 'star-shell') this.selected.forEach((unitId) => this.world.starShell(unitId));
    else if (id === 'upgrade-chain') this.upgradeSelected('chain');
    else if (id === 'upgrade-transit') this.upgradeSelected('transit');
    else if (id === 'upgrade-cauter') this.upgradeSelected('cauter');
    else if (id === 'repair') this.targeting = 'repair';
    else if (id === 'build-gate') this.gateSelected();
    else if (id === 'lock-gate') this.selected.forEach((gateId) => this.world.issueLock(gateId));
    else if (id === 'upgrade-hail') this.upgradeSelected('hail');
    else if (id === 'upgrade-lens') this.upgradeSelected('lens');
    else if (id === 'upgrade-pitch') this.upgradeSelected('pitch');
    else if (id === 'call-early') this.callEarly();
  }

  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    const now = performance.now();
    if (now < this.wheelLock) return;
    this.wheelAcc += wheelDelta(event);
    const step = this.data.view.wheelUnitsPerStep;
    if (Math.abs(this.wheelAcc) >= step) {
      this.camera.zoomAt(event.clientX, event.clientY, this.wheelAcc > 0 ? -1 : 1);
      this.wheelAcc = 0;
      this.wheelLock = now + this.data.view.wheelLockoutMs;
    }
  }

  private onPointerDown(event: PointerEvent): void {
    this.audio.unlock();
    this.pointer.inside = true;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    this.shift = event.shiftKey;
    this.inputStamp = performance.now();
    if (event.button === 1) {
      this.middle = true;
      this.pointer.sx = event.clientX;
      this.pointer.sy = event.clientY;
      this.pointer.dragged = false;
      this.app.canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    const ui = this.ui.find((rect) => this.inHud(event.clientX, event.clientY, rect));
    if (event.button === 0 && ui) {
      this.onUi(ui, event);
      return;
    }
    if (event.button === 2) {
      const pane = this.camera.pane;
      const onMinimap = this.ui.some((rect) => rect.id === 'minimap' && this.inHud(event.clientX, event.clientY, rect));
      if (!onMinimap && !pointIn(event.clientX, event.clientY, pane.x, pane.y, pane.w, pane.h)) return;
      const dragging = this.targeting === 'wattle' || this.targeting === 'build' || this.wattleFrom !== null;
      this.wattleFrom = null;
      if (this.targeting) this.targeting = null;
      if (dragging) return;
      this.rightClick(event);
      return;
    }
    if (event.button === 0) {
      if (this.menu) {
        this.menu = false;
        return;
      }
      const pane = this.camera.pane;
      if (!pointIn(event.clientX, event.clientY, pane.x, pane.y, pane.w, pane.h)) return;
      if (this.targeting === 'wattle') {
        const world = this.camera.screenToWorld(event.clientX, event.clientY);
        this.wattleFrom = { x: Math.floor(world.x), y: Math.floor(world.y) };
        this.pointer.down = true;
        this.pointer.dragged = false;
        this.box = null;
        return;
      }
      this.pointer.down = true;
      this.pointer.button = 0;
      this.pointer.sx = event.clientX;
      this.pointer.sy = event.clientY;
      this.pointer.dragged = false;
      this.box = null;
    }
  }

  private onPointerMove(event: PointerEvent): void {
    const prevX = this.pointer.x;
    const prevY = this.pointer.y;
    this.pointer.inside = true;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    this.shift = event.shiftKey;
    if (this.miniDrag) {
      const rect = this.ui.find((item) => item.id === 'minimap');
      if (rect) this.camera.centerOn(this.minimapToWorld(event.clientX, event.clientY, rect).x, this.minimapToWorld(event.clientX, event.clientY, rect).y);
      return;
    }
    if (this.middle) {
      const dx = event.clientX - prevX;
      const dy = event.clientY - prevY;
      if (!this.pointer.dragged && Math.hypot(event.clientX - this.pointer.sx, event.clientY - this.pointer.sy) < this.data.view.middleGrabPx) return;
      this.pointer.dragged = true;
      this.camera.panPixels(-dx, -dy);
      return;
    }
    if (!this.pointer.down || this.targeting === 'wattle') return;
    const dist = Math.hypot(event.clientX - this.pointer.sx, event.clientY - this.pointer.sy);
    if (dist > this.data.view.boxDragPx) {
      this.pointer.dragged = true;
      this.box = { x: this.pointer.sx, y: this.pointer.sy, x2: event.clientX, y2: event.clientY };
    }
  }

  private onPointerUp(event: PointerEvent): void {
    if (event.button === 1) {
      this.middle = false;
      this.pointer.dragged = false;
      return;
    }
    this.miniDrag = false;
    if (event.button === 0 && this.targeting === 'wattle' && this.wattleFrom) {
      this.pointer.down = false;
      this.placeWattle();
      return;
    }
    if (event.button !== 0 || !this.pointer.down) return;
    this.pointer.down = false;
    this.pressedCommand = '';
    const dragged = this.pointer.dragged;
    this.pointer.dragged = false;
    const box = this.box;
    this.box = null;
    if (dragged && box && this.targeting !== 'wattle' && this.targeting !== 'build') {
      this.boxSelect(box, event.shiftKey);
      return;
    }
    if (this.targeting) {
      this.leftTarget(event);
      return;
    }
    this.leftSelect(event);
  }

  private onUi(rect: Rect, event: PointerEvent): void {
    this.audio.play('ui.button');
    if (rect.id === 'idle-chip') {
      if (event.ctrlKey) this.selectIdle(true);
      else this.cycleIdle();
      return;
    }
    if (rect.id.startsWith('base-')) {
      const base = this.world.byId(Number(rect.id.slice(5)));
      if (base) this.camera.centerOn(base.x, base.y);
      return;
    }
    if (rect.id.startsWith('slot-')) this.economy = true;
    if (rect.id.startsWith('pick-')) {
      this.portraitClick(Number(rect.id.slice(5)), event);
      return;
    }
    if (rect.id === 'menu') this.menu = !this.menu;
    else if (rect.id === 'resume') this.menu = false;
    else if (rect.id === 'fullscreen') void this.fullscreen();
    else if (rect.id === 'click-areas') this.showClicks = !this.showClicks;
    else if (rect.id === 'scheme') {
      this.scheme = this.scheme === 'grid' ? 'mnemonic' : 'grid';
      const current = localStorage.getItem('lantern-line-keys');
      const parsed = current ? (JSON.parse(current) as { overrides?: object }) : {};
      localStorage.setItem('lantern-line-keys', JSON.stringify({ ...parsed, scheme: this.scheme }));
    } else if (rect.id === 'continue') {
      this.world.issueContinue();
      this.victorySealed = false;
    } else if (rect.id === 'restart') this.restart();
    else if (rect.id.startsWith('vol-')) {
      const channel = rect.id.slice(4);
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.x) / rect.w));
      this.audio.setVolume(channel, ratio);
    } else if (rect.id.startsWith('scale-')) this.setUiScale(Number(rect.id.slice('scale-'.length)));
    else if (rect.id.startsWith('queue-')) {
      const parts = rect.id.split('-');
      this.world.issueCancel(Number(parts[2]), Number(parts[1]));
    }
    else if (rect.command) {
      this.pressedCommand = rect.command;
      this.dispatchCommand(rect.command, { match: 'char', key: '' }, normalizeKey(new KeyboardEvent('keydown', { shiftKey: event.shiftKey })));
    }
    else if (rect.id === 'minimap') {
      this.miniDrag = event.button === 0 && this.targeting !== 'attack' && this.targeting !== 'move';
      this.minimapPointer(event, event.button === 2);
    }
  }

  private minimapPointer(event: PointerEvent, right: boolean): void {
    const rect = this.ui.find((item) => item.id === 'minimap');
    if (!rect) return;
    const world = this.minimapToWorld(event.clientX, event.clientY, rect);
    if (right || this.targeting === 'move') {
      this.orderUnits({ type: 'move', x: world.x, y: world.y, targetId: 0, seamId: 0 }, this.shift);
      this.mark(world.x, world.y);
    } else if (this.targeting === 'attack') {
      this.orderUnits({ type: 'attackMove', x: world.x, y: world.y, targetId: 0, seamId: 0 }, true);
      this.targeting = null;
      this.mark(world.x, world.y, 0xe0484a);
    } else this.camera.centerOn(world.x, world.y);
  }

  private minimapToWorld(sx: number, sy: number, rect: Rect): { x: number; y: number } {
    const bounds = mapIsoBounds(this.world.width, this.world.height, 0);
    const ix = bounds.minX + ((sx - rect.x) / rect.w) * bounds.width;
    const iy = bounds.minY + ((sy - rect.y) / rect.h) * bounds.height;
    const a = ix / 32;
    const b = iy / 16;
    return { x: (b + a) / 2, y: (b - a) / 2 };
  }

  private leftSelect(event: PointerEvent): void {
    const hit = this.pick(event.clientX, event.clientY);
    const now = performance.now();
    if (!hit) {
      const cleared = clearedIfEmpty(this.selected, []);
      if (cleared) this.setSelection(cleared);
      return;
    }
    if (event.shiftKey) {
      this.toggle(hit.id);
      return;
    }
    const same = this.lastClick.id === hit.id && now - this.lastClick.at < this.data.view.doubleTapMs;
    this.lastClick = { id: hit.id, at: now };
    if ((same || event.ctrlKey || event.metaKey) && hit.team === 'player') this.selectVisible(hit.kind);
    else this.setSelection([hit.id]);
  }

  /** Drop the dragged Wattle line. */
  private placeWattle(): void {
    if (!this.wattleFrom) return;
    const world = this.camera.screenToWorld(this.pointer.x, this.pointer.y);
    const end = snapEnd(this.wattleFrom, { x: Math.floor(world.x), y: Math.floor(world.y) });
    this.world.issueBuild(this.lineBuild, lineTiles(this.wattleFrom.x + 0.5, this.wattleFrom.y + 0.5, end.x + 0.5, end.y + 0.5));
    this.wattleFrom = null;
    this.targeting = null;
    this.audio.play('ui.order_tick');
  }

  private leftTarget(event: PointerEvent): void {
    const world = this.camera.screenToWorld(event.clientX, event.clientY);
    const hit = this.pick(event.clientX, event.clientY);
    const queue = event.shiftKey;
    if (this.targeting === 'build') {
      this.world.issueBuild(this.buildId, [{ x: Math.floor(world.x), y: Math.floor(world.y) }]);
      this.audio.play('ui.order_tick');
    } else if (this.targeting === 'flare') {
      this.world.issueFlare(world.x, world.y);
      this.audio.play('ui.order_tick');
    } else if (this.targeting === 'lamp') {
      const sighter = this.selected.map((id) => this.world.byId(id)).find((unit) => unit && unit.kind === 'sighter');
      if (sighter) this.world.issueLamp(sighter.id, world.x, world.y);
    } else if (this.targeting === 'repair' && hit) {
      this.orderUnits({ type: 'repair', x: hit.x, y: hit.y, targetId: hit.id, seamId: 0 }, queue);
    } else if (this.targeting === 'rally') {
      const node = hit && this.data.resources.nodes.includes(hit.kind) ? hit : null;
      this.world.issueRally(node ? node.x : world.x, node ? node.y : world.y, node ? node.id : 0, this.productionSelected().map((entity) => entity.id));
      this.audio.play('ui.order_tick');
      this.mark(world.x, world.y);
    } else if (this.targeting === 'attack') {
      const enemy = this.attackTarget(event.clientX, event.clientY);
      if (attackClickAction(enemy) === 'attack' && enemy) {
        this.orderUnits({ type: 'attack', x: enemy.x, y: enemy.y, targetId: enemy.id, seamId: 0 }, queue);
        this.flashes.set(enemy.id, performance.now() + 180);
      } else {
        this.orderUnits({ type: 'attackMove', x: world.x, y: world.y, targetId: 0, seamId: 0 }, queue);
        this.mark(world.x, world.y, 0xe0484a);
      }
    } else if (this.targeting === 'patrol') {
      this.orderUnits({ type: 'patrol', x: world.x, y: world.y, targetId: 0, seamId: 0 }, queue);
      this.mark(world.x, world.y);
    } else if (this.targeting === 'gather' && hit && this.data.resources.nodes.includes(hit.kind)) {
      this.orderUnits({ type: 'gather', x: hit.x, y: hit.y, targetId: 0, seamId: hit.id }, queue);
      this.mark(hit.x, hit.y);
    } else if (hit && hit.team === 'bug') {
      const shooter = this.selected.map((id) => this.world.byId(id)).find((entity) => entity && !entity.dead);
      if (shooter && !this.world.sees(shooter, hit)) {
        this.banner = { text: this.data.strings.noVision, until: performance.now() + 1200 };
        this.audio.play('ui.error');
      } else this.orderUnits({ type: 'attack', x: hit.x, y: hit.y, targetId: hit.id, seamId: 0 }, queue);
    } else {
      this.orderUnits({ type: 'move', x: world.x, y: world.y, targetId: 0, seamId: 0 }, queue);
      this.mark(world.x, world.y);
    }
    this.targeting = null;
  }

  private rightClick(event: PointerEvent): void {
    if (this.targeting === 'wattle' || this.targeting === 'build') {
      this.targeting = null;
      this.wattleFrom = null;
      return;
    }
    const hovered = this.pick(event.clientX, event.clientY);
    if (hovered?.kind === 'welt') {
      this.banner = { text: this.data.strings.weltRefuse, until: performance.now() + 1600 };
      return;
    }
    const buildings = this.productionSelected();
    const unitsSelected = this.selected.some((id) => {
      const entity = this.world.byId(id);
      return entity && !entity.dead && !entity.structure;
    });
    if (buildings.length > 0) {
      const world = this.camera.screenToWorld(event.clientX, event.clientY);
      const hit = this.pick(event.clientX, event.clientY);
      const node = hit && this.data.resources.nodes.includes(hit.kind) ? hit : null;
      this.world.issueRally(node ? node.x : world.x, node ? node.y : world.y, node ? node.id : 0, buildings.map((entity) => entity.id));
      if (!unitsSelected) {
        this.audio.play('ui.order_tick');
        this.mark(node ? node.x : world.x, node ? node.y : world.y);
        return;
      }
    }
    const minimap = this.ui.find((rect) => rect.id === 'minimap' && this.inHud(event.clientX, event.clientY, rect));
    if (minimap) {
      this.minimapPointer(event, true);
      return;
    }
    if (this.onlyStakeSelected()) {
      const world = this.camera.screenToWorld(event.clientX, event.clientY);
      const hit = this.pick(event.clientX, event.clientY);
      this.world.issueRally(hit?.kind === 'seam' ? hit.x : world.x, hit?.kind === 'seam' ? hit.y : world.y, hit?.kind === 'seam' ? hit.id : 0);
      this.audio.play('ui.order_tick');
      this.mark(world.x, world.y);
      return;
    }
    const world = this.camera.screenToWorld(event.clientX, event.clientY);
    const enemy = this.attackTarget(event.clientX, event.clientY);
    const hit = enemy ?? this.pick(event.clientX, event.clientY);
    const queue = event.shiftKey;
    const action = rightClickAction(hit, this.data.resources.nodes);
    if (action === 'attack' && hit) {
      this.orderUnits({ type: 'attack', x: hit.x, y: hit.y, targetId: hit.id, seamId: 0 }, queue);
      this.flashes.set(hit.id, performance.now() + 180);
    }
    else if (action === 'gather' && hit) {
      this.orderUnits({ type: 'gather', x: hit.x, y: hit.y, targetId: 0, seamId: hit.id }, queue);
      this.mark(hit.x, hit.y);
    } else if (action === 'return' && hit) {
      this.orderUnits({ type: 'return', x: hit.x, y: hit.y, targetId: 0, seamId: 0 }, queue);
      this.mark(hit.x, hit.y);
    } else {
      this.orderUnits({ type: 'move', x: world.x, y: world.y, targetId: 0, seamId: 0 }, queue);
      this.mark(world.x, world.y);
    }
  }

  private orderUnits(order: Order, queue = this.shift): void {
    const mortars = this.selected.some((id) => this.world.byId(id)?.kind === 'mortar');
    const ids = this.selected.filter((id) => {
      const entity = this.world.byId(id);
      if (!entity || entity.dead || entity.team !== 'player') return false;
      if (entity.kind !== 'rigger' && entity.kind !== 'carbine' && entity.kind !== 'gaff' && entity.kind !== 'mortar' && entity.kind !== 'sighter') return false;
      return true;
    });
    if (ids.length === 0) {
      if (!(order.type === 'attack' && mortars)) this.audio.play('ui.error');
      return;
    }
    this.world.issueOrder(ids, { ...order, queue });
    const now = performance.now();
    for (const id of ids) this.pulses.set(id, now + this.data.view.orderPulseMs);
    this.audio.play('ui.order_tick');
  }

  /** Why a command button is grey. An empty string means the player can use it. */
  private buttonReason(id: string): string {
    const ready = (kind: Entity['kind']) => this.world.entities.some((entity) => !entity.dead && entity.kind === kind && entity.operational);
    const unfinished = (kind: Entity['kind']) => this.world.entities.some((entity) => !entity.dead && entity.kind === kind && !entity.operational);
    if (id === 'build-yard' && (!this.world.stake || this.world.stake.dead)) return this.data.strings.requiresStake;
    if ((id === 'build-range' || id === 'build-sconce') && !ready('yard')) return this.data.strings.requiresYard;
    if ((id === 'build-ledger' || id === 'build-pit') && !ready('range')) return this.data.strings.requiresRange;
    if (id === 'build-pit' && ready('range') && !ready('derrick')) return this.data.strings.requiresDerrick;
    if (id === 'upgrade-lens' && !ready('ledger')) return this.data.strings.requiresLedger;
    if (id === 'upgrade-pitch' && !ready('pit')) return this.data.strings.requiresPit;
    if (id === 'train-gaff' && !ready('yard')) return unfinished('yard') ? this.data.strings.stillBuilding : this.data.strings.requiresYard;
    if ((id === 'train-carbine' || id === 'train-sighter') && !ready('range')) return unfinished('range') ? this.data.strings.stillBuilding : this.data.strings.requiresRange;
    if (id === 'train-mortar' && !ready('pit')) return unfinished('pit') ? this.data.strings.stillBuilding : this.data.strings.requiresPit;
    if (id === 'lamp') {
      const lamps = this.world.entities.filter((entity) => !entity.dead && entity.kind === 'lamp').length;
      if (lamps >= this.data.phase3.lampMax) return this.data.strings.lampsFull;
    }
    if (id.startsWith('upgrade-')) {
      const sconce = this.selected.map((sid) => this.world.byId(sid)).find((entity) => entity && entity.kind === 'sconce' && !entity.dead);
      if (sconce && sconce.constructLeft > 0) return this.data.strings.stillBuilding;
      if (sconce?.pathName) return this.data.strings.alreadyChosen;
    }
    const bill = this.billFor(id);
    if (!bill) return '';
    if (bill.s > 0 && this.world.previewSinter() < bill.s) return this.data.strings.notEnoughSinter;
    if (bill.d > 0 && this.world.sedge < bill.d) return this.data.strings.notEnoughSedge;
    if (bill.n > 0 && this.world.naphtha < bill.n) return this.data.strings.notEnoughNaphtha;
    return '';
  }

  private train(unit: string): void {
    const hostKind = unit === 'gaff' ? 'yard' : unit === 'carbine' || unit === 'sighter' ? 'range' : unit === 'mortar' ? 'pit' : 'stake';
    const chosen = this.selected
      .map((id) => this.world.byId(id))
      .filter((entity): entity is Entity => !!entity && !entity.dead && entity.kind === hostKind && entity.operational);
    const pool = chosen.length > 0
      ? chosen
      : this.world.entities.filter((entity) => !entity.dead && entity.kind === hostKind && entity.operational);
    if (pool.length === 0) {
      const pending = this.world.entities.some((entity) => !entity.dead && entity.kind === hostKind && !entity.operational);
      const missing = hostKind === 'range' ? this.data.strings.requiresRange : hostKind === 'yard' ? this.data.strings.requiresYard : hostKind === 'pit' ? this.data.strings.requiresPit : this.data.strings.requiresStake;
      this.banner = { text: pending ? this.data.strings.stillBuilding : missing, until: performance.now() + 2200 };
      return;
    }
    const ids = pool.map((entity) => entity.id);
    const presses = this.shift ? 5 : 1;
    let placed = 0;
    for (let n = 0; n < presses; n++) {
      const id = this.world.bestTrainBuilding(unit, ids);
      const host = id ? this.world.byId(id) : undefined;
      if (!host) break;
      this.world.issueTrain(unit, 1, host.kind === 'stake' ? 0 : host.id);
      placed++;
    }
    if (placed > 0) this.audio.play('ui.button');
  }

  private armBuild(id: string): void {
    const reason = this.buttonReason(`build-${id}`);
    if (reason) {
      this.banner = { text: reason, until: performance.now() + 2200 };
      return;
    }
    this.buildId = id;
    this.targeting = 'build';
    this.banner = { text: this.data.strings.placeHint, until: performance.now() + 2200 };
  }

  /** Cost, time, and the one-line description. Numbers come from the data files. */
  private billFor(id: string): Bill | null {
    const trains = [
      ...this.data.stake.trains,
      ...Object.values(this.data.structures).flatMap((structure) => structure.trains ?? []),
    ];
    const train = trains.find((entry) => entry.command === id);
    if (train) {
      const unit = this.data.units[train.unit];
      return {
        s: train.cost, d: 0, n: 0, time: train.time,
        supply: unit?.supply ?? 1, grants: 0, requires: '',
        blurb: this.data.blurbs[train.unit] ?? '',
      };
    }
    if (id.startsWith('build-')) {
      const def = this.data.structures[id.slice('build-'.length)];
      if (!def) return null;
      const kind = id.slice('build-'.length);
      return {
        s: def.costS, d: def.costD, n: def.costN, time: def.time,
        supply: 0, grants: def.supplyProvided, requires: def.requires,
        blurb: this.data.blurbs[kind] ?? '',
      };
    }
    if (id.startsWith('upgrade-')) {
      const path = id.slice('upgrade-'.length);
      const def = this.data.structures.sconce?.paths?.[path];
      if (!def) return null;
      return {
        s: def.costS, d: def.costD, n: def.costN, time: def.time,
        supply: 0, grants: 0, requires: '',
        blurb: this.data.blurbs[path] ?? '',
      };
    }
    if (id === 'flare') return { s: 0, d: 0, n: 0, time: 0, supply: 0, grants: 0, requires: '', blurb: this.data.blurbs.flare };
    return null;
  }

  private tipLines(label: string, key: string, bill: Bill | null, fallback: string, reason: string): { text: string; color: number }[] {
    const lines: { text: string; color: number }[] = [
      { text: label, color: 0xf4efe4 },
      { text: key, color: 0xe8b030 },
    ];
    if (bill) {
      const costs: string[] = [];
      if (bill.s > 0) costs.push(`${bill.s} ${this.data.strings.sinter}`);
      if (bill.d > 0) costs.push(`${bill.d} ${this.data.strings.sedge}`);
      if (bill.n > 0) costs.push(`${bill.n} ${this.data.strings.naphtha}`);
      if (costs.length) lines.push({ text: costs.join('   '), color: 0xfff4c8 });
      if (bill.supply > 0) lines.push({ text: `${this.data.strings.supply} ${bill.supply}`, color: 0xc9d4dc });
      if (bill.grants > 0) lines.push({ text: `${this.data.strings.supply} +${bill.grants}`, color: 0xc9d4dc });
      if (bill.time > 0) lines.push({ text: `${(bill.time / this.world.data.sim.tickHz).toFixed(1)}s`, color: 0xc9d4dc });
      if (bill.requires === 'stake' && reason !== this.data.strings.requiresStake) lines.push({ text: this.data.strings.requiresStake, color: 0xc9d4dc });
      if (bill.requires === 'yard' && reason !== this.data.strings.requiresYard) lines.push({ text: this.data.strings.requiresYard, color: 0xc9d4dc });
    }
    lines.push({ text: bill?.blurb || fallback, color: 0xf4efe4 });
    if (reason) lines.push({ text: reason, color: 0xe03c38 });
    return lines;
  }

  private drawTip(cssW: number, cssH: number): void {
    if (this.tip.length === 0) return;
    const { scale, edge } = this.layout;
    const font = Math.round(13 * scale);
    const width = Math.round(280 * scale);
    const pad = Math.round(8 * scale);
    const wrapped = this.tip.flatMap((line) => wrapText(line.text, width - pad * 2, font).map((part) => ({ text: part, color: line.color })));
    const height = wrapped.length * (font + 4) + pad * 2;
    const px = this.pointer.x - this.hud.position.x;
    const py = this.pointer.y - this.hud.position.y;
    let x = px + 16;
    let y = py - height - 12;
    if (x + width > cssW - edge) x = cssW - edge - width;
    if (x < edge) x = edge;
    if (y < edge) y = py + 16;
    if (y + height > cssH - edge) y = cssH - edge - height;
    const g = new Graphics();
    g.roundRect(x, y, width, height, 4).fill({ color: 0x16130f, alpha: 0.96 });
    g.roundRect(x, y, width, height, 4).stroke({ width: 1, color: 0x3ed0c8 });
    this.hud.addChild(g);
    wrapped.forEach((line, i) => {
      this.hud.addChild(text(line.text, x + pad, y + pad + i * (font + 4), font, line.color, 0, 0));
    });
  }

  /** 0 at the start of a job, 1 when it finishes. Null when nothing is in progress. */
  private workRatio(entity: Entity): number | null {
    if (entity.constructTotal > 0 && entity.constructLeft > 0) return 1 - entity.constructLeft / entity.constructTotal;
    const queue = this.world.queueView(entity);
    if (queue.length > 0 && queue[0].total > 0) return 1 - queue[0].remaining / queue[0].total;
    const repairing = this.world.entities.some((unit) => !unit.dead && unit.job === 'repair' && unit.seamId === entity.id);
    if (repairing && entity.maxHp > 0 && entity.hp < entity.maxHp) return entity.hp / entity.maxHp;
    return null;
  }

  /** Grab hand over a resource when Riggers are selected. */
  private updateCursor(): void {
    const riggers = this.selected.some((id) => {
      const entity = this.world.byId(id);
      return !!entity && !entity.dead && entity.kind === 'rigger';
    });
    const hit = this.pointer.inside ? this.pick(this.pointer.x, this.pointer.y) : null;
    const gather = riggers && !!hit && !hit.dead && this.data.resources.nodes.includes(hit.kind);
    const welt = hit?.kind === 'welt';
    this.app.canvas.style.cursor = this.targeting === 'attack' ? 'crosshair' : welt ? 'not-allowed' : gather ? 'grab' : 'default';
  }

  private inHud(px: number, py: number, rect: Rect): boolean {
    return pointIn(px - this.hud.position.x, py - this.hud.position.y, rect.x, rect.y, rect.w, rect.h);
  }

  private setUiScale(scale: number): void {
    if (!this.data.view.uiScales.includes(scale)) return;
    this.uiScale = scale;
    localStorage.setItem('lantern-line-ui-scale', String(scale));
    this.resize();
  }

  private gateSelected(): void {
    for (const id of this.selected) this.world.issueGate(id);
  }

  /** First press arms the Schema. The second press, or Enter, pays for it. */
  private armSchema(id: string): void {
    const now = performance.now();
    if (this.schemaArm && this.schemaArm.id === id && now < this.schemaArm.until) {
      this.world.issueResearch(id);
      this.schemaArm = null;
      return;
    }
    this.schemaArm = { id, until: now + this.data.phase3b.research.confirmSeconds * 1000 };
    const schema = this.data.phase3b.research.schemas[id as keyof typeof this.data.phase3b.research.schemas];
    const pearls = schema?.pearls ?? 1;
    this.banner = { text: `Learn ${id} for ${pearls} Pearl? Press again or Enter. Esc cancels`, until: this.schemaArm.until };
  }

  private upgradeSelected(path: string): void {
    const reason = this.buttonReason(`upgrade-${path}`);
    if (reason) {
      this.banner = { text: reason, until: performance.now() + 2200 };
      return;
    }
    for (const id of this.selected) this.world.issueUpgrade(id, path);
  }

  private callEarly(): void {
    const now = performance.now();
    if (now - this.callTap < 450) {
      this.world.issueCallEarly();
      this.callTap = 0;
      this.audio.play('ui.order_tick');
    } else {
      this.callTap = now;
    }
  }

  private cancelSelection(): void {
    const building = this.selected.map((id) => this.world.byId(id)).find((entity) => entity && entity.constructLeft > 0);
    if (building) {
      this.world.issueCancelBuild(building.id);
      return;
    }
    const trainers = this.productionSelected().filter((entity) => {
      const queued = entity.kind === 'stake' ? this.world.production.length : entity.queue.length;
      return queued > 0;
    });
    if (trainers.length === 0) return;
    this.world.cancelNewest(trainers.map((entity) => entity.id));
  }

  private boxSelect(box: { x: number; y: number; x2: number; y2: number }, additive: boolean): void {
    const rect = { x: Math.min(box.x, box.x2), y: Math.min(box.y, box.y2), w: Math.abs(box.x2 - box.x), h: Math.abs(box.y2 - box.y) };
    const units = this.world.entities.filter((entity) => {
      if (entity.dead || entity.team !== 'player' || entity.structure) return false;
      if (entity.kind !== 'rigger' && entity.kind !== 'carbine' && entity.kind !== 'gaff' && entity.kind !== 'mortar' && entity.kind !== 'sighter') return false;
      const p = this.camera.worldToScreen(entity.x, entity.y);
      const radii = ellipseRadii(entity.radius);
      return ellipseHits(p.x, p.y, radii.a * this.camera.zoom, radii.b * this.camera.zoom, rect);
    });
    let picked = units;
    if (picked.length === 0) {
      picked = this.world.entities.filter((entity) => {
        if (entity.dead || entity.team !== 'player' || !entity.structure || entity.kind === 'seam' || entity.kind === 'thicket') return false;
        if (this.data.view.unpickable.includes(entity.kind)) return false;
        const p = this.camera.worldToScreen(entity.x, entity.y);
        return pointIn(p.x, p.y, rect.x, rect.y, rect.w, rect.h);
      });
    }
    if (picked.length === 0) {
      const cleared = clearedIfEmpty(this.selected, []);
      if (cleared) this.setSelection(cleared);
      return;
    }
    const ids = picked.map((entity) => entity.id);
    this.setSelection(additive ? unique([...this.selected, ...ids]) : ids);
  }

  private pick(sx: number, sy: number): Entity | null {
    const hits = this.world.entities.filter((entity) => {
      if (!this.visibleEntity(entity) || (entity.dead && entity.kind !== 'stake')) return false;
      if (this.data.view.unpickable.includes(entity.kind)) return false;
      const rect = this.hitRect(entity);
      return pointIn(sx, sy, rect.x, rect.y, rect.w, rect.h);
    });
    hits.sort((a, b) => worldToIso(b.x, b.y).y - worldToIso(a.x, a.y).y);
    let padded: Entity | null = null;
    for (const entity of hits) {
      const solid = this.opaqueAt(entity, sx, sy);
      if (solid === true) return entity;
      if (solid === null && this.insideSprite(entity, sx, sy)) return entity;
      if (!padded && this.smallPad(entity)) padded = entity;
    }
    return padded;
  }

  /** An enemy under the cursor, including the padded hit box a clear pixel used to miss. */
  private attackTarget(sx: number, sy: number): Entity | null {
    const picked = this.pick(sx, sy);
    if (picked && !picked.dead && picked.team === 'bug') return picked;
    const hits = this.world.entities.filter((entity) => {
      if (entity.dead || entity.team !== 'bug' || !this.visibleEntity(entity)) return false;
      const rect = this.hitRect(entity);
      return pointIn(sx, sy, rect.x, rect.y, rect.w, rect.h);
    });
    hits.sort((a, b) => worldToIso(b.x, b.y).y - worldToIso(a.x, a.y).y);
    return hits[0] ?? null;
  }

  /** True when the pointer is on a drawn pixel. Null when the picture cannot be read. */
  private opaqueAt(entity: Entity, sx: number, sy: number): boolean | null {
    const rect = this.spriteRect(entity);
    if (!pointIn(sx, sy, rect.x, rect.y, rect.w, rect.h)) return false;
    const id = spriteId(entity);
    const frame = this.picture(entity, id, this.displayAnim(entity), facingName(entity.facing), this.animClock);
    const source = frame.texture?.source?.resource as CanvasImageSource | undefined;
    if (!source || !frame.texture) return null;
    const localX = Math.floor(((sx - rect.x) / rect.w) * frame.texture.frame.width);
    const localY = Math.floor(((sy - rect.y) / rect.h) * frame.texture.frame.height);
    const canvas = pickCanvas();
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.drawImage(source, frame.texture.frame.x + localX, frame.texture.frame.y + localY, 1, 1, 0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data[3] >= 128;
    } catch {
      return null;
    }
  }

  private insideSprite(entity: Entity, sx: number, sy: number): boolean {
    const rect = this.spriteRect(entity);
    return pointIn(sx, sy, rect.x, rect.y, rect.w, rect.h);
  }

  private smallPad(entity: Entity): boolean {
    const metrics = this.library.metrics(spriteId(entity));
    const zoom = this.camera.zoom;
    return metrics.cell[0] * zoom < this.minClick() || metrics.cell[1] * zoom < this.minClick();
  }

  private minClick(): number {
    return this.data.view.selectionMinPx * this.uiScale;
  }

  private spriteRect(entity: Entity): Rect {
    const metrics = this.library.metrics(spriteId(entity));
    const p = this.camera.worldToScreen(entity.x, entity.y);
    const zoom = this.camera.zoom;
    const sw = metrics.cell[0] * zoom;
    const sh = metrics.cell[1] * zoom;
    const ax = metrics.pivot[0] / metrics.cell[0];
    const ay = metrics.pivot[1] / metrics.cell[1];
    return { x: p.x - ax * sw, y: p.y - ay * sh, w: sw, h: sh, id: '' };
  }

  private hitRect(entity: Entity): Rect {
    const body = this.spriteRect(entity);
    const pad = this.data.view.selectionPadPx;
    const min = this.minClick();
    let x = body.x - pad;
    let y = body.y - pad;
    let w = body.w + pad * 2;
    let h = body.h + pad * 2;
    if (w < min) {
      x -= (min - w) / 2;
      w = min;
    }
    if (h < min) {
      y -= (min - h) / 2;
      h = min;
    }
    return { x, y, w, h, id: '' };
  }

  private setSelection(ids: number[]): void {
    const changed = ids.join(',') !== this.selected.join(',');
    this.selected = ids;
    const kinds = unique(ids.map((id) => this.world.byId(id)?.kind).filter((kind): kind is Entity['kind'] => !!kind));
    if (!this.activeKind || !kinds.includes(this.activeKind)) this.activeKind = kinds[0] ?? null;
    if (this.activeKind !== 'rigger') this.buildMenu = false;
    if (changed) this.audio.play('ui.select');
  }

  private toggle(id: number): void {
    if (this.selected.includes(id)) this.setSelection(this.selected.filter((item) => item !== id));
    else this.setSelection([...this.selected, id]);
  }

  private selectVisible(kind: Entity['kind']): void {
    const ids = this.world.entities.filter((entity) => entity.kind === kind && entity.team === 'player' && !entity.dead && this.onScreen(entity)).map((entity) => entity.id);
    this.setSelection(ids);
  }

  private selectArmy(): void {
    this.setSelection(
      this.world.entities
        .filter((entity) => !entity.dead && entity.team === 'player' && (entity.kind === 'gaff' || entity.kind === 'carbine' || entity.kind === 'mortar' || entity.kind === 'sighter'))
        .map((entity) => entity.id),
    );
  }

  private portraitClick(id: number, event: PointerEvent): void {
    const entity = this.world.byId(id);
    if (!entity) return;
    if (event.shiftKey) {
      this.setSelection(this.selected.filter((item) => item !== id));
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      this.setSelection(this.selected.filter((item) => this.world.byId(item)?.kind === entity.kind));
      return;
    }
    this.setSelection([id]);
  }

  private productionSelected(): Entity[] {
    return this.selected
      .map((id) => this.world.byId(id))
      .filter((entity): entity is Entity => !!entity && !entity.dead && (entity.kind === 'stake' || entity.kind === 'yard' || entity.kind === 'range' || entity.kind === 'pit'));
  }

  private armDemolish(): void {
    const building = this.selected.map((id) => this.world.byId(id)).find((entity) => entity && !entity.dead && entity.structure && entity.team === 'player' && entity.kind !== 'stake');
    if (!building) return;
    if (building.constructLeft > 0) {
      this.world.issueDemolish(building.id);
      this.demolishArm = null;
      return;
    }
    const now = performance.now();
    if (this.demolishArm && this.demolishArm.id === building.id && now < this.demolishArm.until) {
      this.world.issueDemolish(building.id);
      this.demolishArm = null;
      return;
    }
    this.demolishArm = { id: building.id, until: now + this.data.sim.demolishConfirmSeconds * 1000 };
    this.banner = { text: 'Press X again to demolish. Buildings refund nothing; barriers return half.', until: now + 2200 };
  }

  private idleRiggers(): Entity[] {
    const need = Math.round(this.data.sim.idleChipSeconds * this.world.data.sim.tickHz);
    return this.world.entities.filter((entity) => entity.kind === 'rigger' && !entity.dead && (entity.stalled || entity.idleTicks >= need));
  }

  private selectIdle(all: boolean): void {
    const idle = this.idleRiggers();
    if (all) this.setSelection(idle.map((entity) => entity.id));
    else this.cycleIdle();
  }

  private cycleIdle(): void {
    const idle = this.idleRiggers();
    if (idle.length === 0) return;
    const current = idle.findIndex((entity) => this.selected.length === 1 && this.selected[0] === entity.id);
    const next = idle[(current + 1) % idle.length];
    this.setSelection([next.id]);
    this.camera.centerOn(next.x, next.y);
  }

  private cycleType(): void {
    const kinds = unique(this.selected.map((id) => this.world.byId(id)?.kind).filter((kind): kind is Entity['kind'] => kind === 'rigger' || kind === 'carbine' || kind === 'gaff'));
    if (kinds.length < 2 || !this.activeKind) return;
    const index = kinds.indexOf(this.activeKind);
    this.activeKind = kinds[(index + 1) % kinds.length] ?? null;
  }

  private centerSelection(): void {
    const entities = this.selected.map((id) => this.world.byId(id)).filter((entity): entity is Entity => !!entity && !entity.dead);
    if (entities.length === 0) return;
    const x = entities.reduce((sum, entity) => sum + entity.x, 0) / entities.length;
    const y = entities.reduce((sum, entity) => sum + entity.y, 0) / entities.length;
    this.camera.centerOn(x, y);
  }

  private setGroup(n: number, steal: boolean): void {
    if (steal) {
      for (let i = 1; i < this.groups.length; i++) this.groups[i] = this.groups[i].filter((id) => !this.selected.includes(id));
    } else if (!localStorage.getItem(GROUP_HINT)) {
      localStorage.setItem(GROUP_HINT, '1');
      this.hintUntil = performance.now() + 6000;
    }
    this.groups[n] = this.selected.slice();
    this.audio.play('ui.button');
  }

  private addGroup(n: number): void {
    this.groups[n] = unique([...this.groups[n], ...this.selected]);
  }

  private recallGroup(n: number): void {
    const ids = this.groups[n].filter((id) => {
      const entity = this.world.byId(id);
      return entity && !entity.dead;
    });
    this.groups[n] = ids;
    if (ids.length === 0) return;
    this.setSelection(ids);
    const now = performance.now();
    if (this.lastGroup.n === n && now - this.lastGroup.at < this.data.view.doubleTapMs) this.centerSelection();
    this.lastGroup = { n, at: now };
  }

  private onScreen(entity: Entity): boolean {
    const p = this.camera.worldToScreen(entity.x, entity.y);
    const pane = this.camera.pane;
    return p.x >= pane.x && p.y >= pane.y && p.x <= pane.x + pane.w && p.y <= pane.y + pane.h;
  }

  private onlyStakeSelected(): boolean {
    return this.selected.length > 0 && this.selected.every((id) => this.world.byId(id)?.kind === 'stake');
  }

  private mark(x: number, y: number, color = 0x3ed0c8): void {
    this.markers.push({ x, y, at: performance.now(), color });
    this.audio.play('ui.move_marker');
  }

  private restart(): void {
    this.world = new World(this.data, worldOptions(this.boot));
    this.outcomeSealed = false;
    this.selected = [];
    this.activeKind = null;
    this.gridVersion = -1;
    if (this.fogCtx && this.fogCanvas) this.fogCtx.clearRect(0, 0, this.fogCanvas.width, this.fogCanvas.height);
    this.fogSeen.fill(255);
    this.fogSprite.texture?.source?.update();
    this.menu = false;
    this.banner = { text: '', until: 0 };
    this.targeting = null;
    this.bursts.length = 0;
    this.hitUntil.clear();
    this.hurtUntil.clear();
    const stake = this.world.stake;
    if (stake) this.camera.centerOn(stake.x, stake.y);
  }

  private async fullscreen(): Promise<void> {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    const node = this.root as HTMLElement & { requestFullscreen?: () => Promise<void> };
    await node.requestFullscreen?.();
  }

  /** Screen rectangles for the click areas. They follow the camera and the UI scale. */
  private drawClickDebug(): void {
    const g = new Graphics();
    for (const entity of this.world.entities) {
      if (!this.visibleEntity(entity) || (entity.dead && entity.kind !== 'stake')) continue;
      const rect = this.hitRect(entity);
      g.rect(rect.x - this.hud.position.x, rect.y - this.hud.position.y, rect.w, rect.h).stroke({ width: 1, color: 0xe8b030, alpha: 0.8 });
    }
    this.hud.addChild(g);
  }
}

function tilePoly(tx: number, ty: number, lift: number, ox: number, oy: number): { x: number; y: number }[] {
  return [worldToIso(tx, ty), worldToIso(tx + 1, ty), worldToIso(tx + 1, ty + 1), worldToIso(tx, ty + 1)].map((p) => ({
    x: p.x + ox,
    y: p.y + oy - lift,
  }));
}

function fillPoly(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], color: string): void {
  const cx = pts.reduce((sum, p) => sum + p.x, 0) / pts.length;
  const cy = pts.reduce((sum, p) => sum + p.y, 0) / pts.length;
  const grow = 0.8;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const x = p.x + (dx / len) * grow;
    const y = p.y + (dy / len) * grow;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function dashEllipse(g: Graphics, x: number, y: number, a: number, b: number, width: number, color: number): void {
  const steps = 48;
  for (let i = 0; i < steps; i += 2) {
    const t0 = (i / steps) * Math.PI * 2;
    const t1 = ((i + 1) / steps) * Math.PI * 2;
    g.moveTo(x + Math.cos(t0) * a, y + Math.sin(t0) * b);
    g.lineTo(x + Math.cos(t1) * a, y + Math.sin(t1) * b);
  }
  g.stroke({ width, color });
}

function text(value: string, x: number, y: number, size: number, color: number, ax = 0, ay = 0): Text {
  const node = new Text({
    text: value,
    resolution: Math.max(2, window.devicePixelRatio || 1),
    style: { fontFamily: 'Segoe UI, Tahoma, sans-serif', fontSize: Math.max(8, Math.round(size)), fill: color },
  });
  node.anchor.set(ax, ay);
  node.position.set(Math.round(x), Math.round(y));
  node.roundPixels = true;
  return node;
}

function readUiScale(): number {
  const raw = localStorage.getItem('lantern-line-ui-scale');
  if (raw === '1' || raw === '1.25' || raw === '1.5') return Number(raw);
  return 1;
}

function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function pointIn(px: number, py: number, x: number, y: number, w: number, h: number): boolean {
  return px >= x && py >= y && px <= x + w && py <= y + h;
}

function ellipseHits(cx: number, cy: number, a: number, b: number, rect: { x: number; y: number; w: number; h: number }): boolean {
  const x = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const y = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = a <= 0 ? 0 : (x - cx) / a;
  const dy = b <= 0 ? 0 : (y - cy) / b;
  return dx * dx + dy * dy <= 1;
}

function lineTiles(x1: number, y1: number, x2: number, y2: number): { x: number; y: number }[] {
  const a = { x: Math.floor(x1), y: Math.floor(y1) };
  const b = { x: Math.floor(x2), y: Math.floor(y2) };
  const tiles: { x: number; y: number }[] = [];
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    tiles.push({ x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t) });
  }
  return tiles;
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

/** Pulls the end tile onto the nearest of the eight grid directions. */
function snapEnd(from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return { ...from };
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: from.x + Math.round(Math.cos(ang) * steps), y: from.y + Math.round(Math.sin(ang) * steps) };
}

function wrapText(value: string, width: number, font: number): string[] {
  const max = Math.max(8, Math.floor(width / (font * 0.55)));
  const words = value.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

let alphaCanvas: HTMLCanvasElement | null = null;
function pickCanvas(): HTMLCanvasElement {
  if (!alphaCanvas) alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = 1;
  alphaCanvas.height = 1;
  return alphaCanvas;
}

function spriteId(entity: Entity): string {
  if (entity.sprite) return entity.sprite;
  if (entity.kind === 'seam') return 'node_sinter_seam';
  if (entity.kind === 'burr') return 'bug_burr';
  if (entity.kind === 'thicket') return 'node_sedge';
  return entity.kind;
}

function facingName(angle: number): string {
  const names = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
  let oct = Math.round(angle / (Math.PI / 4));
  oct = ((oct % 8) + 8) % 8;
  return names[oct];
}

function statLines(entity: Entity, data: GameData, world?: { tickCount: number; flareReady: number }): string[] {
  if (entity.kind === 'thicket') return [`${Math.floor(entity.seamAmount)} ${data.strings.sedge}`];
  if (entity.kind === 'seam' || entity.kind === 'vent' || entity.kind === 'hardpan' || entity.kind === 'rubble') {
    return [`${Math.floor(entity.seamAmount)} left`];
  }
  if (entity.kind === 'stake' && world) {
    const left = Math.max(0, Math.ceil((world.flareReady - world.tickCount) / data.sim.tickHz));
    return [`Sight ${data.stake.sight}`, left > 0 ? `Flare ${left}s` : 'Flare ready'];
  }
  if (entity.braced) return ['Brace on'];
  if (entity.kind === 'gaff') return [`${entity.damage} dmg`, `Reach ${entity.range}`, `Brace (B)`];
  const def = data.units[entity.kind];
  if (!def) return [];
  return [`${def.damage} dmg / ${def.cooldown} ticks`, `Range ${def.range}`, `Speed ${def.speed}`, `Sight ${def.sight}`];
}

function paintMinimap(canvas: HTMLCanvasElement, world: World, data: GameData): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const bounds = mapIsoBounds(world.width, world.height, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = data.view.colors.unexplored;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const px = (wx: number, wy: number) => {
    const iso = worldToIso(wx, wy);
    return { x: ((iso.x - bounds.minX) / bounds.width) * canvas.width, y: ((iso.y - bounds.minY) / bounds.height) * canvas.height };
  };
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const fog = world.fog[y * world.width + x];
      if (fog === 0) continue;
      const p = px(x + 0.5, y + 0.5);
      const elev = world.elevation[y * world.width + x];
      ctx.fillStyle = fog === 1 ? '#3a342c' : elev ? '#4E5A64' : '#7A6A40';
      ctx.fillRect(p.x, p.y, 2, 1);
    }
  }
  for (const entity of world.entities) {
    if (entity.dead && entity.kind !== 'stake') continue;
    const tx = Math.floor(entity.x);
    const ty = Math.floor(entity.y);
    const fog = world.fog[ty * world.width + tx] ?? 0;
    if (entity.kind === 'seam' && fog !== 0 && entity.seamAmount > 0) {
      const p = px(entity.x, entity.y);
      ctx.fillStyle = '#12161C';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      ctx.strokeStyle = '#C9D4DC';
      ctx.strokeRect(p.x - 2, p.y - 2, 4, 4);
    } else if (entity.kind === 'stake' && fog !== 0) {
      const p = px(entity.x, entity.y);
      ctx.fillStyle = '#157A80';
      ctx.fillRect(p.x - 2, p.y - 2, 5, 5);
      ctx.fillStyle = '#FFF6DC';
      ctx.fillRect(p.x, p.y, 1, 1);
    } else if (fog === 2 && entity.team === 'player' && !entity.dead) {
      const p = px(entity.x, entity.y);
      ctx.fillStyle = '#3ED0C8';
      ctx.fillRect(p.x, p.y, 2, 2);
    } else if (fog === 2 && entity.team === 'bug' && !entity.dead) {
      const p = px(entity.x, entity.y);
      ctx.fillStyle = '#C47A9A';
      ctx.fillRect(p.x, p.y, 2, 2);
    }
  }
}

function readBoot(params: URLSearchParams, match1080: boolean): Boot {
  const bonus = (params.get('bonus') ?? '').split(',').map((part) => part.trim()).filter((part) => part !== '');
  const bankText = params.get('bank') ?? bonus[0] ?? '';
  const naphthaText = params.get('naphtha') ?? (bonus.length > 1 ? bonus[1] : '');
  const wave = Math.max(0, Math.floor(Number(params.get('wave') ?? 0) || 0));
  const calm = Number(params.get('calm') ?? 1) || 1;
  const bank = bankText === '' ? null : Number(bankText);
  const naphtha = naphthaText === '' ? null : Number(naphthaText);
  const etcher = params.get('etcher') === '1';
  const plug = params.get('plug') === '1';
  const test = wave > 0 || bank !== null || naphtha !== null || params.has('calm') || etcher || plug;
  return {
    seed: Number(params.get('seed') ?? 1) || 1,
    dummies: Math.max(0, Number(params.get('dummies') ?? 0) || 0),
    bench: Math.max(0, Number(params.get('bench') ?? 0) || 0),
    match1080: params.get('match1080') === '1' || match1080,
    wave,
    bank: bank !== null && Number.isFinite(bank) ? bank : null,
    naphtha: naphtha !== null && Number.isFinite(naphtha) ? naphtha : null,
    calm,
    test,
    map: params.get('map') === '3a' ? '3a' : 'A',
    etcher,
    plug,
  };
}

function worldOptions(boot: Boot): ConstructorParameters<typeof World>[1] {
  return {
    seed: boot.seed,
    dummies: boot.dummies,
    bench: boot.bench,
    enableSpawner: boot.bench === 0,
    startWave: boot.wave > 0 ? boot.wave : undefined,
    startSinter: boot.bank ?? undefined,
    startNaphtha: boot.naphtha ?? undefined,
    calmScale: boot.calm,
    map: boot.map,
    mapText: boot.map === 'A' ? mapAText : undefined,
    etcher: boot.etcher,
    plug: boot.plug,
  };
}

/** Lower ranks stay when the effect cap is full. A rigger swing is the flash only. */
function shotRank(id: string): number {
  if (id === 'rigger-scratch') return 0;
  if (id === 'rigger') return -1;
  if (id === 'carbine' || id === 'sighter' || id === 'sconce') return 1;
  if (id === 'mortar' || id === 'splash') return 2;
  if (id === 'gaff' || id === 'burr' || id === 'fray' || id === 'scute' || id === 'scuteHardened' || id === 'quill') return 5;
  return 3;
}
