// Loads the JSON numbers and checks the key tables.
import blurbsJson from '../data/blurbs.json';
import buildingsJson from '../data/buildings.json';
import commandsJson from '../data/commands.json';
import mapJson from '../data/map.json';
import phase2Json from '../data/phase2.json';
import phase3Json from '../data/phase3a.json';
import phase3bJson from '../data/phase3b.json';
import resourcesJson from '../data/resources.json';
import simJson from '../data/sim.json';
import soundsJson from '../data/sounds.json';
import spawnerJson from '../data/spawner.json';
import spritesJson from '../data/sprites.json';
import stringsJson from '../data/strings.json';
import unitsJson from '../data/units.json';
import viewJson from '../data/view.json';
import { type Chord, type CommandDef, type KeyTables, lintKeyTables } from './keylint';

export interface UnitDef {
  name: string;
  hp: number;
  armor: number;
  armorType: string;
  damage: number;
  cooldown: number;
  range: number;
  weapon: string;
  speed: number;
  sight: number;
  radius: number;
  supply: number;
  accelTicks: number;
  decelTicks: number;
  autoAcquire: boolean;
  attacks: boolean;
  aggroRange?: number;
  leash?: number;
  prefer?: string;
  mark: string;
  sprite?: string;
  cleave?: number;
  cleaveRadius?: number;
  braceArmor?: number;
  braceSeconds?: number;
  threat?: number;
  bonusLight?: number;
  bonusStructure?: number;
  stopAtRange?: boolean;
  prefersHigh?: boolean;
  /** Ticks of wind-up before the damage tick. The cooldown is measured damage to damage. */
  windup?: number;
  /** How long the attack picture lasts, in ticks. It does not delay the next shot or movement. */
  backswing?: number;
  minRange?: number;
  structureBonus?: number;
  shellSpeed?: number;
  deployTicks?: number;
  deadZone?: number;
  standIn?: string;
  mass?: number;
  costS?: number;
  bounty?: number;
}

export interface TrainDef {
  unit: string;
  cost: number;
  costN?: number;
  time: number;
  command: string;
}

export interface StakeDef {
  name: string;
  hp: number;
  armor: number;
  armorType: string;
  sight: number;
  radius: number;
  footprint: [number, number];
  supplyProvided: number;
  attacks: boolean;
  mark: string;
  trains: TrainDef[];
  sprite?: string;
}

export interface StructureDef {
  name: string;
  costS: number;
  costD: number;
  costN: number;
  time: number;
  hp: number;
  armor: number;
  armorType: string;
  sight: number;
  radius: number;
  footprint: [number, number];
  supplyProvided: number;
  requires: string;
  costH?: number;
  sprite: string;
  mark: string;
  blocks: boolean;
  attacks?: boolean;
  damage?: number;
  cooldown?: number;
  range?: number;
  weapon?: string;
  /** How long the attack picture lasts, in ticks. It does not delay the next shot. */
  backswing?: number;
  trains?: TrainDef[];
  paths?: Record<string, SconcePath>;
}

export interface SconcePath {
  name: string;
  costS: number;
  costD: number;
  costN: number;
  time: number;
  hp: number;
  damage: number;
  cooldown: number;
  range: number;
  weapon: string;
  sprite: string;
  bonusLight?: number;
  beamTo?: number;
  beamTicks?: number;
  sticky?: boolean;
  naphtha?: number;
  poolRadius?: number;
  poolDps?: number;
  poolTicks?: number;
  poolSlow?: number;
  targeting?: string;
  /** How long the attack picture lasts, in ticks. It does not delay the next shot. */
  backswing?: number;
}

export interface GameData {
  sim: typeof simJson;
  resources: typeof resourcesJson;
  phase2: typeof phase2Json;
  phase3: typeof phase3Json;
  phase3b: typeof phase3bJson;
  units: Record<string, UnitDef>;
  stake: StakeDef;
  structures: Record<string, StructureDef>;
  spawner: {
    firstDelayTicks: number;
    intervalTicks: number;
    baseCount: number;
    perPack: number;
    cap: number;
    points: [number, number][];
  };
  map: typeof mapJson;
  strings: typeof stringsJson;
  sounds: typeof soundsJson;
  sprites: typeof spritesJson;
  view: typeof viewJson;
  blurbs: Record<string, string>;
  keys: KeyTables;
  commands: CommandDef[];
}

