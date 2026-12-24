import { describe, expect, it } from 'vitest';
import { SONGBOOK } from '../src/content/tasks';
import { BEAT_IDS, PIECES, STYLES, strikes } from '../src/core/beats';
import { newSave, parseSave } from '../src/core/save';
import { guessBpm, tidy, toPhrases, type Played } from '../src/core/smf';

const files = Object.keys(import.meta.glob('/public/ins/kit/*.mp3'));

describe('the drums', () => {
  it('have a recording for every piece, and full patterns in every style', () => {
    for (const p of PIECES) expect(files, p).toContain(`/public/ins/kit/${p}.mp3`);
    for (const id of BEAT_IDS) for (const [pattern, long] of [[STYLES[id].four, 16], [STYLES[id].three, 12]] as const) {
      expect(pattern.length).toBe(3);
      for (const [piece, line] of pattern.flat()) expect(line, `${id} ${piece}`).toMatch(new RegExp(`^[Xxo.]{${long}}$`));
    }
  });
  it('mark every beat from the first layer on, so nobody has to guess the time', () => {
    for (const id of BEAT_IDS) for (const meter of [2, 3, 4]) for (const bpm of [40, 70, 130]) for (let beat = 0; beat < meter * 2; beat++) {
      const hit = strikes(id, beat * 4, { meter, layers: 1, bpm });
      expect(hit.length, `${id} in ${meter}, beat ${beat + 1}, at ${bpm}`).toBeGreaterThan(0);
    }
  });
  it('grow with every layer', () => {
    const count = (layers: number, id: (typeof BEAT_IDS)[number]) => Array.from({ length: 16 }, (_, i) => strikes(id, i, { meter: 4, layers, bpm: 120 }).length).reduce((a, b) => a + b);
    for (const id of BEAT_IDS) expect(count(1, id) < count(2, id) && count(2, id) < count(3, id), id).toBe(true);
  });
  it('keep an old choice of silence, and drop choices they do not know', () => {
    expect(parseSave(JSON.stringify({ version: 1, clicks: false })).beat).toBe('off');
    expect(parseSave(JSON.stringify({ version: 1, clicks: true })).beat).toBe('auto');
    const s = { ...newSave(), beat: 'clicks', beats: { Ode: 'rock', Row: 'polka' } };
    expect(parseSave(JSON.stringify(s))).toMatchObject({ beat: 'clicks', beats: { Ode: 'rock' } });
    expect(parseSave(JSON.stringify(s)).beats).not.toHaveProperty('Row');
  });
});

/** Plays beats at a speed, with fingers that wobble and a speed that drifts. */
const perform = (beats: number[], bpm: number, wobble = 0, drift = 0): Played[] => {
  let ms = 0;
  return beats.map((b, i) => {
    const beat = (60000 / bpm) * (1 + drift * i);
    const n = { ms: ms + (i ? wobble * (i % 3 - 1) : 0), note: [60, 62, 64, 65, 67][i % 5]!, long: b * beat * 0.8 };
    ms += b * beat;
    return n;
  });
};
const starts = (beats: number[]) => beats.map((_, i) => beats.slice(0, i).reduce((a, b) => a + b, 0));

describe('teaching the game a tune', () => {
  const rhythm = [1, 1, 0.5, 0.5, 1, 1.5, 0.5, 2, 1, 1, 0.5, 0.5, 1, 4];
  it('tidies wobbly fingers against the drums', () => {
    const f = tidy(perform(rhythm, 100, 70), 100, { steady: true, starts: 1, meter: 4 });
    expect(f.parts[0]!.notes.map((n) => n.start)).toEqual(starts(rhythm));
  });
  it('finds the speed without a beat, even when it drifts', () => {
    for (const bpm of [76, 92, 108, 120]) for (const [wobble, drift] of [[25, 0.004], [40, 0], [45, -0.004]] as const) {
      const played = perform(rhythm, bpm, wobble, drift);
      const guess = guessBpm(played);
      expect(Math.abs(guess - bpm) / bpm, `${bpm} heard as ${guess}`).toBeLessThan(0.08);
      expect(tidy(played, guess, { steady: false, starts: 1, meter: 4 }).parts[0]!.notes.map((n) => n.start)).toEqual(starts(rhythm));
    }
  });
  it('writes it as phrases of whole bars, also from an upbeat', () => {
    const f = tidy(perform([1, ...rhythm], 100), 100, { steady: true, starts: 4, meter: 4 });
    const s = toPhrases(f, f.parts[0]!, 1, 8, false);
    expect(s.phrases[0]![0]![0]).toBe(0);
    for (const p of s.phrases) expect(p.reduce((a, [, b]) => a + b, 0)).toBe(8);
  });
});

describe('tunes everybody knows', () => {
  it('fill whole bars, so the drums and the tune stay together', () => {
    for (const { task: t, hit } of SONGBOOK) if (hit) for (const p of t.phrases) expect(p.reduce((a, s) => a + s.beats, 0) % (t.meter ?? 4), t.title).toBe(0);
  });
});
