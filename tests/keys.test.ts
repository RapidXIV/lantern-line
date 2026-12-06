// Checks the shipped key tables, and that bad tables are rejected.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/sim/data';
import { type CommandDef } from '../src/sim/keylint';
import { lintFixture, lintLoadedKeys } from '../scripts/lint-keys';

function command(partial: Partial<CommandDef> & Pick<CommandDef, 'id'>): CommandDef {
  return {
    label: partial.id,
    description: '',
    global: partial.global,
    slot: partial.slot,
    defaults: partial.defaults ?? {
      mnemonic: [{ match: 'char', key: 'm' }],
      grid: [{ match: 'code', key: 'KeyQ' }],
    },
    ...partial,
  };
}

describe('key binding lint', () => {
  it('accepts the shipped tables', () => {
    expect(lintLoadedKeys()).toEqual([]);
    const data = loadGameData();
    expect(data.commands.some((command) => command.id === 'group-set-1')).toBe(true);
    expect(data.commands.find((command) => command.id === 'cancel')?.defaults.grid[0].key).toBe('Escape');
  });

  it('rejects two commands sharing a key on one card', () => {
    const errors = lintFixture(
      [
        command({ id: 'move', slot: 1, defaults: { mnemonic: [{ match: 'char', key: 'm' }], grid: [{ match: 'code', key: 'KeyQ' }] } }),
        command({ id: 'stop', slot: 2, defaults: { mnemonic: [{ match: 'char', key: 'm' }], grid: [{ match: 'code', key: 'KeyW' }] } }),
      ],
      { rigger: ['move', 'stop'] },
    );
    expect(errors.some((error) => error.includes('both'))).toBe(true);
  });

  it('rejects a slot used twice or outside 1–15', () => {
    const twice = lintFixture(
      [
        command({ id: 'move', slot: 1 }),
        command({
          id: 'stop',
          slot: 1,
          defaults: { mnemonic: [{ match: 'char', key: 's' }], grid: [{ match: 'code', key: 'KeyQ' }] },
        }),
      ],
      { rigger: ['move', 'stop'] },
    );
    expect(twice.some((error) => error.includes('slot 1 twice'))).toBe(true);
    const outside = lintFixture([command({ id: 'move', slot: 16 })], { rigger: ['move'] });
    expect(outside.some((error) => error.includes('outside'))).toBe(true);
  });

  it('rejects Escape on anything but cancel or back', () => {
    const errors = lintFixture(
      [
        command({
          id: 'move',
          slot: 15,
          defaults: {
            mnemonic: [{ match: 'code', key: 'Escape' }],
            grid: [{ match: 'code', key: 'Escape' }],
          },
        }),
      ],
      { rigger: ['move'] },
    );
    expect(errors.some((error) => error.includes('Escape'))).toBe(true);
  });

  it('rejects a browser-reserved default', () => {
    const errors = lintFixture(
      [
        command({
          id: 'move',
          slot: 1,
          defaults: {
            mnemonic: [{ match: 'code', key: 'KeyW', ctrl: true }],
            grid: [{ match: 'code', key: 'KeyQ' }],
          },
        }),
      ],
      { rigger: ['move'] },
      [{ match: 'code', key: 'KeyW', ctrl: true }],
    );
    expect(errors.some((error) => error.includes('reserved'))).toBe(true);
  });

  it('rejects a command missing a scheme default', () => {
    const broken = command({ id: 'move', slot: 1 });
    broken.defaults = { mnemonic: [{ match: 'char', key: 'm' }], grid: [] };
    const errors = lintFixture([broken], { rigger: ['move'] });
    expect(errors.some((error) => error.includes('grid'))).toBe(true);
  });
});