function expandGroups(count: number, prefix: string): CommandDef[] {
  const extra: CommandDef[] = [];
  for (let n = 1; n <= count; n++) {
    const key = `${prefix}${n}`;
    const both = (chords: Chord[]) => ({ mnemonic: chords, grid: chords.map((c) => ({ ...c })) });
    extra.push({
      id: `group-recall-${n}`,
      label: `Group ${n}`,
      description: `Recall control group ${n}. Press twice to centre.`,
      global: true,
      defaults: both([{ match: 'code', key }]),
    });
    extra.push({
      id: `group-set-${n}`,
      label: `Set group ${n}`,
      description: `Save the selection as group ${n}.`,
      global: true,
      defaults: both([
        { match: 'code', key, ctrl: true },
        { match: 'code', key, alt: true, steal: true },
      ]),
    });
    extra.push({
      id: `group-add-${n}`,
      label: `Add to group ${n}`,
      description: `Add the selection to group ${n}.`,
      global: true,
      defaults: both([{ match: 'code', key, shift: true }]),
    });
  }
  return extra;
}

export function loadGameData(): GameData {
  const units = unitsJson as Record<string, UnitDef>;
  const stake = buildingsJson.stake as StakeDef;
  const hz = simJson.tickHz;
  const rawKeys = commandsJson as unknown as KeyTables & {
    controlGroups: { count: number; keyPrefix: string };
  };
  const commands = [
    ...rawKeys.commands,
    ...expandGroups(rawKeys.controlGroups.count, rawKeys.controlGroups.keyPrefix),
  ];
  const keys: KeyTables = {
    defaultScheme: rawKeys.defaultScheme,
    gridSlots: rawKeys.gridSlots,
    browserReserved: rawKeys.browserReserved,
    alwaysPrevent: rawKeys.alwaysPrevent,
    cards: rawKeys.cards,
    commands,
  };
  const problems = lintKeyTables(keys);
  if (problems.length > 0) {
    throw new Error(`Key bindings failed validation:\n${problems.join('\n')}`);
  }
  if (!units.rigger || !units.carbine || !units.burr) {
    throw new Error('Unit table is missing rigger, carbine, or burr');
  }
  return {
    sim: simJson,
    resources: resourcesJson,
    units,
    stake,
    structures: buildingsJson.structures as unknown as Record<string, StructureDef>,
    phase2: phase2Json,
    phase3: phase3Json,
    phase3b: phase3bJson,
    spawner: {
      firstDelayTicks: Math.round(spawnerJson.firstDelaySeconds * hz),
      intervalTicks: Math.round(spawnerJson.intervalSeconds * hz),
      baseCount: spawnerJson.baseCount,
      perPack: spawnerJson.perPack,
      cap: spawnerJson.cap,
      points: spawnerJson.points as [number, number][],
    },
    map: mapJson,
    strings: stringsJson,
    sounds: soundsJson,
    sprites: spritesJson,
    view: viewJson,
    blurbs: blurbsJson,
    keys,
    commands,
  };
}

export interface KeyOverrideFile {
  scheme?: string;
  overrides?: Record<string, { mnemonic?: Chord[]; grid?: Chord[] }>;
}

/** Apply a localStorage override. Invalid results are rejected so the game still loads. */
export function applyKeyOverrides(data: GameData, file: KeyOverrideFile | null): { data: GameData; errors: string[] } {
  if (!file) return { data, errors: [] };
  const commands = data.commands.map((command) => {
    const over = file.overrides?.[command.id];
    if (!over) return command;
    return {
      ...command,
      defaults: {
        mnemonic: over.mnemonic ?? command.defaults.mnemonic,
        grid: over.grid ?? command.defaults.grid,
      },
    };
  });
  const keys: KeyTables = { ...data.keys, commands };
  if (file.scheme === 'mnemonic' || file.scheme === 'grid') keys.defaultScheme = file.scheme;
  const errors = lintKeyTables(keys);
  if (errors.length > 0) return { data, errors };
  return { data: { ...data, keys, commands }, errors: [] };
}
