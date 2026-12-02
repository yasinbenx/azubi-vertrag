/**
 * Prozedurale Klänge (WebAudio) als Ersatz, solange keine Audiodateien in public/audio liegen.
 * Alles bewusst leise, weich und warm.
 */

let noiseBuf: AudioBuffer | null = null;
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const len = ctx.sampleRate * 2;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/** Glocke: Grundton + unharmonische Obertöne, exponentiell abklingend. */
export function bell(ctx: AudioContext, out: AudioNode, freq: number, when: number, gain = 0.25, decay = 1.6): void {
  for (const [ratio, amp] of [[1, 1], [2.76, 0.35], [5.4, 0.12]] as const) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq * ratio;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain * amp, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay / ratio);
    o.connect(g).connect(out);
    o.start(when);
    o.stop(when + decay + 0.1);
  }
}

export function playSynthSfx(ctx: AudioContext, out: AudioNode, name: string): void {
  const t = ctx.currentTime + 0.01;
  if (name === 'chime') {
    bell(ctx, out, midi(81), t, 0.22);
    bell(ctx, out, midi(88), t + 0.12, 0.18);
  } else if (name === 'celebrate') {
    [74, 78, 81, 86, 90, 93].forEach((n, i) => bell(ctx, out, midi(n), t + i * 0.09, 0.16, 2.2));
  } else if (name === 'levelup') {
    [72, 76, 79, 84].forEach((n, i) => bell(ctx, out, midi(n), t + i * 0.1, 0.2, 1.2));
    bell(ctx, out, midi(91), t + 0.45, 0.12, 2);
  } else if (name === 'reward') {
    [79, 83, 86, 91, 95].forEach((n, i) => bell(ctx, out, midi(n), t + i * 0.07, 0.14, 2.4));
  } else {
    // 'tap': weiches Klicken
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(500, t + 0.06);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.1);
  }
}

/**
 * Generativer Lofi-Loop: E-Piano-Akkorde, gezupfte Melodie (Hijaz-Skala), weiche Drums, Knistern.
 */
export class LofiSynth {
  private timer = 0;
  private nextTime = 0;
  private step = 0;
  private readonly spb: number; // Sekunden pro 16tel
  private crackle: AudioBufferSourceNode | null = null;
  private readonly chords = [
    [50, 57, 60, 65, 69], // Dm9
    [43, 55, 58, 62, 65], // Gm7
    [46, 53, 57, 60, 65], // Bbmaj7
    [45, 52, 55, 61, 64], // A7
  ];
  // D-Hijaz: D Eb F# G A Bb C
  private readonly scale = [62, 63, 66, 67, 69, 70, 72, 74, 75, 78, 79, 81];

  constructor(private ctx: AudioContext, private out: AudioNode, bpm = 72) {
    this.spb = 60 / bpm / 4;
  }

  start(): void {
    if (this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 90);
    // Vinyl-Knistern
    const src = this.ctx.createBufferSource();
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.6 : (Math.random() * 2 - 1) * 0.004;
    src.buffer = buf;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3500;
    const g = this.ctx.createGain();
    g.gain.value = 0.35;
    src.connect(lp).connect(g).connect(this.out);
    src.start();
    this.crackle = src;
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = 0;
    this.crackle?.stop();
    this.crackle = null;
  }

  private schedule(): void {
    while (this.nextTime < this.ctx.currentTime + 0.3) {
      this.playStep(this.step, this.nextTime);
      this.step = (this.step + 1) % 64;
      // leichter Swing auf den Off-Beats
      this.nextTime += this.spb * (this.step % 2 === 1 ? 1.12 : 0.88);
    }
  }

  private playStep(step: number, t: number): void {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    if (s === 0) for (const n of this.chords[bar]) this.ep(midi(n), t, this.spb * 15);
    if (s === 0 || s === 10) this.kick(t);
    if (s === 4 || s === 12) this.snare(t);
    if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.035 : 0.02);
    if (s % 2 === 0 && Math.random() < 0.3) this.pluck(midi(this.scale[Math.floor(Math.random() * this.scale.length)]), t);
  }

  private ep(f: number, t: number, dur: number): void {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.012, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [type, det] of [['sine', 0], ['triangle', 4]] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    lp.connect(g).connect(this.out);
  }

  private pluck(f: number, t: number): void {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3000, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.4);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(lp).connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.75);
  }

  private kick(t: number): void {
    const c = this.ctx;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const g = c.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.4);
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, gain: number, dur: number): void {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }

  private snare(t: number): void {
    this.noiseHit(t, 'bandpass', 1800, 0.06, 0.18);
  }

  private hat(t: number, gain: number): void {
    this.noiseHit(t, 'highpass', 7000, gain, 0.05);
  }
}

/** Prozedurale Umgebung: Vögel (Tag), Grillen (Nacht), Wind, Wasserplätschern. */
export class SynthAmbience {
  private nextBird = 0;
  private nextCricket = 0;
  readonly water: GainNode;
  private wind: GainNode;

  constructor(private ctx: AudioContext, private out: AudioNode) {
    // Wasser: gefiltertes Rauschen, leicht moduliert
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 0.8;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.7;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 400;
    lfo.connect(lfoGain).connect(bp.frequency);
    lfo.start();
    this.water = ctx.createGain();
    this.water.gain.value = 0;
    src.connect(bp).connect(this.water).connect(out);
    src.start();
    // Wind
    const w = ctx.createBufferSource();
    w.buffer = noiseBuffer(ctx);
    w.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 350;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0.05;
    w.connect(lp).connect(this.wind).connect(out);
    w.start();
  }

  update(night: number): void {
    const t = this.ctx.currentTime;
    if (night < 0.6 && t > this.nextBird) {
      this.birdPhrase(t);
      this.nextBird = t + 1.2 + Math.random() * 3.5;
    }
    if (night > 0.45 && t > this.nextCricket) {
      this.cricket(t, night);
      this.nextCricket = t + 0.5 + Math.random() * 0.9;
    }
  }

  private panner(): StereoPannerNode {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.random() * 1.6 - 0.8;
    p.connect(this.out);
    return p;
  }

  private birdPhrase(t: number): void {
    const c = this.ctx;
    const pan = this.panner();
    const base = 2400 + Math.random() * 1800;
    const n = 2 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      const s = t + i * (0.09 + Math.random() * 0.06);
      const o = c.createOscillator();
      o.type = 'sine';
      const f = base * (0.9 + Math.random() * 0.3);
      o.frequency.setValueAtTime(f, s);
      o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.5 : 0.7), s + 0.07);
      const g = c.createGain();
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.035, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.09);
      o.connect(g).connect(pan);
      o.start(s);
      o.stop(s + 0.1);
    }
  }

  private cricket(t: number, night: number): void {
    const c = this.ctx;
    const pan = this.panner();
    const f = 4300 + Math.random() * 700;
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
      const s = t + i * 0.045;
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.012 * night, s + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.03);
      o.connect(g).connect(pan);
      o.start(s);
      o.stop(s + 0.04);
    }
  }
}
