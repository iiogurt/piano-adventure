import { Band } from '../audio/band';
import type { AudioEngine } from '../audio/engine';
import type { Task } from '../content/tasks';
import { fitting, LAYERS_OF_BEAT, type BeatChoice } from '../core/beats';
import { fitToKeys, lowsOf, type Step } from '../core/phrase';
import { dice, larkCopies, larkPlays, larkScore, manner, mean, mine, plan, turnAt, wins, type Turn } from '../core/rival';
import type { Save } from '../core/save';
import { judge, onsets, STANDARDS, type Hit } from '../core/take';
import type { GameInput } from '../midi/mapper';
import { anyOctave, profileById } from '../midi/profiles';
import { esc } from './html';
import { drawKeys, drawStaff } from './notation';

export interface Outcome { you: number; lark: number; won: boolean }
interface Hooks { save: () => Save; held: Set<number>; say: (text: string) => void; face: (canvas: HTMLCanvasElement, who: string) => void; heard: () => void }
const SPEEDS = [0.5, 0.65, 0.8, 1];
/** Keys that go with everything, for the bars that nobody has written. */
const KIND = [0, 2, 4, 7, 9];
const JUDGED = 4;

/** A duel with Lark: two people, one song, and drums that wait for nobody. */
export class RivalDuel {
  private finish: ((r: Outcome | null) => void) | null = null;
  private band: Band;
  private task!: Task;
  private phrases: Step[][] = [];
  private turns: Turn[] = [];
  private met = 0;
  private speed = 1;
  /** When the player's first note came, or null while the drums wait for it. */
  private t0: number | null = null;
  private hits = new Map<Turn, Hit[]>();
  private open = new Map<number, Hit>();
  /** What Lark plays in each of her turns, once it has been worked out. */
  private hers = new Map<Turn, Hit[]>();
  private scored = 0;
  private yours: number[] = [];
  private larks: number[] = [];
  private result: Outcome | null = null;
  private drawn: Record<string, string> = {};
  private random = dice(1);
  private round = 0;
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
      if (document.hidden && this.active && this.t0 !== null && !this.result) this.ready();
    });
  }
  get active(): boolean {
    return this.finish !== null;
  }
  private get meter(): number {
    return this.task.meter ?? 4;
  }
  private get beatMs(): number {
    return 60000 / (this.task.bpm * this.speed);
  }
  private get total(): number {
    const t = this.turns.at(-1)!;
    return t.from + t.beats;
  }
  private get beat(): BeatChoice {
    const { save } = this.hooks;
    const own = save().beats[this.task.title];
    // Without any beat at all there would be nothing to meet on.
    return save().beat !== 'auto' || own === 'clicks' || own === 'off' ? 'clicks' : own ?? this.task.beat ?? fitting(this.meter, false);
  }

  /** `met` says how often the two have played before, and with that how Lark plays. Resolves with null when the player leaves. */
  start(task: Task, met: number, speed = task.bpm >= 100 ? 0.65 : task.bpm > 70 ? 0.8 : 1): Promise<Outcome | null> {
    this.task = task;
    this.met = met;
    this.speed = speed;
    const p = profileById(this.hooks.save().profileId);
    // The whole song moves together, so no line jumps to another octave.
    const all = fitToKeys(task.phrases.flat(), p.low, p.high);
    let n = 0;
    this.phrases = task.phrases.map((ph) => all.slice(n, (n += ph.length)));
    this.turns = plan(this.phrases, this.meter);
    this.root.hidden = false;
    this.root.innerHTML = `<div id="d-top"><section id="d-you"><canvas data-who="kit" aria-hidden="true"></canvas><div><h2>Ilo and Kit</h2><div class="mark"></div></div></section><p id="d-turn" role="status"></p><section id="d-lark"><div><h2>Lark</h2><div class="mark"></div></div><canvas data-who="lark" aria-hidden="true"></canvas></section></div>
      <div id="d-foot"><div class="sheet"><div class="row between"><p class="kitsay" id="d-say"></p><p id="d-next"></p></div><div class="hud"><div id="d-staff"></div><div id="d-keys"></div></div><div class="row" id="d-row"></div></div></div>`;
    this.audio.duck(0);
    this.ready();
    return new Promise((r) => (this.finish = r));
  }
  /** Back to the beginning: the drums wait for the first note again. */
  private ready(): void {
    this.band.stop();
    clearTimeout(this.closing);
    this.t0 = this.result = null;
    this.hits.clear();
    this.hers.clear();
    this.open.clear();
    this.scored = 0;
    this.yours = [];
    this.larks = [];
    this.drawn = {};
    this.random = dice(this.met * 97 + ++this.round * 13 + this.task.bpm);
    this.paint(-1);
  }
  private close(r: Outcome | null): void {
    const { finish } = this;
    this.finish = null;
    this.band.stop();
    clearTimeout(this.closing);
    this.root.hidden = true;
    this.audio.duck(1, 1);
    finish?.(r);
  }

  action(act: string): void {
    if (act === 'stop') return this.close(this.result);
    if (this.result) {
      if (act === 'go' || act === 'play' || act === 'again') this.close(this.result);
      return;
    }
    if (act === 'again' || act === 'loop' || act === 'play') this.ready();
    else if (act.startsWith('speed')) {
      this.speed = Number(act.slice(5));
      this.ready();
    }
  }
  input(i: GameInput): void {
    if (this.result || (i.type !== 'noteOn' && i.type !== 'noteOff')) return;
    const now = performance.now();
    if (i.type === 'noteOff') {
      const hit = this.open.get(i.note);
      if (hit && this.t0 !== null) hit.off = hit.ms + Math.max(1, now - (hit as Hit & { down: number }).down);
      this.open.delete(i.note);
      return;
    }
    let ms: number;
    if (this.t0 === null) {
      const loose = anyOctave(profileById(this.hooks.save().profileId));
      if (!this.phrases[0]![0]!.notes.some((n) => n === i.note || (loose && (n - i.note) % 12 === 0))) return this.speak('Begin with the glowing key. It starts the drums.');
      this.begin(now);
      ms = 0;
    } else ms = now - this.t0 - this.audio.delay;
    const turn = mine(this.turns, ms / this.beatMs);
    if (!turn) return; // it is her turn, and nobody minds
    this.hooks.heard();
    const hit = { ms: ms - turn.from * this.beatMs, note: i.note, velocity: i.velocity, off: Infinity, down: now };
    this.hits.set(turn, [...(this.hits.get(turn) ?? []), hit]);
    this.open.set(i.note, hit);
  }
  private begin(now: number): void {
    this.t0 = now;
    this.speak('');
    const { beat } = this;
    this.band.start(this.audio.ctx.currentTime, this.beatMs / 1000, { from: beat === 'clicks' ? 1 : 0, beats: this.total, meter: this.meter, beat, layers: LAYERS_OF_BEAT - 1, along: 'none', chords: [] });
  }

  // ---- the clock
  frame(): void {
    if (!this.active) return;
    this.root.querySelectorAll<HTMLCanvasElement>('canvas').forEach((c) => this.hooks.face(c, c.dataset.who!));
    if (this.t0 === null || this.result) return this.paint(-1);
    const heard = (performance.now() - this.t0 - this.audio.delay) / this.beatMs;
    this.schedule((performance.now() - this.t0) / this.beatMs);
    this.weigh(heard);
    if (heard >= this.total + 0.3) return this.end();
    this.paint(heard);
  }
  /** Hands Lark's notes to the audio clock shortly before she needs them. */
  private schedule(beat: number): void {
    const { audio, turns } = this;
    for (const t of turns) {
      if (t.who !== 'lark' || this.hers.has(t) || beat < t.from - (t.kind === 'copy' ? 0 : 0.5)) continue;
      const how = manner(this.met);
      const list = t.kind === 'copy' ? larkCopies(this.hits.get(turns[turns.indexOf(t) - 1]!) ?? [], how, this.random) : larkPlays(this.phrases[t.phrase]!, this.beatMs, how, this.random);
      this.hers.set(t, list);
      for (const h of list) audio.play('electric', h.note, audio.ctx.currentTime + (this.t0! + t.from * this.beatMs + h.ms - performance.now()) / 1000, Math.min(2.5, (h.off - h.ms) / 1000), (h.velocity / 127) * 0.95);
    }
  }
  private judged(t: Turn, until?: number) {
    const save = this.hooks.save();
    return judge(this.phrases[t.phrase]!, this.beatMs, this.hits.get(t) ?? [], { anyOctave: anyOctave(profileById(save.profileId)), touch: save.touch, pedals: null, width: STANDARDS[save.standard].width, ...(until !== undefined && { until }) });
  }
  /** Counts every line as soon as it is over. */
  private weigh(beat: number): void {
    for (; this.scored < this.turns.length; this.scored++) {
      const t = this.turns[this.scored]!;
      if (beat < t.from + t.beats + 0.25) return;
      if (t.kind !== 'phrase') continue;
      if (t.who === 'you') this.yours.push(this.judged(t).score);
      else this.larks.push(larkScore(this.phrases[t.phrase]!, this.beatMs, this.hers.get(t) ?? []));
    }
  }
  private end(): void {
    const [you, lark] = [mean(this.yours), mean(this.larks)];
    this.result = { you, lark, won: wins(you, lark) };
    this.band.stop();
    if (this.result.won) this.audio.swell(60);
    this.paint(-1);
    this.closing = setTimeout(() => this.close(this.result), 6000);
  }

  // ---- what the player sees
  private put(id: string, html: string): boolean {
    if (this.drawn[id] === html) return false;
    this.drawn[id] = html;
    this.root.querySelector(id)!.innerHTML = html;
    return true;
  }
  private speech = '';
  private speak(text: string): void {
    this.speech = text;
    if (text) this.hooks.say(text);
  }
  private bar(id: string, scores: number[], good: boolean): void {
    const share = Math.round(mean(scores) * 100);
    const lines = this.turns.filter((t) => t.kind === 'phrase' && t.who === (id === '#d-you' ? 'you' : 'lark')).length;
    const pips = Array.from({ length: Math.max(lines, JUDGED) }, (_, i) => (i < lines ? `<i class="${i < scores.length ? 'on' : ''}"></i>` : '')).join('');
    this.put(`${id} .mark`, `<span class="meterbar" role="img" aria-label="${share}%"><i style="width:${share}%"></i></span><span>${scores.length ? `${share}%` : ''}</span><span class="pips" aria-hidden="true">${pips}</span>`);
    this.root.querySelector(`${id} .mark`)!.classList.toggle('good', good);
  }
  private paint(beat: number): void {
    const { turns, phrases, result, meter } = this;
    const waiting = this.t0 === null;
    const at = waiting ? 0 : turnAt(turns, Math.max(0, beat));
    const turn = turns[Math.min(at, turns.length - 1)]!;
    const next = turns.slice(at + 1).find((t) => t.who === 'you');
    const left = Math.ceil(turn.from + turn.beats - beat);
    // While Lark plays, the page already shows what comes next for the player.
    const shown = turn.who === 'you' ? turn : next;
    const you = turn.who === 'you' && !result;
    const count = !you && !waiting && next && left <= meter ? ` in ${left}` : '';
    this.root.dataset.turn = result ? 'over' : turn.who;
    this.put('#d-turn', result ? (result.won ? 'You win the duel' : 'Lark wins this one') : waiting ? 'You begin' : you ? (turn.kind === 'idea' ? 'Your own idea' : 'Your turn') : count ? `Your turn${count}` : turn.kind === 'copy' ? 'Lark plays your idea' : 'Lark plays');
    this.bar('#d-you', this.yours, !!result?.won);
    this.bar('#d-lark', this.larks, !!result && !result.won);
    this.put('#d-say', result ? `<b>Kit</b> ${Math.round(result.you * 100)}% for us, ${Math.round(result.lark * 100)}% for her. ${result.won ? 'Look at her face!' : 'And the drums never had to wait for you.'}`
      : `<b>Kit</b> ${esc(this.speech || (waiting ? 'Your first note starts the drums. Then you take turns, line by line.' : turn.kind === 'idea' ? 'Nobody has written this. Play anything. She has to copy it!' : turn.kind === 'copy' ? 'Listen what she makes of it.' : you ? 'Stay with the drums.' : 'Let her run. The drums do not.'))}`);
    this.put('#d-next', result ? '' : you ? '' : next ? (next.kind === 'idea' ? 'Next: something of your own' : 'Next for you') : '');

    const steps = shown && shown.kind === 'phrase' && !result ? phrases[shown.phrase]! : null;
    const here = beat - (shown?.from ?? 0);
    const on = steps ? onsets(steps) : [];
    // The key that comes next lights up a little early.
    const index = !steps ? -1 : waiting ? 0 : you ? Math.max(0, on.slice(0, -1).findLastIndex((b) => b <= here + 0.3)) : -1;
    const marks = steps && you && !waiting ? this.judged(turn, here * this.beatMs).marks : undefined;
    const written = steps ? (steps[0]!.hand ? this.task.phrases[shown!.phrase]! : steps) : null;
    this.root.querySelector('#d-staff')!.classList.toggle('later', !you && !!steps);
    this.put('#d-staff', written ? drawStaff(written, index, `${esc(this.task.title)}, line ${shown!.phrase + 1}`, { meter, flats: this.task.flats, ...(marks && { marks, words: true }) })
      : result ? '' : `<div class="breath ${turn.kind === 'idea' ? 'out' : ''}"><i></i></div>`);
    const head = this.root.querySelector('#d-staff .head');
    if (head && steps && you && !waiting) {
      const xs = [...head.parentElement!.querySelectorAll<SVGGElement>('[data-x]')].map((g) => Number(g.dataset.x));
      const i = Math.max(0, on.slice(0, -1).findLastIndex((b) => b <= here + 1e-6));
      const part = Math.max(0, Math.min(1, (here - on[i]!) / steps[i]!.beats));
      head.setAttribute('transform', `translate(${xs[i]! + ((xs[i + 1] ?? 985) - xs[i]!) * part} 0)`);
      head.setAttribute('visibility', 'visible');
    }

    const every = phrases.flat().flatMap((s) => s.notes);
    const low = Math.min(...every) - (Math.min(...every) % 12);
    const high = Math.max(Math.max(...every) + 1, Math.min(low + 12, profileById(this.hooks.save().profileId).high));
    const helps = waiting || this.hooks.save().skills.Reading < 0.5;
    const now = steps && index >= 0 && helps ? steps[index]! : null;
    const idea = you && turn.kind === 'idea';
    const wanted = idea ? Array.from({ length: high - low + 1 }, (_, k) => low + k).filter((n) => KIND.includes(n % 12)) : now?.notes ?? [];
    // Her keys go down as well, in the colour of a key that is not yours to play.
    const ms = (beat - turn.from) * this.beatMs;
    const down = you || waiting || result ? this.hooks.held : new Set((this.hers.get(turn) ?? []).filter((h) => h.ms <= ms && ms < h.off).map((h) => h.note));
    const right = idea ? this.hooks.held : new Set(steps && you ? steps.slice(Math.max(0, index - 2), index + 2).flatMap((s) => s.notes) : []);
    this.put('#d-keys', drawKeys(low, high, wanted, down, new Set(now?.hand === 'left' ? now.notes : now ? lowsOf(now) : []), right));
    const speeds = `<span class="row" role="group" aria-label="Speed">${SPEEDS.map((s) => `<button data-act="speed${s}" aria-pressed="${s === this.speed}">${Math.round(s * 100)}%</button>`).join('')}</span>`;
    this.put('#d-row', result ? '<button class="main" data-act="go">Go on</button>' : `${waiting ? speeds : '<button data-act="again">Start again</button>'}<button data-act="stop">Leave <kbd>Esc</kbd></button>`);
  }
}
