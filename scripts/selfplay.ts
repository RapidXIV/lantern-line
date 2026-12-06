// Headless matches. `npm run selfplay:fast` is the short gate. The full run is the publish gate.
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import selfplay from '../src/data/selfplay.json';
import { checkBooks, checkPaths, idleLoses, runGame, runSlice, seamRates } from '../src/selfplay/game';
import { type GameJob, type GameResult } from '../src/selfplay/types';

const workerFile = fileURLToPath(new URL('./selfplay-worker.ts', import.meta.url));
const MAPS = ['3a', 'A'] as const;

interface Task {
  kind: 'game' | 'seam';
  job?: GameJob;
  tries: number;
}

interface Slot {
  worker: Worker;
  task: Task | null;
  settled: boolean;
  stopping: boolean;
}

function workerCount(): number {
  const auto = Math.max(1, cpus().length - 1);
  const flag = process.argv.find((arg) => arg.startsWith('--jobs='));
  if (flag) {
    const picked = Number(flag.slice('--jobs='.length));
    if (Number.isFinite(picked) && picked >= 1) return Math.floor(picked);
  }
  const configured = selfplay.runner.workers;
  const wanted = configured > 0 ? configured : auto;
  return Math.max(1, Math.min(wanted, auto));
}

function startWorker(): Worker {
  return new Worker(workerFile, { execArgv: process.execArgv });
}

function failedGame(task: Task, message: string): GameResult {
  const job = task.job ?? { bot: 'seam', map: '3a' as const, seed: 0, scenario: 'full' as const };
  return {
    bot: job.bot,
    map: job.map,
    seed: job.seed,
    scenario: job.scenario,
    result: 'stop',
    hold: false,
    wave: 0,
    seconds: 0,
    wallMs: 0,
    tickMsAvg: 0,
    tickMsWorst: 0,
    watchdog: 0,
    stuck: 0,
    invariants: [message],
    waveStarts: {},
    hash: '',
    census: { sinter: 0, riggers: 0, carbines: 0, gaffs: 0, mortars: 0, sconces: 0, cairns: 0, yard: 0, range: 0 },
  };
}

function runPool(
  tasks: Task[],
  count: number,
  onGame: (result: GameResult) => void,
  onSeam: (rates: number[]) => void,
): Promise<void> {
  const queue = tasks.slice();
  return new Promise((resolve) => {
    let running = 0;
    let finished = 0;
    const slots: Slot[] = [];

    const shutdown = () => {
      if (running > 0 || queue.length > 0) return;
      for (const slot of slots) {
        if (slot.stopping) continue;
        slot.stopping = true;
        slot.worker.postMessage({ kind: 'stop' });
      }
    };

    const assign = (slot: Slot) => {
      const task = queue.shift();
      if (!task) {
        shutdown();
        return;
      }
      slot.settled = false;
      slot.task = task;
      running++;
      if (task.kind === 'seam') slot.worker.postMessage({ kind: 'seam' });
      else slot.worker.postMessage({ kind: 'game', job: task.job });
    };

    const take = (slot: Slot): Task | null => {
      if (slot.settled || !slot.task) return null;
      slot.settled = true;
      const task = slot.task;
      slot.task = null;
      running--;
      return task;
    };

    const listen = (slot: Slot) => {
      slot.worker.on('message', (msg: { kind: string; result?: GameResult; rates?: number[]; message?: string }) => {
        const task = take(slot);
        if (task) {
          if (msg.kind === 'game' && msg.result) onGame(msg.result);
          else if (msg.kind === 'seam' && msg.rates) onSeam(msg.rates);
          else if (msg.kind === 'error') {
            if (task.kind === 'seam') onGame(failedGame(task, msg.message ?? 'seam failed'));
            else onGame(failedGame(task, msg.message ?? 'game failed'));
          }
        }
        assign(slot);
      });
      slot.worker.on('exit', (code) => {
        if (slot.stopping) {
          finished++;
          if (finished === slots.length) resolve();
          return;
        }
        const task = take(slot);
        if (task && task.tries < 1) {
          task.tries += 1;
          queue.unshift(task);
        } else if (task) onGame(failedGame(task, `worker exited ${code}`));
        slot.worker = startWorker();
        slot.task = null;
        slot.settled = true;
        listen(slot);
        assign(slot);
      });
    };

    const n = Math.max(1, Math.min(count, Math.max(1, queue.length)));
    for (let i = 0; i < n; i++) {
      const slot: Slot = { worker: startWorker(), task: null, settled: true, stopping: false };
      slots.push(slot);
      listen(slot);
      assign(slot);
    }
  });
}

