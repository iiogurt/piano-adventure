import type { AudioEngine } from './audio/engine';
import type { Score } from './audio/score';
import { OPENING, TALK, type Speaker, type Stage } from './content/story';
import { battleTask, ODE, QUEST_TASKS, SONGBOOK, tune, type Task } from './content/tasks';
import { colour, FOES, quests, SCENES, type Actor } from './content/world';
import { intentOf, MOVES, startFight, takeTurn, type Fight, type MoveId } from './core/battle';
import { Ground, type Pt } from './core/nav';
import { buy, CHARMS, COATS, isKept, ITEMS, level, maxCourage, newRpg, PATH_GIFT, PATHS, pathPoints, use, type ItemId, type Rpg, type SceneId } from './core/rpg';
import type { Save } from './core/save';
import { grow, SKILLS } from './core/skills';
import { Choice, type Option } from './ui/choice';
import { bar, esc } from './ui/html';
import { Performer, type Played } from './ui/perform';
import type { Setup } from './ui/setup';
import type { Facing, WorldView } from './ui/view';

const NAMES: Record<Speaker, string> = { kit: 'Kit', ilo: 'Ilo', brill: 'Oma Brill', barto: 'Barto', pim: 'Pim', senn: 'Senn', later: 'The Later', tale: '' };
const $ = (id: string) => document.getElementById(id)!;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const TABS = ['Quests', 'Ilo', 'Bag', 'Songbook', 'Instrument'] as const;
type Tab = (typeof TABS)[number];

/** Runs the adventure: walking, talking, trading, encounters, and what they change. */
export class Game implements Stage {
  readonly choice: Choice;
  readonly performer: Performer;
  readonly held = new Set<number>();
  /** Direction from keys or pads, each part from -1 to 1. */
  readonly stick = new Set<'up' | 'down' | 'left' | 'right'>();
  private ground!: Ground;
  private path: Pt[] = [];
  private goal: Actor | null = null;
  private trail: Pt[] = [];
  /** More than zero while a scene of the story runs and the player cannot walk. */
  private busy = 0;
  private playing = false;
  private tab: Tab | null = null;
  private quietUntil = 0;
  private fightNow: Fight | null = null;
  private stepAt = 0;
  private lastTake: Played['take'] = [];

