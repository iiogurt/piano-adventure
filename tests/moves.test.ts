// @ts-expect-error Node is only here for the tests, so its types are not installed.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/content/moves';
import { FOES } from '../src/content/world';
import { LENGTH, Mover } from '../src/core/moves';

const all = Object.entries(MOVES);
const run = (m: Mover, s: number, see: (m: Mover) => void, pace = 1) => {
  for (let i = 0; i < s * 60; i++) {
    m.tick(1 / 60, pace);
    see(m);
  }
};

describe('the creatures', () => {
  it('all have their drawings, except the two that are drawn by the game itself', () => {
    for (const id of Object.keys(FOES)) if (id !== 'later' && id !== 'mirror') expect(MOVES[id], id).toBeDefined();
    for (const [id, m] of all) {
      expect(existsSync(`public/art/sprites/${id}-moves.webp`), id).toBe(true);
      expect(m.at[0], id).toBe(0);
      m.at.forEach((t, i) => i && expect(t, id).toBeGreaterThan(m.at[i - 1]!));
      expect(m.at.at(-1), id).toBeLessThan(LENGTH);
      expect(m.w * m.cols, id).toBeLessThan(8192); // what every graphics card can hold
      expect(Math.ceil(m.at.length / m.cols) * m.h, id).toBeLessThan(8192);
      expect(m.w * m.cols * Math.ceil(m.at.length / m.cols) * 4, id).toBeLessThan(125e6);
    }
  });
  it('stay in the quiet stretch until something happens, and never stand still', () => {
    for (const [id, moves] of all) {
      const m = new Mover(moves);
      let low = 99;
      let high = 0;
      run(m, 20, () => {
        low = Math.min(low, m.p);
        high = Math.max(high, m.p);
      });
      expect(high, id).toBeLessThanOrEqual(moves.quiet);
      expect(high - low, id).toBeGreaterThan(moves.quiet * 0.4);
    }
  });
  it('play a gesture from start to end without a jump, and go back to breathing', () => {
    for (const [id, moves] of all) for (const wait of [0, 0.7, 2.3, 3.9]) {
      const m = new Mover(moves);
      run(m, wait, () => {});
      m.act();
      let before = m.p;
      let seen = 0;
      run(m, 6.5, () => {
        const step = m.p < before - 60 ? m.p + LENGTH - before : m.p - before;
        expect(Math.abs(step), id).toBeLessThan(0.8);
        seen = Math.max(seen, m.p);
        before = m.p;
      });
      expect(seen, id).toBeGreaterThan(LENGTH - 2);
      expect(m.acting, id).toBe(false);
      expect(m.p, id).toBeLessThanOrEqual(moves.quiet);
    }
  });
  it('are always between two real drawings', () => {
    for (const [id, moves] of all) {
      const m = new Mover(moves);
      m.act();
      run(m, 12, () => {
        const s = m.shown;
        expect(s.from, id).toBeLessThan(moves.at.length);
        expect(s.to, id).toBeLessThan(moves.at.length);
        expect(s.mix, id).toBeGreaterThanOrEqual(0);
        expect(s.mix, id).toBeLessThanOrEqual(1);
      });
    }
  });
});
