/** What a figure does besides walking, as drawings on one sheet, measured in the units of its walking sheet. */
export interface Film {
  w: number; h: number; cols: number;
  /** Where the middle of the walking figure and the ground are inside a cell. */
  x: number; foot: number;
  /** It starts and ends in the middle of things, and goes round until told to stop. */
  loop?: boolean;
  /** A quiet beginning that can be left out. */
  start?: number;
  /** When each drawing is shown, in 24ths of a second. */
  at: readonly number[];
}
export const FILM_LENGTH = 120;
export type Deed = 'play' | 'rest' | 'cheer' | 'sway';

/** Runs the films of one figure, one at a time, and says how far each has taken over from the standing drawing. */
export class Player {
  deed: Deed | null = null;
  p = 0;
  /** 0 is the standing drawing, 1 the film. */
  mix = 0;
  constructor(readonly films: Partial<Record<Deed, Film>>) {}
  /** Drops everything at once, because the figure walks. */
  stop(): void {
    this.deed = null;
    this.mix = this.p = 0;
  }
  tick(dt: number, want: Deed | null): void {
    const film = this.deed && this.films[this.deed];
    if (film) {
      this.p += dt * 24;
      if (this.p >= FILM_LENGTH) {
        // Films that are no loop end in the standing pose, so nothing has to melt.
        if (film.loop) this.p %= FILM_LENGTH;
        else this.stop();
      }
    }
    const next = want && this.films[want] ? want : null;
    // What has begun is finished, unless something else is asked for.
    const stay = this.deed === next || (next === null && !!film && !film.loop);
    if (this.deed && stay) this.mix = Math.min(1, this.mix + dt / 0.2);
    else if (this.mix > 0) this.mix = Math.max(0, this.mix - dt / 0.2);
    else {
      this.deed = next;
      this.p = (next && this.films[next]!.start) || 0;
    }
  }
  /** The two drawings around this moment. */
  get shown(): { film: Film; from: number; to: number; mix: number } | null {
    const film = this.deed && this.films[this.deed];
    if (!film || this.mix <= 0) return null;
    const { at } = film;
    let i = 0;
    while (i + 1 < at.length && at[i + 1]! <= this.p) i++;
    const a = at[i]!;
    const b = at[i + 1] ?? FILM_LENGTH;
    const to = (i + 1) % at.length;
    const mix = (this.p - a) / (b - a);
    return b - a < 3 ? { film, from: mix < 0.5 ? i : to, to, mix: 0 } : { film, from: i, to, mix };
  }
}