  constructor(private save: Save, private store: () => void, private audio: AudioEngine, private score: Score, private view: WorldView, private setup: Setup) {
    this.choice = new Choice(document.body);
    this.performer = new Performer($('perform'), audio, {
      save: () => save, held: this.held, sing: () => view.sing(), say: (t) => ($('live').textContent = t),
    });
    $('panel').addEventListener('click', (e) => this.panelClick(e));
    $('panel').addEventListener('change', (e) => setup.change(e.target));
    $('hud').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b?.id === 'menu') this.toggleMenu();
      if (b?.id === 'act') this.interact();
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
  async begin(fresh: boolean): Promise<void> {
    if (fresh) this.save.rpg = newRpg();
    const { r } = this;
    this.playing = true;
    this.view.coat = r.coat;
    this.enter(r.scene, [r.x, r.y]);
    $('hud').hidden = false;
    if (!r.started) {
      r.started = true;
      await this.run(OPENING);
    }
  }
  private enter(id: SceneId, at: Pt): void {
    const { r, view } = this;
    const scene = SCENES[id];
    this.ground = new Ground(scene.floor, scene.blocks);
    const [x, y] = this.ground.nearest(...at) ?? at;
    r.scene = id;
    Object.assign(view.hero, { x, y, moving: false });
    const kit = this.ground.nearest(x - 60, y + 14) ?? [x, y];
    Object.assign(view.kit, { x: kit[0], y: kit[1], moving: false });
    this.trail = [];
    this.stop();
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
    view.actors = scene.actors.filter((a) => a.when?.(r) ?? true);
    view.colour = colour(r.scene, r);
    view.millTurns = !!r.flags.mill;
    const f = r.flags;
    this.score.awake = f.awake ? 3 : (f.mill ? 1 : 0) + (f.lanterns ? 1 : 0) + (f.bird ? 1 : 0);
    view.marks = new Set([
      ...(!f.met || (f.mill && !f.toldEast) || (f.awake && !f.told) ? ['brill'] : []),
      ...(f.met && !f.mill ? ['piano'] : []), ...(!f.bird ? ['pim'] : []), ...(!f.lanterns ? ['senn'] : []),
      ...(!f.awake ? ['later'] : []), ...(!f.barto ? ['barto'] : []),
    ]);
    const q = quests(r)[0]!;
    $('stats').innerHTML = `<b>${esc(scene.name)}</b><span class="hearts" role="img" aria-label="Courage ${r.courage} of ${maxCourage(r)}">${Array.from({ length: maxCourage(r) }, (_, i) => `<i class="${i < r.courage ? 'on' : ''}"></i>`).join('')}</span><span>${count(r.echoes)}</span>`;
    $('quest').innerHTML = `<b>${esc(q.title)}</b><span>${esc(q.text)}</span>`;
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
    else this.view.hero.moving = this.view.kit.moving = false;
    this.view.covered = this.performer.active ? 0.55 : $('talk').hidden ? 0 : 0.3;
    if (this.playing) this.view.draw(dt);
  }
  private walk(dt: number): void {
    const { hero } = this.view;
    let dx = Number(this.stick.has('right')) - Number(this.stick.has('left'));
    let dy = Number(this.stick.has('down')) - Number(this.stick.has('up'));
    const tall = SCENES[this.r.scene].tall(hero.y);
    const speed = tall * 1.18 * dt;
    if (dx || dy) this.stop();
    else if (this.path.length) {
      const [px, py] = this.path[0]!;
      dx = px - hero.x;
      dy = py - hero.y;
      if (Math.hypot(dx, dy) <= speed * 1.1) {
        [hero.x, hero.y] = this.path.shift()!;
        if (!this.path.length) return this.arrive();
      }
    }
    const len = Math.hypot(dx, dy);
    const before: Pt = [hero.x, hero.y];
    if (len > 0) {
      // The scene is seen from above at an angle, so walking away from us covers less of the picture.
      const vx = (dx / len) * speed;
      const vy = (dy / len) * speed * (this.path.length ? 1 : 0.72);
      [hero.x, hero.y] = this.ground.slide(hero.x, hero.y, vx, vy);
      hero.face = facing(dx, dy);
    }
    const moved = Math.hypot(hero.x - before[0], hero.y - before[1]);
    hero.moving = moved > speed * 0.2;
    if (hero.moving) {
      hero.stride = (hero.stride + dt / 1.25) % 1;
      if (Math.floor(hero.stride * 2) !== this.stepAt) {
        this.stepAt = Math.floor(hero.stride * 2);
        this.audio.footstep();
      }
    } else if (this.path.length && len > 0) this.stop();
    this.follow(dt, tall);
    this.look();
  }
  private follow(dt: number, tall: number): void {
    const { hero, kit } = this.view;
    const last = this.trail.at(-1);
    if (!last || Math.hypot(hero.x - last[0], hero.y - last[1]) > 12) this.trail.push([hero.x, hero.y]);
    const gap = Math.hypot(hero.x - kit.x, hero.y - kit.y);
    kit.moving = gap > tall * 0.52;
    if (!kit.moving) {
      this.trail = this.trail.slice(-6);
      return;
    }
    while (this.trail.length > 1 && Math.hypot(this.trail[0]![0] - kit.x, this.trail[0]![1] - kit.y) < 14) this.trail.shift();
    const [tx, ty] = this.trail[0]!;
    const d = Math.hypot(tx - kit.x, ty - kit.y) || 1;
    const v = Math.min(d, tall * dt * (gap > tall ? 1.7 : 1.15));
    if (Math.abs(tx - kit.x) > 2) kit.face = tx < kit.x ? 'left' : 'right';
    kit.x += ((tx - kit.x) / d) * v;
    kit.y += ((ty - kit.y) / d) * v;
    kit.stride = (kit.stride + dt * 1.4) % 1;
  }
  /** Notices what is close: someone to talk to, a creature in the way, or a road out. */
  private look(): void {
    const { view, r } = this;
    const { hero } = view;
    const reach = (a: Actor) => Math.hypot(hero.x - (a.stand ?? a.at)[0], (hero.y - (a.stand ?? a.at)[1]) * 1.3) / (a.reach ?? 125);
    const near = view.actors.filter((a) => reach(a) < 1).sort((a, b) => reach(a) - reach(b))[0] ?? null;
    if (near !== view.near) {
      view.near = near;
      $('act').hidden = !near;
      if (near) $('act').innerHTML = `<kbd>E</kbd> ${esc(near.verb)}`;
    }
    if (performance.now() < this.quietUntil) return;
    if (near?.bumps) return this.interact();
    const exit = SCENES[r.scene].exits.find((e) => hero.x >= e.x && hero.x <= e.x + e.w && hero.y >= e.y && hero.y <= e.y + e.h);
    if (!exit) return;
    if (exit.needs && !r.flags[exit.needs]) {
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
    if (goal && this.view.near === goal) this.interact();
  }
  interact(): void {
    const a = this.view.near;
    if (!a || !this.inWorld) return;
    const { hero } = this.view;
    this.stop();
    hero.face = a.id === 'later' || a.id === 'piano' ? 'back' : a.at[0] < hero.x ? 'left' : 'right';
    void this.run(async (s) => {
      await TALK[a.id]!(s);
      if (a.bumps && !this.has(a.id)) this.stepBack(a.at);
    });
  }
  private async run(scene: (s: Stage) => Promise<void>): Promise<void> {
    this.busy++;
    $('hud').classList.add('talking');
    try {
      await scene(this);
    } finally {
      this.busy--;
      $('talk').hidden = true;
      $('hud').classList.toggle('talking', this.busy > 0);
      this.quietUntil = performance.now() + 500;
      this.view.near = null;
      $('act').hidden = true;
      this.refresh();
      this.saveNow();
    }
  }
  /** Notes played while walking: the world hears them, wherever you are. */
  freeNote(note: number): void {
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
    this.refresh();
    this.saveNow();
  }
  lean(path: 'Listener' | 'Storyteller' | 'Builder'): void {
    if (this.has(`lean${path}`)) return;
    this.toast(`That sounded like a ${path}.`);
    this.r.flags[`lean${path}`] = true;
  }
  async say(who: Speaker, ...lines: string[]): Promise<void> {
    for (const line of lines) {
      this.talk(who, line, [{ label: 'Continue' }]);
      await this.choice.ask([{ label: 'Continue' }]);
    }
    $('talk').hidden = true;
  }
  async ask(who: Speaker, text: string, ...answers: string[]): Promise<number> {
    const options = answers.map((label) => ({ label }));
    this.talk(who, text, options);
    const i = await this.choice.ask(options);
    $('talk').hidden = true;
    return i;
  }
  private talk(who: Speaker, text: string, options: Option[]): void {
    const el = $('talk');
    el.hidden = false;
    el.dataset.who = who;
    el.innerHTML = `${who === 'tale' || who === 'later' ? '' : `<div class="portrait ${who}" aria-hidden="true"></div>`}<div class="words">${NAMES[who] ? `<h2>${NAMES[who]}</h2>` : ''}<p>${esc(text)}</p><div class="answers">${this.choice.html(options)}</div></div>`;
    $('live').textContent = `${NAMES[who]}: ${text}`;
    this.voice(who);
  }
  /** Everyone speaks with an instrument instead of a recorded voice. */
  private voice(who: Speaker): void {
    if (who === 'tale') return;
    const [ins, root, gap] = ({ kit: ['harp', 72, 0.09], ilo: ['piano', 60, 0.12], brill: ['cello', 48, 0.16], barto: ['cello', 43, 0.1], pim: ['flute', 76, 0.09], senn: ['flute', 64, 0.2], later: ['cello', 36, 0.4] } as const)[who];
    const scale = [0, 2, 4, 7, 9, 12];
    const t = this.audio.ctx.currentTime;
    for (let i = 0; i < 4; i++) this.audio.play(ins, root + scale[Math.floor(Math.random() * scale.length)]!, t + i * gap, gap * 1.4, 0.4, false);
  }
  async play(id: keyof typeof QUEST_TASKS): Promise<number | null> {
    const p = await this.perform(QUEST_TASKS[id]);
    return p && p.quality;
  }
  private async perform(task: Task, showAll = false): Promise<Played | null> {
    const p = await this.performer.start(task, showAll);
    if (!p) return null;
    this.lastTake = p.take;
    const before = level(this.save.skills);
    for (const s of task.skills) {
      const evidence = s === 'Pulse' ? p.even ?? 0.5 : s === 'Ease' ? p.ease ?? (task.kind === 'breathe' ? 0.8 : null) : p.quality;
      if (evidence !== null) this.save.skills = grow(this.save.skills, s, evidence);
    }
    this.store();
    if (level(this.save.skills) > before) {
      this.audio.swell(60);
      this.toast(`Level ${level(this.save.skills)}. A new gift is waiting in the menu.`);
    }
    return p;
  }
  async give(echoes: number, item?: ItemId): Promise<void> {
    const n = Math.round(echoes * (1 + 0.1 * Math.min(3, this.r.paths.Storyteller)));
    this.r.echoes += n;
    if (item) this.r.items[item] = (this.r.items[item] ?? 0) + 1;
    [72, 76, 79].forEach((note, i) => this.audio.bell(note, i * 0.08));
    this.toast(`${count(n)}${item ? ` and 1 ${ITEMS[item].name.toLowerCase()}` : ''}`);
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
    if (this.r.scene !== 'village') this.enter('village', SCENES.village.actors.find((a) => a.id === 'bench')!.stand!);
    this.r.courage = maxCourage(this.r);
    this.refresh();
    this.saveNow();
    await wait(500);
    await this.fade(false);
    await this.say('kit', 'All your courage is back. Nothing you learned went anywhere, either.');
  }
  toast(text: string): void {
    const el = document.createElement('p');
    el.textContent = text;
    $('toasts').append(el);
    setTimeout(() => el.remove(), 3600);
  }

  // ---- trade and songs
  async shop(): Promise<void> {
    const ids = Object.keys(ITEMS) as ItemId[];
    let line = 'Everything here has been loved at least once.';
    for (;;) {
      const { r } = this;
      const options: Option[] = [...ids.map((id) => ({
        label: `${ITEMS[id].name}, ${ITEMS[id].price} echoes`,
        note: isKept(id) && r.items[id] ? 'You own this.' : ITEMS[id].text + (r.items[id] ? ` You have ${r.items[id]}.` : ''),
        off: r.echoes < ITEMS[id].price || (isKept(id) && !!r.items[id]),
      })), { label: 'That is all, thank you' }];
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
        line = CHARMS.includes(id) || COATS.includes(id) ? 'Suits you! You can change what you wear in your bag.' : id === 'clair' || id === 'saints' ? 'Good choice. Play it at any piano. Your encounters will hear it too.' : 'Pleasure doing business.';
        this.refresh();
        this.saveNow();
      }
    }
    $('panel').hidden = true;
  }
  private wear(id: ItemId | null): void {
    this.r.coat = this.view.coat = id;
  }
  private songs(): { task: Task; id: string; open: boolean }[] {
    return SONGBOOK.map((s) => ({ ...s, open: !s.needs || this.has(s.needs) || !!this.r.items[s.needs as ItemId] }));
  }
  async songbook(): Promise<void> {
    for (;;) {
      const songs = this.songs().filter((s) => s.open);
      const options: Option[] = [...songs.map((s) => ({ label: s.task.title, note: s.task.skills.join(' and ') + (this.save.finished[s.id] ? `, played ${this.save.finished[s.id]}` : '') })), ...(this.lastTake.length ? [{ label: 'Hear what I just played' }] : []), { label: 'Close the songbook' }];
      $('panel').hidden = false;
      $('panel').innerHTML = `<div class="card"><h1>Songbook</h1><p>Nothing here is scored against anyone. Pick something, or simply play.</p><div class="grid">${this.choice.html(options)}</div></div>`;
      const i = await this.choice.ask(options, true);
      const song = songs[i];
      if (song) {
        $('panel').hidden = true;
        const p = await this.perform(song.task);
        if (p) {
          this.save.finished[song.id] = (this.save.finished[song.id] ?? 0) + 1;
          this.store();
          await this.say('kit', p.even !== null && p.even > 0.8 ? `Your beat was ${Math.round(p.even * 100)}% even, by your own clock. I could have danced to it.` : p.strays === 0 ? 'Every single note, where it belongs.' : 'You stayed with it to the end. That is the part nobody can teach.');
        }
      } else if (options[i]?.label.startsWith('Hear')) this.replay();
      else break;
    }
    $('panel').hidden = true;
  }
  private replay(): void {
    const t0 = this.lastTake[0]!.ms;
    this.audio.duck(0);
    for (const { ms, input } of this.lastTake)
      setTimeout(() => {
        if (input.type === 'noteOn') this.audio.noteOn(input.note, input.velocity);
        if (input.type === 'noteOff') this.audio.noteOff(input.note);
        if (input.type === 'sustain') this.audio.sustain(input.down);
      }, ms - t0);
    setTimeout(() => this.audio.duck(1, 1), this.lastTake.at(-1)!.ms - t0 + 1500);
  }

