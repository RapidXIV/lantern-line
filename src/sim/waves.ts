// Wave budgets and the W1–W10 rosters. Counts come from the phase brief.
import phase3 from '../data/phase3a.json';

export interface WaveRoster {
  wave: number;
  budget: number;
  burr: number;
  scute: number;
  quill: number;
  hardened: number;
  packBurr: number;
  packScute: number;
  packQuill: number;
  elite: boolean;
  boss: boolean;
  fray?: number;
}

interface ScriptedWave {
  burr: number;
  fray: number;
  scute: number;
  quill: number;
  hardened: number;
  packBurr: number;
  packScute: number;
  packQuill: number;
}

const SCRIPTED: Record<number, Omit<WaveRoster, 'wave' | 'budget' | 'elite' | 'boss'>> = {
  1: { burr: 10, scute: 0, quill: 0, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  2: { burr: 17, scute: 0, quill: 0, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  3: { burr: 23, scute: 1, quill: 0, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  4: { burr: 28, scute: 1, quill: 3, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  5: { burr: 32, scute: 3, quill: 9, hardened: 2, packBurr: 0, packScute: 0, packQuill: 0 },
  6: { burr: 33, scute: 4, quill: 8, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  7: { burr: 36, scute: 5, quill: 12, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  8: { burr: 41, scute: 6, quill: 16, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  9: { burr: 44, scute: 8, quill: 19, hardened: 0, packBurr: 0, packScute: 0, packQuill: 0 },
  10: { burr: 67, scute: 11, quill: 28, hardened: 0, packBurr: 3, packScute: 9, packQuill: 3 },
};

/** Base budget before the elite or boss multiplier. */
export function baseBudget(n: number): number {
  const curve = 6 + 4 * Math.pow(n, 1.5);
  const decade = 1 + 0.1 * Math.floor((n - 1) / 10);
  const late = n > 30 ? Math.pow(1.03, n - 30) : 1;
  return curve * decade * late;
}

/** Listed threat budget, including the elite and boss multipliers. */
export function waveBudget(n: number): number {
  const base = baseBudget(n);
  const elite = n % 5 === 0 && n % 10 !== 0;
  const boss = n % 10 === 0;
  if (elite) return Math.round(base * Math.max(1.2, (1.14 * baseBudget(n + 1)) / base));
  if (boss) return Math.round(base * Math.max(1.3, (1.27 * baseBudget(n + 1)) / base));
  return Math.round(base);
}

export function waveRoster(n: number): WaveRoster {
  const elite = n % 5 === 0 && n % 10 !== 0;
  const boss = n % 10 === 0;
  const budget = waveBudget(n);
  if (SCRIPTED[n]) {
    return { wave: n, budget, elite, boss, ...SCRIPTED[n] };
  }
  let packBurr = 0;
  let packScute = 0;
  let packQuill = 0;
  let filler = budget;
  if (boss) {
    const threat = 45 + 15 * (n / 10 - 1);
    const scale = threat / 45;
    packScute = Math.round(9 * scale);
    packQuill = Math.round(3 * scale);
    packBurr = Math.round(3 * scale);
    filler = Math.max(0, budget - (packScute * 4 + packQuill * 2 + packBurr));
  }
  const scuteShare = Math.min(0.52, 0.26 + 0.012 * (n - 11));
  const quillShare = Math.min(0.4, 0.3 + 0.005 * (n - 11));
  let scute = Math.floor((filler * scuteShare) / 4);
  const quill = Math.floor((filler * quillShare) / 2);
  const spent = scute * 4 + quill * 2;
  const burr = Math.max(0, Math.round(filler - spent));
  const harden = 2 + Math.floor(n / 10);
  const hardened = Math.min(scute, harden);
  scute -= hardened;
  return {
    wave: n,
    budget,
    burr,
    scute,
    quill,
    hardened,
    packBurr,
    packScute,
    packQuill,
    elite,
    boss,
  };
}

export function rosterThreat(roster: WaveRoster): number {
  const fray = (roster.fray ?? 0) * 0.5;
  const bodies = roster.burr + roster.packBurr + fray + (roster.scute + roster.hardened + roster.packScute) * 4 + (roster.quill + roster.packQuill) * 2;
  return bodies;
}

/** Density multiplier D(N). Waves 1–10 are listed. Later waves climb by a fixed step. */
export function waveDensity(n: number): number {
  const listed = (phase3.density as Record<string, number>)[String(n)];
  if (listed !== undefined) return listed;
  return phase3.density['10'] + phase3.densityStep * (n - 10);
}

/** The wave the director actually spawns. Waves 1–10 are the Phase 3A table. */
export function liveRoster(n: number): WaveRoster {
  const elite = n % 5 === 0 && n % 10 !== 0;
  const boss = n % 10 === 0;
  const budget = waveBudget(n);
  const script = (phase3.waves as Record<string, ScriptedWave>)[String(n)];
  if (script) return { wave: n, budget, elite, boss, ...script };
  const base = waveRoster(n);
  const d = waveDensity(n);
  const scale = (value: number) => Math.max(0, Math.round(value * d));
  const slots = scale(base.burr + base.packBurr);
  const pairs = Math.floor(slots / 2);
  const packBurr = Math.min(scale(base.packBurr), slots - pairs);
  return {
    wave: n,
    budget,
    elite,
    boss,
    burr: Math.max(0, slots - pairs - packBurr),
    fray: pairs * 2,
    scute: scale(base.scute),
    quill: scale(base.quill),
    hardened: scale(base.hardened),
    packBurr,
    packScute: scale(base.packScute),
    packQuill: scale(base.packQuill),
  };
}

/** How many bodies a roster puts on the field, counting a Fray as one body. */
export function rosterBodies(roster: WaveRoster): number {
  return roster.burr + (roster.fray ?? 0) + roster.scute + roster.quill + roster.hardened
    + roster.packBurr + roster.packScute + roster.packQuill;
}

/** How many Welts announce this wave. W10 uses one. */
export function weltCount(wave: number): number {
  if (wave >= 5 && wave <= 9) return 2;
  return 1;
}
