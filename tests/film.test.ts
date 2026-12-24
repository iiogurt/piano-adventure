import { describe, expect, it } from 'vitest';
import { ILO_FILMS, KIT_FILMS } from '../src/content/films';
import { FILM_LENGTH, Player } from '../src/core/film';

describe('films of Ilo and Kit', () => {
  it('have drawings in order, starting at once', () => {
    for (const f of [...Object.values(ILO_FILMS), ...Object.values(KIT_FILMS)]) {
      expect(f.at[0]).toBe(0);
      expect(f.at.every((v, i) => i === 0 || v > f.at[i - 1]!)).toBe(true);
      expect(f.at.at(-1)!).toBeLessThan(FILM_LENGTH);
    }
  });
  const run = (p: Player, s: number, want: Parameters<Player['tick']>[1]) => {
    for (let t = 0; t < s; t += 1 / 60) p.tick(1 / 60, want);
  };
  it('plays on while asked, and lets go softly', () => {
    const p = new Player(ILO_FILMS);
    run(p, 12, 'play');
    expect(p.deed).toBe('play');
    expect(p.mix).toBe(1);
    p.tick(1 / 60, null);
    expect(p.mix).toBeGreaterThan(0.8);
    run(p, 0.4, null);
    expect(p.shown).toBeNull();
  });
  it('finishes a rest once begun, and gives way to playing', () => {
    const p = new Player(ILO_FILMS);
    run(p, 0.5, 'rest');
    run(p, 2, null);
    expect(p.deed).toBe('rest');
    run(p, 1, 'play');
    expect(p.deed).toBe('play');
    run(p, 0.5, null);
    run(p, 0.5, 'rest');
    run(p, 5, null);
    expect(p.deed).toBeNull();
  });
});
