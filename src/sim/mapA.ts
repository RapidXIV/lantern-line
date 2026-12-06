// Reads the Six Spokes text grid. Tile meanings come from the file's LEGEND lines.
import { idx } from './grid';
import { findPath } from './pathfind';

export interface LegendTile {
  char: string;
  height: string;
  passage: string;
  meaning: string;
}

export interface MapFeature {
  char: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tiles: { x: number; y: number }[];
}

export interface ParsedMap {
  name: string;
  width: number;
  height: number;
  legend: Record<string, LegendTile>;
  totals: { sinter: number; naphtha: number };
  bossWelts: string[];
  welts: { id: string; x: number; y: number }[];
  lanes: { id: string; x: number; y: number; name: string }[];
  grid: Uint8Array;
  elevation: Uint8Array;
  voidTiles: Uint8Array;
  ramp: Uint8Array;
  rocks: { x: number; y: number }[];
  stake: { x: number; y: number; w: number; h: number };
  seams: MapFeature[];
  vents: MapFeature[];
  hardpan: MapFeature[];
  thickets: MapFeature[];
  cairnSites: MapFeature[];
  camps: MapFeature[];
  weltPads: MapFeature[];
}

export function parseMap(text: string): ParsedMap {
  const lines = text.split(/\r?\n/).filter((line) => line.length > 0 && !line.startsWith(';'));
  const legend: Record<string, LegendTile> = {};
  const welts: ParsedMap['welts'] = [];
  const lanes: ParsedMap['lanes'] = [];
  let name = 'Six Spokes v2';
  let totals = { sinter: 0, naphtha: 0 };
  let bossWelts: string[] = [];
  let width = 0;
  let height = 0;
  const rows: string[] = [];
  let inGrid = false;
  for (const line of lines) {
    if (line.startsWith('GRID ')) {
      const parts = line.split(/\s+/);
      width = Number(parts[1]);
      height = Number(parts[2]);
      inGrid = true;
      continue;
    }
    if (inGrid) {
      if (line.startsWith('MAP') || line.startsWith('SPEC')) break;
      rows.push(line);
      continue;
    }
    if (line.startsWith('NAME ')) name = line.slice(5).trim();
    else if (line.startsWith('TOTALS ')) {
      const sinter = Number(/sinter=(\d+)/.exec(line)?.[1] ?? 0);
      const naphtha = Number(/naphtha=(\d+)/.exec(line)?.[1] ?? 0);
      totals = { sinter, naphtha };
    } else if (line.startsWith('BOSS_WELTS ')) bossWelts = line.slice(11).trim().split(/\s+/);
    else if (line.startsWith('LEGEND ')) {
      const body = line.slice(7);
      const char = body[0];
      const rest = body.slice(2).trim().split(/\s+/);
      legend[char] = { char, height: rest[0] ?? 'none', passage: rest[1] ?? 'block', meaning: rest.slice(2).join(' ') };
    } else if (line.startsWith('WELT ')) {
      const parts = line.split(/\s+/);
      welts.push({ id: parts[1], x: Number(parts[2]), y: Number(parts[3]) });
    } else if (line.startsWith('LANE ')) {
      const parts = line.split(/\s+/);
      lanes.push({ id: parts[1], x: Number(parts[2]), y: Number(parts[3]), name: parts[parts.length - 1] });
    }
  }
  if (rows.length !== height || rows.some((row) => row.length !== width)) {
    throw new Error(`Map grid is ${rows[0]?.length ?? 0}x${rows.length}, header says ${width}x${height}`);
  }
  const grid = new Uint8Array(width * height);
  const elevation = new Uint8Array(width * height);
  const voidTiles = new Uint8Array(width * height);
  const ramp = new Uint8Array(width * height);
  const rocks: { x: number; y: number }[] = [];
  const chars: string[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const char = rows[y][x];
      chars.push(char);
      const tile = legend[char];
      const at = idx(x, y, width);
      if (!tile) throw new Error(`No LEGEND for '${char}' at ${x},${y}`);
      if (tile.passage === 'block') grid[at] = 1;
      if (tile.height === 'high') elevation[at] = 1;
      if (char === 'R') {
        voidTiles[at] = 1;
        rocks.push({ x, y });
      }
      if (char === '#' ) rocks.push({ x, y });
      if (char === '^' || char === 'v' || char === '<' || char === '>') ramp[at] = 1;
    }
  }
  const stake = componentOf(chars, width, height, 'K')[0];
  if (!stake) throw new Error('Map has no Stake');
  return {
    name,
    width,
    height,
    legend,
    totals,
    bossWelts,
    welts,
    lanes,
    grid,
    elevation,
    voidTiles,
    ramp,
    rocks,
    stake: { x: stake.x, y: stake.y, w: stake.w, h: stake.h },
    seams: [...componentOf(chars, width, height, 's'), ...componentOf(chars, width, height, 'S')],
    vents: [...componentOf(chars, width, height, 'n'), ...componentOf(chars, width, height, 'N')],
    hardpan: componentOf(chars, width, height, 'h'),
    thickets: componentOf(chars, width, height, 'g'),
    cairnSites: componentOf(chars, width, height, 'C'),
    camps: [...componentOf(chars, width, height, '1'), ...componentOf(chars, width, height, '2'), ...componentOf(chars, width, height, '3')],
    weltPads: componentOf(chars, width, height, 'X'),
  };
}

function componentOf(chars: string[], width: number, height: number, char: string): MapFeature[] {
  const seen = new Uint8Array(width * height);
  const found: MapFeature[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const start = idx(x, y, width);
      if (chars[start] !== char || seen[start]) continue;
      const tiles: { x: number; y: number }[] = [];
      const stack = [start];
      seen[start] = 1;
      let minX = x;
      let minY = y;
      let maxX = x;
      let maxY = y;
      while (stack.length > 0) {
        const at = stack.pop()!;
        const tx = at % width;
        const ty = (at - tx) / width;
        tiles.push({ x: tx, y: ty });
        minX = Math.min(minX, tx);
        minY = Math.min(minY, ty);
        maxX = Math.max(maxX, tx);
        maxY = Math.max(maxY, ty);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = idx(nx, ny, width);
          if (seen[next] || chars[next] !== char) continue;
          seen[next] = 1;
          stack.push(next);
        }
      }
      found.push({ char, x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, tiles });
    }
  }
  return found;
}

/** True when the west half is the east half mirrored, with ramp arrows swapped. */
export function mirrorExact(text: string): boolean {
  const rows = text.split(/\r?\n/).filter((line) => line.length > 0 && !line.startsWith(';') && !line.includes(' '));
  const width = rows[0]?.length ?? 0;
  const swap: Record<string, string> = { '<': '>', '>': '<' };
  for (const row of rows) {
    if (row.length !== width) return false;
    for (let x = 0; x < width; x++) {
      const other = row[width - 1 - x];
      const expected = swap[row[x]] ?? row[x];
      if (other !== expected) return false;
    }
  }
  return rows.length > 0;
}

/** Tile length of a route. A missing route is -1. */
export function routeLength(grid: Uint8Array, width: number, height: number, from: { x: number; y: number }, to: { x: number; y: number }, radius: number): number {
  const path = findPath(grid, width, height, from.x, from.y, to.x, to.y, radius, { x: to.x + 0.5, y: to.y + 0.5 });
  if (path.length === 0) return -1;
  let length = 0;
  let x = from.x + 0.5;
  let y = from.y + 0.5;
  for (const step of path) {
    length += Math.hypot(step.x - x, step.y - y);
    x = step.x;
    y = step.y;
  }
  return length;
}
