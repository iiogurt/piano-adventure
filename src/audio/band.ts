import { lean, strikes, type BeatChoice, type BeatId } from '../core/beats';
import { tones, type Chord } from '../core/harmony';
import type { AudioEngine } from './engine';

/** Who plays apart from the drums: nobody, the whole band, the second pianist, or slow strings. */
export type Along = 'none' | 'band' | 'duet' | 'free';
export interface Set {
  /** Nothing sounds before this step, counted in quarters of a beat. */
  from: number;
  beats: number;
  meter: number;
  beat: BeatChoice;
  /** How many layers of drums play. */
  layers: number;
  along: Along;
  chords: Chord[];
  /** Close with one last chord. */
  finish?: boolean;
}

/** Plays along with the player: drums, and the whole band when it is asked for. Never the tune, which belongs to the player. */
export class Band {
  private timer: ReturnType<typeof setInterval> | undefined;
  private set: Set | null = null;

  constructor(private audio: AudioEngine) {}

  /**
   * The first beat is at `t0` on the audio clock. Everything is planned a little ahead
   * on that clock, so the screen cannot make it stumble.
   */
  start(t0: number, beat: number, set: Set): void {
    this.stop();
    this.set = set;
    let n = set.from;
    const { ctx } = this.audio;
    const plan = () => {
      while (n < set.beats * 4 && t0 + (n * beat) / 4 < ctx.currentTime + 0.2) {
        const when = t0 + (n * beat) / 4;
        if (when > ctx.currentTime - 0.06) this.step(n, when, beat, set);
        n++;
      }
      if (n < set.beats * 4) return;
      if (set.finish) this.last(t0 + set.beats * beat, beat, set);
      this.stop();
    };
    this.timer = setInterval(plan, 30);
    plan();
  }
  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.set = null;
  }
  /** Changes the beat while it runs. */
  change(beat: BeatChoice): void {
    if (this.set) this.set.beat = beat;
  }

  private step(n: number, when: number, beat: number, o: Set): void {
    const { audio } = this;
    if (o.beat === 'clicks') {
      if (n % 4 === 0) audio.click(when, (n / 4) % o.meter === 0, 0.7);
    } else if (o.beat !== 'off') {
      const last = n >= (o.beats - o.meter) * 4;
      for (const [piece, level] of strikes(o.beat, n, { meter: o.meter, layers: o.layers, bpm: 60 / beat, last })) audio.strike(piece, when + lean(o.beat, n) * beat, level);
    }
    const c = o.along === 'none' ? undefined : o.chords[Math.floor(n / 4 / o.meter)];
    if (c) this.play(c, n, when, beat, o);
  }

  private play(c: Chord, n: number, when: number, beat: number, o: Set): void {
    const { audio } = this;
    const place = (n / 4) % o.meter;
    const on = n % 4 === 0;
    const half = n % 2 === 0;
    const first = place === 0;
    const root = 36 + c.root;
    /** Low, but never lower than an E string. */
    const low = c.root < 4 ? 36 + c.root : 24 + c.root;
    const notes = tones(c).map((t) => 48 + t).sort((a, b) => a - b);
    const all = (ins: Parameters<AudioEngine['play']>[0], up: number, long: number, level: number) => notes.forEach((k) => audio.play(ins, k + up, when, beat * long, level));
    if (o.along === 'free') {
      if (!first) return;
      audio.play('strings', root, when, beat * (o.meter + 0.3), 0.5);
      return all('strings', 0, o.meter + 0.3, 0.32);
    }
    if (o.along === 'duet') {
      // The other half of the piano, well below the tune.
      if (first) audio.play('piano', root, when, beat * o.meter, 0.42);
      else if (on) audio.play('piano', notes[(place - 1) % 3]!, when, beat * 1.2, 0.26);
      return;
    }
    // A little behind the piano, which has the tune.
    const play: AudioEngine['play'] = (ins, note, at, long, level = 1) => audio.play(ins, note, at, long, level * 0.65);
    const chord = (...[ins, up, long, level]: Parameters<typeof all>) => all(ins, up, long, level * 0.65);
    const style: BeatId = o.beat === 'clicks' || o.beat === 'off' ? 'soft' : o.beat;
    const fifth = low + (c.root < 4 || c.root > 8 ? 7 : -5);
    switch (style) {
      case 'house':
        if (half && !on) play('synthbass', low + (place === 3.5 ? 12 : 0), when, beat * 0.32, 0.75);
        if (first || place === 1.5 || place === 2.5) chord('synth', 12, 0.35, 0.3);
        if (first) chord('strings', 12, o.meter, 0.2);
        break;
      case 'pop':
        if (half) play('synthbass', low, when, beat * 0.4, on ? 0.7 : 0.5);
        if (first) chord('synth', 0, o.meter - 0.2, 0.22);
        if (half) play('electric', notes[(place * 2) % 3]! + 24, when, beat * 0.4, 0.2);
        break;
      case 'rock':
        if (half) play('bass', low, when, beat * 0.45, on ? 0.8 : 0.6);
        // Root and fifth only, the way a loud guitar likes it.
        if (first || place === 2.5) [0, 7, 12].forEach((k) => play('guitar', 36 + c.root + k, when, beat * (first ? 2.3 : 1.3), 0.3));
        break;
      case 'lofi':
        if (first || place === 2.5) play('bass', low, when, beat * (first ? 1.8 : 0.9), 0.6);
        if (first) chord('electric', 12, o.meter - 0.3, 0.3);
        if (place === 1.5) chord('electric', 12, 0.5, 0.16);
        break;
      case 'swing':
        if (on) play('bass', [low, low + (c.minor ? 3 : 4), fifth, low + 9][place]!, when, beat * 0.9, 0.7);
        if (place === 1 || place === 2.5) chord('electric', 12, 0.3, 0.24);
        break;
      case 'march':
        if (on && place % 2 === 0) play('bassoon', first ? root : c.root > 4 ? root - 5 : root + 7, when, beat * 0.5, 0.6);
        if (on && place % 2 === 1) chord('harp', 0, 0.3, 0.32);
        if (first) chord('clarinet', 12, o.meter - 0.5, 0.2);
        break;
      default:
        if (first) play('bass', low, when, beat * (o.meter - 0.4), 0.5);
        if (first) chord('strings', 12, o.meter, 0.26);
        if (on && !first) chord('harp', 0, 0.8, 0.26);
    }
  }
  /** The last chord, with a cymbal when there were drums. */
  private last(when: number, beat: number, o: Set): void {
    const c = o.chords.at(-1);
    if (o.beat !== 'clicks' && o.beat !== 'off') {
      this.audio.strike('kick', when, 0.6);
      this.audio.strike(o.beat === 'soft' || o.beat === 'waltz' ? 'ride' : 'crash', when, 0.3);
    }
    if (!c || o.along !== 'band') return;
    this.audio.play('bass', c.root < 4 ? 36 + c.root : 24 + c.root, when, beat * 2.5, 0.6);
    tones(c).forEach((t) => this.audio.play('strings', 60 + t, when, beat * 3, 0.3));
  }
}
