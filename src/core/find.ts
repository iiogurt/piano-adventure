/**
 * First steps at the keyboard: small cards that each ask for one thing. There is no clock
 * here, and a wrong key costs nothing. It is named, so that every miss teaches something.
 */
export type Want =
  /** Any key says: ready. */
  | { any: true }
  /** One key, held for so many seconds. */
  | { hold: number }
  /** Every black key of a group of two or three, in so many places. */
  | { group: 2 | 3; places: number }
  /** The same white key in so many places. */
  | { key: number; places: number }
  /** Exactly these notes, one after another. */
  | { run: number[] };
export interface Card {
  say: string;
  done: string;
  art?: 'sit' | 'hand';
  want: Want;
  /** Written on the keys. */
  labels?: string[];
}
export type Answer = 'yes' | 'done' | 'no' | 'soon';

const NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
export const isBlack = (n: number): boolean => [1, 3, 6, 8, 10].includes(n % 12);
const GROUP = { 2: [1, 3], 3: [6, 8, 10] } as const;

/** Where a black key belongs, in plain words. */
const placeOf = (n: number): string => (n % 12 < 5 ? 'a group of two' : 'a group of three');

export class Finder {
  /** What has been found so far. */
  readonly found = new Set<number>();
  misses = 0;
  speech = '';
  /** For a run: how many notes are done. */
  at = 0;
  readonly need: number;
  private holding: { note: number; from: number } | null = null;

  constructor(readonly want: Want, private low: number, private high: number, private anyOctave = false) {
    this.need = 'run' in want ? want.run.length : 'group' in want ? Math.min(want.places, this.groups().length) : 'key' in want ? Math.min(want.places, this.keys().length) : 1;
  }
  /** How many of the places are done. */
  get count(): number {
    if ('run' in this.want) return this.at;
    if ('group' in this.want) return this.groups().filter((g) => g.every((n) => this.found.has(n))).length;
    return this.found.size;
  }
  /** Keys that would be right now. */
  get answers(): number[] {
    const { want } = this;
    if ('run' in want) return want.run.slice(this.at, this.at + 1);
    if ('key' in want) return this.keys().filter((n) => !this.found.has(n));
    if ('group' in want) return this.groups().flat().filter((n) => !this.found.has(n));
    return [];
  }
  /** Whether the answer should light up: a run always shows the way, the rest only after two misses. */
  get shows(): boolean {
    return 'run' in this.want || this.misses >= 2;
  }

  noteOn(note: number, now: number): Answer {
    const { want } = this;
    if ('any' in want) return 'done';
    if ('hold' in want) {
      if (this.holding) return 'soon';
      this.holding = { note, from: now };
      this.speech = 'Keep it down. Breathe out, slowly. Let the key hold your hand.';
      return 'soon';
    }
    if ('run' in want) {
      const next = want.run[this.at]!;
      if (note !== next && !(this.anyOctave && (note - next) % 12 === 0)) {
        return this.miss((note - next) % 12 === 0 ? `That is ${an(note)} too, but another one. Look for the glowing key.` : `That was ${an(note)}. The next one is ${an(next)}, ${note > next ? 'further left' : 'further right'}.`);
      }
      this.found.add(note);
      this.at++;
      this.speech = '';
      return this.at === want.run.length ? 'done' : 'yes';
    }
    if ('key' in want) {
      if (note % 12 !== want.key) return this.miss(this.towards(note, want.key));
      if (this.found.has(note)) return this.again(`You have that one already. Look for ${an(want.key)} somewhere else.`);
    } else {
      if (!isBlack(note)) return this.miss('That is a white key. The groups are made of the black ones.');
      if (!(GROUP[want.group] as readonly number[]).includes(note % 12)) return this.miss(`That key lives in ${placeOf(note)}. Count its neighbours, and stop where there is a gap.`);
      if (this.found.has(note)) return this.again(this.answers.some((n) => Math.abs(n - note) < 5) ? 'That one is done. Now its neighbour in the same group.' : 'That group is done. Look for another one.');
    }
    this.found.add(note);
    const left = this.need - this.count;
    if (left <= 0) return 'done';
    this.speech = 'group' in want && this.answers.some((n) => Math.floor(n / 12) === Math.floor(note / 12)) ? 'Yes. Now the rest of the same group.' : `Yes. ${left === 1 ? 'One more place' : `${left} more places`}.`;
    return 'yes';
  }
  noteOff(note: number, now: number): Answer {
    if (!('hold' in this.want) || this.holding?.note !== note) return 'soon';
    const seconds = (now - this.holding.from) / 1000;
    this.holding = null;
    if (seconds >= this.want.hold) return 'done';
    this.speech = 'A little longer. Press it again, and breathe all the way out.';
    return 'soon';
  }

  private miss(speech: string): Answer {
    this.misses++;
    this.speech = speech;
    return 'no';
  }
  private again(speech: string): Answer {
    this.speech = speech;
    return 'soon';
  }
  /** Names the wrong key, and says where the right one lies from there. */
  private towards(note: number, key: number): string {
    if (isBlack(note)) return `That is a black key, from ${placeOf(note)}. ${NAMES[key]} is a white one.`;
    const whites = (from: number, step: number) => {
      let n = from;
      let k = 0;
      while (n % 12 !== key) {
        n += step;
        if (!isBlack(n)) k++;
      }
      return k;
    };
    const [down, up] = [whites(note, -1), whites(note, 1)];
    const far = Math.min(down, up);
    return `That is ${an(note)}. From there, ${NAMES[key]} is ${far === 1 ? 'the next white key' : `${far} white keys`} to the ${down < up ? 'left' : 'right'}.`;
  }
  private keys(): number[] {
    return 'key' in this.want ? this.range((n) => n % 12 === (this.want as { key: number }).key) : [];
  }
  /** Only whole groups count. One may be cut off at the end of a small keyboard. */
  private groups(): number[][] {
    if (!('group' in this.want)) return [];
    const shape = GROUP[this.want.group];
    return this.range((n) => n % 12 === shape[0]).map((n) => shape.map((s) => n + s - shape[0])).filter((g) => g.at(-1)! <= this.high);
  }
  private range(ok: (n: number) => boolean): number[] {
    return Array.from({ length: this.high - this.low + 1 }, (_, i) => this.low + i).filter(ok);
  }
}
const an = (n: number): string => {
  const name = NAMES[n % 12]!;
  return `${/^[AEF]/.test(name) ? 'an' : 'a'} ${name}`;
};
