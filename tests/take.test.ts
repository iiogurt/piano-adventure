import { describe, expect, it } from 'vitest';
import { battleTask, hands, QUEST_TASKS, SONGBOOK, tune } from '../src/content/tasks';
import { harmonise, readChords } from '../src/core/harmony';
import { fitToKeys, lowsOf, type Step } from '../src/core/phrase';
import { parseSave } from '../src/core/save';
import { newSkills } from '../src/core/skills';
import { ownSteps, readMidiFile, toPhrases, writeMidiFile } from '../src/core/smf';
import { advice, judge, onsets, STANDARDS, starsOf, type Hit } from '../src/core/take';
import { DEFAULT_TOUCH } from '../src/core/touch';

const BEAT = 800;
const o = { anyOctave: false, touch: DEFAULT_TOUCH, pedals: null };
/** Plays a phrase, with a chance to spoil each note. */
const played = (steps: Step[], spoil: (h: Hit, i: number) => Hit | null = (h) => h, beat = BEAT): Hit[] => {
  const at = onsets(steps);
  return steps.flatMap((s, i) => s.notes.flatMap((note, k) => {
    const long = k < lowsOf(s).length ? s.low ?? s.beats : s.beats;
    const h = spoil({ ms: at[i]! * beat, note, velocity: s.touch === 'soft' ? 30 : s.touch === 'loud' ? 115 : 70, off: (at[i]! + (s.join === 'short' ? 0.2 : long)) * beat }, i);
    return h ? [h] : [];
  }));
};
const ode = tune('E3 E3 F4 G5 G5 F4 E3 D2');

