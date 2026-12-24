import type { Skill } from './skills';
import type { Step } from './phrase';

/**
 * Kit's five minutes: one warm-up, one weak spot, one song you love.
 * Nothing here can be lost. Fires show the days that were, never the ones that were not.
 */
export interface Spot {
  /** The shape of the phrase, so the same place is found again. */
  key: string;
  title: string;
  bpm: number;
  meter: number;
  skills: Skill[];
  steps: Step[];
  /** How stubborn it is: first takes that slipped, less the ones that held. */
  slips: number;
  /** When it last slipped or held, as a day. */
  day: string;
}
export interface Daily {
  /** The last day with Kit, and how many of the three parts are done on it. */
  day: string;
  done: number;
  /** Days on which something was played, in order. */
  fires: string[];
  spots: Spot[];
}
export const newDaily = (): Daily => ({ day: '', done: 0, fires: [], spots: [] });
export const PARTS = 3;
/** So many fires earn the ember. */
export const EMBER = 7;
const KEEP = 12;
export const WARM_UP = 'Warm-up';
const MOST = 6;

/** The day where the player is, not in Greenwich. */
export const dayOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const number = (day: string): number => Math.round(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8))) / 864e5);
export const daysBetween = (a: string, b: string): number => number(b) - number(a);
export const doneToday = (d: Daily, today: string): number => (d.day === today ? d.done : 0);

/** Lights the fire of a day. Returns whether it is a new one. */
export function light(d: Daily, today: string): boolean {
  if (d.fires.includes(today)) return false;
  d.fires = [...d.fires, today].sort().slice(-1000);
  return true;
}
/** The last four weeks, oldest first, each week beginning on Monday. A day still to come is null. */
export function calendar(d: Daily, today: string): (boolean | null)[] {
  const weekday = (number(today) + 3) % 7; // the first of January 1970 was a Thursday
  const lit = new Set(d.fires.map(number));
  return Array.from({ length: 28 }, (_, i) => {
    const day = number(today) - weekday - 21 + i;
    return day > number(today) ? null : lit.has(day);
  });
}

/** The same phrase has the same shape in every octave, so a smaller keyboard finds it too. */
export function shapeOf(steps: Step[]): string {
  const low = Math.min(...steps.flatMap((s) => s.notes));
  return steps.map((s) => `${s.notes.map((n) => n - low).join('+')}:${s.beats}`).join(' ');
}
/** Remembers the first take of a phrase: a slip makes the place more stubborn, and a clean one less. */
export function remember(d: Daily, spot: Omit<Spot, 'slips' | 'day'>, passed: boolean, today: string): void {
  const old = d.spots.find((s) => s.key === spot.key);
  if (passed && !old) return;
  const slips = Math.min(MOST, (old?.slips ?? 0) + (passed ? -1 : 1));
  const rest = d.spots.filter((s) => s !== old);
  if (slips > 0) rest.push({ ...spot, title: old?.title ?? spot.title, slips, day: today });
  // When there are too many, the easiest ones go first, and then the oldest.
  d.spots = rest.sort((a, b) => b.slips - a.slips || (a.day < b.day ? 1 : -1)).slice(0, KEEP);
}
/** The most stubborn one that has rested longest. A warm-up that slipped today may rest until tomorrow. */
export const stubborn = (d: Daily, today: string): Spot | undefined => [...d.spots].filter((s) => s.day !== today || s.title !== WARM_UP).sort((a, b) => b.slips - a.slips || (a.day < b.day ? -1 : 1))[0];

