import type { PianoId, Sound } from '../content/sound';
import { PIECES, type Piece } from '../core/beats';
import type { BandVoice } from '../core/ensemble';

/**
 * The player's instrument, with a choice of voices, and the small answers of the
 * world. The recorded score comes in at `music`. Everything runs on one clock.
 */
export const LAYERS = ['piano', 'music', 'world', 'beat'] as const;
export type Layer = (typeof LAYERS)[number];
type Set_ = 'strings' | 'harp' | 'flute' | 'clarinet' | 'bassoon' | 'electric' | 'celesta' | 'bass' | 'synthbass' | 'guitar' | 'synth' | BandVoice;
export type Instrument = 'piano' | Set_;

const freq = (n: number) => 440 * 2 ** ((n - 69) / 12);
const NAMES: Record<string, number> = { C: 0, Ds: 3, D: 2, E: 4, F: 5, Fs: 6, G: 7, A: 9, B: 11 };
const midiOf = (name: string): number => {
  const m = /^([A-G]s?)(\d)$/.exec(name)!;
  return NAMES[m[1]!]! + 12 * (Number(m[2]) + 1);
};
/** Recorded strengths of the piano, and the key velocity each was played at. */
const STRENGTHS: [layer: number, velocity: number][] = [[3, 26], [8, 64], [13, 104]];
const PIANO_NOTES = ['A0', ...[1, 2, 3, 4, 5, 6, 7].flatMap((o) => [`C${o}`, `Ds${o}`, `Fs${o}`, `A${o}`]), 'C8'];
/** Recorded notes of the other instruments, and how each one speaks. */
const BAND: Record<Set_, { notes: number[]; level: number; attack: number; tail: number }> = {
  strings: { notes: [36, 43, 48, 53, 58, 63, 68, 72, 77, 82, 87], level: 0.5, attack: 0.22, tail: 0.45 },
  harp: { notes: [36, 43, 48, 53, 58, 63, 68, 72, 77, 82, 87], level: 0.7, attack: 0.002, tail: 0.5 },
  flute: { notes: [60, 65, 70, 75, 80, 84], level: 0.3, attack: 0.05, tail: 0.14 },
  clarinet: { notes: [50, 55, 60, 65, 70, 75], level: 0.35, attack: 0.05, tail: 0.14 },
  bassoon: { notes: [36, 41, 46, 51, 56, 60], level: 0.45, attack: 0.04, tail: 0.12 },
  electric: { notes: [36, 41, 46, 51, 56, 60, 65, 70, 75, 80, 84, 89], level: 0.8, attack: 0.002, tail: 0.12 },
  celesta: { notes: [48, 55, 60, 65, 70, 75, 80, 84, 89], level: 0.7, attack: 0.002, tail: 0.3 },
  bass: { notes: [28, 33, 38, 43, 48], level: 0.7, attack: 0.002, tail: 0.06 },
  synthbass: { notes: [28, 33, 38, 43, 48], level: 0.6, attack: 0.002, tail: 0.04 },
  guitar: { notes: [40, 45, 50, 55, 60, 65], level: 0.5, attack: 0.002, tail: 0.08 },
  synth: { notes: [55, 60, 65, 70, 75, 80], level: 0.5, attack: 0.004, tail: 0.1 },
  upright: { notes: [28, 33, 38, 43, 48], level: 0.7, attack: 0.002, tail: 0.08 },
  tuba: { notes: [28, 33, 38, 43, 48], level: 0.85, attack: 0.03, tail: 0.1 },
  cello: { notes: [36, 41, 46, 51, 56, 60], level: 0.5, attack: 0.08, tail: 0.2 },
  harmonium: { notes: [48, 53, 58, 63, 68, 72, 77], level: 0.4, attack: 0.05, tail: 0.12 },
  accordion: { notes: [48, 53, 58, 63, 68, 72, 77], level: 0.5, attack: 0.03, tail: 0.08 },
  nylon: { notes: [40, 45, 50, 55, 60, 65, 70, 75], level: 0.7, attack: 0.002, tail: 0.25 },
  whistle: { notes: [72, 77, 82, 87, 92], level: 0.22, attack: 0.04, tail: 0.1 },
  violin: { notes: [55, 60, 65, 70, 75, 80, 84], level: 0.4, attack: 0.07, tail: 0.16 },
  trumpet: { notes: [55, 60, 65, 70, 75, 80], level: 0.5, attack: 0.02, tail: 0.1 },
};
/** What sounds under one key. `soft` picks the gentlest recording of the grand at any strength. */
interface Blend { grand?: { level: number; soft?: boolean; attack?: number }; add?: [Set_, level: number, attack: number]; warmth: number; air: number; cutoff: number; room: number; release: number; shimmer?: number }
const BLENDS: Record<PianoId, Blend> = {
  grand: { grand: { level: 1 }, warmth: 2.5, air: -2.5, cutoff: 15000, room: 1, release: 0.11 },
  felt: { grand: { level: 0.95, soft: true, attack: 0.012 }, warmth: 4, air: -7, cutoff: 2400, room: 1.15, release: 0.16 },
  strings: { grand: { level: 0.92 }, add: ['strings', 0.34, 0.38], warmth: 2, air: -3, cutoff: 11000, room: 1.35, release: 0.24 },
  electric: { add: ['electric', 0.28, 0.002], warmth: 2, air: -2, cutoff: 7000, room: 0.8, release: 0.12, shimmer: 0.3 },
  celesta: { grand: { level: 0.25, soft: true }, add: ['celesta', 0.38, 0.002], warmth: 1, air: -2, cutoff: 9000, room: 1.4, release: 0.3 },
  harp: { add: ['harp', 0.34, 0.002], warmth: 1.5, air: -1, cutoff: 12000, room: 1.2, release: 0.4 },
};

