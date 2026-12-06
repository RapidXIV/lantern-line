// Checks the key tables from the command line.
import { pathToFileURL } from 'node:url';
import { loadGameData } from '../src/sim/data';
import { lintKeyTables, type Chord, type CommandDef, type KeyTables } from '../src/sim/keylint';

export function lintLoadedKeys(): string[] {
  return lintKeyTables(loadGameData().keys);
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (isDirectRun()) {
  const errors = lintLoadedKeys();
  if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`Key bindings OK (${loadGameData().commands.length} commands).`);
}

export function lintFixture(commands: CommandDef[], cards: Record<string, string[]>, reserved: Chord[] = []): string[] {
  const tables: KeyTables = {
    defaultScheme: 'mnemonic',
    gridSlots: [
      'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT',
      'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG',
      'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'Escape',
    ],
    browserReserved: reserved,
    alwaysPrevent: [],
    cards,
    commands,
  };
  return lintKeyTables(tables);
}
