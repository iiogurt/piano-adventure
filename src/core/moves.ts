/** A creature's drawings: a quiet stretch it breathes through, then one big gesture that ends where it began. */
export interface Moves {
  /** One cell of the sheet. */
  w: number; h: number; cols: number;
  /** Where the creature stands inside its cell, and how tall the still drawing would be there. */
  x: number; foot: number; tall: number;
  /** The last frame of the quiet stretch. */
  quiet: number;
  /** When each drawing is shown, in 24ths of a second. Fast moments have more of them. */
  at: readonly number[];
}
/** The whole film, after which the first drawing comes again. */
export const LENGTH = 120;
export interface Shown { from: number; to: number; mix: number }

/**
 * Where a creature is in its film. It breathes to and fro in the quiet stretch, and can be asked for its
 * gesture at any moment: it never jumps, but turns round softly and plays on to the end.
 */
export class Mover {
  p = 0;
  acting = false;
  private v = 0;
  private dir = 1;
  constructor(readonly m: Moves) {}
  act(): void {
    this.acting = true;
  }
  /** `pace` below 1 is a calmer creature. */
  tick(dt: number, pace = 1): void {
    dt = Math.min(dt, 0.1);
    const { quiet } = this.m;
    const soft = Math.min(7, quiet / 3);
    if (!this.acting) {
      if (this.p > quiet - soft) this.dir = -1;
      else if (this.p < soft) this.dir = 1;
    }
    const want = this.acting ? (this.p < quiet - 4 ? 1.9 : 1) : this.dir * 0.62 * pace;
    this.v += (want - this.v) * Math.min(1, dt * 5);
    this.p += this.v * 24 * dt;
    if (this.acting && this.p >= LENGTH) {
      this.p -= LENGTH;
      this.acting = false;
      this.dir = 1;
    }
    if (!this.acting && this.p > quiet) this.p = quiet;
    if (this.p < 0) this.p = 0;
  }
  /** The two drawings around this moment. Slow stretches melt from one to the next, fast ones cut. */
  get shown(): Shown {
    const { at } = this.m;
    let i = 0;
    while (i + 1 < at.length && at[i + 1]! <= this.p) i++;
    const a = at[i]!;
    const b = at[i + 1] ?? LENGTH;
    const to = (i + 1) % at.length;
    const mix = (this.p - a) / (b - a);
    return b - a < 3 ? { from: mix < 0.5 ? i : to, to, mix: 0 } : { from: i, to, mix };
  }
}