describe('playing in time', () => {
  it('gives every piece in the game full marks when it is played as written', () => {
    for (const t of [...SONGBOOK.map((s) => s.task), ...Object.values(QUEST_TASKS)]) {
      if (t.kind === 'breathe' || t.kind === 'guide') continue;
      const steps = t.phrases.flat();
      const pedals = onsets(steps).map((b, i) => (steps[i]?.pedal ? b * BEAT + 300 : -1)).filter((x) => x >= 0);
      const v = judge(steps, BEAT, played(steps), { ...o, pedals });
      expect(v.score, t.title).toBe(1);
      expect(v.extras).toBe(0);
    }
  });
  it('asks nothing inside a hole in the page, but wants you back on time', () => {
    const p = tune('C1 E3 x:2 G5:2 E3 C1');
    const clean = played(p);
    const inside = { ms: 2.5 * BEAT, note: 61, velocity: 60, off: 2.6 * BEAT };
    expect(judge(p, BEAT, [...clean, inside], o)).toMatchObject({ score: 1, extras: 0 });
    const after = { ...inside, ms: 5.5 * BEAT, off: 5.6 * BEAT };
    expect(judge(p, BEAT, [...clean, after], o).score).toBeLessThan(1);
    expect(judge(p, BEAT, played(p, (h, i) => (i > 1 ? { ...h, ms: h.ms - BEAT, off: h.off - BEAT } : h)), o).score).toBeLessThan(0.75);
  });
  it('reads chords, pedals and holes', () => {
    expect(tune('CEG135:4p x:3 Eb3')).toEqual([{ notes: [60, 64, 67], fingers: '1 3 5', beats: 4, pedal: true }, { notes: [], beats: 3, torn: true }, { notes: [63], fingers: '3', beats: 1 }]);
  });
  it('can be passed on every kind of keyboard, however short', () => {
    for (const [low, high] of [[21, 108], [36, 96], [36, 84], [48, 72], [60, 76]] as const) for (const t of [...SONGBOOK.map((s) => s.task), ...Object.values(QUEST_TASKS)]) {
      if (t.kind === 'breathe' || t.kind === 'guide') continue;
      for (const p of t.phrases) {
        const fit = fitToKeys(p, low, high);
        // One finger can press a key once, even when both hands want it.
        const once = fit.map((s) => ({ ...s, notes: [...new Set(s.notes)] }));
        const v = judge(fit, BEAT, played(once), { ...o, anyOctave: high - low < 32 });
        expect(v.score, `${t.title} on ${low} to ${high}`).toBeGreaterThan(0.9);
      }
    }
  });
  it('forgives small wobbles and a steady delay', () => {
    expect(judge(ode, BEAT, played(ode, (h, i) => ({ ...h, ms: h.ms + (i % 2 ? 70 : -70) })), o).score).toBe(1);
    expect(judge(ode, BEAT, played(ode, (h) => ({ ...h, ms: h.ms + 110 })), o).score).toBe(1);
  });
  it('does not pass the right notes without a beat', () => {
    // the old way: searching for each note, at any time
    let ms = 0;
    const v = judge(ode, BEAT, played(ode, (h, i) => ({ ...h, ms: (ms += [300, 1500, 500, 2100, 400, 1700, 300, 900][i]!) })), o);
    expect(v.score).toBeLessThan(STANDARDS.gentle.need);
  });
  it('does not pass trying every key', () => {
    const all = Array.from({ length: 64 }, (_, i): Hit => ({ ms: i * 100, note: 60 + (i % 8), velocity: 70, off: i * 100 + 80 }));
    expect(judge(ode, BEAT, all, o).score).toBeLessThan(0.3);
    const wrongFirst = played(ode).flatMap((h) => [{ ...h, ms: h.ms - 200, note: h.note + 1 }, h]);
    expect(judge(ode, BEAT, wrongFirst, o).score).toBeLessThan(STANDARDS.normal.need);
  });
  it('allows one or two slips, and not silence', () => {
    const slip = judge(ode, BEAT, played(ode, (h, i) => (i === 3 ? null : h)), o);
    expect(slip.marks[3]).toBe('missed');
    expect(slip.score).toBeGreaterThan(STANDARDS.normal.need);
    expect(judge(ode, BEAT, [], o).score).toBe(0);
  });
  it('names early and late notes, and says what to change', () => {
    const v = judge(ode, BEAT, played(ode, (h, i) => ({ ...h, ms: h.ms + (i === 2 ? -260 : i === 5 ? 260 : 0) })), o);
    expect([v.marks[2], v.marks[5]]).toEqual(['early', 'late']);
    expect(advice(judge(ode, BEAT, played(ode, (h, i) => (i % 2 ? null : h)), o))).toMatch(/Slower/);
  });
  it('waits with its verdict until a note is over', () => {
    expect(judge(ode, BEAT, [], { ...o, until: 1000 }).marks.slice(0, 3)).toEqual(['missed', 'wait', 'wait']);
  });
  it('hears touch, joined and short notes, ringing low notes and the pedal', () => {
    const soft = tune('F4 F4 G5 F4', 'soft');
    expect(judge(soft, BEAT, played(soft, (h) => ({ ...h, velocity: 110 })), o)).toMatchObject({ touch: 0, score: 0.5 });
    const smooth = tune('C1 D2 E3 F4', undefined, 'smooth');
    expect(judge(smooth, BEAT, played(smooth, (h) => ({ ...h, off: h.ms + 300 })), o).joined).toBe(0);
    const short = tune('C1 C1 G5 G5', undefined, 'short');
    expect(judge(short, BEAT, played(short, (h) => ({ ...h, off: h.ms + 700 })), o).joined).toBe(0);
    const both = hands('C5/E3 F4 G5:2');
    expect(judge(both, BEAT, played(both, (h) => ({ ...h, off: h.ms + 400 })), o).rang).toBe(0);
    const chord = SONGBOOK.find((s) => s.id === 'tide')!.task.phrases[0]!;
    expect(judge(chord, BEAT, played(chord), { ...o, pedals: [] }).pedal).toBe(0);
    expect(judge(chord, BEAT, played(chord), o).pedal).toBeNull();
  });
  it('is stricter when asked, and keeps the third star for full speed', () => {
    const loose = played(ode, (h, i) => ({ ...h, ms: h.ms + (i % 2 ? 150 : -150) }));
    expect(judge(ode, BEAT, loose, { ...o, width: STANDARDS.gentle.width }).score).toBeGreaterThan(judge(ode, BEAT, loose, { ...o, width: STANDARDS.strict.width }).score);
    expect([starsOf(0.76, true), starsOf(0.9, true), starsOf(1, false), starsOf(1, true)]).toEqual([1, 2, 2, 3]);
  });
});

