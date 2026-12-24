import type { AudioEngine } from '../audio/engine';
import { Drift, Drummer, Duel, GAMES, PASS, POOL, wander, type GameId, type LevelNo } from '../core/arcade';
import type { Save } from '../core/save';
import { starsOf } from '../core/take';
import type { GameInput } from '../midi/mapper';
import { anyOctave, profileById } from '../midi/profiles';
import { esc } from './html';
import { drawKeys, staffStep } from './notation';

const W = 2064;
const H = 1168;
const BACK: Record<GameId, string> = { lantern: 'pond.jpg', duel: 'theatre.jpg', drum: 'mill.jpg' };
const PIECES = ['lantern.webp', 'lit.webp', 'bird.webp', 'sing.webp', 'sack.webp', 'ribbon.webp'];
/** Where things stand in the painted backdrops. */
const PERCH = 634;
const BELT = 640;
const HIT_X = 560;
const PER_BEAT = 270;
const LANTERNS = 20;
/** Keys below this are the big drum, the others the small one. A computer keyboard starts at C. */
const SPLIT = 60;
const SPLIT_SMALL = 65;

export interface Round { score: number; stars: number }
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; kind: 'spark' | 'flour' | 'note' }
interface Flyer { x: number; y: number; vx: number; vy: number; age: number; pic: string; h: number; turn: number }
interface Hooks { save: () => Save; held: Set<number>; say: (text: string) => void }

/** The stalls of the music fair. Your playing is the only way to win. */
export class Arcade {
  private finish: ((r: Round | null) => void) | null = null;
  private game: GameId = 'lantern';
  private level: LevelNo = 1;
  private g: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private pics = new Map<string, HTMLImageElement>();
  private drift!: Drift;
  private duel!: Duel;
  private drummer!: Drummer;
  private speech = '';
  private drawn = '';
  private t = 0;
  private sparks: Spark[] = [];
  private flyers: Flyer[] = [];
  private timers: ReturnType<typeof setTimeout>[] = [];
  private result: Round | null = null;
  /** The bird is singing, so what is played now is not an answer yet. */
  private singing = false;
  /** Until when the beak stays open. */
  private beak = 0;
  private hop = 0;
  /** The first beat of the round, or null while the drums wait for the first hit. */
  private t0: number | null = null;
  private planned = 0;
  private word: { text: string; age: number; good: boolean } | null = null;
  private pulse = [0, 0];