function lineOf(game: GameResult): string {
  const name = game.scenario === 'w10' ? `w10 ${game.bot}` : game.bot;
  return `${name} ${game.map} seed ${game.seed} ${game.result} wave ${game.wave} wall ${(game.wallMs / 1000).toFixed(1)}s sim ${game.seconds.toFixed(0)}s`;
}

function save(summary: unknown): void {
  mkdirSync('selfplay-results', { recursive: true });
  const path = 'selfplay-results/summary.json';
  writeFileSync('selfplay-results/summary.tmp', JSON.stringify(summary));
  rmSync(path, { force: true });
  renameSync('selfplay-results/summary.tmp', path);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1] + sorted[mid]) / 2;
  return sorted[mid];
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

interface Band {
  name: string;
  kind: 'hard' | 'soft';
  status: 'pass' | 'warn' | 'fail';
  measured: string;
  expected: string;
}

function judge(games: GameResult[], rates: number[] | null): { failures: string[]; warnings: string[]; bands: Band[]; table: unknown[] } {
  const failures: string[] = [];
  const warnings: string[] = [];
  const bands: Band[] = [];
  const band = (name: string, kind: 'hard' | 'soft', ok: boolean, measured: string, expected: string) => {
    const status = ok ? 'pass' : kind === 'hard' ? 'fail' : 'warn';
    bands.push({ name, kind, status, measured, expected });
    if (status === 'fail') failures.push(`${name}: ${measured} vs ${expected}`);
    if (status === 'warn') warnings.push(`${name}: ${measured} vs ${expected}`);
  };

  const full = games.filter((game) => game.scenario === 'full');
  const broken = full.filter((game) => game.invariants.length > 0 || game.watchdog > 0 || game.stuck > 0 || game.result === 'stop');
  const w10broken = games.filter((game) => game.scenario === 'w10' && (game.invariants.length > 0 || game.watchdog > 0 || game.stuck > 0 || game.result === 'stop'));
  const reasons = new Map<string, number>();
  for (const game of [...broken, ...w10broken]) {
    if (game.watchdog > 0) reasons.set('watchdog', (reasons.get('watchdog') ?? 0) + 1);
    if (game.stuck > 0) reasons.set('stuck', (reasons.get('stuck') ?? 0) + 1);
    if (game.result === 'stop') reasons.set('stopped', (reasons.get('stopped') ?? 0) + 1);
    for (const reason of game.invariants) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  const reasonText = reasons.size === 0 ? '0' : [...reasons.entries()].map(([reason, count]) => `${reason} ${count}`).join(', ');
  band('invariants and stuck', 'hard', broken.length + w10broken.length === 0, reasonText, '0');

  const kit = games.filter((game) => game.scenario === 'w10' && game.bot === 'kitA');
  const small = games.filter((game) => game.scenario === 'w10' && game.bot === 'kit2000');
  const kitRate = kit.length === 0 ? 0 : kit.filter((game) => game.hold).length / kit.length;
  const smallRate = small.length === 0 ? 1 : small.filter((game) => game.hold).length / small.length;
  band('W10 kit A hold', 'hard', kit.length > 0 && kitRate >= selfplay.expect.w10Kit.hold, `${kit.filter((game) => game.hold).length}/${kit.length}`, `>= ${selfplay.expect.w10Kit.hold}`);
  band('W10 2000 hold', 'hard', small.length > 0 && smallRate <= selfplay.expect.w10Small.hold, `${small.filter((game) => game.hold).length}/${small.length}`, `<= ${selfplay.expect.w10Small.hold}`);
  const clears = kit.filter((game) => game.hold).map((game) => game.seconds);
  const clearLo = selfplay.expect.w10Kit.clearMin;
  const clearHi = selfplay.expect.w10Kit.clearMax;
  const clearOk = clears.length === 0 || clears.every((seconds) => seconds >= clearLo && seconds <= clearHi);
  const clearText = clears.length === 0 ? 'no holds' : `median ${median(clears).toFixed(0)}s ${Math.min(...clears).toFixed(0)}-${Math.max(...clears).toFixed(0)}`;
  band('W10 kit clear time', 'soft', clearOk, clearText, `${clearLo}-${clearHi}s`);

  const idles = full.filter((game) => game.bot === 'idle');
  const idleBad = idles.filter((game) => !(game.result === 'loss' && game.wave <= selfplay.expect.idle.loseByWave));
  band('idle loses by W10', 'hard', idles.length > 0 && idleBad.length === 0, idleBad.length === 0 ? `${idles.length}/${idles.length} lost` : idleBad.map((game) => `${game.map} seed ${game.seed} wave ${game.wave}`).join(', '), `loss by wave ${selfplay.expect.idle.loseByWave}`);

  if (!rates) band('seam income', 'hard', false, 'missing', selfplay.seamIncome.perMinute.join('/'));
  else {
    const bits: string[] = [];
    let ok = true;
    rates.forEach((rate, index) => {
      const want = selfplay.seamIncome.perMinute[index];
      bits.push(`${rate.toFixed(1)}/${want}`);
      if (Math.abs(rate - want) / want > selfplay.invariants.seamBand) ok = false;
    });
    band('seam income', 'hard', ok, bits.join(', '), `within ${selfplay.invariants.seamBand}`);
  }

  const kitA = full.filter((game) => game.bot === 'kitA' && game.map === '3a');
  const broke = kitA.filter((game) => game.result === 'loss' && game.wave >= selfplay.expect.kitA.breakMin && game.wave <= selfplay.expect.kitA.breakMax);
  const brokeRate = kitA.length === 0 ? 0 : broke.length / kitA.length;
  band('kitA breaks W19-W21', 'soft', kitA.length > 0 && brokeRate >= selfplay.expect.kitA.rate, `${broke.length}/${kitA.length}`, `>= ${selfplay.expect.kitA.rate}`);

  const mortars = full.filter((game) => game.bot === 'noMortar' && game.map === '3a');
  const reached = mortars.filter((game) => game.wave >= selfplay.expect.noMortar.reachWave);
  const reachRate = mortars.length === 0 ? 0 : reached.length / mortars.length;
  band('noMortar reaches W25', 'soft', mortars.length > 0 && reachRate >= selfplay.expect.noMortar.rate, `${reached.length}/${mortars.length}`, `>= ${selfplay.expect.noMortar.rate}`);

  for (const wave of [10, 15, 20] as const) {
    const samples = kitA.map((game) => game.waveStarts[wave]).filter((value): value is number => value !== undefined);
    const want = selfplay.expect.waveStartSeconds[String(wave) as '10'];
    const span = selfplay.expect.waveStartSeconds.band;
    if (samples.length === 0) {
      band(`W${wave} start`, 'soft', false, 'not reached', `${want}s ±${span}`);
      continue;
    }
    const got = median(samples);
    const ok = Math.abs(got - want) / want <= span;
    band(`W${wave} start`, 'soft', ok, `median ${got.toFixed(0)}s n=${samples.length}`, `${want}s ±${span}`);
  }

  const table = [];
  for (const bot of selfplay.runner.matrix) {
    for (const map of MAPS) {
      const rows = full.filter((game) => game.bot === bot && game.map === map);
      const waves = rows.map((game) => game.wave);
      const byType: Record<string, number> = {};
      for (const game of rows) for (const reason of game.invariants) byType[reason] = (byType[reason] ?? 0) + 1;
      table.push({
        bot,
        map,
        games: rows.length,
        wins: rows.filter((game) => game.result === 'win').length,
        waveMedian: Number(median(waves).toFixed(1)),
        waveMin: waves.length ? Math.min(...waves) : 0,
        waveMax: waves.length ? Math.max(...waves) : 0,
        invariants: byType,
        watchdog: rows.reduce((sum, game) => sum + game.watchdog, 0),
        stuck: rows.reduce((sum, game) => sum + game.stuck, 0),
        tickMsAvg: Number(mean(rows.map((game) => game.tickMsAvg)).toFixed(3)),
        tickMsWorst: Number(Math.max(0, ...rows.map((game) => game.tickMsWorst)).toFixed(3)),
      });
    }
  }
  return { failures, warnings, bands, table };
}

function runFast(): number {
  const started = Date.now();
  const failures: string[] = [];
  const rows: string[] = [];
  try {
    checkBooks();
    checkPaths();
  } catch (err) {
    failures.push(err instanceof Error ? err.message : String(err));
  }
  if (runSlice(1, 400) !== runSlice(1, 400)) failures.push('determinism hash diverged');

  const seedArg = process.argv.find((arg) => arg.startsWith('--seeds='));
  const seeds = seedArg ? seedArg.slice('--seeds='.length).split(',').map(Number) : [1, 2, 3, 4];
  const kitHolds = seeds.map((seed) => runGame({ bot: 'kitA', map: '3a', seed, scenario: 'w10' }));
  const smallHolds = seeds.map((seed) => runGame({ bot: 'kit2000', map: '3a', seed, scenario: 'w10' }));
  for (const row of kitHolds) console.log(`kitA seed ${row.seed} hold=${row.hold} ${row.seconds.toFixed(0)}s stuck=${row.stuck}`);
  for (const row of smallHolds) console.log(`kit2000 seed ${row.seed} hold=${row.hold} ${row.seconds.toFixed(0)}s stuck=${row.stuck}`);
  const kitRate = kitHolds.filter((row) => row.hold).length / kitHolds.length;
  const smallRate = smallHolds.filter((row) => row.hold).length / smallHolds.length;
  rows.push(`W10 kitA-6k holds ${kitHolds.filter((row) => row.hold).length}/${kitHolds.length}`);
  rows.push(`W10 2000 holds ${smallHolds.filter((row) => row.hold).length}/${smallHolds.length}`);
  if (kitRate < selfplay.expect.w10Kit.fastHold) failures.push(`kit A held ${kitRate}, wanted >= ${selfplay.expect.w10Kit.fastHold}`);
  if (smallRate > selfplay.expect.w10Small.fastHold) failures.push(`2000 kit held ${smallRate}, wanted <= ${selfplay.expect.w10Small.fastHold}`);
  if (kitHolds.some((row) => row.stuck > 0) || smallHolds.some((row) => row.stuck > 0)) failures.push('stuck bugs in a W10 fight');

  console.log('idle 3a');
  if (!idleLoses('3a')) failures.push('idle held on 3a');
  console.log('idle A');
  if (!idleLoses('A')) failures.push('idle held on map A');

  const rates = seamRates();
  rates.forEach((rate, index) => {
    const want = selfplay.seamIncome.perMinute[index];
    rows.push(`seam ${index + 1}: ${rate.toFixed(1)} / min (want ${want})`);
    if (Math.abs(rate - want) / want > selfplay.invariants.seamBand) failures.push(`seam ${index + 1} paid ${rate.toFixed(1)}`);
  });

  const probe = runGame({ bot: 'idle', map: '3a', seed: 1, scenario: 'full' }, 30);
  if (probe.invariants.length > 0) failures.push(probe.invariants.join(', '));

  rows.push(`jobs ${workerCount()}  wall ${((Date.now() - started) / 1000).toFixed(1)} s  fast true`);
  console.log(rows.join('\n'));
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    return 1;
  }
  console.log('self-play ok');
  return 0;
}

