import type { ItemId } from './rpg';

/** The rules of the stalls at the music fair. No screen, no sound. */
export type GameId = 'lantern' | 'duel' | 'drum' | 'rocket' | 'weather';
export type LevelNo = 1 | 2 | 3;
export type Random = () => number;

/** From here on a round wins its ribbon. The same share as everywhere else in the game. */
export const PASS = 0.75;

export const GAMES: Record<GameId, { title: string; levels: { name: string; text: string }[] }> = {
  lantern: { title: 'Lantern Catch', levels: [{ name: 'Five lanterns', text: 'C to G' }, { name: 'The whole string', text: 'C to the next C' }, { name: 'Low water', text: 'the bass staff' }] },
  duel: { title: 'Echo Duel', levels: [{ name: 'Three notes', text: 'C, D and E' }, { name: 'Five notes', text: 'C to G' }, { name: 'Eight notes', text: 'C to the next C' }] },
  rocket: { title: 'Firework Chords', levels: [{ name: 'Three rockets', text: 'C, F and G' }, { name: 'The whole box', text: 'with Am, Dm and Em' }, { name: 'Close together', text: 'the hand hardly moves' }] },
  weather: { title: 'The Weather House', levels: [{ name: 'One roof', text: 'sun or rain over C' }, { name: 'Five roofs', text: 'sun or rain anywhere' }, { name: 'Your own weather', text: 'play the whole chord' }] },
  drum: { title: 'Mill Drummer', levels: [{ name: 'Walking', text: 'one drum' }, { name: 'Skipping', text: 'two hits in one beat' }, { name: 'Two drums', text: 'both hands' }] },
};

export const STALLS = Object.keys(GAMES) as GameId[];
/** Every ribbon as the flag it sets. */
const RIBBONS = STALLS.flatMap((g) => [1, 2, 3].map((n) => `${g}${n}`));
export const TOP = RIBBONS.length;
export const countRibbons = (won: (flag: string) => boolean): number => RIBBONS.filter(won).length;
/** What hangs on the prize board, and for how many ribbons. */
export const PRIZES: readonly [need: number, item: ItemId][] = [[3, 'daisy'], [6, 'firefly'], [9, 'fairday'], [12, 'augustin'], [15, 'sparkler']];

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

export interface Triad { name: string; notes: number[] }
const triads = (text: string): Record<string, number[]> => Object.fromEntries(text.split(', ').map((t) => {
  const [name, ...notes] = t.split(' ');
  return [name!, notes.map(Number)];
}));
/** Chords for the right hand. On the last level they are turned round, so that it stays where it is. */
const SHAPES = [
  triads('C 60 64 67, F 65 69 72, G 67 71 74'),
  triads('C 60 64 67, F 65 69 72, G 67 71 74, Am 69 72 76, Dm 62 65 69, Em 64 67 71'),
  triads('C 60 64 67, F 60 65 69, G 62 67 71, Am 60 64 69, Dm 62 65 69'),
] as const;
/** Four chords that belong together, so that a whole round sounds like a song. */
const WALKS = [
  ['C F G F', 'C G F G', 'C F C G', 'F C G F'],
  ['C Am F G', 'C Em F G', 'Am F C G', 'Dm G C Am', 'F G Em Am', 'C G Am F'],
  ['C Am F G', 'Am F C G', 'C Dm G C', 'F C Dm G', 'C G Am F'],
] as const;
export function programme(level: LevelNo, random: Random = Math.random): Triad[] {
  const names: string[] = [];
  while (names.length < Rockets.COUNT) {
    const walks = WALKS[level - 1]!.filter((w) => w.split(' ')[0] !== names.at(-1));
    names.push(...walks[Math.floor(random() * walks.length)]!.split(' '));
  }
  // Home at the end, by way of G.
  names.splice(-3, 3, ...(names.at(-4) === 'F' ? ['C', 'G', 'C'] : ['F', 'G', 'C']));
  return names.map((name) => ({ name, notes: SHAPES[level - 1]![name]! }));
}

export interface Rocket extends Triad { state: 'dark' | 'lit' | 'lost'; slips: number; /** From the first to the last key, in ms. */ spread: number; /** The first of its kind in this round. */ fresh: boolean }
/** Rockets with three fuses each. All three want to be lit at the same moment. */
export class Rockets {
  static readonly COUNT = 16;
  /** Up to here three keys sound like one chord. */
  static readonly TOGETHER = 110;
  readonly rockets: Rocket[];
  at = 0;
  /** Seconds for one rocket. */
  patience = 10;
  left = 10;
  streak = 0;
  started = false;
  private down = new Map<number, { ms: number; stray: boolean }>();
  /** One clumsy grip counts once, however many keys it hits. */
  private slipped = false;

