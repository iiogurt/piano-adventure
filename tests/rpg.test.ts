import { describe, expect, it } from 'vitest';
import { readLine } from '../src/audio/score';
import { CUES } from '../src/content/score';
import { OPENING, TALK, type Stage } from '../src/content/story';
import { FOES, quests, SCENES, colour } from '../src/content/world';
import { calmOf, intentOf, startFight, takeTurn } from '../src/core/battle';
import { Ground, type Pt } from '../src/core/nav';
import { buy, level, maxCourage, newRpg, parseRpg, type Rpg, type SceneId } from '../src/core/rpg';
import { parseSave } from '../src/core/save';
import { newSkills } from '../src/core/skills';

/** Plays the story without a screen. `pick` answers the questions. */
function stage(r: Rpg, pick: (n: number) => number): Stage {
  return {
    has: (f) => !!r.flags[f],
    set: (f) => { r.flags[f] = true; },
    say: async () => {},
    ask: async (_w, _t, ...a) => pick(a.length),
    play: async () => 0.7,
    fight: async () => 'calm',
    give: async (n) => { r.echoes += n; },
    lean: () => {}, shop: async () => {}, songbook: async () => {}, rest: async () => {}, picture: () => {}, tick: () => {},
  };
}

describe('the story', () => {
  it('can always be finished, whatever the player answers', async () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let run = 0; run < 60; run++) {
      const r = newRpg();
      const s = stage(r, random);
      await OPENING(s);
      let visits = 0;
      while (!r.flags.told && visits++ < 400) {
        // Only visit people who can be reached through roads that are open.
        const open: SceneId[] = ['village', ...(r.flags.mill ? ['bridge' as const] : []), ...(r.flags.mill && r.flags.lanterns && r.flags.clench ? ['hollow' as const] : [])];
        const here = open.flatMap((id) => SCENES[id].actors.filter((a) => a.when?.(r) ?? true));
        await TALK[here[random(here.length)]!.id]!(s);
      }
      expect(r.flags.told).toBe(true);
      expect(quests(r)[0]!.done).toBe(true);
    }
  });
  it('gives everyone in the world something to say', () => {
    for (const s of Object.values(SCENES)) for (const a of s.actors) expect(TALK[a.id], a.id).toBeDefined();
  });
  it('brings colour back and never takes it away', () => {
    const r = newRpg();
    let before = colour('village', r);
    for (const f of ['mill', 'bird', 'flower1', 'awake']) {
      r.flags[f] = true;
      expect(colour('village', r)).toBeGreaterThanOrEqual(before);
      before = colour('village', r);
    }
  });
});

describe('the ground', () => {
  it('has a way from every road in to everyone and to every road out', () => {
    for (const s of Object.values(SCENES)) {
      const g = new Ground(s.floor, s.blocks);
      const ins: Pt[] = [...Object.values(SCENES).flatMap((o) => o.exits.filter((e) => e.to === s.id).map((e) => e.at)), ...(s.id === 'village' ? [[860, 780] as Pt] : [])];
      const goals: [string, Pt, number][] = [
        ...s.actors.map((a) => [a.id, a.stand ?? a.at, (a.reach ?? 125) * 0.8] as [string, Pt, number]),
        ...s.exits.map((e) => [e.label, [e.x + e.w / 2, e.y + e.h / 2], 60] as [string, Pt, number]),
      ];
      for (const i of ins) {
        expect(g.nearest(...i)).not.toBeNull();
        expect(s.exits.some((e) => i[0] >= e.x && i[0] <= e.x + e.w && i[1] >= e.y && i[1] <= e.y + e.h), 'arrives inside a road out').toBe(false);
        for (const [name, to, near] of goals) {
          const end = g.path(i, to).at(-1);
          expect(end, `${s.id}: ${name}`).toBeDefined();
          expect(Math.hypot(end![0] - to[0], end![1] - to[1]), `${s.id}: ${name}`).toBeLessThan(near);
        }
      }
    }
  });
  it('keeps the only road east behind the Clenchroot', () => {
    const s = SCENES.bridge;
    const foe = s.actors.find((a) => a.id === 'clench')!;
    const east = s.exits.find((e) => e.to === 'hollow')!;
    const around = Array.from({ length: 20 }, (_, i): Pt => [foe.at[0] + Math.cos((i * Math.PI) / 10) * foe.reach! * 0.9, foe.at[1] + (Math.sin((i * Math.PI) / 10) * foe.reach! * 0.9) / 1.3]);
    expect(new Ground(s.floor, [...s.blocks, around]).path([150, 390], [east.x + 45, east.y + 130])).toEqual([]);
  });
  it('slides along an edge', () => {
    const g = new Ground([[0, 0], [100, 0], [100, 100], [0, 100]]);
    expect(g.slide(98, 50, 5, 5)[1]).not.toBe(50);
  });
});

describe('encounters', () => {
  const skills = newSkills();
  it('reward trying: playing badly still calms more than half as much', () => {
    const f = startFight(FOES.dozer!, newRpg());
    expect(calmOf('melody', 0, f, skills, newRpg())).toBeGreaterThan(calmOf('melody', 1, f, skills, newRpg()) * 0.5);
  });
  it('keep courage when the move answers what the creature is up to', () => {
    const f = startFight(FOES.rush!, newRpg());
    const c = f.courage;
    expect(takeTurn(f, intentOf(f).answer, 0.2, skills, newRpg()).answered).toBe(true);
    expect(f.courage).toBe(c);
    takeTurn(f, 'melody', 1, skills, newRpg());
    expect(f.courage).toBe(c - 1);
  });
  it('can be won by a beginner who answers well, even with weak playing', () => {
    for (const foe of Object.values(FOES)) {
      const r = newRpg();
      const f = startFight(foe, r);
      let over: string | null = null;
      for (let i = 0; i < 30 && !over; i++) over = takeTurn(f, f.courage <= 2 ? 'breathe' : i % 2 ? foe.likes : intentOf(f).answer, 0.3, skills, r).over;
      expect(over, foe.id).toBe('calm');
    }
  });
});

describe('trade and saves', () => {
  it('sells what you can afford, and lasting things only once', () => {
    const r = { ...newRpg(), echoes: 100 };
    expect(buy(r, 'gloves')).toBe(true);
    expect(buy(r, 'gloves')).toBe(false);
    expect(r.echoes).toBe(55);
    r.echoes = 1;
    expect(buy(r, 'tea')).toBe(false);
  });
  it('reads damaged and older saves', () => {
    expect(parseSave('{"version":1,"skills":{"Pulse":0.4}}').rpg).toEqual(newRpg());
    const r = parseRpg({ scene: 'nowhere', echoes: -5, courage: 99, charm: 'gloves', items: { gloves: 1, junk: 3 }, flags: { mill: true, x: 1 }, paths: { Builder: 1 } });
    expect(r.scene).toBe('village');
    expect(r.echoes).toBe(0);
    expect(r.courage).toBe(maxCourage(r));
    expect(r.charm).toBe('gloves');
    expect(r.flags).toEqual({ mill: true });
    expect(parseRpg(JSON.parse(JSON.stringify(r)))).toEqual(r);
  });
  it('levels up from playing', () => {
    expect(level(newSkills())).toBe(1);
    expect(level({ ...newSkills(), Pulse: 0.5 })).toBe(2);
  });
});

describe('the score', () => {
  it('fills every bar', () => {
    for (const cue of Object.values(CUES)) for (const b of cue.bars) for (const line of Object.values('lines' in b && b.lines ? b.lines : {})) expect(readLine(line as string).reduce((s, n) => s + n.beats, 0)).toBe(4);
  });
});