  constructor(private root: HTMLElement, private audio: AudioEngine, private hooks: Hooks) {
    root.innerHTML = '<canvas aria-hidden="true"></canvas><div id="a-top"></div><div id="a-foot"><p class="kitsay" id="a-say"></p><div id="a-keys"></div><div class="row" id="a-row"></div></div>';
    this.canvas = root.querySelector('canvas')!;
    this.g = this.canvas.getContext('2d')!;
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b?.dataset.act) return;
      b.blur();
      this.action(b.dataset.act);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.active && this.game === 'drum' && this.t0 !== null && !this.result) {
        this.t0 = null;
        this.drummer.sacks.forEach((s) => { s.got = s.how = null; });
        this.drummer.extra = 0;
        this.speech = 'Welcome back. This round begins again, with your first hit.';
      }
    });
  }
  get active(): boolean {
    return this.finish !== null;
  }
  /** Keys are drums here, so the piano keeps quiet. */
  get drumming(): boolean {
    return this.active && this.game === 'drum';
  }

  /** Resolves with the result, or null when the player walks away before the end. */
  async start(game: GameId, level: LevelNo): Promise<Round | null> {
    this.game = game;
    this.level = level;
    await Promise.all([BACK[game], ...PIECES].map((n) => this.load(n)));
    const loose = anyOctave(profileById(this.hooks.save().profileId));
    this.drift = new Drift(wander(POOL.lantern[level - 1]!, LANTERNS), loose);
    this.duel = new Duel(level, loose);
    this.drummer = new Drummer(level);
    this.result = null;
    this.t0 = this.word = null;
    this.sparks = [];
    this.flyers = [];
    this.singing = game === 'duel'; // nothing to answer before it has sung
    this.resting = false;
    this.beak = this.hop = 0;
    this.pulse = [0, 0];
    this.speech = game === 'lantern' ? 'Play the note on the first lantern before it drifts away. They wait until you begin.'
      : game === 'duel' ? 'Listen to the bird, then play the same. It adds one note every time.'
        : level === 3 ? `Big sacks are low keys, sacks with a ribbon are high keys. Your first hit starts the belt.` : 'Hit any key when a sack reaches the golden mark. Your first hit starts the belt.';
    this.root.hidden = false;
    this.root.dataset.game = game;
    this.audio.duck(0);
    this.size();
    this.drawn = '';
    this.paint();
    if (game === 'duel') this.later(1100, () => this.sing());
    return new Promise((r) => (this.finish = r));
  }
  private async load(name: string): Promise<void> {
    if (this.pics.has(name)) return;
    const i = new Image();
    i.src = `./art/fair/${name}`;
    await i.decode().catch(() => undefined); // without a picture the game still runs
    this.pics.set(name, i);
  }
  private later(ms: number, f: () => void): void {
    this.timers.push(setTimeout(f, ms));
  }
  private close(r: Round | null): void {
    const { finish } = this;
    this.finish = null;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.root.hidden = true;
    this.audio.duck(1, 1);
    finish?.(r);
  }
  private end(score: number): void {
    this.result = { score, stars: score >= PASS ? starsOf(score, true) : 0 };
    this.speech = `${Math.round(score * 100)}%. ${score >= PASS ? 'That wins a ribbon!' : `A ribbon needs ${PASS * 100}%. You were ${score > 0.6 ? 'close' : 'brave'}.`}`;
    this.hooks.say(this.speech);
    if (score >= PASS) {
      this.audio.swell(60);
      for (let i = 0; i < 40; i++) this.spark(W * (0.2 + Math.random() * 0.6), H * 0.5, 'spark');
    }
    this.later(2400, () => this.close(this.result));
  }

  // ---- what the player does
  action(act: string): void {
    if (act === 'stop') this.close(this.result);
    else if ((act === 'again' || act === 'play' || act === 'loop') && this.game === 'duel' && !this.singing && !this.result) {
      this.duel.at = 0;
      this.sing();
    }
  }
  input(i: GameInput): void {
    if (i.type !== 'noteOn') return;
    if (this.game === 'drum') return this.strike(i.note < (this.hooks.save().profileId === 'computer' ? SPLIT_SMALL : SPLIT));
    if (this.result) return;
    if (this.game === 'lantern') this.catch(i.note);
    else this.answer(i.note);
  }
  /** The lower row of pads is the big drum, the upper row the small one. */
  pad(index: number): void {
    if (this.game === 'drum') this.strike(index <= 4);
    else this.action('again');
  }
  private catch(note: number): void {
    const { drift } = this;
    const { front } = drift;
    const r = drift.hit(note);
    if (!r) return;
    const [x, y] = this.lanternAt(front);
    if (r === 'right') {
      this.flyers.push({ x, y, vx: 30, vy: -260, age: 0, pic: 'lit.webp', h: this.sp * 4.4, turn: 0.1 });
      for (let i = 0; i < 9; i++) this.spark(x, y, 'spark');
      this.speech = drift.streak >= 5 && drift.streak % 5 === 0 ? `${drift.streak} in a row!` : '';
    } else {
      this.word = { text: '', age: 0, good: false };
      this.speech = 'Not that one. The right key is glowing now. Look where the note sits, then play it.';
    }
    if (drift.done) this.later(500, () => this.end(drift.score));
  }
  private answer(note: number): void {
    const { duel } = this;
    if (this.singing || duel.over) return;
    const r = duel.hit(note);
    if (r === 'wrong') {
      this.audio.drum(5, 50);
      this.speech = duel.over ? '' : `That was a different note. ${duel.feathers} ${duel.feathers === 1 ? 'feather' : 'feathers'} left. Listen once more.`;
    } else {
      this.spark(W / 2 + 260, PERCH - 260, 'note');
      if (r === 'round') {
        this.hop = 1;
        this.speech = duel.over ? 'It has no more notes to add. You know its whole song!' : 'Right! One more note.';
        for (let i = 0; i < 8; i++) this.spark(W / 2, PERCH - 160, 'spark');
      }
    }
    if (duel.over) this.later(1000, () => this.end(duel.score));
    else if (r !== 'right') {
      this.singing = true;
      this.later(1300, () => this.sing());
    }
  }
  private sing(): void {
    const { duel, audio } = this;
    this.singing = true;
    const gap = 520;
    duel.song.slice(0, duel.length).forEach((n, i) => this.later(i * gap, () => {
      audio.play('flute', n, audio.ctx.currentTime, 0.36, 0.9);
      this.beak = this.t + 0.38;
      this.spark(W / 2 + 150, PERCH - 300, 'note');
    }));
    this.later(duel.length * gap, () => {
      this.singing = false;
      this.speech = duel.length === 1 ? 'Now you.' : `Now you. ${duel.length} notes.`;
    });
  }
  private strike(low: boolean): void {
    const { drummer, audio } = this;
    const now = audio.ctx.currentTime;
    audio.strike(low ? 'kick' : 'snare', now, low ? 1 : 0.8);
    audio.drum(low ? 1 : 7, 90);
    this.pulse[low ? 0 : 1] = 1;
    if (this.result || drummer.done || this.resting) return;
    if (this.t0 === null) {
      this.t0 = performance.now();
      this.planned = 1;
      this.speech = '';
    }
    const ms = this.t0 === performance.now() ? 0 : performance.now() - this.t0 - (drummer.sacks.some((s) => s.got !== null) ? audio.delay : 0);
    const sack = drummer.hit(ms, low);
    if (!sack) {
      this.word = { text: 'no sack there', age: 0, good: false };
      return;
    }
    const good = sack.how === 'good';
    this.word = { text: good ? 'on the beat' : sack.how === 'other' ? 'the other drum' : `a little ${sack.how}`, age: 0, good };
    const x = this.sackX(sack.beat);
    this.flyers.push({ x, y: BELT, vx: -260, vy: good ? -620 : -380, age: 0, pic: sack.low ? 'sack.webp' : 'ribbon.webp', h: sack.low ? 210 : 170, turn: -2.4 });
    for (let i = 0; i < (good ? 12 : 5); i++) this.spark(x, BELT - 60, 'flour');
  }
  /** Between two rounds the drums are free. */
  private resting = false;
  private keepTime(): void {
    const { drummer, audio } = this;
    if (this.t0 === null || this.result) return;
    const beat = drummer.beatMs;
    const now = performance.now();
    // A quiet hat on every beat. With every round one more small sound joins, and nothing with a pitch.
    while (this.planned < Drummer.BEATS * 2 && this.t0 + (this.planned * beat) / 2 < now + 160) {
      const when = audio.ctx.currentTime + (this.t0 + (this.planned * beat) / 2 - now) / 1000;
      const n = this.planned++;
      const round = drummer.results.length;
      if (n % 2 === 0) audio.strike('hat', when, n % 8 === 0 ? 0.4 : 0.28);
      if (round >= 1 && n % 2 === 1) audio.strike('shaker', when, 0.25);
      if (round >= 2 && n % 8 === 4) audio.strike('tamb', when, 0.22);
    }
    const ms = now - this.t0 - audio.delay;
    if (drummer.pass(ms).length) this.word = { text: 'missed', age: 0, good: false };
    if (ms < Drummer.BEATS * beat) return;
    const before = drummer.bpm;
    const score = drummer.next();
    this.t0 = null;
    const share = `${Math.round(score * 100)}%`;
    if (drummer.done) {
      this.speech = `${share} in the last round.`;
      this.later(700, () => this.end(drummer.score));
    } else {
      this.speech = `${share}. ${drummer.bpm > before ? 'So steady that the belt dares to go a little faster.' : drummer.bpm < before ? 'The belt slows down a little. That helps.' : 'Same speed once more.'} Your first hit starts it.`;
      this.resting = true;
      this.later(600, () => { this.resting = false; });
    }
  }

  // ---- what the player sees
  private size(): void {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
    if (this.canvas.width !== w || this.canvas.height !== h) Object.assign(this.canvas, { width: w, height: h });
  }
  frame(dt: number): void {
    if (!this.active) return;
    this.t += dt;
    if (this.game === 'lantern' && !this.result && this.drift.tick(dt)) {
      this.speech = this.drift.done ? '' : 'That one got away. They drift more slowly now.';
      if (this.drift.done) this.later(500, () => this.end(this.drift.score));
    }
    if (this.game === 'drum') this.keepTime();
    this.size();
    this.draw(dt);
    this.paint();
  }
  private spark(x: number, y: number, kind: Spark['kind']): void {
    const wild = kind === 'note' ? 0.3 : 1;
    this.sparks.push({ x, y, vx: (Math.random() - 0.5) * 420 * wild, vy: -(60 + Math.random() * 300) * (kind === 'note' ? 0.5 : 1), age: 0, life: 0.7 + Math.random() * 0.7, size: kind === 'flour' ? 16 + Math.random() * 30 : kind === 'note' ? 60 : 4 + Math.random() * 7, kind });
  }
  /** Distance between two lines of the staff. Smaller in a narrow window, so the lanterns have room. */
  private get sp(): number {
    return Math.min(46, (this.view.right - this.view.left) / 20);
  }
  /** The lowest line. */
  private readonly line = 590;
  private lanternAt(i: number): [number, number] {
    const bass = this.level === 3;
    const step = staffStep(this.drift.lanterns[i]!.note) + (bass ? 12 : 0);
    const left = Math.max(330, this.view.left + 60 + this.sp * 4.6);
    const wide = Math.min(1560, this.view.right - left - 60);
    return [left + (this.drift.place(i) * wide) / Drift.SEEN, this.line - (step * this.sp) / 2];
  }
  private sackX(beat: number): number {
    const now = this.t0 === null ? 0 : (performance.now() - this.t0 - this.audio.delay) / this.drummer.beatMs;
    return Math.max(HIT_X, this.view.left + 200) + (beat - now) * PER_BEAT;
  }
  /** The part of the backdrop that fits the window. */
  private view = { left: 0, right: W };
  private draw(dt: number): void {
    const { g, canvas } = this;
    const s = Math.max(canvas.width / W, canvas.height / H);
    const ox = (canvas.width - W * s) / 2;
    this.view = { left: -ox / s, right: (canvas.width - ox) / s };
    g.setTransform(s, 0, 0, s, ox, 0); // from the top, because the foot of the picture is under the keys
    const back = this.pics.get(BACK[this.game])!;
    if (back.width) g.drawImage(back, 0, 0, W, H);
    else {
      g.fillStyle = '#06262c';
      g.fillRect(0, 0, W, H);
    }
    if (this.game === 'lantern') this.drawPond();
    else if (this.game === 'duel') this.drawStage(dt);
    else this.drawBelt(dt);
    this.flyers = this.flyers.filter((f) => (f.age += dt) < 2.4);
    for (const f of this.flyers) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (this.game === 'drum') f.vy += 1500 * dt;
      g.globalAlpha = Math.max(0, 1 - f.age / 2.4);
      this.piece(f.pic, f.x, f.y, f.h, this.game === 'drum' ? f.turn * f.age : Math.sin(f.age * 3) * f.turn, this.game === 'drum');
    }
    this.sparks = this.sparks.filter((p) => (p.age += dt) < p.life);
    for (const p of this.sparks) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind !== 'note') p.vy += 260 * dt;
      g.globalAlpha = (1 - p.age / p.life) * (p.kind === 'flour' ? 0.4 : 1);
      if (p.kind === 'note') {
        g.fillStyle = '#ffe1a0';
        g.font = `${p.size}px 'Noto Music', serif`;
        g.textAlign = 'center';
        g.fillText('\u266a', p.x, p.y);
      } else {
        g.fillStyle = p.kind === 'flour' ? '#f4ead6' : '#ffd37a';
        g.beginPath();
        g.arc(p.x, p.y, p.kind === 'flour' ? p.size * (0.6 + p.age) : p.size, 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  /** `foot`: x and y are where it stands, not its middle. */
  private piece(name: string, x: number, y: number, h: number, angle = 0, foot = false, wide = 1): void {
    const pic = this.pics.get(name);
    const { g } = this;
    if (!pic?.width) return;
    const w = (pic.width / pic.height) * h * wide;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(pic, -w / 2, foot ? -h : -h / 2, w, h);
    g.restore();
  }
  private glow(x: number, y: number, r: number, colour: string, alpha: number): void {
    const { g } = this;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, colour);
    f.addColorStop(1, 'transparent');
    g.save();
    g.globalAlpha = alpha;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
    g.restore();
  }
  private drawPond(): void {
    const { g, sp, line, drift } = this;
    const bass = this.level === 3;
    const from = Math.max(130, this.view.left + 60);
    const to = Math.min(W, this.view.right);
    const { front } = drift;
    const seen = drift.lanterns.map((l, i) => ({ l, i })).filter(({ i }) => drift.place(i) < Drift.SEEN + 0.6 && drift.place(i) > -0.8).reverse();
    for (const { l, i } of seen) {
      if (l.state === 'lit') continue;
      const [x, y] = this.lanternAt(i);
      const fade = Math.min(1, Math.max(0, (Drift.SEEN + 0.6 - drift.place(i)) * 2)) * (l.state === 'lost' ? Math.max(0, 0.8 + drift.place(i)) : 1);
      if (i === front) this.glow(x, y, 210, 'rgb(255 200 97 / .55)', 0.65 + 0.35 * Math.sin(this.t * 4));
      const shake = i === front && this.word && this.word.age < 0.4 ? Math.sin(this.word.age * 60) * 10 : 0;
      g.globalAlpha = fade * (i === front ? 1 : 0.8);
      // The body of the lantern is centred on the note, a little below the middle of the picture.
      this.piece('lantern.webp', x + shake, y - sp * 0.04, sp * 4.4, Math.sin(this.t * 1.4 + i) * 0.05);
      g.globalAlpha = 1;
    }
    if (this.word) this.word.age += 1 / 60;
    g.strokeStyle = 'rgb(253 243 223 / .8)';
    g.lineWidth = 3;
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      g.moveTo(from, line - k * sp);
      g.lineTo(to, line - k * sp);
    }
    g.stroke();
    g.fillStyle = '#fdf3df';
    g.textAlign = 'left';
    g.font = `${sp * 4.07}px 'Noto Music', serif`;
    g.fillText(bass ? '\u{1D122}' : '\u{1D11E}', from + 10, bass ? line - 0.4 * sp : line);
    for (const { l, i } of seen) {
      if (l.state === 'lit') continue;
      const [x, y] = this.lanternAt(i);
      g.globalAlpha = Math.min(1, Math.max(0, (Drift.SEEN + 0.6 - drift.place(i)) * 2)) * (l.state === 'lost' ? 0.3 : 1);
      // Dark on the paper of the lantern: the lines it touches, and the short ones outside the staff.
      g.strokeStyle = '#10222a';
      g.lineWidth = 4;
      g.beginPath();
      for (let k = 0; k < 5; k++) if (Math.abs(line - k * sp - y) < sp * 1.2) {
        g.moveTo(x - sp * 1.1, line - k * sp);
        g.lineTo(x + sp * 1.1, line - k * sp);
      }
      for (let k = line + sp; k <= y + 1; k += sp) {
        g.moveTo(x - sp * 1.05, k);
        g.lineTo(x + sp * 1.05, k);
      }
      for (let k = line - 5 * sp; k >= y - 1; k -= sp) {
        g.moveTo(x - sp * 1.05, k);
        g.lineTo(x + sp * 1.05, k);
      }
      g.stroke();
      g.fillStyle = '#10222a';
      g.strokeStyle = i === front ? '#ffc861' : '#f3e7c8';
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(x, y, sp * 0.62, sp * 0.45, -0.35, 0, 7);
      g.fill();
      g.stroke();
      g.lineWidth = 3;
    }
    g.globalAlpha = 1;
  }
  private drawStage(dt: number): void {
    const { duel, g } = this;
    this.hop = Math.max(0, this.hop - dt * 1.4);
    const open = this.t < this.beak;
    const up = Math.abs(Math.sin(this.hop * Math.PI * 2)) * 60;
    this.glow(W / 2, PERCH - 170, 420, 'rgb(255 214 140 / .5)', open ? 0.85 : 0.45);
    const breath = 1 + Math.sin(this.t * 2.2) * 0.008;
    // The two drawings are cut to different widths, so the feet are lined up by hand.
    this.piece(open ? 'sing.webp' : 'bird.webp', W / 2 + (open ? -6 : -14), PERCH + 14 - up, (open ? 372 : 350) * breath, 0, true);
    // One seed for each note of the phrase, and it fills when it is answered.
    const n = Math.min(duel.length, duel.song.length);
    const done = duel.over === 'won' ? n : duel.at;
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * 74;
      g.beginPath();
      g.arc(x, 218, 22, 0, 7);
      g.fillStyle = i < done ? '#9be29a' : 'rgb(4 26 30 / .7)';
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = !this.singing && i === done ? '#ffc861' : '#fdf3df';
      g.stroke();
    }
  }
  private drawBelt(dt: number): void {
    const { g, drummer } = this;
    const mark = Math.max(HIT_X, this.view.left + 200);
    this.pulse = this.pulse.map((p) => Math.max(0, p - dt * 5));
    const hit = Math.max(...this.pulse);
    this.glow(mark, BELT - 90, 230 + hit * 90, 'rgb(255 200 97 / .6)', 0.5 + hit * 0.5);
    g.strokeStyle = '#ffc861';
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(mark, BELT + 2, 120 + hit * 18, 26 + hit * 6, 0, 0, 7);
    g.stroke();
    // Beats are painted on the belt, so the eye can count along.
    const now = this.t0 === null ? 0 : (performance.now() - this.t0 - this.audio.delay) / drummer.beatMs;
    if (!drummer.done) for (let b = Math.max(0, Math.floor(now) - 2); b < Drummer.BEATS && this.sackX(b) < this.view.right + 80; b++) {
      g.fillStyle = b % 4 === 0 ? 'rgb(255 225 160 / .95)' : 'rgb(253 243 223 / .5)';
      g.fillRect(this.sackX(b) - (b % 4 === 0 ? 5 : 3), BELT + 34, b % 4 === 0 ? 10 : 6, b % 4 === 0 ? 34 : 22);
    }
    for (const s of [...drummer.sacks].reverse()) {
      const x = this.sackX(s.beat);
      if ((s.got !== null && s.how !== 'missed') || x > this.view.right + 200 || x < this.view.left - 200) continue;
      g.globalAlpha = s.how === 'missed' ? 0.45 : 1;
      const wait = this.t0 === null && s.beat === 0 ? 1 + Math.sin(this.t * 5) * 0.04 : 1;
      this.piece(s.low ? 'sack.webp' : 'ribbon.webp', x, BELT + 12, (s.low ? 210 : 170) * wait, 0, true, 2 - wait);
    }
    g.globalAlpha = 1;
    const { word } = this;
    if (!word || (word.age += dt) > 0.9) return;
    g.globalAlpha = Math.min(1, (0.9 - word.age) * 3);
    g.font = "46px 'Marcellus', serif";
    g.textAlign = 'center';
    g.lineWidth = 9;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgb(4 26 30 / .9)';
    g.fillStyle = word.good ? '#9be29a' : '#ffb35c';
    g.strokeText(word.text, mark, 330 - word.age * 40);
    g.fillText(word.text, mark, 330 - word.age * 40);
    g.globalAlpha = 1;
  }
  /** Titles, keys and buttons. Drawn again only when something has changed. */
  private paint(): void {
    const { game, level, drift, duel, drummer, result } = this;
    const { name } = GAMES[game].levels[level - 1]!;
    const share = result ? result.score : game === 'lantern' ? drift.score : game === 'duel' ? Math.min(1, (duel.length - 1) / duel.song.length) : drummer.score;
    const left = game === 'lantern' ? `${drift.lanterns.filter((l) => l.state === 'dark').length} lanterns to come` : game === 'duel' ? `${'\u25c6'.repeat(Math.max(0, duel.feathers))}${'\u25c7'.repeat(3 - Math.max(0, duel.feathers))}` : `Round ${Math.min(Drummer.ROUNDS, drummer.results.length + 1)} of ${Drummer.ROUNDS}, ${drummer.bpm} beats a minute`;
    const stars = result?.stars ? `<span class="stars">${'\u2605'.repeat(result.stars)}${'\u2606'.repeat(3 - result.stars)}</span>` : '';
    const top = `<div><h2>${GAMES[game].title}</h2><p>${esc(name)}</p></div><div class="mark ${share >= PASS ? 'good' : ''}"><span class="meterbar"><i style="width:${Math.round(share * 100)}%"></i><b style="left:${PASS * 100}%"></b></span><span>${Math.round(share * 100)}%</span>${stars}<span class="left" ${game === 'duel' ? `aria-label="${duel.feathers} of 3 feathers left"` : ''}>${left}</span></div>`;
    const keys = this.keys();
    const row = `${game === 'duel' && !result ? '<button data-act="again">Sing it again</button>' : ''}<button data-act="stop">${result ? 'Go on' : 'Leave'} <kbd>Esc</kbd></button>`;
    const now = [top, keys, row, this.speech].join('|');
    if (now === this.drawn) return;
    this.drawn = now;
    const put = (id: string, html: string) => {
      const el = document.getElementById(id)!;
      if (el.innerHTML !== html && el.dataset.was !== html) {
        el.innerHTML = html;
        el.dataset.was = html;
      }
    };
    put('a-top', top);
    put('a-keys', keys);
    put('a-row', row);
    put('a-say', this.speech ? `<b>Kit</b> ${esc(this.speech)}` : '');
  }
  private keys(): string {
    const { game, level, drift, duel, hooks } = this;
    if (game === 'drum') {
      if (level < 3) return '';
      const small = hooks.save().profileId === 'computer';
      const low = small ? 60 : 48;
      const split = small ? SPLIT_SMALL : SPLIT;
      const all = Array.from({ length: small ? 17 : 24 }, (_, i) => low + i);
      return drawKeys(low, all.at(-1)!, all.filter((n) => ![1, 3, 6, 8, 10].includes(n % 12)), hooks.held, new Set(all.filter((n) => n < split)));
    }
    const pool = POOL[game][level - 1]!;
    // A small keyboard shows the octave it has.
    const profile = profileById(hooks.save().profileId);
    const shift = [0, 12, -12, 24, -24].find((o) => pool[0]! + o >= profile.low && pool.at(-1)! + o <= profile.high) ?? 0;
    let want: number[] = [];
    if (game === 'lantern') {
      const l = drift.lanterns[drift.front];
      if (l?.wrong) want = [l.note];
    } else if (!this.singing && !duel.over && (duel.at === 0 || duel.slips > 0)) want = [duel.song[duel.at]!];
    return drawKeys(pool[0]! + shift, Math.max(pool[0]! + 12, pool.at(-1)!) + shift, want.map((n) => n + shift), hooks.held);
  }
}
