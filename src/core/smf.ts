import type { BeatId } from './beats';
import type { Step } from './phrase';

/** Reads standard MIDI files, and turns one part of them into something a beginner can play. */
export interface Note { start: number; beats: number; note: number }
export interface Part { name: string; notes: Note[] }
export interface MidiFile { title: string; bpm: number; meter: number; parts: Part[] }
export interface OwnSong { id: string; title: string; bpm: number; meter: number; /** For each phrase: [key, beats], where key 0 is a rest. */ phrases: [number, number][][]; beat?: BeatId }

const BLACK = new Set([1, 3, 6, 8, 10]);
const text = (b: Uint8Array) => new TextDecoder('latin1').decode(b).replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();

export function readMidiFile(bytes: Uint8Array): MidiFile {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (p: number) => String.fromCharCode(...bytes.subarray(p, p + 4));
  if (bytes.length < 14 || tag(0) !== 'MThd') throw new Error('This is not a MIDI file.');
  const division = v.getUint16(12);
  if (division & 0x8000 || !division) throw new Error('This MIDI file counts in film time, which the game cannot read.');
  let p = 8 + v.getUint32(4);
  let bpm = 0;
  let meter = 0;
  let title = '';
  const parts: Part[] = [];
  while (p + 8 <= bytes.length) {
    const end = Math.min(bytes.length, p + 8 + v.getUint32(p + 4));
    const isTrack = tag(p) === 'MTrk';
    p += 8;
    if (!isTrack) { p = end; continue; }
    const size = () => {
      let n = 0;
      while (p < end) {
        const b = bytes[p++]!;
        n = n * 128 + (b & 127);
        if (b < 128) break;
      }
      return n;
    };
    let tick = 0;
    let status = 0;
    let name = '';
    const open = new Map<number, Note>();
    const byChannel = new Map<number, Note[]>();
    while (p < end) {
      tick += size();
      if (bytes[p]! >= 128) status = bytes[p++]!;
      if (status === 0xff) {
        const type = bytes[p++]!;
        const n = size();
        if (type === 3) name = text(bytes.subarray(p, p + n));
        if (type === 0x51 && !bpm && n === 3) bpm = 6e7 / ((bytes[p]! << 16) | (bytes[p + 1]! << 8) | bytes[p + 2]!);
        if (type === 0x58 && !meter && n >= 2) meter = (bytes[p]! * 4) / 2 ** bytes[p + 1]!;
        p += n;
        if (type === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) p += size();
      else if (status < 128) break; // damaged: keep what was read
      else {
        const kind = status >> 4;
        const channel = status & 15;
        const a = bytes[p++]!;
        const b = kind === 12 || kind === 13 ? 0 : bytes[p++]!;
        const key = channel * 128 + a;
        const now = tick / division;
        if (kind === 8 || kind === 9) {
          const was = open.get(key);
          if (was) was.beats = Math.max(0.05, now - was.start);
          open.delete(key);
          if (kind === 9 && b > 0 && channel !== 9) {
            const note: Note = { start: now, beats: 1, note: a };
            open.set(key, note);
            byChannel.set(channel, [...(byChannel.get(channel) ?? []), note]);
          }
        }
      }
    }
    title ||= name;
    for (const [channel, notes] of byChannel) if (notes.length > 3) parts.push({ name: `${name || 'Part'}${byChannel.size > 1 ? `, channel ${channel + 1}` : ''}`, notes });
    p = end;
  }
  if (!parts.length) throw new Error('There are no notes in this file.');
  return { title, bpm: Math.round(bpm || 120), meter: meter === 3 || meter === 1.5 ? 3 : meter === 2 ? 2 : 4, parts };
}

/** The bar in which a part begins, counted from 1. */
export const firstBar = (part: Part, meter: number): number => Math.floor(Math.min(...part.notes.map((n) => n.start)) / meter + 1e-6) + 1;

const LENGTHS = [4, 3, 2, 1.5, 1, 0.5];

/**
 * Takes the top line of some bars, on a grid of eighth notes, in phrases of two bars.
 * Music in sixteenths is written twice as long, and `easy` moves it to the key with the fewest black keys.
 */
export function toPhrases(file: MidiFile, part: Part, from: number, bars: number, easy: boolean): Pick<OwnSong, 'bpm' | 'meter' | 'phrases'> {
  const { meter } = file;
  const t0 = (from - 1) * meter;
  const some = part.notes.filter((n) => n.start >= t0 - 0.12 && n.start < t0 + bars * meter - 0.12).map((n) => ({ ...n, start: Math.max(0, n.start - t0) }));
  const wild = some.filter((n) => Math.abs(n.start * 2 - Math.round(n.start * 2)) > 0.3).length;
  const scale = wild > some.length * 0.15 ? 2 : 1;
  // Among notes that begin together, the highest is the tune.
  const line = new Map<number, Note>();
  for (const n of some) {
    const slot = Math.round(n.start * scale * 2);
    const was = line.get(slot);
    if (!was || n.note > was.note) line.set(slot, { ...n, beats: n.beats * scale });
  }
  let notes = [...line].sort((a, b) => a[0] - b[0]);
  if (!notes.length) return { bpm: file.bpm, meter, phrases: [] };
  const blacks = (by: number) => notes.filter(([, n]) => BLACK.has((n.note + by + 120) % 12)).length;
  let by = 0;
  if (easy) for (const t of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) if (blacks(t) < blacks(by)) by = t;
  const mean = notes.reduce((a, [, n]) => a + n.note + by, 0) / notes.length;
  by += 12 * Math.round((69 - mean) / 12);
  const clamp = (n: number) => { while (n < 57) n += 12; while (n > 84) n -= 12; return n; };
  notes = notes.map(([s, n]) => [s, { ...n, note: clamp(n.note + by) }]);

  const long = meter * 2 * 2; // slots in a phrase
  const total = Math.ceil((bars * scale) / 2);
  const phrases: [number, number][][] = [];
  for (let k = 0; k < total; k++) {
    const out: [number, number][] = [];
    /** Fills time up to a slot, in lengths that can be written, and never across a bar line. */
    const fill = (slot: number, to: number, note: number) => {
      let key = note;
      while (slot < to) {
        const room = Math.min(to - slot, meter * 2 - (slot % (meter * 2))) / 2;
        const beats = LENGTHS.find((l) => l <= room)!;
        out.push([key, beats]);
        slot += beats * 2;
        key = 0; // what is left over is silence
      }
    };
    const here = notes.filter(([s]) => s >= k * long && s < (k + 1) * long).map(([s, n]) => [s - k * long, n] as const);
    if (!here.length) continue;
    fill(0, here[0]![0], 0);
    here.forEach(([s, n], i) => {
      const next = here[i + 1]?.[0] ?? long;
      const end = s + Math.max(1, Math.round(n.beats * 2));
      const stop = next - end < 2 ? next : end; // a small gap is only the player's finger
      fill(s, Math.min(stop, next), n.note);
      fill(Math.min(stop, next), next, 0);
    });
    phrases.push(out);
  }
  return { bpm: Math.min(168, Math.max(50, Math.round(file.bpm * scale))), meter, phrases };
}

/** One key as it was really played, in milliseconds. */
export interface Played { ms: number; note: number; long: number }

/**
 * Walks through something played without a beat, one step at a time. The inner clock follows the
 * player halfway at every note, so a wobbly finger evens out and a slow drift is taken along.
 */
function follow(notes: Played[], bpm: number): { steps: number[]; off: number } {
  const beat = 60000 / bpm;
  let clock = notes[0]!.ms;
  let off = 0;
  let count = 0;
  const steps = notes.map((n, i) => {
    if (!i || n.ms - notes[i - 1]!.ms < 60) return 0;
    const step = Math.max(0.5, Math.round(((n.ms - clock) / beat) * 2) / 2);
    const due = clock + step * beat;
    // Halves are allowed, but a tune mostly walks on the beat. One and a half is rarer still.
    off += Math.abs(n.ms - due) / beat + (step === 0.5 ? 0.03 : step % 1 ? 0.07 : 0);
    count++;
    clock = due + (n.ms - due) / 2;
    return step;
  });
  return { steps, off: off / Math.max(1, count) };
}
/** Guesses the speed of something played without a beat: the one that needs the least tidying. */
export function guessBpm(notes: Played[]): number {
  let best = 90;
  let least = Infinity;
  for (let bpm = 56; bpm <= 168; bpm++) {
    const off = follow(notes, bpm).off + 0.05 * Math.abs(Math.log2(bpm / 100));
    if (off < least) [least, best] = [off, bpm];
  }
  // The whole length, divided by its beats, says it more exactly than any single step.
  const beats = follow(notes, best).steps.reduce((x, y) => x + y, 0);
  const exact = (60000 * beats) / (notes.at(-1)!.ms - notes[0]!.ms);
  return Math.abs(exact / best - 1) < 0.08 ? Math.round(exact) : best;
}
/**
 * Tidies what was played: every note moves to the nearest half beat. With a beat to play to, the clock
 * decides. Without one, the clock follows the player.
 * `starts` is the beat of the bar on which the tune begins, from 1.
 */
export function tidy(notes: Played[], bpm: number, o: { steady: boolean; starts: number; meter: number }): MidiFile {
  const beat = 60000 / bpm;
  const list: Note[] = [];
  let at = o.starts - 1;
  const { steps } = follow(notes, bpm);
  notes.forEach((n, i) => {
    const was = notes[i - 1];
    // Fingers that land almost together are one step, and the highest note is the tune.
    const together = was && n.ms - was.ms < 60;
    if (was && !together) at = o.steady ? Math.max(at + 0.5, o.starts - 1 + Math.round(((n.ms - notes[0]!.ms) / beat) * 2) / 2) : at + steps[i]!;
    list.push({ start: at, beats: Math.max(0.5, n.long / beat), note: n.note });
  });
  return { title: 'My tune', bpm, meter: o.meter, parts: [{ name: 'Your playing', notes: list }] };
}

export const ownSteps = (p: [number, number][]): Step[] => p.map(([note, beats]) => ({ notes: note ? [note] : [], beats }));

/** Writes what was played as a MIDI file, for any music program. `ms` is counted from the first event. */
export function writeMidiFile(title: string, events: { ms: number; note: number; velocity: number }[], pedal: { ms: number; down: boolean }[] = []): Uint8Array {
  const PER_BEAT = 480; // at 120 beats a minute, so one tick is 60 / 57.6 ms
  const size = (n: number): number[] => (n < 128 ? [n] : [...size(n >> 7).map((b) => b | 128), n & 127]);
  const name = [...new TextEncoder().encode(title)].slice(0, 100);
  const all = [
    ...events.map((e) => ({ ms: e.ms, bytes: [e.velocity ? 0x90 : 0x80, e.note, e.velocity] })),
    ...pedal.map((e) => ({ ms: e.ms, bytes: [0xb0, 64, e.down ? 127 : 0] })),
  ].sort((a, b) => a.ms - b.ms);
  let at = 0;
  const track = [0, 0xff, 3, ...size(name.length), ...name, 0, 0xff, 0x51, 3, 7, 0xa1, 0x20];
  for (const e of all) {
    const tick = Math.max(at, Math.round((e.ms * PER_BEAT) / 500));
    track.push(...size(tick - at), ...e.bytes);
    at = tick;
  }
  track.push(0, 0xff, 0x2f, 0);
  const four = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, ...four(6), 0, 0, 0, 1, PER_BEAT >> 8, PER_BEAT & 255, 0x4d, 0x54, 0x72, 0x6b, ...four(track.length), ...track]);
}
