import { describe, expect, it } from 'vitest';
import { Weather, type Mood } from '../src/core/weather';

const seeded = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;

describe('weather', () => {
  it('visits every mood, stays in range and never jumps', () => {
    const w = new Weather(true, seeded(7));
    const seen = new Set<Mood>();
    let last = { ...w.now };
    let [least, most, jump] = [0, 0, 0];
    for (let i = 0; i < 30 * 1200; i++) {
      w.tick(1 / 30);
      seen.add(w.mood);
      for (const k of ['wind', 'mist', 'rain', 'sun', 'wet'] as const) {
        least = Math.min(least, w.now[k]);
        most = Math.max(most, w.now[k]);
        jump = Math.max(jump, Math.abs(w.now[k] - last[k]));
      }
      last = { ...w.now };
    }
    expect(least).toBe(0);
    expect(most).toBeLessThanOrEqual(1);
    expect(jump).toBeLessThan(0.02);
    expect([...seen].sort()).toEqual(['breeze', 'mist', 'rain', 'sun']);
  });
  it('has no rain over a sleeping place, and sun when it wakes', () => {
    const w = new Weather(false, seeded(3));
    for (let i = 0; i < 6000; i++) {
      w.tick(0.1);
      expect(w.now.rain).toBeLessThan(0.01);
    }
    w.over(true);
    expect(w.mood).toBe('sun');
  });
  it('shows a rainbow only after rain, never during it', () => {
    const w = new Weather(true, () => 0.5);
    expect(w.bow).toBe(0);
    w.turn('rain');
    for (let i = 0; i < 200; i++) w.tick(0.1);
    expect(w.now.wet).toBe(1);
    expect(w.bow).toBe(0);
    w.turn('sun');
    for (let i = 0; i < 100; i++) w.tick(0.1);
    expect(w.bow).toBeGreaterThan(0.5);
  });
});
