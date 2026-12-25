import { lean, strikes, type BeatChoice, type BeatId } from '../core/beats';
import { tones, type Chord } from '../core/harmony';
import { HOUSE, type Chair, type Line } from '../core/ensemble';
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
  /** Who sits where. Only the whole band asks for it. */
  line: Line;
  /** Where the tune leaves room, for every eighth note. */
  gaps: boolean[];
  /** Close with one last chord. */
  finish?: boolean;
}

/** Plays along with the player: drums, and the whole band when it is asked for. Never the tune, which belongs to the player. */
export class Band {
  private timer: ReturnType<typeof setInterval> | undefined;
  private set: Set | null = null;
  /** Chairs that were asked to pause for a moment. */
  readonly resting = new globalThis.Set<Chair>();

  constructor(private audio: AudioEngine) {}

  /**
   * The first beat is at `t0` on the audio clock. Everything is planned a little ahead
   * on that clock, so the screen cannot make it stumble.
   */
  start(t0: number, beat: number, { line = HOUSE, gaps = [], ...rest }: Omit<Set, 'line' | 'gaps'> & Partial<Pick<Set, 'line' | 'gaps'>>): void {
    this.stop();
    const set: Set = { ...rest, line, gaps };
    this.set = set;
    this.run = 0;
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
      const who = o.along === 'band' ? o.line.beat : 'auto';
      if (who !== 'none' && !(o.along === 'band' && this.resting.has('beat'))) for (const [piece, level] of strikes(o.beat, n, { meter: o.meter, layers: o.layers, bpm: 60 / beat, last })) {
        const [own, force] = (typeof who !== 'string' && who.strokes?.[piece]) || [piece, 1];
        audio.strike(own, when + lean(o.beat, n) * beat, level * force);
      }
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
    const style: BeatId = o.beat === 'clicks' || o.beat === 'off' ? 'soft' : o.beat;
    const { line } = o;
    // A little behind the piano, which has the tune.
    const as = (chair: 'low' | 'chords' | 'air') => {
      const who = line[chair];
      const off = who === 'none' || this.resting.has(chair);
      const part = typeof who === 'string' ? {} : who;
      const play: AudioEngine['play'] = (ins, note, at, long, level = 1) => {
        if (!off) audio.play(part.voice ?? ins, note + (part.up ?? 0), at, long, level * 0.65 * (part.level ?? 1));
      };
      return { play, chord: (ins: Parameters<AudioEngine['play']>[0], up: number, long: number, level: number) => notes.forEach((k) => play(ins, k + up, when, beat * long, level)), own: typeof who !== 'string' };
    };
    const bass = as('low');
    const mid = as('chords');
    const top = as('air');
    const fifth = low + (c.root < 4 || c.root > 8 ? 7 : -5);
    if (top.own) this.answer(top.play, c, n, when, beat, o);
    const air = top.own ? null : top; // a person answers, and does not play what the style had there
    switch (style) {
      case 'house':
        if (half && !on) bass.play('synthbass', low + (place === 3.5 ? 12 : 0), when, beat * 0.32, 0.75);
        if (first || place === 1.5 || place === 2.5) mid.chord('synth', 12, 0.35, 0.3);
        if (first) air?.chord('strings', 12, o.meter, 0.2);
        break;
      case 'pop':
        if (half) bass.play('synthbass', low, when, beat * 0.4, on ? 0.7 : 0.5);
        if (first) mid.chord('synth', 0, o.meter - 0.2, 0.22);
        if (half) air?.play('electric', notes[(place * 2) % 3]! + 24, when, beat * 0.4, 0.2);
        break;
      case 'rock':
        if (half) bass.play('bass', low, when, beat * 0.45, on ? 0.8 : 0.6);
        // Root and fifth only, the way a loud guitar likes it.
        if (first || place === 2.5) mid.own ? mid.chord('guitar', 0, first ? 2.3 : 1.3, 0.3) : [0, 7, 12].forEach((k) => mid.play('guitar', 36 + c.root + k, when, beat * (first ? 2.3 : 1.3), 0.3));
        break;
      case 'lofi':
        if (first || place === 2.5) bass.play('bass', low, when, beat * (first ? 1.8 : 0.9), 0.6);
        if (first) mid.chord('electric', 12, o.meter - 0.3, 0.3);
        if (place === 1.5) mid.chord('electric', 12, 0.5, 0.16);
        break;
      case 'swing':
        if (on) bass.play('bass', [low, low + (c.minor ? 3 : 4), fifth, low + 9][place]!, when, beat * 0.9, 0.7);
        if (place === 1 || place === 2.5) mid.chord('electric', 12, 0.3, 0.24);
        break;
      case 'march':
        if (on && place % 2 === 0) bass.play('bassoon', bass.own ? (first ? low : fifth) : first ? root : c.root > 4 ? root - 5 : root + 7, when, beat * 0.5, 0.6);
        if (on && place % 2 === 1) mid.chord('harp', mid.own ? 12 : 0, 0.3, 0.32);
        if (first) air?.chord('clarinet', 12, o.meter - 0.5, 0.2);
        break;
      default:
        if (first) bass.play('bass', low, when, beat * (o.meter - 0.4), 0.5);
        if (first) air?.chord('strings', 12, o.meter, 0.26);
        if (on && !first) mid.chord('harp', mid.own ? 12 : 0, 0.8, 0.26);
    }
  }
  /** Somebody listens to the tune: a quiet long note under it, and a little run wherever it takes a breath. */
  private answer(play: AudioEngine['play'], c: Chord, n: number, when: number, beat: number, o: Set): void {
    if (n % 2) return;
    const k = n / 2;
    if (!o.gaps[k]) {
      this.run = 0;
      const bar = o.gaps.slice(k, k + o.meter * 2);
      if (k % (o.meter * 2) === 0 && !bar.includes(true)) play('strings', 72 + tones(c)[1]! % 12 - (tones(c)[1]! % 12 > 6 ? 12 : 0), when, beat * (o.meter - 0.4), 0.36);
      return;
    }
    const ladder = [0, 12].flatMap((up) => tones(c).map((t) => 67 + ((t - 7 + 12) % 12) + up)).sort((a, b) => a - b);
    play('strings', ladder[[0, 1, 2, 3, 2, 1][this.run++ % 6]!]!, when, beat * 0.46, 0.8);
  }
  private run = 0;
  /** The last chord, with a cymbal when there were drums. */
  private last(when: number, beat: number, o: Set): void {
    const c = o.chords.at(-1);
    const { line } = o;
    const at = (chair: Chair) => (o.along !== 'band' ? 'auto' : this.resting.has(chair) ? 'none' : line[chair]);
    const drums = at('beat');
    if (o.beat !== 'clicks' && o.beat !== 'off' && drums !== 'none') {
      const [low, force] = (typeof drums !== 'string' && drums.strokes?.kick) || ['kick' as const, 1];
      this.audio.strike(low, when, 0.6 * force);
      this.audio.strike(o.beat === 'soft' || o.beat === 'waltz' ? 'ride' : 'crash', when, 0.3);
    }
    if (!c || o.along !== 'band') return;
    const bass = at('low');
    const own = typeof bass === 'string' ? {} : bass;
    if (bass !== 'none') this.audio.play(own.voice ?? 'bass', (c.root < 4 ? 36 + c.root : 24 + c.root) + (own.up ?? 0), when, beat * 2.5, 0.6);
    const mid = at('chords');
    if (mid !== 'none') tones(c).forEach((t) => this.audio.play((typeof mid !== 'string' && mid.voice) || 'strings', 60 + t, when, beat * 3, 0.3));
  }
}
