// The same seed has to match in-process and inside a worker.
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { runGame } from '../src/selfplay/game';
import { type GameJob } from '../src/selfplay/types';

const job: GameJob = { bot: 'kitA', map: '3a', seed: 4, scenario: 'full' };
const ticks = 50;

function askWorker(): Promise<string> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(new URL('../scripts/selfplay-worker.ts', import.meta.url)), {
      execArgv: ['--import', 'tsx'],
    });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error('worker timed out'));
    }, 25000);
    worker.once('message', (msg: { kind: string; result?: { hash: string }; message?: string }) => {
      clearTimeout(timer);
      worker.postMessage({ kind: 'stop' });
      if (msg.kind === 'error') reject(new Error(msg.message ?? 'worker error'));
      else resolve(msg.result?.hash ?? '');
    });
    worker.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    worker.postMessage({ kind: 'game', job, maxTicks: ticks });
  });
}

describe('self-play workers', () => {
  it('gives the same hash in a worker as in this process', async () => {
    const local = runGame(job, ticks);
    const again = runGame(job, ticks);
    expect(again.hash).toBe(local.hash);
    let remote = '';
    let error: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        remote = await askWorker();
        error = undefined;
        break;
      } catch (err) {
        error = err;
      }
    }
    if (!remote) throw error;
    expect(remote).toBe(local.hash);
  }, 40000);
});
