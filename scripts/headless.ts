// Plays a match without a window and prints a result code.
import { pathToFileURL } from 'node:url';
import { loadGameData } from '../src/sim/data';
import { runTicks } from '../src/sim/settle';
import { hashState, World } from '../src/sim/world';

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

export function runHeadless(seed = 1, ticks = 5000): { hash: string; sinter: number; killed: number; tick: number } {
  const world = new World(loadGameData(), { seed, enableSpawner: true });
  const riggers = world.entities.filter((e) => e.kind === 'rigger').map((e) => e.id);
  const seam = world.entities.find((e) => e.kind === 'seam');
  if (seam) world.issueOrder(riggers, { type: 'gather', x: seam.x, y: seam.y, targetId: 0, seamId: seam.id });
  runTicks(world, ticks);
  return { hash: hashState(world), sinter: world.sinter, killed: world.burrsKilled, tick: world.tickCount };
}

if (isDirectRun()) {
  const seed = Number(process.argv[2] ?? 1);
  const ticks = Number(process.argv[3] ?? 300);
  const result = runHeadless(seed, ticks);
  console.log(`seed ${seed}  tick ${result.tick}  sinter ${result.sinter}  burrs ${result.killed}  hash ${result.hash}`);
}
