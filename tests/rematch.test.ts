import { describe, expect, it } from 'vitest';
import { FOES, SCENES } from '../src/content/world';
import { FLOW, startFight, takeTurn } from '../src/core/battle';
import { due, FRIEND_IDS, friends, FRIENDS, isOpen, meet, meeting, parseAgain, PRIZES, seals, WAYS, type Way } from '../src/core/rematch';
import { buy, ITEMS, newRpg, parseRpg } from '../src/core/rpg';
import { newSkills } from '../src/core/skills';

describe('old friends', () => {
  it('are exactly the great ones, each at home where it was calmed', () => {
    expect([...FRIEND_IDS].sort()).toEqual(Object.values(FOES).filter((f) => f.phases && f.id !== 'knack').map((f) => f.id).sort());
    for (const id of FRIEND_IDS) expect(SCENES[FRIENDS[id].scene], id).toBeDefined();
  });
  it('can be met only after they are calm, one way after the other', () => {
    const r = newRpg();
    expect(friends(r)).toEqual([]);
    expect(isOpen(r, 'later', 1)).toBe(false);
    r.flags.awake = true;
    expect(friends(r)).toEqual(['later']);
    expect([1, 2, 3].map((w) => isOpen(r, 'later', w as Way))).toEqual([true, false, false]);
    meet(r, 'later', 1, 0.8);
    expect([1, 2, 3].map((w) => isOpen(r, 'later', w as Way))).toEqual([true, true, false]);
  });
  it('remember the best song, and never take a seal back', () => {
    const r = newRpg();
    expect(meet(r, 'mirror', 1, 0.8)).toEqual({ first: true, better: true, before: 0, echoes: WAYS[1].reward });
    meet(r, 'mirror', 2, 0.92);
    const worse = meet(r, 'mirror', 1, 0.76);
    expect(worse).toMatchObject({ first: false, better: false, before: 92 });
    expect(worse.echoes).toBeLessThan(WAYS[1].reward);
    expect(meeting(r, 'mirror')).toEqual({ way: 2, best: 92 });
    expect(seals(r)).toBe(2);
  });
  it('give each prize once, and nobody can buy one', () => {
    const r = newRpg();
    r.echoes = 999;
    const got: string[] = [];
    for (const id of FRIEND_IDS) for (const way of [1, 2, 3] as const) {
      meet(r, id, way, 0.8);
      for (const item of due(r)) {
        r.items[item] = 1;
        got.push(`${seals(r)} ${item}`);
      }
    }
    expect(got).toEqual(PRIZES.map(([n, item]) => `${n} ${item}`));
    expect(PRIZES.at(-1)![0]).toBe(FRIEND_IDS.length * 3);
    for (const [, item] of PRIZES) {
      expect('won' in ITEMS[item]).toBe(true);
      expect(buy(newRpg(), item)).toBe(false);
    }
  });
  it('are kept in the save, and damaged notes about them do no harm', () => {
    const r = newRpg();
    meet(r, 'blank', 1, 0.83);
    expect(parseRpg(JSON.parse(JSON.stringify(r))).again).toEqual({ blank: { way: 1, best: 83 } });
    expect(parseRpg({ started: true }).again).toEqual({}); // before 0.17
    expect(parseAgain({ later: { way: 9, best: 50 }, mirror: null, nobody: { way: 1, best: 1 }, quarrel: { way: 2, best: 1e9 } })).toEqual({ quarrel: { way: 2, best: 100 } });
    expect(parseAgain('x')).toEqual({});
  });
  it('cost no courage outside the encounter, and may begin with something else', () => {
    const r = { ...newRpg(), courage: 1 };
    const f = startFight(FOES.later!, r, 5, 2);
    expect(f.courage).toBe(5);
    expect(takeTurn(f, 'chord', 1, newSkills(), r).intent).toBe(FOES.later!.intents[2]);
    expect(r.courage).toBe(1);
  });
  it('lend a feather that keeps one note after a big finish', () => {
    for (const [charm, left] of [['feather', 1], [null, 0]] as const) {
      const r = { ...newRpg(), charm };
      const f = startFight(FOES.later!, r);
      f.flow = FLOW;
      takeTurn(f, 'melody', 0.9, newSkills(), r, { finish: true });
      expect(f.flow).toBe(left);
    }
  });
  it('and the velvet bow still helps only the first move, whatever comes first', () => {
    const r = { ...newRpg(), charm: 'bow' as const };
    const gentle = { ...newRpg() };
    const f = startFight(FOES.later!, r, 5, 2);
    const g = startFight(FOES.later!, gentle, 5, 2);
    const calm = (x: typeof f, who: typeof gentle) => takeTurn(x, 'steady', 0.8, newSkills(), who).calm;
    expect(calm(f, r)).toBeGreaterThan(calm(g, gentle));
    f.unrest = g.unrest; // from the same place, the second move is worth the same
    expect(calm(f, r)).toBe(calm(g, gentle));
  });
});