function fullTask(bot: string, map: '3a' | 'A', seed: number): Task {
  return { kind: 'game', tries: 0, job: { bot, map, seed, scenario: 'full' } };
}

function w10Task(bot: string, seed: number): Task {
  return { kind: 'game', tries: 0, job: { bot, map: '3a', seed, scenario: 'w10' } };
}

function seedsFor(bot: string, short: boolean): number {
  if (short && selfplay.runner.shortBots.includes(bot)) return selfplay.runner.shortSeeds;
  return selfplay.runner.fullSeeds;
}

async function runFull(): Promise<number> {
  const started = Date.now();
  const workers = workerCount();
  try {
    checkBooks();
    checkPaths();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 1;
  }
  if (runSlice(1, 400) !== runSlice(1, 400)) {
    console.error('determinism hash diverged');
    return 1;
  }

  const games: GameResult[] = [];
  let rates: number[] | null = null;
  const plan = { text: 'measuring one game of each bot', short: false, estimateMin: 0 };
  const snapshot = (complete: boolean) => save({
    complete,
    workers,
    jobs: games.length + (rates ? 1 : 0),
    wallSec: (Date.now() - started) / 1000,
    seedPlan: plan.text,
    games,
    seams: rates,
  });
  const takeGame = (result: GameResult) => {
    if (result.bot === 'seam') {
      console.error(result.invariants.join(', '));
      snapshot(false);
      return;
    }
    games.push(result);
    console.log(lineOf(result));
    snapshot(false);
  };

  const first: Task[] = [{ kind: 'seam', tries: 0 }];
  for (const bot of selfplay.runner.matrix) {
    for (const map of MAPS) first.push(fullTask(bot, map, 1));
  }
  for (const bot of ['kitA', 'kit2000']) {
    for (let seed = 1; seed <= selfplay.runner.fullSeeds; seed++) first.push(w10Task(bot, seed));
  }
  console.log(`workers ${workers}  measuring ${first.length} jobs`);
  await runPool(first, workers, takeGame, (got) => {
    rates = got;
  });

  const played = games.filter((game) => game.scenario === 'full' && game.seconds > 0);
  if (played.length === 0) {
    snapshot(false);
    console.error('workers did not finish a game');
    return 1;
  }

  const elapsed = (Date.now() - started) / 1000;
  const wallOf = (bot: string, map: '3a' | 'A') => {
    const rows = games.filter((game) => game.scenario === 'full' && game.bot === bot && game.map === map && game.seconds > 0);
    if (rows.length === 0) return 60;
    return Math.max(1, mean(rows.map((game) => game.wallMs)) / 1000);
  };
  const moreSeconds = (short: boolean) => {
    let work = 0;
    for (const bot of selfplay.runner.matrix) {
      for (const map of MAPS) {
        const have = games.filter((game) => game.scenario === 'full' && game.bot === bot && game.map === map).length;
        work += Math.max(0, seedsFor(bot, short) - have) * wallOf(bot, map);
      }
    }
    return work;
  };
  const fullMin = (elapsed + moreSeconds(false) / workers) / 60;
  const mixedMin = (elapsed + moreSeconds(true) / workers) / 60;
  plan.short = fullMin > selfplay.runner.minuteBudget;
  plan.estimateMin = plan.short ? mixedMin : fullMin;
  plan.text = plan.short
    ? `kitA, kit2000, idle at ${selfplay.runner.fullSeeds}; ${selfplay.runner.shortBots.join(', ')} at ${selfplay.runner.shortSeeds} (full estimate ${fullMin.toFixed(0)} min, this plan ${mixedMin.toFixed(0)} min)`
    : `all bots at ${selfplay.runner.fullSeeds} (estimate ${fullMin.toFixed(0)} min)`;
  console.log(plan.text);

  const rest: Task[] = [];
  for (const bot of selfplay.runner.matrix) {
    const want = seedsFor(bot, plan.short);
    for (const map of MAPS) {
      const have = new Set(games.filter((game) => game.scenario === 'full' && game.bot === bot && game.map === map).map((game) => game.seed));
      for (let seed = 1; seed <= want; seed++) if (!have.has(seed)) rest.push(fullTask(bot, map, seed));
    }
  }
  if (rest.length > 0) {
    console.log(`remaining ${rest.length} games`);
    await runPool(rest, workers, takeGame, () => {});
  }

  const judged = judge(games, rates);
  const summary = {
    complete: true,
    workers,
    jobs: games.length + (rates ? 1 : 0),
    wallSec: (Date.now() - started) / 1000,
    seedPlan: plan.text,
    estimateMin: plan.estimateMin,
    games,
    seams: rates,
    failures: judged.failures,
    warnings: judged.warnings,
    bands: judged.bands,
    table: judged.table,
  };
  save(summary);
  writeFileSync('selfplay-results/summary.md', [
    plan.text,
    `workers ${workers}  jobs ${summary.jobs}  wall ${summary.wallSec.toFixed(1)}s`,
    ...judged.bands.map((item) => `${item.status} ${item.kind} ${item.name}: ${item.measured} vs ${item.expected}`),
    ...judged.table.map((row) => JSON.stringify(row)),
  ].join('\n'));
  for (const item of judged.bands) console.log(`${item.status} ${item.kind} ${item.name}: ${item.measured} vs ${item.expected}`);
  console.log(`workers ${workers}  jobs ${summary.jobs}  wall ${(summary.wallSec / 60).toFixed(1)} min`);
  if (judged.failures.length > 0) {
    console.error(judged.failures.join('\n'));
    return 1;
  }
  console.log('self-play ok');
  return 0;
}

const fast = process.argv.includes('--fast');
if (fast) process.exit(runFast());
process.exit(await runFull());
