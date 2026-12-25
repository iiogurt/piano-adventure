// @ts-expect-error Node is only here for the tests, so its types are not installed.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SOUND } from '../src/content/sound';
import { dirOf, GROUND, ILO, KIT, rowOf, strides, turn } from '../src/core/walk';
import { Choice } from '../src/ui/choice';
import { CUES as MUSIC } from '../tools/score/music.mjs';
import { CUES, mix } from '../src/audio/score';
import { ARRIVE, OPENING, TALK, type Stage } from '../src/content/story';
import { closed, FOES, HOME, quests, SCENES, walls, colour } from '../src/content/world';
import { calmOf, canFinish, FLOW, inFinale, intentOf, startFight, takeTurn } from '../src/core/battle';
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
    play: async () => 0.7, round: async () => 0.8, concert: async () => 0.7, slip: async () => {}, learn: async () => pick(4) > 0, duel: async () => (['won', 'lost', null] as const)[pick(3)]!,
    rescue: async () => (['safe', 'lost', null] as const)[pick(3)]!, rehearse: async () => pick(4) > 0,
    again: async () => {}, troupe: () => ({ people: 1, songs: 3 }), gig: async () => ([3, 1, null] as const)[pick(3)]!,
    fight: async () => 'calm',
    give: async (n, item) => { r.echoes += n; if (item === 'camptown') r.items[item] = 1; },
    lean: () => {}, shop: async () => {}, songbook: async () => {}, rest: async () => {}, picture: () => {}, tick: () => {},
    carry: async () => {}, hear: () => {}, owns: (i) => !!r.items[i],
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
      while (!r.flags.finale && visits++ < 15000) {
        // Only visit people who can be reached through roads that are open.
        const f = r.flags;
        const up = !!(f.knack || f.stairs);
        if (up) await ARRIVE.village!(s);
        const open: SceneId[] = ['meadow', ...(f.odile || up ? ['brook' as const] : []), ...((f.stones && f.oops) || up ? ['camp' as const] : []), ...(up ? ['village' as const] : []), ...(r.flags.mill ? ['bridge' as const, 'fair' as const] : []), ...(r.flags.mill && r.flags.lanterns && r.flags.clench ? ['hollow' as const] : []),
          ...(r.flags.marsh ? ['landing' as const] : []), ...(r.flags.marsh && r.flags.oar ? ['reeds' as const] : []), ...(r.flags.marsh && r.flags.oar && r.flags.aloud && r.flags.murmur ? ['mere' as const] : []),
          ...(r.flags.wood ? ['grove' as const] : []), ...(r.flags.wood && r.flags.lefty ? ['ropes' as const] : []), ...(r.flags.wood && r.flags.letter && r.flags.skip ? ['crown' as const] : []),
          ...(r.flags.peaks ? ['ledge' as const] : []), ...(r.flags.peaks && r.flags.samefingers ? ['span' as const] : []), ...(r.flags.peaks && r.flags.gap ? ['eyrie' as const] : []),
          ...(r.flags.tide ? ['quay' as const] : []), ...(r.flags.tide && r.flags.chords ? ['flats' as const] : []), ...(r.flags.tide && r.flags.waves ? ['light' as const] : []),
          ...(r.flags.palace ? ['court' as const] : []), ...(r.flags.palace && r.flags.line ? ['garden' as const] : []), ...(r.flags.palace && r.flags.wag ? ['hall' as const] : [])];
        if (r.flags.gap && !r.flags.hushed) await ARRIVE.eyrie!(s);
        const here = open.flatMap((id) => SCENES[id].actors.filter((a) => a.when?.(r) ?? true));
        await TALK[here[random(here.length)]!.id]!(s);
      }
      expect(r.flags.told).toBe(true);
      expect(r.flags.toldMarsh).toBe(true);
      expect(r.flags.toldWood).toBe(true);
      expect(r.flags.toldTide).toBe(true);
      expect(r.flags.finale).toBe(true);
      expect(r.flags.concert && r.flags.hem && r.flags.free && r.flags.byheart).toBe(true);
      expect(quests(r).filter((q) => /lights that|Hush|sleeps/i.test(q.title)).every((q) => q.done)).toBe(true);
      expect(quests(r)[0]!.done).toBe(true);
    }
  }, 30_000); // sixty whole stories, slow on a busy machine
  it('lets nobody get stuck in the valley, and leaves it open for older adventures', () => {
    const brook = SCENES.brook;
    const over = (r: Rpg) => new Ground(brook.floor, walls(brook, r)).path([150, 810], [2030, 275]).length > 0;
    const r = newRpg();
    r.flags.born = true;
    expect(over(r)).toBe(false);
    expect(SCENES.meadow.exits.every((e) => closed(e, SCENES.meadow, r))).toBe(true);
    expect(quests(r)).toHaveLength(1);
    r.flags.stones = true;
    expect(over(r)).toBe(true);
    // Played before there was a valley: everything in it is open, and the mill stays the first quest.
    const old = parseRpg({ started: true, scene: 'bridge', x: 700, y: 700, flags: { met: true } });
    expect(old).toMatchObject({ scene: 'bridge', flags: { met: true, stairs: true } });
    expect(over(old)).toBe(true);
    for (const id of ['meadow', 'brook', 'camp'] as const) expect(SCENES[id].exits.some((e) => closed(e, SCENES[id], old))).toBe(false);
    expect(quests(old)[0]!.title).toMatch(/mill/);
    // A new one keeps its doors, also after loading it again.
    expect(parseRpg(JSON.parse(JSON.stringify({ ...r, started: true }))).flags).toEqual({ born: true, stones: true });
  });
  it('gives everyone in the world something to say', () => {
    for (const s of Object.values(SCENES)) for (const a of s.actors) expect(TALK[a.id], a.id).toBeDefined();
  });
  it('brings colour back and never takes it away', () => {
    const r = newRpg();
    for (const id of Object.keys(SCENES) as SceneId[]) {
      let before = colour(id, r);
      for (const f of ['odile', 'hum', 'flower19', 'stones', 'fingers', 'oops', 'flower20', 'buns', 'flower21', 'knack', 'mill', 'bird', 'flower1', 'awake', 'oar', 'hop', 'flower4', 'murmur', 'answer', 'aloud', 'mirror', 'lefty', 'low', 'letter', 'skip', 'flower9', 'quarrel', 'samefingers', 'gap', 'shift', 'signs', 'flower12', 'blank', 'chords', 'changes', 'redo', 'shell', 'waves', 'fair', 'holes', 'flawless', 'line', 'ditto', 'byheart', 'free', 'wag', 'rehearsed', 'hem', 'concert', 'finale']) {
        r.flags[f] = true;
        expect(colour(id, r)).toBeGreaterThanOrEqual(before);
        before = colour(id, r);
      }
      expect(before).toBe(1);
      r.flags = {};
    }
  });
});

