import { Band } from '../audio/band';
import type { AudioEngine } from '../audio/engine';
import type { Task } from '../content/tasks';
import { fitting, LAYERS_OF_BEAT, type BeatChoice } from '../core/beats';
import { fitToKeys, lowsOf, type Step } from '../core/phrase';
import { course, lineAt, lines, step, type Course, type Line } from '../core/rescue';
import type { Save } from '../core/save';
import { judge, onsets, STANDARDS, type Hit } from '../core/take';
import type { GameInput } from '../midi/mapper';
import { anyOctave, profileById } from '../midi/profiles';
import { esc } from './html';
import { drawKeys, drawStaff } from './notation';

export interface RescueEnd { end: 'safe' | 'lost'; quality: number }
interface Hooks {
  save: () => Save; held: Set<number>; say: (text: string) => void; heard: () => void;
  /** How far along somebody is, from 0 to 1. */
  moved: (part: number, good: boolean) => void;
}
interface Words { path: [number, number][]; title: string; closer: string[]; back: string; dark?: boolean }
const SPEEDS = [0.5, 0.65, 0.8, 1];

/** A song that somebody walks home on: it goes on line by line, and every good line brings them closer. */
export class RescueStage {
  private finish: ((r: RescueEnd | null) => void) | null = null;
  private band: Band;
  private task!: Task;
  private words!: Words;
  private phrases: Step[][] = [];
  private lines: Line[] = [];
  private speed = 1;
  /** When the first note came, or null while everything waits for it. */
  private t0: number | null = null;
  private hits: Hit[][] = [];
  private open = new Map<number, { hit: Hit; down: number }>();
  private scores: number[] = [];
  private place = 0;
  private state: Course = 'on';
  private speech = '';
  private drawn: Record<string, string> = {};
  private closing: ReturnType<typeof setTimeout> | undefined;

