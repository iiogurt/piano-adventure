import { lowsOf, type Step } from './phrase';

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

export type Hands = 'left' | 'both' | 'right';
/** Whether a piece asks for both hands somewhere, so that each can be practised alone. */
export const twoHands = (steps: Step[]): boolean => steps.some((s) => s.hand === 'left' || s.hand === 'both') && steps.some((s) => s.hand === 'right' || s.hand === 'both');

/** The same steps with the notes of one hand. Where the other one plays, this one rests, so every step keeps its place. */
export function only(steps: Step[], hands: Hands): Step[] {
  if (hands === 'both') return steps;
  return steps.map((s) => {
    if (s.hand !== 'both') return s.hand === hands ? s : { beats: s.beats, notes: [] };
    const lows = lowsOf(s);
    // The low notes still ring on for as long as they are written.
    if (hands === 'left') return { ...s, notes: lows, lows: lows.length };
    const { low: _, lows: __, lowFinger: ___, ...rest } = s;
    return { ...rest, notes: s.notes.slice(lows.length), hand: 'right' };
  });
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
