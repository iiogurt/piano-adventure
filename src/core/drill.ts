import type { Step } from './phrase';

/** One bar of a piece: the phrase it is in, and its steps, counted through the whole piece. */
export interface Bar { phrase: number; from: number; to: number }
/** The bars being practised, from the first to the last. */
export type Range = readonly [first: number, last: number];

export function barsOf(phrases: Step[][], meter: number): Bar[] {
  const bars: Bar[] = [];
  let i = 0;
  phrases.forEach((steps, phrase) => {
    let from = i;
    let beats = 0;
    steps.forEach((s, k) => {
      i++;
      beats += s.beats;
      if (beats % meter && k < steps.length - 1) return;
      bars.push({ phrase, from, to: i });
      from = i;
    });
  });
  return bars;
}

/** The first press takes one bar, the next one everything up to there, and the one after begins again. */
export function choose(now: Range, open: boolean, bar: number): { range: Range; open: boolean } {
  if (!open || bar === now[0]) return { range: [bar, bar], open: bar !== now[0] || !open };
  return { range: [Math.min(now[0], bar), Math.max(now[0], bar)], open: false };
}

/** A passage going round and round, with one empty bar to breathe before it begins again. */
export class Rounds {
  /** Beats from one beginning to the next. */
  readonly long: number;
  constructor(beats: number, readonly meter: number, private beatMs: number) {
    this.long = (Math.ceil(beats / meter - 1e-6) + 1) * meter;
  }
  /** Which round a moment belongs to, and when in it. A little early for the next one is already part of it. */
  place(ms: number): { round: number; ms: number } {
    const all = this.long * this.beatMs;
    const early = Math.min(480, this.beatMs * 0.6);
    const round = Math.max(0, Math.floor((ms + early) / all));
    return { round, ms: ms - round * all };
  }
}