describe('songs', () => {
  it('has a chord for every written bar', () => {
    for (const { task: t } of SONGBOOK) if (t.kind !== 'free') t.chords?.forEach((c, i) => expect(readChords(c).length, t.title).toBe(t.phrases[i]!.reduce((a, s) => a + s.beats, 0) / (t.meter ?? 4)));
  });
  it('finds plain chords for a tune', () => {
    expect(harmonise(tune('C1 E3 G5 E3 G5 B4 D2 G5'), 4)).toEqual([{ root: 0, minor: false }, { root: 7, minor: false }]);
  });
  it('takes mastered songs along into encounters, one phrase at a time', () => {
    const song = SONGBOOK.find((s) => s.id === 'king')!.task;
    const t = battleTask('melody', 3, newSkills(), { songs: [song] });
    expect(t).toMatchObject({ title: song.title, phrases: [song.phrases[1]], chords: [song.chords![1]] });
  });
});

/** Writes a small MIDI file: delta, key, length in ticks of 96. */
const file = (notes: [number, number, number][], extra: number[] = []): Uint8Array => {
  const size = (n: number) => (n > 127 ? [(n >> 7) | 128, n & 127] : [n]);
  const body = [0, 0xff, 3, 4, 76, 101, 97, 100, 0, 0xff, 0x51, 3, 7, 161, 32, ...extra, ...notes.flatMap(([d, k, l]) => [...size(d), 0x90, k, 80, ...size(l), k, 0]), 0, 0xff, 0x2f, 0];
  return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 77, 84, 114, 107, 0, 0, body.length >> 8, body.length & 255, ...body]);
};

describe('own songs', () => {
  it('reads a file with running status and writes it as phrases', () => {
    const f = readMidiFile(file([[0, 60, 96], [0, 62, 96], [0, 64, 48], [0, 65, 48], [0, 67, 96], [0, 67, 192], [96, 60, 96]]));
    expect(f).toMatchObject({ bpm: 120, meter: 4, parts: [{ name: 'Lead' }] });
    const s = toPhrases(f, f.parts[0]!, 1, 4, true);
    expect(s.phrases[0]).toEqual([[60, 1], [62, 1], [64, 0.5], [65, 0.5], [67, 1], [67, 2], [0, 1], [60, 1]].map(([n, b]) => [n! && n! + (s.phrases[0]![0]![0] - 60), b]));
  });
  it('fills whole bars, and moves hard keys to easy ones', () => {
    const f = readMidiFile(file([61, 63, 65, 66, 68, 70, 72, 73].map((k): [number, number, number] => [0, k, 96])));
    const s = toPhrases(f, f.parts[0]!, 1, 4, true);
    for (const p of s.phrases) expect(p.reduce((a, [, b]) => a + b, 0) % 4).toBe(0);
    expect(s.phrases.flat().every(([n]) => !n || ![1, 3, 6, 8, 10].includes(n % 12))).toBe(true);
    expect(ownSteps(s.phrases[0]!).every((x) => x.beats >= 0.5)).toBe(true);
  });
  it('writes fast music twice as long, so it stays readable', () => {
    const f = readMidiFile(file(Array.from({ length: 16 }, (_, i): [number, number, number] => [0, 69 + (i % 3), 24])));
    const s = toPhrases(f, f.parts[0]!, 1, 4, false);
    expect(s.phrases[0]!.every(([, b]) => b === 0.5)).toBe(true);
    expect(s.bpm).toBe(168);
  });
  it('explains what is wrong with other files', () => {
    expect(() => readMidiFile(new Uint8Array([1, 2, 3]))).toThrow(/not a MIDI file/);
    expect(() => readMidiFile(file([]))).toThrow(/no notes/);
  });
  it('keeps good songs in a save, and drops damaged ones', () => {
    const good = { id: 'own-1', title: 'Mine', bpm: 120, meter: 4, phrases: [[[60, 1], [0, 3]]] };
    const s = parseSave(JSON.stringify({ version: 1, own: [good, { ...good, phrases: [[[60, -1]]] }, 7], stars: { king: 9 }, standard: 'toString' }));
    expect(s.own).toEqual([good]);
    expect(s.stars).toEqual({ king: 3 });
    expect(s.standard).toBe('normal');
  });
});

describe('keeping a take', () => {
  it('writes a file that music programs, and this game, can read', () => {
    const keys = [60, 64, 67, 72];
    const f = readMidiFile(writeMidiFile('My take', keys.flatMap((note, i) => [{ ms: i * 20000, note, velocity: 80 }, { ms: i * 20000 + 500, note, velocity: 0 }]), [{ ms: 250, down: true }, { ms: 750, down: false }]));
    expect(f).toMatchObject({ title: 'My take', bpm: 120 });
    expect(f.parts[0]!.notes).toEqual(keys.map((note, i) => ({ start: i * 40, beats: 1, note })));
  });
});
