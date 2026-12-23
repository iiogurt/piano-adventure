import { touchOf, type Touch, type TouchRange } from './touch';

export interface Step {
  /** Empty for a rest. */
  notes: number[];
  beats: number;
  fingers?: string;
  touch?: Touch;
  /** Smooth: hold on until the next note sounds. Short: let go at once. */
  join?: 'smooth' | 'short';
  /** Which hand plays. `both`: the first note (or the first `lows` notes) belongs to the left, the rest to the right. */
  hand?: 'left' | 'right' | 'both';
  /** With both hands: how many beats the left note rings on under the right hand, and its finger. */
  low?: number;
  lowFinger?: string;
  /** How many notes the left hand holds under the right one, 1 when not given. */
  lows?: number;
  /** A hole in the page. Written like a rest: the beat goes on, and what is played inside it costs nothing. */
  torn?: boolean;
  /** Finish the step by pressing the pedal after the notes sound. */
  pedal?: boolean;
}

export type Heard =
  | { kind: 'stray'; note: number }
  | { kind: 'partial' }
  | { kind: 'touch'; got: Touch; want: Touch }
  | { kind: 'needPedal' }
  /** `smooth` tells whether this note grew out of the one before, when that was asked. `rang`: whether the low note was still held. */
  | { kind: 'step'; index: number; smooth?: boolean; rang?: boolean }
  | { kind: 'done' }
  | { kind: 'short'; ok: boolean };

/** The notes of the left hand, when both hands play. */
export const lowsOf = (s: Step): number[] => (s.hand === 'both' ? s.notes.slice(0, s.lows ?? 1) : []);

/** A gap this small still sounds joined. */
const JOINED_MS = 90;
const SHORT_MS = 320;

/** Follows a phrase at the player's pace. A wrong note never moves them back. */
export class PhraseFollower {
  index = 0;
  strays = 0;
  readonly onsets: number[] = [];
  /** How often notes were joined, or kept short, as asked. It teaches and never blocks the way. */
  readonly joins = { good: 0, all: 0 };
  private last: { step: Step; down: Set<number>; at: number; off: number } | null = null;
  private pressed = new Set<number>();
  private held = new Map<number, number>();
  private waitingForPedal = false;
  /** Every key that is down, and the low notes that should ring on for some beats. */
  private keys = new Set<number>();
  private under: { notes: number[]; beats: number } | null = null;

  constructor(
    readonly steps: Step[],
    private opts: { touch: TouchRange; anyOctave: boolean; hasPedal: boolean },
  ) {
    this.skipRests();
  }
  private skipRests(): void {
    while (this.steps[this.index]?.notes.length === 0) this.index++;
  }

  get current(): Step | undefined {
    return this.steps[this.index];
  }
  get done(): boolean {
    return this.index >= this.steps.length;
  }

  noteOn(note: number, velocity: number, ms: number): Heard | null {
    this.keys.add(note);
    const step = this.current;
    if (!step) return null;
    const target = this.match(step, note);
    if (target === undefined) {
      this.strays++;
      return { kind: 'stray', note };
    }
    if (this.waitingForPedal) return { kind: 'needPedal' };
    this.pressed.add(note);
    this.held.set(target, velocity);
    if (!step.notes.every((n) => this.held.has(n))) return { kind: 'partial' };

    if (step.touch) {
      const mean = step.notes.reduce((s, n) => s + this.held.get(n)!, 0) / step.notes.length;
      const got = touchOf(mean, this.opts.touch);
      if (got !== step.touch) {
        this.held.clear();
        this.pressed.clear();
        return { kind: 'touch', got, want: step.touch };
      }
    }
    this.onsets.push(ms);
    if (step.pedal && this.opts.hasPedal) {
      this.waitingForPedal = true;
      return { kind: 'needPedal' };
    }
    const smooth = this.joined(step, ms);
    const rang = this.ringing(step);
    this.last = { step, down: new Set(this.pressed), at: ms, off: Infinity };
    this.pressed.clear();
    const heard = this.advance();
    return heard.kind === 'step' ? { ...heard, ...(smooth !== undefined && { smooth }), ...(rang !== undefined && { rang }) } : heard;
  }
  /** Follows a low note that rings under the right hand. */
  private ringing(step: Step): boolean | undefined {
    const was = this.under;
    if (step.hand === 'both') {
      const notes = lowsOf(step).flatMap((low) => [...this.pressed].filter((n) => n === low || (this.opts.anyOctave && (n - low) % 12 === 0)).sort((a, b) => a - b).slice(0, 1));
      this.under = notes.length ? { notes, beats: (step.low ?? step.beats) - step.beats } : null;
      return undefined;
    }
    if (!was || was.beats <= 0 || step.hand === 'left') return undefined;
    was.beats -= step.beats;
    const ok = was.notes.every((n) => this.keys.has(n));
    this.joins.all++;
    if (ok) this.joins.good++;
    return ok;
  }
  private joined(step: Step, ms: number): boolean | undefined {
    const { last } = this;
    if (step.join !== 'smooth' || last?.step.join !== 'smooth' || last.step.notes[0] === step.notes[0]) return undefined;
    const ok = last.down.size > 0 || ms - last.off <= JOINED_MS;
    this.joins.all++;
    if (ok) this.joins.good++;
    return ok;
  }

  noteOff(note: number, ms = 0): Heard | null {
    this.pressed.delete(note);
    this.keys.delete(note);
    const { last } = this;
    let heard: Heard | null = null;
    if (last?.down.delete(note) && !last.down.size) {
      last.off = ms;
      if (last.step.join === 'short') {
        const ok = ms - last.at <= SHORT_MS;
        this.joins.all++;
        if (ok) this.joins.good++;
        heard = { kind: 'short', ok };
      }
    }
    const step = this.current;
    const target = step && this.match(step, note);
    if (target !== undefined && !this.waitingForPedal) this.held.delete(target);
    return heard;
  }

  pedalDown(): Heard | null {
    return this.waitingForPedal ? this.advance() : null;
  }

  private match(step: Step, note: number): number | undefined {
    if (step.notes.includes(note)) return note;
    // The same letter can be wanted twice, once for each hand. Then the one still missing is meant.
    const same = this.opts.anyOctave ? step.notes.filter((n) => (n - note) % 12 === 0) : [];
    return same.find((n) => !this.held.has(n)) ?? same[0];
  }

  private advance(): Heard {
    this.held.clear();
    this.waitingForPedal = false;
    const index = this.index++;
    this.skipRests();
    return this.done ? { kind: 'done' } : { kind: 'step', index };
  }
}

/** Moves a phrase by whole octaves until it fits. Too wide to fit: folds the notes outside. */
export function fitToKeys(steps: Step[], low: number, high: number): Step[] {
  const all = steps.flatMap((s) => s.notes);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const shift = [0, -12, 12, -24, 24, -36, 36].find((o) => min + o >= low && max + o <= high);
  const move = (n: number) => {
    if (shift !== undefined) return n + shift;
    while (n < low) n += 12;
    while (n > high) n -= 12;
    return n;
  };
  return steps.map((s) => ({ ...s, notes: s.notes.map(move) }));
}
