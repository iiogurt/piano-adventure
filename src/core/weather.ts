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

/** What kind of weather a place knows. Moods it does not know turn into sun, and the rest is weaker or stronger. */
export type Climate = 'mild' | 'marsh' | 'night' | 'snow' | 'sea' | 'indoors';
const CLIMATES: Record<Climate, { knows: readonly Mood[]; by: Partial<Aim> }> = {
  mild: { knows: ['sun', 'breeze', 'mist', 'rain'], by: {} },
  marsh: { knows: ['sun', 'breeze', 'mist', 'rain'], by: { sun: 0.35, wind: 0.8 } },
  night: { knows: ['sun', 'breeze', 'mist', 'rain'], by: { sun: 0, mist: 0.7, rain: 0.8 } },
  // Rain is snow here. See `falls`.
  snow: { knows: ['sun', 'breeze', 'mist', 'rain'], by: { sun: 0.7, mist: 0.7 } },
  sea: { knows: ['sun', 'breeze', 'rain'], by: { mist: 0.4 } },
  indoors: { knows: ['sun'], by: { wind: 0.5, mist: 0 } },
};

/** Weather that wanders from one mood to the next, never in a jump. */
export class Weather {
  mood: Mood;
  readonly now: Sky;
  private left: number;
  climate: Climate = 'mild';
  constructor(public awake: boolean, private random: () => number = Math.random) {
    this.mood = awake ? 'sun' : 'mist';
    this.now = { ...AIMS[this.mood], wet: 0 };
    this.left = this.stay();
  }
  private stay(): number {
    const [a, b] = STAY[this.mood];
    return a + (b - a) * this.random();
  }
  private aim(key: keyof Aim): number {
    return AIMS[this.mood][key] * (CLIMATES[this.climate].by[key] ?? 1);
  }
  /** What comes down when it rains. */
  get falls(): 'rain' | 'snow' {
    return this.climate === 'snow' ? 'snow' : 'rain';
  }
  turn(to: Mood): void {
    this.mood = CLIMATES[this.climate].knows.includes(to) ? to : 'sun';
    this.left = this.stay();
  }
  /** Tells whether the place below is awake. When it wakes, the sun is part of the reward. */
  over(awake: boolean, climate: Climate = this.climate): void {
    if (climate !== this.climate) {
      // Somewhere else the sky is another one from the first moment on.
      this.climate = climate;
      this.awake = awake;
      this.turn(awake ? this.mood : 'mist');
      for (const key of ['wind', 'mist', 'rain', 'sun'] as const) this.now[key] = this.aim(key);
      this.now.wet = climate === 'snow' || climate === 'indoors' ? 0 : this.now.rain > 0.3 ? 1 : 0;
      return;
    }
    if (this.awake === awake) return;
    this.awake = awake;
    this.turn(awake ? 'sun' : 'mist');
    if (!awake) {
      for (const key of ['wind', 'mist', 'rain', 'sun'] as const) this.now[key] = this.aim(key);
      this.now.wet = 0;
    }
  }
  tick(dt: number): void {
    this.left -= dt;
    if (this.left <= 0) {
      const next = (this.awake ? NEXT : ASLEEP)[this.mood];
      this.turn(next[Math.floor(this.random() * next.length) % next.length]!);
    }
    const k = 1 - Math.exp(-dt / 4);
    const { now } = this;
    for (const key of ['wind', 'mist', 'rain', 'sun'] as const) now[key] += (this.aim(key) - now[key]) * k;
    now.wet = Math.min(1, Math.max(0, now.wet + (now.rain > 0.3 && this.falls === 'rain' ? dt / 9 : -dt / 45)));
  }
  /** A rainbow stands while the stones are wet and the sun is back. */
  get bow(): number {
    const { rain, sun, wet } = this.now;
    return Math.max(0, Math.min(1, wet * 1.6)) * Math.max(0, Math.min(1, (sun - 0.5) * 2.5)) * (1 - Math.min(1, rain * 4));
  }
}
