import { describe, expect, it } from 'vitest';
import { battleTask, QUEST_TASKS, SONGBOOK, tune } from '../src/content/tasks';
import { MOVES, type MoveId } from '../src/core/battle';
import { fitToKeys, PhraseFollower, type Step } from '../src/core/phrase';
import { steadiness, TapTempo } from '../src/core/pulse';
import { newSave, parseSave } from '../src/core/save';
import { EaseMeter, grow, newSkills } from '../src/core/skills';
import { calibrateTouch, DEFAULT_TOUCH } from '../src/core/touch';
import { staffStep } from '../src/ui/notation';
import { PROFILES } from '../src/midi/profiles';

const songs = { clair: true, saints: true, row: true, smooth: true, short: true };
const ALL = [
  ...Object.values(QUEST_TASKS), ...SONGBOOK.map((x) => x.task),
  ...(Object.keys(MOVES) as MoveId[]).flatMap((m) => Array.from({ length: 12 }, (_, i) => [0, 1].map((v) => battleTask(m, i, { ...newSkills(), Reading: v, Pulse: v, Ear: v }, songs))).flat()),
];
const opts = { touch: DEFAULT_TOUCH, anyOctave: false, hasPedal: true };
const one = (n: number, more: Partial<Step> = {}): Step => ({ notes: [n], beats: 1, ...more });

describe('following a phrase', () => {
  it('waits for the right note and never moves back', () => {
    const f = new PhraseFollower([one(60), one(62)], opts);
    expect(f.noteOn(60, 60, 0)).toEqual({ kind: 'step', index: 0 });
    expect(f.noteOn(65, 60, 1)).toEqual({ kind: 'stray', note: 65 });
    expect(f.index).toBe(1);
    expect(f.noteOn(62, 60, 2)).toEqual({ kind: 'done' });
    expect(f.noteOn(62, 60, 3)).toBeNull();
  });
  it('needs every note of a chord held together', () => {
    const f = new PhraseFollower([{ notes: [60, 64, 67], beats: 4 }], opts);
    f.noteOn(60, 60, 0);
    f.noteOff(60);
    f.noteOn(64, 60, 1);
    expect(f.noteOn(67, 60, 2)).toEqual({ kind: 'partial' });
    expect(f.noteOn(60, 60, 3)).toEqual({ kind: 'done' });
  });
  it('repeats a note played with the wrong touch', () => {
    const f = new PhraseFollower([one(60, { touch: 'soft' })], opts);
    expect(f.noteOn(60, 110, 0)).toEqual({ kind: 'touch', got: 'loud', want: 'soft' });
    expect(f.noteOn(60, 40, 1)).toEqual({ kind: 'done' });
  });
  it('finishes a pedal step on the press after the chord, or skips it without a pedal', () => {
    const f = new PhraseFollower([one(60, { pedal: true })], opts);
    expect(f.pedalDown()).toBeNull();
    expect(f.noteOn(60, 60, 0)).toEqual({ kind: 'needPedal' });
    expect(f.pedalDown()).toEqual({ kind: 'done' });
    const g = new PhraseFollower([one(60, { pedal: true })], { ...opts, hasPedal: false });
    expect(g.noteOn(60, 60, 0)).toEqual({ kind: 'done' });
  });
  it('hears whether notes are joined, and lets the music go on when they are not', () => {
    const f = new PhraseFollower(tune('C1 D2 E3 E3 F4', undefined, 'smooth'), opts);
    f.noteOn(60, 60, 0);
    expect(f.noteOn(62, 60, 500)).toMatchObject({ kind: 'step', smooth: true }); // overlapping
    f.noteOff(60, 550);
    f.noteOff(62, 900);
    expect(f.noteOn(64, 60, 1200)).toMatchObject({ kind: 'step', smooth: false }); // a hole
    f.noteOff(64, 1600);
    expect(f.noteOn(64, 60, 1900)).not.toHaveProperty('smooth'); // the same key cannot be joined
    f.noteOff(64, 2300);
    expect(f.noteOn(65, 60, 2350)?.kind).toBe('done'); // a gap nobody hears
    expect(f.joins).toEqual({ good: 2, all: 3 });
  });
  it('hears whether notes are short', () => {
    const f = new PhraseFollower(tune('C1 C1 D2', undefined, 'short'), opts);
    f.noteOn(60, 60, 0);
    expect(f.noteOff(60, 120)).toEqual({ kind: 'short', ok: true });
    f.noteOn(60, 60, 500);
    expect(f.noteOff(60, 1200)).toEqual({ kind: 'short', ok: false });
    expect(f.joins).toEqual({ good: 1, all: 2 });
  });
  it('accepts any octave when asked', () => {
    const f = new PhraseFollower([one(60)], { ...opts, anyOctave: true });
    expect(f.noteOn(84, 60, 0)).toEqual({ kind: 'done' });
  });
});

