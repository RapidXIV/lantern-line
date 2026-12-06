// Checks that must stay true while a match runs. A failure names the tick and the reason.
import { type World } from '../sim/world';

export interface InvariantHit {
  tick: number;
  wave: number;
  id: number;
  reason: string;
}

export function checkInvariants(world: World): InvariantHit[] {
  const hits: InvariantHit[] = [];
  const wave = world.waveInfo().wave;
  const bad = (id: number, reason: string) => hits.push({ tick: world.tickCount, wave, id, reason });
  if (world.sinter < 0 || world.naphtha < 0 || world.sedge < 0 || world.hardpan < 0 || world.pearls < 0 || world.mothers < 0) bad(0, 'negative resource');
  // The cap falls to 0 on the tick the Stake dies. Units still standing that tick are not a training bug.
  if (!world.stakeLost && world.supplyUsed() > world.supplyCap()) bad(0, 'supply over cap');
  if (world.inflammation > world.data.phase3b.inflammation.cap + 1e-6) bad(0, 'inflammation over cap');
  if (world.gatherStalls > 0) bad(0, 'watchdog');
  let pressure = 0;
  for (const entity of world.entities) {
    if (!Number.isFinite(entity.x) || !Number.isFinite(entity.y) || !Number.isFinite(entity.hp)) bad(entity.id, 'NaN');
    if (!entity.dead && entity.hp < 0) bad(entity.id, 'negative hp');
    if (entity.kind === 'trench' && entity.trenchFill - entity.trenchCap > 0.01) bad(entity.id, 'trench over cap');
    if (!entity.dead && entity.team === 'bug' && entity.kind !== 'granuloma') pressure++;
  }
  if (pressure > world.data.phase3.enemyCap) bad(0, 'over enemy cap');
  const pearls = world.pearlGround + world.pearlCarried + world.pearlBanked + world.pearlSpent + world.pearlReturned;
  const live = world.entities.filter((entity) => entity.kind === 'pearl' && !entity.dead).length;
  if (live !== world.pearlGround + world.pearlCarried) bad(0, 'pearl conservation');
  if (pearls < world.pearlBanked) bad(0, 'pearl books');
  return hits;
}
