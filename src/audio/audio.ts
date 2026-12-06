// Plays the 11 recorded effects. Events with no file stay silent.
import type { GameData } from '../sim/data';

export interface SoundLogEntry {
  at: number;
  id: string;
}

type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle';

/**
 * Four persisted volume channels. The context starts on the first click.
 * Events with no file play a generated blip, or nothing if no blip is set.
 */
export class AudioBus {
  readonly log: SoundLogEntry[] = [];
  private ctx: AudioContext | null = null;
  private readonly gains = new Map<string, GainNode>();
  private master: GainNode | null = null;
  private readonly last = new Map<string, number>();
  private readonly voices = new Map<string, number>();
  private volumes: Record<string, number>;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly pendingFiles = new Map<string, ArrayBuffer>();
  private readonly deathAt: number[] = [];
  private readonly frayAt: number[] = [];

  constructor(private readonly data: GameData['sounds']) {
    this.volumes = { ...data.defaults, ...readVolumes() };
    for (const spec of Object.values(data.events)) {
      if (spec.file) void this.fetchFile(spec.file);
    }
  }

  unlock(): void {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volumes.master ?? 1;
    this.master.connect(ctx.destination);
    for (const channel of this.data.channels) {
      if (channel === 'master') continue;
      const gain = ctx.createGain();
      gain.gain.value = this.volumes[channel] ?? 1;
      gain.connect(this.master);
      this.gains.set(channel, gain);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    for (const [file, bytes] of this.pendingFiles) void this.decode(file, bytes);
  }

  private fetchFile(file: string): void {
    void fetch(file)
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .then((bytes) => {
        if (!bytes) return;
        this.pendingFiles.set(file, bytes);
        if (this.ctx) void this.decode(file, bytes);
      })
      .catch(() => undefined);
  }

  private async decode(file: string, bytes: ArrayBuffer): Promise<void> {
    if (!this.ctx || this.buffers.has(file)) return;
    try {
      const copy = bytes.slice(0);
      const buffer = await this.ctx.decodeAudioData(copy);
      this.buffers.set(file, buffer);
    } catch {
      // A missing or unreadable file stays silent.
    }
  }

  /** Drop extra death voices instead of queueing them. */
  private allowDeath(id: string, now: number): boolean {
    const crowd = this.data.crowd;
    const windowMs = crowd?.frayWindowMs ?? 250;
    while (this.deathAt.length > 0 && now - this.deathAt[0] > windowMs) this.deathAt.shift();
    while (this.frayAt.length > 0 && now - this.frayAt[0] > windowMs) this.frayAt.shift();
    if (this.deathAt.length >= (crowd?.enemyDeaths ?? 6)) return false;
    if (id.startsWith('unit.fray') && this.frayAt.length >= (crowd?.frayDeaths ?? 4)) return false;
    this.deathAt.push(now);
    if (id.startsWith('unit.fray')) this.frayAt.push(now);
    return true;
  }

  setVolume(channel: string, value: number): void {
    this.volumes[channel] = value;
    if (channel === 'master' && this.master) this.master.gain.value = value;
    else this.gains.get(channel)!.gain.value = value;
    localStorage.setItem('lantern-line-volumes', JSON.stringify(this.volumes));
  }

  volume(channel: string): number {
    return this.volumes[channel] ?? 1;
  }

  play(id: string): void {
    const now = performance.now();
    if (id.endsWith('.death') && !this.allowDeath(id, now)) return;
    this.log.push({ at: now, id });
    if (this.log.length > 40) this.log.shift();
    console.debug('[sound]', id);
    const spec = this.data.events[id as keyof typeof this.data.events] as { file?: string; volume: number; channel: string; cooldown: number; maxVoices: number; pitchSemitones?: number; blip?: { freq: number; dur: number; wave: string } } | undefined;
    if (!spec) return;
    const prev = this.last.get(id) ?? -Infinity;
    if (id !== 'ui.order_tick' && spec.cooldown > 0 && now - prev < spec.cooldown * 1000) return;
    const active = this.voices.get(id) ?? 0;
    if (id !== 'ui.order_tick' && active >= spec.maxVoices) return;
    this.last.set(id, now);
    if (!this.ctx) return;
    const channel = this.gains.get(spec.channel) ?? this.master;
    if (!channel) return;
    if (spec.file) {
      const buffer = this.buffers.get(spec.file);
      if (!buffer) return;
      const source = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = spec.pitchSemitones ? 2 ** (spec.pitchSemitones / 12) : 1;
      gain.gain.value = Math.max(0.0001, spec.volume);
      source.connect(gain);
      gain.connect(channel);
      source.start();
      this.voices.set(id, active + 1);
      source.onended = () => this.voices.set(id, Math.max(0, (this.voices.get(id) ?? 1) - 1));
      return;
    }
    if (!spec.blip) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = spec.blip.wave as Wave;
    osc.frequency.value = spec.blip.freq;
    gain.gain.setValueAtTime(Math.max(0.0001, spec.volume), this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + spec.blip.dur);
    osc.connect(gain);
    gain.connect(channel);
    osc.start();
    osc.stop(this.ctx.currentTime + spec.blip.dur);
    this.voices.set(id, active + 1);
    osc.onended = () => this.voices.set(id, Math.max(0, (this.voices.get(id) ?? 1) - 1));
  }
}

function readVolumes(): Record<string, number> {
  try {
    const raw = localStorage.getItem('lantern-line-volumes');
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/**
 * Voice is not recorded in this phase. The gate is here so a later line
 * can obey one line per 1.5 seconds and 5 seconds per unit type.
 * Narrator lines would outrank unit radio. Most move orders stay silent.
 */
export class VoiceGate {
  private nextGlobal = 0;
  private readonly nextByUnit = new Map<string, number>();

  allow(kind: string, narrator: boolean, now: number): boolean {
    if (now < this.nextGlobal && !narrator) return false;
    const unitAt = this.nextByUnit.get(kind) ?? 0;
    if (now < unitAt) return false;
    this.nextGlobal = now + 1500;
    this.nextByUnit.set(kind, now + 5000);
    return true;
  }
}
