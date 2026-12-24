import { describe, expect, it } from 'vitest';
import { hands, tune } from '../src/content/tasks';
import { calendar, dayOf, doneToday, light, newDaily, parseDaily, remember, shapeOf, stubborn, warmUp } from '../src/core/daily';
import { startFight } from '../src/core/battle';
import { FOES } from '../src/content/world';
import { newRpg } from '../src/core/rpg';
import { newSave, parseSave } from '../src/core/save';
import { SKILLS } from '../src/core/skills';

const place = (text: string, title = 'A song') => {
  const steps = tune(text);
  return { key: shapeOf(steps), title, bpm: 60, meter: 4, skills: ['Reading' as const], steps };
};

describe('places that bite', () => {
  it('come back until their first take holds as often as it slipped', () => {
    const d = newDaily();
    const p = place('C1 D2 E3:2');
    remember(d, p, true, '2026-12-01');
    expect(d.spots).toHaveLength(0);
    remember(d, p, false, '2026-12-01');
    remember(d, p, false, '2026-12-02');
    expect(stubborn(d, '2026-12-09')?.slips).toBe(2);
    remember(d, p, true, '2026-12-03');
    remember(d, p, true, '2026-12-04');
    expect(d.spots).toHaveLength(0);
  });
  it('begin with the most stubborn, and then the one that rested longest', () => {
    const d = newDaily();
    remember(d, place('C1 D2', 'new'), false, '2026-12-05');
    remember(d, place('C1 E3', 'old'), false, '2026-12-01');
    expect(stubborn(d, '2026-12-09')?.title).toBe('old');
    remember(d, place('C1 D2', 'new'), false, '2026-12-06');
    expect(stubborn(d, '2026-12-09')?.title).toBe('new');
  });
  it('give a warm-up a night of rest', () => {
    const d = newDaily();
    remember(d, place('C1 D2', 'Warm-up'), false, '2026-12-05');
    expect(stubborn(d, '2026-12-05')).toBeUndefined();
    expect(stubborn(d, '2026-12-06')?.title).toBe('Warm-up');
  });
  it('never pile up', () => {
    const d = newDaily();
    for (let i = 1; i <= 40; i++) remember(d, place(`C1:${i} D2`), false, '2026-12-01');
    expect(d.spots).toHaveLength(12);
  });
  it('are the same place an octave lower', () => {
    expect(shapeOf(tune("C1 r E3"))).toBe(shapeOf(tune("C'1 r E'3")));
    expect(shapeOf(tune('C1 E3'))).not.toBe(shapeOf(tune('C1 F3')));
  });
});

describe('fires', () => {
  it('follow the calendar where the player is', () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('are lit once a day, and a missed day costs nothing', () => {
    const d = newDaily();
    expect(light(d, '2026-12-01')).toBe(true);
    expect(light(d, '2026-12-01')).toBe(false);
    light(d, '2026-12-24');
    expect(d.fires).toHaveLength(2);
  });
  it('stand in weeks that begin on Monday', () => {
    const d = newDaily();
    light(d, '2026-12-24'); // a Thursday
    light(d, '2026-12-21');
    const c = calendar(d, '2026-12-24');
    expect(c).toHaveLength(28);
    expect(c.slice(21)).toEqual([true, false, false, true, null, null, null]);
  });
  it('start the three parts again on a new day', () => {
    const d = { ...newDaily(), day: '2026-12-01', done: 2 };
    expect(doneToday(d, '2026-12-01')).toBe(2);
    expect(doneToday(d, '2026-12-02')).toBe(0);
  });
});

describe('warm-ups', () => {
  it('use only the hands the player has met, and fill whole bars', () => {
    for (let i = 1; i <= 31; i++) for (const [l, b] of [[false, false], [true, false], [true, true]] as const) {
      const w = warmUp(`2026-12-${String(i).padStart(2, '0')}`, l, b);
      if (!l) expect(w.hands).toBe('right');
      if (!b) expect(w.hands).not.toBe('both');
      expect(hands(w.text).reduce((a, s) => a + s.beats, 0) % 4).toBe(0);
    }
  });
  it('change from day to day', () => {
    const seen = new Set(Array.from({ length: 28 }, (_, i) => warmUp(`2026-12-${String(i + 1).padStart(2, '0')}`, true, true).text));
    expect(seen.size).toBeGreaterThan(9);
  });
});

describe('the save', () => {
  it('keeps fires and places, both hands included', () => {
    const s = newSave();
    const steps = hands('C5~2/E3 D2 G1=C1:2');
    remember(s.daily, { key: shapeOf(steps), title: 'T', bpm: 60, meter: 3, skills: ['Reading'], steps }, false, '2026-12-01');
    light(s.daily, '2026-12-01');
    expect(parseSave(JSON.stringify(s)).daily).toEqual(s.daily);
  });
  it('survives damage', () => {
    expect(parseDaily({ day: 5, done: 99, fires: ['x', '2026-12-01', '2026-12-01'], spots: [{ key: 'a' }, null, { key: 'a', title: 'b', day: '2026-12-01', slips: 1, steps: [{ notes: ['x'], beats: 1 }] }] }, SKILLS)).toEqual({ ...newDaily(), fires: ['2026-12-01'] });
    expect(parseSave('{"version":1}').daily).toEqual(newDaily());
  });
});

it('the little flame starts every encounter with one note of flow', () => {
  expect(startFight(FOES.later!, { ...newRpg(), charm: 'flame' }).flow).toBe(1);
  expect(startFight(FOES.later!, newRpg()).flow).toBe(0);
});
