/**
 * The band: a sampled concert grand for the player, and sampled strings, harp
 * and flute for the score. Everything runs on one Web Audio clock.
 */
export const LAYERS = ['piano', 'strings', 'bells', 'beat'] as const;
export type Layer = (typeof LAYERS)[number];
export type Instrument = 'piano' | 'cello' | 'violin' | 'harp' | 'flute';

const freq = (n: number) => 440 * 2 ** ((n - 69) / 12);
const NAMES: Record<string, number> = { C: 0, Ds: 3, D: 2, E: 4, F: 5, Fs: 6, G: 7, A: 9, B: 11 };
const midiOf = (name: string): number => {
  const m = /^([A-G]s?)(\d)$/.exec(name)!;
  return NAMES[m[1]!]! + 12 * (Number(m[2]) + 1);
};
/** Recorded strengths of the piano, and the key velocity each was played at. */
const STRENGTHS: [layer: number, velocity: number][] = [[3, 26], [8, 64], [13, 104]];
const PIANO_NOTES = ['A0', ...[1, 2, 3, 4, 5, 6, 7].flatMap((o) => [`C${o}`, `Ds${o}`, `Fs${o}`, `A${o}`]), 'C8'];
const BAND: Record<Exclude<Instrument, 'piano'>, { notes: string; layer: Layer; level: number; attack: number }> = {
  cello: { notes: 'C2 F2 A2 D3 G3 C4 F4 A4', layer: 'strings', level: 0.3, attack: 0.12 },
  violin: { notes: 'G3 C4 E4 A4 C5 E5 G5 A5', layer: 'strings', level: 0.26, attack: 0.09 },
  harp: { notes: 'C3 G3 D4 A4 C5 E5 G5 B5 D6', layer: 'bells', level: 0.6, attack: 0.002 },
  flute: { notes: 'C4 E4 A4 C5 E5 A5', layer: 'bells', level: 0.2, attack: 0.05 },
};

interface Voice { gain: GainNode; src: AudioScheduledSourceNode; held: boolean }
type Sample = { note: number; buffer: AudioBuffer };

