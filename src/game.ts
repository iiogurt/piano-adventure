import { BANDSTAND, CHAIR_NAMES, guests, joined, lineOf, MUSICIANS, names, newcomers, seated, SET_LENGTH } from './content/band';
import { Band } from './audio/band';
import { readChords } from './core/harmony';
import { CHAIRS, type Chair } from './core/ensemble';
import type { AudioEngine } from './audio/engine';
import type { Score } from './audio/score';
import { ARRIVE, OPENING, TALK, type Speaker, type Stage } from './content/story';
import { LAMB, battleTask, finishTask, hands, JACQUES_LEFT, MOONLIGHT, JACQUES, ODE, ODE_TWINS, TORN, freshSigns, QUEST_TASKS, SONGBOOK, tune, VESPER, type Task, LARK_BOOK, LARK_SONGS, type LarkSong } from './content/tasks';
import { colour, FOES, HOME, quests, ribbons, opened, closed, SCENES, walls, type Actor, type Isle } from './content/world';
import { LIVES } from './content/life';
import { canFinish, FLOW, inFinale, intentOf, MOVES, phaseOf, startFight, takeTurn, type Fight, type MoveId } from './core/battle';
import { Ground, type Pt } from './core/nav';
import { Roamer } from './core/roam';
import { due, FRIEND_IDS, friends, FRIENDS, isOpen, LIVELY, meet, meeting, PRIZES, seals, WAYS, type FriendId, type Way } from './core/rematch';
import { buy, CHARMS, COATS, isKept, ITEMS, level, maxCourage, newRpg, PATH_GIFT, PATHS, pathPoints, SHEETS, use, type ItemId, type Rpg, type SceneId, WON } from './core/rpg';
import type { Step } from './core/phrase';
import { STYLES, type BeatSetting } from './core/beats';
import type { Names, Save } from './core/save';
import { calendar, dayOf, doneToday, EMBER, light, PARTS, remember, shapeOf, stubborn, WARM_UP, warmUp } from './core/daily';
import { grow, SKILLS, type Skill } from './core/skills';
import { PRIZES as RIBBON_PRIZES, type GameId, type LevelNo } from './core/arcade';
import { GAITS } from './content/gaits';
import { dirOf, GROUND, ground, ILO, KIT, strides, turn } from './core/walk';
import { Arcade } from './ui/arcade';
import { RescueStage } from './ui/rescue';
import { RivalDuel } from './ui/rival';
import { PLACES, type LarkPlace } from './content/lark';
import { RESCUE_IDS, RESCUES, type RescueId } from './content/rescues';
import { Choice, type Option } from './ui/choice';
import { bar, esc } from './ui/html';
import { Importer } from './ui/import';
import { ownSteps, writeMidiFile } from './core/smf';
import { STANDARDS, type StandardId } from './core/take';
import { Performer, type Played } from './ui/perform';
import type { Setup } from './ui/setup';
import type { WorldView } from './ui/view';

const NAMES: Record<Speaker, string> = { lark: 'Lark', odile: 'Odile', moss: 'Moss', knack: 'The Knack', kit: 'Kit', ilo: 'Ilo', brill: 'Oma Brill', barto: 'Barto', pim: 'Pim', senn: 'Senn', later: 'The Later', tarn: 'Tarn', wren: 'Wren', tib: 'Tib', mirror: 'The Mirror', hollis: 'Hollis', quill: 'Quill', fenn: 'Fenn', quarrel: 'The Quarrel', lin: 'Left', rin: 'Right', nima: 'Nima', blank: 'The Blank', marlo: 'Marlo', nerea: 'Nerea', perrin: 'Perrin', flawless: 'The Flawless', maren: 'Maren', juno: 'Juno', vesper: 'Vesper', tale: '' };
const $ = (id: string) => document.getElementById(id)!;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const TABS = ['Quests', 'Ilo', 'Bag', 'Songbook', 'Practice', 'Sound', 'Instrument', 'Band'] as const;
type Tab = (typeof TABS)[number];
/** Thrown to walk out of a conversation, and caught where the scene began. */
const LEFT = Symbol('left');
/** Both want one whole song, so Melody carries on where it stopped. */
const BOSS_SONG: Record<string, { title: string; goal: string; phrases: Step[][]; meter?: number }> = {
  knack: { title: 'Mary Had a Little Lamb', goal: 'Five fingers, one whole song.', phrases: LAMB },
  later: { title: 'Ode to Joy', goal: 'The song it has been waiting for.', phrases: ODE.map((p) => tune(p)) },
  mirror: { title: 'Moonlight and its echo', goal: 'Say it out loud. Then answer yourself, softly.', phrases: MOONLIGHT },
  quarrel: { title: 'Frère Jacques', goal: 'The right hand asks. The left hand answers.', phrases: JACQUES },
  blank: { title: 'Ode to Joy', goal: 'Nobody shows you the keys. Your hands know them.', phrases: ODE_TWINS },
  flawless: { title: 'Scarborough Fair, full of holes', goal: 'Whatever it tears out, keep counting. Come back in on time.', phrases: TORN, meter: 3 },
};

/** Runs the adventure: walking, talking, trading, encounters, and what they change. */
export class Game implements Stage {
  readonly choice: Choice;
  readonly performer: Performer;
  readonly importer: Importer;
  readonly arcade: Arcade;
  readonly rival: RivalDuel;
  readonly rescuer: RescueStage;
  /** A few bars of the band, for choosing who plays. */
  private taster: Band;
  readonly held = new Set<number>();
  /** Direction from keys or pads, each part from -1 to 1. */
  readonly stick = new Set<'up' | 'down' | 'left' | 'right'>();
  private ground!: Ground;
  private path: Pt[] = [];
  /** The people of this scene, wherever they have walked to. */
  private people = new Map<Actor, { actor: Actor; roamer: Roamer }>();
  private goal: Actor | null = null;
  private trail: Pt[] = [];
  /** More than zero while a scene of the story runs and the player cannot walk. */
  private busy = 0;
  private playing = false;
  private tab: Tab | null = null;
  private quietUntil = 0;
  private fightNow: Fight | null = null;
  private stepAt = 0;
  /** From 0 to 1: how much of the full walking speed Ilo and Kit have reached. */
  private pace = { ilo: 0, kit: 0 };
  private turnIn = { ilo: 0, kit: 0 };
  /** Something was earned in this scene, so leaving skips the words but not the reward. */
  private firm = false;
  /** Whether the ground was open when it was last laid out. */
  private opened = false;
  private listenIn = 0;
  private hurryUp: (() => void) | null = null;
  private lastTake: Played['take'] = [];
  private lastSong: Played['take'] = [];
  private replaying: ReturnType<typeof setTimeout>[] = [];

