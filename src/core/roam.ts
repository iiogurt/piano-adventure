import type { Ground, Pt } from './nav';
import { dirOf, ground, strides, turn, type Dir, type Gait } from './walk';

/** One villager on their feet. */
export interface Stroller {
  dir: Dir;
  moving: boolean;
  /** Where in the stride, from 0 to 1. */
  stride: number;
  /** From the walking frame, 0, to standing straight, 1. */
  rest: number;
  /** From standing straight, 0, to their own idle self, 1. Only in the direction they are drawn in. */
  pose: number;
  /** Where they walk to. */
  goal: Pt | null;
}
export interface Around {
  ground: Ground;
  /** How tall this person is drawn at a height in the picture. */
  tall(y: number): number;
  gait: Gait;
  /** Somebody wants to talk: stop and look. */
  hold: boolean;
  /** Everybody else who stands or walks here, and where the others are heading. */
  others: Pt[];
  /** The side to look to when standing. */
  left: boolean;
}
const TURN = 0.06;
const ROOM = 95;

/** Lets one villager live a little: stand, think of another place, walk there without hurry. */
export class Roamer {
  readonly body: Stroller = { dir: 1, moving: false, stride: 0, rest: 1, pose: 1, goal: null };
  private path: Pt[] = [];
  private turnIn = 0;
  private pace = 0;
  private wait: number;

  /** `at` is the live place and is moved. The first spot is home. */
  constructor(readonly at: Pt, private spots: Pt[], private random: () => number = Math.random) {
    this.wait = 2 + random() * 6;
  }

  tick(dt: number, a: Around): void {
    const { body: b } = this;
    if (a.hold || (this.path.length && this.blocked(a))) {
      if (this.path.length) this.wait = a.hold ? 2 + this.random() * 3 : 0.8 + this.random() * 1.6;
      this.path = [];
      if (a.hold) this.wait = Math.max(this.wait, 2);
    }
    if (!this.path.length && !b.moving && (this.wait -= dt) <= 0) this.choose(a);
    b.goal = this.path.at(-1) ?? null;
    if (this.path.length) this.go(dt, a);
    else this.stand(dt, a);
  }
  /** Somebody stands right in the way. */
  private blocked(a: Around): boolean {
    const [px, py] = this.path[0]!;
    const [x, y] = this.at;
    return a.others.some(([ox, oy]) => ground(ox - x, oy - y) < ROOM * 0.75 && (ox - x) * (px - x) + (oy - y) * (py - y) > 0);
  }
  private choose(a: Around): void {
    this.wait = 6 + this.random() * 9;
    const free = this.spots.filter(([x, y]) => ground(x - this.at[0], y - this.at[1]) > 40 && a.others.every(([ox, oy]) => ground(ox - x, oy - y) > ROOM));
    const to = free[Math.floor(this.random() * free.length)];
    if (to) this.path = a.ground.path(this.at, to);
  }
  private face(want: Dir, dt: number): boolean {
    const { body: b } = this;
    this.turnIn -= dt;
    if (want === b.dir) return true;
    if (this.turnIn <= 0) {
      b.dir = turn(b.dir, want);
      this.turnIn = TURN;
    }
    return want === b.dir;
  }
  private go(dt: number, a: Around): void {
    const { body: b, at } = this;
    const [px, py] = this.path[0]!;
    const want = dirOf(px - at[0], py - at[1], b.dir);
    if (!b.moving) {
      // First out of the idle pose, then round, then off.
      b.pose = Math.max(0, b.pose - dt / 0.2);
      if (b.pose > 0 || !this.face(want, dt)) return;
      b.moving = true;
      b.stride = a.gait.start ?? 0;
      this.pace = 0;
    }
    b.rest = 0;
    this.face(want, dt);
    const tall = a.tall(at[1]);
    const left = this.path.slice(1).reduce((n, p, i) => n + ground(p[0] - this.path[i]![0], p[1] - this.path[i]![1]), ground(px - at[0], py - at[1]));
    // Slows down for the last step.
    this.pace = Math.min(1, this.pace + dt / 0.3, 0.35 + left / (tall * 0.35));
    let step = ((a.gait.stride * tall) / a.gait.tall) * (a.gait.cadence ?? 1) * this.pace * dt;
    while (step > 0 && this.path.length) {
      const [tx, ty] = this.path[0]!;
      const [dx, dy] = [tx - at[0], ty - at[1]];
      const far = ground(dx, dy);
      const part = far <= step ? 1 : step / far;
      at[0] += dx * part;
      at[1] += dy * part;
      b.stride = (b.stride + strides(a.gait, tall, dx * part, dy * part)) % 1;
      step -= far;
      if (part === 1) this.path.shift();
    }
  }
  private stand(dt: number, a: Around): void {
    const { body: b } = this;
    b.moving = false;
    b.rest = Math.min(1, b.rest + dt / 0.18);
    if (b.rest < 1) return;
    // The idle self is one drawing, half towards us. It may flip once it is there.
    const want: Dir = a.left ? 7 : 1;
    if (b.pose > 0) b.dir = want;
    else if (!this.face(want, dt)) return;
    b.pose = Math.min(1, b.pose + dt / 0.3);
  }
}
