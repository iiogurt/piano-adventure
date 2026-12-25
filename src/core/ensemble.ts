import type { Piece } from './beats';

/** The four chairs of a band. Whoever has the tune sits at the piano, and that is always the player. */
export const CHAIRS = ['beat', 'low', 'chords', 'air'] as const;
export type Chair = (typeof CHAIRS)[number];
/** What a chair can hold besides a person: whoever fits the song, or nobody. */
export type Seat = string;
export type Lineup = Record<Chair, Seat>;
export const newLineup = (): Lineup => ({ beat: 'auto', low: 'auto', chords: 'auto', air: 'auto' });
export function parseLineup(raw: unknown): Lineup {
  const line = newLineup();
  if (typeof raw !== 'object' || raw === null) return line;
  for (const c of CHAIRS) {
    const v = (raw as Record<string, unknown>)[c];
    if (typeof v === 'string' && v.length < 20) line[c] = v;
  }
  return line;
}

export type BandVoice = 'upright' | 'tuba' | 'cello' | 'harmonium' | 'accordion' | 'nylon' | 'whistle' | 'violin' | 'trumpet';
/** How one person plays. Drummers have their own sounds for the strokes of every beat. */
export interface Part {
  voice?: BandVoice;
  /** Louder or softer than whoever sat there before. */
  level?: number;
  /** Moves the part up, for an instrument that does not go so low. */
  up?: number;
  strokes?: Partial<Record<Piece, readonly [Piece, level: number]>>;
}
export type Line = Record<Chair, Part | 'auto' | 'none'>;
export const HOUSE: Line = { beat: 'auto', low: 'auto', chords: 'auto', air: 'auto' };

/**
 * Where the tune leaves room for an answer, for every eighth note: nothing has begun
 * for a while, and nothing is about to. An answer never talks over the player.
 */
export function gaps(onsets: readonly number[], beats: number): boolean[] {
  return Array.from({ length: Math.ceil(beats * 2) }, (_, k) => {
    const t = k / 2;
    return t >= 1 && !onsets.some((o) => o > t - 1 + 1e-6 && o < t + 0.5 - 1e-6);
  });
}
