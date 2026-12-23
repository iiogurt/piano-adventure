/**
 * Placeholder instruments, made in Web Audio so the prototype needs no downloads.
 * The roadmap replaces the piano with a sampled one behind this same interface.
 */
export const LAYERS = ['piano', 'strings', 'bells', 'beat'] as const;
export type Layer = (typeof LAYERS)[number];
const freq = (n: number) => 440 * 2 ** ((n - 69) / 12);

interface Voice { gain: GainNode; oscs: OscillatorNode[]; held: boolean }

export class AudioEngine {
  private ctx = new AudioContext({ latencyHint: 'interactive' });
  private master = this.ctx.createGain();
  private tone = this.ctx.createBiquadFilter();
  private reverb = this.ctx.createConvolver();
  private layers = {} as Record<Layer, GainNode>;
  private voices = new Map<number, Voice>();
  private strings: Voice | null = null;
  private pedal = false;
  private noise: AudioBuffer;
  private clickTimer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    const { ctx } = this;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 9000;
    this.master.gain.value = 0.8;
    this.tone.connect(this.master).connect(limiter).connect(ctx.destination);
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    this.reverb.buffer = this.hall(2.8);
    this.reverb.connect(wet).connect(this.master);
    const levels: Record<Layer, number> = { piano: 0.9, strings: 0.5, bells: 0.5, beat: 0.6 };
    for (const name of LAYERS) {
      const g = ctx.createGain();
      g.gain.value = levels[name];
      g.connect(this.tone);
      if (name !== 'beat') g.connect(this.reverb);
      this.layers[name] = g;
    }
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Browsers keep sound off until the player presses something on the page. */
  resume(): void {
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  setLayer(layer: Layer, level: number): void {
    this.layers[layer].gain.setTargetAtTime(level, this.ctx.currentTime, 0.02);
  }
  setMaster(level: number): void {
    this.master.gain.setTargetAtTime(level, this.ctx.currentTime, 0.02);
  }
  setBrightness(level: number): void {
    this.tone.frequency.setTargetAtTime(700 * 2 ** (level * 4.5), this.ctx.currentTime, 0.03);
  }

  noteOn(note: number, velocity: number): void {
    const { ctx } = this;
    const t = ctx.currentTime;
    this.fade(this.voices.get(note), 0.04);
    const v = velocity / 127;
    const f = freq(note);
    const gain = ctx.createGain();
    const length = Math.max(1.2, 7 - (note - 21) * 0.065);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.05 + 0.34 * v ** 1.6, t + 0.004);
    gain.gain.setTargetAtTime(0.0001, t + 0.01, length / 3.2);
    gain.connect(this.layers.piano);
    const oscs: OscillatorNode[] = [];
    // Louder notes carry more upper partials, slightly stretched as on real strings.
    for (let k = 1; k <= 8; k++) {
      const pf = k * f * Math.sqrt(1 + 0.0004 * k * k);
      if (pf > 14000) break;
      const amp = (1 / k ** (1.15 + 1.5 * (1 - v))) * (k === 7 ? 0.3 : 1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(amp, t);
      g.gain.setTargetAtTime(0, t, length / (1 + k * 0.7));
      g.connect(gain);
      const o = ctx.createOscillator();
      o.frequency.value = pf;
      o.detune.value = (k % 2 ? 1 : -1) * 1.4;
      o.connect(g);
      o.start(t);
      o.stop(t + length * 2);
      oscs.push(o);
    }
    this.hit(this.layers.piano, 0.05 * v, 1800 + 2500 * v, 0.03);
    this.voices.set(note, { gain, oscs, held: true });
  }
  noteOff(note: number): void {
    const v = this.voices.get(note);
    if (!v) return;
    v.held = false;
    if (!this.pedal) this.release(note, v);
  }
  sustain(down: boolean): void {
    this.pedal = down;
    if (!down) for (const [n, v] of [...this.voices]) if (!v.held) this.release(n, v);
  }
  allOff(): void {
    this.pedal = false;
    for (const [n, v] of [...this.voices]) this.release(n, v);
    this.fade(this.strings, 0.8);
    this.strings = null;
  }

  /** The world answering: a soft string bed under the note just played. */
  swell(note: number): void {
    const { ctx } = this;
    const t = ctx.currentTime;
    this.fade(this.strings, 1.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.07, t + 0.9);
    gain.gain.setTargetAtTime(0, t + 4, 2);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.connect(gain).connect(this.layers.strings);
    const oscs = [-12, -5, 0].flatMap((iv) => [-6, 6].map((cents) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq(note + iv);
      o.detune.value = cents;
      o.connect(lp);
      o.start(t);
      o.stop(t + 14);
      return o;
    }));
    this.strings = { gain, oscs, held: true };
  }
  bell(note: number, delay = 0): void {
    const t = this.ctx.currentTime + delay;
    [1, 2.76, 5.4].forEach((r, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = freq(note + 12) * r;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.09 / (i * 2 + 1), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8 / (i + 1));
      o.connect(g).connect(this.layers.bells);
      o.start(t);
      o.stop(t + 2);
    });
  }
  /** Rows of the pads: low drum, hand drum, shaker, chime. */
  drum(pad: number, velocity: number): void {
    const v = velocity / 127;
    const row = Math.floor((pad - 1) / 4);
    const step = (pad - 1) % 4;
    if (row === 3) return this.bell([60, 64, 67, 72][step]!);
    if (row === 2) return this.hit(this.layers.beat, 0.5 * v, 5000 + step * 1200, 0.05 + step * 0.04);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    const f = (row === 0 ? 62 : 150) * (1 + step * 0.18);
    o.frequency.setValueAtTime(f * 2, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    g.gain.setValueAtTime(0.7 * v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(this.layers.beat);
    o.start(t);
    o.stop(t + 0.4);
  }

  get beating(): boolean {
    return this.clickTimer !== undefined;
  }
  stopBeat(): void {
    clearInterval(this.clickTimer);
    this.clickTimer = undefined;
  }
  /** Schedules ahead on the audio clock, so the beat does not wobble with the screen. */
  startBeat(bpm: number): void {
    this.stopBeat();
    let next = this.ctx.currentTime + 0.06;
    let n = 0;
    const plan = () => {
      while (next < this.ctx.currentTime + 0.15) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.frequency.value = n++ % 4 ? 880 : 1320;
        g.gain.setValueAtTime(0.25, next);
        g.gain.exponentialRampToValueAtTime(0.0001, next + 0.06);
        o.connect(g).connect(this.layers.beat);
        o.start(next);
        o.stop(next + 0.07);
        next += 60 / bpm;
      }
    };
    plan();
    this.clickTimer = setInterval(plan, 40);
  }

  private hit(to: AudioNode, level: number, cutoff: number, length: number): void {
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.value = cutoff;
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(to);
    s.start(t);
    s.stop(t + length);
  }
  private release(note: number, v: Voice): void {
    this.fade(v, 0.09);
    if (this.voices.get(note) === v) this.voices.delete(note);
  }
  private fade(v: Voice | null | undefined, seconds: number): void {
    if (!v) return;
    const t = this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0, t, seconds);
    for (const o of v.oscs) o.stop(t + seconds * 7);
  }
  private hall(seconds: number): AudioBuffer {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const b = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2;
    }
    return b;
  }
}
