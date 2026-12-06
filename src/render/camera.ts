// Moves and zooms the view, and stores the saved camera spots.
import type { GameData } from '../sim/data';
import { isoToWorld, mapIsoBounds, worldToIso } from './iso';

export interface Pane {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CameraInput {
  focused: boolean;
  dragging: boolean;
  shift: boolean;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export class Camera {
  centerX: number;
  centerY: number;
  zoom: number;
  readonly spots: ({ x: number; y: number; zoom: number } | null)[] = [null, null, null, null];

  pane: Pane = { x: 0, y: 0, w: 1, h: 1 };
  cssW = 1;
  cssH = 1;
  s0 = 1;
  zoomMin = 1;
  zoomMax = 2;

  private edgeDwell = 0;
  private edgeVx = 0;
  private edgeVy = 0;
  private keyRamp = 0;
  private keyX = 0;
  private keyY = 0;
  private userZoom = false;

  constructor(
    private readonly view: GameData['view'],
    private readonly mapW: number,
    private readonly mapH: number,
    stakeX: number,
    stakeY: number,
  ) {
    this.centerX = stakeX;
    this.centerY = stakeY;
    this.zoom = 1;
  }

  resize(cssW: number, cssH: number, pane: Pane, forceDefault: boolean): void {
    this.cssW = cssW;
    this.cssH = cssH;
    this.pane = pane;
    const fromH = Math.max(1, Math.floor(pane.h / this.view.zoomReferenceHeight));
    const fromW = Math.max(1, Math.floor(pane.w / this.view.zoomReferenceWidth));
    this.s0 = Math.min(this.view.zoomMax, Math.max(fromH, fromW, 1));
    this.zoomMin = this.s0 >= 2 ? this.s0 - 1 : this.s0;
    this.zoomMax = Math.min(this.view.zoomMax, this.s0 + 1);
    if (forceDefault || !this.userZoom) this.zoom = this.s0;
    this.zoom = clamp(this.zoom, this.zoomMin, this.zoomMax);
    this.clampCenter();
  }

  panPixels(dx: number, dy: number): void {
    const origin = worldToIso(this.centerX, this.centerY);
    const shifted = isoToWorld(origin.x + dx / this.zoom, origin.y + dy / this.zoom);
    this.centerX = shifted.x;
    this.centerY = shifted.y;
    this.clampCenter();
  }

  zoomAt(sx: number, sy: number, direction: number): void {
    const next = clamp(this.zoom + direction, this.zoomMin, this.zoomMax);
    if (next === this.zoom) return;
    const anchor = this.screenToWorld(sx, sy);
    this.zoom = next;
    this.userZoom = true;
    const now = this.worldToScreen(anchor.x, anchor.y);
    this.panPixels(now.x - sx, now.y - sy);
  }

  resetZoom(): void {
    const cx = this.pane.x + this.pane.w / 2;
    const cy = this.pane.y + this.pane.h / 2;
    this.userZoom = false;
    this.zoomAt(cx, cy, this.s0 - this.zoom);
    this.userZoom = false;
  }

  centerOn(x: number, y: number): void {
    this.centerX = x;
    this.centerY = y;
    this.clampCenter();
  }

  saveSpot(index: number): void {
    this.spots[index] = { x: this.centerX, y: this.centerY, zoom: this.zoom };
  }

  recallSpot(index: number): boolean {
    const spot = this.spots[index];
    if (!spot) return false;
    this.centerX = spot.x;
    this.centerY = spot.y;
    this.zoom = clamp(spot.zoom, this.zoomMin, this.zoomMax);
    this.userZoom = true;
    this.clampCenter();
    return true;
  }

  update(dtMs: number, input: CameraInput): void {
    const dt = dtMs / 1000;
    const edge = Math.max(this.view.edgeScrollCss, this.view.edgeScrollCss * (this.cssH / this.view.zoomReferenceHeight));
    let ex = 0;
    let ey = 0;
    if (input.focused && !input.dragging && input.pointerInside) {
      if (input.pointerX <= edge) ex = -1;
      else if (input.pointerX >= this.cssW - edge) ex = 1;
      if (input.pointerY <= edge) ey = -1;
      else if (input.pointerY >= this.cssH - edge) ey = 1;
    }
    const scale = this.pane.w / this.view.zoomReferenceWidth;
    if (ex !== 0 || ey !== 0) {
      this.edgeDwell += dtMs;
      if (this.edgeDwell >= this.view.edgeDwellMs) {
        const u = Math.min(1, (this.edgeDwell - this.view.edgeDwellMs) / this.view.edgeAccelMs);
        const s = u * u * (3 - 2 * u);
        let speed = (this.view.edgeSpeedMin + (this.view.edgeSpeedMax - this.view.edgeSpeedMin) * s) * scale;
        if (ex !== 0 && ey !== 0) {
          ex *= Math.SQRT1_2;
          ey *= Math.SQRT1_2;
          speed = Math.min(speed, this.view.edgeSpeedMax * scale);
        }
        this.edgeVx = ex * speed;
        this.edgeVy = ey * speed;
      }
    } else {
      this.edgeDwell = 0;
      const k = Math.min(1, dtMs / this.view.edgeStopMs);
      this.edgeVx += (0 - this.edgeVx) * k;
      this.edgeVy += (0 - this.edgeVy) * k;
      if (Math.abs(this.edgeVx) < 1) this.edgeVx = 0;
      if (Math.abs(this.edgeVy) < 1) this.edgeVy = 0;
    }

    let kx = 0;
    let ky = 0;
    if (input.left) kx -= 1;
    if (input.right) kx += 1;
    if (input.up) ky -= 1;
    if (input.down) ky += 1;
    if (kx !== 0 || ky !== 0) {
      if (kx !== 0 && ky !== 0) {
        kx *= Math.SQRT1_2;
        ky *= Math.SQRT1_2;
      }
      this.keyX = kx;
      this.keyY = ky;
      this.keyRamp = Math.min(this.view.keyScrollRampMs, this.keyRamp + dtMs);
    } else {
      this.keyRamp = Math.max(0, this.keyRamp - dtMs * (this.view.keyScrollRampMs / this.view.keyScrollStopMs));
    }
    const keySpeed = this.view.keyScrollSpeed * scale * (input.shift ? this.view.keyScrollShift : 1) * (this.keyRamp / this.view.keyScrollRampMs);
    this.panPixels((this.edgeVx + this.keyX * keySpeed) * dt, (this.edgeVy + this.keyY * keySpeed) * dt);
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const origin = worldToIso(this.centerX, this.centerY);
    const ix = origin.x + (sx - this.pane.x - this.pane.w / 2) / this.zoom;
    const iy = origin.y + (sy - this.pane.y - this.pane.h / 2) / this.zoom;
    return isoToWorld(ix, iy);
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const iso = worldToIso(wx, wy);
    const origin = worldToIso(this.centerX, this.centerY);
    return {
      x: this.pane.x + this.pane.w / 2 + (iso.x - origin.x) * this.zoom,
      y: this.pane.y + this.pane.h / 2 + (iso.y - origin.y) * this.zoom,
    };
  }

  /** Container placement in CSS pixels, snapped to physical pixels. */
  containerPosition(dpr: number): { x: number; y: number } {
    const origin = worldToIso(this.centerX, this.centerY);
    const x = this.pane.x + this.pane.w / 2 - origin.x * this.zoom;
    const y = this.pane.y + this.pane.h / 2 - origin.y * this.zoom;
    return {
      x: Math.round(x * dpr) / dpr,
      y: Math.round(y * dpr) / dpr,
    };
  }

  private clampCenter(): void {
    const bounds = mapIsoBounds(this.mapW, this.mapH, this.view.cameraMarginTiles);
    const extraBottom = (this.cssH - this.pane.y - this.pane.h) / this.zoom;
    const halfW = this.pane.w / this.zoom / 2;
    const halfH = this.pane.h / this.zoom / 2;
    const origin = worldToIso(this.centerX, this.centerY);
    const minX = bounds.minX + halfW;
    const maxX = bounds.maxX - halfW;
    const minY = bounds.minY + halfH;
    const maxY = bounds.maxY - halfH + extraBottom;
    const ix = minX <= maxX ? clamp(origin.x, minX, maxX) : (bounds.minX + bounds.maxX) / 2;
    const iy = minY <= maxY ? clamp(origin.y, minY, maxY) : (bounds.minY + bounds.maxY) / 2;
    const world = isoToWorld(ix, iy);
    this.centerX = world.x;
    this.centerY = world.y;
  }
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