describe('fitting music to a keyboard', () => {
  it('leaves music alone when it fits and moves whole octaves when not', () => {
    expect(fitToKeys([one(60)], 48, 72)[0]!.notes).toEqual([60]);
    expect(fitToKeys([one(60), one(67)], 72, 96).map((s) => s.notes[0])).toEqual([72, 79]);
  });
  it('keeps every piece playable on every controller', () => {
    for (const p of PROFILES)
      for (const e of ALL)
        for (const n of e.phrases.flatMap((ph) => fitToKeys(ph, p.low, p.high)).flatMap((s) => s.notes)) {
          expect(n).toBeGreaterThanOrEqual(p.low);
          expect(n).toBeLessThanOrEqual(p.high);
        }
  });
  it('writes whole bars', () => {
    for (const e of ALL) for (const ph of e.phrases) expect(ph.reduce((s, x) => s + x.beats, 0) % (e.meter ?? 4)).toBe(0);
  });
});

describe('pulse', () => {
  it('gives full marks to slow, even playing', () => {
    expect(steadiness([0, 2000, 4000, 8000, 9000], [1, 1, 2, 0.5, 1])).toBe(1);
  });
  it('scores uneven playing lower and says nothing about very short phrases', () => {
    expect(steadiness([0, 500, 1500, 1800, 3000], [1, 1, 1, 1, 1])!).toBeLessThan(0.6);
    expect(steadiness([0, 500], [1, 1])).toBeNull();
  });
  it('finds a tapped tempo', () => {
    const t = new TapTempo();
    expect(t.tap(0)).toBeNull();
    expect(t.tap(1000)).toBe(60);
    expect(t.tap(9000)).toBeNull();
  });
});

describe('touch, ease and growth', () => {
  it('learns a player touch, and asks again when soft and loud are alike', () => {
    expect(calibrateTouch([30, 34, 32], [90, 94, 92])).toEqual({ softMax: 53, loudMin: 74 });
    expect(calibrateTouch([60], [64])).toBeNull();
  });
  it('never lowers a skill', () => {
    const s = grow(newSkills(), 'Pulse', 0);
    expect(s.Pulse).toBeGreaterThan(0);
    expect(grow(s, 'Pulse', 1).Pulse).toBeGreaterThan(s.Pulse);
  });
  it('judges ease only when the keyboard sends pressure', () => {
    const m = new EaseMeter();
    expect(m.ease).toBeNull();
    m.add(0.25);
    expect(m.ease).toBe(0.75);
  });
});

describe('saves and notation', () => {
  it('survives a damaged save', () => {
    expect(parseSave('{oops')).toEqual(newSave());
    const s = parseSave(JSON.stringify({ profileId: 'piano', skills: { Pulse: 9, Ear: 'x' }, learned: { 'cc:5': 'fader:2', bad: 'fader:1', 'cc:6': 'nope' } }));
    expect(s.profileId).toBe('piano');
    expect(s.skills.Pulse).toBe(1);
    expect(s.skills.Ear).toBe(0);
    expect(s.learned).toEqual({ 'cc:5': 'fader:2' });
  });
  it('places notes on the staff', () => {
    expect([64, 60, 65, 77].map((n) => staffStep(n))).toEqual([0, -2, 1, 8]);
  });
});