  // ---- encounters
  async fight(id: string): Promise<'calm' | 'rest' | 'left'> {
    const { r, view } = this;
    const foe = FOES[id]!;
    const f = (this.fightNow = startFight(foe, r));
    await this.fade(true);
    view.battle = { sprite: id === 'later' ? null : id, wobble: 0, glow: 0, calm: 0 };
    this.score.to('battle');
    $('talk').hidden = true;
    $('battle').hidden = false;
    let news = foe.says;
    let showAll = false;
    this.drawFight(news, []);
    await this.fade(false);
    const moves = Object.keys(MOVES) as MoveId[];
    let out: 'calm' | 'rest' | 'left' | null = null;
    while (!out) {
      const options: Option[] = moves.map((m) => ({ label: MOVES[m].name, note: MOVES[m].text }));
      options.push({ label: 'Bag and more', note: `${r.items.tea ?? 0} tea, ${r.items.honey ?? 0} honey` });
      this.drawFight(news, options);
      const i = await this.choice.ask(options);
      const move = moves[i];
      if (!move) {
        const bag: Option[] = [{ label: 'Ginger tea', note: 'Three courage back', off: !r.items.tea || f.courage >= maxCourage(r) }, { label: 'Honey drop', note: 'Kit shows every key', off: !r.items.honey || showAll }, { label: 'Walk away', note: 'You can always come back' }, { label: 'Back' }];
        this.drawFight(news, bag);
        const b = await this.choice.ask(bag, true);
        if (b === 0 && use(r, 'tea')) { f.courage = Math.min(maxCourage(r), f.courage + 3); news = 'Warm to the fingertips. That is better.'; }
        if (b === 1 && use(r, 'honey')) { showAll = true; news = 'Kit licks the honey off, glows brighter, and points at the keys.'; }
        if (b === 2) out = 'left';
        continue;
      }
      // The Later is waiting for one whole song, so Melody carries on where it stopped.
      const task = id === 'later' && move === 'melody'
        ? { ...battleTask('melody', 0, this.save.skills, { clair: false, saints: false }), title: `Ode to Joy, phrase ${(this.ode % 4) + 1} of 4`, goal: 'The song it has been waiting for.', phrases: [tune(ODE[this.ode % 4]!)] }
        : battleTask(move, f.turn, this.save.skills, { clair: !!r.items.clair, saints: !!r.items.saints });
      this.drawFight(news, []);
      $('battle').classList.add('playing');
      const p = await this.perform(task, showAll);
      $('battle').classList.remove('playing');
      if (!p) continue;
      showAll = false;
      if (id === 'later' && move === 'melody') this.ode++;
      const liked = foe.likes === move;
      const turn = takeTurn(f, move, p.quality, this.save.skills, r);
      view.battle.wobble = 1;
      view.battle.glow = 1;
      view.battle.calm = 1 - f.unrest / foe.unrest;
      view.colour = Math.max(view.colour, colour(r.scene, r) + (1 - colour(r.scene, r)) * view.battle.calm);
      this.drawFight(`${liked ? 'It loves that. ' : ''}${p.quality > 0.85 ? 'Beautifully played.' : p.quality > 0.6 ? 'Well played.' : 'Every note counted.'} ${turn.calm} calmer.${move === 'listen' ? ` ${foe.likesText}` : ''}`, []);
      await wait(1700);
      if (turn.over === 'calm') { out = 'calm'; break; }
      news = turn.answered ? turn.intent.answered : turn.intent.hit;
      if (!turn.answered) this.audio.drum(1, 70);
      if (turn.over === 'rest') out = 'rest';
    }
    this.fightNow = null;
    r.courage = out === 'rest' ? maxCourage(r) : Math.max(1, f.courage);
    if (out === 'calm') {
      this.audio.swell(60);
      this.drawFight(foe.calm, [], f);
      await wait(2600);
    }
    await this.fade(true);
    $('battle').hidden = true;
    view.battle = null;
    this.score.to(SCENES[r.scene].cue);
    if (out === 'rest') this.enter('village', SCENES.village.actors.find((a) => a.id === 'bench')!.stand!);
    if (out === 'calm') r.flags[id === 'later' ? 'laterCalm' : id] = true;
    this.refresh();
    await this.fade(false);
    if (out === 'rest') await this.say('kit', 'That was plenty for one go. I carried you back to the well. You are heavier than you look.', 'What your hands learned, they keep. Try Listen first next time. It tells you what the creature needs.');
    if (out === 'calm') await this.give(foe.reward);
    return out;
  }
  /** Phrases of the Ode already played to The Later. */
  private ode = 0;
  private drawFight(news: string, options: Option[], f = this.fightNow!): void {
    const { foe } = f;
    const intent = intentOf(f);
    const max = maxCourage(this.r);
    $('battle').innerHTML = `<div class="foebar"><div class="row between"><h2>${esc(foe.name)}</h2><span>${foe.id === 'later' ? 'Waking' : 'Calm'}</span></div>${bar(1 - f.unrest / foe.unrest, 'Calm')}
      ${f.revealed ? `<p class="hint">Loves: ${MOVES[foe.likes].name}</p>` : ''}</div>
      <div class="mebar"><h2>Ilo and Kit</h2><span class="hearts" role="img" aria-label="Courage ${f.courage} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < f.courage ? 'on' : ''}"></i>`).join('')}</span></div>
      <div class="turn"><p class="news">${esc(news)}</p>${options.length ? `<p class="intent">${esc(intent.text)}</p><div class="moves">${this.choice.html(options)}</div>` : ''}</div>`;
    $('live').textContent = news;
  }

  // ---- menu
  toggleMenu(tab: Tab = 'Quests'): void {
    if (this.tab) {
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
  drawMenu(): void {
    if (!this.tab) return;
    const { r } = this;
    const { skills } = this.save;
    let body = '';
    if (this.tab === 'Quests') body = quests(r).map((q) => `<section class="quest ${q.done ? 'done' : ''}"><h3>${esc(q.title)}${q.done ? ', done' : ''}</h3><p>${esc(q.text)}</p></section>`).join('');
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
    if (this.tab === 'Songbook') body = `<p>Sit down at a piano to play these.</p><div class="grid">${this.songs().map((s) => `<div class="choice still"><span>${s.open ? esc(s.task.title) : 'A song you have not met yet'}</span><small>${s.open ? `${s.task.skills.join(' and ')}${this.save.finished[s.id] ? `, played ${this.save.finished[s.id]}` : ''}` : 'Keep exploring'}</small></div>`).join('')}</div>`;
    if (this.tab === 'Instrument') body = this.setup.html();
    $('panel').hidden = false;
    $('panel').innerHTML = `<div class="card"><div class="row between"><div class="row" role="tablist">${TABS.map((t) => `<button role="tab" data-tab="${t}" aria-selected="${t === this.tab}" aria-pressed="${t === this.tab}">${t}</button>`).join('')}</div><button data-close="1">Close</button></div>${body}</div>`;
  }
  private panelClick(e: Event): void {
    const b = (e.target as HTMLElement).closest('button');
    if (!b || !this.tab) return;
    const d = b.dataset;
    b.blur();
    if (d.close) return this.toggleMenu();
    if (d.tab) {
      this.setup.close();
      this.tab = d.tab as Tab;
    } else if (d.path) {
      this.r.paths[d.path as 'Builder']++;
      this.audio.swell(60);
    } else if (d.wear) {
      const id = d.wear as ItemId;
      if (COATS.includes(id)) this.wear(this.r.coat === id ? null : id);
      else this.r.charm = this.r.charm === id ? null : id;
    } else if (!this.setup.click(d)) return;
    this.store();
    this.drawMenu();
  }
}

const count = (n: number): string => `${n} ${n === 1 ? 'echo' : 'echoes'}`;
const facing = (dx: number, dy: number): Facing => (Math.abs(dx) > Math.abs(dy) * 0.75 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : 'front');
