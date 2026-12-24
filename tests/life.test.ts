import { describe, expect, it } from 'vitest';
import { LIVES } from '../src/content/life';
import { SCENES } from '../src/content/world';
import { Weather } from '../src/core/weather';

const maps = Object.keys(import.meta.glob('../public/art/*-life.webp'));
const texts = import.meta.glob<string>(['../src/content/story.ts', '../src/content/world.ts', '../src/game.ts'], { query: '?raw', import: 'default', eager: true });

describe('living paintings', () => {
  it('has a map for every painting of every place', () => {
    for (const s of Object.values(SCENES)) {
      expect(LIVES[s.id], s.id).toBeDefined();
      for (const art of [s.art, ...(s.later ? [s.later.art] : [])]) expect(maps).toContain(`../public/art/${art}-life.webp`);
    }
  });
  it('waits for flags that the story really sets', () => {
    const text = Object.values(texts).join('\n');
    for (const l of Object.values(LIVES)) for (const f of [l.awake, ...(l.runs ? [l.runs] : [])]) expect(text.includes(`flags.${f}`) || text.includes(`'${f}'`) || text.includes(`f.${f}`), f).toBe(true);
  });
  it('holds no more swinging things than the painting can move', () => {
    for (const l of Object.values(LIVES)) expect(l.swings?.length ?? 0).toBeLessThanOrEqual(6);
  });
  it('has no rain indoors, snow that leaves no puddles, and another sky elsewhere at once', () => {
    const w = new Weather(true, () => 0.5);
    w.turn('rain');
    for (let i = 0; i < 100; i++) w.tick(0.1);
    w.over(true, 'indoors');
    expect(w.now.rain).toBe(0);
    w.over(true, 'snow');
    w.turn('rain');
    for (let i = 0; i < 300; i++) w.tick(0.1);
    expect(w.falls).toBe('snow');
    expect(w.now.wet).toBe(0);
    expect(w.now.rain).toBeGreaterThan(0.9);
    w.over(false, 'night');
    expect(w.now.sun).toBe(0);
  });
});
