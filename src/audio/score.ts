import { CUES, type Cue, type CueId } from '../content/score';
import type { AudioEngine, Instrument } from './engine';

const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function readLine(line: string): { note: number | null; beats: number }[] {
  return line.split(' ').map((t) => {
    const m = /^(?:([A-G])(\d)|r):([\d.]+)$/.exec(t);
    if (!m) throw new Error(`Bad note in score: ${t}`);
    return { note: m[1] ? PITCH[m[1]]! + 12 * (Number(m[2]) + 1) : null, beats: Number(m[3]) };
  });
}

/** Plays the music of the scene, one bar at a time, so it can change at any bar line. */
export class Score {
  /** From 0 to 3. Layers join as the isle wakes: harp and cello, then melody, then the beat. */
  awake = 0;
  private cue: CueId | null = null;
  private bar = 0;
  private next = 0;
  constructor(private audio: AudioEngine) {
    setInterval(() => this.plan(), 80);
  }

  to(cue: CueId): void {
    if (cue === this.cue) return;
    this.cue = cue;
    this.bar = 0;
    this.next = Math.max(this.next, this.audio.ctx.currentTime + 0.1);
  }

  private plan(): void {
    const { ctx } = this.audio;
    if (!this.cue || ctx.state !== 'running') return;
    const cue: Cue = CUES[this.cue];
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05; // after the tab slept
    while (this.next < ctx.currentTime + 0.35) {
      this.playBar(cue, this.bar++, this.next);
      this.next += (4 * 60) / cue.bpm;
    }
  }

  private playBar(cue: Cue, n: number, t: number): void {
    const beat = 60 / cue.bpm;
    const { chord, lines } = cue.bars[n % cue.bars.length]!;
    const pass = Math.floor(n / cue.bars.length);
    const [bass, ...rest] = chord as [number, ...number[]];
    const a = this.audio;
    if (cue.feel === 'pulse') {
      for (let i = 0; i < 8; i++) a.play('cello', i % 4 === 3 ? bass + 7 : bass, t + i * beat * 0.5, beat * 0.3, i % 4 ? 0.55 : 0.85);
      a.drum(1, 70, t, true);
      a.drum(2, 45, t + beat * 2.5, true);
      for (const i of [1, 3]) a.drum(9, 34, t + i * beat, true);
    } else {
      a.play('cello', bass, t, beat * 3.7, 0.75);
      if (cue.feel === 'harp') {
        const roll = [0, 1, 2, 3, 2, 1, 2, 3];
        roll.forEach((r, i) => a.play('harp', rest[r % rest.length]!, t + i * beat * 0.5, beat, i ? 0.42 : 0.6));
      } else {
        a.play('harp', rest[1]!, t, beat * 3, 0.4);
        a.play('harp', rest[2]! + 12, t + beat * 2, beat * 2, 0.3);
      }
      if (this.awake >= 1) a.play('violin', rest[1]! + (rest[1]! < 60 ? 12 : 0), t, beat * 3.7, 0.35);
      if (this.awake >= 2 && this.cue === 'village') for (let i = 0; i < 4; i++) a.drum(i % 2 ? 9 : 1, i % 2 ? 26 : 38, t + i * beat, true);
    }
    // Every other time round the tune rests, so the player has room to join in.
    if (!lines || (cue.feel === 'harp' && pass % 2 === 1 && this.awake < 2)) return;
    for (const [ins, line] of Object.entries(lines)) {
      let at = t;
      for (const { note, beats } of readLine(line)) {
        if (note !== null) a.play(ins as Instrument, note, at, beats * beat * 0.92, 0.8);
        at += beats * beat;
      }
    }
  }
}