/** Seconds of silence before a recording begins. Some browsers add a little when they unpack it. */
function onset(b: AudioBuffer): number {
  const d = b.getChannelData(0);
  let peak = 0;
  for (const x of d) peak = Math.max(peak, Math.abs(x));
  const n = d.findIndex((x) => Math.abs(x) > peak * 0.02);
  return Math.max(0, n) / b.sampleRate;
}

interface Voice { gain: GainNode; srcs: AudioScheduledSourceNode[]; held: boolean; release: number }
type Sample = { note: number; buffer: AudioBuffer };

export class AudioEngine {
  readonly ctx = new AudioContext({ latencyHint: 'interactive' });
  private master = this.ctx.createGain();
  private tone = this.ctx.createBiquadFilter();
  private reverb = this.ctx.createConvolver();
  private layers = {} as Record<Layer, GainNode>;
  /** The score comes in here, apart from the layers so it can step back when the player plays. */
  readonly music = this.ctx.createGain();
  private musicLevel = this.ctx.createGain();
  private wet = this.ctx.createGain();
  private voice: PianoId = 'grand';
  private body = { in: this.ctx.createGain(), warmth: this.ctx.createBiquadFilter(), air: this.ctx.createBiquadFilter(), cutoff: this.ctx.createBiquadFilter(), room: this.ctx.createGain(), shimmer: this.ctx.createGain(), pan: this.ctx.createStereoPanner() };
  private piano = new Map<number, Sample[]>();
  private band = new Map<Set_, Sample[]>();
  /** The drums, and where in each recording the hit begins. */
  private kit = new Map<Piece, { buffer: AudioBuffer; from: number }>();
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
    this.wet.gain.value = 0.45;
    this.reverb.buffer = this.hall(3);
    this.reverb.connect(this.wet).connect(this.master);
    const levels: Record<Layer, number> = { piano: 1, music: 1, world: 0.7, beat: 0.6 };
    for (const name of LAYERS) {
      const g = ctx.createGain();
      g.gain.value = levels[name];
      g.connect(this.tone);
      this.layers[name] = g;
    }
    this.layers.world.connect(this.reverb);
    // The recordings bring their own hall along.
    this.music.connect(this.musicLevel).connect(this.layers.music);

