import { lowsOf, type Step } from './phrase';
import { touchOf, type TouchRange } from './touch';

/** One key press, in milliseconds from the first beat. `off` is Infinity while the key is down. */
export interface Hit { ms: number; note: number; velocity: number; off: number }
/** `wait`: its time has not come yet. */
export type Mark = 'good' | 'early' | 'late' | 'missed' | 'wait';

export const STANDARDS = {
  gentle: { name: 'Gentle', need: 0.6, width: 1.35, text: '60%, with generous timing' },
  normal: { name: 'Normal', need: 0.75, width: 1, text: '75%, close to the beat' },
  strict: { name: 'Strict', need: 0.88, width: 0.8, text: '88%, right on the beat' },
} as const;
export type StandardId = keyof typeof STANDARDS;

export interface JudgeOptions {
  anyOctave: boolean;
  touch: TouchRange;
  /** When the pedal went down, or null when there is no pedal. */
  pedals: number[] | null;
  /** Wider for a gentle standard. */
  width?: number;
  /** Judges only what is over by now, while the playing goes on. */
  until?: number;
}
export interface Verdict {
  /** Everything together, from 0 to 1. */
  score: number;
  marks: Mark[];
  /** What each step earned, from 0 to 1. Rests earn nothing and cost nothing. */
  credits: (number | null)[];
  missed: number;
  extras: number;
  /** How close to the beat, from 0 to 1, for the notes that were played. */
  timing: number;
  /** Below zero: ahead of the beat. Above: behind it. In milliseconds. */
  lean: number;
  /** Shares from 0 to 1, or null when not asked for. */
  touch: number | null;
  joined: number | null;
  rang: number | null;
  pedal: number | null;
}

