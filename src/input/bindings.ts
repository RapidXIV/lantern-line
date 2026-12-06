// Turns a key press into a command from the data tables.
import type { GameData } from '../sim/data';
import { applyKeyOverrides, type KeyOverrideFile } from '../sim/data';
import { type Chord, type CommandDef } from '../sim/keylint';
import { type NormalizedKey } from './normalize';

export interface Match {
  command: CommandDef;
  chord: Chord;
}

const STORAGE = 'lantern-line-keys';

export function loadSession(base: GameData): { data: GameData; errors: string[] } {
  let file: KeyOverrideFile | null = null;
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) file = JSON.parse(raw) as KeyOverrideFile;
  } catch {
    file = null;
  }
  return applyKeyOverrides(base, file);
}

export function saveSession(scheme: string, overrides: KeyOverrideFile['overrides']): void {
  const file: KeyOverrideFile = { scheme, overrides };
  localStorage.setItem(STORAGE, JSON.stringify(file));
}

export function readScheme(data: GameData): string {
  return data.keys.defaultScheme === 'grid' ? 'grid' : 'mnemonic';
}

/** Card commands ignore Shift (it queues). A shifted chord wins over an unshifted one. */
export function matchCommands(commands: CommandDef[], key: NormalizedKey, scheme: string, only?: Set<string>): Match | null {
  const hits: Match[] = [];
  for (const command of commands) {
    if (only && !only.has(command.id)) continue;
    const chords = scheme === 'grid' ? command.defaults.grid : command.defaults.mnemonic;
    for (const chord of chords) {
      if (!modifiersMatch(chord, key, command.global === true)) continue;
      const keyOk = chord.match === 'char' ? key.char === chord.key : key.code === chord.key;
      if (!keyOk) continue;
      hits.push({ command, chord });
    }
  }
  if (hits.length === 0) return null;
  if (key.shift) {
    const shifted = hits.filter((hit) => hit.chord.shift);
    if (shifted.length > 0) return mostSpecific(shifted);
  }
  const unshifted = hits.filter((hit) => !hit.chord.shift);
  return mostSpecific(unshifted.length > 0 ? unshifted : hits);
}

function modifiersMatch(chord: Chord, key: NormalizedKey, global: boolean): boolean {
  if (!!chord.ctrl !== key.ctrl) return false;
  if (!!chord.alt !== key.alt) return false;
  if (chord.shift) return key.shift;
  if (global && key.shift) return true;
  return true;
}

function mostSpecific(hits: Match[]): Match {
  return hits.slice().sort((a, b) => specificity(b.chord) - specificity(a.chord))[0];
}

function specificity(chord: Chord): number {
  return (chord.ctrl ? 1 : 0) + (chord.alt ? 1 : 0) + (chord.shift ? 1 : 0);
}

export function isReserved(reserved: Chord[], key: NormalizedKey): boolean {
  return reserved.some((chord) => {
    if (!!chord.ctrl !== key.ctrl || !!chord.alt !== key.alt || !!chord.shift !== key.shift) return false;
    return chord.match === 'char' ? key.char === chord.key : key.code === chord.key;
  });
}

export function formatChord(chord: Chord): string {
  const parts: string[] = [];
  if (chord.ctrl) parts.push('Ctrl');
  if (chord.alt) parts.push('Al' + 't');
  if (chord.shift) parts.push('Sh' + 'ift');
  parts.push(chord.match === 'char' ? chord.key.toUpperCase() : prettyCode(chord.key));
  return parts.join('+');
}

export function hotkeyLabel(command: CommandDef, scheme: string): string {
  const chords = scheme === 'grid' ? command.defaults.grid : command.defaults.mnemonic;
  const plain = chords.find((chord) => !chord.ctrl && !chord.alt && !chord.shift) ?? chords[0];
  return plain ? formatChord(plain) : '';
}

function prettyCode(code: string): string {
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.slice(5, 6);
  if (code.startsWith('Numpad')) {
    const rest = code.slice(6);
    if (rest.startsWith('Add')) return 'N+';
    if (rest.startsWith('Sub')) return 'N-';
    return 'N' + rest;
  }
  if (code.startsWith('Page')) return 'Pg' + code.slice(4, 5);
  if (/^F\d+$/.test(code)) return code;
  if (code.startsWith('Esc')) return code.slice(0, 3);
  if (code.startsWith('Spa')) return 'Spc';
  if (code.startsWith('Bac')) return 'Bksp';
  if (code.startsWith('Min')) return '-';
  if (code.startsWith('Equ')) return '=';
  if (code.startsWith('Per')) return '.';
  if (code.startsWith('Sla')) return '/';
  return code.length > 4 ? code.slice(0, 4) : code;
}

export function cardCommandIds(data: GameData, card: string | null): Set<string> {
  if (!card) return new Set();
  return new Set(data.keys.cards[card] ?? []);
}
