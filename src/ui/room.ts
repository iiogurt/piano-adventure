import type { Band } from '../audio/band';
import type { AudioEngine } from '../audio/engine';
import type { Task } from '../content/tasks';
import { beatName, LAYERS_OF_BEAT, type BeatChoice } from '../core/beats';
import { barsOf, choose, only, Rounds, twoHands, type Bar, type Hands, type Range } from '../core/drill';
import { lowsOf, PhraseFollower, type Step } from '../core/phrase';
import type { Save } from '../core/save';
import { advice, judge, onsets, STANDARDS, type Hit, type Mark } from '../core/take';
import type { GameInput } from '../midi/mapper';
import { anyOctave, profileById } from '../midi/profiles';
import { esc } from './html';
import { drawKeys, drawStaff } from './notation';

/** What to do on leaving: go on where the game was paused, or play the whole piece for it. */
export type Way = 'back' | 'whole';
interface Hooks {
  save: () => Save;
  held: Set<number>;
  sing: () => void;
  say: (text: string) => void;
  beat: () => BeatChoice;
  /** Goes on to the next beat for this piece. */
  turnBeat: () => void;
}
const SPEEDS = [0.4, 0.5, 0.65, 0.8, 1];
const LOOK: Record<Mark, string> = { good: 'right', early: 'off', late: 'off', missed: 'missed', wait: 'next' };

/**
 * The practice room. The whole piece lies open, the game waits outside, and nothing moves
 * unless the player asks for it. Any bars can go round and round, and nothing counts.
 */
export class Room {
  private task!: Task;
  private steps: Step[] = [];
  private bars: Bar[] = [];
  private range: Range = [0, 0];
  /** One bar is chosen, and the next press says how far it goes. */
  private open = false;
  private speed = 1;
  /** `quiet`: the player alone. `wait`: the drums start with the next right note. */
  private mode: 'quiet' | 'hear' | 'wait' | 'loop' = 'quiet';
  private follows = false;
  private hands: Hands = 'both';
  private letters = false;
  private follower: PhraseFollower | null = null;
  private speech = '';
  private t0 = 0;
  private at: number[] = [];
  private rounds!: Rounds;
  private round = 0;
  private hits: Hit[] = [];
  private early: Hit[] = [];
  private down = new Map<number, Hit>();
  private weighed = -1;
  private frame = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private finish: ((w: Way) => void) | null = null;
  /** The bars, the speed and the hands last used for each piece. */
  private kept = new Map<string, { range: Range; speed: number; hands: Hands }>();

