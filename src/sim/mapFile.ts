// Node-only read of the committed Six Spokes file. The browser passes the same text in.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export function readMapFile(): string {
  return readFileSync(join(here, '../data/maps/map_A_v2.txt'), 'utf8');
}
