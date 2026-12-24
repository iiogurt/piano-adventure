import { describe, expect, it } from 'vitest';
import { Drift, Drummer, Duel, PASS, POOL, wander, type LevelNo } from '../src/core/arcade';

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const LEVELS: LevelNo[] = [1, 2, 3];

describe('melodies for the stalls', () => {
  it('stay on the keys of the level, never repeat a note, and come home', () => {
    for (let seed = 1; seed < 200; seed++) for (const pool of [...POOL.lantern, ...POOL.duel]) for (const n of [5, 6, 7, 20]) {
      const m = wander(pool, n, dice(seed));
      expect(m).toHaveLength(n);
      expect(m.every((x) => pool.includes(x))).toBe(true);
      expect(m.some((x, i) => i > 0 && x === m[i - 1])).toBe(false);
      expect([m[0], m.at(-1)]).toEqual([pool[0], pool[0]]);
    }
  });
});

describe('Lantern Catch', () => {
  const notes = wander(POOL.lantern[0], 20, dice(3));
  it('waits for the first note, and speeds up only for right ones', () => {
    const d = new Drift(notes);
    d.tick(60);
    expect(d.lanterns.every((l) => l.state === 'dark')).toBe(true);
    const before = d.speed;
    while (!d.done) {
      if (d.hit(d.lanterns[d.front]!.note) === null) d.tick(0.05);
    }
    expect(d.score).toBe(1);
    expect(d.speed).toBeGreaterThan(before);
  });
  it('gives no ribbon for hunting, nor for doing nothing', () => {
    const d = new Drift(notes);
    while (!d.done) {
      const n = d.lanterns[d.front]!.note;
      if (d.hit(n + 1) === null) { d.tick(0.05); continue; }
      d.hit(n);
    }
    expect(d.score).toBe(0.5);
    const idle = new Drift(notes);
    idle.hit(notes[0]!);
    while (!idle.done) idle.tick(0.05);
    expect(idle.score).toBeLessThan(0.1);
    expect(idle.speed).toBeLessThan(0.33);
  });
  it('takes any octave on a small keyboard only', () => {
    expect(new Drift([48], true).hit(60)).toBe('right');
    expect(new Drift([48]).hit(60)).toBe('wrong');
  });
});

describe('Echo Duel', () => {
  it('grows note by note, and forgives two slips', () => {
    for (const level of LEVELS) {
      const d = new Duel(level, false, dice(5));
      d.hit(d.song[0]! + 1);
      d.hit(d.song[0]! + 1);
      while (!d.over) d.hit(d.song[d.at]!);
      expect(d.over).toBe('won');
      expect(d.score).toBeGreaterThanOrEqual(PASS);
    }
  });
  it('ends at the third slip, without a ribbon', () => {
    const d = new Duel(1, false, dice(5));
    while (d.length < 5) d.hit(d.song[d.at]!);
    for (let i = 0; i < 3; i++) d.hit(1);
    expect(d.over).toBe('lost');
    expect(d.score).toBeLessThan(PASS);
  });
});

describe('Mill Drummer', () => {
  const run = (level: LevelNo, off: (i: number) => number | null, low = (l: boolean) => l) => {
    const d = new Drummer(level, dice(9));
    while (!d.done) {
      expect(d.sacks[0]!.beat).toBe(0);
      d.sacks.forEach((s, i) => { const o = off(i); if (o !== null) d.hit(s.beat * d.beatMs + o, low(s.low)); });
      d.next();
    }
    return d;
  };
  it('is won by a steady hand, a little early or late', () => {
    for (const l of LEVELS) {
      expect(run(l, () => 0).score).toBe(1);
      expect(run(l, (i) => (i % 2 ? 45 : -45)).score).toBeGreaterThanOrEqual(PASS);
    }
    expect(run(1, () => 0).bpm).toBe(104);
  });
  it('is not won by silence, by one drum for both, or by hammering', () => {
    expect(run(1, () => null).score).toBe(0);
    expect(run(3, () => 0, () => true).score).toBeLessThan(PASS);
    const d = new Drummer(1, dice(2));
    while (!d.done) {
      for (let ms = 0; ms < 16 * d.beatMs; ms += 110) d.hit(ms, true);
      d.next();
    }
    expect(d.score).toBeLessThan(PASS);
  });
});
