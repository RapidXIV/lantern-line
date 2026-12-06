// Turns a fire event into a picture that lands on the same tick as the damage.

export interface AttackSheet {
  frames: number;
  fps: number;
  eventFrame: number;
}

/** Seconds into the attack sheet. The event frame is on the damage tick. */
export function attackTime(
  tick: number,
  swingStart: number,
  swingHit: number,
  backswing: number,
  sheet: AttackSheet,
): number {
  if (swingHit <= swingStart) return 0;
  const fps = Math.max(1, sheet.fps);
  const pre = sheet.eventFrame / fps;
  if (tick <= swingHit) {
    const along = (tick - swingStart) / Math.max(1, swingHit - swingStart);
    return along * pre;
  }
  const after = Math.min(1, (tick - swingHit) / Math.max(1, backswing));
  const rest = Math.max(0, sheet.frames - 1 - sheet.eventFrame) / fps;
  return pre + after * rest;
}

/** Pixels toward the target. Full at the damage tick, gone by the end of the backswing. */
export function lungePixels(tick: number, swingHit: number, backswing: number, pixels: number): number {
  if (tick < swingHit) return 0;
  const along = Math.min(1, (tick - swingHit) / Math.max(1, backswing));
  return pixels * (1 - along);
}

export function hexColor(value: string): number {
  return Number.parseInt(value.replace('#', ''), 16);
}

/** A light wash of a color. 0.2 is twenty percent of the way from white. */
export function tintMix(value: string, amount: number): number {
  const color = hexColor(value);
  const channel = (shift: number) => {
    const part = (color >> shift) & 255;
    return Math.round(255 + (part - 255) * amount);
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}
