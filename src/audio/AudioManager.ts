import { LofiSynth, playSynthSfx, SynthAmbience } from './synth';

/**
 * Musik, Umgebungsgeräusche und Effekte.
 * Lädt (falls vorhanden) Dateien aus public/audio/ – sonst erklingen prozedurale Ersatzklänge.
 * Dateinamen siehe AUDIO_FILES; einfach eigene/ElevenLabs-Dateien unter diesen Namen ablegen.
 */
export const AUDIO_FILES = {
  music: 'music.mp3',
  day: 'ambience-day.mp3',
  night: 'ambience-night.mp3',
  water: 'fountain.mp3',
  chime: 'chime.mp3',
  celebrate: 'celebrate.mp3',
  levelup: 'levelup.mp3',
  reward: 'reward.mp3',
} as const;

export type SfxName = 'chime' | 'celebrate' | 'levelup' | 'reward' | 'tap';
type FileKey = keyof typeof AUDIO_FILES;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private ambBus!: GainNode;
  private sfxBus!: GainNode;
  private buffers = new Map<FileKey, AudioBuffer>();
  private loopGains: Partial<Record<'day' | 'night' | 'water', GainNode>> = {};
  private musicSource: AudioBufferSourceNode | null = null;
  private lofi: LofiSynth | null = null;
  private synthAmb: SynthAmbience | null = null;
  private unlocked = false;

  muted = false;
  musicOn = true;
  soundOn = true;

  constructor() {
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, capture: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  /** Browser erlauben Audio erst nach einer Nutzeraktion. */
  private async unlock(): Promise<void> {
    if (this.unlocked) return;
    this.unlocked = true;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.musicBus = this.bus(0.3);
    this.ambBus = this.bus(0.55);
    this.sfxBus = this.bus(0.8);
    this.applyVolumes(true);
    await this.loadAll();
    this.startLoops();
  }

  private bus(v: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = v;
    g.connect(this.master);
    return g;
  }

  private async loadAll(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    await Promise.all(
      (Object.keys(AUDIO_FILES) as FileKey[]).map(async (key) => {
        try {
          const res = await fetch(`${base}audio/${AUDIO_FILES[key]}`);
          const type = res.headers.get('content-type') ?? '';
          if (!res.ok || type.includes('text/html')) return;
          this.buffers.set(key, await this.ctx!.decodeAudioData(await res.arrayBuffer()));
        } catch {
          /* fehlt → Ersatzklang */
        }
      }),
    );
  }

  private loop(key: 'day' | 'night' | 'water', bus: AudioNode): GainNode | null {
    const buf = this.buffers.get(key);
    if (!buf) return null;
    const src = this.ctx!.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = this.ctx!.createGain();
    g.gain.value = 0;
    src.connect(g).connect(bus);
    src.start(0, Math.random() * buf.duration);
    return g;
  }

  private startLoops(): void {
    const ctx = this.ctx!;
    for (const key of ['day', 'night', 'water'] as const) {
      const g = this.loop(key, this.ambBus);
      if (g) this.loopGains[key] = g;
    }
    if (!this.loopGains.day || !this.loopGains.night || !this.loopGains.water) {
      this.synthAmb = new SynthAmbience(ctx, this.ambBus);
    }
    this.startMusic();
  }

  private startMusic(): void {
    if (!this.ctx || !this.musicOn || this.musicSource || this.lofi) return;
    const buf = this.buffers.get('music');
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.musicBus);
      src.start();
      this.musicSource = src;
    } else {
      this.lofi = new LofiSynth(this.ctx, this.musicBus);
      this.lofi.start();
    }
  }

  private stopMusic(): void {
    this.musicSource?.stop();
    this.musicSource = null;
    this.lofi?.stop();
    this.lofi = null;
  }

  private applyVolumes(instant = false): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const set = (g: GainNode, v: number) => (instant ? g.gain.setValueAtTime(v, t) : g.gain.setTargetAtTime(v, t, 0.25));
    set(this.master, this.muted ? 0 : 0.9);
    set(this.musicBus, this.musicOn ? 0.3 : 0);
    set(this.ambBus, this.soundOn ? 0.55 : 0);
    set(this.sfxBus, this.soundOn ? 0.8 : 0);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyVolumes();
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    this.applyVolumes();
    if (on) this.startMusic();
    else window.setTimeout(() => !this.musicOn && this.stopMusic(), 800);
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    this.applyVolumes();
  }

  /** Jeden Frame: Tag/Nacht-Mischung und Nähe zu Wasser (0..1). */
  update(night: number, waterNearness: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const day = Math.max(0, 1 - night * 1.4);
    const nightAmt = Math.max(0, (night - 0.3) / 0.7);
    this.loopGains.day?.gain.setTargetAtTime(day * 0.8, t, 1);
    this.loopGains.night?.gain.setTargetAtTime(nightAmt * 0.8, t, 1);
    const water = this.loopGains.water ?? this.synthAmb?.water;
    water?.gain.setTargetAtTime(waterNearness * (this.loopGains.water ? 0.9 : 0.06), t, 0.3);
    this.synthAmb?.update(night);
  }

  play(name: SfxName): void {
    if (!this.ctx || !this.soundOn || this.muted) return;
    const buf = name !== 'tap' ? this.buffers.get(name) : undefined;
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.sfxBus);
      src.start();
    } else {
      playSynthSfx(this.ctx, this.sfxBus, name);
    }
  }
}