const SHORT_MS = 320;
const JOIN_GAP_MS = 120;
const median = (list: number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/** When each step begins, in beats. The last entry is the end. */
export function onsets(steps: Step[]): number[] {
  const out = [0];
  for (const s of steps) out.push(out.at(-1)! + s.beats);
  return out;
}

/**
 * Compares playing with the music, on the beat. A steady delay, from the player or the
 * equipment, is taken out first. Extra notes cost, so pressing everything does not help.
 */
export function judge(steps: Step[], beatMs: number, hits: Hit[], o: JudgeOptions): Verdict {
  const at = onsets(steps).map((b) => b * beatMs);
  const until = o.until ?? Infinity;
  const width = o.width ?? 1;
  const good = Math.min(170, Math.max(110, beatMs * 0.2)) * width;
  const reach = Math.min(480, beatMs * 0.6);
  const same = (want: number, got: number) => want === got || (o.anyOctave && (want - got) % 12 === 0);

  const match = (lag: number) => {
    const wants = steps.flatMap((s, step) => [...new Set(s.notes)].map((note) => ({ step, note, hit: null as Hit | null })));
    let extras = 0;
    for (const h of [...hits].sort((a, b) => a.ms - b.ms)) {
      let best: (typeof wants)[number] | null = null;
      let far = reach;
      for (const w of wants) {
        if (w.hit || !same(w.note, h.note)) continue;
        const d = Math.abs(h.ms - lag - at[w.step]!) + (w.note === h.note ? 0 : 0.5);
        if (d <= far) [best, far] = [w, d];
      }
      if (best) best.hit = h;
      else if (h.ms > -good && h.ms < at.at(-1)! && !steps.some((s, i) => s.torn && h.ms - lag > at[i]! - good && h.ms - lag < at[i + 1]! - good)) extras++;
    }
    return { wants, extras };
  };
  const off = (w: { step: number; hit: Hit | null }) => w.hit!.ms - at[w.step]!;
  const first = match(0).wants.filter((w) => w.hit).map(off);
  const lag = first.length < 3 ? 0 : Math.max(-120, Math.min(120, median(first)));
  const { wants, extras } = match(lag);

  const share = { touch: [0, 0], joined: [0, 0], rang: [0, 0], pedal: [0, 0] };
  const count = (k: keyof typeof share, ok: boolean, cost: number) => {
    share[k][1]!++;
    if (ok) share[k][0]!++;
    return ok ? 1 : cost;
  };
  const marks: Mark[] = [];
  const credits: (number | null)[] = [];
  const drifts: number[] = [];
  steps.forEach((s, i) => {
    if (!s.notes.length) {
      marks.push(at[i]! < until ? 'good' : 'wait');
      return credits.push(null);
    }
    const mine = wants.filter((w) => w.step === i);
    const played = mine.filter((w) => w.hit);
    if (played.length < mine.length) {
      const over = until > at[i]! + lag + reach;
      marks.push(over ? 'missed' : 'wait');
      return credits.push(over ? (played.length / mine.length) * 0.4 : null);
    }
    const ds = played.map((w) => off(w) - lag);
    const worst = ds.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
    drifts.push(worst);
    const ok = Math.abs(worst) <= good;
    marks.push(ok ? 'good' : worst < 0 ? 'early' : 'late');
    let c = ok ? 1 : Math.abs(worst) <= good * 2 ? 0.5 : 0.2;

    if (s.touch) c *= count('touch', touchOf(played.reduce((a, w) => a + w.hit!.velocity, 0) / played.length, o.touch) === s.touch, 0.5);
    const next = steps[i + 1];
    const then = wants.find((w) => w.step === i + 1)?.hit;
    if (s.join === 'smooth' && next?.join === 'smooth' && then && next.notes[0] !== s.notes[0])
      c *= count('joined', Math.max(...played.map((w) => w.hit!.off)) >= then.ms - JOIN_GAP_MS, 0.65);
    if (s.join === 'short' && played.every((w) => w.hit!.off < Infinity || until - w.hit!.ms > SHORT_MS))
      c *= count('joined', played.every((w) => w.hit!.off - w.hit!.ms <= Math.min(SHORT_MS, beatMs * s.beats * 0.7)), 0.65);
    if (s.hand === 'both' && (s.low ?? s.beats) > s.beats) {
      const low = lowsOf(s);
      const hs = played.filter((w) => low.includes(w.note)).map((w) => w.hit!);
      const end = (s.low ?? s.beats) * beatMs * 0.7;
      if (hs.every((h) => h.off < Infinity || until - h.ms > end)) c *= count('rang', hs.every((h) => h.off - h.ms >= end), 0.6);
    }
    if (s.pedal && o.pedals) {
      const from = Math.min(...played.map((w) => w.hit!.ms));
      if (until > at[i + 1]!) c *= count('pedal', o.pedals.some((p) => p > from && p < at[i + 1]! + good), 0.65);
    }
    credits.push(c);
  });

  const asked = steps.filter((s) => s.notes.length).length || 1;
  const sum = credits.reduce<number>((a, c) => a + (c ?? 0), 0);
  const part = ([yes, all]: number[]) => (all ? yes! / all : null);
  return {
    score: Math.max(0, Math.min(1, (sum - 0.4 * extras) / asked)),
    marks, credits, extras,
    missed: marks.filter((m) => m === 'missed').length,
    timing: drifts.length ? Math.max(0, 1 - drifts.reduce((a, d) => a + Math.min(1, Math.abs(d) / (good * 2)), 0) / drifts.length) : 0,
    lean: drifts.length ? drifts.reduce((a, b) => a + b, 0) / drifts.length + (Math.abs(lag) >= 120 ? lag : 0) : 0,
    touch: part(share.touch), joined: part(share.joined), rang: part(share.rang), pedal: part(share.pedal),
  };
}

/** One star for reaching the standard, two for playing it well, three only at full speed. */
export const starsOf = (score: number, atFullSpeed: boolean): number => (score >= 0.95 && atFullSpeed ? 3 : score >= 0.86 ? 2 : 1);

/** The one thing most worth changing, in Kit's words. */
export function advice(v: Verdict): string {
  if (v.missed > v.marks.length * 0.4) return 'Many notes went by. Slower will help, or find the notes once more.';
  if (v.extras > 1 && v.extras >= v.missed) return 'Some extra notes slipped in. Only the ones on the page, and it is there.';
  if (v.touch !== null && v.touch < 0.7) return 'The notes were there, but not the touch. Look for the p and the f.';
  if (v.joined !== null && v.joined < 0.6) return 'Right notes. Now the lengths: joined under the curved line, short with a dot.';
  if (v.rang !== null && v.rang < 0.7) return 'Let the left hand ring on while the right hand plays.';
  if (v.pedal !== null && v.pedal < 0.7) return 'Lift the pedal and press it again just after each new harmony.';
  if (v.missed > 0 && v.missed >= v.marks.filter((m) => m === 'early' || m === 'late').length) return 'A few notes went by. Keep going when one is lost, and catch the next.';
  if (v.lean < -25) return 'You were ahead of the beat. Wait for it. It will come.';
  if (v.lean > 25) return 'You were behind the beat. Look one note ahead.';
  return 'The notes are right. Now let the clicks carry them.';
}
