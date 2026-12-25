import { describe, expect, it } from 'vitest';
import { joined, lineOf, MUSICIANS, names, newcomers, seated, bandstand, BANDSTAND, guests, SET_LENGTH } from '../src/content/band';
import { GAITS } from '../src/content/gaits';
import { SONGBOOK } from '../src/content/tasks';
import { SCENES } from '../src/content/world';
import { CHAIRS, gaps, newLineup, parseLineup } from '../src/core/ensemble';
import { newRpg, parseRpg } from '../src/core/rpg';
import { inside } from '../src/core/nav';

/** Looks for files without reading them. */
const FILES = Object.keys(import.meta.glob(['../public/art/sprites/band-*.webp', '../public/ins/**/*.mp3']));
const exists = (path: string) => FILES.some((f) => f.startsWith(`../${path}`));
/** The whole story as text, to see that a flag is really set somewhere. */
const STORIES = Object.values(import.meta.glob<string>('../src/content/story.ts', { query: '?raw', import: 'default', eager: true })).join('');

const all = () => {
  const r = newRpg();
  for (const m of MUSICIANS) r.flags[m.after] = true;
  return r;
};

describe('a band of your own', () => {
  it('has three people for every chair, each with a drawing and a way in', () => {
    for (const c of CHAIRS) expect(MUSICIANS.filter((m) => m.chair === c)).toHaveLength(3);
    for (const m of MUSICIANS) {
      expect(exists(`public/art/sprites/band-${m.id}.webp`), m.id).toBe(true);
      expect(STORIES, m.after).toContain(`set('${m.after}')`);
      if (m.part.voice) expect(exists(`public/ins/${m.part.voice}`), m.id).toBe(true);
      for (const [piece] of Object.values(m.part.strokes ?? {})) expect(exists(`public/ins/kit/${piece}.mp3`), piece).toBe(true);
    }
  });
  it('lets a new friend sit on a free chair and never pushes anybody off', () => {
    const r = newRpg();
    r.flags.mill = true;
    expect(newcomers(r).map((m) => m.id)).toEqual(['brill']);
    expect(r.band.beat).toBe('brill');
    r.flags.stones = true;
    expect(newcomers(r).map((m) => m.id)).toEqual(['moss']);
    expect(r.band.beat).toBe('brill');
    expect(newcomers(r)).toEqual([]);
    r.flags.barto = true;
    r.band.low = 'none';
    newcomers(r);
    expect(r.band.low).toBe('none');
  });
  it('seats only people who are friends and belong on that chair', () => {
    const r = newRpg();
    r.band = { beat: 'nima', low: 'pim', chords: 'nobody known', air: 'none' };
    r.flags.bird = true;
    expect(seated(r)).toEqual([]);
    expect(lineOf(r)).toEqual({ beat: 'auto', low: 'auto', chords: 'auto', air: 'none' });
    expect(joined(all().flags)).toHaveLength(12);
  });
  it('survives a save, also a broken or an old one', () => {
    const r = all();
    newcomers(r);
    expect(parseRpg(JSON.parse(JSON.stringify({ ...r, started: true }))).band).toEqual(r.band);
    expect(parseLineup(null)).toEqual(newLineup());
    expect(parseLineup({ beat: 4, low: 'barto' })).toEqual({ ...newLineup(), low: 'barto' });
    expect(parseRpg({ started: true }).band).toEqual(newLineup());
  });
  it('answers only where the tune leaves room', () => {
    // Four quarter notes, then a whole note, then the next phrase.
    const g = gaps([0, 1, 2, 3, 4, 8], 12);
    expect(g).toHaveLength(24);
    expect(g.slice(0, 8)).toEqual(Array(8).fill(false));
    expect(g.slice(8, 16)).toEqual([false, false, true, true, true, true, true, true]);
    expect(gaps([0, 0.5, 1, 1.5], 2)).not.toContain(true);
  });
  it('writes names the way people say them', () => {
    expect(names([])).toBe('');
    expect(names(['Pim'])).toBe('Pim');
    expect(names(['Pim', 'Moss', 'Barto'])).toBe('Pim, Moss and Barto');
  });
  it('has a stage that can be reached, with room for listeners', () => {
    const { fair } = SCENES;
    const stage = fair.actors.find((a) => a.id === 'bandstand')!;
    expect(inside(fair.floor, ...stage.stand!)).toBe(true);
    expect(inside(fair.floor, BANDSTAND.back[0], BANDSTAND.back[1])).toBe(true);
    for (const [x, y] of BANDSTAND.crowd) expect(inside(fair.floor, x, y), `${x},${y}`).toBe(true);
    const r = all();
    for (const f of ['senn', 'met', 'wren', 'lark', 'larkSeen', 'quill', 'lin']) r.flags[f] = true;
    newcomers(r);
    for (const g of guests(r)) expect(GAITS[g], g).toBeDefined();
    expect(guests(r)).not.toContain(seated(r)[0]!.id);
  });
  it('gives the song once, and only for three good ones', async () => {
    const r = all();
    const given: (string | undefined)[] = [];
    let good = 2;
    const s = { has: (f: string) => !!r.flags[f], set: (f: string) => { r.flags[f] = true; }, say: async () => {}, ask: async () => 0, troupe: () => ({ people: 4, songs: SET_LENGTH }), gig: async () => good,
      give: async (_: number, item?: 'camptown') => { given.push(item); if (item) r.items[item] = 1; }, owns: (i: 'camptown') => !!r.items[i] } as unknown as Parameters<typeof bandstand>[0];
    await bandstand(s);
    good = 3;
    await bandstand(s);
    await bandstand(s);
    expect(given).toEqual([undefined, 'camptown', undefined]);
  });
  it('plays Camptown Races in whole bars', () => {
    const { task } = SONGBOOK.find((s) => s.id === 'camptown')!;
    for (const [i, ph] of task.phrases.entries()) {
      expect(ph.reduce((a, s) => a + s.beats, 0), `phrase ${i + 1}`).toBe(16);
      expect(task.chords![i]!.split(' ')).toHaveLength(4);
    }
  });
});
