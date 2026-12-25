import { MUSICIANS } from '../content/band';
import { SCENES, type Actor, type SceneDef } from '../content/world';
import { inside, type Poly, type Pt } from '../core/nav';
import { Weather, type Sky } from '../core/weather';
import { LIVES } from '../content/life';
import { Living } from './living';
import type { ItemId } from '../core/rpg';
import { GAITS } from '../content/gaits';
import { FACES } from '../content/rigs';
import { MOVES } from '../content/moves';
import { Mover } from '../core/moves';
import { ILO_FILMS, KIT_FILMS } from '../content/films';
import { Player, type Deed } from '../core/film';
import { Puppets } from './puppet';
import { dirOf, GROUND, ILO, KIT, rowOf, strides, turn, type Dir, type Gait } from '../core/walk';

const W = 2064;
const H = 1168;
/** Children among the listeners. */
const SMALL: Record<string, number> = { pim: 0.68, tib: 0.72, nima: 0.82, fenn: 0.84 };
const SPRITES = ['ilo', 'kit', 'odile', 'moss', 'oops', 'knack', 'brill', 'barto', 'pim', 'senn', 'dozer', 'rush', 'clench', 'flower', 'flowerOpen', 'tarn', 'wren', 'tib', 'murmur', 'bellow', 'flit', 'hollis', 'quill', 'fenn', 'tangle', 'sulk', 'skip', 'quarrel', 'lin', 'rin', 'nima', 'wobble', 'glance', 'numb', 'blank', 'marlo', 'nerea', 'perrin', 'brittle', 'smudge', 'redo', 'flawless', 'maren', 'juno', 'vesper', 'lark', 'ditto', 'wag', 'hem', 'tibBoat', 'nereaBoat'] as const;
/** Drawn facing left. Everyone else faces right. */
const LEFT_FACING = ['dozer', 'rush', 'clench', 'murmur', 'bellow', 'flit', 'tangle', 'sulk', 'skip', 'quarrel', 'wobble', 'glance', 'numb', 'blank', 'ram', 'brittle', 'smudge', 'redo', 'flawless', 'moth', 'ditto', 'wag', 'hem'];
/** Hovering creatures: how fast they bob. */
const HOVER: Record<string, number> = { dozer: 1.6, murmur: 1.3, flit: 4.5, tangle: 2.1 };
/** Hopping creatures: how fast they hop. */
const HOP: Record<string, number> = { rush: 7, skip: 5 };
/** How large a creature stands in an encounter, next to Ilo. */
const GREAT: Record<string, number> = { quarrel: 1.12, blank: 1.02, flawless: 1.1 };
/** Hue in degrees, and how bright the cloth is. */
export const COAT_DYE: Partial<Record<ItemId, readonly [number, number]>> = { ember: [10, 1.7], plum: [292, 1.3], leaf: [26, 1.8], ice: [205, 1.6], kelp: [140, 1.3], midnight: [225, 0.95], fairday: [345, 2], sunrise: [35, 2.6], crimson: [2, 2.7], beacon: [50, 2.7] };

const image = (src: string) => new Promise<HTMLImageElement>((ok, bad) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => bad(new Error(`Could not load ${src}`));
  i.src = src;
});
const sheet = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/** `rest` runs from 0 to 1 after stopping, while the walking frame gives way to the standing one. */
export interface Figure { x: number; y: number; dir: Dir; moving: boolean; stride: number; rest: number }
const standing = (dir: Dir): Figure => ({ x: 0, y: 0, dir, moving: false, stride: 0, rest: 1 });
interface Mote { x: number; y: number; vx: number; vy: number; life: number; age: number; kind: 'petal' | 'dust' | 'note' | 'spark'; size: number; hue: number }
export interface BattleView { sprite: string | null; wobble: number; glow: number; calm: number;
  /** Something keeps your notes out. */
  guard: boolean;
  /** Clean phrases in a row. */
  flow: number;
  /** Falls from 1 to 0 while its music changes. */
  turn: number;
  finale: boolean;
}
/** Somebody who is out in the storm, and on the way. */
export interface Peril { who: string; gone?: string; boat?: boolean; size: number; path: Pt[]; storm: Partial<Sky>; veil: { colour: string; most: number };
  /** How far help has come, from 0 to 1. */
  at: number;
}
interface Moving { mover: Mover; pic: HTMLImageElement | null; next: number; close: boolean; used: number }

