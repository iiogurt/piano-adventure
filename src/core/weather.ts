/** What the sky is doing, every part from 0 to 1. */
export interface Sky { wind: number; mist: number; rain: number; sun: number; /** Stones stay wet for a while. */ wet: number }
export type Mood = 'sun' | 'breeze' | 'mist' | 'rain';
type Aim = Omit<Sky, 'wet'>;
const AIMS: Record<Mood, Aim> = {
  sun: { wind: 0.3, mist: 0.08, rain: 0, sun: 1 },
  breeze: { wind: 1, mist: 0.05, rain: 0, sun: 0.8 },
  mist: { wind: 0.15, mist: 1, rain: 0, sun: 0.3 },
  rain: { wind: 0.65, mist: 0.4, rain: 1, sun: 0.12 },
};
/** Shortest and longest stay, in seconds. */
const STAY: Record<Mood, [number, number]> = { sun: [50, 85], breeze: [18, 30], mist: [25, 40], rain: [28, 42] };
/** What may follow. After rain the sun always comes out. */
const NEXT: Record<Mood, readonly Mood[]> = { sun: ['breeze', 'breeze', 'mist', 'rain'], breeze: ['sun', 'rain', 'mist'], mist: ['sun', 'breeze'], rain: ['sun'] };
/** While a place is still asleep there is little sun, and no rain. */
const ASLEEP: Record<Mood, readonly Mood[]> = { sun: ['mist'], breeze: ['mist'], mist: ['breeze'], rain: ['mist'] };

/** Weather that wanders from one mood to the next, never in a jump. */
export class Weather {
  mood: Mood;
  readonly now: Sky;
  private left: number;
  constructor(public awake: boolean, private random: () => number = Math.random) {
    this.mood = awake ? 'sun' : 'mist';
    this.now = { ...AIMS[this.mood], wet: 0 };
    this.left = this.stay();
  }
  private stay(): number {
    const [a, b] = STAY[this.mood];
    return a + (b - a) * this.random();
  }
  turn(to: Mood): void {
    this.mood = to;
    this.left = this.stay();
  }
  /** Tells whether the place below is awake. When it wakes, the sun is part of the reward. */
  over(awake: boolean): void {
    if (this.awake === awake) return;
    this.awake = awake;
    this.turn(awake ? 'sun' : 'mist');
    if (!awake) Object.assign(this.now, AIMS.mist, { wet: 0 });
  }
  tick(dt: number): void {
    this.left -= dt;
    if (this.left <= 0) {
      const next = (this.awake ? NEXT : ASLEEP)[this.mood];
      this.turn(next[Math.floor(this.random() * next.length) % next.length]!);
    }
    const k = 1 - Math.exp(-dt / 4);
    const { now } = this;
    for (const key of ['wind', 'mist', 'rain', 'sun'] as const) now[key] += (AIMS[this.mood][key] - now[key]) * k;
    now.wet = Math.min(1, Math.max(0, now.wet + (now.rain > 0.3 ? dt / 9 : -dt / 45)));
  }
  /** A rainbow stands while the stones are wet and the sun is back. */
  get bow(): number {
    const { rain, sun, wet } = this.now;
    return Math.max(0, Math.min(1, wet * 1.6)) * Math.max(0, Math.min(1, (sun - 0.5) * 2.5)) * (1 - Math.min(1, rain * 4));
  }
}