  constructor(private save: Save, private store: () => void, private audio: AudioEngine, private score: Score, private view: WorldView, private setup: Setup) {
    this.choice = new Choice(document.body);
    this.arcade = new Arcade($('arcade'), audio, { save: () => this.save, held: this.held, say: (t) => { $('live').textContent = t; } });
    this.rival = new RivalDuel($('duel'), audio, { save: () => this.save, held: this.held, say: (t) => { $('live').textContent = t; }, face: (c, who) => view.face(c, who), heard: () => view.sing() });
    this.rescuer = new RescueStage($('rescue'), audio, {
      save: () => this.save, held: this.held, say: (t) => { $('live').textContent = t; }, heard: () => view.sing(),
      moved: (part, good) => { if (view.peril) view.peril.at = part; if (part && good) view.cheer(); },
    });
    this.importer = new Importer($('panel'), audio);
    this.taster = new Band(audio);
    this.performer = new Performer($('perform'), audio, {
      band: () => ({ line: lineOf(this.r), who: seated(this.r) }),
      troupe: (on, resting) => { view.troupe = on ? seated(this.r).sort((a, b) => a.size - b.size).map((m) => ({ id: m.id, size: m.size, rests: resting.has(m.chair) })) : []; },
      pace: (t0, beat) => { view.pace = t0 === null ? null : { t0, beat }; },
      save: () => save, held: this.held, sing: () => view.sing(), say: (t) => ($('live').textContent = t), keep: () => this.store(),
      tried: (task, steps, passed) => {
        if (passed) view.cheer();
        remember(this.save.daily, { key: shapeOf(steps), title: task.title, bpm: task.bpm, meter: task.meter ?? 4, skills: task.skills, steps }, passed, dayOf(new Date()));
        this.store();
      },
    });
    $('panel').addEventListener('click', (e) => this.panelClick(e));
    $('panel').addEventListener('change', (e) => setup.change(e.target));
    $('hud').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b?.id === 'menu') this.toggleMenu();
      if (b?.id === 'act') this.interact();
      if (b?.id === 'daily') void this.daily();
    });
  }
  private get r(): Rpg {
    return this.save.rpg;
  }
  get inWorld(): boolean {
    return this.playing && !this.busy && !this.tab;
  }
  get menuOpen(): boolean {
    return this.tab !== null;
  }

  // ---- starting
  async begin(fresh: boolean, daily = false): Promise<void> {
    if (fresh) this.save.rpg = newRpg();
    const { r } = this;
    this.playing = true;
    this.view.coat = r.coat;
    this.enter(r.scene, [r.x, r.y]);
    $('hud').hidden = false;
    if (!r.started) {
      r.started = true;
      await this.run(OPENING);
    } else {
      this.welcome();
      if (daily) await this.daily();
    }
  }
  private enter(id: SceneId, at: Pt): void {
    const { r, view } = this;
    const scene = SCENES[id];
    this.ground = new Ground(scene.floor, walls(scene, r));
    const [x, y] = this.ground.nearest(...at) ?? at;
    r.scene = id;
    Object.assign(view.hero, { x, y, moving: false, rest: 1 });
    const kit = this.ground.nearest(x - 60, y + 14) ?? [x, y];
    Object.assign(view.kit, { x: kit[0], y: kit[1], moving: false, rest: 1 });
    this.trail = [];
    this.stop();
    this.people = new Map(scene.actors.filter((a) => a.strolls).map((a) => {
      const roamer = new Roamer([...a.at], [a.at, ...a.strolls!]);
      return [a, { roamer, actor: { ...a, at: roamer.at, walks: roamer.body } }];
    }));
    view.enter(scene, colour(id, r));
    this.quietUntil = performance.now() + 900;
    this.refresh();
    this.score.to(scene.cue);
    this.saveNow();
  }
  /** Brings everything on screen in line with the story so far. */
  private refresh(): void {
    const { r, view } = this;
    const scene = SCENES[r.scene];
    view.actors = scene.actors.filter((a) => a.when?.(r) ?? true).map((a) => this.people.get(a)?.actor ?? a);
    view.colour = colour(r.scene, r);
    view.millTurns = !!r.flags.mill;
    const f = r.flags;
    const n = (...keys: string[]) => keys.filter((k) => f[k]).length;
    if (this.opened !== opened(scene, r)) {
      this.opened = opened(scene, r);
      this.ground = new Ground(scene.floor, walls(scene, r));
    }
    view.bridged = !!f.gap;
    view.flows = !!scene.sea && !!f[scene.sea.after];
    view.late = !!scene.later && !!f[scene.later.after];
    const life = LIVES[scene.id];
    if (life) view.weather.over(!!f[life.awake], life.climate);
    view.runs = !life?.runs || !!f[life.runs];
    view.hushed = this.hushed;
    this.score.awake = scene.isle === 'valley' ? (f.knack ? 3 : n('odile', 'stones', 'buns')) : scene.isle === 'palace' ? (f.finale ? 3 : n('line', 'free', 'rehearsed')) : scene.isle === 'tide' ? (f.flawless ? 3 : n('chords', 'waves', 'fair')) : scene.isle === 'peaks' ? (f.blank ? 3 : n('samefingers', 'gap', 'signs')) : scene.isle === 'wood' ? (f.quarrel ? 3 : n('lefty', 'letter', 'low')) : scene.isle === 'marsh' ? (f.mirror ? 3 : n('oar', 'aloud', 'hop')) : f.awake ? 3 : n('mill', 'lanterns', 'bird');
    view.marks = new Set([
      ...(!f.odile ? ['odile'] : []), ...(!f.stones || !f.fingers ? ['moss'] : []), ...(!f.buns ? ['wagon'] : []), ...(f.buns && !f.knack ? ['knack'] : []), ...(!f.hum ? ['oldpiano'] : []),
      ...(!f.met || (f.mill && !f.toldEast) || (f.awake && !f.told) ? ['brill'] : []),
      ...(f.met && !f.mill ? ['piano'] : []), ...(!f.bird ? ['pim'] : []), ...(!f.lanterns ? ['senn'] : []),
      ...(!f.awake || (f.told && !f.marsh) ? ['later'] : []), ...(!f.lantern1 ? ['lanternStall'] : []), ...(!f.duel1 ? ['duelStall'] : []), ...(!f.drum1 ? ['drumStall'] : []), ...(!f.rocket1 ? ['rocketStall'] : []), ...(!f.weather1 ? ['weatherStall'] : []),
      ...(RIBBON_PRIZES.some(([n, item]) => ribbons(r) >= n && !r.items[item]) ? ['prizes'] : []), ...(!f.barto ? ['barto'] : []),
      ...(!f.oar || (f.mirror && !f.toldMarsh) ? ['tarn'] : []), ...(!f.aloud ? ['wren'] : []), ...(!f.hop ? ['tib'] : []), ...(!f.mirror ? ['mirror'] : []),
      ...(f.toldMarsh && !f.wood ? ['boat'] : []), ...(!f.lefty || (f.quarrel && !f.toldWood) ? ['hollis'] : []), ...(!f.letter ? ['quill'] : []), ...(!f.low ? ['fenn'] : []), ...(!f.quarrel ? ['quarrel'] : []),
      ...(f.toldWood && !f.peaks ? ['skiff'] : []), ...(!f.samefingers || (f.blank && !f.toldPeaks) ? ['lin'] : []), ...(f.hushed && !f.shift || (f.blank && !f.toldPeaks) ? ['rin'] : []),
      ...(!f.signs ? ['nima'] : []), ...(f.wobble && !f.gap ? ['gap'] : []), ...(!f.blank ? ['blank'] : []), ...(!f.chimes ? ['chimes'] : []),
      ...(f.toldPeaks && !f.tide ? ['gondola'] : []), ...(!f.chords || (f.flawless && !f.toldTide) ? ['marlo'] : []), ...(!f.changes ? ['nerea'] : []), ...(f.redo && f.changes ? ['waves'] : []), ...(!f.shell ? ['shell'] : []),
      ...(!f.fair ? ['perrin'] : []), ...(f.fair && !f.holes ? ['holes'] : []), ...(!f.flawless ? ['flawless'] : []),
      ...(f.toldTide && !f.palace ? ['tideBoat'] : []), ...(!f.line ? ['maren'] : []), ...(!f.byheart ? ['juno'] : []), ...(f.byheart && !f.free ? ['pond'] : []), ...(f.free ? ['wag'] : []),
      ...RESCUE_IDS.filter((id) => !f[`safe ${id}`]).map((id) => `rescue ${id}`),
      ...PLACES.filter((p) => !f[`lark ${p}`]).map((p) => `lark ${p}`), ...(!f.lark ? ['lark court'] : []),
      ...(!f.finale && (!f.rehearsed || f.hem) ? ['vesper'] : []), ...(f.rehearsed ? ['hem'] : []),
    ]);
    const q = quests(r)[0]!;
    $('stats').innerHTML = `<b>${esc(scene.name)}</b><span class="hearts" role="img" aria-label="Courage ${r.courage} of ${maxCourage(r)}">${Array.from({ length: maxCourage(r) }, (_, i) => `<i class="${i < r.courage ? 'on' : ''}"></i>`).join('')}</span><span>${count(r.echoes)}</span>`;
    $('quest').innerHTML = `<b>${esc(q.title)}</b><span>${esc(q.text)}</span>`;
    const today = doneToday(this.save.daily, dayOf(new Date()));
    $('daily').hidden = !f.mill;
    $('daily').textContent = today >= PARTS ? 'Five minutes, done' : 'Five minutes';
    const points = pathPoints(r, this.save.skills);
    $('menu').textContent = points > 0 ? 'Menu, new gift' : 'Menu';
  }
  private saveNow(): void {
    this.r.x = this.view.hero.x;
    this.r.y = this.view.hero.y;
    this.store();
  }

  // ---- walking
  frame(dt: number): void {
    if (this.inWorld) this.walk(dt);
    else {
      this.view.hero.moving = this.view.kit.moving = false;
      this.pace = { ilo: 0, kit: 0 };
    }
    for (const f of [this.view.hero, this.view.kit]) f.rest = f.moving ? 0 : Math.min(1, f.rest + dt / 0.16);
    if (this.playing && !this.tab && !this.view.battle && !this.view.calm) this.stroll(dt);
    this.view.waiting = this.playing && this.inWorld;
    this.view.covered = this.rescuer.active ? 0.5 : this.performer.active || this.rival.active ? 0.55 : $('talk').hidden ? 0 : 0.3;
    if (!this.playing) return;
    // Wind and rain are heard on the way, and hold their breath while somebody plays.
    if ((this.listenIn -= dt) <= 0) {
      this.listenIn = 0.4;
      const { rain, wind } = this.view.weather.now;
      const quiet = this.arcade.active || this.performer.active || this.rival.active || !this.view.outside;
      const far = this.rescuer.active ? 0.35 : 1; // the storm steps back behind the piano
      this.audio.nature(quiet || this.view.weather.falls === 'snow' ? 0 : rain * far, quiet ? 0 : wind * far);
    }
    if (this.arcade.active) return this.arcade.frame(dt);
    this.view.draw(dt);
    this.rival.frame();
    this.rescuer.frame();
    const face = $('talk').hidden ? null : $('talk').querySelector<HTMLCanvasElement>('.portrait');
    if (face) this.view.face(face, face.dataset.who!);
  }
  private walk(dt: number): void {
    const { hero } = this.view;
    const from: Pt = [hero.x, hero.y];
    let dx = Number(this.stick.has('right')) - Number(this.stick.has('left'));
    let dy = (Number(this.stick.has('down')) - Number(this.stick.has('up'))) * GROUND;
    const tall = SCENES[this.r.scene].tall(hero.y);
    if (dx || dy) this.stop();
    const go = dx !== 0 || dy !== 0 || this.path.length > 0;
    this.pace.ilo = Math.min(1, Math.max(0, this.pace.ilo + (go ? dt / 0.16 : -dt / 0.05)));
    // All speeds are along the ground. The picture shows less of it going up or down.
    let left = tall * 0.95 * this.pace.ilo * dt;
    let arrived = false;
    if (this.path.length) {
      while (left > 0 && this.path.length) {
        const [px, py] = this.path[0]!;
        dx = px - hero.x;
        dy = py - hero.y;
        const far = ground(dx, dy);
        const part = far <= left ? 1 : left / far;
        [hero.x, hero.y] = this.ground.slide(hero.x, hero.y, dx * part, dy * part);
        left -= far;
        if (part === 1) this.path.shift();
      }
      arrived = !this.path.length;
    } else if (go) {
      const part = left / ground(dx, dy);
      [hero.x, hero.y] = this.ground.slide(hero.x, hero.y, dx * part, dy * part);
    }
    const moved: Pt = [hero.x - from[0], hero.y - from[1]];
    const was = hero.moving;
    hero.moving = go && ground(...moved) > tall * 0.95 * this.pace.ilo * dt * 0.15;
    if (hero.moving) {
      if (!was) hero.stride = 8 / ILO.frames; // set off from where the feet pass each other
      this.face('ilo', dx, dy, dt);
      hero.stride = (hero.stride + strides(ILO, this.view.heroTall(), ...moved)) % 1;
      if (Math.floor(hero.stride * 2) !== this.stepAt) {
        this.stepAt = Math.floor(hero.stride * 2);
        this.audio.footstep();
      }
    } else if (this.path.length && this.pace.ilo > 0.5) this.stop(); // something is in the way
    this.follow(dt, tall);
    if (arrived) return this.arrive();
    this.look();
  }
  /** The villagers go about their day, and stop for whoever comes to talk. */
  private stroll(dt: number): void {
    const { hero, kit } = this.view;
    const { tall } = SCENES[this.r.scene];
    const people = [...this.people.values()];
    for (const { actor, roamer } of people) {
      const gait = GAITS[actor.sprite!]!;
      const far = ground(hero.x - actor.at[0], hero.y - actor.at[1]);
      roamer.tick(dt, {
        ground: this.ground, gait, tall: (y) => tall(y) * (actor.size ?? 1), left: hero.x < actor.at[0],
        hold: far < 190 || this.goal === actor,
        others: [[hero.x, hero.y], [kit.x, kit.y], ...people.filter((p) => p.actor !== actor).flatMap((p) => [p.actor.at, ...(p.roamer.body.goal ? [p.roamer.body.goal] : [])])],
      });
    }
  }
  /** Turns through the directions in between, instead of snapping round. */
  private face(who: 'ilo' | 'kit', dx: number, dy: number, dt: number): void {
    const f = who === 'ilo' ? this.view.hero : this.view.kit;
    const want = dirOf(dx, dy, f.dir);
    this.turnIn[who] -= dt;
    if (want === f.dir || this.turnIn[who] > 0) return;
    f.dir = turn(f.dir, want);
    this.turnIn[who] = 0.055;
  }
  private follow(dt: number, tall: number): void {
    const { hero, kit } = this.view;
    const last = this.trail.at(-1);
    if (!last || ground(hero.x - last[0], hero.y - last[1]) > 12) this.trail.push([hero.x, hero.y]);
    const gap = ground(hero.x - kit.x, hero.y - kit.y);
    const go = gap > tall * (kit.moving ? 0.5 : 0.68);
    this.pace.kit = Math.min(1, Math.max(0, this.pace.kit + (go ? dt / 0.2 : -dt / 0.1)));
    if (this.pace.kit === 0) {
      kit.moving = false;
      this.trail = this.trail.slice(-6);
      return;
    }
    while (this.trail.length > 1 && ground(this.trail[0]![0] - kit.x, this.trail[0]![1] - kit.y) < 14) this.trail.shift();
    const [tx, ty] = this.trail[0]!;
    const [dx, dy] = [tx - kit.x, ty - kit.y];
    const far = ground(dx, dy);
    const step = Math.min(far, tall * dt * this.pace.kit * Math.min(1.5, 0.6 + gap / tall / 2));
    kit.moving = step > 0.01;
    if (!kit.moving) return;
    if (far > 6) this.face('kit', dx, dy, dt);
    const part = step / far;
    kit.x += dx * part;
    kit.y += dy * part;
    kit.stride = (kit.stride + strides(KIT, this.view.kitTall(), dx * part, dy * part)) % 1;
  }
  /** How far away somebody is. Below 1 they can be talked to. */
  private reach(a: Actor): number {
    const { hero } = this.view;
    const [x, y] = a.stand ?? a.at;
    return Math.hypot(hero.x - x, (hero.y - y) * 1.3) / (a.reach ?? 125);
  }
  /** Notices what is close: someone to talk to, a creature in the way, or a road out. */
  private look(): void {
    const { view, r } = this;
    const { hero } = view;
    const near = view.actors.filter((a) => this.reach(a) < 1).sort((a, b) => this.reach(a) - this.reach(b))[0] ?? null;
    if (near !== view.near) {
      view.near = near;
      $('act').hidden = !near;
      if (near) $('act').innerHTML = `<kbd>E</kbd> ${esc(near.verb)}`;
    }
    if (performance.now() < this.quietUntil) return;
    if (near?.bumps) return this.interact();
    const exit = SCENES[r.scene].exits.find((e) => hero.x >= e.x && hero.x <= e.x + e.w && hero.y >= e.y && hero.y <= e.y + e.h);
    if (!exit) return;
    if (closed(exit, SCENES[r.scene], r)) {
      this.stepBack([exit.x + exit.w / 2, exit.y + exit.h / 2]);
      void this.run((s) => s.say('kit', exit.blocked!));
    } else void this.travel(exit.to, exit.at);
  }
  private async travel(to: SceneId, at: Pt): Promise<void> {
    this.busy++;
    await this.fade(true);
    this.enter(to, at);
    await this.fade(false);
    this.busy--;
    this.toast(SCENES[to].name);
    const first = ARRIVE[to];
    if (first && !this.has(`seen ${to}`)) {
      this.r.flags[`seen ${to}`] = true;
      await this.run(first);
    }
  }
  private async fade(out: boolean): Promise<void> {
    $('fade').classList.toggle('on', out);
    await wait(420);
  }
  private stepBack(from: Pt): void {
    const { hero } = this.view;
    const a = Math.atan2(hero.y - from[1], hero.x - from[0]);
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) {
      const to: Pt = [hero.x + Math.cos(a + turn) * 85, hero.y + Math.sin(a + turn) * 85];
      if (this.ground.walkable(...to)) {
        [hero.x, hero.y] = to;
        break;
      }
    }
    this.quietUntil = performance.now() + 600;
    this.stop();
  }
  private stop(): void {
    this.path = [];
    this.goal = null;
    this.view.target = null;
  }
  clickAt(px: number, py: number): void {
    if (!this.inWorld) return;
    const { view } = this;
    const [x, y] = view.toWorld(px, py);
    const tall = SCENES[this.r.scene].tall;
    const hit = view.actors.find((a) => {
      if (a.area) return x > a.area[0] && x < a.area[0] + a.area[2] && y > a.area[1] && y < a.area[1] + a.area[3];
      const h = tall(a.at[1]) * (a.size ?? (a.sprite?.startsWith('flower') ? 0.46 : 1));
      return Math.abs(x - a.at[0]) < Math.max(60, h * 0.35) && y < a.at[1] + 25 && y > a.at[1] - h - 40;
    });
    if (hit && hit === view.near) return this.interact();
    const to: Pt = hit ? hit.stand ?? [hit.at[0] + (view.hero.x < hit.at[0] ? -75 : 75), hit.at[1] + 12] : [x, y];
    this.path = this.ground.path([view.hero.x, view.hero.y], to);
    this.goal = hit ?? null;
    view.target = this.path.at(-1) ?? null;
  }
  private arrive(): void {
    const { goal } = this;
    this.stop();
    this.look();
    // Whoever was clicked is meant, even when something else stands a little closer.
    if (!goal || !this.inWorld || !this.view.actors.includes(goal) || this.reach(goal) >= 1) return;
    this.view.near = goal;
    this.interact();
  }
  interact(): void {
    const a = this.view.near;
    if (!a || !this.inWorld) return;
    const { hero } = this.view;
    this.stop();
    hero.dir = dirOf(a.at[0] - hero.x, a.at[1] - hero.y);
    void this.run(async (s) => {
      try {
        await TALK[a.id]!(s);
      } finally {
        if (a.bumps && !this.has(a.id)) this.stepBack(a.at);
      }
    });
  }
  private async run(scene: (s: Stage) => Promise<void>): Promise<void> {
    this.busy++;
    this.firm = false;
    $('hud').classList.add('talking');
    try {
      await scene(this);
    } catch (e) {
      if (e !== LEFT) throw e;
    } finally {
      this.busy--;
      this.quiet();
      this.view.peril = null; // the weather lets go, whatever came of it
      this.picture(null);
      $('talk').hidden = true;
      $('hud').classList.toggle('talking', this.busy > 0);
      this.quietUntil = performance.now() + 500;
      this.view.near = null;
      $('act').hidden = true;
      this.welcome();
      this.refresh();
      this.saveNow();
    }
  }
  /** Notes played while walking: the world hears them, wherever you are. */
  freeNote(note: number): void {
    this.view.hear();
    const { hero } = this.view;
    this.view.burst(hero.x, hero.y - SCENES[this.r.scene].tall(hero.y), 'note');
    if (note % 12 === 0 || note % 12 === 7) this.view.burst(hero.x, hero.y, 'spark', 3);
  }

  // ---- the story's tools
  has(flag: string): boolean {
    return !!this.r.flags[flag];
  }
  set(flag: string): void {
    this.r.flags[flag] = true;
    if (['knack', 'toldEast', 'told', 'toldMarsh', 'toldWood', 'toldPeaks', 'toldTide', 'finale'].includes(flag)) this.firm = true; // a gift follows
    this.refresh();
    this.saveNow();
  }
  lean(path: 'Listener' | 'Storyteller' | 'Builder'): void {
    if (this.has(`lean${path}`)) return;
    this.toast(`That sounded like a ${path}.`);
    this.r.flags[`lean${path}`] = true;
  }
  /** Every speech can be left: by the button, Esc, or Stop on the controller. */
  async say(who: Speaker, ...lines: string[]): Promise<void> {
    for (const line of lines) if ((await this.speak(who, line, ['Continue'])) < 0) break;
  }
  async ask(who: Speaker, text: string, ...answers: string[]): Promise<number> {
    return Math.max(0, await this.speak(who, text, answers));
  }
  /** High on the mountain Kit has no voice for a while, and the keys stay dark. */
  private get hushed(): boolean {
    return this.has('hushed') && !this.has('blank');
  }
  private async speak(who: Speaker, text: string, answers: string[]): Promise<number> {
    if (who === 'kit' && this.hushed) text = `Kit makes no sound. But the ears and the tail say it clearly: ${text}`;
    const options = answers.map((label) => ({ label }));
    this.talk(who, text, options);
    const i = await this.choice.ask(options, true);
    $('talk').hidden = true;
    if (i < 0 && !this.firm) throw LEFT;
    return i;
  }
  /** A moment to read. Any key or click goes on at once. */
  private pause(ms: number): Promise<void> {
    return new Promise((done) => {
      const go = () => {
        clearTimeout(timer);
        this.hurryUp = null;
        done();
      };
      const timer = setTimeout(go, ms);
      const from = performance.now() + 350; // not the last note of the piece
      this.hurryUp = () => performance.now() > from && go();
    });
  }
  hurry(): boolean {
    this.hurryUp?.();
    return this.hurryUp !== null;
  }
  private talk(who: Speaker, text: string, options: Option[]): void {
    const el = $('talk');
    el.hidden = false;
    el.dataset.who = who;
    el.innerHTML = `${who === 'tale' || who === 'knack' || who === 'later' || who === 'mirror' || who === 'quarrel' || who === 'blank' || who === 'flawless' ? '' : `<canvas class="portrait" data-who="${who}" aria-hidden="true"></canvas>`}<div class="words">${NAMES[who] ? `<h2>${NAMES[who]}</h2>` : ''}<p>${esc(text)}</p><div class="answers">${this.choice.html(options)}</div><button class="leave" data-pick="-1">${this.firm ? 'Skip' : 'Leave'} <kbd>Esc</kbd></button></div>`;
    $('live').textContent = `${NAMES[who]}: ${text}`;
    this.voice(who);
    this.view.puppets.say(text);
  }
  /** Everyone speaks with an instrument instead of a recorded voice. */
  private voice(who: Speaker): void {
    if (who === 'tale' || (who === 'kit' && this.hushed)) return;
    const [ins, root, gap] = ({ lark: ['flute', 71, 0.06], odile: ['clarinet', 58, 0.14], moss: ['bassoon', 40, 0.21], knack: ['celesta', 76, 0.1], kit: ['harp', 72, 0.09], ilo: ['piano', 60, 0.12], brill: ['clarinet', 55, 0.15], barto: ['bassoon', 45, 0.11], pim: ['flute', 76, 0.09], senn: ['flute', 62, 0.2], later: ['strings', 36, 0.4], tarn: ['bassoon', 41, 0.17], wren: ['celesta', 67, 0.16], tib: ['clarinet', 70, 0.08], mirror: ['celesta', 79, 0.28], hollis: ['bassoon', 48, 0.13], quill: ['clarinet', 64, 0.08], fenn: ['harp', 43, 0.21], quarrel: ['bassoon', 50, 0.07], lin: ['bassoon', 43, 0.16], rin: ['clarinet', 67, 0.12], nima: ['flute', 74, 0.08], blank: ['strings', 48, 0.35], marlo: ['bassoon', 46, 0.12], nerea: ['clarinet', 57, 0.17], perrin: ['flute', 69, 0.08], flawless: ['celesta', 74, 0.22], maren: ['clarinet', 55, 0.16], juno: ['flute', 72, 0.09], vesper: ['piano', 57, 0.19] } as const)[who];
    const scale = [0, 2, 4, 7, 9, 12];
    const t = this.audio.ctx.currentTime;
    for (let i = 0; i < 4; i++) this.audio.play(ins, root + scale[Math.floor(Math.random() * scale.length)]!, t + i * gap, gap * 1.4, 0.4);
  }
  async play(id: keyof typeof QUEST_TASKS): Promise<number | null> {
    const p = await this.perform(QUEST_TASKS[id]);
    if (p) this.firm = true;
    return p && p.quality;
  }
  // The method carries the same name as the stage it opens.
  async round(game: GameId, no: LevelNo): Promise<number | null> {
    (document.activeElement as HTMLElement | null)?.blur();
    this.held.clear();
    this.audio.allOff();
    const r = await this.arcade.start(game, no);
    this.choice.settle(600);
    if (!r) return null;
    this.practised([({ lantern: 'Reading', duel: 'Ear', drum: 'Pulse', rocket: 'Harmony', weather: 'Ear' } as const)[game]], () => r.score);
    const key = `fair ${game}${no}`;
    this.save.stars[key] = Math.max(this.save.stars[key] ?? 0, r.stars);
    this.store();
    return r.score;
  }
  async learn(song: LarkSong): Promise<boolean> {
    const id = LARK_BOOK[song];
    const p = await this.perform({ ...LARK_SONGS[song], knows: !!this.save.stars[id] });
    if (!p) return false;
    this.firm = true;
    this.save.finished[id] = (this.save.finished[id] ?? 0) + 1;
    this.save.stars[id] = Math.max(this.save.stars[id] ?? 0, p.stars);
    this.store();
    return true;
  }
  async duel(place: LarkPlace, before: number): Promise<'won' | 'lost' | null> {
    (document.activeElement as HTMLElement | null)?.blur();
    this.held.clear();
    const task = LARK_SONGS[place];
    const end = await this.rival.start(task, before);
    this.choice.settle(600);
    if (!end) return null;
    this.firm = true; // the words may be skipped, but not what was earned
    this.practised(task.skills, () => end.you);
    return end.won ? 'won' : 'lost';
  }
  async rescue(id: RescueId, slower: number): Promise<'safe' | 'lost' | null> {
    (document.activeElement as HTMLElement | null)?.blur();
    this.held.clear();
    const { view } = this;
    const plan = RESCUES[id];
    const { task } = SONGBOOK.find((s) => s.id === plan.song)!;
    view.peril = { ...plan, at: 0 };
    const end = await this.rescuer.start(task, plan, slower);
    this.choice.settle(600);
    if (!end) return null;
    this.practised(task.skills, () => end.quality);
    if (end.end === 'lost') return 'lost';
    this.firm = true; // the thanks may be skipped, but not what was earned
    this.save.finished[plan.song] = (this.save.finished[plan.song] ?? 0) + 1;
    this.store();
    view.weather.turn('sun');
    return 'safe';
  }
  async rehearse(id: RescueId): Promise<boolean> {
    const song = this.songs().find((s) => s.id === RESCUES[id].song)!;
    const p = await this.perform({ ...song.task, knows: !!this.save.stars[song.id] });
    if (!p) return false;
    this.save.finished[song.id] = (this.save.finished[song.id] ?? 0) + 1;
    this.save.stars[song.id] = Math.max(this.save.stars[song.id] ?? 0, p.stars);
    this.store();
    return true;
  }
  /** Skills grow from real playing, wherever it happens. */
  private practised(skills: Skill[], evidence: (s: Skill) => number | null): void {
    const before = level(this.save.skills);
    // The valley is for finding the keys. The lights on them should last until the first real songs.
    const weight = SCENES[this.r.scene].isle === 'valley' ? 0.4 : 1;
    for (const s of skills) {
      const e = evidence(s);
      if (e !== null) this.save.skills = grow(this.save.skills, s, e, weight);
    }
    this.store();
    if (level(this.save.skills) > before) {
      this.audio.swell(60);
      this.toast(`Level ${level(this.save.skills)}. A new gift is waiting in the menu.`);
    }
  }
  async concert(id: keyof typeof QUEST_TASKS): Promise<number | null> {
    const p = await this.perform({ ...QUEST_TASKS[id], recital: true, opening: undefined, goal: 'Everybody is listening. Whatever happens, go on to the end.' });
    if (!p) return null;
    this.firm = true;
    this.lastSong = p.take;
    return p.quality;
  }
  async slip(whose: 'vesper' | 'lark'): Promise<void> {
    // The tune as it was that evening: the third note of the second bar lands next to where it belongs.
    // Lark's slip is of the same kind. What differs is what happens after it.
    const lark = whose === 'lark';
    const beat = 60000 / (lark ? 72 : 58);
    let at = 500;
    const take: Played['take'] = [];
    for (const s of lark ? LARK_SONGS.court.phrases.slice(0, 2).flat().map((x, i) => (i === 8 ? { ...x, notes: [75] } : x)) : tune(`${VESPER[0]} D1:1.5 E2:0.5 G#4 E2:0.5`)) {
      if (!s.notes.length) continue;
      const wrong = s.notes[0] === (lark ? 75 : 68);
      take.push({ ms: at, input: { type: 'noteOn', note: s.notes[0]!, velocity: wrong ? 90 : 58 } }, { ms: at + s.beats * beat * (wrong && !lark ? 2.6 : 0.97), input: { type: 'noteOff', note: s.notes[0]! } });
      if (wrong && !lark) break; // and there it stops
      at += s.beats * beat;
    }
    this.playBack(take);
    await this.pause(at + 3 * beat);
    this.quiet();
  }
  /** Saves the latest take as a file, for a music program or a friend. */
  private keep(): void {
    const t0 = this.lastTake[0]!.ms;
    const file = writeMidiFile('Played on The Unplayed Isles',
      this.lastTake.flatMap(({ ms, input: i }) => (i.type === 'noteOn' ? [{ ms: ms - t0, note: i.note, velocity: Math.max(1, i.velocity) }] : i.type === 'noteOff' ? [{ ms: ms - t0, note: i.note, velocity: 0 }] : [])),
      this.lastTake.flatMap(({ ms, input: i }) => (i.type === 'sustain' ? [{ ms: ms - t0, down: i.down }] : [])));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([file as BlobPart], { type: 'audio/midi' }));
    a.download = 'my-take.mid';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    this.toast('Saved as my-take.mid.');
  }
  private async perform(task: Task, showAll = false): Promise<Played | null> {
    if (task.sight) task = { ...task, phrases: freshSigns() };
    if (this.hushed) task = { ...task, dark: true };
    (document.activeElement as HTMLElement | null)?.blur(); // so the letters play, not a button
    const p = await this.performer.start(task, showAll);
    this.choice.settle(p ? 500 : 150);
    if (!p) return null;
    this.lastTake = p.take;
    // Kept for much later, when somebody asks how it all began.
    if (!this.save.first.length && task.kind !== 'breathe' && task.kind !== 'guide') this.save.first = p.early.flatMap(({ ms, input: i }): [number, number, number][] =>
      i.type === 'noteOn' || i.type === 'noteOff' ? [[Math.round(ms - p.early[0]!.ms), i.note, i.type === 'noteOn' ? i.velocity : 0]] : []).slice(0, 600);
    this.practised(task.skills, (s) => (s === 'Pulse' ? p.even ?? 0.5 : s === 'Ease' ? p.ease ?? (task.kind === 'breathe' || task.kind === 'guide' ? 0.8 : null) : p.quality));
    return p;
  }
  async give(echoes: number, item?: ItemId): Promise<void> {
    const n = Math.round(echoes * (1 + 0.1 * Math.min(3, this.r.paths.Storyteller)));
    this.r.echoes += n;
    if (item) this.r.items[item] = (this.r.items[item] ?? 0) + 1;
    [72, 76, 79].forEach((note, i) => this.audio.bell(note, i * 0.08));
    this.toast(`${n || !item ? count(n) : ''}${item ? `${n ? ' and ' : ''}${(SHEETS as readonly string[]).includes(item) ? ITEMS[item].name : `1 ${ITEMS[item].name.toLowerCase()}`}` : ''}`);
    this.refresh();
    this.saveNow();
  }
  picture(art: string | null): void {
    const el = $('picture');
    el.classList.toggle('on', art !== null);
    if (art) el.style.backgroundImage = `url('./art/${art}.jpg')`;
  }
  tick(): void {
    this.view.burst(this.view.hero.x, this.view.hero.y - 100, 'spark', 26);
    this.refresh();
  }
  async rest(): Promise<void> {
    await this.fade(true);
    this.goHome();
    this.r.courage = maxCourage(this.r);
    this.refresh();
    this.saveNow();
    await wait(500);
    await this.fade(false);
    await this.say('kit', 'All your courage is back. Nothing you learned went anywhere, either.');
  }
  private get home() {
    return HOME[SCENES[this.r.scene].isle];
  }
  private goHome(): void {
    if (this.r.scene !== this.home.scene) this.enter(this.home.scene, this.home.at);
  }
  async carry(to: Isle): Promise<void> {
    await this.fade(true);
    this.enter(HOME[to].scene, HOME[to].at);
    await this.fade(false);
    this.toast(SCENES[HOME[to].scene].name);
  }
  owns(item: ItemId): boolean {
    return !!this.r.items[item];
  }
  hear(which: 'first' | 'today'): void {
    const { first } = this.save;
    if (which === 'first' && first.length) this.playBack(first.map(([ms, note, velocity]) => ({ ms, input: velocity ? { type: 'noteOn', note, velocity } : { type: 'noteOff', note } })));
    else this.playBack(this.lastSong.length ? this.lastSong : this.lastTake);
  }
  toast(text: string): void {
    const el = document.createElement('p');
    el.textContent = text;
    $('toasts').append(el);
    setTimeout(() => el.remove(), 3600);
  }

  // ---- trade and songs
  async shop(): Promise<void> {
    const ids = (Object.keys(ITEMS) as ItemId[]).filter((id) => !WON.includes(id));
    let line = 'Everything here has been loved at least once.';
    for (;;) {
      const { r } = this;
      const options: Option[] = [...ids.map((id) => ({
        label: `${ITEMS[id].name}, ${ITEMS[id].price} echoes`,
        note: isKept(id) && r.items[id] ? 'You own this.' : ITEMS[id].text + (r.items[id] ? ` You have ${r.items[id]}.` : ''),
        off: r.echoes < ITEMS[id].price || (isKept(id) && !!r.items[id]),
      })), { label: 'That is all, thank you', note: 'Esc also leaves' }];
      $('panel').hidden = false;
      $('panel').innerHTML = `<div class="card"><div class="row between"><h1>Barto's stall</h1><span class="purse">${count(r.echoes)}</span></div><p>"${esc(line)}"</p><div class="grid">${this.choice.html(options)}</div></div>`;
      const i = await this.choice.ask(options, true);
      const id = ids[i];
      if (!id) break;
      if (buy(r, id)) {
        this.audio.bell(76);
        this.audio.bell(83, 0.08);
        if (COATS.includes(id)) this.wear(id);
        else if (CHARMS.includes(id)) r.charm = id;
        line = CHARMS.includes(id) || COATS.includes(id) ? 'Suits you! You can change what you wear in your bag.' : SHEETS.includes(id) ? 'Good choice. Play it at any piano. Your encounters will hear it too.' : 'Pleasure doing business.';
        this.refresh();
        this.saveNow();
      }
    }
    $('panel').hidden = true;
  }
  private wear(id: ItemId | null): void {
    this.r.coat = this.view.coat = id;
  }
  /** Friends who have just picked up an instrument. */
  private welcome(): void {
    const list = newcomers(this.r);
    if (list.length) this.toast(`${list.length > 3 ? `${list.length} friends want` : `${names(list.map((m) => m.name))} ${list.length > 1 ? 'want' : 'wants'}`} to play in your band. See Menu, Band.`);
  }
  /** What can be played on a stage: songs that were played to the end before. */
  private repertoire() {
    return this.songs().filter((s) => s.open && s.task.kind === 'read' && !s.task.sight && (this.save.stars[s.id] ?? 0) > 0);
  }
  troupe(): { people: number; songs: number } {
    return { people: joined(this.r.flags).length, songs: this.repertoire().length };
  }
  async gig(): Promise<number | null> {
    const { view } = this;
    const all = this.repertoire();
    const set: typeof all = [];
    while (set.length < SET_LENGTH) {
      const left = all.filter((s) => !set.includes(s));
      const options: Option[] = [{ label: 'Let Kit choose', note: 'Whatever smells right tonight' }, ...left.map((s) => ({ label: s.task.title, note: this.songNote(s) })), { label: 'Not tonight', note: 'Go back to the fair' }];
      $('panel').hidden = false;
      $('panel').innerHTML = `<div class="card"><h1>Tonight, song ${set.length + 1} of ${SET_LENGTH}</h1><p>${set.length ? `So far: ${esc(names(set.map((s) => s.task.title)))}.` : `Start with something you trust.${seated(this.r).length ? ` With you: ${esc(names(seated(this.r).map((m) => m.name)))}.` : ''}`}</p><div class="grid">${this.choice.html(options)}</div></div>`;
      const i = await this.choice.ask(options, true);
      if (i < 0 || i > left.length) {
        $('panel').hidden = true;
        return null;
      }
      if (i) set.push(left[i - 1]!);
      else while (set.length < SET_LENGTH) set.push(...left.filter((s) => !set.includes(s)).sort(() => Math.random() - 0.5).slice(0, 1));
    }
    $('panel').hidden = true;
    const { hero, kit } = view;
    const listeners = guests(this.r).sort(() => Math.random() - 0.5);
    const come = (n: number) => listeners.splice(0, n).forEach((id) => {
      const at = BANDSTAND.crowd[view.crowd.length];
      if (at) view.crowd.push({ id, at, age: 0 });
    });
    const need = STANDARDS[this.save.standard].need;
    let good = 0;
    try {
      await this.fade(true);
      view.target = null;
      [hero.x, hero.y] = BANDSTAND.ilo;
      [kit.x, kit.y] = BANDSTAND.kit;
      hero.dir = kit.dir = 0;
      view.places = BANDSTAND.band;
      come(3);
      await this.fade(false);
      for (const [n, song] of set.entries()) {
        const p = await this.perform({ ...song.task, gig: true, goal: `On the stage, song ${n + 1} of ${SET_LENGTH}`, opening: n === 0 ? 'The curtain is open.' : n === SET_LENGTH - 1 ? 'The last one tonight.' : 'More people have come.' });
        if (!p) return null;
        this.save.finished[song.id] = (this.save.finished[song.id] ?? 0) + 1;
        this.save.stars[song.id] = Math.max(this.save.stars[song.id] ?? 0, p.stars);
        this.store();
        const well = p.score >= need;
        if (well) good++;
        view.cheer();
        come(well ? 4 : 2);
      }
      await this.say('kit', good ? 'Bow! No, lower. Like that!' : 'Bow! We bow for getting to the end.');
      return good;
    } finally {
      await this.fade(true);
      view.places = null;
      view.crowd = [];
      view.troupe = [];
      [hero.x, hero.y] = BANDSTAND.back;
      [kit.x, kit.y] = [BANDSTAND.back[0] - 60, BANDSTAND.back[1] + 20];
      await this.fade(false);
    }
  }
  private songs(): { task: Task; id: string; open: boolean; hit?: boolean; own?: boolean }[] {
    return [
      ...this.save.own.map((s) => ({ id: s.id, own: true, open: true, task: { title: s.title, kind: 'read' as const, goal: '', bpm: s.bpm, meter: s.meter, beat: s.beat, skills: ['Pulse' as const, 'Reading' as const], phrases: s.phrases.map(ownSteps) } })),
      ...SONGBOOK.map((s) => ({ ...s, open: !s.needs || this.has(s.needs) || !!this.r.items[s.needs as ItemId] })),
    ];
  }
  private songNote(s: { id: string; task: Task; own?: boolean; hit?: boolean }): string {
    const stars = this.save.stars[s.id] ?? 0;
    return `${stars ? `${'\u2605'.repeat(stars)}${'\u2606'.repeat(3 - stars)} ` : ''}${s.own ? 'Your own song' : s.hit && s.task.beat ? `${STYLES[s.task.beat].name} beat` : s.task.skills.join(' and ')}`;
  }
  async songbook(): Promise<void> {
    for (;;) {
      const songs = this.songs().filter((s) => s.open);
      const options: Option[] = [...songs.map((s) => ({ label: s.task.title, note: this.songNote(s) })), { label: 'Bring your own song', note: 'Play it to the game once, or open a MIDI file' }, ...(this.lastTake.length ? [{ label: 'Hear what I just played' }, { label: 'Keep what I just played', note: 'As a MIDI file' }] : []), { label: 'Close the songbook' }];
      $('panel').hidden = false;
      $('panel').innerHTML = `<div class="card"><h1>Songbook</h1><p>Hear it, find the notes, play it in time. Three stars are for a nearly perfect take at full speed.</p><div class="grid">${this.choice.html(options)}</div></div>`;
      const i = await this.choice.ask(options, true);
      const song = songs[i];
      if (song) {
        $('panel').hidden = true;
        const p = await this.perform(song.task);
        if (p) await this.sang(song, p);
      } else if (options[i]?.label.startsWith('Bring')) {
        const own = await this.importer.open();
        if (own) {
          this.save.own = [own, ...this.save.own].slice(0, 60);
          this.store();
          this.toast(`${own.title} is in your songbook.`);
        }
      } else if (options[i]?.label.startsWith('Hear')) this.playBack(this.lastTake);
      else if (options[i]?.label.startsWith('Keep')) this.keep();
      else break;
    }
    $('panel').hidden = true;
  }
  /** What a finished song leaves behind: stars, echoes and a word from Kit. */
  private async sang(song: { id: string; task: Task }, p: Played): Promise<void> {
    if (song.task.kind === 'free') await this.say('kit', 'Nobody has ever heard that before. Nobody but us.');
    else {
      this.save.finished[song.id] = (this.save.finished[song.id] ?? 0) + 1;
      const more = p.stars - (this.save.stars[song.id] ?? 0);
      if (more > 0) {
        this.save.stars[song.id] = p.stars;
        await this.give(more * 5);
      }
      this.store();
      const percent = Math.round(p.score * 100);
      await this.say('kit', p.stars === 3 ? `${percent}% at full speed! Somebody in the next village is humming it now.` : p.tries > this.stubborn(song.task) ? `It took ${p.tries} takes, and you stayed. ${percent}%. That is the part nobody can teach.` : p.stars === 2 ? `${percent}%. I could have danced to it. For the third star, take it at full speed.` : `${percent}%. The whole song, from start to end, and in time.`);
    }
  }

  // ---- five minutes with Kit
  /** One warm-up, one stubborn place, one song. Each part counts on its own, and leaving is always fine. */
  async daily(): Promise<void> {
    if (!this.inWorld || !this.has('mill')) return;
    const d = this.save.daily;
    await this.run(async () => {
      this.firm = true; // leaving a speech must not lose the part that was just played
      if (!this.has('daily')) {
        this.r.flags.daily = true;
        await this.say('kit', 'Five minutes a day. That is my whole secret. One warm-up, one place that bites, one song we love.', 'I light a fire for every day we play. A day without one is only a dark night. Nothing goes out.');
      }
      for (;;) {
        const today = dayOf(new Date());
        const done = doneToday(d, today);
        const spot = stubborn(d, today);
        const parts = [
          { name: 'Warm-up', text: 'A small new pattern for every day' },
          { name: 'A place that bites', text: done > 1 ? 'A little less, after today' : spot ? `From ${spot.title}` : 'Nothing bites. So we feed your quietest strength' },
          { name: 'A song you love', text: 'You choose it' },
        ];
        const all = done >= PARTS;
        const options: Option[] = [{ label: all ? 'One more song' : done ? `Go on: ${parts[done]!.name.toLowerCase()}` : 'Begin' }, { label: all ? 'Good night, Kit' : 'Not now' }];
        const days = calendar(d, today);
        const n = d.fires.length;
        $('panel').hidden = false;
        $('panel').innerHTML = `<div class="card daily"><h1>Five minutes with Kit</h1><div class="columns"><ol class="parts">${parts.map((p, i) => `<li class="${i < done ? 'done' : i === done ? 'now' : ''}"><b>${p.name}${i < done ? ', done' : ''}</b><small>${esc(p.text)}</small></li>`).join('')}</ol>
          <section class="stack"><div class="fires" role="img" aria-label="${n} ${n === 1 ? 'fire' : 'fires'} so far">${days.map((x, i) => `<i class="${x ? 'lit' : x === null ? 'ahead' : ''} ${i === days.findLastIndex((y) => y !== null) ? 'today' : ''}"></i>`).join('')}</div><p>${n} ${n === 1 ? 'fire' : 'fires'} so far. ${this.owns('flame') || n >= EMBER ? 'They never go out.' : `At ${EMBER}, Kit has something for you.`}</p></section></div><div class="answers">${this.choice.html(options)}</div></div>`;
        const i = await this.choice.ask(options, true);
        $('panel').hidden = true;
        if (i !== 0) return;
        if (!(await this.dailyPart(all ? PARTS - 1 : done, today))) continue;
        if (all) continue;
        d.done = done + 1;
        d.day = today;
        const lit = light(d, today);
        this.store();
        if (lit) this.toast('Today\u2019s fire is lit.');
        if (d.done === PARTS) {
          await this.give(10);
          await this.say('kit', 'That was all of it. Go and do something else now. Your hands keep working on it while you sleep, honestly.');
        }
        if (d.fires.length >= EMBER && !this.owns('flame')) {
          await this.give(0, 'flame');
          await this.say('kit', `${d.fires.length} fires! Here, a little one of your own. It is in your bag. Wear it, and every encounter starts warm.`);
        }
      }
    });
    $('panel').hidden = true;
  }
  /** Whether this part was played to its end. */
  private async dailyPart(part: number, today: string): Promise<boolean> {
    if (part === 0) {
      const w = warmUp(today, this.has('lefty'), this.has('samefingers'));
      return !!(await this.perform({ title: WARM_UP, kind: 'read', goal: w.hands === 'left' ? 'Only the left hand today. Loose wrist, round fingers.' : w.hands === 'both' ? 'Both hands, like a mirror. Slowly is good.' : 'Loose wrist, round fingers. Slowly is good.', bpm: 60, skills: w.hands === 'both' ? ['Pulse', 'Hands together'] : ['Pulse', 'Reading'], phrases: [hands(w.text)] }));
    }
    if (part === 1) {
      const spot = stubborn(this.save.daily, today);
      if (spot) return !!(await this.perform({ title: spot.title, kind: 'read', goal: 'This place bit you before. Only this one line.', bpm: spot.bpm, meter: spot.meter, skills: spot.skills, phrases: [spot.steps], opening: 'Remember this one?' }));
      const { skills } = this.save;
      const move = (['melody', 'steady', 'hush', 'listen'] as const).reduce((a, b) => (skills[MOVES[b].skill] < skills[MOVES[a].skill] ? b : a));
      return !!(await this.perform(battleTask(move, this.save.daily.fires.length, skills, { smooth: this.has('oar'), short: this.has('hop'), left: this.has('lefty'), turns: this.has('letter') })));
    }
    const songs = this.songs().filter((s) => s.open);
    const love = (s: (typeof songs)[number]) => (this.save.finished[s.id] ?? 0) * 10 + (s.own ? 5 : s.hit ? 0 : 1);
    let list = [...songs].sort((a, b) => love(b) - love(a)).slice(0, 3);
    for (;;) {
      const more = list.length < songs.length;
      const options: Option[] = [...list.map((s) => ({ label: s.task.title, note: this.songNote(s) })), ...(more ? [{ label: 'Another song', note: 'Show the whole songbook' }] : []), { label: 'Back' }];
      $('panel').hidden = false;
      $('panel').innerHTML = `<div class="card"><h1>A song you love</h1><p>One you have played before begins with the whole piece. A new one takes longer than five minutes.</p><div class="grid">${this.choice.html(options)}</div></div>`;
      const i = await this.choice.ask(options, true);
      $('panel').hidden = true;
      const song = list[i];
      if (song) {
        const p = await this.perform({ ...song.task, knows: !!this.save.stars[song.id] });
        if (p) await this.sang(song, p);
        return !!p;
      }
      if (!more || i !== list.length) return false;
      list = songs;
    }
  }
  /** More takes than this mean the player really had to work for it. */
  private stubborn(task: Task): number {
    return task.phrases.length * 2 + 1;
  }
  /** Ends a recording early, and lets its keys go. */
  private quiet(): void {
    if (!this.replaying.length) return;
    this.replaying.forEach(clearTimeout);
    this.replaying = [];
    for (let n = 21; n < 109; n++) if (!this.held.has(n)) this.audio.noteOff(n);
    this.audio.sustain(false);
    this.audio.duck(1, 1);
  }
  private playBack(take: Played['take']): void {
    this.quiet();
    if (!take.length) return;
    const t0 = take[0]!.ms;
    this.audio.duck(0);
    for (const { ms, input } of take)
      this.replaying.push(setTimeout(() => {
        if (input.type === 'noteOn') this.audio.noteOn(input.note, input.velocity);
        if (input.type === 'noteOff') this.audio.noteOff(input.note);
        if (input.type === 'sustain') this.audio.sustain(input.down);
      }, ms - t0));
    this.replaying.push(setTimeout(() => this.quiet(), take.at(-1)!.ms - t0 + 1500));
  }

  // ---- encounters
  async fight(id: string, way?: Way): Promise<'calm' | 'rest' | 'left'> {
    const { r, view } = this;
    const old = way && FRIENDS[id as FriendId];
    const foe = old ? { ...FOES[id]!, says: old.says, calm: old.calm } : FOES[id]!;
    // Old friends cost no courage outside the encounter, and a livelier one begins with something else.
    const f = (this.fightNow = old ? startFight(foe, r, maxCourage(r), way > 1 ? 1 + Math.floor(Math.random() * (foe.intents.length - 1)) : 0) : startFight(foe, r));
    const lively = (t: Task): Task => (way && way > 1 && t.kind !== 'breathe' ? { ...t, title: `${t.title}, livelier`, bpm: Math.round(t.bpm * LIVELY) } : t);
    await this.fade(true);
    if (old) {
      // Only the picture travels. Ilo's place in the world stays what it was.
      this.sung[id] = 0;
      view.enter(SCENES[old.scene], 1);
      view.flows = !!SCENES[old.scene].sea;
      view.runs = true;
      const life = LIVES[old.scene];
      if (life) view.weather.over(true, life.climate);
      view.late = false;
    }
    view.battle = { sprite: id === 'later' ? null : id, wobble: 0, glow: 0, calm: 0, guard: false, flow: 0, turn: 0, finale: false };
    this.score.calm = 0;
    this.score.to('battle');
    $('talk').hidden = true;
    $('battle').hidden = false;
    view.gesture();
    let news = foe.says;
    let showAll = false;
    this.drawFight(news, []);
    await this.fade(false);
    const moves = Object.keys(MOVES) as MoveId[];
    let out: 'calm' | 'rest' | 'left' | null = null;
    while (!out) {
      const song = BOSS_SONG[id];
      const finish = canFinish(f);
      const options: Option[] = moves.map((m) => ({ label: MOVES[m].name, note: MOVES[m].text }));
      // The strongest move takes the place of the plain one, so no key changes its meaning.
      if (finish) options[0] = inFinale(f) ? { label: 'The whole song', note: `${song!.title}, up to its ending`, gold: true } : { label: 'Big finish', note: 'Two phrases, and twice the effect', gold: true };
      options.push({ label: 'Open the bag', note: `${r.items.tea ?? 0} tea, ${r.items.honey ?? 0} honey` }, { label: 'Walk away', note: 'You can always come back' });
      this.drawFight(news, options);
      const i = await this.choice.ask(options, true);
      if (i < 0 || i > moves.length) {
        out = 'left';
        break;
      }
      const move = moves[i];
      if (!move) {
        const bag: Option[] = [{ label: 'Ginger tea', note: 'Three courage back', off: !r.items.tea || f.courage >= maxCourage(r) }, { label: 'Honey drop', note: 'Kit shows every key', off: !r.items.honey || showAll }, { label: 'Back' }];
        this.drawFight(news, bag);
        const b = await this.choice.ask(bag, true);
        if (b === 0 && use(r, 'tea')) { f.courage = Math.min(maxCourage(r), f.courage + 3); news = 'Warm to the fingertips. That is better.'; }
        if (b === 1 && use(r, 'honey')) { showAll = true; news = 'Kit licks the honey off, glows brighter, and points at the keys.'; }
        continue;
      }
      const mastered = this.songs().filter((s) => (s.hit || s.own) && this.save.stars[s.id]).map((s) => s.task);
      const ending = move === 'melody' && finish;
      const first = SCENES[r.scene].isle === 'valley';
      const rule = phaseOf(f)?.rule;
      const part = (this.sung[id] ?? 0) % (song?.phrases.length ?? 1);
      const beat = phaseOf(f)?.beat;
      const base = () => ({ ...battleTask('melody', 0, this.save.skills, {}), ...(song!.meter && { meter: song!.meter }), ...(beat && { beat }) });
      let task: Task;
      if (move === 'melody' && song && (!ending || inFinale(f))) {
        const lines = rule === 'left' ? JACQUES_LEFT : song.phrases;
        task = ending ? { ...base(), title: song.title, goal: 'The whole song, to its very end.', phrases: song.phrases, finish: 'song' }
          : { ...base(), title: `${song.title}, phrase ${part + 1} of ${lines.length}`, goal: rule === 'left' ? 'The left hand sings alone. It can.' : rule === 'memory' ? 'Look at it well. The page goes white.' : song.goal, phrases: [lines[part]!], ...(rule === 'memory' && { memory: true }) };
      } else if (ending) task = finishTask(f.turn, this.save.skills, mastered, first);
      else {
        task = battleTask(move, f.turn, this.save.skills, { first, songs: mastered, clair: this.owns('clair'), saints: this.owns('saints'), row: this.owns('row'), smooth: this.has('oar'), short: this.has('hop'), left: this.has('lefty'), turns: this.has('letter'), under: this.has('flower9') || this.has('quarrel'), together: this.has('samefingers'), four: this.has('changes'), waves: this.has('waves'), float: this.has('fair'), heart: this.has('byheart') });
        if (beat && beat !== 'waltz' && !task.beat) task = { ...task, beat };
      }
      this.drawFight(news, []);
      $('battle').classList.add('playing');
      if (way === 3 && ending && inFinale(f)) task = { ...task, title: `${task.title}, by heart`, goal: 'Look at it well. The page goes white.', memory: true };
      const p = await this.perform(lively(id === 'blank' && song && move === 'melody' ? { ...task, dark: true } : task), showAll);
      $('battle').classList.remove('playing');
      if (!p) continue;
      showAll = false;
      if (song && move === 'melody' && (!ending || inFinale(f))) {
        if (!ending) this.sung[id] = part + 1;
        this.lastSong = p.take;
        if (ending) this.share = p.score;
      }
      const had = f.flow;
      const liked = foe.likes === move;
      const turn = takeTurn(f, move, p.quality, this.save.skills, r, {
        hands: task.skills.includes('Hands together') || (['quarrel', 'blank', 'flawless'].includes(id) && move === 'melody'), finish: ending, ...(move !== 'breathe' && { clean: p.tries <= 1 }),
      });
      view.battle.wobble = 1;
      view.battle.glow = 1;
      view.battle.calm = this.score.calm = 1 - f.unrest / foe.unrest;
      view.battle.flow = f.flow;
      if (turn.opened) view.battle.guard = false;
      if (!old) view.colour = Math.max(view.colour, colour(r.scene, r) + (1 - colour(r.scene, r)) * view.battle.calm);
      this.drawFight(`${liked ? 'It loves that. ' : ''}${p.quality > 0.85 ? 'Beautifully played.' : p.quality > 0.6 ? 'Well played.' : 'You did it, and in time.'} ${turn.phase ? (ending ? `${turn.calm} calmer, and right through!` : 'Something in it changes.') : turn.calm ? `${turn.calm} calmer.` : 'It is calm enough. Now it wants the song.'}${turn.opened ? ' The way in is open!' : ''}${!ending && !turn.over && f.flow > had ? (f.flow === FLOW ? ' Three in a row! A big finish is ready.' : r.flags.flow ? ` Flow ${f.flow} of ${FLOW}.` : ' And at the first take! Three of those in a row open a big finish.') : ''}${move === 'listen' ? ` ${foe.likesText}` : ''}`, []);
      await this.pause(f.flow > had && !r.flags.flow ? 3600 : 1900);
      if (f.flow > had) r.flags.flow = true;
      if (turn.over === 'calm') { out = 'calm'; break; }
      news = turn.answered ? turn.intent.answered : turn.intent.hit;
      if (!turn.answered) {
        this.audio.drum(1, 70);
        view.gesture();
      }
      if (turn.over === 'rest') out = 'rest';
      else if (turn.phase) {
        // The great turn: a held breath, a drum, and other music.
        this.audio.duck(0, 0.3);
        this.drawFight(news, []);
        await this.pause(1300);
        this.audio.drum(1, 110);
        this.audio.strike('crash', this.audio.ctx.currentTime, 0.5);
        this.audio.duck(1, 0.4);
        this.score.to('boss');
        view.battle.turn = 1;
        view.gesture();
        view.battle.guard = f.guarded;
        view.battle.finale = inFinale(f);
        news = ending && turn.phase.guard ? `It tries to hide, but your finish was faster.` : turn.phase.turn;
        this.drawFight(news, []);
        await this.pause(2600);
      }
    }
    this.fightNow = null;
    if (!old) r.courage = out === 'rest' ? maxCourage(r) : Math.max(1, f.courage);
    if (out === 'calm') {
      this.audio.swell(60);
      this.drawFight(foe.calm, [], f);
      await this.pause(3000);
    }
    await this.fade(true);
    $('battle').hidden = true;
    view.battle = null;
    this.score.to(SCENES[r.scene].cue);
    if (old) {
      this.enter(r.scene, [view.hero.x, view.hero.y]);
      await this.fade(false);
      return out;
    }
    if (out === 'rest') this.goHome();
    if (out === 'calm') r.flags[BOSS_SONG[id] ? `${id}Calm` : id] = true;
    this.refresh();
    await this.fade(false);
    if (out === 'rest') await this.say('kit', `That was plenty for one go. I carried you back to ${this.home.name}. You are heavier than you look.`, 'What your hands learned, they keep. Try Listen first next time. It tells you what the creature needs.');
    if (out === 'calm') {
      this.firm = true;
      await this.give(foe.reward);
    }
    return out;
  }
  /** How much of the last whole song was right. */
  private share = 0;
  async again(id: FriendId): Promise<void> {
    const { r } = this;
    const { name } = FOES[id]!;
    for (;;) {
      const m = meeting(r, id);
      const ways = ([1, 2, 3] as const).map((w): Option => ({ label: WAYS[w].name, note: isOpen(r, id, w) ? `${WAYS[w].text}${m.way >= w ? '. Done' : ''}` : `After ${WAYS[(w - 1) as Way].name.toLowerCase()}`, off: !isOpen(r, id, w) }));
      const options = [...ways, { label: 'Back' }];
      this.friendCard(name, `<p>${esc(BOSS_SONG[id]!.title)}. ${m.best ? `Your best whole song: ${m.best}%.` : 'You have not played it together again yet.'} An old friend costs you no courage, and you can stop at any time.</p>`, options);
      const i = await this.choice.ask(options, true);
      $('panel').hidden = true;
      if (i < 0 || i > 2) return;
      const way = (i + 1) as Way;
      const end = await this.fight(id, way);
      if (end === 'rest') await this.say('kit', 'That round goes to the old one. Look how pleased it is! Shall we ask for another? Nothing was lost, it was only a game.');
      if (end !== 'calm') continue;
      this.firm = true;
      const won = meet(r, id, way, this.share);
      const share = Math.round(this.share * 100);
      await this.give(won.echoes);
      await this.say('kit', `${won.first ? `A new seal, for "${WAYS[way].name}"! We have ${seals(r)} of ${FRIEND_IDS.length * 3}.` : 'Still got it.'} ${won.before && won.better ? `${share}% of the whole song. Last time your best was ${won.before}%. Your hands have been busy.` : won.better ? `${share}% of the whole song. I wrote it down, so we can beat it one day.` : `${share}% this time, and your best is still ${won.before}%. It is not going anywhere.`}`);
      for (const item of due(r)) {
        await this.give(0, item);
        await this.say('kit', { feather: 'A feather! Bright on one side, dark on the other. Wear it, it is in your bag. After a big finish, one note stays with you.', tell: 'Sheet music, and it gallops! It is in your songbook. Hold on to your ears.', sunrise: 'All fifteen! They made you a coat, all five of them. It is the colour of the very first light. It is in your bag.' }[item as 'tell']);
      }
    }
  }
  /** The old friends, from wherever you are. */
  async friends(): Promise<void> {
    if (!this.inWorld) return;
    await this.run(async () => {
      this.firm = true;
      for (;;) {
        const met = friends(this.r);
        if (!met.length) return;
        const n = seals(this.r);
        const next = PRIZES.find(([, item]) => !this.r.items[item]);
        const options: Option[] = [...met.map((id) => {
          const m = meeting(this.r, id);
          return { label: FOES[id]!.name, note: `${m.way} of 3 seals${m.best ? `, best song ${m.best}%` : ''}` };
        }), { label: 'Close' }];
        this.friendCard('Old friends', `<p>The great ones love to be woken again. Think of one of them, and Kit hums you there and back.</p><p>${n} of ${FRIEND_IDS.length * 3} seals. ${next ? `Something is waiting for you at ${next[0]}.` : 'You have won everything they had to give.'}</p>`, options);
        const i = await this.choice.ask(options, true);
        $('panel').hidden = true;
        const id = met[i];
        if (!id) return;
        await this.again(id);
      }
    });
    $('panel').hidden = true;
  }
  private friendCard(title: string, text: string, options: Option[]): void {
    $('talk').hidden = true;
    $('panel').hidden = false;
    $('panel').innerHTML = `<div class="card daily friends"><h1>${esc(title)}</h1>${text}<div class="answers">${this.choice.html(options)}</div></div>`;
  }
  /** Phrases already played to a creature that wants a whole song. */
  private sung: Record<string, number> = {};
  private drawFight(news: string, options: Option[], f = this.fightNow!): void {
    const { foe } = f;
    const intent = intentOf(f);
    const max = maxCourage(this.r);
    $('battle').innerHTML = `<div class="foebar"><div class="row between"><h2>${esc(foe.name)}</h2><span>${foe.id === 'later' ? 'Waking' : foe.id === 'mirror' ? 'Kinder' : foe.id === 'quarrel' ? 'In turn' : foe.id === 'blank' ? 'Remembering' : foe.id === 'flawless' ? 'Letting go' : 'Calm'}</span></div><div class="phases">${bar(1 - f.unrest / foe.unrest, 'Calm')}${(foe.phases ?? []).map((p, i) => `<b class="${i < f.phase ? 'on' : ''}" style="left:${100 - p.at * 100}%"></b>`).join('')}</div>
      ${f.guarded ? `<p class="hint">Guarded. ${MOVES[phaseOf(f)!.guard!].name} opens it.</p>` : inFinale(f) ? '<p class="hint">It wants the whole song.</p>' : ''}
      ${f.revealed ? `<p class="hint">Loves: ${MOVES[foe.likes].name}</p>` : ''}</div>
      <div class="mebar"><h2>Ilo and Kit</h2><span class="hearts" role="img" aria-label="Courage ${f.courage} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < f.courage ? 'on' : ''}"></i>`).join('')}</span>
      <span class="flow ${f.flow >= FLOW ? 'full' : ''}" role="img" aria-label="Flow ${f.flow} of ${FLOW}"><small>Flow</small>${Array.from({ length: FLOW }, (_, i) => `<i class="${i < f.flow ? 'on' : ''}">\u266a</i>`).join('')}</span></div>
      <div class="turn"><p class="news">${esc(news)}</p>${options.length ? `<p class="intent">${esc(intent.text)}</p><div class="moves">${this.choice.html(options)}</div>` : ''}</div>`;
    $('live').textContent = news;
  }

  // ---- menu
  toggleMenu(tab: Tab = 'Quests'): void {
    if (this.tab) {
      this.hushTaste();
      this.tab = null;
      this.setup.close();
      $('panel').hidden = true;
      this.refresh();
      this.saveNow();
    } else if (!this.busy) {
      this.tab = tab;
      this.drawMenu();
    }
  }
  /** Everything in the menu that can be pressed, in reading order. */
  private stops(): HTMLElement[] {
    return [...$('panel').querySelectorAll<HTMLElement>('button:enabled, input, select')];
  }
  /** Keys for the menu: a number or left and right change the page, up and down move, Enter presses. */
  menuKey(code: string): boolean {
    if (!this.tab) return false;
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    const side = code === 'ArrowRight' ? 1 : code === 'ArrowLeft' ? -1 : 0;
    const here = this.stops().indexOf(document.activeElement as HTMLElement);
    if (n || side) {
      const to = n ? TABS[Number(n) - 1] : TABS[(TABS.indexOf(this.tab) + side + TABS.length) % TABS.length];
      if (!to) return true;
      this.setup.close();
      this.hushTaste();
      this.tab = to;
      this.drawMenu();
    } else if (code === 'ArrowDown' || code === 'ArrowUp') {
      const all = this.stops();
      const first = all.findIndex((b) => !b.dataset.tab && !b.dataset.close);
      const i = here < 0 ? Math.max(0, first) : (here + (code === 'ArrowDown' ? 1 : -1) + all.length) % all.length;
      all[i]?.focus();
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.stops()[here]?.click();
    else return false;
    return true;
  }
  drawMenu(): void {
    if (!this.tab) return;
    const kept = this.stops().indexOf(document.activeElement as HTMLElement);
    const { r } = this;
    const { skills } = this.save;
    let body = '';
    if (this.tab === 'Quests') body = (friends(r).length ? `<section class="quest"><h3>Old friends</h3><p>The great creatures you have calmed would love to play with you again, livelier or by heart. ${seals(r)} of ${FRIEND_IDS.length * 3} seals.</p><div class="row"><button data-friends="1">Meet an old friend</button></div></section>` : '') + quests(r).map((q) => `<section class="quest ${q.done ? 'done' : ''}"><h3>${esc(q.title)}${q.done ? ', done' : ''}</h3><p>${esc(q.text)}</p></section>`).join('');
    if (this.tab === 'Ilo') {
      const points = pathPoints(r, skills);
      body = `<div class="columns"><section class="stack"><h3>Level ${level(skills)}</h3><p>Strengths grow only from real playing, and never drop.</p><div>${SKILLS.map((s) => `<div class="skill"><span>${s}</span>${bar(skills[s], s)}</div>`).join('')}</div></section>
      <section class="stack"><h3>${points > 0 ? `Choose ${points === 1 ? 'a gift' : `${points} gifts`}` : 'Who you are becoming'}</h3>${PATHS.map((p) => `<button class="choice" data-path="${p}" ${points > 0 ? '' : 'disabled'}><span>${p}${r.paths[p] ? `, ${r.paths[p]}` : ''}</span><small>${PATH_GIFT[p]}${this.has(`lean${p}`) ? ' Your own words lean this way, so it already works a little.' : ''}</small></button>`).join('')}</section></div>`;
    }
    if (this.tab === 'Bag') {
      const own = (Object.keys(ITEMS) as ItemId[]).filter((id) => r.items[id]);
      body = `<p class="purse">${count(r.echoes)}</p><div class="grid">${own.map((id) => {
        const worn = r.charm === id || r.coat === id;
        const can = CHARMS.includes(id) || COATS.includes(id);
        return `<button class="choice" data-wear="${id}" ${can ? `aria-pressed="${worn}"` : 'disabled'}><span>${ITEMS[id].name}${isKept(id) ? '' : `, ${r.items[id]}`}</span><small>${ITEMS[id].text}${can ? (worn ? ' Press to take off.' : ' Press to wear.') : ''}</small></button>`;
      }).join('')}</div>${own.length ? '' : '<p>Empty, apart from a biscuit crumb. Kit says it was already there.</p>'}`;
    }
    if (this.tab === 'Songbook') body = `<p>Sit down at any piano to play these, or to bring a song of your own.</p><div class="grid">${this.songs().map((s) => `<div class="choice still"><span>${s.open ? esc(s.task.title) : 'A song you have not met yet'}</span><small>${s.open ? this.songNote(s) : 'Keep exploring'}</small>${s.own ? `<button data-forget="${esc(s.id)}">Remove</button>` : ''}</div>`).join('')}</div>`;
    if (this.tab === 'Practice') body = `<p>You hear every piece first. Then you find the notes, and then you play it in time, starting whenever you like. The way goes on when enough of it was right: the notes, the beat, and what the page asks for, such as soft or smooth. A slower speed is always allowed.</p>
      <h3>How much is enough?</h3><div class="grid">${Object.entries(STANDARDS).map(([id, s]) => `<button class="choice" data-standard="${id}" aria-pressed="${id === this.save.standard}"><span>${s.name}</span><small>${s.text}</small></button>`).join('')}</div>
      <h3>Letters beside the notes</h3><div class="grid">${([['help', 'When I need help', 'Together with the key that lights up'], ['all', 'Always', 'On every note, except where you read at sight'], ['never', 'Never', 'Only the notes']] as const).map(([id, name, text]) => `<button class="choice" data-names="${id}" aria-pressed="${this.save.names === id}"><span>${name}</span><small>${text}</small></button>`).join('')}</div>
      <h3>While you play</h3><div class="grid">${([['auto', 'Drums that fit', 'Every piece brings its own beat. It starts with your first note, and grows with every phrase'], ['clicks', 'Plain clicks', 'One on every beat'], ['off', 'Nothing', 'Only you and the piano']] as const).map(([id, name, text]) => `<button class="choice" data-beat="${id}" aria-pressed="${this.save.beat === id}"><span>${name}</span><small>${text}</small></button>`).join('')}<button class="choice" data-along="band" aria-pressed="${this.save.band}"><span>Whole band while learning, ${this.save.band ? 'on' : 'off'}</span><small>Bass and chords that play along. You never play these yourself. Otherwise they wait for the show</small></button></div>`;
    if (this.tab === 'Band') body = this.bandHtml();
    if (this.tab === 'Sound') body = this.setup.soundHtml();
    if (this.tab === 'Instrument') body = this.setup.html();
    $('panel').hidden = false;
    $('panel').innerHTML = `<div class="card"><div class="row between"><div class="row" role="tablist">${TABS.map((t, i) => `<button role="tab" data-tab="${t}" aria-selected="${t === this.tab}" aria-pressed="${t === this.tab}"><kbd class="n">${i + 1}</kbd> ${t}</button>`).join('')}</div><button data-close="1">Close <kbd>Esc</kbd></button></div>${body}</div>`;
    if (kept >= 0) this.stops()[kept]?.focus({ preventScroll: true });
  }
  private bandHtml(): string {
    const { r } = this;
    const here = joined(r.flags);
    return `<p>They play when you hear a whole piece, at every show, and on the stage of the fair. While you play a show, press a name, or pads 1 to 4, to let somebody rest and call them back.</p><div class="row"><button class="main" data-taste="1">Hear them together</button></div>${CHAIRS.map((c) => {
      const all = MUSICIANS.filter((m) => m.chair === c);
      const away = all.length - all.filter((m) => here.includes(m)).length;
      const now = seated(r).find((m) => m.chair === c)?.id ?? (r.band[c] === 'none' ? 'none' : 'auto');
      const seat = (id: string, name: string, text: string, pic = '') => `<button class="choice seat" data-seat="${c}:${id}" aria-pressed="${now === id}">${pic}<span>${name}</span><small>${text}</small></button>`;
      return `<h3>${CHAIR_NAMES[c].name}</h3><p>${CHAIR_NAMES[c].text}</p><div class="grid">${all.filter((m) => here.includes(m)).map((m) => seat(m.id, `${m.name}, ${m.plays}`, m.text, `<img src="./art/sprites/band-${m.id}.webp" alt="">`)).join('')}${seat('auto', 'Whoever fits', CHAIR_NAMES[c].auto)}${seat('none', 'Nobody', 'This chair stays empty')}${away ? `<div class="choice still"><span>${away === 1 ? 'Somebody' : `${away} people`} you have yet to help</span><small>Friends join when you have played for them</small></div>` : ''}</div>`;
    }).join('')}`;
  }
  /** Four bars of everybody, or of one chair with the drums. */
  private taste(only?: Chair): void {
    const line = lineOf(this.r);
    if (only) for (const c of CHAIRS) if (c !== only && c !== 'beat') line[c] = 'none';
    this.audio.duck(0, 0.2);
    clearTimeout(this.tasting);
    this.taster.start(this.audio.ctx.currentTime + 0.12, 0.6, { from: 0, beats: 16, meter: 4, beat: 'pop', layers: 2, along: 'band', chords: readChords('C Am F G'), line, gaps: Array.from({ length: 32 }, (_, i) => i % 8 > 3), finish: false });
    this.tasting = setTimeout(() => this.audio.duck(1, 1), 10200);
  }
  private tasting: ReturnType<typeof setTimeout> | undefined;
  private hushTaste(): void {
    if (!this.tasting) return;
    clearTimeout(this.tasting);
    this.tasting = undefined;
    this.taster.stop();
    this.audio.duck(1, 0.8);
  }
  private panelClick(e: Event): void {
    const b = (e.target as HTMLElement).closest('button');
    if (!b || !this.tab) return;
    const d = b.dataset;
    if (d.close) return this.toggleMenu();
    if (d.taste) return this.taste();
    if (d.friends) {
      this.toggleMenu();
      return void this.friends();
    }
    if (d.tab) {
      this.setup.close();
      this.hushTaste();
      this.tab = d.tab as Tab;
    } else if (d.seat) {
      const [chair, id] = d.seat.split(':') as [Chair, string];
      this.r.band[chair] = id;
      if (id === 'none') this.hushTaste();
      else this.taste(chair);
    } else if (d.path) {
      this.r.paths[d.path as 'Builder']++;
      this.audio.swell(60);
    } else if (d.wear) {
      const id = d.wear as ItemId;
      if (COATS.includes(id)) this.wear(this.r.coat === id ? null : id);
      else this.r.charm = this.r.charm === id ? null : id;
    } else if (d.along) this.save.band = !this.save.band;
    else if (d.beat) {
      this.save.beat = d.beat as BeatSetting;
      this.save.beats = {}; // a choice for the whole game goes for every piece
    }
    else if (d.names) this.save.names = d.names as Names;
    else if (d.standard) this.save.standard = d.standard as StandardId;
    else if (d.forget) {
      if (!b.dataset.sure) {
        b.dataset.sure = '1';
        b.textContent = 'Really remove?';
        return;
      }
      this.save.own = this.save.own.filter((s) => s.id !== d.forget);
      delete this.save.stars[d.forget];
    } else if (!this.setup.click(d)) return;
    this.store();
    this.drawMenu();
  }
}

const count = (n: number): string => `${n} ${n === 1 ? 'echo' : 'echoes'}`;
