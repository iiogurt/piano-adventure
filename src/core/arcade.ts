/** The rules of the three stalls at the music fair. No screen, no sound. */
export type GameId = 'lantern' | 'duel' | 'drum';
export type LevelNo = 1 | 2 | 3;
export type Random = () => number;

/** From here on a round wins its ribbon. The same share as everywhere else in the game. */
export const PASS = 0.75;

export const GAMES: Record<GameId, { title: string; levels: { name: string; text: string }[] }> = {
  lantern: { title: 'Lantern Catch', levels: [{ name: 'Five lanterns', text: 'C to G' }, { name: 'The whole string', text: 'C to the next C' }, { name: 'Low water', text: 'the bass staff' }] },
  duel: { title: 'Echo Duel', levels: [{ name: 'Three notes', text: 'C, D and E' }, { name: 'Five notes', text: 'C to G' }, { name: 'Eight notes', text: 'C to the next C' }] },
  drum: { title: 'Mill Drummer', levels: [{ name: 'Walking', text: 'one drum' }, { name: 'Skipping', text: 'two hits in one beat' }, { name: 'Two drums', text: 'both hands' }] },
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];
const scale = (root: number, n: number) => MAJOR.slice(0, n).map((s) => root + s);
export const POOL: Record<'lantern' | 'duel', [number[], number[], number[]]> = {
  lantern: [scale(60, 5), scale(60, 8), scale(48, 8)],
  duel: [scale(60, 3), scale(60, 5), scale(60, 8)],
};

/** Mostly steps, sometimes a small jump, never the same note twice in a row. It begins and ends at home. */
export function wander(pool: number[], n: number, random: Random = Math.random): number[] {
  const out = [0];
  while (out.length < n) {
    const at = out.at(-1)!;
    const far = random() < 0.62 ? 1 : random() < 0.75 ? 2 : 3;
    const way = random() < 0.5 ? -1 : 1;
    const to = [at + way * far, at - way * far, at + way, at - way].find((i) => i >= 0 && i < pool.length)!;
    out.push(to);
  }
  if (n > 2) {
    if (out[n - 2] === 0) out[n - 2] = out[n - 3] === 1 ? 2 : 1;
    out[n - 1] = 0;
  }
  return out.map((i) => pool[i]!);
}

export const same = (a: number, b: number, anyOctave: boolean): boolean => a === b || (anyOctave && (a - b) % 12 === 0);

export interface Lantern { note: number; state: 'dark' | 'lit' | 'lost'; wrong: number }
/** Lanterns drift past one after another. They speed up only for somebody who reads them right. */
export class Drift {
  /** How many lanterns fit on the water. */
  static readonly SEEN = 4.6;
  readonly lanterns: Lantern[];
  /** Lanterns a second. */
  speed = 0.33;
  streak = 0;
  /** The first one waits for the player. */
  started = false;
  private gone = -2.4;

  constructor(notes: number[], private anyOctave = false) {
    this.lanterns = notes.map((note) => ({ note, state: 'dark', wrong: 0 }));
  }
  /** 0 is the end of the water, 1 is one lantern further out. */
  place(i: number): number {
    return i - this.gone;
  }
  get front(): number {
    return this.lanterns.findIndex((l) => l.state === 'dark');
  }
  get done(): boolean {
    return this.front < 0;
  }
  /** Returns the lantern that has just drifted away, if any. */
  tick(dt: number): Lantern | null {
    if (!this.started || this.done) return null;
    const { front } = this;
    // Somebody who is ahead gets the next ones sooner, without having less time for each.
    this.gone += dt * this.speed * (this.place(front) > 2.6 ? 2.6 : 1);
    if (this.place(front) > 0) return null;
    const l = this.lanterns[front]!;
    l.state = 'lost';
    this.slower();
    return l;
  }
  private slower(): void {
    this.streak = 0;
    this.speed = Math.max(0.24, this.speed * 0.8);
  }
  hit(note: number): 'right' | 'wrong' | null {
    const { front } = this;
    if (front < 0 || this.place(front) > Drift.SEEN) return null;
    const l = this.lanterns[front]!;
    this.started = true;
    if (!same(note, l.note, this.anyOctave)) {
      l.wrong++;
      this.slower();
      return 'wrong';
    }
    l.state = 'lit';
    if (!l.wrong && ++this.streak >= 3) this.speed = Math.min(0.9, this.speed * 1.07);
    return 'right';
  }
  /** Right at once counts in full, right in the end counts half. */
  get score(): number {
    return this.lanterns.reduce((s, l) => s + (l.state === 'lit' ? (l.wrong ? 0.5 : 1) : 0), 0) / this.lanterns.length;
  }
}

