import { describe, expect, it } from 'vitest';
import { Finder } from '../src/core/find';
import { QUEST_TASKS } from '../src/content/tasks';
import { anyOctave, PROFILES } from '../src/midi/profiles';

const guides = Object.values(QUEST_TASKS).filter((t) => t.kind === 'guide');

describe('finding the way on the keyboard', () => {
  it('can be finished on every kind of keyboard', () => {
    expect(guides.length).toBeGreaterThan(3);
    for (const p of PROFILES) for (const g of guides) for (const c of g.cards!) {
      const f = new Finder(c.want, p.low, p.high, anyOctave(p));
      expect(f.need, `${p.id}: ${c.say}`).toBeGreaterThan(0);
      let last = 'soon';
      for (let i = 0; i < 40 && last !== 'done'; i++) {
        last = f.noteOn(f.answers[0] ?? 60, i * 5000);
        if (last === 'soon') last = f.noteOff(60, i * 5000 + 4000);
      }
      expect(last, `${p.id}: ${c.say}`).toBe('done');
      expect(f.misses).toBe(0);
      if (!('hold' in c.want) && !('any' in c.want)) expect(f.count).toBe(f.need);
    }
  });
  it('names a wrong key, and says which way to go', () => {
    const f = new Finder({ key: 0, places: 2 }, 21, 108);
    expect(f.noteOn(62, 0)).toBe('no');
    expect(f.speech).toBe('That is a D. From there, C is the next white key to the left.');
    expect(f.shows).toBe(false);
    f.noteOn(65, 0);
    expect(f.speech).toBe('That is an F. From there, C is 3 white keys to the left.');
    expect(f.shows).toBe(true);
    f.noteOn(71, 0);
    expect(f.speech).toMatch(/next white key to the right/);
    f.noteOn(61, 0);
    expect(f.speech).toMatch(/black key, from a group of two/);
    expect(f.noteOn(60, 0)).toBe('yes');
    expect(f.noteOn(60, 0)).toBe('soon');
    expect(f.misses).toBe(4);
    expect(f.noteOn(48, 0)).toBe('done');
  });
  it('wants whole groups, in any order, and tells two from three', () => {
    const f = new Finder({ group: 3, places: 2 }, 36, 84);
    expect(f.noteOn(61, 0)).toBe('no');
    expect(f.speech).toMatch(/lives in a group of two/);
    expect(f.noteOn(60, 0)).toBe('no');
    f.noteOn(70, 0);
    f.noteOn(66, 0);
    expect(f.count).toBe(0);
    f.noteOn(68, 0);
    expect(f.count).toBe(1);
    [54, 56].forEach((n) => f.noteOn(n, 0));
    expect(f.noteOn(58, 0)).toBe('done');
  });
  it('asks for less where the keyboard is short', () => {
    expect(new Finder({ group: 3, places: 3 }, 60, 76).need).toBe(1);
    expect(new Finder({ key: 0, places: 4 }, 60, 76).need).toBe(2);
    expect(new Finder({ group: 2, places: 9 }, 60, 74).need).toBe(1); // the second pair is cut off
  });
  it('waits for a long, heavy note', () => {
    const f = new Finder({ hold: 2.5 }, 21, 108);
    f.noteOn(60, 0);
    expect(f.noteOff(60, 1000)).toBe('soon');
    expect(f.speech).toMatch(/A little longer/);
    f.noteOn(60, 2000);
    expect(f.noteOff(62, 9000)).toBe('soon');
    expect(f.noteOff(60, 4600)).toBe('done');
  });
});
