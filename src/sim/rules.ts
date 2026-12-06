// Shared measurements for distance, weapon range, and armor.
/** Edge-to-edge gap. Negative means the bodies overlap. */
export function edgeGap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): number {
  return Math.hypot(ax - bx, ay - by) - ar - br;
}

/** An attack connects when the gap between the two radii is within range. */
export function inWeaponRange(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
  range: number,
): boolean {
  return edgeGap(ax, ay, ar, bx, by, br) <= range + 1e-9;
}

/** Damage never lands below half a point, even through heavy armor. */
export function damageAfterArmor(damage: number, armor: number): number {
  return Math.max(0.5, damage - armor);
}