  constructor(private root: HTMLElement, private audio: AudioEngine, private hooks: Hooks) {
    this.band = new Band(audio);
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b?.dataset.act) return;
      b.blur();
      this.action(b.dataset.act);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.active && this.t0 !== null && this.state === 'on') this.ready();
    });
  }
  get active(): boolean {
    return this.finish !== null;
  }
  private get beatMs(): number {
    return 60000 / (this.task.bpm * this.speed);
  }
  private get meter(): number {
    return this.task.meter ?? 4;
  }
  private get need(): number {
    return STANDARDS[this.hooks.save().standard].need;
  }
  private get beat(): BeatChoice {
    const { save } = this.hooks;
    const own = save().beats[this.task.title];
    // Somebody is walking on this beat, so it is never quite off.
    return save().beat !== 'auto' || own === 'clicks' || own === 'off' ? 'clicks' : own ?? this.task.beat ?? fitting(this.meter, false);
  }

  /** `slower` says how often it went wrong just before. Resolves with null when the player leaves. */
  start(task: Task, words: Words, slower: number): Promise<RescueEnd | null> {
    this.task = task;
    this.words = words;
    this.speed = SPEEDS[Math.max(0, 2 - slower)]!;
    const p = profileById(this.hooks.save().profileId);
    const all = fitToKeys(task.phrases.flat(), p.low, p.high);
    let n = 0;
    this.phrases = task.phrases.map((ph) => all.slice(n, (n += ph.length)));
    this.lines = lines(this.phrases);
    this.root.hidden = false;
    this.root.classList.toggle('dark', !!words.dark);
    this.root.innerHTML = `<div id="r-top" class="${words.path[0]![0] < 1032 ? 'right' : 'left'}"><h2>${esc(words.title)}</h2><div class="mark"></div></div>
      <div id="r-foot"><div class="row between"><p class="kitsay" id="r-say" role="status"></p><p id="r-next"></p></div><div class="hud"><div id="r-staff"></div><div id="r-keys"></div></div><div class="row" id="r-row"></div></div>`;
    this.audio.duck(0);
    this.ready();
    return new Promise((r) => (this.finish = r));
  }
  /** Back to the beginning. The drums wait for the first note again. */
  private ready(): void {
    this.band.stop();
    clearTimeout(this.closing);
    this.t0 = null;
    this.hits = this.lines.map(() => []);
    this.open.clear();
    this.scores = [];
    this.place = 0;
    this.state = 'on';
    this.speech = '';
    this.drawn = {};
    this.hooks.moved(0, true);
    this.paint(0);
  }
  private get end(): RescueEnd | null {
    return this.state === 'on' ? null : { end: this.state, quality: this.scores.reduce((a, b) => a + b, 0) / this.scores.length };
  }
  private close(): void {
    const { finish, end } = this;
    this.finish = null;
    this.band.stop();
    clearTimeout(this.closing);
    this.root.hidden = true;
    this.audio.duck(1, 1);
    finish?.(end);
  }

  action(act: string): void {
    if (act === 'stop') return this.close();
    if (this.end) {
      if (act === 'go' || act === 'play' || act === 'again') this.close();
      return;
    }
    if (act.startsWith('speed')) this.speed = Number(act.slice(5));
    if (act === 'again' || act === 'loop' || act === 'play' || act.startsWith('speed')) this.ready();
  }
  input(i: GameInput): void {
    if (this.state !== 'on' || (i.type !== 'noteOn' && i.type !== 'noteOff')) return;
    const now = performance.now();
    if (i.type === 'noteOff') {
      const o = this.open.get(i.note);
      if (o) o.hit.off = o.hit.ms + Math.max(1, now - o.down);
      this.open.delete(i.note);
      return;
    }
    const loose = anyOctave(profileById(this.hooks.save().profileId));
    const fits = (n: number) => n === i.note || (loose && (n - i.note) % 12 === 0);
    if (this.t0 === null) {
      if (!this.phrases[0]![0]!.notes.some(fits)) return this.speak('Begin with the glowing key. It starts the drums.');
      this.begin(now);
    }
    const ms = now === this.t0 ? 0 : now - this.t0! - this.audio.delay;
    const at = lineAt(this.lines, this.phrases, ms / this.beatMs, fits);
    if (at < 0) return;
    this.hooks.heard();
    const hit: Hit = { ms: ms - this.lines[at]!.from * this.beatMs, note: i.note, velocity: i.velocity, off: Infinity };
    this.hits[at]!.push(hit);
    this.open.set(i.note, { hit, down: now });
  }
  private begin(now: number): void {
    this.t0 = now;
    this.speech = '';
    const { beat } = this;
    const last = this.lines.at(-1)!;
    this.band.start(this.audio.ctx.currentTime, this.beatMs / 1000, { from: beat === 'clicks' ? 1 : 0, beats: last.from + last.beats, meter: this.meter, beat, layers: LAYERS_OF_BEAT - 1, along: 'none', chords: [] });
  }

  // ---- the clock
  frame(): void {
    if (!this.active) return;
    const beat = this.t0 === null ? 0 : (performance.now() - this.t0 - this.audio.delay) / this.beatMs;
    if (this.t0 !== null && this.state === 'on') this.weigh(beat);
    this.paint(beat);
  }
  private judged(line: number, until?: number) {
    const save = this.hooks.save();
    return judge(this.phrases[this.lines[line]!.phrase]!, this.beatMs, this.hits[line]!, { anyOctave: anyOctave(profileById(save.profileId)), touch: save.touch, pedals: null, width: STANDARDS[save.standard].width, ...(until !== undefined && { until }) });
  }
  /** Every line counts as soon as it is over. */
  private weigh(beat: number): void {
    while (this.state === 'on') {
      const n = this.scores.length;
      const line = this.lines[n];
      if (!line || beat < line.from + line.beats + 0.25) return;
      const { score } = this.judged(n);
      const before = this.place;
      this.scores.push(score);
      this.place = step(before, score, this.need);
      const song = this.phrases.length;
      this.state = course(this.place, n + 1, song);
      const good = this.place > before;
      const { closer, back } = this.words;
      this.speak(this.state === 'safe' ? 'Safe! Safe and home!' : this.state === 'lost' ? 'Stop, stop. Breathe. They are holding on.' : good ? closer[Math.min(closer.length, Math.ceil(this.place)) - 1]! : score >= this.need * 0.6 ? 'That one held. Now a clear one!' : back);
      this.hooks.moved(Math.min(1, this.place / song), good);
      if (good) [72, 76, 79].slice(0, 2).forEach((note, i) => this.audio.bell(note, i * 0.08));
    }
    this.band.stop();
    if (this.state === 'safe') this.audio.swell(60);
    this.closing = setTimeout(() => this.close(), 6000);
  }

  // ---- what the player sees
  private speak(text: string): void {
    this.speech = text;
    this.hooks.say(text);
  }
  private put(id: string, html: string): void {
    if (this.drawn[id] === html) return;
    this.drawn[id] = html;
    this.root.querySelector(id)!.innerHTML = html;
  }
  private paint(beat: number): void {
    const { state, phrases, meter, need, task } = this;
    const save = this.hooks.save();
    const waiting = this.t0 === null;
    const over = state !== 'on';
    this.root.dataset.state = waiting ? 'waiting' : state;
    const share = Math.round(Math.min(1, this.place / phrases.length) * 100);
    this.put('.mark', `<span class="meterbar" role="img" aria-label="${share}% of the way"><i style="width:${share}%"></i></span><span class="pips" aria-hidden="true">${phrases.map((_, i) => `<i class="${i < Math.floor(this.place) ? 'on' : ''}"></i>`).join('')}</span>`);
    this.put('#r-say', `<b>Kit</b> ${esc(this.speech || (waiting ? `Your first note starts the drums. Every line with ${Math.round(need * 100)}% or more brings help closer. If one goes wrong, just go on.` : 'Go on, whatever happens!'))}`);
    const speeds = `<span class="row" role="group" aria-label="Speed">${SPEEDS.map((s) => `<button data-act="speed${s}" aria-pressed="${s === this.speed}">${Math.round(s * 100)}%</button>`).join('')}</span>`;
    this.put('#r-row', over ? '<button class="main" data-act="go">Go on</button>' : `${waiting ? speeds : '<button data-act="again">Start again</button>'}<button data-act="stop">Leave <kbd>Esc</kbd></button>`);
    if (over) {
      this.put('#r-next', '');
      this.put('#r-staff', '');
      return this.put('#r-keys', '');
    }

    // The page turns a moment early, so the eyes can be there before the hands.
    const at = Math.max(0, this.lines.findLastIndex((l) => l.from <= beat + 0.35));
    const line = this.lines[at]!;
    const steps = phrases[line.phrase]!;
    const here = beat - line.from;
    const on = onsets(steps);
    const index = waiting ? 0 : Math.max(0, on.slice(0, -1).findLastIndex((b) => b <= here + 0.3));
    const marks = waiting ? undefined : this.judged(at, Math.max(0, here) * this.beatMs).marks;
    const written = steps[0]!.hand ? task.phrases[line.phrase]! : steps;
    const left = Math.ceil(line.from + line.beats - beat);
    this.put('#r-next', `Line ${line.phrase + 1} of ${phrases.length}${!waiting && left <= meter && this.lines[at + 1] ? `, next: line ${this.lines[at + 1]!.phrase + 1}` : ''}`);
    this.put('#r-staff', drawStaff(written, index, `${esc(task.title)}, line ${line.phrase + 1}`, { meter, flats: task.flats, ...(marks && { marks, words: true }) }));
    const staff = this.root.querySelector<HTMLElement>('#r-staff')!;
    const head = staff.querySelector('.head');
    const xs = [...staff.querySelectorAll<SVGGElement>('[data-x]')].map((g) => Number(g.dataset.x));
    const i = Math.max(0, on.slice(0, -1).findLastIndex((b) => b <= here + 1e-6));
    const part = Math.max(0, Math.min(1, (here - on[i]!) / steps[i]!.beats));
    const x = (xs[i] ?? 0) + ((xs[i + 1] ?? 985) - (xs[i] ?? 0)) * part;
    if (head && !waiting) {
      head.setAttribute('transform', `translate(${x} 0)`);
      head.setAttribute('visibility', 'visible');
    }
    if (this.words.dark) staff.style.setProperty('--at', `${x / 10}%`);

    const every = phrases.flat().flatMap((s) => s.notes);
    const low = Math.min(...every) - (Math.min(...every) % 12);
    const high = Math.max(Math.max(...every) + 1, Math.min(low + 12, profileById(save.profileId).high));
    const now = waiting || save.skills.Reading < 0.5 ? steps[index]! : null;
    const right = new Set(steps.slice(Math.max(0, index - 2), index + 2).flatMap((s) => s.notes));
    this.put('#r-keys', drawKeys(low, high, now?.notes ?? [], this.hooks.held, new Set(now?.hand === 'left' ? now.notes : now ? lowsOf(now) : []), right));
  }
}