  constructor(chords: Triad[], private anyOctave = false) {
    this.rockets = chords.map((c, i) => ({ ...c, state: 'dark', slips: 0, spread: 0, fresh: chords.findIndex((x) => x.name === c.name) === i }));
  }
  get front(): Rocket | undefined {
    return this.rockets[this.at];
  }
  get done(): boolean {
    return this.at >= this.rockets.length;
  }
  /** Which of the three fuses burn. */
  get fuses(): boolean[] {
    return this.front?.notes.map((n) => [...this.down.keys()].some((d) => same(d, n, this.anyOctave))) ?? [];
  }
  private next(): void {
    this.at++;
    this.slipped = false;
    this.left = this.patience;
    // A key that stays down from the last chord is at home here, or on its way up.
    for (const d of this.down.values()) d.stray = false;
  }
  tick(dt: number): Rocket | null {
    const { front } = this;
    if (!this.started || !front || (this.left -= dt) > 0) return null;
    front.state = 'lost';
    this.slower();
    this.next();
    return front;
  }
  private slower(): void {
    this.streak = 0;
    this.patience = Math.min(14, this.patience * 1.2);
  }
  hit(note: number, ms: number): 'lit' | 'fuse' | 'wrong' | null {
    const { front } = this;
    if (!front) return null;
    this.started = true;
    const stray = !front.notes.some((n) => same(note, n, this.anyOctave));
    this.down.set(note, { ms, stray });
    if (stray) {
      if (this.slipped) return 'wrong';
      this.slipped = true;
      front.slips++;
      this.slower();
      return 'wrong';
    }
    if ([...this.down.values()].some((d) => d.stray) || this.fuses.includes(false)) return 'fuse';
    // Only keys that were pressed for this rocket say how well they came together.
    const times = [...this.down].filter(([n, d]) => d.ms >= this.since && front.notes.some((x) => same(n, x, this.anyOctave))).map(([, d]) => d.ms);
    front.spread = Math.max(...times) - Math.min(...times);
    front.state = 'lit';
    if (!front.slips && ++this.streak >= 3) this.patience = Math.max(3.5, this.patience * 0.92);
    this.since = ms + 0.001;
    this.next();
    return 'lit';
  }
  private since = -Infinity;
  up(note: number): void {
    this.down.delete(note);
    if (!this.down.size) this.slipped = false;
  }
  /** Together counts in full, one after another a little less, and after a slip half. */
  get score(): number {
    return this.rockets.reduce((s, r) => s + (r.state === 'lit' ? (r.spread <= Rockets.TOGETHER ? 1 : r.spread <= 260 ? 0.85 : 0.7) * (r.slips ? 0.5 : 1) : 0), 0) / this.rockets.length;
  }
}

export interface Ask { root: number; minor: boolean; got: number | null }
/** The house plays a chord. Sun for major, rain for minor, and the key in the middle tells them apart. */
export class Weather {
  static readonly COUNT = 12;
  readonly asks: Ask[];
  at = 0;
  private found = new Set<number>();
  private strayed = false;

  constructor(readonly level: LevelNo, random: Random = Math.random) {
    const roots = level === 1 ? [60] : [60, 65, 67, 62, 69];
    // As much sun as rain, and never more than three days of either.
    let minor: boolean[];
    do minor = Array.from({ length: Weather.COUNT }, (_, i) => i % 2 === 1).map((m) => ({ m, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.m);
    while (/(true,){3}true|(false,){3}false/.test(minor.join()));
    let last = -1;
    this.asks = minor.map((m) => {
      const pool = roots.length > 1 ? roots.filter((r) => r !== last) : roots;
      last = pool[Math.floor(random() * pool.length)]!;
      return { root: last, minor: m, got: null };
    });
  }
  get ask(): Ask | undefined {
    return this.asks[this.at];
  }
  get done(): boolean {
    return this.at >= this.asks.length;
  }
  static triad = (root: number, minor: boolean): number[] => [root, root + (minor ? 3 : 4), root + 7];
  /** Any octave is right, because the ear is asked and not the eye. */
  hit(note: number): 'right' | 'wrong' | 'part' | 'other' {
    const a = this.ask!;
    const step = (((note - a.root) % 12) + 12) % 12;
    if (step === (a.minor ? 4 : 3)) {
      a.got = 0;
      return 'wrong';
    }
    if (![0, 7, a.minor ? 3 : 4].includes(step)) {
      this.strayed = true;
      return 'other';
    }
    if (this.level < 3 && step % 7 === 0) return 'part';
    this.found.add(step);
    if (this.level === 3 && this.found.size < 3) return 'part';
    a.got = this.level === 3 && this.strayed ? 0.5 : 1;
    return 'right';
  }
  next(): void {
    this.at++;
    this.found.clear();
    this.strayed = false;
  }
  get score(): number {
    return this.asks.reduce((s, a) => s + (a.got ?? 0), 0) / this.asks.length;
  }
}
