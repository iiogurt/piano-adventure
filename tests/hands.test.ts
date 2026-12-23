import { describe, expect, it } from 'vitest';
import { battleTask, freshSigns, hands, QUEST_TASKS, SONGBOOK } from '../src/content/tasks';
import { FOES } from '../src/content/world';
import { calmOf, startFight } from '../src/core/battle';
import { fitToKeys, PhraseFollower } from '../src/core/phrase';
import { newRpg } from '../src/core/rpg';
import { newSkills } from '../src/core/skills';
import { DEFAULT_TOUCH } from '../src/core/touch';
import { drawKeys, drawStaff } from '../src/ui/notation';

const opts = { touch: DEFAULT_TOUCH, anyOctave: false, hasPedal: true };
const count = (s: string, part: string) => s.split(part).length - 1;

describe('two hands', () => {
  it('writes the left hand an octave lower, and a low note under the right', () => {
    const s = hands('C1 L C5 G1:2 R E3 C5~2/G5');
    expect(s.map((x) => x.notes)).toEqual([[60], [48], [55], [64], [48, 67]]);
    expect(s.map((x) => x.hand)).toEqual(['right', 'left', 'left', 'right', 'both']);
    expect(s[4]).toMatchObject({ low: 2, lowFinger: '5', fingers: '5' });
  });
  it('can hold a chord in the left hand under a tune', () => {
    const p = hands('CEG531~2/E3 F4 G5:2');
    expect(p[0]).toMatchObject({ notes: [48, 52, 55, 64], lows: 3, low: 2, lowFinger: '5 3 1', fingers: '3' });
    const play = (letGo: boolean) => {
      const f = new PhraseFollower(p, opts);
      for (const n of [48, 52, 55, 64]) f.noteOn(n, 60, 0);
      if (letGo) f.noteOff(52, 300);
      return f.noteOn(65, 60, 700);
    };
    expect(play(false)).toMatchObject({ kind: 'step', rang: true });
    expect(play(true)).toMatchObject({ kind: 'step', rang: false });
  });
  it('wants the low note low, unless the keyboard is short', () => {
    const phrase = hands('L C5');
    expect(new PhraseFollower(phrase, opts).noteOn(60, 60, 0)).toMatchObject({ kind: 'stray' });
    expect(new PhraseFollower(phrase, { ...opts, anyOctave: true }).noteOn(60, 60, 0)).toEqual({ kind: 'done' });
  });
  it('notices whether the low note rings on, and never stops the music for it', () => {
    const play = (letGo: boolean) => {
      const f = new PhraseFollower(hands('C5/E3 F4 G5:2'), opts);
      f.noteOn(64, 60, 0);
      f.noteOn(48, 60, 10);
      if (letGo) f.noteOff(48, 300);
      const heard = f.noteOn(65, 60, 700);
      f.noteOn(67, 60, 1400);
      expect(f.done).toBe(true);
      return { heard, joins: f.joins };
    };
    expect(play(false)).toMatchObject({ heard: { kind: 'step', rang: true }, joins: { good: 2, all: 2 } });
    expect(play(true)).toMatchObject({ heard: { kind: 'step', rang: false }, joins: { good: 0, all: 2 } });
  });
  it('forgets the low note when its time is up', () => {
    const f = new PhraseFollower(hands('C5~2/E3 F4 G5 E3'), opts);
    f.noteOn(48, 60, 0);
    f.noteOn(64, 60, 0);
    f.noteOn(65, 60, 600);
    f.noteOff(48, 900);
    expect(f.noteOn(67, 60, 1200)).toEqual({ kind: 'step', index: 2 });
  });
  it('can be played on every kind of keyboard, down to a few computer keys', () => {
    const all = [...Object.values(QUEST_TASKS), ...SONGBOOK.map((s) => s.task)].flatMap((t) => t.phrases);
    for (const [low, high] of [[21, 108], [36, 84], [48, 72], [60, 76]] as const) for (const p of all) {
      const fit = fitToKeys(p, low, high);
      expect(fit.flatMap((s) => s.notes).every((n) => n >= low && n <= high)).toBe(true);
      const f = new PhraseFollower(fit, { ...opts, anyOctave: high - low < 32, hasPedal: false });
      const v = { soft: 20, medium: 64, loud: 110 };
      for (const s of fit) for (const n of new Set(s.notes)) f.noteOn(n, s.touch ? v[s.touch] : 64, 0);
      expect(f.done).toBe(true);
    }
  });
  it('can hold both hands for the same time', () => {
    expect(hands('G1=C1:2 C5~2/E3')).toMatchObject([{ notes: [55, 60], beats: 2, low: 2, hand: 'both', fingers: '1', lowFinger: '1' }, { notes: [48, 64], beats: 1, low: 2 }]);
  });
  it('writes signs that are always new, and always two whole bars inside five fingers', () => {
    const seen = new Set<string>();
    for (let n = 0; n < 300; n++) {
      const signs = freshSigns();
      seen.add(JSON.stringify(signs));
      expect(signs.length).toBe(3);
      signs.forEach((p, i) => {
        expect(p.reduce((t, s) => t + s.beats, 0)).toBe(8);
        const low = i === 2 ? 48 : 60;
        for (const s of p) expect(s.notes[0]! >= low && s.notes[0]! <= low + 7).toBe(true);
      });
    }
    expect(seen.size).toBeGreaterThan(250);
  });
  it('keeps whole bars, so the bar lines fall where they should', () => {
    for (const t of [...Object.values(QUEST_TASKS), ...SONGBOOK.map((s) => s.task)]) for (const p of t.phrases) if (p.some((s) => s.hand) && p.length > 4) {
      const bar = t.meter ?? 4;
      let at = 0;
      for (const s of p) {
        expect(Math.floor(at / bar), t.title).toBe(Math.floor((at + s.beats - 0.01) / bar));
        if (s.low) expect((at % bar) + s.low, t.title).toBeLessThanOrEqual(bar);
        at += s.beats;
      }
      expect(at % bar, t.title).toBe(0);
    }
  });
  it('draws the staff each hand needs', () => {
    const right = drawStaff(hands('C1 D2 E3 F4'), 0, 'x');
    const left = drawStaff(hands('L C5 D4 E3 F2'), 0, 'x');
    const both = drawStaff(hands('C1 D2 E3 F4 L C5 D4 E3 F2'), 0, 'x');
    expect([right, left, both].map((s) => [count(s, '&#119070;'), count(s, '&#119074;')])).toEqual([[1, 0], [0, 1], [1, 1]]);
    expect(count(both, 'class="rest"')).toBe(2);
    expect(drawKeys(48, 72, [48], new Set(), new Set([48]))).toContain('wanted left');
    const pressed = drawKeys(48, 72, [], new Set([48, 50]), new Set(), new Set([48]));
    expect(pressed.match(/held right/g)).toHaveLength(1);
    expect(pressed.match(/held/g)).toHaveLength(2);
  });
  it('come into encounters only once they were learned, and then count for more', () => {
    const skills = newSkills();
    for (let turn = 0; turn < 12; turn++) {
      expect(battleTask('melody', turn, skills, {}).phrases.flat().some((s) => s.hand)).toBe(false);
      battleTask('steady', turn, skills, { left: true });
    }
    const known = Array.from({ length: 16 }, (_, t) => battleTask('melody', t, skills, { turns: true, under: true }));
    expect(known.some((t) => t.phrases.flat().some((s) => s.hand === 'both'))).toBe(true);
    const f = startFight(FOES.tangle!, newRpg());
    expect(calmOf('melody', 0.5, f, skills, newRpg(), true)).toBeGreaterThan(calmOf('melody', 0.5, f, skills, newRpg()));
  });
});
