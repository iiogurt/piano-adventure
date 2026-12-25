import { onsets } from './take';
import type { Step } from './phrase';

/** One line of the song, in beats from the first note. */
export interface Line { phrase: number; from: number; beats: number }
export type Course = 'on' | 'safe' | 'lost';

/** The song goes round twice at most, so there is always room for a few lines that go wrong. */
const ROUNDS = 2;
export function lines(phrases: Step[][]): Line[] {
  let from = 0;
  return Array.from({ length: phrases.length * ROUNDS }, (_, i) => {
    const phrase = i % phrases.length;
    const beats = onsets(phrases[phrase]!).at(-1)!;
    const line = { phrase, from, beats };
    from += beats;
    return line;
  });
}
/** Which line a key belongs to. Just before the next line begins, only its own first key counts for it. */
export function lineAt(all: Line[], phrases: Step[][], beat: number, fits: (wanted: number) => boolean): number {
  const at = all.findIndex((l) => beat < l.from + l.beats);
  if (at < 0) return -1;
  const next = all[at + 1];
  return next && next.from - beat < 0.35 && phrases[next.phrase]![0]!.notes.some(fits) ? at + 1 : at;
}
/** A good line brings help one step closer. Nearly good holds on. Only a line that falls apart gives half a step back. */
export function step(place: number, score: number, need: number): number {
  return Math.max(0, place + (score >= need ? 1 : score >= need * 0.6 ? 0 : -0.5));
}
/** As many good lines as the song has. It is over as soon as that cannot be reached any more. */
export function course(place: number, played: number, song: number): Course {
  if (place >= song) return 'safe';
  return place + (song * ROUNDS - played) < song ? 'lost' : 'on';
}