export class AudioEngine {
  readonly ctx = new AudioContext({ latencyHint: 'interactive' });
  private master = this.ctx.createGain();
  private tone = this.ctx.createBiquadFilter();
  private reverb = this.ctx.createConvolver();
  private layers = {} as Record<Layer, GainNode>;
  /** The score's own way into each layer, so it can step back when the player plays. */
  private score = {} as Record<Layer, GainNode>;
  private piano = new Map<number, Sample[]>();
  private band = new Map<Instrument, Sample[]>();
  private voices = new Map<number, Voice>();
  private pedal = false;
  private noise: AudioBuffer;
  private clickTimer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    const { ctx } = this;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 6;
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 18000;
    this.master.gain.value = 0.85;
    this.tone.connect(this.master).connect(limiter).connect(ctx.destination);
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.reverb.buffer = this.hall(2.6);
    this.reverb.connect(wet).connect(this.master);
    const levels: Record<Layer, number> = { piano: 1, strings: 0.8, bells: 0.7, beat: 0.6 };
    for (const name of LAYERS) {
      const g = ctx.createGain();
      g.gain.value = levels[name];
      g.connect(this.tone);
      if (name !== 'beat') g.connect(this.reverb);
      this.layers[name] = g;
      this.score[name] = ctx.createGain();
      this.score[name].connect(g);
    }
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /**
   * Loads the instruments. Resolves when one strength of the piano is ready, and
   * fetches the rest behind the title screen. A file that fails is left out.
   */
  async load(progress: (done: number) => void): Promise<void> {
    const get = async (url: string, note: number, into: Sample[]) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        into.push({ note, buffer: await this.ctx.decodeAudioData(await res.arrayBuffer()) });
      } catch { /* play on with the notes that did load */ }
    };
    const strength = (layer: number, tick = () => {}) => {
      const into: Sample[] = [];
      return Promise.all(PIANO_NOTES.map((n) => get(`./piano/${n}v${layer}.mp3`, midiOf(n), into).then(tick))).then(() => {
        if (into.length) this.piano.set(layer, into);
      });
    };
    let done = 0;
    await strength(8, () => progress(++done / PIANO_NOTES.length));
    void (async () => {
      await Promise.all(Object.entries(BAND).map(async ([name, b]) => {
        const into: Sample[] = [];
        await Promise.all(b.notes.split(' ').map((n) => get(`./ins/${name}/${n}.mp3`, midiOf(n), into)));
        if (into.length) this.band.set(name as Instrument, into);
      }));
      await strength(3);
      await strength(13);
    })();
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
    this.tone.frequency.setTargetAtTime(500 * 2 ** (level * 5.2), this.ctx.currentTime, 0.03);
  }
  /** 1 is full score, 0 leaves the player alone with the piano. */
  duck(level: number, seconds = 0.5): void {
    for (const l of LAYERS) this.score[l].gain.setTargetAtTime(level, this.ctx.currentTime, seconds);
  }

  private near(list: Sample[], note: number): Sample {
    return list.reduce((a, b) => (Math.abs(b.note - note) < Math.abs(a.note - note) ? b : a));
  }
  private source(sample: Sample, note: number): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.playbackRate.value = 2 ** ((note - sample.note) / 12);
    return src;
  }
  /** Picks the recording closest in strength, and scales it to the exact velocity. */
  private hammer(note: number, velocity: number): { src: AudioScheduledSourceNode; level: number } {
    const [layer, ref] = STRENGTHS.filter(([l]) => this.piano.has(l))
      .reduce((a, b) => (Math.abs(b[1] - velocity) < Math.abs(a[1] - velocity) ? b : a), [8, 64]);
    const list = this.piano.get(layer);
    const level = 1.7 * Math.min(1.7, Math.max(0.35, (velocity / ref) ** 0.8));
    if (list) return { src: this.source(this.near(list, note), note), level };
    const o = this.ctx.createOscillator(); // no samples at all: a plain tone beats silence
    o.type = 'triangle';
    o.frequency.value = freq(note);
    return { src: o, level: velocity / 500 };
  }

  noteOn(note: number, velocity: number): void {
    const t = this.ctx.currentTime;
    this.fade(this.voices.get(note), 0.04);
    const { src, level } = this.hammer(note, velocity);
    const gain = this.ctx.createGain();
    gain.gain.value = level;
    src.connect(gain).connect(this.layers.piano);
    src.start(t);
    this.voices.set(note, { gain, src, held: true });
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
  }

  /** Plays one note of the score, or of the world answering the player. */
  play(ins: Instrument, note: number, when: number, seconds: number, level = 1, score = true): void {
    const t = Math.max(when, this.ctx.currentTime);
    const to = (l: Layer) => (score ? this.score[l] : this.layers[l]);
    const gain = this.ctx.createGain();
    let src: AudioScheduledSourceNode;
    if (ins === 'piano') {
      const h = this.hammer(note, 30 + 60 * level);
      src = h.src;
      gain.gain.setValueAtTime(h.level * 0.7, t);
      gain.connect(to('piano'));
    } else {
      const list = this.band.get(ins);
      if (!list) return;
      const b = BAND[ins];
      src = this.source(this.near(list, note), note);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(b.level * level, t + b.attack);
      gain.connect(to(b.layer));
    }
    const end = t + seconds;
    const tail = ins === 'harp' || ins === 'piano' ? 0.5 : 0.16;
    gain.gain.setTargetAtTime(0, end, tail);
    src.connect(gain);
    src.start(t);
    src.stop(end + tail * 6);
  }

  /** The world answering: strings open up under the note just played. */
  swell(note: number): void {
    const t = this.ctx.currentTime;
    const root = 48 + (note % 12);
    this.play('cello', root, t, 3, 1, false);
    this.play('violin', root + 19, t + 0.1, 3, 0.8, false);
    this.play('violin', root + 24, t + 0.25, 3, 0.7, false);
    [12, 19, 24, 31, 36].forEach((i, k) => this.play('harp', root + i, t + 0.1 + k * 0.09, 1.5, 0.7, false));
  }
  bell(note: number, delay = 0): void {
    this.play('harp', Math.min(91, note + 12), this.ctx.currentTime + delay, 0.8, 0.5, false);
  }
  /** Rows of the pads: low drum, hand drum, shaker, chime. */
  drum(pad: number, velocity: number, when = this.ctx.currentTime, score = false): void {
    const v = velocity / 127;
    const row = Math.floor((pad - 1) / 4);
    const step = (pad - 1) % 4;
    const to = score ? this.score.beat : this.layers.beat;
    if (row === 3) return this.bell([60, 64, 67, 72][step]!);
    if (row === 2) return this.hit(to, 0.5 * v, 5000 + step * 1200, 0.05 + step * 0.04, when);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = (row === 0 ? 62 : 150) * (1 + step * 0.18);
    o.frequency.setValueAtTime(f * 2, when);
    o.frequency.exponentialRampToValueAtTime(f, when + 0.06);
    g.gain.setValueAtTime(0.7 * v, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.35);
    o.connect(g).connect(to);
    o.start(when);
    o.stop(when + 0.4);
  }
  footstep(): void {
    this.hit(this.layers.beat, 0.1, 380 + Math.random() * 220, 0.07);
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

  private hit(to: AudioNode, level: number, cutoff: number, length: number, t = this.ctx.currentTime): void {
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
  private fade(v: Voice | undefined, seconds: number): void {
    if (!v) return;
    const t = this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0, t, seconds);
    v.src.stop(t + seconds * 7);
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
