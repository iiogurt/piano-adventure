import { describe, expect, it } from 'vitest';
import { SONGBOOK } from '../src/content/tasks';
import { barsOf, choose, only, Rounds, twoHands } from '../src/core/drill';
import { onsets } from '../src/core/take';

describe('the bars of a piece', () => {
  it('cover every step of every song once, in order', () => {
    for (const { task } of SONGBOOK) {
      const meter = task.meter ?? 4;
      const bars = barsOf(task.phrases, meter);
      const steps = task.phrases.flat();
      expect(bars[0]!.from, task.title).toBe(0);
      expect(bars.at(-1)!.to, task.title).toBe(steps.length);
      bars.forEach((b, i) => {
        expect(b.from).toBe(bars[i - 1]?.to ?? 0);
        expect(steps.slice(b.from, b.to).reduce((a, s) => a + s.beats, 0) % meter, `${task.title}, bar ${i + 1}`).toBe(0);
      });
      expect(new Set(bars.map((b) => b.phrase)).size).toBe(task.phrases.length);
    }
  });
});

describe('choosing bars', () => {
  it('takes the first bar and then the last, in either direction', () => {
    let c = choose([0, 7], false, 5);
    expect(c).toEqual({ range: [5, 5], open: true });
    expect(choose(c.range, c.open, 2)).toEqual({ range: [2, 5], open: false });
    c = choose(c.range, c.open, 6);
    expect(c).toEqual({ range: [5, 6], open: false });
    expect(choose(c.range, c.open, 1)).toEqual({ range: [1, 1], open: true });
  });
  it('keeps a single bar that is pressed twice', () => {
    expect(choose([3, 3], true, 3)).toEqual({ range: [3, 3], open: false });
  });
});

describe('going round', () => {
  it('leaves one bar to breathe, and begins on a bar line', () => {
    expect(new Rounds(8, 4, 500).long).toBe(12);
    expect(new Rounds(7, 4, 500).long).toBe(12);
    expect(new Rounds(3, 3, 500).long).toBe(6);
  });
  it('counts a note just before the bar line to the next round', () => {
    const r = new Rounds(4, 4, 500); // 8 beats, 4000 ms
    expect(r.place(3500)).toEqual({ round: 0, ms: 3500 });
    expect(r.place(3900)).toEqual({ round: 1, ms: -100 });
    expect(r.place(8200)).toEqual({ round: 2, ms: 200 });
    expect(r.place(-50)).toEqual({ round: 0, ms: -50 });
  });
});

describe('one hand alone', () => {
  const pieces = SONGBOOK.filter(({ task }) => twoHands(task.phrases.flat()));
  it('is offered for the pieces that need both', () => {
    expect(pieces.length).toBeGreaterThan(3);
    expect(twoHands(SONGBOOK.find((s) => s.id === 'jingle')!.task.phrases.flat())).toBe(false);
  });
  it('keeps every step in its place, and together the hands play every note', () => {
    for (const { task } of pieces) {
      const steps = task.phrases.flat();
      const [left, right] = [only(steps, 'left'), only(steps, 'right')];
      expect(onsets(left)).toEqual(onsets(steps));
      expect(onsets(right)).toEqual(onsets(steps));
      steps.forEach((s, i) => expect([...left[i]!.notes, ...right[i]!.notes], task.title).toEqual(s.notes));
      expect(only(steps, 'both')).toBe(steps);
    }
  });
});
