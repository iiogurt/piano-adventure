import type { Task } from '../content/tasks';
import { tones, type Chord } from '../core/harmony';
import type { AudioEngine } from './engine';

export type Groove = NonNullable<Task['groove']> | 'duet' | 'free';

/** Plays along with the player: clicks, and chords when asked for. Never the tune, which belongs to the player. */
export class Band {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private audio: AudioEngine) {}

  /**
   * The first beat is at `t0` on the audio clock, and nothing sounds before `from`, in half beats.
   * Everything is planned a little ahead on that clock, so the screen cannot make it stumble.
   */
  start(t0: number, beat: number, o: { from: number; clicks: boolean; beats: number; meter: number; groove: Groove; chords: Chord[] }): void {
    this.stop();
    let n = o.from;
    const plan = () => {
      while (n < o.beats * 2 && t0 + (n * beat) / 2 < this.audio.ctx.currentTime + 0.2) {
        const when = t0 + (n * beat) / 2;
        if (when > this.audio.ctx.currentTime - 0.05) this.half(n++, when, beat, o);
        else n++;
      }
      if (n >= o.beats * 2) this.stop();
    };
    plan();
    this.timer = setInterval(plan, 30);
  }
  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private half(n: number, when: number, beat: number, o: { clicks: boolean; meter: number; groove: Groove; chords: Chord[] }): void {
    const { audio } = this;
    const on = n % 2 === 0;
    const place = (n / 2) % o.meter;
    if (on && o.clicks) audio.click(when, place === 0, o.groove === 'none' ? 0.7 : 0.5);
    if (o.groove === 'none') return;
    const c = o.chords[Math.floor(n / 2 / o.meter)];
    if (!c) return;
    const root = 36 + c.root;
    const notes = tones(c).map((t) => 48 + t).sort((a, b) => a - b);
    const strum = (level: number, long: number) => notes.forEach((k) => audio.play('harp', k, when, long, level));
    if (o.groove === 'free') {
      if (place === 0) {
        audio.play('strings', root, when, beat * (o.meter + 0.3), 0.5);
        notes.forEach((k) => audio.play('strings', k, when, beat * (o.meter + 0.3), 0.32));
      }
    } else if (o.groove === 'duet') {
      // The other half of the piano, well below the tune.
      if (place === 0) audio.play('piano', root, when, beat * o.meter, 0.42);
      else if (on) audio.play('piano', notes[(place - 1) % 3]!, when, beat * 1.2, 0.26);
    } else if (o.groove === 'calm') {
      if (place === 0) audio.play('strings', root + 12, when, beat * (o.meter - 0.4), 0.3);
      if (on) audio.play('harp', notes[place % 3]!, when, beat, place === 0 ? 0.4 : 0.28);
    } else if (o.groove === 'march') {
      if (on && place % 2 === 0) audio.play('bassoon', place === 0 ? root : root + (c.root > 4 ? -5 : 7), when, beat * 0.5, 0.45);
      if (on && place % 2 === 1) strum(0.26, beat * 0.3);
    } else {
      if (on) audio.drum(1, 74, when);
      else {
        audio.drum(9, 40, when);
        audio.play('electric', root + 12, when, beat * 0.3, 0.4);
      }
      if (on && place % 2 === 1) audio.drum(11, 50, when);
      if (place === 0 || place === 1.5 || place === 3) notes.forEach((k) => audio.play('electric', k + 12, when, beat * 0.35, 0.13));
    }
  }
}