const WARM = {
  right: ['C1 D2 E3 F4 G5 F4 E3 D2 C1:4', 'C1 E3 D2 F4 E3 G5 F4 D2 C1:4', 'G5 F4 E3 D2 C1 D2 E3 F4 G5:4', 'C1 D2 C1 D2 E3 F4 E3 F4 G5:4', 'E3 C1 F4 D2 G5 E3 F4 D2 C1:4', 'C1 G5 F4 G5 E3 G5 D2 G5 C1:4', 'E3 F4 G5 E3 D2 E3 F4 D2 C1:4'],
  left: ['L C5 D4 E3 F2 G1 F2 E3 D4 C5:4', 'L G1 E3 F2 D4 E3 C5 D4 F2 C5:4', 'L C5 G1 D4 G1 E3 G1 F2 G1 C5:4', 'L G1 F2 E3 D4 C5 D4 E3 F2 G1:4', 'L C5 E3 D4 F2 E3 G1 F2 D4 C5:4'],
  both: ['G1=C1 F2=D2 E3=E3 D4=F4 C5=G5:4', 'C5=G5 D4=F4 E3=E3 F2=D2 G1=C1:4', 'G1=C1 E3=E3 F2=D2 D4=F4 C5=G5:4', 'E3=E3 D4=F4 C5=G5 E3=E3 F2=D2:2 G1=C1:2'],
};
/** Another small pattern for every day. The hands take turns once both have been met. */
export function warmUp(today: string, left: boolean, both: boolean): { text: string; hands: 'right' | 'left' | 'both' } {
  const n = number(today);
  const ways = (['right', ...(left ? ['left'] : []), ...(both ? ['both'] : [])] as ('right' | 'left' | 'both')[]);
  const hands = ways[n % ways.length]!;
  const list = WARM[hands];
  return { hands, text: list[Math.floor(n / ways.length) % list.length]! };
}

const DAY = /^\d{4}-\d\d-\d\d$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const beats = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= 16;
function parseStep(v: unknown): Step | null {
  if (!isObj(v) || !Array.isArray(v.notes) || v.notes.length > 10 || !v.notes.every((n) => whole(n, 0, 127)) || !beats(v.beats)) return null;
  const s: Step = { notes: v.notes as number[], beats: v.beats };
  if (typeof v.fingers === 'string') s.fingers = v.fingers.slice(0, 12);
  if (typeof v.lowFinger === 'string') s.lowFinger = v.lowFinger.slice(0, 12);
  if (v.touch === 'soft' || v.touch === 'loud' || v.touch === 'medium') s.touch = v.touch as Step['touch'];
  if (v.join === 'smooth' || v.join === 'short') s.join = v.join;
  if (v.hand === 'left' || v.hand === 'right' || (v.hand === 'both' && s.notes.length > 1)) s.hand = v.hand;
  if (beats(v.low)) s.low = v.low;
  if (whole(v.lows, 1, Math.max(1, s.notes.length - 1))) s.lows = v.lows;
  if (v.torn === true) s.torn = true;
  if (v.pedal === true) s.pedal = true;
  return s;
}
/** Reads what was saved, and leaves out whatever is damaged. */
export function parseDaily(raw: unknown, skills: readonly Skill[]): Daily {
  const d = newDaily();
  if (!isObj(raw)) return d;
  const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v);
  if (isDay(raw.day)) {
    d.day = raw.day;
    d.done = whole(raw.done, 0, PARTS) ? raw.done : 0;
  }
  if (Array.isArray(raw.fires)) d.fires = [...new Set(raw.fires.filter(isDay))].sort().slice(-1000);
  if (Array.isArray(raw.spots)) d.spots = raw.spots.slice(0, KEEP).flatMap((s): Spot[] => {
    if (!isObj(s) || typeof s.key !== 'string' || s.key.length > 4000 || typeof s.title !== 'string' || !Array.isArray(s.steps) || !isDay(s.day) || !whole(s.slips, 1, MOST)) return [];
    const steps = s.steps.slice(0, 64).map(parseStep);
    if (steps.includes(null) || !steps.some((x) => x!.notes.length)) return [];
    return [{ key: s.key, title: s.title.slice(0, 100), bpm: typeof s.bpm === 'number' && s.bpm >= 30 && s.bpm <= 220 ? s.bpm : 66, meter: whole(s.meter, 2, 4) ? s.meter : 4, skills: Array.isArray(s.skills) ? skills.filter((k) => (s.skills as unknown[]).includes(k)) : ['Reading'], steps: steps as Step[], slips: s.slips, day: s.day }];
  });
  return d;
}
