// Draws units from the art manifest, and falls back to a placeholder when an id is missing.
import { Rectangle, Texture } from 'pixi.js';
import type { GameData } from '../sim/data';

type Manifest = GameData['sprites'];
type Entry = Manifest[keyof Manifest];

export interface FrameRef {
  texture: Texture;
  flip: boolean;
}

interface ArtAsset {
  id: string;
  cell: [number, number];
  pivot: [number, number];
  directions?: string[];
  mirror_map?: Record<string, string>;
  anims?: Record<string, { file?: string; frames: number; fps?: number; loop?: boolean }>;
  autotile?: { file: string; frames: number };
  damaged?: { file: string; frames: number };
  states?: { file: string; frames: number };
  states_p3?: { file: string; frames: number };
  ground_p3?: { file: string };
  file?: string;
  marker?: { file: string; frames?: number };
}

export class SpriteLibrary {
  private readonly sheets = new Map<string, Texture>();
  private readonly frames = new Map<string, Texture[]>();
  private readonly manifest: Manifest;
  private readonly art = new Map<string, ArtAsset>();

  constructor(manifest: Manifest) {
    this.manifest = manifest;
    for (const [id, entry] of Object.entries(manifest)) {
      for (const [anim, def] of Object.entries(entry.anims)) {
        const canvas = drawPlaceholder(id, entry, anim, def.frames);
        this.install(id, anim, entry, canvas);
        void this.tryPng(id, anim, entry);
      }
    }
  }

  frame(id: string, anim: string, facing: string, time: number): FrameRef {
    const drawn = this.art.get(id);
    if (drawn) return this.artFrame(drawn, anim, facing, time);
    const entry = this.manifest[id as keyof Manifest];
    if (!entry) return { texture: Texture.WHITE, flip: false };
    const animDef = entry.anims[anim as keyof typeof entry.anims] ?? entry.anims.idle;
    const usedAnim = entry.anims[anim as keyof typeof entry.anims] ? anim : 'idle';
    const mirror = (entry.mirror as Record<string, string> | undefined)?.[facing];
    const rowName = mirror ?? facing;
    const flip = Boolean(mirror);
    const row = Math.max(0, entry.facings.indexOf(rowName as never));
    const list = this.frames.get(`${id}:${usedAnim}`) ?? [];
    const count = Math.max(1, animDef?.frames ?? list.length);
    let index = 0;
    if (animDef) {
      const raw = time * animDef.fps;
      index = animDef.loop ? Math.floor(raw) % count : Math.min(count - 1, Math.floor(raw));
    }
    const texture = list[row * count + index] ?? list[0];
    return { texture, flip };
  }

  metrics(id: string): { cell: [number, number]; pivot: [number, number] } {
    const drawn = this.art.get(id);
    if (drawn) return { cell: drawn.cell, pivot: drawn.pivot };
    const entry = this.manifest[id as keyof Manifest];
    if (entry) return { cell: entry.cell as [number, number], pivot: entry.pivot as [number, number] };
    return { cell: [32, 40], pivot: [16, 36] };
  }

  /** Column of a states, autotile, or damaged sheet. Falls back to the idle frame. */
  sheet(id: string, name: string, index: number): FrameRef {
    const list = this.frames.get(`${id}:${name}`);
    if (!list || list.length === 0) return this.frame(id, 'idle', 's', 0);
    return { texture: list[Math.max(0, Math.min(list.length - 1, index))], flip: false };
  }

  async loadArt(): Promise<void> {
    try {
      const response = await fetch('art/manifest.json');
      if (!response.ok) return;
      const manifest = (await response.json()) as { assets: ArtAsset[] };
      await Promise.all(manifest.assets.map((asset) => this.installAsset(asset)));
    } catch {
      // The placeholder art remains when the pack is missing.
    }
  }

