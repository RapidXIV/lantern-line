// Rejects key bindings that clash, use a bad slot, or steal a browser shortcut.
import { CODE_ESCAPE } from '../input/normalize';

export interface Chord {
  match: 'char' | 'code';
  key: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
  /** Alt-number group assign also steals units out of other groups. */
  steal?: boolean;
}

export interface CommandDef {
  id: string;
  label: string;
  description: string;
  slot?: number;
  global?: boolean;
  defaults: { mnemonic: Chord[]; grid: Chord[] };
}

export interface KeyTables {
  defaultScheme: string;
  gridSlots: string[];
  browserReserved: Chord[];
  alwaysPrevent: string[];
  cards: Record<string, string[]>;
  commands: CommandDef[];
}

export interface LintInput extends KeyTables {
  schemes?: string[];
}

const SCHEMES = ['mnemonic', 'grid'] as const;

export function chordSignature(chord: Chord): string {
  const mods = `${chord.ctrl ? 'c' : ''}${chord.alt ? 'a' : ''}${chord.shift ? 's' : ''}`;
  return `${chord.match}:${chord.key}:${mods}`;
}

function sameChord(a: Chord, b: Chord): boolean {
  return chordSignature(a) === chordSignature(b);
}

function isEscapeChord(chord: Chord): boolean {
  return chord.key === CODE_ESCAPE;
}

function isCancelId(id: string): boolean {
  return id === 'cancel' || id === 'back';
}

/**
 * Fails on duplicate keys per card, duplicate or illegal slots, Escape on
 * anything but cancel/back, browser-reserved defaults, or a missing scheme.
 */
export function lintKeyTables(tables: LintInput): string[] {
  const errors: string[] = [];
  const byId = new Map<string, CommandDef>();
  for (const command of tables.commands) {
    if (byId.has(command.id)) errors.push(`duplicate command id ${command.id}`);
    byId.set(command.id, command);
    for (const scheme of SCHEMES) {
      const chords = command.defaults?.[scheme];
      if (!chords || chords.length === 0) {
        errors.push(`${command.id} is missing a default in the ${scheme} scheme`);
      }
    }
    if (!command.global) {
      if (command.slot === undefined || command.slot < 1 || command.slot > 15 || !Number.isInteger(command.slot)) {
        errors.push(`${command.id} has slot ${String(command.slot)} outside 1–15`);
      } else if (tables.gridSlots[command.slot - 1]) {
        const expected = tables.gridSlots[command.slot - 1];
        for (const chord of command.defaults?.grid ?? []) {
          if (!chord.ctrl && !chord.alt && !chord.shift && chord.key !== expected) {
            errors.push(`${command.id} grid key ${chord.key} does not match slot ${command.slot} (${expected})`);
          }
        }
      }
      for (const scheme of SCHEMES) {
        for (const chord of command.defaults?.[scheme] ?? []) {
          if (chord.shift) errors.push(`${command.id} uses Shift, which is the queue modifier`);
        }
      }
    }
    for (const scheme of SCHEMES) {
      for (const chord of command.defaults?.[scheme] ?? []) {
        if (isEscapeChord(chord) && !isCancelId(command.id)) {
          errors.push(`${command.id} binds Escape; only cancel/back may use it`);
        }
        for (const reserved of tables.browserReserved) {
          if (sameChord(chord, reserved)) {
            errors.push(`${command.id} default ${chord.key} is reserved by the browser`);
          }
        }
      }
    }
  }

  for (const [card, ids] of Object.entries(tables.cards)) {
    const seenSlots = new Map<number, string>();
    const seenChords = new Map<string, string>();
    for (const id of ids) {
      const command = byId.get(id);
      if (!command) {
        errors.push(`card ${card} references unknown command ${id}`);
        continue;
      }
      if (command.slot !== undefined) {
        const prev = seenSlots.get(command.slot);
        if (prev) errors.push(`card ${card} uses slot ${command.slot} twice (${prev} and ${id})`);
        seenSlots.set(command.slot, id);
      }
      for (const scheme of SCHEMES) {
        for (const chord of command.defaults?.[scheme] ?? []) {
          const sig = `${scheme}:${chordSignature(chord)}`;
          const prev = seenChords.get(sig);
          if (prev) errors.push(`card ${card} gives ${chord.key} to both ${prev} and ${id}`);
          seenChords.set(sig, id);
        }
      }
    }
  }

  if (tables.gridSlots.length !== 15) {
    errors.push(`grid slot table has ${tables.gridSlots.length} entries, expected 15`);
  }
  return errors;
}