describe('the ground', () => {
  it('has a way from every road in to everyone and to every road out', () => {
    for (const s of Object.values(SCENES)) {
      const g = new Ground(s.floor, s.blocks);
      const ins: Pt[] = [...Object.values(SCENES).flatMap((o) => o.exits.filter((e) => e.to === s.id).map((e) => e.at)), ...(s.id === 'meadow' ? [[newRpg().x, newRpg().y] as Pt] : []), ...Object.values(HOME).flatMap((h) => (h.scene === s.id ? [h.at] : []))];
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
  it('keeps the way to the water behind the Murmur', () => {
    const s = SCENES.reeds;
    const foe = s.actors.find((a) => a.id === 'murmur')!;
    const around = Array.from({ length: 20 }, (_, i): Pt => [foe.at[0] + Math.cos((i * Math.PI) / 10) * foe.reach! * 0.9, foe.at[1] + (Math.sin((i * Math.PI) / 10) * foe.reach! * 0.9) / 1.3]);
    expect(new Ground(s.floor, [...s.blocks, around]).path([140, 610], [2020, 920])).toEqual([]);
  });
  it('keeps the way to the two bells behind the Skipper', () => {
    const s = SCENES.ropes;
    const foe = s.actors.find((a) => a.id === 'skip')!;
    const around = Array.from({ length: 20 }, (_, i): Pt => [foe.at[0] + Math.cos((i * Math.PI) / 10) * foe.reach! * 0.9, foe.at[1] + (Math.sin((i * Math.PI) / 10) * foe.reach! * 0.9) / 1.3]);
    expect(new Ground(s.floor, [...s.blocks, around]).path([150, 935], [1980, 480])).toEqual([]);
  });
  it('floats the jetty of the lighthouse once the water is back', () => {
    const s = SCENES.flats;
    const r = newRpg();
    const over = () => new Ground(s.floor, walls(s, r)).path([500, 770], [1930, 645]);
    expect(over()).toEqual([]);
    r.flags.waves = true;
    expect(over().at(-1)).toEqual([1930, 645]);
  });
  it('lets nobody over the gap before there is a bridge, and everybody after', () => {
    const s = SCENES.span;
    const r = newRpg();
    const over = () => new Ground(s.floor, walls(s, r)).path([420, 430], [1940, 270]);
    expect(over()).toEqual([]);
    r.flags.gap = true;
    expect(over().at(-1)).toEqual([1940, 270]);
    const foe = s.actors.find((a) => a.id === 'wobble')!;
    const around = Array.from({ length: 20 }, (_, i): Pt => [foe.at[0] + Math.cos((i * Math.PI) / 10) * foe.reach! * 0.9, foe.at[1] + (Math.sin((i * Math.PI) / 10) * foe.reach! * 0.9) / 1.3]);
    expect(new Ground(s.floor, [around]).path([420, 430], [1940, 270])).toEqual([]);
  });
  it('hides nobody behind a whole rectangle: what stands in front is traced closely', () => {
    const inside = ([x, y]: Pt, p: readonly (readonly [number, number])[]) => p.reduce((v, [ax, ay], i) => {
      const [bx, by] = p[(i + 1) % p.length]!;
      return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !v : v;
    }, false);
    const covers = (scene: SceneId, at: Pt) => SCENES[scene].fronts.some((f) => f.polys.some((p) => inside(at, p)));
    expect(covers('village', [1361, 710])).toBe(true); // the lantern on the well
    expect(covers('village', [1428, 720])).toBe(true); // its post
    for (const gap of [[1395, 725], [1385, 700], [1300, 700], [1445, 720]] as Pt[]) expect(covers('village', gap), String(gap)).toBe(false);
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
      for (let i = 0; i < 30 && !over; i++) {
        const move = inFinale(f) ? 'melody' : f.courage <= 2 && !f.guarded ? 'breathe' : i % 2 && !f.guarded ? foe.likes : intentOf(f).answer;
        over = takeTurn(f, move, 0.3, skills, r, { finish: move === 'melody' && canFinish(f), clean: false }).over;
      }
      expect(over, foe.id).toBe('calm');
    }
  });
});

describe('the great ones', () => {
  const skills = newSkills();
  const great = Object.values(FOES).filter((f) => f.phases);
  it('are five and a small first one, and each goes through every phase, even against the strongest player', () => {
    expect(great.map((f) => f.id).sort()).toEqual(['blank', 'flawless', 'knack', 'later', 'mirror', 'quarrel']);
    const strong = Object.fromEntries(Object.keys(skills).map((k) => [k, 1])) as typeof skills;
    for (const foe of great) {
      const r = newRpg();
      const f = startFight(foe, r);
      const seen: string[] = [];
      let over: string | null = null;
      for (let i = 0; i < 12 && !over; i++) {
        const move = intentOf(f).answer;
        const t = takeTurn(f, inFinale(f) ? 'melody' : move, 1, strong, r, { clean: true, finish: inFinale(f), hands: true });
        if (t.phase) seen.push(t.phase.turn);
        over = t.over;
      }
      expect(over, foe.id).toBe('calm');
      expect(seen, foe.id).toEqual(foe.phases!.map((p) => p.turn));
    }
  });
  it('open their guard only for one move, but never shut out the others', () => {
    const r = newRpg();
    const f = startFight(FOES.later!, r);
    while (!f.phase) takeTurn(f, 'melody', 1, skills, r);
    expect(f.guarded).toBe(true);
    const other = takeTurn(f, 'melody', 1, skills, r);
    expect(other.calm).toBeGreaterThan(0);
    expect(f.guarded).toBe(true);
    expect(takeTurn(f, 'steady', 0.1, skills, r)).toMatchObject({ opened: true, answered: true });
    expect(f.guarded).toBe(false);
  });
  it('let a big finish through, without a guard and without a loss', () => {
    const r = newRpg();
    const f = startFight(FOES.later!, r);
    f.flow = FLOW;
    f.unrest = 110;
    const t = takeTurn(f, 'melody', 1, skills, r, { finish: true });
    expect(t.phase).not.toBeNull();
    expect(f.guarded).toBe(false);
    expect(t.calm).toBeGreaterThan(30);
    expect(f.phase).toBe(1);
  });
  it('end with their song, and with nothing else', () => {
    const r = { ...newRpg(), courage: 50 };
    const f = startFight(FOES.quarrel!, r);
    for (let i = 0; i < 30; i++) takeTurn(f, 'steady', 1, skills, r);
    expect(inFinale(f)).toBe(true);
    expect(f.unrest).toBeGreaterThan(0);
    expect(takeTurn(f, 'melody', 0, skills, r, { finish: true }).over).toBe('calm');
  });
});

describe('flow', () => {
  const skills = newSkills();
  it('grows with clean phrases, sinks by one with a slip, and is spent by the big finish', () => {
    const r = newRpg();
    const f = startFight({ ...FOES.redo!, unrest: 1000 }, r);
    const first = takeTurn(f, 'melody', 1, skills, r, { clean: true }).calm;
    expect(takeTurn(f, 'melody', 1, skills, r, { clean: true }).calm).toBeGreaterThan(first);
    takeTurn(f, 'melody', 1, skills, r, { clean: false });
    expect(f.flow).toBe(1);
    takeTurn(f, 'breathe', 1, skills, r);
    expect(f.flow).toBe(1);
    for (let i = 0; i < 4; i++) takeTurn(f, 'melody', 1, skills, r, { clean: true });
    expect(f.flow).toBe(FLOW);
    expect(canFinish(f)).toBe(true);
    expect(takeTurn(f, 'melody', 1, skills, r, { finish: true, clean: true }).calm).toBeGreaterThan(first * 2.5);
    expect(f.flow).toBe(0);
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
    expect(r.scene).toBe('meadow');
    expect(r.echoes).toBe(0);
    expect(r.courage).toBe(maxCourage(r));
    expect(r.charm).toBe('gloves');
    expect(r.flags).toEqual({ mill: true });
    expect(parseRpg(JSON.parse(JSON.stringify(r)))).toEqual(r);
  });
  it('keeps your first recording, without the damaged parts', () => {
    expect(parseSave('{"first":[[0,60,70],[400,60,0],["x",1,2],[5,300,1],7]}').first).toEqual([[0, 60, 70], [400, 60, 0]]);
    expect(parseSave('{}').first).toEqual([]);
  });
  it('levels up from playing', () => {
    expect(level(newSkills())).toBe(1);
    expect(level({ ...newSkills(), Pulse: 0.5 })).toBe(2);
  });
});

describe('walking', () => {
  it('moves the legs with the ground, in every direction', () => {
    // One stride sideways and one stride away from us take the same time at the same speed along the ground.
    expect(strides(ILO, 360, ILO.stride, 0)).toBeCloseTo(1);
    expect(strides(ILO, 360, 0, ILO.stride * GROUND)).toBeCloseTo(1);
    expect(strides(ILO, 180, ILO.stride / 2, 0)).toBeCloseTo(1); // half as tall, half as far
  });
  it('faces eight ways and mirrors the left', () => {
    const go: [number, number][] = [[0, 1], [1, GROUND], [1, 0], [1, -GROUND], [0, -1], [-1, -GROUND], [-1, 0], [-1, GROUND]];
    expect(go.map(([x, y]) => dirOf(x, y))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(rowOf(6)).toEqual({ row: 2, flip: true });
    expect(rowOf(3)).toEqual({ row: 3, flip: false });
  });
  it('does not flicker along a border, and turns the short way', () => {
    const edge = (22.5 * Math.PI) / 180;
    const [x, y] = [Math.sin(edge * 1.02), Math.cos(edge * 1.02) * GROUND];
    expect(dirOf(x, y, 0)).toBe(0);
    expect(dirOf(x, y, 1)).toBe(1);
    expect(turn(7, 1)).toBe(0);
    expect(turn(1, 6)).toBe(0);
  });
});

describe('answers', () => {
  const setup = () => new Choice({ addEventListener: () => {}, querySelectorAll: () => [] } as unknown as HTMLElement);
  const later = () => vi.spyOn(performance, 'now').mockReturnValue(1e9);
  const three = [{ label: 'a', off: true }, { label: 'b' }, { label: 'c' }];
  afterEach(() => vi.restoreAllMocks());
  it('takes any key when there is only one way on', async () => {
    for (const press of [(c: Choice) => c.key('KeyD'), (c: Choice) => c.note(61), (c: Choice) => c.confirm()]) {
      const c = setup();
      const got = c.ask([{ label: 'Continue' }], true);
      later();
      press(c);
      expect(await got).toBe(0);
      vi.restoreAllMocks();
    }
  });
  it('skips what cannot be chosen when moving with the arrows', async () => {
    const c = setup();
    const got = c.ask(three);
    later();
    c.key('ArrowDown');
    c.key('ArrowDown');
    c.key('ArrowDown');
    c.key('Enter');
    expect(await got).toBe(2);
  });
  it('lets the letters on the buttons work on a computer keyboard too', async () => {
    const c = setup();
    void c.ask(three);
    later();
    expect(c.key('KeyD')).toBe(false); // numbers are shown, so letters mean nothing here
    c.letters = true;
    const got = c.ask(three);
    vi.restoreAllMocks();
    vi.spyOn(performance, 'now').mockReturnValue(2e9);
    c.key('KeyD');
    expect(await got).toBe(1);
  });
  it('can always be left when that is allowed', async () => {
    const c = setup();
    const got = c.ask(three, true);
    c.pick(-1, true);
    expect(await got).toBe(-1);
  });
  it('ignores a key that still rings from the piece before', () => {
    const c = setup();
    c.settle(500);
    void c.ask([{ label: 'Continue' }]);
    c.note(60);
    expect(c.active).toBe(true);
  });
});

describe('the score', () => {
  it('fills every bar, and agrees with the length the game loops', () => {
    for (const [id, cue] of Object.entries(MUSIC) as [keyof typeof CUES, (typeof MUSIC)[string]][]) {
      const bars = cue.chords.split(' ').length;
      expect({ bpm: cue.bpm, bars }).toEqual(CUES[id]);
      for (const p of [...cue.base, ...cue.tune, ...cue.full]) {
        if (!p.bars) continue;
        expect(p.bars.length, id).toBe(bars);
        for (const b of p.bars) expect(b.split(' ').reduce((s, n) => s + Number(n.split(':')[1]), 0), `${id}: ${b}`).toBe(4);
      }
    }
  });
  it('gathers as the isle wakes', () => {
    expect(mix('village', 0, 0, 0)).toEqual([1, 0, 0]);
    expect(mix('village', 0, 0, 1)).toEqual([1, 1, 0]);
    expect(mix('village', 3, 0, 0)).toEqual([1, 1, 1]);
    expect(mix('battle', 0, 0.9, 0)[2]).toBeGreaterThan(0);
  });
  it('keeps the chosen sound, and repairs a damaged one', () => {
    expect(parseSave('{"sound":{"piano":"felt","room":0.2,"music":0}}').sound).toEqual({ piano: 'felt', room: 0.2, music: 0, nature: 0.5 });
    expect(parseSave('{"sound":{"piano":"toString","room":9,"music":"loud"}}').sound).toEqual({ ...DEFAULT_SOUND, room: 1 });
    expect(parseSave('{}').sound).toEqual(DEFAULT_SOUND);
  });
});

describe('the drawings', () => {
  it('match the measures the game cuts them by', () => {
    for (const [name, g] of [['ilo', ILO], ['kit', KIT]] as const) {
      // Size of a lossy WebP with transparency: 24 bits each, less one, in the VP8X header.
      const b = readFileSync(`public/art/sprites/${name}.webp`);
      expect(b.toString('latin1', 12, 16)).toBe('VP8X');
      expect([b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1], name).toEqual([(g.frames + 1) * g.w, 5 * g.h]);
    }
  });
});
