import type { Step } from './phrase';
import { judge, onsets, type Hit, type JudgeOptions } from './take';
import { DEFAULT_TOUCH } from './touch';

/** One stretch of a duel, in beats from its start. `idea` is made up on the spot, `copy` is what Lark makes of it. */
export interface Turn { who: 'you' | 'lark'; kind: 'phrase' | 'idea' | 'copy'; phrase: number; from: number; beats: number }

const long = (steps: Step[]): number => onsets(steps).at(-1)!;

/**
 * The song goes round twice, phrase by phrase. The player begins, so the first note starts the drums.
 * The second time the roles are swapped, and by the end the player has played all of it.
 * Then come some bars for an idea of your own, and Lark plays it back.
 */
export function plan(phrases: Step[][], meter: number): Turn[] {
  const turns: Turn[] = [];
  let from = 0;
  const add = (who: Turn['who'], kind: Turn['kind'], phrase: number, beats: number) => {
    turns.push({ who, kind, phrase, from, beats });
    from += beats;
  };
  // With an even number of phrases the second round must begin with Lark, with an odd one it does so by itself.
  const rounds = phrases.length < 3 ? 4 : 2;
  for (let r = 0; r < rounds; r++) phrases.forEach((p, i) => add((i + r) % 2 === 0 ? 'you' : 'lark', 'phrase', i, long(p)));
  const bars = 2;
  // Whoever has just played needs a moment before inventing something.
  if (turns.at(-1)!.who === 'you') add('lark', 'phrase', phrases.length - 1, long(phrases.at(-1)!));
  add('you', 'idea', -1, bars * meter);
  add('lark', 'copy', -1, bars * meter);
  return turns;
}
export const turnAt = (turns: Turn[], beat: number): number => {
  const i = turns.findIndex((t) => beat < t.from + t.beats);
  return i < 0 ? turns.length : i;
};
/** Which turn of the player a key belongs to. A little too early still counts for the turn that comes. */
export function mine(turns: Turn[], beat: number): Turn | null {
  const now = turns[turnAt(turns, beat)];
  if (now?.who === 'you') return now;
  const next = turns[turnAt(turns, beat + 0.45)];
  return next?.who === 'you' ? next : null;
}

/** The same numbers every time for the same seed, so a duel is as hard as it was made. */
export function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How Lark plays after so many meetings. She runs less every time, and hides less. `rush` is how many milliseconds she is ahead by the end of a line. */
export interface Manner { rush: number; slips: number }
export const manner = (met: number): Manner => ({
  rush: [440, 405, 365, 325, 285, 240][Math.min(5, met)]!,
  slips: [0.2, 0.19, 0.17, 0.15, 0.13, 0.11][Math.min(5, met)]!,
});
const WHITE = [0, 2, 4, 5, 7, 9, 11];
/** The white key next door: what a hurried finger finds. */
export const nextDoor = (note: number, up: boolean): number => {
  let n = note;
  do n += up ? 1 : -1; while (!WHITE.includes(((n % 12) + 12) % 12));
  return n;
};

/** What she makes of a phrase: she starts in time and then runs away with it. */
export function larkPlays(steps: Step[], beatMs: number, { rush, slips }: Manner, random: () => number): Hit[] {
  const at = onsets(steps);
  const all = at.at(-1)!;
  return steps.flatMap((s, i): Hit[] => {
    if (!s.notes.length) return [];
    const ms = Math.max(0, at[i]! * beatMs - Math.min(rush, beatMs * 0.7) * Math.min(1, (1.5 * at[i]!) / all));
    const slip = i > 0 && random() < slips;
    const up = random() < 0.5;
    return s.notes.map((n) => ({ ms, note: slip && n === s.notes.at(-1) ? nextDoor(n, up) : n, velocity: 84 + Math.round(random() * 22), off: ms + Math.max(110, s.beats * beatMs * 0.72) }));
  });
}
/** Your idea, given back a little too fast, with one note that is hers. */
export function larkCopies(idea: Hit[], { rush }: Manner, random: () => number): Hit[] {
  const fast = 1 - rush / 3500;
  const odd = idea.length > 3 ? 1 + Math.floor(random() * (idea.length - 2)) : -1;
  return idea.map((h, i) => ({ ...h, ms: h.ms * fast, note: i === odd ? nextDoor(h.note, random() < 0.5) : h.note, off: Math.min(h.off, h.ms + 1200) * fast }));
}
/** She is weighed by the same rules as the player, without favours. */
export const larkScore = (steps: Step[], beatMs: number, hits: Hit[]): number => judge(steps, beatMs, hits, HER).score;
const HER: JudgeOptions = { anyOctave: false, touch: DEFAULT_TOUCH, pedals: null };

export const mean = (list: number[]): number => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
/** A tie goes to the player. */
export const wins = (you: number, lark: number): boolean => Math.round(you * 100) >= Math.round(lark * 100);