    const b = this.body;
    b.warmth.type = 'lowshelf';
    b.warmth.frequency.value = 260;
    b.air.type = 'highshelf';
    b.air.frequency.value = 3800;
    b.cutoff.type = 'lowpass';
    b.cutoff.Q.value = 0.3;
    b.in.connect(b.warmth).connect(b.air).connect(b.cutoff).connect(b.pan).connect(this.layers.piano);
    this.layers.piano.connect(b.room).connect(this.reverb);
    const slow = ctx.createOscillator();
    slow.frequency.value = 4.2;
    slow.connect(b.shimmer).connect(b.pan.pan);
    slow.start();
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
      // The drums come first, because every piece starts with them.
      await Promise.all(PIECES.map(async (name) => {
        const into: Sample[] = [];
        await get(`./ins/kit/${name}.mp3`, 0, into);
        if (into[0]) this.kit.set(name, { buffer: into[0].buffer, from: onset(into[0].buffer) });
      }));
      await Promise.all(Object.entries(BAND).map(async ([name, b]) => {
        const into: Sample[] = [];
        await Promise.all(b.notes.map((n) => get(`./ins/${name}/${n}.mp3`, n, into)));
        if (into.length) this.band.set(name as Set_, into);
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
  /** The player's taste: which piano, how large the room, how loud the music. */
  apply(sound: Sound): void {
    const t = this.ctx.currentTime;
    const v = BLENDS[(this.voice = sound.piano)];
    const b = this.body;
    b.warmth.gain.setTargetAtTime(v.warmth, t, 0.03);
    b.air.gain.setTargetAtTime(v.air, t, 0.03);
    b.cutoff.frequency.setTargetAtTime(v.cutoff, t, 0.03);
    b.room.gain.setTargetAtTime(v.room, t, 0.03);
    b.shimmer.gain.setTargetAtTime(v.shimmer ?? 0, t, 0.03);
    this.wet.gain.setTargetAtTime(sound.room, t, 0.05);
    this.musicLevel.gain.setTargetAtTime(sound.music * 1.3, t, 0.05);
    this.outsideLevel = sound.nature;
  }
  /** 1 is full score, 0 leaves the player alone with the piano. */
  duck(level: number, seconds = 0.5): void {
    this.music.gain.setTargetAtTime(level, this.ctx.currentTime, seconds);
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
  /** The two recordings around this strength, blended, so loudness grows without steps in the tone. */
  private hammer(note: number, velocity: number, soft = false): { src: AudioScheduledSourceNode; level: number }[] {
    const have = STRENGTHS.filter(([l]) => this.piano.has(l) && (!soft || l === STRENGTHS[0]![0]));
    if (!have.length) {
      if (soft) return this.hammer(note, velocity);
      const o = this.ctx.createOscillator(); // no samples at all: a plain tone beats silence
      o.type = 'triangle';
      o.frequency.value = freq(note);
      return [{ src: o, level: velocity / 500 }];
    }
    const over = have.find(([, v]) => v >= velocity) ?? have.at(-1)!;
    const under = have.findLast(([, v]) => v <= velocity) ?? have[0]!;
    const x = over === under ? 1 : (velocity - under[1]) / (over[1] - under[1]);
    return ([[under, Math.sqrt(1 - x)], [over, Math.sqrt(x)]] as const).filter(([, part]) => part > 0.05).map(([[layer, ref], part]) => ({
      src: this.source(this.near(this.piano.get(layer)!, note), note),
      level: part * 1.7 * Math.min(1.7, Math.max(0.35, (velocity / ref) ** 0.8)),
    }));
  }

  noteOn(note: number, velocity: number): void {
    const t = this.ctx.currentTime;
    this.fade(this.voices.get(note), 0.04);
    const v = BLENDS[this.voice];
    const gain = this.ctx.createGain();
    const srcs: AudioScheduledSourceNode[] = [];
    const part = (src: AudioScheduledSourceNode, level: number, attack: number) => {
      const g = this.ctx.createGain();
      if (attack > 0.005) {
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + attack);
      } else g.gain.value = level;
      src.connect(g).connect(gain);
      src.start(t);
      srcs.push(src);
    };
    const add = v.add && this.band.get(v.add[0]);
    // Until the chosen voice has loaded, the grand stands in for it.
    const grand = v.grand ?? (add ? null : { level: 1 });
    if (grand) for (const h of this.hammer(note, velocity, 'soft' in grand && grand.soft)) part(h.src, h.level * grand.level, ('attack' in grand && grand.attack) || 0);
    if (v.add && add) part(this.source(this.near(add, note), note), v.add[1] * 1.5 * (velocity / 80) ** 1.1, v.add[2]);
    gain.connect(this.body.in);
    this.voices.set(note, { gain, srcs, held: true, release: v.release });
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

  /** Plays one note of the world: a voice, or an answer to the player. */
  play(ins: Instrument, note: number, when: number, seconds: number, level = 1): void {
    const t = Math.max(when, this.ctx.currentTime);
    const gain = this.ctx.createGain();
    gain.connect(this.layers.world);
    let src: AudioScheduledSourceNode;
    let tail = 0.5;
    if (ins === 'piano') {
      const h = this.hammer(note, 30 + 60 * level).at(-1)!;
      src = h.src;
      gain.gain.setValueAtTime(h.level * 0.7, t);
    } else {
      const list = this.band.get(ins);
      if (!list) return;
      const b = BAND[ins];
      tail = b.tail;
      src = this.source(this.near(list, note), note);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(b.level * level, t + b.attack);
    }
    const end = t + seconds;
    gain.gain.setTargetAtTime(0, end, tail);
    src.connect(gain);
    src.start(t);
    src.stop(end + tail * 6);
  }

  /** The world answering: strings open up under the note just played. */
  swell(note: number): void {
    const t = this.ctx.currentTime;
    const root = 48 + (note % 12);
    [0, 7, 16, 24].forEach((i, k) => this.play('strings', root + i, t + k * 0.12, 2.6, 0.75 - k * 0.08));
    [12, 19, 24, 31, 36].forEach((i, k) => this.play('harp', root + i, t + 0.1 + k * 0.09, 1.5, 0.6));
  }
  bell(note: number, delay = 0): void {
    this.play('celesta', Math.min(91, note + 12), this.ctx.currentTime + delay, 0.8, 0.4);
  }
  /** One hit of the drums, right on time. */
  strike(piece: Piece, when: number, level: number): void {
    const hit = this.kit.get(piece);
    if (!hit) return;
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    s.buffer = hit.buffer;
    g.gain.value = level;
    s.connect(g).connect(this.layers.beat);
    s.start(Math.max(when, this.ctx.currentTime), hit.from);
  }
  /** Rows of the pads: low drum, hand drum, shaker, chime. */
  drum(pad: number, velocity: number, when = this.ctx.currentTime): void {
    const v = velocity / 127;
    const row = Math.floor((pad - 1) / 4);
    const step = (pad - 1) % 4;
    const to = this.layers.beat;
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
    this.hit(this.layers.beat, 0.07, 300 + Math.random() * 160, 0.09);
  }

  get beating(): boolean {
    return this.clickTimer !== undefined;
  }
  stopBeat(): void {
    clearInterval(this.clickTimer);
    this.clickTimer = undefined;
  }
  /** Milliseconds between scheduling a sound for now and hearing it. */
  get delay(): number {
    return 1000 * (this.ctx.outputLatency || this.ctx.baseLatency || 0);
  }
  click(when: number, strong: boolean, level = 1): void {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = strong ? 1320 : 880;
    g.gain.setValueAtTime(0.25 * level, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
    o.connect(g).connect(this.layers.beat);
    o.start(when);
    o.stop(when + 0.07);
  }
  /** Schedules ahead on the audio clock, so the beat does not wobble with the screen. */
  startBeat(bpm: number): void {
    this.stopBeat();
    let next = this.ctx.currentTime + 0.06;
    let n = 0;
    const plan = () => {
      while (next < this.ctx.currentTime + 0.15) {
        this.click(next, n++ % 4 === 0);
        next += 60 / bpm;
      }
    };
    plan();
    this.clickTimer = setInterval(plan, 40);
  }

  private outside: { rain: GainNode; wind: GainNode } | null = null;
  /** Rain and wind, from 0 to 1. Soft noise without any pitch, and silence while somebody plays. */
  nature(rain: number, wind: number): void {
    if (!this.outside) {
      if (rain + wind < 0.01) return;
      const { ctx } = this;
      // Long enough that nobody hears it come round.
      const b = ctx.createBuffer(2, ctx.sampleRate * 7, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        let low = 0;
        for (let i = 0; i < d.length; i++) d[i] = (low += 0.22 * (Math.random() * 2 - 1 - low)) * 2.2;
      }
      const loop = (low: number, high: number) => {
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.loop = true;
        const [lo, hi, g] = [ctx.createBiquadFilter(), ctx.createBiquadFilter(), ctx.createGain()];
        lo.type = 'highpass';
        lo.frequency.value = low;
        hi.type = 'lowpass';
        hi.frequency.value = high;
        g.gain.value = 0;
        s.connect(lo).connect(hi).connect(g).connect(this.tone);
        s.start(0, Math.random() * 6);
        return g;
      };
      this.outside = { rain: loop(700, 5200), wind: loop(90, 420) };
    }
    const t = this.ctx.currentTime;
    this.outside.rain.gain.setTargetAtTime(0.11 * rain * this.outsideLevel, t, 0.5);
    this.outside.wind.gain.setTargetAtTime(0.16 * wind * this.outsideLevel, t, 0.9);
  }
  private outsideLevel = 0.5;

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
    this.fade(v, v.release);
    if (this.voices.get(note) === v) this.voices.delete(note);
  }
  private fade(v: Voice | undefined, seconds: number): void {
    if (!v) return;
    const t = this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0, t, seconds);
    v.srcs.forEach((s) => s.stop(t + seconds * 7));
  }
  /** A wooden hall: a few early echoes, then a tail that darkens as it dies away. */
  private hall(seconds: number): AudioBuffer {
    const { sampleRate } = this.ctx;
    const n = Math.floor(sampleRate * seconds);
    const b = this.ctx.createBuffer(2, n, sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let low = 0;
      for (let i = Math.floor(sampleRate * 0.022); i < n; i++) {
        const x = i / n;
        const open = 0.42 * (1 - x) ** 2 + 0.03;
        low += open * (Math.random() * 2 - 1 - low);
        d[i] = low * Math.exp(-5.5 * x) * Math.min(1, x * 40);
      }
      for (const [ms, level] of [[13, 0.16], [21, 0.12], [34, 0.1], [47, 0.07]] as const) d[Math.floor((sampleRate * (ms + c * 3.7)) / 1000)]! += level;
    }
    return b;
  }
}
