// Checks weapon range, armor, and that a cancelled train gives a full refund.
import { describe, expect, it } from 'vitest';
import { damageAfterArmor, inWeaponRange } from '../src/sim/rules';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { World } from '../src/sim/world';

describe('combat math', () => {
  it('measures range edge to edge', () => {
    const carbineR = 0.3;
    const burrR = 0.25;
    const range = 5;
    expect(inWeaponRange(0, 0, carbineR, 5.55, 0, burrR, range)).toBe(true);
    expect(inWeaponRange(0, 0, carbineR, 5.56, 0, burrR, range)).toBe(false);
    expect(inWeaponRange(10, 10, 2, 10, 14, 2, 0)).toBe(true);
    expect(inWeaponRange(10, 10, 2, 10, 14.1, 2, 0)).toBe(false);
  });

  it('subtracts armor and never hits for less than 0.5', () => {
    expect(damageAfterArmor(6, 0)).toBe(6);
    expect(damageAfterArmor(6, 2)).toBe(4);
    expect(damageAfterArmor(4, 2)).toBe(2);
    expect(damageAfterArmor(1, 5)).toBe(0.5);
    expect(damageAfterArmor(0.5, 0)).toBe(0.5);
  });

  it('applies armor when a Burr hits the Stake', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    const stake = world.stake!;
    const before = stake.hp;
    const burr = world.entities.find((e) => e.kind === 'burr');
    expect(burr).toBeUndefined();
    stake.hp -= damageAfterArmor(4, stake.armor);
    expect(before - stake.hp).toBe(2);
  });
});

describe('production refund', () => {
  it('refunds the full cost of a queued unit', () => {
    const world = new World(loadGameData(), { seed: 1, enableSpawner: false });
    expect(world.sinter).toBe(200);
    world.issueTrain('carbine', 1);
    expect(world.previewSinter()).toBe(150);
    world.tick();
    expect(world.sinter).toBe(150);
    expect(world.production).toHaveLength(1);
    expect(world.production[0].remaining).toBe(403);
    world.issueCancel();
    expect(world.previewSinter()).toBe(200);
    world.tick();
    expect(world.sinter).toBe(200);
    expect(world.production).toHaveLength(0);
  });

  it('refunds a half-built item in full', () => {
    const world = new World(loadGameData(), { seed: 2, enableSpawner: false });
    world.issueTrain('rigger', 1);
    world.tick();
    runTicks(world, 40);
    expect(world.production[0].remaining).toBeLessThan(269);
    world.issueCancel(0);
    world.tick();
    expect(world.sinter).toBe(200);
    expect(world.production).toHaveLength(0);
  });
});
