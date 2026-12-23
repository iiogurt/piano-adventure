// @ts-expect-error Node is only here for the tests, so its types are not installed.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACES, RIGS, type Beat } from '../src/content/rigs';
import { SCENES } from '../src/content/world';
import { lid, wander } from '../src/ui/puppet';

const beat = (t: number, u: number): Beat => ({
  t, near: 1, music: 1, talk: 1, drift: (s, seed = 0) => wander(t * s, seed), act: Math.sin(Math.PI * u) ** 2, pulses: (n) => Math.sin(Math.PI * n * u) ** 2,
});

describe('the puppets', () => {
  it('give every villager a way to move and a face to speak with', () => {
    const people = Object.values(SCENES).flatMap((s) => s.actors).filter((a) => a.verb === 'Talk' || a.verb === 'Trade').map((a) => a.sprite!);
    expect(people.length).toBeGreaterThan(6);
    for (const id of people) {
      expect(RIGS[id], id).toBeDefined();
      expect(FACES[id], id).toBeDefined();
    }
    for (const id of Object.keys(FACES)) expect(existsSync(`public/art/portraits/${id}.webp`), id).toBe(true);
  });
  it('fit the shader, and never bend so far that a drawing would tear', () => {
    for (const [id, rig] of [...Object.entries(RIGS), ...Object.entries(FACES)]) {
      expect(rig.parts.length, id).toBeLessThanOrEqual(10);
      for (let i = 0; i < 400; i++) {
        const b = beat(i * 0.37, (i % 20) / 20);
        for (const p of rig.parts) {
          const m = p.move(b);
          // How far a pixel is carried, against the width of the soft edge that has to take it up.
          const reach = Math.abs(m.turn ?? 0) * Math.max(Math.abs(p.at[1] - (p.joint ?? p.at)[1]), Math.min(p.at[2], p.at[3])) + Math.hypot(m.x ?? 0, m.y ?? 0);
          expect(reach, `${id} at ${p.at}`).toBeLessThan(Math.min(p.at[2], p.at[3]) * 0.65);
        }
        const { lean = 0, stretch = 0, hop = 0 } = rig.body(b);
        expect(Math.abs(lean), id).toBeLessThan(25);
        expect(Math.abs(stretch), id).toBeLessThan(0.16);
        expect(hop, id).toBeGreaterThanOrEqual(0); // nobody sinks into the ground
      }
    }
  });
  it('blink briefly, and mostly look', () => {
    const shut = Array.from({ length: 60000 }, (_, i) => lid(i / 1000));
    expect(Math.max(...shut)).toBe(1);
    expect(Math.min(...shut)).toBe(0);
    expect(shut.filter((v) => v > 0).length / shut.length).toBeLessThan(0.1);
  });
});