  constructor(private root: HTMLElement, private audio: AudioEngine, private band: Band, private hooks: Hooks) {
    root.addEventListener('click', (e) => this.press(e.target as Element));
    addEventListener('resize', () => this.active && this.fit());
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !(e.target as Element).matches('[data-bar]')) return;
      e.preventDefault();
      this.press(e.target as Element);
    });
  }
  get active(): boolean {
    return this.finish !== null;
  }
  private get meter(): number {
    return this.task.meter ?? 4;
  }
  private get bpm(): number {
    return Math.round(this.task.bpm * this.speed);
  }
  private get beatMs(): number {
    return 60000 / this.bpm;
  }
  private get loose(): boolean {
    return anyOctave(profileById(this.hooks.save().profileId));
  }
  /** The first and the last step of what is chosen. */
  private get span(): [number, number] {
    return [this.bars[this.range[0]]!.from, this.bars[this.range[1]]!.to];
  }
  private get passage(): Step[] {
    return only(this.steps.slice(...this.span), this.hands);
  }

  /** `phrase`: the one the game is at, or null for the whole piece. */
  enter(task: Task, phrases: Step[][], phrase: number | null, speed: number): Promise<Way> {
    this.task = task;
    this.steps = phrases.flat();
    this.bars = barsOf(phrases, this.meter);
    const kept = this.kept.get(task.title);
    this.range = phrase === null ? kept?.range ?? this.all : this.of(phrase);
    this.speed = kept?.speed ?? SPEEDS.findLast((s) => s <= speed + 0.01) ?? 1;
    this.hands = kept?.hands ?? 'both';
    this.open = false;
    this.letters = this.hooks.save().names === 'all';
    this.root.classList.add('room');
    this.speech = 'The game waits. Play whatever you like. Nothing counts in here.';
    this.quiet();
    this.render();
    this.hooks.say(this.speech);
    return new Promise((r) => (this.finish = r));
  }
  private get all(): Range {
    return [0, this.bars.length - 1];
  }
  private of(phrase: number): Range {
    return [this.bars.findIndex((b) => b.phrase === phrase), this.bars.findLastIndex((b) => b.phrase === phrase)];
  }
  private leave(way: Way): void {
    const { finish } = this;
    this.finish = null;
    this.halt();
    this.root.classList.remove('room');
    finish?.(way);
  }
  /** Stops whatever runs. */
  private halt(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    cancelAnimationFrame(this.frame);
    this.band.stop();
    if (this.mode === 'hear') this.audio.allOff();
    this.down.clear();
  }
  /** Back to the player alone. Also when the page is hidden, because nobody keeps time against that. */
  quiet(speech?: string): void {
    this.halt();
    this.mode = 'quiet';
    this.at = onsets(this.passage);
    this.follower = this.follows ? new PhraseFollower(this.passage.map(({ touch: _, pedal: __, ...s }) => s), { touch: this.hooks.save().touch, anyOctave: this.loose, hasPedal: false }) : null;
    if (speech !== undefined) this.speech = speech;
    this.show();
  }

  /** One hand may have nothing to do in the chosen bars. Then there is nothing to begin with. */
  private rests(): boolean {
    if (this.passage.some((s) => s.notes.length)) return false;
    this.quiet(`The ${this.hands} hand rests in these bars. Choose some more.`);
    return true;
  }

  // ---- listening
  private hear(): void {
    if (this.rests()) return;
    this.quiet('Listen.');
    this.mode = 'hear';
    const { passage, beatMs } = this;
    this.t0 = performance.now() + 350;
    const later = (ms: number, f: () => void) => this.timers.push(setTimeout(f, Math.max(0, this.t0 + ms - performance.now())));
    passage.forEach((s, i) => {
      const lows = lowsOf(s);
      const from = this.at[i]! * beatMs;
      s.notes.forEach((n, k) => {
        const low = k < lows.length;
        later(from, () => this.audio.noteOn(n, low ? 52 : s.touch === 'soft' ? 40 : s.touch === 'loud' ? 100 : 72));
        later(from + (low ? s.low ?? s.beats : s.beats) * beatMs * (s.join === 'short' ? 0.3 : 0.93), () => this.audio.noteOff(n));
      });
    });
    later(this.at.at(-1)! * beatMs + 300, () => this.quiet('Now you. Play along in your own time, or let it go round.'));
    this.drums(0, 0.35, this.at.at(-1)!);
    this.show();
    this.run();
  }
  private drums(from: number, lead: number, beats: number): void {
    this.band.start(this.audio.ctx.currentTime + lead, this.beatMs / 1000, { from, beats, meter: this.meter, beat: this.hooks.beat(), layers: LAYERS_OF_BEAT - 1, along: 'none', chords: [] });
  }

  // ---- round and round
  private ready(speech = 'These bars go round and round. Your first note starts the beat.'): void {
    if (this.rests()) return;
    this.quiet(speech);
    this.mode = 'wait';
    this.show();
  }
  private get first(): number {
    return Math.max(0, this.passage.findIndex((s) => s.notes.length));
  }
  private begin(now: number): void {
    const first = this.at[this.first]!;
    this.mode = 'loop';
    this.t0 = now - first * this.beatMs;
    this.rounds = new Rounds(this.at.at(-1)!, this.meter, this.beatMs);
    this.round = 0;
    this.weighed = -1;
    this.hits = [];
    this.early = [];
    this.speech = 'Round 1.';
    this.drums(Math.floor(first * 4) + (this.hooks.beat() === 'clicks' ? 1 : 0), (this.t0 - performance.now()) / 1000, this.rounds.long * 400);
    this.show();
    this.run();
  }
  private look(until = Infinity) {
    const save = this.hooks.save();
    return judge(this.passage, this.beatMs, this.hits, { anyOctave: this.loose, touch: save.touch, pedals: null, width: STANDARDS[save.standard].width, until });
  }
  /** A round is over. It is only told how it went. */
  private weigh(): void {
    this.weighed = this.round;
    if (!this.hits.length) return this.ready('I stopped the beat. It starts again with your first note.');
    const v = this.look();
    const { need } = STANDARDS[this.hooks.save().standard];
    this.speech = `Round ${this.round + 1}: ${Math.round(v.score * 100)}%. ${v.score >= need ? this.hands === 'both' ? 'That would do for the game.' : `The ${this.hands} hand knows it.` : advice(v)}`;
    this.mark(v.marks);
    this.words();
  }

  /** Moves the line over the page while something runs. */
  private run(): void {
    const tick = () => {
      if (!this.active || (this.mode !== 'hear' && this.mode !== 'loop')) return;
      this.frame = requestAnimationFrame(tick);
      const ms = performance.now() - this.t0 - this.audio.delay;
      let beat = ms / this.beatMs;
      if (this.mode === 'loop') {
        const all = this.rounds.long * this.beatMs;
        const end = this.at.at(-1)! * this.beatMs + Math.min(480, this.beatMs * 0.6);
        if (this.weighed < this.round && ms - this.round * all > end) this.weigh();
        if (this.mode !== 'loop') return;
        if (ms >= (this.round + 1) * all - Math.min(480, this.beatMs * 0.6)) {
          this.round++;
          this.hits = this.early;
          this.early = [];
          this.mark([]);
        }
        beat = (ms - this.round * all) / this.beatMs;
        if (this.weighed < this.round) this.mark(this.look(beat * this.beatMs).marks);
      }
      this.move(beat);
    };
    this.frame = requestAnimationFrame(tick);
  }
  private shown = '';
  private move(beat: number): void {
    const [from] = this.span;
    const over = beat < 0 || beat >= this.at.at(-1)!;
    const i = Math.max(0, Math.min(this.passage.length - 1, this.at.findLastIndex((b) => b <= beat + 1e-6)));
    const count = ((Math.floor(beat) % this.meter) + this.meter) % this.meter;
    this.root.querySelectorAll('#m-count i').forEach((el, k) => el.classList.toggle('on', k <= count));
    const notes = this.notes;
    const here = notes[from + i]!;
    const page = here.ownerSVGElement!;
    this.root.querySelectorAll<SVGElement>('.head').forEach((h) => h.setAttribute('visibility', h.ownerSVGElement === page && !over ? 'visible' : 'hidden'));
    if (!over) {
      const x = Number(here.dataset.x);
      const next = notes[from + i + 1];
      const to = next?.ownerSVGElement === page ? Number(next.dataset.x) : page.viewBox.baseVal.width - 55;
      const part = Math.max(0, Math.min(1, (beat - this.at[i]!) / this.passage[i]!.beats));
      page.querySelector('.head')!.setAttribute('transform', `translate(${x + (to - x) * part} 0)`);
    }
    const state = `${i}|${over}`;
    if (state === this.shown) return;
    this.shown = state;
    this.keys(over ? null : this.passage[i]!);
    page.closest('.system')!.scrollIntoView({ block: 'nearest' });
  }

  input(i: GameInput): void {
    if (i.type !== 'noteOn' && i.type !== 'noteOff') return;
    const now = performance.now();
    if (i.type === 'noteOn') {
      const { mode, follower } = this;
      if (mode === 'hear') {
        this.quiet('');
        this.audio.noteOn(i.note, i.velocity); // it went silent with the demonstration
      } else if (mode === 'wait' && this.passage[this.first]!.notes.some((n) => n === i.note || (this.loose && (n - i.note) % 12 === 0))) this.begin(now);
      if (this.mode === 'loop') {
        const { round, ms } = this.rounds.place(now - this.t0 - (this.hits.length || this.round ? this.audio.delay : 0));
        const hit: Hit = { ms, note: i.note, velocity: i.velocity, off: Infinity };
        (round > this.round ? this.early : this.hits).push(hit);
        this.down.set(i.note, hit);
      }
      if (this.mode === 'quiet' && follower && follower === this.follower) {
        const h = follower.noteOn(i.note, i.velocity, now);
        if (h?.kind === 'step' || h?.kind === 'done') this.hooks.sing();
        if (h?.kind === 'done') this.quiet();
        else this.glow();
      }
    } else {
      const hit = this.down.get(i.note);
      if (hit) hit.off = this.rounds.place(now - this.t0 - this.audio.delay).round > this.round ? Infinity : now - this.t0 - this.audio.delay - this.round * this.rounds.long * this.beatMs;
      this.down.delete(i.note);
      this.follower?.noteOff(i.note, now);
    }
    this.keys();
  }

  action(a: string): void {
    const busy = this.mode !== 'quiet';
    if (a === 'stop') return busy ? this.quiet('Stopped. The page is yours.') : this.leave('back');
    if (a === 'back' || a === 'whole') return this.leave(a);
    if (a === 'play') return this.mode === 'hear' ? this.quiet('') : this.hear();
    if (a === 'loop') return this.mode === 'wait' || this.mode === 'loop' ? this.quiet('Stopped. The page is yours.') : this.ready();
    if (a === 'metronome') {
      this.hooks.turnBeat();
      if (this.mode === 'hear' || this.mode === 'loop') this.band.change(this.hooks.beat());
      return this.controls();
    }
    if (a === 'follow') {
      this.follows = !this.follows;
      return this.quiet(this.follows ? 'The glow waits for you. It moves on when you play the right note.' : 'The page keeps still now.');
    }
    if (a === 'letters') {
      this.letters = !this.letters;
      return this.render();
    }
    if (a.startsWith('hand ')) {
      this.hands = a.slice(5) as Hands;
      this.again();
      if (this.mode === 'quiet') this.speech = this.hands === 'both' ? 'Both hands together.' : `Only the ${this.hands} hand. The other one may rest.`;
      return this.words();
    }
    if (a.startsWith('speed')) {
      this.speed = Number(a.slice(5));
      return this.again();
    }
  }
  /** Something has changed. Whatever was running waits for the player again. */
  private again(): void {
    this.kept.set(this.task.title, { range: this.range, speed: this.speed, hands: this.hands });
    if (this.mode === 'wait' || this.mode === 'loop') this.ready(`${this.bpm} beats a minute. Your first note starts the beat.`);
    else this.quiet('');
  }
  private press(el: Element): void {
    if (!this.active) return;
    const { bar, phrase, whole } = (el.closest('[data-bar], [data-phrase], [data-whole]') as HTMLElement | SVGElement | null)?.dataset ?? {};
    if (bar) {
      const c = choose(this.range, this.open, Number(bar));
      this.range = c.range;
      this.open = c.open;
    } else if (phrase || whole) {
      this.range = phrase ? this.of(Number(phrase)) : this.all;
      this.open = false;
    } else return;
    (el.closest('button') as HTMLElement | null)?.blur();
    this.again();
  }

  // ---- drawing
  private get notes(): SVGGElement[] {
    return [...this.root.querySelectorAll<SVGGElement>('[data-x]')];
  }
  private render(): void {
    const { task } = this;
    let bar = 0;
    const systems = this.bars.at(-1)!.phrase + 1;
    const pages = Array.from({ length: systems }, (_, p) => {
      const mine = this.bars.filter((b) => b.phrase === p);
      const own = this.steps.slice(mine[0]!.from, mine.at(-1)!.to);
      const svg = drawStaff(own[0]!.hand ? task.phrases[p]! : own, -1, `${esc(task.title)}, phrase ${p + 1}`, { meter: this.meter, flats: task.flats, names: this.letters ? 'all' : 'none', bars: bar });
      bar += mine.length;
      return `<div class="system">${systems > 1 ? `<button data-phrase="${p}" title="Choose phrase ${p + 1}">${p + 1}</button>` : ''}${svg}</div>`;
    });
    this.root.innerHTML = `<div class="sheet"><div class="row between"><div><h2>${esc(task.title)}</h2><p>Practice room. Press the first bar, then the last one.</p></div>
      <div class="row"><div class="count" id="m-count" aria-hidden="true">${'<i></i>'.repeat(this.meter)}</div>${systems > 1 ? '<button data-act="whole" title="Skip the single phrases, and play all of it for the game">Play the whole piece</button>' : ''}<button data-act="back" class="main">Back to the game</button></div></div>
      <div id="m-pages">${pages.join('')}</div>
      <div id="m-foot"><div><p class="kitsay"><b>Kit</b> <span id="m-speech"></span></p><div class="row" id="m-controls"></div></div><div id="m-keys"></div></div></div>`;
    this.show();
    this.fit();
  }
  /** The music as large as the page allows, every line in the same size, in one column or two. */
  private fit(): void {
    const pages = this.root.querySelector<HTMLElement>('#m-pages');
    if (!pages) return;
    const music = [...pages.querySelectorAll<SVGSVGElement>('.paper')];
    const wide = Math.max(...music.map((s) => s.viewBox.baseVal.width));
    const tall = Math.max(...music.map((s) => s.viewBox.baseVal.height + 26));
    const best = [1, 2].map((columns) => {
      const across = (pages.clientWidth - 26 * (columns - 1)) / columns - (music.length > 1 ? 60 : 0) - 14;
      return { columns, across: across / wide, scale: Math.min(across / wide, pages.clientHeight / (Math.ceil(music.length / columns) * tall), 1.5) };
    }).reduce((a, b) => (b.scale > a.scale * 1.05 ? b : a));
    // Below this size nobody can read it, so the page scrolls instead.
    const scale = Math.max(best.scale, Math.min(best.across, innerHeight < 480 ? 0.36 : 0.55));
    pages.style.gridTemplateColumns = `repeat(${best.columns}, minmax(0, 1fr))`;
    music.forEach((s) => (s.style.width = `${s.viewBox.baseVal.width * scale}px`));
  }
  /** Brings everything that changes up to date. The page itself stays, and keeps its place. */
  private show(): void {
    if (!this.root.querySelector('#m-pages')) return;
    this.shown = '';
    const [a, b] = this.range;
    this.root.querySelector<HTMLElement>('#m-pages')!.dataset.hands = this.hands;
    this.root.querySelectorAll<SVGElement>('[data-bar]').forEach((r) => {
      const on = Number(r.dataset.bar) >= a && Number(r.dataset.bar) <= b;
      r.classList.toggle('in', on);
      r.setAttribute('aria-pressed', String(on));
    });
    this.root.querySelectorAll('.head').forEach((h) => h.setAttribute('visibility', 'hidden'));
    this.root.querySelectorAll('#m-count i').forEach((el) => el.classList.remove('on'));
    this.mark([]);
    this.glow();
    this.words();
    this.keys();
    this.controls();
  }
  private words(): void {
    this.root.querySelector('#m-speech')!.textContent = this.speech;
  }
  private mark(marks: Mark[]): void {
    const [from, to] = this.span;
    const { passage } = this;
    this.notes.forEach((g, i) => {
      const look = i < from || i >= to || !passage[i - from]!.notes.length ? 'next' : LOOK[marks[i - from] ?? 'wait'];
      if (g.getAttribute('class') !== look) g.setAttribute('class', look);
    });
  }
  /** Where the player is, when the page follows. */
  private glow(): void {
    if (this.mode !== 'quiet' || !this.follower) return;
    const here = this.span[0] + this.follower.index;
    this.notes.forEach((g, i) => g.setAttribute('class', i === here ? 'now' : i >= this.span[0] && i < here ? 'played' : 'next'));
    this.notes[here]?.closest('.system')?.scrollIntoView({ block: 'nearest' });
  }
  /** `now`: what sounds at this moment, while something runs. */
  private now: Step | null = null;
  private keys(now: Step | null = this.now): void {
    const { mode, hooks: { held } } = this;
    this.now = mode === 'hear' || mode === 'loop' ? now : null;
    const el = this.root.querySelector('#m-keys');
    if (!el) return;
    const every = this.steps.flatMap((s) => s.notes);
    const low = Math.min(...every) - (Math.min(...every) % 12);
    const step = mode === 'hear' ? this.now : mode === 'wait' ? this.passage[this.first]! : this.follower?.current;
    const own = new Set(this.passage.flatMap((s) => s.notes));
    el.innerHTML = drawKeys(low, Math.max(low + 12, ...every), step?.notes ?? [], held, new Set(step ? (step.hand === 'left' ? step.notes : lowsOf(step)) : []), mode === 'loop' ? own : held, undefined, this.task.flats);
  }
  private controls(): void {
    const el = this.root.querySelector('#m-controls');
    if (!el) return;
    const { mode } = this;
    const [a, b] = this.range;
    const whole = a === 0 && b === this.bars.length - 1;
    const what = whole ? 'the whole piece' : a === b ? `bar ${a + 1}` : `bars ${a + 1} to ${b + 1}`;
    const button = (act: string, name: string, on?: boolean) => `<button data-act="${act}"${on === undefined ? '' : ` aria-pressed="${on}"`}>${name}</button>`;
    const looping = mode === 'wait' || mode === 'loop';
    el.innerHTML = `<button data-act="loop" class="${looping ? '' : 'main'}">${looping ? 'Stop' : `Loop ${what}`}</button>${button('play', mode === 'hear' ? 'Stop' : 'Hear it')}${whole ? '' : '<button data-whole="1">Choose the whole piece</button>'}
      <span class="row" role="group" aria-label="Speed">${SPEEDS.map((s) => button(`speed${s}`, `${Math.round(s * 100)}%`, Math.abs(s - this.speed) < 0.02)).join('')}<small>${this.bpm} beats a minute</small></span>
      ${twoHands(this.steps) ? `<span class="row" role="group" aria-label="Hands">${button('hand left', 'Left hand', this.hands === 'left')}${button('hand both', 'Both', this.hands === 'both')}${button('hand right', 'Right hand', this.hands === 'right')}</span>` : ''}${button('follow', 'Follow me', this.follows)}${button('letters', 'Letters', this.letters)}<button data-act="metronome" title="Another beat">Beat: ${beatName(this.hooks.beat())}</button>`;
  }
}
