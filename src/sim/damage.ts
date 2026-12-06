// Turns a weapon and an armor type into a hit. Beam damage ignores armor.
import { damageAfterArmor } from './rules';

export interface HitProfile {
  damage: number;
  weapon: string;
  bonusLight: number;
  bonusStructure: number;
}

export interface HitTarget {
  armor: number;
  armorType: string;
}

/** One committed hit. Bonuses apply before armor. Beams skip armor. */
export function resolveHit(hit: HitProfile, target: HitTarget): number {
  let amount = hit.damage;
  if (target.armorType === 'Light') amount += hit.bonusLight;
  if (target.armorType === 'Structure' && hit.bonusStructure) amount *= 1 + hit.bonusStructure;
  if (hit.weapon === 'fire' && (target.armorType === 'Armored' || target.armorType === 'Massive')) amount *= 0.5;
  if (hit.weapon === 'beam') return target.armorType === 'Massive' ? amount * 0.75 : amount;
  return damageAfterArmor(amount, target.armor);
}