/** The bird sings, and the phrase grows by one note each time it comes back right. */
export class Duel {
  static readonly LENGTH = [5, 6, 7] as const;
  readonly song: number[];
  length = 1;
  /** The next note of the answer. */
  at = 0;
  feathers = 3;
  /** Wrong answers to the phrase as it is now. */
  slips = 0;

  constructor(level: LevelNo, private anyOctave = false, random: Random = Math.random) {
    this.song = wander(POOL.duel[level - 1]!, Duel.LENGTH[level - 1]!, random);
  }
  get over(): 'won' | 'lost' | null {
    return this.length > this.song.length ? 'won' : this.feathers <= 0 ? 'lost' : null;
  }
  hit(note: number): 'right' | 'round' | 'wrong' {
    if (!same(note, this.song[this.at]!, this.anyOctave)) {
      this.feathers--;
      this.slips++;
      this.at = 0;
      return 'wrong';
    }
    if (++this.at < this.length) return 'right';
    this.length++;
    this.at = 0;
    this.slips = 0;
    return 'round';
  }
  get score(): number {
    return this.over === 'lost' ? (0.7 * (this.length - 1)) / this.song.length : [0, 0.8, 0.9, 1][this.feathers]!;
  }
}

export interface Sack { beat: number; low: boolean; got: number | null; how: 'good' | 'early' | 'late' | 'other' | 'missed' | null }
/** Bars of four beats. Small letters are the second half of a beat, h is the other drum. */
const BARS: [string[], string[], string[]] = [
  ['1 2 3 4', '1 3', '1 2 3', '1 3 4', '1 2 4'],
  ['1 2 2+ 3 4', '1 1+ 2 3 4', '1 2 3 3+ 4', '1 2 3 4', '1 1+ 2 3 3+ 4', '1 3 3+ 4'],
  ['1 2h 3 4h', '1 2h 3 3+ 4h', '1 3h', '1 1+ 2h 3 4h', '1 2h 3h 4', '1 2h 2+h 3 4h'],
];
export class Drummer {
  static readonly ROUNDS = 4;
  static readonly BEATS = 16;
  bpm: number;
  sacks: Sack[] = [];
  extra = 0;
  readonly results: number[] = [];

  constructor(private level: LevelNo, private random: Random = Math.random) {
    this.bpm = [72, 76, 68][level - 1]!;
    this.fill();
  }
  private fill(): void {
    const bars = BARS[this.level - 1]!;
    this.extra = 0;
    this.sacks = [0, 1, 2, 3].flatMap((bar) => bars[Math.floor(this.random() * bars.length)]!.split(' ').map((w) => ({
      beat: bar * 4 + Number(w[0]) - 1 + (w.includes('+') ? 0.5 : 0), low: this.level < 3 || !w.endsWith('h'), got: null, how: null,
    })));
  }
  get beatMs(): number {
    return 60000 / this.bpm;
  }
  /** How far beside the beat still counts. Never so far that two sacks could be meant. */
  get reach(): number {
    return Math.min(170, this.beatMs * 0.24);
  }
  /** `ms` counts from the first beat of the round. */
  hit(ms: number, low: boolean): Sack | null {
    const near = this.sacks.filter((s) => s.got === null).map((s) => ({ s, off: ms - s.beat * this.beatMs })).filter((x) => Math.abs(x.off) <= this.reach)
      .sort((a, b) => Math.abs(a.off) - Math.abs(b.off))[0];
    if (!near) {
      this.extra++;
      return null;
    }
    const { s, off } = near;
    const other = this.level === 3 && s.low !== low;
    s.how = other ? 'other' : Math.abs(off) <= this.reach * 0.5 ? 'good' : off < 0 ? 'early' : 'late';
    s.got = other ? 0.3 : s.how === 'good' ? 1 : 0.7;
    return s;
  }
  /** Lets go of what went by. */
  pass(ms: number): Sack[] {
    const gone = this.sacks.filter((s) => s.got === null && ms - s.beat * this.beatMs > this.reach);
    for (const s of gone) {
      s.got = 0;
      s.how = 'missed';
    }
    return gone;
  }
  /** Ends the round. The next one is faster only after a good one, and slower after a hard one. */
  next(): number {
    this.pass(Infinity);
    const score = Math.max(0, this.sacks.reduce((a, s) => a + s.got!, 0) - this.extra * 0.25) / this.sacks.length;
    this.results.push(score);
    if (score >= 0.88) this.bpm = Math.min(112, this.bpm + 8);
    else if (score < 0.7) this.bpm = Math.max(52, this.bpm - 8);
    if (!this.done) this.fill();
    return score;
  }
  get done(): boolean {
    return this.results.length >= Drummer.ROUNDS;
  }
  get score(): number {
    return this.results.length ? this.results.reduce((a, b) => a + b, 0) / Drummer.ROUNDS : 0;
  }
}
