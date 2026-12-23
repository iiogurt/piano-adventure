import type { Step } from './phrase';

/** Three notes that belong together: the root from 0 (C) to 11 (B), and whether it is minor. */
export interface Chord { root: number; minor: boolean }

const ROOT: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function readChords(text: string): Chord[] {
  return text.split(' ').map((t) => {
    const m = /^([A-G])([#b]?)(m?)$/.exec(t);
    if (!m) throw new Error(`Bad chord: ${t}`);
    return { root: (ROOT[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12, minor: m[3] === 'm' };
  });
}
export const tones = (c: Chord): number[] => [c.root, (c.root + (c.minor ? 3 : 4)) % 12, (c.root + 7) % 12];

/** Finds a chord for every bar: the one that shares most with the tune, from notes the song uses. */
export function harmonise(steps: Step[], meter: number): Chord[] {
  const bars: Map<number, number>[] = [];
  const all = new Set<number>();
  let beat = 0;
  for (const s of steps) {
    const bar = (bars[Math.floor(beat / meter)] ??= new Map());
    for (const n of s.notes) {
      all.add(n % 12);
      // What falls on the first beat says most about the harmony.
      bar.set(n % 12, (bar.get(n % 12) ?? 0) + s.beats + (beat % meter === 0 ? 1 : 0));
    }
    beat += s.beats;
  }
  const count = Math.ceil(beat / meter);
  const list = Array.from({ length: 24 }, (_, i): Chord => ({ root: i % 12, minor: i > 11 }));
  let last: Chord = { root: 0, minor: false };
  return Array.from({ length: count }, (_, i) => {
    const bar = bars[i];
    if (!bar?.size) return last;
    const worth = (c: Chord) => {
      const t = tones(c);
      return t.reduce((a, n, k) => a + (bar.get(n) ?? 0) * (k === 0 ? 1.15 : 1) - (all.has(n) ? 0 : 0.6), 0) - (c.minor ? 0.1 : 0);
    };
    return (last = list.reduce((a, b) => (worth(b) > worth(a) + 1e-9 ? b : a)));
  });
}
