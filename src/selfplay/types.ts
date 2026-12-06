// Shared shapes for a headless match. The worker and the test both use these.
export interface GameJob {
  bot: string;
  map: '3a' | 'A';
  seed: number;
  scenario: 'full' | 'w10';
}

export interface Census {
  sinter: number;
  riggers: number;
  carbines: number;
  gaffs: number;
  mortars: number;
  sconces: number;
  cairns: number;
  yard: number;
  range: number;
}

export interface GameResult {
  bot: string;
  map: '3a' | 'A';
  seed: number;
  scenario: 'full' | 'w10';
  result: 'win' | 'loss' | 'hold' | 'stop';
  hold: boolean;
  wave: number;
  seconds: number;
  wallMs: number;
  tickMsAvg: number;
  tickMsWorst: number;
  watchdog: number;
  stuck: number;
  invariants: string[];
  waveStarts: Partial<Record<10 | 15 | 20, number>>;
  hash: string;
  census: Census;
}
