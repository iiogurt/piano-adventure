import { describe, expect, it } from 'vitest';
import { GAITS } from '../src/content/gaits';
import { SCENES } from '../src/content/world';
import { Ground, type Pt } from '../src/core/nav';
import { Roamer, type Around } from '../src/core/roam';
import { ground } from '../src/core/walk';

/** Always the same dice. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const field = new Ground([[0, 0], [1000, 0], [1000, 1000], [0, 1000]], []);
const gait = { frames: 32, w: 1, h: 1, feet: 1, tall: 236, stride: 160 };
const around = (more: Partial<Around> = {}): Around => ({ ground: field, tall: () => 200, gait, hold: false, others: [], left: false, ...more });

describe('a villager on a stroll', () => {
  it('stands for a while, then walks from place to place', () => {
    const r = new Roamer([200, 200], [[200, 200], [700, 600]], dice(7));
    const seen = new Set<string>();
    for (let t = 0; t < 120; t += 1 / 30) {
      r.tick(1 / 30, around());
      if (!r.body.moving) seen.add(r.at.map(Math.round).join());
    }
    expect(seen).toEqual(new Set(['200,200', '700,600']));
  });

  it('moves the legs exactly as far as the ground goes by', () => {
    const r = new Roamer([200, 200], [[200, 200], [700, 200]], dice(7));
    let [gone, legs, before] = [0, 0, 0];
    for (let t = 0; t < 40; t += 1 / 60) {
      const x = r.at[0];
      const was = r.body.moving;
      r.tick(1 / 60, around());
      if (was && r.body.moving) legs += (r.body.stride - before + 1) % 1;
      if (was) gone += Math.abs(r.at[0] - x);
      before = r.body.stride;
    }
    expect(gone).toBeGreaterThan(400);
    expect(gone / ((legs * gait.stride * 200) / gait.tall)).toBeCloseTo(1, 1);
  });

  it('stops for whoever comes to talk, looks at them, and stays', () => {
    const r = new Roamer([200, 200], [[200, 200], [700, 600]], dice(7));
    while (!r.body.moving) r.tick(1 / 30, around());
    for (let i = 0; i < 20; i++) r.tick(1 / 30, around());
    r.tick(1 / 30, around({ hold: true, left: true }));
    const at = [...r.at];
    for (let i = 0; i < 300; i++) r.tick(1 / 30, around({ hold: true, left: true }));
    expect(r.at).toEqual(at);
    expect(r.body).toMatchObject({ moving: false, dir: 7, rest: 1, pose: 1, goal: null });
  });

  it('does not walk through somebody in the way, nor to where somebody stands', () => {
    const r = new Roamer([200, 200], [[200, 200], [700, 200]], dice(7));
    for (let t = 0; t < 60; t += 1 / 30) {
      r.tick(1 / 30, around({ others: [[450, 200]] }));
      expect(ground(450 - r.at[0], 200 - r.at[1])).toBeGreaterThan(60);
    }
    const s = new Roamer([200, 200], [[200, 200], [700, 200]], dice(7));
    for (let t = 0; t < 60; t += 1 / 30) s.tick(1 / 30, around({ others: [[690, 200]] }));
    expect(s.at).toEqual([200, 200]);
  });
});

describe('the places people stroll between', () => {
  for (const [id, scene] of Object.entries(SCENES)) {
    const walkers = scene.actors.filter((a) => a.strolls);
    if (!walkers.length) continue;
    const floor = new Ground(scene.floor, scene.blocks);
    it(`${id}: can all be stood on and reached`, () => {
      for (const a of walkers) {
        expect(GAITS[a.sprite!], `${a.id} has walking drawings`).toBeDefined();
        const spots: Pt[] = [a.at, ...a.strolls!];
        for (const p of spots) {
          expect(floor.walkable(...p), `${a.id} at ${p}`).toBe(true);
          for (const q of spots) if (p !== q) expect(floor.path(p, q).at(-1), `${a.id} ${p} to ${q}`).toEqual(q);
        }
      }
    });
  }
});