  private install(id: string, anim: string, entry: Entry, source: CanvasImageSource): void {
    const base = Texture.from(source);
    base.source.scaleMode = 'nearest';
    const [cw, ch] = entry.cell;
    const frames = entry.anims[anim as keyof typeof entry.anims]?.frames ?? 1;
    const rows = entry.facings.length;
    const list: Texture[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < frames; col++) {
        list.push(new Texture({ source: base.source, frame: new Rectangle(col * cw, row * ch, cw, ch) }));
      }
    }
    this.frames.set(`${id}:${anim}`, list);
    this.sheets.set(`${id}:${anim}`, base);
  }

  private async tryPng(id: string, anim: string, entry: Entry): Promise<void> {
    const folder = entry.kind === 'unit' ? 'units' : 'buildings';
    const url = `assets/${folder}/${id}/${id}_${anim}.png`;
    const image = await loadImage(url);
    if (!image) return;
    this.install(id, anim, entry, image);
  }

  private artFrame(asset: ArtAsset, anim: string, facing: string, time: number): FrameRef {
    const mirror = asset.mirror_map?.[facing];
    const rowName = mirror ?? facing;
    const flip = Boolean(mirror);
    const directions = asset.directions ?? [];
    const row = Math.max(0, directions.indexOf(rowName));
    const def = asset.anims?.[anim] ?? asset.anims?.idle ?? asset.anims?.death;
    const used = asset.anims?.[anim] ? anim : asset.anims?.idle ? 'idle' : 'death';
    const list = this.frames.get(`${asset.id}:${used}`) ?? [];
    const count = Math.max(1, def?.frames ?? 1);
    let index = 0;
    if (def) {
      const raw = time * (def.fps || 1);
      index = def.loop === false ? Math.min(count - 1, Math.floor(raw)) : Math.floor(raw) % count;
    }
    const texture = list[row * count + index] ?? list[index] ?? list[0] ?? Texture.WHITE;
    return { texture, flip };
  }

  private async installAsset(asset: ArtAsset): Promise<void> {
    this.art.set(asset.id, asset);
    const jobs: { name: string; file: string; frames: number; rows: number }[] = [];
    const rows = Math.max(1, asset.directions?.length ?? 1);
    for (const [name, anim] of Object.entries(asset.anims ?? {})) {
      if (anim.file) jobs.push({ name, file: anim.file, frames: anim.frames, rows: asset.directions?.length ? rows : 1 });
    }
    if (asset.autotile?.file) jobs.push({ name: 'autotile', file: asset.autotile.file, frames: asset.autotile.frames, rows: 1 });
    if (asset.damaged?.file) jobs.push({ name: 'damaged', file: asset.damaged.file, frames: asset.damaged.frames, rows: 1 });
    const states = asset.states_p3 ?? asset.states;
    if (states?.file) jobs.push({ name: 'states', file: states.file, frames: states.frames, rows: 1 });
    if (asset.file) jobs.push({ name: 'decal', file: asset.file, frames: 1, rows: 1 });
    if (asset.ground_p3?.file) jobs.push({ name: 'ground', file: asset.ground_p3.file, frames: 1, rows: 1 });
    if (asset.marker?.file) jobs.push({ name: 'marker', file: asset.marker.file, frames: asset.marker.frames ?? 1, rows: 1 });
    await Promise.all(jobs.map((job) => this.sliceSheet(asset, job)));
  }

  private async sliceSheet(asset: ArtAsset, job: { name: string; file: string; frames: number; rows: number }): Promise<void> {
    const image = await loadImage(`art/${job.file}`);
    if (!image) return;
    const base = Texture.from(image);
    base.source.scaleMode = 'nearest';
    const [cw, ch] = asset.cell;
    const list: Texture[] = [];
    const columns = Math.max(1, Math.floor(image.width / cw));
    const frameCount = Math.min(job.frames, columns);
    for (let row = 0; row < job.rows; row++) {
      for (let col = 0; col < frameCount; col++) {
        if ((row + 1) * ch > image.height || (col + 1) * cw > image.width) continue;
        list.push(new Texture({ source: base.source, frame: new Rectangle(col * cw, row * ch, cw, ch) }));
      }
    }
    if (list.length > 0) this.frames.set(`${asset.id}:${job.name}`, list);
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

const FACING_SHIFT: Record<string, number> = { s: 0, se: 2, e: 3, ne: -2, n: -3 };

function drawPlaceholder(id: string, entry: Entry, anim: string, frames: number): HTMLCanvasElement {
  const [cw, ch] = entry.cell;
  const canvas = document.createElement('canvas');
  canvas.width = cw * frames;
  canvas.height = ch * entry.facings.length;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;
  const bug = id === 'burr';
  const outline = bug ? '#1A1018' : '#12161C';
  const fill = bug ? '#3C1C2C' : '#157A80';
  const rim = bug ? '#8B4A6A' : '#3ED0C8';
  const mark = id === 'rigger' ? 'R' : id === 'carbine' ? 'C' : id === 'burr' ? 'B' : id === 'stake' ? 'S' : '';
  for (let row = 0; row < entry.facings.length; row++) {
    const facing = entry.facings[row];
    const shift = FACING_SHIFT[facing] ?? 0;
    for (let col = 0; col < frames; col++) {
      const x = col * cw;
      const y = row * ch;
      const bob = anim === 'idle' || anim === 'move' ? (col % 2 === 0 ? 0 : -1) : 0;
      if (id === 'seam') drawSeam(ctx, x, y, cw, ch, col);
      else if (id === 'stake') drawStake(ctx, x, y, cw, ch, col, outline, fill, rim);
      else drawUnit(ctx, x, y + bob, cw, ch, shift, outline, fill, rim, mark, anim, col);
    }
  }
  return canvas;
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shift: number,
  outline: string,
  fill: string,
  rim: string,
  mark: string,
  anim: string,
  frame: number,
): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x + 4, y + 6, w - 8, h - 12);
  ctx.fillStyle = rim;
  ctx.fillRect(x + 4, y + 6, w - 8, 3);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 3.5, y + 5.5, w - 8, h - 12);
  const bx = x + Math.floor(w / 2) - 4 + Math.sign(shift);
  ctx.fillStyle = rim;
  ctx.fillRect(bx, y + 2, 8, 5);
  ctx.fillStyle = outline;
  ctx.fillRect(bx, y + 2, 8, 1);
  if (anim === 'attack') {
    ctx.fillStyle = rim;
    ctx.fillRect(x + w - 6, y + h / 2, 4 + frame, 2);
  }
  if (anim === 'death') {
    ctx.globalAlpha = 1 - frame * 0.2;
    ctx.fillStyle = outline;
    ctx.fillRect(x + 4, y + h - 8 - frame, w - 8, 3);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#E7F6F2';
  ctx.font = `bold ${Math.max(8, Math.floor(w / 3))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mark, x + w / 2 + shift * 0.2, y + h * 0.55);
}

function drawStake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frame: number,
  outline: string,
  fill: string,
  rim: string,
): void {
  ctx.fillStyle = '#2A2118';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 20);
  ctx.lineTo(x + w - 18, y + h - 28);
  ctx.lineTo(x + 18, y + h - 28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fillRect(x + w / 2 - 18, y + 36, 36, h - 80);
  ctx.fillStyle = frame % 2 === 0 ? rim : '#E8B030';
  ctx.fillRect(x + w / 2 - 8, y + 28, 16, 12);
  ctx.strokeStyle = outline;
  ctx.strokeRect(x + w / 2 - 18.5, y + 35.5, 36, h - 80);
  ctx.fillStyle = '#E7F6F2';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', x + w / 2, y + h * 0.48);
}

function drawSeam(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frame: number): void {
  const inset = frame * 3;
  ctx.fillStyle = frame === 3 ? '#2A241C' : '#5C5346';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 6 + inset);
  ctx.lineTo(x + w - 6 - inset, y + h - 8);
  ctx.lineTo(x + w / 2, y + h - 2);
  ctx.lineTo(x + 6 + inset, y + h - 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#12161C';
  ctx.stroke();
  ctx.strokeStyle = '#C9D4DC';
  ctx.stroke();
  if (frame < 3) {
    ctx.fillStyle = '#8A8172';
    ctx.fillRect(x + w / 2 - 6, y + h / 2, 12 - frame * 2, 4);
  }
}
