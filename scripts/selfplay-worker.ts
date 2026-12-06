// Plays one self-play job and returns the result. The parent keeps this process.
import { parentPort } from 'node:worker_threads';
import { runGame, runSlice, seamRates } from '../src/selfplay/game';
import { type GameJob } from '../src/selfplay/types';

if (!parentPort) throw new Error('selfplay worker needs a parent');

const port = parentPort;

port.on('message', (msg: { kind: string; job?: GameJob; maxTicks?: number; seed?: number; ticks?: number }) => {
  try {
    if (msg.kind === 'stop') {
      process.exit(0);
      return;
    }
    if (msg.kind === 'slice') {
      port.postMessage({ kind: 'slice', hash: runSlice(msg.seed ?? 1, msg.ticks ?? 1) });
      return;
    }
    if (msg.kind === 'seam') {
      port.postMessage({ kind: 'seam', rates: seamRates() });
      return;
    }
    if (msg.kind === 'game' && msg.job) {
      port.postMessage({ kind: 'game', result: runGame(msg.job, msg.maxTicks ?? 0) });
    }
  } catch (err) {
    port.postMessage({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
  }
});
