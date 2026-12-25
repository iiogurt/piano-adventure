import { describe, expect, it } from 'vitest';
import { countRibbons, Drift, Drummer, Duel, PASS, POOL, PRIZES, programme, Rockets, TOP, wander, Weather, type LevelNo } from '../src/core/arcade';
import { WON } from '../src/core/rpg';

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

describe('Firework Chords', () => {
  const chords = (level: LevelNo, seed = 4) => programme(level, dice(seed));
  /** Plays a round. `gap` is the time from key to key. */
  const run = (level: LevelNo, gap: number, before?: (r: Rockets) => void) => {
    const r = new Rockets(chords(level));
    for (let ms = 1000; !r.done; ms += 2000) {
      before?.(r);
      const { notes } = r.front!;
      notes.forEach((n, i) => r.hit(n, ms + i * gap));
      notes.forEach((n) => r.up(n));
    }
    return r;
  };
  it('never asks for the same chord twice in a row, and comes home', () => {
    for (const level of LEVELS) for (let seed = 1; seed < 200; seed++) {
      const names = chords(level, seed).map((c) => c.name);
      expect(names).toHaveLength(Rockets.COUNT);
      expect(names.some((n, i) => n === names[i - 1]), names.join(' ')).toBe(false);
      expect(names.at(-1)).toBe('C');
    }
  });
  it('counts three keys together in full, and one after another as less than a ribbon', () => {
    for (const level of LEVELS) {
      expect(run(level, 20).score).toBe(1);
      expect(run(level, 300).score).toBeLessThan(PASS);
    }
  });
  it('gives half for a chord that was hunted, and counts a clumsy grip once', () => {
    const r = run(1, 20, (x) => { x.hit(61, 0); x.hit(63, 1); x.up(61); x.up(63); });
    expect(r.score).toBe(0.5);
    expect(r.rockets.every((x) => x.slips === 1)).toBe(true);
  });
  it('does not fly while a wrong key is down', () => {
    const r = new Rockets([{ name: 'C', notes: [60, 64, 67] }, { name: 'F', notes: [65, 69, 72] }]);
    r.hit(61, 0);
    expect([60, 64, 67].map((n) => r.hit(n, 10))).toEqual(['fuse', 'fuse', 'fuse']);
    r.up(61);
    r.up(67);
    expect(r.hit(67, 60)).toBe('lit');
  });
  it('lets a common note stay down', () => {
    const r = new Rockets([{ name: 'C', notes: [60, 64, 67] }, { name: 'Am', notes: [60, 64, 69] }]);
    [60, 64, 67].forEach((n) => r.hit(n, 0));
    r.up(67);
    expect(r.hit(69, 3000)).toBe('lit');
    expect(r.score).toBe(1);
  });
  it('waits for the first key, and gives more time after a miss', () => {
    const r = new Rockets(chords(1));
    expect(r.tick(100)).toBe(null);
    r.hit(r.front!.notes[0]!, 0);
    const { patience } = r;
    expect(r.tick(100)?.state).toBe('lost');
    expect(r.patience).toBeGreaterThan(patience);
  });
});

describe('The Weather House', () => {
  it('has as much sun as rain, and never four of a kind in a row', () => {
    for (const level of LEVELS) for (let seed = 1; seed < 100; seed++) {
      const { asks } = new Weather(level, dice(seed));
      expect(asks.filter((a) => a.minor)).toHaveLength(Weather.COUNT / 2);
      expect(asks.some((_, i) => i > 2 && asks.slice(i - 3, i + 1).every((a) => a.minor === asks[i]!.minor))).toBe(false);
    }
  });
  it('hears the key in the middle, in any octave', () => {
    const w = new Weather(1, dice(3));
    const { root, minor } = w.ask!;
    expect(w.hit(root)).toBe('part');
    expect(w.hit(root + 1)).toBe('other');
    expect(w.hit(root + (minor ? 3 : 4) - 12)).toBe('right');
    w.next();
    expect(w.hit(root + (w.ask!.minor ? 4 : 3))).toBe('wrong');
  });
  it('wants the whole chord on the last level', () => {
    const w = new Weather(3, dice(8));
    while (!w.done) {
      const [a, b, c] = Weather.triad(w.ask!.root, w.ask!.minor);
      expect([w.hit(c!), w.hit(a!), w.hit(b!)]).toEqual(['part', 'part', 'right']);
      w.next();
    }
    expect(w.score).toBe(1);
  });
  it('gives no ribbon for always saying sun', () => {
    const w = new Weather(2, dice(8));
    while (!w.done) {
      w.hit(w.ask!.root + 4);
      w.next();
    }
    expect(w.score).toBe(0.5);
  });
});

describe('the prize board', () => {
  it('has something for every third ribbon, up to the last', () => {
    expect(TOP).toBe(15);
    expect(PRIZES.map(([n]) => n)).toEqual([3, 6, 9, 12, 15]);
    expect(PRIZES.every(([, item]) => WON.includes(item))).toBe(true);
    expect(countRibbons((f) => f.startsWith('weather'))).toBe(3);
  });
});