/** Draws the world: scene, people, light, weather and the stage of an encounter. */
export class WorldView {
  private g: CanvasRenderingContext2D;
  private art = new Map<string, HTMLImageElement>();
  private grey = new Map<string, HTMLCanvasElement>();
  private pics = new Map<string, HTMLImageElement | HTMLCanvasElement>();
  private coats = new Map<string, HTMLCanvasElement>();
  private motes: Mote[] = [];
  private faces = new Map<string, HTMLImageElement>();
  readonly puppets = new Puppets();
  private cam = { x: W / 2, y: H / 2 };
  private scale = 1;
  zoom = 1;
  private t = 0;
  scene!: SceneDef;
  hero = standing(1);
  kit = standing(1);
  /** Who looks to the other side than drawn. */
  private turned = new Map<string, boolean>();
  actors: Actor[] = [];
  near: Actor | null = null;
  marks = new Set<string>();
  target: Pt | null = null;
  coat: ItemId | null = null;
  /** 0 is silent and grey, 1 is fully awake. */
  colour = 1;
  /** The sky over a place that has one. */
  weather = new Weather(true);
  private out: { plan: Peril; part: number; fig: Figure; storm: number; /** Falls to 0 once the scene is over. */ here: number; over: boolean } | null = null;
  private fog = sheet(W / 8, H / 8);
  /** Where a song has to reach. Null when everybody is at home. */
  get peril(): Peril | null {
    return this.out && !this.out.over ? this.out.plan : null;
  }
  set peril(plan: Peril | null) {
    if (!plan) {
      if (this.out) this.out.over = true;
      return;
    }
    // On a second try they go back from wherever they had got to.
    if (this.out?.plan.who === plan.who) {
      Object.assign(this.out, { plan, over: false });
      return;
    }
    const [x, y] = plan.path[0]!;
    this.out = { plan, part: 0, storm: 0, here: 0, over: false, fig: { x, y, dir: 1, moving: false, stride: 0, rest: 1 } };
  }
  private living = new Living(W, H);
  /** The small pictures that say what moves in a painting. */
  private life = new Map<string, HTMLImageElement>();
  /** The living picture is ready for this frame. */
  private alive = false;
  /** Falls from 1 to 0 after a note, while its light runs through the strings. */
  private pulse = 0;
  /** What Ilo and Kit do while they stand. */
  private deeds = { ilo: new Player(ILO_FILMS), kit: new Player(KIT_FILMS) };
  /** Seconds since the last note, and since Ilo last had anything to do. */
  private silent = 99;
  private idle = 0;
  private cheers = 0;
  private turnIn = 0;
  /** Where Ilo looked before starting to play. */
  private before: Dir | null = null;
  /** Nothing is going on, so Ilo and Kit may pass the time. */
  waiting = false;
  private drops: { x: number; y: number; age: number; ring: boolean }[] = [];
  private shown = 1;
  millTurns = false;
  /** The bridge between the peaks has its middle back. */
  bridged = false;
  /** Water in the painting moves, and is not glass. */
  runs = true;
  /** The sea here is water again. */
  flows = false;
  /** Kit has lost its voice, and its light. */
  hushed = false;
  /** The band around Ilo, and who of them is having a rest. */
  troupe: { id: string; size: number; rests: boolean }[] = [];
  /** Where the band stands. Near Ilo, unless a place says otherwise. */
  places: readonly (readonly [number, number])[] | null = null;
  /** The beat they move to. */
  pace: { t0: number; beat: number } | null = null;
  /** Listeners in front of a stage. */
  crowd: { id: string; at: readonly [number, number]; age: number }[] = [];
  private players = new Map<string, { at: Pt; here: number; size: number; rests: boolean }>();
  battle: BattleView | null = null;
  /** The creatures in sight. Their sheets are large, so they come when needed and go again. */
  private moving = new Map<string, Moving>();
  /** Falls from 1 to 0 after a gesture of The Later or The Mirror, who have no sheet. */
  private stir = 0;
  private pool = sheet(500, 600);
  /** Moves the picture up while a sheet or a speech box covers the lower part. */
  covered = 0;
  private lift = 0;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    const fit = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
    };
    addEventListener('resize', fit);
    fit();
  }

  async load(scenes: string[]): Promise<void> {
    await Promise.all([
      ...scenes.map(async (s) => {
        const pic = await image(`./art/${s}.jpg`);
        this.art.set(s, pic);
        const c = sheet(W, H);
        const g = c.getContext('2d')!;
        g.filter = 'saturate(.18) brightness(.66) contrast(.95)';
        g.drawImage(pic, 0, 0, W, H);
        g.filter = 'none';
        g.fillStyle = 'rgb(40 62 88 / .28)';
        g.fillRect(0, 0, W, H);
        this.grey.set(s, c);
      }),
      ...Object.values(SCENES).filter((s) => LIVES[s.id]).flatMap((s) => [s.art, ...(s.later ? [s.later.art] : [])]).map(async (s) => this.life.set(s, await image(`./art/${s}-life.webp`))),
      ...Object.keys(FACES).map(async (s) => this.faces.set(s, await image(`./art/portraits/${s}.webp`))),
      ...Object.keys(GAITS).map(async (s) => this.pics.set(`${s} walk`, await image(`./art/sprites/${s}-walk.webp`))),
      ...Object.keys(ILO_FILMS).map(async (s) => this.pics.set(`ilo ${s}`, await image(`./art/sprites/ilo-${s}.webp`))),
      ...Object.keys(KIT_FILMS).map(async (s) => this.pics.set(`kit ${s}`, await image(`./art/sprites/kit-${s}.webp`))),
      ...[...new Set(Object.values(SCENES).flatMap((s) => s.props?.map((p) => p.pic) ?? []))].map(async (s) => this.pics.set(s, await image(`./art/sprites/${s}.webp`))),
      ...MUSICIANS.map(async ({ id }) => this.pics.set(`band ${id}`, await image(`./art/sprites/band-${id}.webp`))),
      ...SPRITES.map(async (s) => this.pics.set(s, await image(`./art/sprites/${s}.webp`))),
    ]);
  }

  enter(scene: SceneDef, colour: number): void {
    this.out = null;
    this.scene = scene;
    this.colour = this.shown = colour;
    this.motes = [];
    this.target = null;
    this.moving.clear();
    this.cam = { x: this.hero.x, y: this.hero.y - 100 };
  }

  toWorld(px: number, py: number): Pt {
    return [this.cam.x + (px - innerWidth / 2) / this.scale, this.cam.y + (py - innerHeight / 2) / this.scale];
  }
  /** Notes and sparks rising from a place, as an answer to playing. */
  burst(x: number, y: number, kind: 'note' | 'spark', n = 1): void {
    if (this.calm) n = Math.min(n, 2);
    for (let i = 0; i < n; i++)
      this.motes.push({ x: x + (Math.random() - 0.5) * 60, y: y - Math.random() * 60, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 60, life: 1.6 + Math.random(), age: 0, kind, size: kind === 'note' ? 26 : 5, hue: 40 + Math.random() * 14 });
  }
  /** Colour runs back into the scene, slowly enough to watch. */
  private settle(dt: number): void {
    this.shown += Math.sign(this.colour - this.shown) * Math.min(Math.abs(this.colour - this.shown), dt * 0.16);
  }

  draw(dt: number): void {
    const { g, canvas } = this;
    this.t += dt;
    this.settle(dt);
    this.puppets.tick(dt);
    this.stir = Math.max(0, this.stir - dt * 0.5);
    this.animate(dt);
    this.breathe(dt);
    this.act(dt);
    const dpr = canvas.width / innerWidth;
    if (this.battle) this.drawBattle(dpr, dt);
    else this.drawWorld(dpr, dt);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const v = g.createRadialGradient(canvas.width / 2, canvas.height * 0.48, canvas.height * 0.45, canvas.width / 2, canvas.height / 2, canvas.width * 0.68);
    v.addColorStop(0, 'rgb(4 20 26 / 0)');
    v.addColorStop(1, 'rgb(4 20 26 / .62)');
    g.fillStyle = v;
    g.fillRect(0, 0, canvas.width, canvas.height);
  }

  /** Lets the painting live: weather, wind and light. */
  private breathe(dt: number): void {
    this.pulse = Math.max(0, this.pulse - dt * 0.55);
    const map = this.life.get(this.painting);
    const life = LIVES[this.scene.id];
    if (!map || !life || this.calm) {
      this.alive = false;
      return;
    }
    this.weather.tick(dt);
    this.brew();
    const breath = Math.sin(this.t * 0.9);
    const rise = Math.sin(Math.PI * this.stir) ** 2;
    this.alive = this.living.paint(this.art.get(this.painting)!, map, {
      life, t: this.t, shown: this.shown, pulse: this.pulse, sky: this.weather.now, bow: this.weather.bow, runs: this.runs,
      heart: this.battle ? this.scene.arena : [this.hero.x, this.hero.y],
      // The Later is part of the painting.
      sleeper: this.scene.id === 'hollow' ? [{ at: [1270, 270, 330, 190], up: 3 * breath + 8 * rise }, { at: [1555, 295, 170, 145], up: 2 * Math.sin(this.t * 0.9 - 0.7) + 20 * rise }] : undefined,
    });
  }
  /** Ilo plays while the player plays, is glad when it went well, and passes the time when nothing happens. */
  private act(dt: number): void {
    if (this.out) this.come(dt, this.out);
    const { hero, kit, battle } = this;
    this.silent += dt;
    this.cheers = Math.max(0, this.cheers - dt);
    this.idle = this.waiting && !hero.moving && !battle && this.silent > 3 ? this.idle + dt : 0;
    if (this.calm) return;
    const plays = this.silent < 2.4;
    let ilo: Deed | null = this.cheers > 0 ? 'cheer' : plays ? 'play' : this.idle > 9 ? 'rest' : null;
    let fox: Deed | null = this.hushed ? null : plays || this.cheers > 0 ? 'sway' : this.idle > 15 ? 'rest' : null;
    if (this.idle > 21) this.idle = 0;
    if (!battle) {
      if (hero.moving) this.deeds.ilo.stop();
      if (kit.moving) this.deeds.kit.stop();
      // The films show them from the front, a little to one side. First they turn that way.
      this.turnIn -= dt;
      const step = this.turnIn <= 0;
      if (step) this.turnIn = 0.07;
      // Whoever listens must not hide the hands, so Ilo plays towards the open side.
      const beside = this.actors.find((a) => a.sprite && Math.abs(a.at[0] - hero.x) < 170 && Math.abs(a.at[1] - hero.y) < 90);
      if (hero.moving) this.before = null;
      else if (!ilo && !this.deeds.ilo.shown && this.before !== null) {
        if (step) hero.dir = turn(hero.dir, this.before);
        if (hero.dir === this.before) this.before = null;
      }
      const ready = (f: Figure): boolean => {
        const side: Dir = f === hero && beside ? (beside.at[0] > hero.x ? 7 : 1) : f.dir > 4 ? 7 : 1;
        if (f === hero && f.dir !== side) this.before ??= f.dir;
        if (f.dir === side) return !f.moving;
        if (step && !f.moving) f.dir = turn(f.dir, side);
        return false;
      };
      if (ilo && !ready(hero)) ilo = null;
      if (fox && !ready(kit)) fox = null;
    }
    this.deeds.ilo.tick(dt, ilo);
    this.deeds.kit.tick(dt, fox);
  }
  /** Draws what a figure does, over the standing drawing until it has taken over. */
  private doing(who: 'ilo' | 'kit', gait: Gait, x: number, y: number, h: number, flip: boolean): void {
    const s = this.deeds[who].shown;
    if (!s) return;
    const { g } = this;
    const { film } = s;
    const name = `${who} ${this.deeds[who].deed!}`;
    const pic = who === 'ilo' && this.coat ? this.dyed(this.coat, name) : this.pics.get(name)!;
    const k = h / gait.tall;
    const cell = (i: number) => g.drawImage(pic, (i % film.cols) * film.w, Math.floor(i / film.cols) * film.h, film.w, film.h, -film.x, -film.foot, film.w, film.h);
    g.save();
    g.translate(x, y);
    g.scale(flip ? -k : k, k);
    g.globalAlpha *= this.deeds[who].mix;
    cell(s.from);
    if (s.mix > 0.02) {
      g.globalAlpha *= s.mix;
      cell(s.to);
    }
    g.restore();
  }
  /** Whether this place has weather, and a picture that can show it. */
  get outside(): boolean {
    return this.alive;
  }
  /** The creature opposite does what only it does. */
  gesture(): void {
    const id = this.battle?.sprite;
    if (id === undefined) return;
    if (id && MOVES[id]) this.movesOf(id)?.mover.act();
    else this.stir = 1;
  }
  private animate(dt: number): void {
    for (const [id, m] of this.moving) {
      // Whoever has not been drawn for a while has left.
      if (this.t - m.used > 4) {
        this.moving.delete(id);
        continue;
      }
      if (!m.pic) continue;
      m.next -= dt;
      if (m.next <= 0) {
        m.mover.act();
        m.next = (this.battle ? 13 : 8) + Math.random() * 6;
      }
      m.mover.tick(dt, this.battle ? 1 - 0.45 * this.battle.calm : 1);
    }
  }
  private movesOf(id: string): Moving | null {
    if (this.calm || !MOVES[id]) return null;
    let m = this.moving.get(id);
    if (!m) {
      const made: Moving = (m = { mover: new Mover(MOVES[id]), pic: null, next: 3 + Math.random() * 4, close: false, used: this.t });
      this.moving.set(id, made);
      // Without its sheet, a creature is the still drawing it always was.
      const i = new Image();
      i.src = `./art/sprites/${id}-moves.webp`;
      i.decode().then(() => (made.pic = i), () => {});
    }
    m.used = this.t;
    return m;
  }
  /** Draws a creature standing at the origin, `h` tall. False while its sheet is still on the way. */
  private creature(id: string, h: number, close = false): boolean {
    const m = this.movesOf(id);
    if (!m?.pic) return false;
    if (close && !m.close) m.mover.act();
    m.close = close;
    const { g } = this;
    const { w, h: ch, cols, x, foot, tall } = m.mover.m;
    const k = h / tall;
    const { from, to, mix } = m.mover.shown;
    const cell = (i: number) => g.drawImage(m.pic!, (i % cols) * w, Math.floor(i / cols) * ch, w, ch, -x * k, -foot * k, w * k, ch * k);
    cell(from);
    if (mix > 0.02) {
      const a = g.globalAlpha;
      g.globalAlpha = a * mix;
      cell(to);
      g.globalAlpha = a;
    }
    return true;
  }
  /** The Later is part of the painting. Soft pieces of it are laid over themselves, and so it breathes. */
  private sleeper(): void {
    const { g } = this;
    if (this.calm) return;
    const piece = (key: string, src: CanvasImageSource, [x, y, rx, ry]: readonly number[]) => {
      let c = this.coats.get(key);
      if (!c) {
        c = sheet(rx! * 2, ry! * 2);
        const q = c.getContext('2d')!;
        q.drawImage(src, rx! - x!, ry! - y!, W, H);
        q.globalCompositeOperation = 'destination-in';
        q.scale(1, ry! / rx!);
        const f = q.createRadialGradient(rx!, rx!, rx! * 0.6, rx!, rx!, rx!);
        f.addColorStop(0, '#000');
        f.addColorStop(1, 'rgb(0 0 0 / 0)');
        q.fillStyle = f;
        q.fillRect(0, 0, rx! * 2, rx! * 2);
        this.coats.set(key, c);
      }
      return c;
    };
    const breath = Math.sin(this.t * 0.9);
    const rise = Math.sin(Math.PI * this.stir) ** 2;
    for (const [key, spot, up, grow, turn] of [
      ['back', [1270, 270, 330, 190], 2.5 * breath + 5 * rise, 0.011 * breath + 0.02 * rise, 0],
      ['head', [1555, 295, 170, 145], 2 * Math.sin(this.t * 0.9 - 0.7) + 16 * rise, 0.004 * breath + 0.03 * rise, 0.006 * Math.sin(this.t * 0.45) - 0.05 * rise],
    ] as const)
      for (const [name, src, a] of [['', this.art.get('hollow')!, 1], [' grey', this.grey.get('hollow')!, 1 - this.shown]] as const) {
        if (a < 0.01) continue;
        g.save();
        g.globalAlpha = a;
        g.translate(spot[0], spot[1] + spot[3] * 0.7 - up);
        g.rotate(turn);
        g.scale(1 + grow * 0.5, 1 + grow);
        g.drawImage(piece(key + name, src, spot), -spot[2], -spot[3] * 1.7);
        g.restore();
      }
  }

  private place(dpr: number, scale: number, x: number, y: number): void {
    const s = scale * dpr;
    this.g.setTransform(s, 0, 0, s, this.canvas.width / 2 - x * s, this.canvas.height / 2 - y * s);
  }
  /** The scene's `later` light has come. */
  late = false;
  private get painting(): string {
    return (this.late && this.scene.later?.art) || this.scene.art;
  }
  private backdrop(): void {
    const { g } = this;
    if (this.alive) {
      g.drawImage(this.living.canvas, 0, 0, W, H);
      if (this.bridged && this.scene.id === 'span') this.planks();
      if (this.flows && (!this.runs || this.scene.id === 'flats')) this.water();
      this.gears();
      return;
    }
    g.drawImage(this.art.get(this.painting)!, 0, 0, W, H);
    if (this.bridged && this.scene.id === 'span') this.planks();
    if (this.flows) this.water();
    this.gears();
    if (this.shown < 0.99) {
      g.globalAlpha = 1 - this.shown;
      g.drawImage(this.grey.get(this.painting)!, 0, 0);
      g.globalAlpha = 1;
    }
    if (this.scene.id === 'hollow') this.sleeper();
  }
  private gears(): void {
    if (this.millTurns && this.scene.id === 'village') for (const [x, y, r, dir] of [[776, 270, 33, 1], [748, 228, 26, -1], [703, 293, 34, -1]] as const) this.gear(x, y, r, dir);
  }
  private gear(x: number, y: number, r: number, dir: number): void {
    const { g } = this;
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.clip();
    g.translate(x, y);
    g.rotate(this.t * 0.6 * dir);
    g.translate(-x, -y);
    g.drawImage(this.art.get('village')!, 0, 0, W, H);
    if (this.alive && this.shown < 0.99) {
      g.globalAlpha *= 1 - this.shown;
      g.drawImage(this.grey.get('village')!, 0, 0);
    }
    g.restore();
  }
  /** The middle of the broken bridge, held up by two hands. */
  private planks(): void {
    const { g } = this;
    const [a, b, c, d] = [[1366, 420], [1506, 516], [1652, 424], [1506, 342]] as const; // near edge, then far edge
    const on = (u: number, v: number): [number, number] => [0, 1].map((k) => (a[k]! + (d[k]! - a[k]!) * u) * (1 - v) + (b[k]! + (c[k]! - b[k]!) * u) * v) as [number, number];
    for (let i = 0; i < 6; i++) {
      const bob = this.calm ? 0 : 2.5 * Math.sin(this.t * 1.6 + i);
      const u = i / 6 + 0.015;
      const path = [on(u, 0.02), on(u, 0.98), on(u + 0.135, 0.98), on(u + 0.135, 0.02)];
      g.beginPath();
      path.forEach(([x, y], k) => (k ? g.lineTo(x, y + bob) : g.moveTo(x, y + bob)));
      g.closePath();
      g.shadowColor = '#ffc861';
      g.shadowBlur = 16;
      g.fillStyle = `rgb(255 ${206 + 8 * (i % 2)} 112 / .9)`;
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = 'rgb(255 244 205 / .9)';
      g.lineWidth = 2;
      g.stroke();
    }
  }
  /** Bands of light that wander over the water. */
  private water(): void {
    const { g } = this;
    const poly = this.scene.sea!.poly;
    g.save();
    g.beginPath();
    poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.clip();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    const ys = poly.map((p) => p[1]);
    const top = Math.min(...ys);
    const t = this.calm ? 0 : this.t;
    for (let y = top, i = 0; y < Math.max(...ys); y += 17, i++) {
      g.strokeStyle = `rgb(190 245 235 / ${0.1 + 0.07 * Math.sin(t * 0.9 + i * 1.7)})`;
      g.lineWidth = 2 + 1.5 * Math.sin(i * 2.3 + t * 0.7);
      for (let x = -80 + ((i * 97 + t * (10 + (i % 3) * 5)) % 150); x < W; x += 150) {
        const long = 34 + 26 * Math.sin(i * 1.9 + x * 0.004);
        const bob = 5 * Math.sin(t * 1.3 + x * 0.01 + i);
        g.beginPath();
        g.moveTo(x, y + bob);
        g.quadraticCurveTo(x + long / 2, y + bob - 7, x + long, y + bob);
        g.stroke();
      }
    }
    g.restore();
  }
  private lights(): void {
    const { g } = this;
    g.globalCompositeOperation = 'lighter';
    for (const [i, [x, y]] of this.scene.lights.entries()) {
      const f = 0.75 + 0.18 * Math.sin(this.t * 2.1 + i * 2.4) + 0.07 * Math.sin(this.t * 9 + i);
      const r = 95 * f;
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgb(255 180 80 / ${0.42 * f * (0.25 + 0.75 * this.shown)})`);
      q.addColorStop(1, 'rgb(255 160 60 / 0)');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';
  }

  private drawWorld(dpr: number, dt: number): void {
    const { g, hero, kit } = this;
    this.scale = Math.max(innerWidth / W, innerHeight / H) * this.zoom * (this.places ? 1.35 : 1); // closer to a stage
    const vw = innerWidth / this.scale / 2;
    const vh = innerHeight / this.scale / 2;
    const clamp = (v: number, half: number, size: number) => (half * 2 >= size ? size / 2 : Math.min(size - half, Math.max(half, v)));
    const k = 1 - Math.exp(-dt * 3.2);
    // Ilo and whoever is out there should both be seen, but Ilo before anybody.
    const { out } = this;
    const both = out && !out.over;
    const eye = both ? hero.x + Math.max(-vw * 0.72, Math.min(vw * 0.72, (out.fig.x - hero.x) / 2)) : hero.x;
    this.cam.x = clamp(this.cam.x + (eye - this.cam.x) * k, vw, W);
    this.lift += (this.covered - this.lift) * k;
    let want = hero.y - 110 + this.lift * vh;
    // Go below the painted picture only as far as it takes to keep Ilo clear of an open panel.
    let low = Math.max(H - vh, hero.y + 50 - vh * (1 - 2 * this.lift));
    if (both && this.covered > 0.4) {
      // The strip above the page holds both of them, or at least Ilo.
      const strip = vh * 1.04;
      const [head, feet] = [hero.y - this.heroTall() - 16, hero.y + 34];
      const mid = (Math.min(head, out.fig.y - this.perilTall(out.fig.y) - 10) + Math.max(feet, out.fig.y + 26)) / 2;
      want = low = Math.max(feet - strip, Math.min(head, mid - strip / 2)) + vh;
    }
    this.cam.y = Math.min(low, Math.max(vh, this.cam.y + (want - this.cam.y) * k));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#041a1e';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.place(dpr, this.scale, this.cam.x, this.cam.y);
    this.backdrop();
    if (this.target) {
      const p = 1 + 0.12 * Math.sin(this.t * 6);
      g.strokeStyle = 'rgb(255 200 97 / .85)';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(this.target[0], this.target[1], 24 * p, 11 * p, 0, 0, 7);
      g.stroke();
    }
    const items: { y: number; draw: () => void }[] = [
      ...this.scene.fronts.map((f) => ({ y: f.base, draw: () => f.polys.forEach((p) => this.front(p)) })),
      ...(this.out ? [{ y: this.out.fig.y, draw: () => this.astray() }] : []),
      ...this.band(dt),
      ...(this.scene.props ?? []).map(({ pic, at: [x, y], h }) => ({ y, draw: () => {
        const i = this.pics.get(pic)!;
        const w = (i.width / i.height) * h;
        this.shadow(x, y - 4, w * 0.42);
        g.drawImage(i, x - w / 2, y - h + 6, w, h);
      } })),
      ...this.actors.filter((a) => a.sprite && a.id !== this.out?.plan.gone && !this.players.has(a.sprite) && !this.crowd.some((c) => c.id === a.sprite)).map((a) => ({ y: a.at[1], draw: () => this.actor(a) })),
      { y: hero.y, draw: () => this.ilo(hero.x, hero.y, this.heroTall(), hero) },
      { y: kit.y, draw: () => this.fox(kit.x, kit.y, this.kitTall(), kit) },
    ];
    items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
    if (this.out) this.veil();
    this.lights();
    this.rain(dt, this.cam.x - vw, this.cam.y - vh, vw * 2, vh * 2);
    this.drift(dt, this.cam.x - vw, this.cam.y - vh, vw * 2, vh * 2);
    for (const a of this.actors) {
      let top = a.at[1] - (a.sprite ? this.height(a) + (a.float ? 40 : 0) : 60) - 16;
      // A name must not cover Ilo standing right behind.
      const head = hero.y - this.heroTall() - 14;
      if (a.sprite && Math.abs(hero.x - a.at[0]) < 90 && top - 40 / this.scale < hero.y && top > head) top = head;
      if (a === this.near && this.covered < 0.5) this.label(a.name, a.at[0], top);
      else if (!both && !this.players.size && !this.crowd.length && this.marks.has(a.id)) this.mark(a.at[0], top);
    }
    for (const e of this.scene.exits) {
      const x = Math.min(W - 170, Math.max(170, e.x + e.w / 2));
      if (Math.hypot(hero.x - e.x - e.w / 2, hero.y - e.y - e.h / 2) < 430) this.label(e.x > W / 2 ? `${e.label} \u2192` : `\u2190 ${e.label}`, x, Math.min(H - 40, e.y + e.h + 40));
    }
  }
  /** The people who play along, and those who listen. */
  private band(dt: number): { y: number; draw: () => void }[] {
    const { g, players } = this;
    for (const m of this.troupe) if (!players.has(m.id)) players.set(m.id, { at: this.spot(), here: 0, size: m.size, rests: m.rests });
    for (const [id, p] of players) {
      const m = this.troupe.find((x) => x.id === id);
      if (m) p.rests = m.rests;
      p.here = Math.max(0, Math.min(1, p.here + (m ? dt : -dt) / 0.6));
      if (!m && !p.here) players.delete(id);
    }
    const beat = this.pace && !this.calm ? (performance.now() - this.pace.t0) / this.pace.beat : null;
    return [
      ...[...players].map(([id, p], i) => ({ y: p.at[1], draw: () => {
        const pic = this.pics.get(`band ${id}`)!;
        const [x, y] = p.at;
        const k = (this.scene.tall(y) * p.size) / 310;
        // On the beat they are low, between two beats they come up, and every second one leans the other way.
        const b = beat === null || p.rests || beat < 0 ? null : beat;
        const up = b === null ? 0.004 * Math.sin(this.t * 1.8 + i) : 0.022 * Math.abs(Math.sin(Math.PI * b));
        g.save();
        g.globalAlpha = p.here * (p.rests ? 0.55 : 1);
        this.shadow(x, y - 4, pic.width * k * 0.42);
        g.translate(x, y + 6);
        g.scale(x > this.hero.x + 10 ? -k : k, k * (1 + up));
        g.transform(1, 0, b === null ? 0 : 0.02 * Math.sin(Math.PI * b + i), 1, 0, 0);
        g.drawImage(pic, -pic.width / 2, -pic.height);
        g.restore();
      } })),
      ...this.crowd.map((c, i) => ({ y: c.at[1], draw: () => {
        c.age += dt;
        const [x, y] = c.at;
        const h = this.scene.tall(y) * (SMALL[c.id] ?? 1);
        const hop = beat === null || this.calm ? 0 : 3 * Math.abs(Math.sin((Math.PI * (beat + (i % 2))) / 2));
        g.save();
        g.globalAlpha = Math.min(1, c.age / 0.8);
        this.shadow(x, y, h * 0.27);
        this.walker(this.pics.get(`${c.id} walk`)!, GAITS[c.id]!, x, y - hop, h, { ...standing(1), dir: dirOf(this.hero.x - x, (this.hero.y - y) * 2) });
        g.restore();
      } })),
    ];
  }
  /** A free place on the ground beside Ilo, and not on top of anybody. */
  private spot(): Pt {
    const { hero, scene, players } = this;
    const taken = [...players.values()].map((p) => p.at);
    const set = this.places?.[taken.length];
    if (set) return [set[0], set[1]];
    const others = this.actors.filter((a) => a.sprite && !this.troupe.some((m) => m.id === a.sprite)).map((a) => a.at);
    const free = (x: number, y: number, gap: number) => inside(scene.floor, x, y) && !scene.blocks.some((b) => inside(b, x, y)) && ![...taken, ...others].some(([a, b]) => Math.hypot(a - x, (b - y) * 1.4) < gap);
    // To the left and right of Ilo, and a little behind. Nobody hides anybody, and Ilo least of all.
    for (const gap of [112, 88, 60, 0]) for (const r of [125, 165, 205, 250, 300]) for (const a of [14, 166, 42, 138, -10, 190, 60, 120]) {
      const x = hero.x + r * Math.cos((a * Math.PI) / 180);
      const y = hero.y - r * 0.62 * Math.sin((a * Math.PI) / 180);
      if (Math.abs(x - hero.x) > 70 && free(x, y, gap)) return [x, y];
    }
    const n = taken.length;
    return [hero.x + (n % 2 ? 1 : -1) * (100 + 30 * n), hero.y - 20 * n];
  }
  private height(a: Actor): number {
    return this.scene.tall(a.at[1]) * (a.sprite?.startsWith('flower') ? 0.46 : a.size ?? 1);
  }
  private front(poly: Poly): void {
    const { g } = this;
    g.save();
    g.beginPath();
    poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.clip();
    this.backdrop();
    g.restore();
  }
  /** The storm is as strong as the way that is left. */
  private brew(): void {
    if (!this.out) return;
    const { now } = this.weather;
    const { plan, storm } = this.out;
    for (const key of ['wind', 'mist', 'rain', 'sun'] as const) {
      const worst = plan.storm[key];
      if (worst !== undefined) now[key] += (worst - now[key]) * storm * storm;
    }
  }
  private come(dt: number, o: NonNullable<WorldView['out']>): void {
    const { plan, fig } = o;
    const left = plan.at - o.part;
    o.part += Math.sign(left) * Math.min(Math.abs(left), dt * 0.075);
    o.storm += ((o.over ? 0 : 1 - o.part * 0.92) - o.storm) * (1 - Math.exp(-dt * 0.9));
    o.here = Math.max(0, Math.min(1, o.here + (o.over ? -dt : dt) / 0.9));
    if (o.over && !o.here && o.storm < 0.02) this.out = null;
    const { path } = plan;
    const p = o.part * (path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(p));
    const [a, b] = [path[i]!, path[i + 1]!];
    const to: Pt = [a[0] + (b[0] - a[0]) * (p - i), a[1] + (b[1] - a[1]) * (p - i)];
    const [dx, dy] = [to[0] - fig.x, to[1] - fig.y];
    fig.moving = Math.abs(left) > 1e-3;
    fig.rest = fig.moving ? 0 : Math.min(1, fig.rest + dt / 0.16);
    if (fig.moving && !plan.boat) {
      fig.dir = dirOf(dx, dy, fig.dir);
      fig.stride += strides(GAITS[plan.who]!, this.perilTall(fig.y), dx, dy);
    }
    fig.x = to[0];
    fig.y = to[1];
  }
  private perilTall(y: number): number {
    return this.scene.tall(y) * this.out!.plan.size;
  }
  private astray(): void {
    const { g } = this;
    const { plan, fig, storm, here } = this.out!;
    const h = this.perilTall(fig.y);
    g.save();
    g.globalAlpha = here;
    if (!plan.boat) {
      this.shadow(fig.x, fig.y, h * 0.27);
      this.walker(this.pics.get(`${plan.who} walk`)!, GAITS[plan.who]!, fig.x, fig.y, h, fig);
      return g.restore();
    }
    const pic = this.pics.get(plan.who)!;
    const w = (h * pic.width) / pic.height;
    const swell = plan.storm.rain ? 0.35 + storm : 0.35;
    this.shadow(fig.x, fig.y - h * 0.08, w * 0.6, 0.5);
    g.save();
    g.translate(fig.x, fig.y + (this.calm ? 0 : 9 * swell * Math.sin(this.t * 1.5)));
    if (!this.calm) g.rotate(0.05 * swell * Math.sin(this.t * 1.5 - 0.9));
    g.drawImage(pic, -w / 2, -h, w, h);
    g.restore();
    g.restore();
  }
  /** Fog, snow or plain darkness, with a hole in it wherever there is a light. */
  private veil(): void {
    const { plan, fig, storm, here } = this.out!;
    const { g, hero, fog } = this;
    const f = fog.getContext('2d')!;
    f.globalCompositeOperation = 'copy';
    f.fillStyle = `rgb(${plan.veil.colour} / ${plan.veil.most * Math.min(1, storm)})`;
    f.fillRect(0, 0, fog.width, fog.height);
    f.globalCompositeOperation = 'destination-out';
    const lamps = [[hero.x, hero.y - 70, 330, 1], [fig.x, fig.y - 50, 190 + 90 * (1 - storm), 0.85]] as const;
    for (const [x, y, r, a] of lamps) {
      const q = f.createRadialGradient(x / 8, y / 8, 0, x / 8, y / 8, r / 8);
      q.addColorStop(0, `rgb(0 0 0 / ${a})`);
      q.addColorStop(0.45, `rgb(0 0 0 / ${a * 0.6})`);
      q.addColorStop(1, 'rgb(0 0 0 / 0)');
      f.fillStyle = q;
      f.fillRect(0, 0, fog.width, fog.height);
    }
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(fog, 0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(fig.x, fig.y - 60, 0, fig.x, fig.y - 60, 170);
    glow.addColorStop(0, `rgb(255 190 90 / ${0.34 * here * (0.5 + 0.5 * storm)})`);
    glow.addColorStop(1, 'rgb(255 170 60 / 0)');
    g.fillStyle = glow;
    g.fillRect(fig.x - 170, fig.y - 230, 340, 340);
    g.restore();
  }
  private shadow(x: number, y: number, w: number, a = 0.42): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.scale(1, GROUND * 0.8);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, w);
    q.addColorStop(0, `rgb(10 16 30 / ${a})`);
    q.addColorStop(1, 'rgb(10 16 30 / 0)');
    g.fillStyle = q;
    g.fillRect(-w, -w, w * 2, w * 2);
    g.restore();
  }
  /** Drawn heights, which also decide how far a stride carries. */
  heroTall(): number {
    return this.scene.tall(this.hero.y) * 1.06;
  }
  kitTall(): number {
    return this.scene.tall(this.kit.y) * 0.5;
  }
  private walker(pic: HTMLImageElement | HTMLCanvasElement, gait: Gait, x: number, y: number, h: number, f: Pick<Figure, 'dir' | 'moving' | 'stride' | 'rest'>): void {
    const { g } = this;
    const { row, flip } = rowOf(f.dir);
    const k = h / gait.tall;
    const breath = f.moving || this.calm ? 1 : 1 + 0.007 * f.rest * Math.sin(this.t * 2);
    const frame = (col: number) => g.drawImage(pic, col * gait.w, row * gait.h, gait.w, gait.h, -gait.w / 2, -gait.feet, gait.w, gait.h);
    g.save();
    g.translate(x, y);
    g.scale(flip ? -k : k, k * breath);
    if (f.moving || f.rest < 1) frame(1 + (Math.floor(f.stride * gait.frames) % gait.frames));
    if (!f.moving) {
      g.globalAlpha *= f.rest;
      frame(0);
    }
    g.restore();
  }
  private ilo(x: number, y: number, h: number, f: Figure): void {
    this.shadow(x, y, h * 0.27);
    if (this.deeds.ilo.mix < 1) this.walker(this.coat ? this.dyed(this.coat) : this.pics.get('ilo')!, ILO, x, y, h, f);
    this.doing('ilo', ILO, x, y, h, f.dir > 4);
  }
  private fox(x: number, y: number, h: number, f: Figure, glow = 0.3): void {
    const { g } = this;
    if (this.hushed) glow = 0;
    this.shadow(x, y, h * 0.5, 0.32);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const q = g.createRadialGradient(x, y - h / 2, 0, x, y - h / 2, h * 1.5);
    q.addColorStop(0, `rgb(255 190 80 / ${glow})`);
    q.addColorStop(1, 'rgb(255 170 60 / 0)');
    g.fillStyle = q;
    g.fillRect(x - h * 2, y - h * 2, h * 4, h * 4);
    g.restore();
    g.save();
    if (this.hushed) g.filter = 'saturate(.35) brightness(.8)';
    if (this.deeds.kit.mix < 1) this.walker(this.pics.get('kit')!, KIT, x, y, h, f);
    this.doing('kit', KIT, x, y, h, f.dir > 4);
    g.restore();
  }
  private actor(a: Actor): void {
    const { g } = this;
    const pic = this.pics.get(a.sprite!)!;
    const h = this.height(a);
    const w = (h * pic.width) / pic.height;
    const phase = this.t * (HOP[a.id] ?? HOVER[a.id] ?? 1.7) + a.at[0];
    const lift = a.float ? 24 + 9 * Math.sin(phase) : HOP[a.id] && !this.moving.get(a.sprite!)?.pic ? Math.abs(Math.sin(phase)) * 9 : 0;
    // People are drawn facing right, creatures facing left. Everyone looks at Ilo.
    const side = this.hero.x - a.at[0];
    if (!a.sprite!.startsWith('flower') && Math.abs(side) > 24) this.turned.set(a.id, side < 0 !== LEFT_FACING.includes(a.id));
    const turned = this.turned.get(a.id) ?? false;
    this.shadow(a.at[0], a.at[1], w * 0.5, a.float ? 0.25 : 0.4);
    const pose = a.walks ? a.walks.pose : 1;
    if (a.walks && pose < 1) {
      // On their way, or just turning. The idle drawing fades in over the standing one, and only then takes over.
      g.save();
      g.globalAlpha = Math.min(1, 2 - 2 * pose);
      this.walker(this.pics.get(`${a.sprite} walk`)!, GAITS[a.sprite!]!, a.at[0], a.at[1], h, a.walks);
      g.restore();
      if (!pose) return;
    }
    g.save();
    g.globalAlpha = Math.min(1, pose * 2);
    g.translate(a.at[0], a.at[1] - lift + 4);
    g.scale(turned ? -1 : 1, 1);
    const close = Math.hypot(side, this.hero.y - a.at[1]) < 190;
    if (this.creature(a.sprite!, h, close)) { /* drawn */ }
    else if (this.calm || !this.puppets.villager(g, a.id, pic as HTMLImageElement, h, this.scale * this.canvas.width / innerWidth, close)) {
      g.scale(1, 1 + (this.calm ? 0 : 0.009 * Math.sin(phase)));
      g.drawImage(pic, -w / 2, -h, w, h);
    }
    g.restore();
  }
  /** The face of whoever is speaking, on its own small canvas. */
  face(out: HTMLCanvasElement, who: string): void {
    const pic = this.faces.get(who);
    if (pic) this.puppets.face(out, who, pic, this.calm);
  }
  private label(text: string, x: number, y: number): void {
    const { g } = this;
    // Always the same size on the screen, however far away the view is.
    g.save();
    g.translate(x, y);
    g.scale(1 / this.scale, 1 / this.scale);
    g.font = '23px Marcellus, serif';
    g.textAlign = 'center';
    const w = g.measureText(text).width + 32;
    g.fillStyle = 'rgb(4 26 30 / .86)';
    g.beginPath();
    g.roundRect(-w / 2, -34, w, 42, 8);
    g.fill();
    g.fillStyle = '#fdf3df';
    g.fillText(text, 0, -5);
    g.restore();
  }
  private mark(x: number, y: number): void {
    const { g } = this;
    const lift = this.calm ? 0 : 6 * Math.sin(this.t * 3);
    g.font = '46px "Noto Music", serif';
    g.textAlign = 'center';
    g.lineWidth = 6;
    g.strokeStyle = 'rgb(4 26 30 / .9)';
    g.strokeText('\u266A', x, y + lift);
    g.fillStyle = '#ffc861';
    g.fillText('\u266A', x, y + lift);
  }

  /** Falling drops, and the small rings they leave on the stones. */
  private rain(dt: number, x: number, y: number, w: number, h: number): void {
    const { g } = this;
    const { rain, wind } = this.weather.now;
    if (!this.alive || (rain < 0.03 && !this.drops.length)) return;
    if (this.weather.falls === 'snow') return;
    const lean = -0.1 - 0.16 * wind;
    if (rain >= 0.03) {
      for (let n = rain * dt * 700 * ((w * h) / (W * H)); n > Math.random(); n--) this.drops.push({ x: x + Math.random() * w * 1.2, y: y + Math.random() * h, age: 0, ring: Math.random() < 0.55 });
      if (this.drops.length > 600) this.drops.splice(0, this.drops.length - 600);
    }
    this.drops = this.drops.filter((d) => (d.age += dt) < (d.ring ? 0.62 : 0.26));
    g.save();
    g.lineCap = 'round';
    for (const d of this.drops) {
      if (d.age < 0.26) {
        // Each one ends exactly where its ring opens.
        const up = (0.26 - d.age) * 1500;
        g.globalAlpha = 0.34;
        g.strokeStyle = '#dcebf2';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(d.x - up * lean, d.y - up);
        g.lineTo(d.x - (up + 46) * lean, d.y - up - 46);
        g.stroke();
      } else if (inside(this.scene.floor, d.x, d.y)) {
        const k = (d.age - 0.26) / 0.36;
        g.globalAlpha = 0.5 * (1 - k);
        g.strokeStyle = '#e8f4f8';
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(d.x, d.y, 2 + 11 * k, (2 + 11 * k) * GROUND * 0.7, 0, 0, 7);
        g.stroke();
      }
    }
    g.restore();
  }
  private drift(dt: number, x: number, y: number, w: number, h: number): void {
    const { g } = this;
    const gust = this.alive ? this.weather.now.wind : 0.3;
    const snows = this.alive && this.weather.falls === 'snow' ? this.weather.now.rain : 0;
    const want = this.calm ? 0 : Math.round(34 + 40 * gust + 210 * snows);
    const drifting = this.motes.filter((m) => m.kind === 'petal' || m.kind === 'dust').length;
    for (let n = drifting; n < Math.min(want, drifting + 1 + Math.round(4 * snows)); n++) {
      const petal = Math.random() < 0.7 * snows + 0.25 + 0.4 * this.shown;
      this.motes.push({ x: x + Math.random() * w * 1.1, y: y + Math.random() * h * 0.8, vx: petal ? -22 - Math.random() * 26 : -4, vy: petal ? 16 + Math.random() * 20 : -7, life: 5 + Math.random() * 5, age: 0, kind: petal ? 'petal' : 'dust', size: petal ? 5 + Math.random() * 4 : 1.5 + Math.random() * 2, hue: 8 + Math.random() * 10 });
    }
    this.motes = this.motes.filter((m) => (m.age += dt) < m.life);
    for (const m of this.motes) {
      m.x += (m.vx * (m.kind === 'petal' ? 0.4 + 2 * gust : 1) + Math.sin(this.t * 1.3 + m.size * 9) * 14) * dt;
      m.y += m.vy * dt;
      const a = Math.min(1, m.age * 2, (m.life - m.age) * 0.9);
      if (m.kind === 'note') {
        g.globalAlpha = a;
        g.font = `${m.size}px "Noto Music", serif`;
        g.fillStyle = '#ffd98a';
        g.fillText('\u266A', m.x, m.y);
      } else if (m.kind === 'petal') {
        g.save();
        g.globalAlpha = a * 0.85;
        g.translate(m.x, m.y);
        g.rotate(this.t + m.size * 5);
        g.fillStyle = this.scene.isle === 'peaks' ? 'hsl(205 60% 96%)' : `hsl(${m.hue} 85% 78%)`;
        g.beginPath();
        g.ellipse(0, 0, m.size, m.size * 0.55 * Math.abs(Math.cos(this.t * 1.7 + m.size)) + 1, 0, 0, 7);
        g.fill();
        g.restore();
      } else {
        g.globalAlpha = a * 0.8;
        g.fillStyle = `hsl(${m.kind === 'spark' ? m.hue : 45} 100% 78%)`;
        g.beginPath();
        g.arc(m.x, m.y, m.size, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  /** From 0 to 1, how much of the guard can be seen. */
  private shield = 0;
  /** What the great ones do with the light: a guard around them, a ring when they change, a glow at the end. Around Ilo, the flow. */
  private omens(b: BattleView, x: number, y: number, size: number, ix: number, iy: number, h: number): void {
    const { g } = this;
    const ring = (r: number, alpha: number, width: number, colour: string) => {
      g.globalAlpha = Math.max(0, Math.min(1, alpha));
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.ellipse(x, y, r, r, 0, 0, 7);
      g.stroke();
    };
    if (b.finale) {
      const q = g.createRadialGradient(x, y, 0, x, y, size * 1.5);
      const a = 0.2 + 0.08 * Math.sin(this.t * 2);
      q.addColorStop(0, `rgb(255 214 130 / ${a})`);
      q.addColorStop(1, 'rgb(255 200 100 / 0)');
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = q;
      g.fillRect(x - size * 1.5, y - size * 1.5, size * 3, size * 3);
      g.globalCompositeOperation = 'source-over';
    }
    if (this.shield > 0.02) {
      const r = size * (1.04 + 0.02 * Math.sin(this.t * 1.8)) * (1.25 - 0.25 * this.shield);
      const q = g.createRadialGradient(x, y, r * 0.55, x, y, r);
      q.addColorStop(0, 'rgb(190 225 245 / .04)');
      q.addColorStop(0.85, 'rgb(190 225 245 / .2)');
      q.addColorStop(1, 'rgb(225 242 255 / .5)');
      g.globalAlpha = this.shield;
      g.fillStyle = q;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.setLineDash([r * 0.5, r * 0.16]);
      g.lineDashOffset = this.calm ? 0 : -this.t * 26;
      ring(r, this.shield * 0.8, 3, '#e6f4ff');
      g.setLineDash([]);
    }
    if (b.turn > 0) for (const k of [0, 0.18]) {
      const p = 1 - b.turn - k;
      if (p > 0) ring(size * (0.3 + p * 3), (1 - p) * 0.8, 10 * (1 - p) + 1, '#ffd98c');
    }
    // One note circles Ilo for each clean phrase.
    g.textAlign = 'center';
    g.font = `${h * 0.2}px 'Noto Music', serif`;
    for (let i = 0; i < b.flow; i++) {
      const a = (this.calm ? 0 : this.t * 1.1) + (i * Math.PI * 2) / 3;
      g.globalAlpha = 0.65 + 0.35 * Math.sin(a);
      g.fillStyle = '#ffd37a';
      g.shadowColor = '#ffb84d';
      g.shadowBlur = 14;
      g.fillText('\u266a', ix + Math.cos(a) * h * 0.38, iy - h * 0.55 + Math.sin(a) * h * 0.1);
      g.shadowBlur = 0;
    }
    g.globalAlpha = 1;
  }
  /** An encounter: the camera moves in, Ilo and Kit on the left, the creature on the right. */
  private drawBattle(dpr: number, dt: number): void {
    const { g } = this;
    const b = this.battle!;
    b.wobble = Math.max(0, b.wobble - dt * 1.6);
    // Everybody moves up a little while the page with the notes is open.
    this.lift += (this.covered - this.lift) * (1 - Math.exp(-dt * 3.2));
    b.glow = Math.max(0, b.glow - dt * 0.9);
    b.turn = Math.max(0, b.turn - dt * 0.55);
    this.shield += ((b.guard ? 1 : 0) - this.shield) * Math.min(1, dt * 5);
    const giant = b.sprite === null;
    const { s, vw, vh, fx, fy } = this.stage();
    const drift = this.calm ? 0 : Math.sin(this.t * 0.25) * 12 + Math.sin(this.t * 47) * 16 * Math.max(0, b.turn - 0.6);
    this.place(dpr, s, fx + drift, fy);
    this.backdrop();
    const left = fx - vw / 2;
    const foot = giant ? fy + vh * 0.08 : this.scene.arena[1];
    const h = vh * 0.42;
    this.ilo(left + vw * 0.2, foot, h, standing(1));
    this.fox(left + vw * 0.32, foot + 22, h * 0.48, standing(1), 0.3 + 0.4 * b.glow);
    if (b.sprite === 'mirror') {
      // Your own reflection, silver at first. The calmer it is, the more of you comes back.
      const x = left + vw * 0.7 + Math.sin(b.wobble * 26) * b.wobble * 16;
      this.shadow(x, foot, h * 0.27, 0.25);
      g.save();
      g.translate(x, foot);
      g.scale(-1, 1);
      for (const [pic, a] of [[this.coat ? this.dyed(this.coat) : this.pics.get('ilo')!, b.calm], [this.silver(), 0.85 * (1 - b.calm)]] as const) {
        g.globalAlpha = a;
        // Like a picture on water: it trembles a little, and breaks up for a moment when it answers.
        const amp = this.calm ? 0 : (1.2 + 8 * Math.sin(Math.PI * this.stir) ** 2) * (1 - 0.7 * b.calm);
        const q = this.pool.getContext('2d')!;
        const { width: pw, height: ph } = this.pool;
        const k = ph / (h * 1.4);
        q.clearRect(0, 0, pw, ph);
        this.g = q;
        for (let y = 0; y < ph; y += 4) {
          q.save();
          q.beginPath();
          q.rect(0, y, pw, 4);
          q.clip();
          q.setTransform(k, 0, 0, k, pw / 2, ph * 0.88);
          this.walker(pic, ILO, amp * Math.sin(y * 0.026 - this.t * 3.4), 0, h, standing(1));
          q.restore();
        }
        this.g = g;
        g.drawImage(this.pool, -pw / 2 / k, -ph * 0.88 / k, pw / k, ph / k);
      }
      g.restore();
    } else if (b.sprite) {
      const pic = this.pics.get(b.sprite)!;
      const fh = h * (GREAT[b.sprite] ?? 0.86);
      const w = (fh * pic.width) / pic.height;
      const x = left + vw * 0.7 + Math.sin(b.wobble * 26) * b.wobble * 16;
      const speed = (HOP[b.sprite] ?? 0) * 0.86 * (1 - 0.8 * b.calm);
      const lift = HOVER[b.sprite] ? 26 + 10 * Math.sin(this.t * HOVER[b.sprite]!) : HOP[b.sprite] && !this.moving.get(b.sprite)?.pic ? Math.abs(Math.sin(this.t * speed)) * 14 * (1 - b.calm) : 0;
      this.shadow(x, foot, w * 0.5);
      g.save();
      g.translate(x, foot - lift);
      if (!this.creature(b.sprite, fh)) {
        g.scale(1, 1 + 0.015 * Math.sin(this.t * 1.7));
        g.drawImage(pic, -w / 2, -fh, w, fh);
      }
      g.restore();
    }
    this.omens(b, giant ? 1500 : left + vw * 0.7, giant ? 330 : foot - h * 0.55, giant ? h * 0.95 : h * 0.72 * Math.max(1, GREAT[b.sprite!] ?? 1), left + vw * 0.2, foot, h);
    if (b.glow > 0) {
      g.globalCompositeOperation = 'lighter';
      const gx = giant ? 1500 : left + vw * 0.7;
      const gy = giant ? 330 : foot - h * 0.5;
      const q = g.createRadialGradient(gx, gy, 0, gx, gy, h * 1.1);
      q.addColorStop(0, `rgb(255 205 110 / ${0.55 * b.glow})`);
      q.addColorStop(1, 'rgb(255 190 90 / 0)');
      g.fillStyle = q;
      g.fillRect(gx - h * 1.2, gy - h * 1.2, h * 2.4, h * 2.4);
      g.globalCompositeOperation = 'source-over';
    }
    this.lights();
    this.rain(dt, left, fy - vh / 2, vw, vh);
    this.drift(dt, left, fy - vh / 2, vw, vh);
  }
  /** Something went well. */
  cheer(): void {
    this.cheers = 1.2;
    this.silent = 99;
  }
  /** Somebody played a note. */
  hear(): void {
    this.silent = this.cheers = 0;
    this.puppets.hear();
    this.pulse = 1;
  }
  /** Notes float from Ilo during an encounter or a piece. */
  sing(): void {
    this.hear();
    if (!this.battle) return this.burst(this.hero.x, this.hero.y - this.scene.tall(this.hero.y), 'note');
    const { vw, vh, fx, fy } = this.stage();
    this.burst(fx - vw * (0.22 + Math.random() * 0.1), fy - vh * 0.12, 'note');
  }
  private stage(): { s: number; vw: number; vh: number; fx: number; fy: number } {
    const giant = this.battle!.sprite === null;
    const s = Math.max(innerWidth / (giant ? 1500 : 1180), innerHeight / (giant ? 849 : 668));
    const vw = innerWidth / s;
    const vh = innerHeight / s;
    const [ax, ay] = this.scene.arena;
    const fx = Math.min(W - vw / 2 - 14, Math.max(vw / 2 + 14, giant ? 1240 : ax));
    // Both sides stand a little below the middle of the picture, on the line of the arena.
    const fy = giant ? vh / 2 + 70 : Math.min(H - vh / 2 - 4, Math.max(vh / 2 + 4, ay - vh * (innerWidth < 760 ? 0 : 0.08) + vh * 0.3 * this.lift));
    return { s, vw, vh, fx, fy };
  }

  /** Ilo as the old mirror sees them: only the standing pose is needed. */
  private silver(): HTMLCanvasElement {
    const done = this.coats.get('silver');
    if (done) return done;
    const c = sheet(ILO.w, (this.pics.get('ilo') as HTMLImageElement).height);
    const g = c.getContext('2d')!;
    g.filter = 'grayscale(1) brightness(1.35) contrast(.9)';
    g.drawImage(this.pics.get('ilo')!, 0, 0);
    g.filter = 'none';
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgb(120 170 230 / .38)';
    g.fillRect(0, 0, c.width, c.height);
    this.coats.set('silver', c);
    return c;
  }
  /** Repaints the teal of the coat and leaves skin, brass and leather alone. */
  private dyed(coat: ItemId, name = 'ilo'): HTMLCanvasElement {
    const done = this.coats.get(`${coat} ${name}`);
    if (done) return done;
    const src = this.pics.get(name) as HTMLImageElement;
    const c = sheet(src.width, src.height);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const p = d.data;
    const [degrees, light] = COAT_DYE[coat]!;
    const hue = degrees / 60;
    const f = 1 - Math.abs((hue % 2) - 1);
    const [r1, g1, b1] = ([[1, f, 0], [f, 1, 0], [0, 1, f], [0, f, 1], [f, 0, 1], [1, 0, f]] as const)[Math.floor(hue) as 0]!;
    for (let i = 0; i < p.length; i += 4) {
      const [r, gr, b] = [p[i]!, p[i + 1]!, p[i + 2]!];
      if (!p[i + 3] || b <= r + 6 || gr <= r) continue;
      const hi = Math.min(255, Math.max(gr, b) * light);
      const sat = (hi - r) / hi;
      const lo = hi * (1 - sat * 0.85);
      p[i] = lo + (hi - lo) * r1;
      p[i + 1] = lo + (hi - lo) * g1;
      p[i + 2] = lo + (hi - lo) * b1;
    }
    g.putImageData(d, 0, 0);
    this.coats.set(`${coat} ${name}`, c);
    return c;
  }
}
