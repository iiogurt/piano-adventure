import { describe, expect, it } from 'vitest';
import { GAITS } from '../src/content/gaits';
import { calls, RESCUE_IDS, RESCUE_TALK, RESCUES } from '../src/content/rescues';
import { SONGBOOK } from '../src/content/tasks';
import { quests, SCENES, walls } from '../src/content/world';
import { Ground } from '../src/core/nav';
import { course, lineAt, lines, step } from '../src/core/rescue';
import { newRpg } from '../src/core/rpg';
import { onsets } from '../src/core/take';

const song = (id: string) => SONGBOOK.find((s) => s.id === id)!;

/** Goes through the lines with these scores and tells how it ends, and after how many. */
function walk(scores: number[], length = 4): [string, number] {
  let place = 0;
  for (const [i, s] of scores.entries()) {
    place = step(place, s, 0.75);
    const c = course(place, i + 1, length);
    if (c !== 'on') return [c, i + 1];
  }
  return ['on', scores.length];
}

describe('a rescue', () => {
  it('is over after one clean song', () => expect(walk([0.8, 0.9, 0.75, 1])).toEqual(['safe', 4]));
  it('forgives lines that go wrong', () => {
    expect(walk([0.8, 0.5, 0.9, 0.8, 0.8])).toEqual(['safe', 5]);
    expect(walk([0.2, 0.9, 0.1, 0.9, 0.9, 0.9, 0.9])).toEqual(['safe', 7]);
  });
  it('does not go on when it cannot be won any more', () => {
    expect(walk(Array(8).fill(0.1))).toEqual(['lost', 5]);
    expect(walk(Array(8).fill(0.6))).toEqual(['lost', 5]);
  });
  it('always ends', () => {
    for (let n = 0; n < 3 ** 8; n++) expect(walk(Array.from({ length: 8 }, (_, i) => [0, 0.6, 1][Math.floor(n / 3 ** i) % 3]!))[0]).not.toBe('on');
  });
  it('never falls behind the beginning', () => expect(step(0, 0, 0.75)).toBe(0));
  it('gives an early first note to the line it belongs to', () => {
    const { phrases } = song('ode').task;
    const all = lines(phrases);
    const first = phrases[1]![0]!.notes[0]!;
    const start = all[1]!.from;
    expect(lineAt(all, phrases, start - 0.2, (n) => n === first)).toBe(1);
    expect(lineAt(all, phrases, start - 0.2, (n) => n === first + 1)).toBe(0);
    expect(lineAt(all, phrases, start - 0.6, (n) => n === first)).toBe(0);
    expect(lineAt(all, phrases, 9999, () => true)).toBe(-1);
  });
});

describe('the six places', () => {
  it.each(RESCUE_IDS)('%s asks for a song the player has met', (id) => {
    const plan = RESCUES[id];
    const { needs, task } = song(plan.song);
    // Whoever calmed The Flawless has played Scarborough Fair long before.
    expect(needs).toBe(id === 'quay' ? 'fair' : plan.needs);
    expect(plan.closer.length).toBe(task.phrases.length);
    // A line of whole bars keeps the drums and the song together.
    for (const p of task.phrases) expect(onsets(p).at(-1)! % (task.meter ?? 4)).toBe(0);
    expect(RESCUE_TALK[`rescue ${id}`]).toBeDefined();
  });
  it.each(RESCUE_IDS)('%s can be reached, and the way home is solid', (id) => {
    const r = newRpg();
    for (const f of ['gap', 'stones', 'waves', RESCUES[id].needs]) r.flags[f] = true;
    const scene = SCENES[id];
    const ground = new Ground(scene.floor, walls(scene, r));
    const a = scene.actors.find((x) => x.id === `rescue ${id}` && x.when!(r))!;
    expect(ground.walkable(...a.at)).toBe(true);
    if (RESCUES[id].boat) return;
    expect(GAITS[RESCUES[id].who]).toBeDefined();
    const { path } = RESCUES[id];
    for (let i = 1; i < path.length; i++) for (let t = 0; t <= 1; t += 0.05) {
      const [x, y] = [0, 1].map((k) => path[i - 1]![k]! + (path[i]![k]! - path[i - 1]![k]!) * t) as [number, number];
      const near = ground.nearest(x, y);
      expect(near && Math.hypot(near[0] - x, near[1] - y), `${Math.round(x)} ${Math.round(y)}`).toBeLessThan(26);
    }
  });
  it('are told in the quests, one after the other', () => {
    const r = newRpg();
    r.flags.met = r.flags.awake = r.flags.mirror = true;
    expect(quests(r).find((q) => q.title === 'Somebody out there')!.text).toContain('Sleeping Bridge');
    r.flags['safe bridge'] = true;
    expect(calls('bridge')(r)).toBe(false);
    expect(quests(r).find((q) => q.title === 'Somebody out there')!.text).toContain('Still Water');
  });
});
