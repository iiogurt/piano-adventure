import { CHAIR_NAMES, names, type Musician } from '../content/band';
import { CHAIRS, gaps, type Chair, type Line } from '../core/ensemble';
import { Band } from '../audio/band';
import type { AudioEngine } from '../audio/engine';
import type { Task } from '../content/tasks';
import { Finder, type Answer, type Card } from '../core/find';
import { BEAT_IDS, beatName, fitting, LAYERS_OF_BEAT, type BeatChoice, type BeatId } from '../core/beats';
import { harmonise, readChords, type Chord } from '../core/harmony';
import { lowsOf, fitToKeys, PhraseFollower, type Heard, type Step } from '../core/phrase';
import { TapTempo } from '../core/pulse';
import type { Save } from '../core/save';
import { EaseMeter } from '../core/skills';
import { advice, judge, onsets, STANDARDS, starsOf, type Hit, type Mark, type Verdict } from '../core/take';
import type { GameInput } from '../midi/mapper';
import { anyOctave, profileById } from '../midi/profiles';
import { drawKeys, drawStaff } from './notation';
import { esc } from './html';
import { Room, type Way } from './room';

type Take = { ms: number; input: GameInput }[];
export interface Played {
  /** 0.5 is just enough to pass, 1 is perfect. */
  quality: number;
  /** The share shown to the player, from 0 to 1. */
  score: number;
  stars: number;
  even: number | null;
  ease: number | null;
  /** How many takes in time it needed. */
  tries: number;
  /** The take that passed, and the very first one. */
  take: Take;
  early: Take;
}
interface Hooks {
  /** The player's own band: how each chair sounds, and who sits there. */
  band: () => { line: Line; who: Musician[] };
  /** The band stands beside Ilo, or goes back to what it was doing. */
  troupe: (on: boolean, resting: ReadonlySet<Chair>) => void;
  /** The first beat on the clock of the page and the length of one, or null when nothing runs. */
  pace: (t0: number | null, beatMs: number) => void;
  save: () => Save;
  held: Set<number>;
  /** A right note, so the world can answer. */
  sing: () => void;
  say: (text: string) => void;
  /** The first take of a phrase, so that stubborn places can come back another day. */
  tried: (task: Task, steps: Step[], passed: boolean) => void;
  /** Something in the save has changed. */
  keep: () => void;
}
/** Hear it, find the notes, play it in time. A song ends with all its phrases in one go. */
type Stage = 'hear' | 'learn' | 'play' | 'result' | 'breathe' | 'free' | 'guide' | 'room';
const SPEEDS = [0.5, 0.65, 0.8, 1];
const WHOLE = -1;
/** What may be tried while making something up, every two bars. */
const IDEAS = ['Three or four notes. Like asking a question.', 'And now an answer. It may begin the same way.', 'Leave a hole. Let the strings talk for a moment.', 'Say your best bit again. It gets better when it comes back.', 'Go somewhere high.', 'Very quietly now. As if it were a secret.', 'One long note. Then another.', 'Look for the way home. It is often a C.'];
/** So many notes make a little piece. */
const ENOUGH = 8;

/** The one place where music is played: quests, encounters and the songbook all come here. */
export class Performer {
  private task!: Task;
  /** Which phrase, or WHOLE for the song in one go. */
  private phrase = 0;
  private stage: Stage = 'hear';
  private all: Step[][] = [];
  private chords: Chord[][] = [];
  private steps: Step[] = [];
  /** When each step begins, in beats. */
  private at: number[] = [];
  private follow!: PhraseFollower;
  private speech = '';
  private strayHere = 0;
  private ease = new EaseMeter();
  private speed = 1;
  private take: Take = [];
  private early: Take = [];
  private hits: Hit[] = [];
  private open = new Map<number, Hit>();
  private pedals: number[] = [];
  private verdict: Verdict | null = null;
  private passed = false;
  private tries = 0;
  private fails = 0;
  /** How many phrases of this piece have been passed. */
  private got = 0;
  /** One phrase is being practised again, on the way back to the whole piece. */
  private back = false;
  /** The whole piece was passed, and the show may begin. */
  private offer = false;
  /** Playing it once more with the whole band, for joy. */
  private show = false;
  private best: Pick<Played, 'quality' | 'score' | 'stars' | 'even'> | null = null;
  /** Ready to play in time: the beat begins with the player's first note. */
  private waiting = false;
  private lastKey = 0;
  /** The first beat, on the clock of the page. */
  private t0 = 0;
  private frame = 0;
  private drawn = '';
  private since = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private tapTempo = new TapTempo();
  private finish: ((p: Played | null) => void) | null = null;
  private showAll = false;
  private breath: { from: number; note: number } | null = null;
  private band: Band;
  /** Where the player practises alone while the game waits. */
  private room: Room;
  /** For a guide: which card, what is being looked for, and whether it was found. */
  private card = 0;
  private finder!: Finder;
  private foundIt = false;
  private slips = 0;
  /** Phrases passed since the game was opened. They need no more searching for notes. */
  private known = new Set<string>();
  /** Found with many misses, so it was asked for twice. */
  private twice = '';
  /** What has had its first take since this piece began. */
  private taken = new Set<string>();
  /** The speed last used for each piece. */
  private speeds = new Map<string, number>();

  constructor(private root: HTMLElement, private audio: AudioEngine, private hooks: Hooks) {
    this.band = new Band(audio);
    this.room = new Room(root, audio, this.band, { save: hooks.save, held: hooks.held, sing: hooks.sing, say: hooks.say, beat: () => this.beat, turnBeat: () => this.turnBeat() });
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b?.dataset.act) return;
      b.blur();
      this.action(b.dataset.act);
    });
    // A hidden page slows its timers, and nobody can play in time against that.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.room.active) return this.room.quiet('');
      if (document.hidden && this.active && (this.stage === 'play' || this.stage === 'hear') && !this.waiting) this.show ? this.curtain() : this.task.recital ? this.play('Welcome back. Begin again when you like.') : this.learn('Welcome back. Find the notes, or play it when you are ready.');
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
  private get standard() {
    const s = STANDARDS[this.hooks.save().standard];
    // It was learned to the full standard before. In front of people, getting to the end is what counts.
    return this.task.recital ? { ...s, need: Math.min(s.need, 0.6) } : s;
  }
  /** Every phrase was passed, so the whole piece may be tried. */
  private get ready(): boolean {
    return this.got >= this.all.length;
  }
  /** The drums for this piece: the player's own choice, or what suits it. */
  private get beat(): BeatChoice {
    const s = this.hooks.save();
    return s.beats[this.task.title] ?? (s.beat === 'auto' ? this.fits : s.beat);
  }
  private get fits(): BeatId {
    const { task } = this;
    return task.beat ?? fitting(this.meter, !!(task.recital || task.duet) || task.skills.includes('Touch') || task.skills.includes('Harmony'));
  }
  /** More drums join with every phrase that was won. */
  private get layers(): number {
    if (this.task.recital || this.task.duet) return 1;
    if (this.phrase === WHOLE) return LAYERS_OF_BEAT;
    return Math.min(LAYERS_OF_BEAT, this.all.length > 1 ? 1 + this.got : 2);
  }
  /** Goes on to the next beat for this piece, and remembers it. */
  private turnBeat(): BeatChoice {
    const list: BeatChoice[] = [...BEAT_IDS, 'clicks', 'off'];
    const beat = list[(list.indexOf(this.beat) + 1) % list.length]!;
    this.hooks.save().beats[this.task.title] = beat;
    this.hooks.keep();
    return beat;
  }
  private nextBeat(): void {
    const beat = this.turnBeat();
    if (this.stage === 'hear' || (this.stage === 'play' && !this.waiting)) this.band.change(beat);
    // Two bars to taste it, when nothing else is running.
    else this.band.start(this.audio.ctx.currentTime + 0.06, this.beatMs / 1000, { from: 0, beats: this.meter * 2, meter: this.meter, beat, layers: LAYERS_OF_BEAT, along: 'none', chords: [] });
    this.controls();
  }
  /** Everybody plays: at the show, when the whole piece is heard first, or always, if the player likes that. */
  private get together(): boolean {
    return !this.task.duet && !this.task.recital && this.stage !== 'learn' && (this.show || (this.phrase === WHOLE && this.stage === 'hear') || (this.hooks.save().band && this.stage === 'play'));
  }
  /** Whether the chairs can be sent to rest and called back while the music runs. */
  get leads(): boolean {
    return this.active && this.show && this.stage === 'play';
  }
  /** One chair rests, or comes back in. */
  private rest(chair: Chair): void {
    const { resting } = this.band;
    if (!resting.delete(chair)) resting.add(chair);
    this.hooks.troupe(this.together, resting);
    this.controls();
  }
  private get key(): string {
    return this.keyOf(this.steps);
  }
  private keyOf(steps: Step[]): string {
    return JSON.stringify(steps.map((s) => [s.notes, s.beats]));
  }

  /** Resolves once it was played well enough, or with null when the player left. */
  start(task: Task, showAll = false): Promise<Played | null> {
    this.task = task;
    this.showAll = showAll;
    this.ease = new EaseMeter();
    this.speed = this.speeds.get(task.title) ?? (task.bpm >= 100 ? 0.65 : task.bpm > 70 ? 0.8 : 1);
    this.take = [];
    this.early = [];
    this.got = 0;
    this.back = false;
    this.offer = this.show = false;
    this.band.resting.clear();
    this.best = null;
    this.tries = 0;
    this.taken.clear();
    this.verdict = null;
    this.audio.duck(0, 0.35);
    this.root.hidden = false;
    const done = new Promise<Played | null>((r) => (this.finish = r));
    if (task.kind === 'breathe') {
      this.steps = task.phrases[0]!;
      this.breath = null;
      this.stage = 'breathe';
      this.speech = task.opening ?? 'Any key you like. Let the sound carry you.';
      this.render();
      return done;
    }
    const p = profileById(this.hooks.save().profileId);
    if (task.kind === 'free') {
      this.steps = fitToKeys(task.phrases[0]!, p.low, p.high);
      this.speed = 1;
      this.waiting = true;
      this.stage = 'free';
      this.speech = task.opening ?? 'All glowing keys fit together.';
      this.render();
      return done;
    }
    if (task.kind === 'guide') {
      this.steps = [];
      this.stage = 'guide';
      this.slips = 0;
      this.showCard(0);
      return done;
    }
    const flat = fitToKeys(task.phrases.flat(), p.low, p.high);
    let n = 0;
    this.all = task.phrases.map((ph) => flat.slice(n, (n += ph.length)));
    this.chords = this.all.map((ph, i) => (task.chords?.[i] ? readChords(task.chords[i]!) : harmonise(ph, this.meter)));
    const opening = task.opening ? `${task.opening} ` : '';
    if (task.gig) {
      this.got = this.all.length;
      this.choose(WHOLE);
      this.best = { quality: 0, score: 0, stars: 0, even: null };
      this.show = true;
      this.play(`${opening}Your first note starts the band.`);
    } else if (task.recital) {
      this.got = this.all.length;
      this.choose(WHOLE);
      this.play(`${opening}Whenever you are ready. Your first note starts it.`);
    } else if (task.sight) this.phraseBegins(0, opening);
    else if (this.all.length > 1) {
      this.got = this.following(0);
      this.choose(WHOLE);
      this.hear(`${opening}This is the whole piece, with the band. The piano is you. Just listen.`, 1);
    } else this.phraseBegins(0, `${opening}Listen first.`);
    return done;
  }

  /** Where to go on teaching: the next phrase, or in a finish the next one that was never played. */
  private following(from: number): number {
    if (this.task.knows) return this.all.length;
    if (!this.task.finish) return from;
    const n = this.all.findIndex((ph, i) => i >= from && !this.known.has(this.keyOf(ph)));
    return n < 0 ? this.all.length : n;
  }
  /** Tells the game how a first take went. In a whole piece, only the weakest phrase of a slip counts. */
  private note(v: Verdict): void {
    const { task, key } = this;
    if (task.kind !== 'read' || task.sight || task.duet || this.taken.has(key)) return;
    this.taken.add(key);
    const whole = this.phrase === WHOLE && this.all.length > 1;
    if (whole && this.passed) return;
    this.verdict = v;
    const steps = whole ? this.all[this.weakest()]! : this.steps;
    this.hooks.tried(task, steps, this.passed);
  }
  private choose(n: number): void {
    this.phrase = n;
    this.steps = n === WHOLE ? this.all.flat() : this.all[n]!;
    this.at = onsets(this.steps);
    this.fails = 0;
  }
  private phraseBegins(n: number, speech: string): void {
    this.choose(n);
    if (this.task.sight) this.learn(speech);
    else this.hear(speech, this.all.length > 1 ? this.speed : 1);
  }

  // ---- practise alone
  /** Not where the point is to hear or read something for the first time, or to be on a stage. */
  private get rooms(): boolean {
    const { task, stage } = this;
    return task.kind === 'read' && !task.sight && !task.recital && !this.show && !this.offer && !(stage === 'result' && this.passed);
  }
  private async practise(): Promise<void> {
    const { stage, phrase } = this;
    this.hush();
    this.waiting = false;
    this.stage = 'room';
    this.verdict = null;
    this.hooks.troupe(false, this.band.resting);
    const way: Way = await this.room.enter(this.task, this.all, phrase === WHOLE ? null : phrase, this.speed);
    const back = `Back in the game, at ${this.bpm} beats a minute. Your first note starts the beat.`;
    if (way === 'whole') {
      this.got = this.all.length;
      this.back = false;
      this.choose(WHOLE);
      this.play(`The whole piece. ${back}`);
    } else if (phrase === WHOLE && !this.ready) this.heard();
    else if (stage === 'hear') this.hear('Welcome back. Listen.');
    else if (stage === 'learn') this.learn('Welcome back. Find the notes, or play it when you are ready.');
    else this.play(back);
  }

  // ---- hear it
  private hear(speech: string, speed = this.speed): void {
    this.enter('hear', speech);
    const beat = 60000 / (this.task.bpm * speed);
    this.t0 = performance.now() + 400;
    this.roll(beat, 0.4, 0, this.phrase === WHOLE ? 'band' : 'none');
    this.hooks.pace(this.t0, beat);
    const later = (ms: number, f: () => void) => this.timers.push(setTimeout(f, Math.max(0, this.t0 + ms - performance.now())));
    this.steps.forEach((s, i) => {
      if (!s.notes.length) return;
      const from = this.at[i]! * beat;
      const long = s.beats * beat;
      const both = s.hand === 'both';
      const lows = lowsOf(s).length;
      const next = this.steps[i + 1];
      later(from, () => s.notes.forEach((n, k) => this.audio.noteOn(n, both && k < lows ? (lows > 1 ? 46 : 56) : s.touch === 'soft' ? 40 : s.touch === 'loud' ? 102 : 72)));
      const off = long * (s.join === 'short' ? 0.3 : s.join === 'smooth' && next?.notes.length && next.notes[0] !== s.notes[0] ? 1.03 : 0.93);
      later(from + off, () => s.notes.slice(lows).forEach((n) => this.audio.noteOff(n)));
      if (both) later(from + (s.low ?? s.beats) * beat * 0.96, () => lowsOf(s).forEach((n) => this.audio.noteOff(n)));
    });
    later(this.at.at(-1)! * beat + 350, () => this.heard());
  }
  /** What comes after listening. */
  private heard(): void {
    if (this.phrase === WHOLE) {
      if (this.ready) this.play(this.task.memory ? 'Now you, the whole piece, by heart. Your first note starts the beat.' : 'Now you, the whole piece. Your first note starts the beat.');
      else this.phraseBegins(this.got, `Now in small pieces. Phrase ${this.got + 1} of ${this.all.length}.`);
    } else if (this.known.has(this.key)) this.play(this.task.memory ? 'You know this one by heart. Your first note starts the beat.' : 'You know this one. Your first note starts the beat.');
    else this.learn(this.task.kind === 'ear' ? 'Now find it on the keys. Take all the time you need.' : 'Find the notes, in your own time. Nothing is counted yet.');
  }

  // ---- find the notes
  private learn(speech: string): void {
    this.enter('learn', speech);
  }

  // ---- play it in time
  private play(speech: string): void {
    this.waiting = true;
    this.enter('play', speech);
    this.hits = [];
    this.open.clear();
    this.pedals = [];
    this.take = [];
    const pulse = () => {
      if (!this.active || !this.waiting) return;
      this.frame = requestAnimationFrame(pulse);
      // The dots show the speed without a sound, so nothing seems to have begun.
      const on = ((performance.now() - this.since) / this.beatMs) % 1 < 0.25;
      document.querySelectorAll('#p-count i').forEach((el) => el.classList.toggle('on', on));
    };
    this.frame = requestAnimationFrame(pulse);
  }
  /** The first step that is not a rest. */
  private get firstStep(): number {
    return this.steps.findIndex((s) => s.notes.length);
  }
  private opens(note: number): boolean {
    const any = anyOctave(profileById(this.hooks.save().profileId));
    return this.steps[this.firstStep]!.notes.some((n) => n === note || (any && (n - note) % 12 === 0));
  }
  /** The player's first note is here, so the clock starts with it. */
  private begin(now: number): void {
    const first = this.at[this.firstStep]!;
    this.waiting = false;
    cancelAnimationFrame(this.frame);
    this.speech = '';
    this.t0 = now - first * this.beatMs;
    // The drums fall in with the player's own note. A click would only cover it, so the first one comes after.
    this.roll(this.beatMs, (this.t0 - performance.now()) / 1000, Math.floor(first * 4) + (this.beat === 'clicks' ? 1 : 0), this.show || this.hooks.save().band ? 'band' : 'none');
    this.hooks.pace(this.t0, this.beatMs);
    if (this.task.gig) this.controls(); // the speed is settled now
    const reach = Math.min(480, this.beatMs * 0.6);
    this.timers.push(setTimeout(() => this.weigh(), this.t0 + this.at.at(-1)! * this.beatMs + reach + this.audio.delay + 200 - performance.now()));
  }
  private look(until = Infinity): Verdict {
    const save = this.hooks.save();
    return judge(this.steps, this.beatMs, this.hits, {
      anyOctave: anyOctave(profileById(save.profileId)), touch: save.touch, pedals: save.features.sustain ? this.pedals : null, width: this.standard.width, until,
    });
  }
  private weigh(): void {
    const v = this.look();
    const { need } = this.standard;
    const stars = starsOf(v.score, this.speed >= 1);
    if (this.show) {
      this.passed = true;
      this.offer = false;
      if (v.score > this.best!.score) this.best = { quality: Math.max(this.best!.quality, v.score), score: v.score, stars: Math.max(stars, this.best!.stars), even: v.timing };
      if (this.task.gig) this.enter('result', v.score >= need ? 'They are clapping. All of them.' : 'You got to the end, and they are clapping anyway.');
      else this.enter('result', v.score >= need ? 'Did you hear that? That was a band, and you were in front of it.' : 'What a noise! What fun. Your best take is the one that counts.');
      this.audio.swell(this.steps.findLast((s) => s.notes.length)!.notes[0]!);
      this.timers.push(setTimeout(() => this.onward(), 2600));
      return;
    }
    this.tries++;
    if (!this.early.length) this.early = this.take;
    this.passed = v.score >= need;
    if (this.task.recital) {
      this.enter('result', this.passed ? 'The last note hangs in the air. Nobody moves yet.' : 'It came apart on the way. Nobody has left. Breathe out, and begin again when you like.', v);
      if (this.passed) this.timers.push(setTimeout(() => this.onward(), 2200));
      return;
    }
    this.note(v);
    const share = `${Math.round(v.score * 100)}%`;
    if (this.passed) {
      this.known.add(this.key);
      this.got = Math.max(this.got, this.phrase + 1);
      const whole = this.phrase === WHOLE || this.all.length === 1;
      if (whole) this.best = { quality: 0.5 + (0.5 * (v.score - need)) / (1 - need), score: v.score, stars, even: v.timing };
      if (this.phrase === WHOLE && !this.task.duet && !this.task.sight && this.task.finish !== 'burst') {
        this.offer = true;
        this.enter('result', `${share}. ${stars === 3 ? 'That was music.' : 'You have the whole piece.'} Now the show: once more, with the whole band. Your first note starts it.`, v);
        this.audio.swell(this.steps.findLast((s) => s.notes.length)!.notes[0]!);
        return;
      }
      this.enter('result', stars === 3 ? `${share}. That was music.` : stars === 2 ? `${share}. Well played, and in time.` : `${share}. That is it. You have got it.`, v);
      this.audio.swell(this.steps.findLast((s) => s.notes.length)!.notes[0]!);
      this.timers.push(setTimeout(() => this.onward(), 1900));
    } else {
      this.fails++;
      let help = advice(v);
      const slower = SPEEDS.findLast((s) => s < this.speed - 0.01);
      if (this.fails >= 2 && v.score < need - 0.15 && slower) {
        this.setSpeed(slower);
        this.fails = 0;
        help += ' I made the beat a little slower.';
      } else if (this.fails >= 2 && this.rooms) help += ' Or pause, and practise only the hard bars.';
      this.enter('result', `${share}, and it takes ${Math.round(need * 100)}%. ${help}`, v);
    }
  }
  private onward(): void {
    if (this.phrase === WHOLE || this.all.length === 1) return this.end(this.best);
    const next = this.back ? this.all.length : this.following(this.phrase + 1);
    this.got = Math.max(this.got, next);
    if (next < this.all.length && !this.back) return this.phraseBegins(next, `Phrase ${next + 1} of ${this.all.length}. ${this.task.sight ? 'New again. Look before you play.' : `${this.beat !== 'clicks' && this.beat !== 'off' && next < LAYERS_OF_BEAT ? 'Another drum joins in. ' : ''}Listen.`}`);
    this.back = false;
    this.choose(WHOLE);
    this.play('You have every phrase. Now the whole piece. Your first note starts the beat.');
  }
  /** Once more with everybody. Nothing can be lost any more. */
  private curtain(): void {
    this.offer = false;
    this.show = true;
    const { who } = this.hooks.band();
    this.play(`${who.length ? `${names(who.map((m) => m.name))} ${who.length > 1 ? 'are' : 'is'}` : 'The band is'} ready. Your first note starts it, and nothing is counted against you.`);
  }
  /** The phrase that went worst in the whole piece. */
  private weakest(): number {
    let n = 0;
    const means = this.all.map((ph) => {
      const c = this.verdict!.credits.slice(n, (n += ph.length)).filter((x) => x !== null);
      return c.reduce((a, b) => a + b, 0) / (c.length || 1);
    });
    return means.indexOf(Math.min(...means));
  }

  // ---- shared
  private enter(stage: Stage, speech: string, verdict: Verdict | null = null): void {
    // Notes the player still holds may ring on. Those of a demonstration may not.
    this.hush(stage === 'result' || (stage === 'play' && this.stage !== 'hear'));
    this.waiting = stage === 'play';
    this.stage = stage;
    this.speech = speech;
    this.verdict = verdict;
    this.strayHere = 0;
    this.since = performance.now();
    const save = this.hooks.save();
    this.follow = new PhraseFollower(this.steps, { touch: save.touch, anyOctave: anyOctave(profileById(save.profileId)), hasPedal: save.features.sustain });
    this.render();
    this.hooks.say(speech);
    this.hooks.troupe(this.together, this.band.resting);
  }
  /** Starts the drums, with the first beat `lead` seconds from now, and moves the line across the page. */
  private roll(beatMs: number, lead: number, from: number, along: 'none' | 'band'): void {
    const { audio } = this;
    const chords = this.phrase === WHOLE ? this.chords.flat() : this.chords[this.phrase]!;
    this.band.start(audio.ctx.currentTime + lead, beatMs / 1000, { from, beats: this.at.at(-1)!, meter: this.meter, beat: this.beat, layers: this.layers, along: this.task.duet ? 'duet' : along, chords, finish: along === 'band' && this.phrase === WHOLE,
      ...(along === 'band' && { line: this.hooks.band().line, gaps: gaps(this.at.slice(0, -1).filter((_, i) => this.steps[i]!.notes.length), this.at.at(-1)!) }) });
    const draw = () => {
      if (!this.active || (this.stage !== 'play' && this.stage !== 'hear')) return;
      this.frame = requestAnimationFrame(draw);
      this.follows((performance.now() - this.t0 - audio.delay) / beatMs);
    };
    this.frame = requestAnimationFrame(draw);
  }
  /** Where the music is now, in beats. */
  private follows(beat: number): void {
    const now = this.at.findLastIndex((b) => b <= beat + 1e-6);
    const index = Math.max(0, Math.min(this.steps.length - 1, now));
    // The page turns a moment early, while the last note rings.
    const last = this.steps[index]!.beats >= 2 ? 1 : 0.4;
    const page = this.pageOf(Math.max(0, beat + last));
    const marks = this.stage === 'play' && beat > 0 && !this.task.recital && !this.show ? this.look(beat * this.beatMs).marks : undefined;
    // While playing, the next key lights up a little before its time.
    const next = this.stage === 'play' ? Math.max(this.firstStep, this.at.slice(0, -1).findLastIndex((b) => b <= beat + 0.3)) : index;
    const drawn = `${next}|${page}|${marks?.join('')}|${beat < 0}`;
    if (drawn !== this.drawn) {
      this.drawn = drawn;
      this.paint(next, page, marks);
    }
    document.querySelectorAll('#p-count i').forEach((el, i) => el.classList.toggle('on', beat >= 0 && i <= Math.floor(beat) % this.meter));
    const head = document.getElementById('p-head');
    if (!head) return;
    const [from, to] = this.range(page);
    const xs = [...head.parentElement!.querySelectorAll<SVGGElement>('[data-x]')].map((g) => Number(g.dataset.x));
    const i = Math.max(from, Math.min(to - 1, now));
    const part = Math.max(0, Math.min(1, (beat - this.at[i]!) / this.steps[i]!.beats));
    const a = xs[i - from]!;
    const b = xs[i - from + 1] ?? 985;
    head.setAttribute('transform', `translate(${a + (b - a) * part} 0)`);
    head.setAttribute('visibility', beat < -0.05 ? 'hidden' : 'visible');
  }
  /** Which phrase is on the page, when the whole piece is played. */
  private pageOf(beat: number): number {
    if (this.phrase !== WHOLE) return this.phrase;
    let n = 0;
    for (const [i, ph] of this.all.entries()) {
      n += ph.length;
      if (beat < this.at[n]! - 1e-6) return i;
    }
    return this.all.length - 1;
  }
  /** The steps of a page, as numbers in `steps`. */
  private range(page: number): [number, number] {
    if (this.phrase !== WHOLE) return [0, this.steps.length];
    const from = this.all.slice(0, page).reduce((a, p) => a + p.length, 0);
    return [from, from + this.all[page]!.length];
  }
  private setSpeed(s: number): void {
    this.speed = Math.max(0.4, Math.min(1.2, s));
    this.speeds.set(this.task.title, this.speed);
  }

  input(i: GameInput): void {
    if (i.type === 'pressure') return this.ease.add(i.level);
    if (this.room.active) return this.room.input(i);
    if (i.type !== 'noteOn' && i.type !== 'noteOff' && i.type !== 'sustain') return;
    const now = performance.now();
    if (this.stage === 'breathe') {
      this.take.push({ ms: now, input: i });
      this.breathe(i, now);
      if (this.active) this.paint();
      return;
    }
    if (this.stage === 'free') return this.invent(i, now);
    if (this.stage === 'guide') {
      this.seek(i, now);
      return this.paint();
    }
    const rested = now - this.lastKey > 700;
    if (i.type === 'noteOn') this.lastKey = now;
    // Whoever knows the phrase need not listen to the end, and a new try starts with the first note.
    if (i.type === 'noteOn' && this.opens(i.note) && now - this.since > 700) {
      if (this.stage === 'hear' && (this.phrase === WHOLE ? this.ready : this.known.has(this.key))) {
        this.play('');
        this.audio.noteOn(i.note, i.velocity); // it went silent with the demonstration
      }
      if (this.stage === 'result' && rested && this.offer) this.curtain();
      else if (this.stage === 'result' && !this.passed && rested) this.play('');
    }
    if (this.stage === 'play') {
      let ms = now - this.t0 - this.audio.delay;
      if (this.waiting) {
        if (i.type === 'sustain' && i.down) this.take.push({ ms: now, input: i });
        if (i.type !== 'noteOn') return;
        if (!this.opens(i.note)) {
          this.strayHere++;
          this.speech = this.helps ? 'Start with the glowing key.' : 'Look at the first note on the page.';
          return this.paint();
        }
        this.begin(now);
        ms = this.at[this.firstStep]! * this.beatMs;
      }
      this.take.push({ ms: now, input: i });
      if (i.type === 'noteOn') {
        const hit: Hit = { ms, note: i.note, velocity: i.velocity, off: Infinity };
        this.hits.push(hit);
        this.open.set(i.note, hit);
        if (this.steps.some((s, k) => Math.abs(this.at[k]! * this.beatMs - ms) < this.beatMs * 0.4 && s.notes.some((n) => n % 12 === i.note % 12))) this.hooks.sing();
      } else if (i.type === 'noteOff') {
        const hit = this.open.get(i.note);
        if (hit) hit.off = ms;
        this.open.delete(i.note);
      } else if (i.down) this.pedals.push(ms);
      return;
    }
    if (this.stage === 'hear') {
      // Whoever cannot wait may start. The key itself still counts.
      if (i.type !== 'noteOn' || now - this.since < 700 || this.phrase === WHOLE) return;
      this.learn('Eager! Good. Find the notes, in your own time.');
      this.audio.noteOn(i.note, i.velocity);
    }
    if (this.stage === 'result') return;
    if (i.type === 'noteOn') this.band.stop(); // a beat that was only being tasted
    if (i.type === 'noteOn') this.respond(this.follow.noteOn(i.note, i.velocity, now), i.note);
    else if (i.type === 'noteOff') this.respond(this.follow.noteOff(i.note, now));
    else if (i.down) this.respond(this.follow.pedalDown());
    if (this.active && this.stage === 'learn') this.paint();
  }

  action(a: string): void {
    if (this.room.active) return this.room.action(a);
    if (a === 'room') return void (this.rooms && this.practise());
    if (a.startsWith('chair')) {
      const chair = CHAIRS[Number(a.slice(5))];
      if (chair && this.leads && this.hooks.band().line[chair] !== 'none') this.rest(chair);
      return;
    }
    if (this.offer) {
      if (a === 'stop' || a === 'go') return this.end(this.best);
      if (a === 'show' || a === 'loop' || a === 'play') this.curtain();
      return;
    }
    if (a === 'stop') return this.end(this.show && !this.task.gig ? this.best : null);
    if (a === 'enough' && this.stage === 'free') return this.close();
    if (this.stage === 'guide') {
      if (this.foundIt && a !== 'back') return this.turnCard();
      if (a === 'back' && this.card > 0) return this.showCard(this.card - 1);
      if (a === 'hint') this.finder.misses = Math.max(2, this.finder.misses);
      return this.paint();
    }
    if (this.stage === 'breathe' || this.stage === 'free' || (this.stage === 'result' && this.passed)) return;
    if (a === 'metronome') return this.nextBeat();
    if (this.show && a !== 'loop' && !(this.paces && a.startsWith('speed'))) return;
    if (a === 'play') this.hear('Listen.');
    else if (a === 'skip') this.heard();
    else if (a === 'learn') this.learn('Find the notes, in your own time. Nothing is counted yet.');
    else if (a === 'loop' || a === 'time') {
      if (this.phrase === WHOLE && !this.ready) this.heard();
      else this.play('Your first note starts the beat.');
    } else if (a === 'weak') {
      const n = this.weakest();
      this.choose(n);
      this.back = true;
      this.hear(`Phrase ${n + 1} once more. Listen.`);
    } else {
      const bpm = a === 'tap' ? this.tapTempo.tap(performance.now()) : null;
      if (a === 'tap' && !bpm) return;
      this.setSpeed(bpm ? bpm / this.task.bpm : Number(a.replace('speed', '')));
      this.tried();
    }
  }
  /** On a stage, the speed is settled before the first note. */
  private get paces(): boolean {
    return !!this.task.gig && this.stage === 'play' && this.waiting;
  }
  /** A new speed: whatever was running starts again with it. */
  private tried(): void {
    if (this.stage === 'play') this.play(`${this.bpm} beats a minute. Your first note starts the beat.`);
    else if (this.stage === 'hear' && this.phrase !== WHOLE) this.hear(`${this.bpm} beats a minute.`);
    else this.controls();
  }

  /** Making something up: every note is welcome, and none is weighed. */
  private invent(i: GameInput, now: number): void {
    this.take.push({ ms: now, input: i });
    if (i.type === 'noteOn') {
      this.tries++;
      this.hooks.sing();
      if (this.waiting) {
        this.waiting = false;
        this.around(now, 0);
      }
      if (this.tries === ENOUGH) this.controls();
    }
    this.paint();
  }
  /** Once around the chords, and again until there is something to end. */
  private around(t0: number, round: number): void {
    const chords = readChords(this.task.chords![0]!);
    const bar = this.beatMs * this.meter;
    const long = chords.length * bar;
    this.band.start(this.audio.ctx.currentTime + (t0 - performance.now()) / 1000, this.beatMs / 1000, { from: 0, beats: chords.length * this.meter, meter: this.meter, beat: 'off', layers: 0, along: 'free', chords });
    for (let k = 0; k < chords.length / 2; k++) this.timers.push(setTimeout(() => {
      this.speech = IDEAS[(round * 4 + k) % IDEAS.length]!;
      this.paint();
    }, t0 + k * 2 * bar + (round || k ? 0 : 2500) - performance.now()));
    this.timers.push(setTimeout(() => (round > 0 && this.tries >= ENOUGH ? this.close() : this.around(t0 + long, round + 1)), t0 + long - 120 - performance.now()));
  }
  private close(): void {
    if (this.tries < ENOUGH) return;
    this.end({ quality: 0.8, score: 1, stars: 3, even: null });
  }

  // ---- being shown something
  private get cards(): Card[] {
    return this.task.cards!;
  }
  private showCard(n: number): void {
    this.hush(true);
    this.card = n;
    this.foundIt = false;
    this.since = performance.now();
    const p = profileById(this.hooks.save().profileId);
    this.finder = new Finder(this.cards[n]!.want, p.low, p.high, anyOctave(p));
    this.speech = '';
    this.render();
    this.hooks.say(this.cards[n]!.say);
  }
  private seek(i: GameInput, now: number): void {
    this.take.push({ ms: now, input: i });
    // The last note of the card before does not count for this one.
    if (this.foundIt || now - this.since < 350 || (i.type !== 'noteOn' && i.type !== 'noteOff')) return;
    const { finder } = this;
    const a: Answer = i.type === 'noteOn' ? finder.noteOn(i.note, now) : finder.noteOff(i.note, now);
    this.speech = finder.speech;
    if (a === 'yes' || a === 'done') {
      this.hooks.sing();
      if (i.type === 'noteOn') this.audio.bell(i.note, 0.12);
    }
    if (a === 'no') this.hooks.say(this.speech);
    if (a !== 'done') return;
    this.foundIt = true;
    this.slips += finder.misses;
    this.speech = this.cards[this.card]!.done;
    this.hooks.say(this.speech);
    this.timers.push(setTimeout(() => this.turnCard(), 2100));
    this.controls();
  }
  private turnCard(): void {
    if (this.card + 1 < this.cards.length) return this.showCard(this.card + 1);
    this.end({ quality: Math.max(0.6, 1 - this.slips * 0.04), score: 1, stars: 3, even: null });
  }
  private paintCard(): void {
    const set = (id: string, html: string) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const card = this.cards[this.card]!;
    const { finder } = this;
    const { want } = card;
    const p = profileById(this.hooks.save().profileId);
    set('p-speech', esc(card.say));
    set('p-note', esc(this.speech));
    const near = 'run' in want;
    set('p-staff', card.art ? `<img class="lesson" src="./art/${card.art}.jpg" alt="${card.art === 'sit' ? 'Ilo sits upright on the front half of the stool, both feet flat on the floor, elbows level with the keys' : 'A round, relaxed hand on the keys, seen from the side'}">`
      : 'hold' in want ? `<div class="breath ${finder.speech.startsWith('Keep') && !this.foundIt ? 'out' : ''}"><i></i></div>`
      : 'any' in want ? '' : `<div class="echoes ${near ? '' : 'few'}" role="img" aria-label="${finder.count} of ${finder.need} found">${Array.from({ length: finder.need }, (_, k) => `<i class="${k < finder.count ? 'on' : k === finder.count ? 'now' : ''}">${near && card.labels ? card.labels[this.order(want.run).indexOf(want.run[k]!)] : ''}</i>`).join('')}</div>`);
    const labels = new Map<number, string>();
    if (near && card.labels) this.order(want.run).forEach((n, k) => labels.set(n, card.labels![k]!));
    if ('key' in want) finder.found.forEach((n) => labels.set(n, want.key === 0 ? 'C' : 'F'));
    const [low, high] = near ? [Math.min(...want.run), Math.max(Math.min(...want.run) + 12, ...want.run)] : [p.low, p.high];
    set('p-keys', drawKeys(low, high, !this.foundIt && (finder.shows || this.showAll) ? finder.answers : [], this.hooks.held, new Set(), this.hooks.held, { labels, done: near ? new Set() : finder.found }));
  }
  /** The keys of a run from left to right: one for each finger. A run with gaps still has all five. */
  private order(run: number[]): number[] {
    const low = Math.min(...run);
    return [0, 2, 4, 5, 7].map((k) => low + k);
  }

  private breathe(i: GameInput, now: number): void {
    if (i.type === 'noteOn' && !this.breath) {
      this.breath = { from: now, note: i.note };
      this.speech = 'Out... slowly. Shoulders down. Let the key hold itself.';
      this.hooks.sing();
      this.timers.push(setTimeout(() => {
        if (this.breath?.from !== now) return;
        this.speech = 'There. Now let go.';
        this.paint();
      }, 4000));
    } else if (i.type === 'noteOff' && i.note === this.breath?.note) {
      const seconds = (now - this.breath.from) / 1000;
      this.breath = null;
      const quality = Math.min(1, seconds / 4);
      if (seconds >= 3) return this.end({ quality, score: quality, stars: 1, even: null });
      this.speech = 'A little longer. There is nowhere to be.';
    }
  }

  /** While finding the notes. */
  private respond(h: Heard | null, note = 60): void {
    if (!h) return;
    switch (h.kind) {
      case 'stray':
        this.strayHere++;
        this.speech = this.task.kind === 'ear' && this.strayHere < 2
          ? 'Close. Higher or lower? Hear it again if you like.'
          : !this.helps ? 'Not that one. Read it once more.'
          : `Not that one. Look for the glowing key${this.follow.current!.notes.length > 1 ? 's' : ''}.`;
        break;
      case 'touch':
        this.speech = h.want === 'soft' ? 'Too bright. Same note, with a lighter arm.' : 'More weight. Let your arm fall into it.';
        break;
      case 'needPedal':
        this.speech = 'Beautiful. Keep holding. Now lift the pedal, and press it again.';
        break;
      case 'step': {
        this.strayHere = 0;
        const next = this.steps[this.follow.index]?.hand;
        const was = this.steps[h.index]!;
        this.speech = h.rang === false ? 'The left hand let go. Let it ring until its time is up.' : next && next !== was.hand ? { left: 'Now the left hand.', right: h.rang ? 'It rings on underneath. Lovely.' : 'Now the right hand.', both: 'Now both hands together.' }[next]
          : h.rang ? 'It rings on underneath. Lovely.' : was.pedal ? 'Clear water. Go on.' : h.smooth === false ? 'A small gap. Let the old key go only when the new one sounds.'
          : h.smooth ? 'Joined, like one breath.' : was.touch === 'soft' ? 'Yes. Just like that.' : was.touch === 'loud' ? 'Yes! That carried.' : 'Yes. Keep going.';
        this.audio.bell(note, 0.12);
        this.hooks.sing();
        break;
      }
      case 'short':
        this.speech = h.ok ? 'Light. Off it goes.' : 'Shorter. Touch the key and spring away.';
        break;
      case 'done':
        this.hooks.sing();
        if (this.follow.strays > this.steps.length / 2 && this.twice !== this.key) {
          this.speech = 'You found them all. Once more, so your fingers remember.';
          this.twice = this.key;
          this.timers.push(setTimeout(() => this.learn(this.speech), 700));
        } else {
          this.speech = this.task.memory ? 'You have it. Now I take the page away. Hum it once, then play it. Your first note starts the beat.' : 'Those are the notes. Now play them in time. Your first note starts the beat.';
          this.timers.push(setTimeout(() => this.play(this.speech), 350));
        }
        break;
    }
    if (h.kind !== 'step' && h.kind !== 'partial' && h.kind !== 'short') this.hooks.say(this.speech);
  }

  private end(result: Pick<Played, 'quality' | 'score' | 'stars' | 'even'> | null): void {
    const finish = this.finish;
    this.finish = null;
    this.back = false;
    this.hush(result !== null);
    this.audio.duck(1, 1.2);
    this.root.hidden = true;
    this.hooks.troupe(false, this.band.resting);
    finish?.(result && { ...result, ease: this.ease.ease, tries: this.tries, take: this.take, early: this.early.length ? this.early : this.take });
  }
  /** Stops everything that runs. The last played notes may ring on. */
  private hush(ring = false): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.band.stop();
    this.hooks.pace(null, 0);
    cancelAnimationFrame(this.frame);
    this.drawn = '';
    if (!ring) this.audio.allOff();
  }

  private render(): void {
    const t = this.task;
    const guide = this.stage === 'guide';
    const own = this.stage === 'breathe' || this.stage === 'free' || guide;
    const dots = this.all.length > 1 && !own;
    const done = this.got;
    const steps: [Stage, string][] = [['hear', 'Hear it'], ['learn', 'Find the notes'], ['play', 'Play it in time']];
    const here = this.stage === 'result' ? 2 : steps.findIndex(([s]) => s === this.stage);
    this.root.innerHTML = `<div class="sheet" data-stage="${this.stage}"><div class="row between"><div><h2>${esc(t.title)}${dots && this.phrase !== WHOLE ? `, phrase ${this.phrase + 1}` : ''}</h2>${own || t.recital || this.show ? `<p>${this.show ? t.gig ? esc(t.goal) : 'The show, with the whole band.' : esc(t.goal)}</p>` : `<ol class="stages">${steps.map(([, name], i) => `<li class="${i === here ? 'at' : i < here ? 'done' : ''}" ${i === here ? 'aria-current="step"' : ''}>${name}</li>`).join('')}</ol>`}</div>
      <div>${t.duet && !own ? `<small>Low notes: ${t.duet}</small>` : ''}${this.verdict && !t.recital ? this.score(this.verdict) : this.stage === 'play' || this.stage === 'hear' ? `<div class="count" id="p-count" aria-hidden="true">${'<i></i>'.repeat(this.meter)}</div>` : ''}
      ${dots ? `<div class="progress" role="img" aria-label="${done} of ${this.all.length} phrases passed">${this.all.map((_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</div>` : guide && this.cards.length > 1 ? `<div class="progress" role="img" aria-label="Part ${this.card + 1} of ${this.cards.length}">${this.cards.map((_, i) => `<i class="${i <= this.card ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div></div>
      <p class="kitsay"><b>${t.voice ?? (t.dark ? 'Ilo' : 'Kit')}</b> <span id="p-speech"></span><i id="p-hand" hidden></i></p>${guide ? '<p class="note" id="p-note"></p>' : ''}
      <div class="hud ${guide && ('group' in this.finder.want || 'key' in this.finder.want) ? 'wide' : ''}"><div id="p-staff"></div><div id="p-keys"></div></div>
      <div class="row" id="p-controls"></div></div>`;
    this.controls();
    this.paint();
  }
  private score(v: Verdict): string {
    const n = this.passed ? starsOf(v.score, this.speed >= 1) : 0;
    return `<div class="mark ${this.passed ? 'good' : ''}"><span class="meterbar" role="img" aria-label="${Math.round(v.score * 100)}%, ${Math.round(this.standard.need * 100)}% needed"><i style="width:${v.score * 100}%"></i><b style="left:${this.standard.need * 100}%"></b></span>${Math.round(v.score * 100)}%${n ? ` <span class="stars" role="img" aria-label="${n} of 3 stars">${'\u2605'.repeat(n)}${'\u2606'.repeat(3 - n)}</span>` : ''}</div>`;
  }
  private controls(): void {
    const el = document.getElementById('p-controls');
    if (!el) return;
    const { stage } = this;
    const b = (act: string, name: string, main = false) => `<button data-act="${act}" class="${main ? 'main' : ''}">${name}</button>`;
    const intro = this.phrase === WHOLE && !this.ready;
    const speed = intro ? '' : `<span class="row" role="group" aria-label="Speed">${SPEEDS.map((s) => `<button data-act="speed${s}" aria-pressed="${Math.abs(s - this.speed) < 0.02}">${Math.round(s * 100)}%</button>`).join('')}<small>${this.bpm} beats a minute</small></span>`;
    const list = this.offer ? [b('show', 'Play the show', true), b('go', 'Go on')]
      : this.show && stage === 'play' ? [b('loop', 'Start again')]
      : stage === 'guide' ? [...(this.foundIt ? [b('next', 'Go on', true)] : 'group' in this.finder.want || 'key' in this.finder.want ? [b('hint', 'Show me')] : []), ...(this.card > 0 ? [b('back', 'Back')] : [])]
      : stage === 'breathe' || (stage === 'result' && this.passed) ? []
      : stage === 'free' ? (this.tries >= ENOUGH ? [b('enough', 'That was my song', true)] : [])
      : this.task.recital ? [b('loop', stage === 'result' ? 'Begin again' : 'Start again', stage === 'result')]
      : stage === 'hear' ? [b('skip', intro ? 'Skip' : 'I have heard it', true)]
        : stage === 'learn' ? [b('time', 'Play it in time', true), b('play', 'Hear it')]
          : stage === 'play' ? [b('loop', 'Start again'), b('play', 'Hear it'), ...(this.phrase === WHOLE ? [] : [b('learn', 'Find the notes')])]
            : [b('loop', 'Try again', true), b('play', 'Hear it'), this.phrase === WHOLE ? b('weak', `Practise phrase ${this.weakest() + 1}`) : b('learn', 'Find the notes')];
    const drums = list.length && stage !== 'free' && stage !== 'guide' && !this.offer ? `<button data-act="metronome" title="Another beat">Beat: ${beatName(this.beat)}</button>` : '';
    el.innerHTML = `${list.join('')}${list.length && stage !== 'free' && stage !== 'guide' && !this.task.recital && !this.offer && (!this.show || this.paces) ? speed : ''}${this.rooms && list.length ? b('room', 'Pause and practise') : ''}${drums}${this.chips()}${this.offer ? '' : b('stop', this.show && !this.task.gig ? 'Go on' : 'Leave')}`;
  }
  /** The four chairs, to send somebody to rest for a while and hear what is missing. */
  private chips(): string {
    if (!this.leads) return '';
    const { line, who } = this.hooks.band();
    const chips = CHAIRS.map((c, i) => (line[c] === 'none' ? '' : `<button data-act="chair${i}" aria-pressed="${!this.band.resting.has(c)}" title="${this.band.resting.has(c) ? 'Call back in' : 'Let rest'}">${esc(who.find((m) => m.chair === c)?.name ?? CHAIR_NAMES[c].name)}</button>`));
    return `<span class="row" role="group" aria-label="The band">${chips.join('')}</span>`;
  }
  /** Which notes on the page carry their letter. A page for sight reading keeps them to itself. */
  private letters(hint: boolean): 'none' | 'now' | 'all' {
    const { names } = this.hooks.save();
    return names === 'never' || this.task.dark ? 'none' : names === 'all' && !this.task.sight ? 'all' : hint ? 'now' : 'none';
  }
  /** Whether the wanted key lights up. Help fades as reading grows: later on, only after a miss. */
  private get helps(): boolean {
    const { task, stage } = this;
    const quiet = task.dark || task.sight;
    if (stage === 'free') return true;
    if (task.memory && stage === 'play') return this.showAll || (this.waiting && this.strayHere >= 2);
    return this.showAll || stage === 'breathe' || (stage === 'hear' && !task.dark) || ((stage === 'learn' || this.waiting) && this.strayHere >= (task.kind === 'ear' || quiet ? 2 : 1))
      || (task.kind === 'read' && !quiet && this.hooks.save().skills.Reading < 0.5);
  }
  private paint(index = this.stage === 'learn' ? this.follow.index : this.waiting ? this.firstStep : -1, page = this.phrase === WHOLE ? 0 : this.phrase, marks: Mark[] | undefined = this.task.recital ? undefined : this.verdict?.marks): void {
    if (this.stage === 'guide') return this.paintCard();
    const set = (id: string, html: string) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const { task, stage } = this;
    const breathe = stage === 'breathe';
    const free = stage === 'free';
    const [from, to] = breathe || free ? [0, this.steps.length] : this.range(page);
    const steps = this.steps.slice(from, to);
    const i = index - from;
    const now = steps[i] ?? (stage === 'play' ? steps[0] : undefined);
    const hint = this.helps;
    set('p-speech', esc(this.speech));
    const hand = now?.hand;
    const sign = document.getElementById('p-hand');
    if (sign) {
      sign.hidden = !hand;
      sign.className = hand ?? '';
      sign.textContent = hand === 'both' ? 'Both hands' : hand === 'left' ? 'Left hand' : 'Right hand';
    }
    const some = marks?.slice(from, to);
    const shown = steps[0]!.hand ? task.phrases[page]! : steps;
    if (breathe) set('p-staff', `<div class="breath ${this.breath ? 'out' : ''}"><i></i></div>`);
    else if (free) set('p-staff', `<div class="breath ${this.waiting ? '' : 'out'}"><i></i></div>`);
    else if (task.kind === 'ear' || (task.memory && stage === 'play')) set('p-staff', `<div class="echoes" role="img" aria-label="Note ${i + 1} of ${steps.length}">${steps.map((_, k) => `<i class="${some && some[k] !== 'wait' ? { good: 'right', early: 'off', late: 'off', missed: 'missed', wait: '' }[some[k]!] : k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join('')}</div>`);
    else set('p-staff', drawStaff(task.dark && !hint ? shown.map(({ fingers: _, lowFinger: __, ...s }) => s) : shown, i, `${esc(task.title)}, note ${i + 1} of ${steps.length}`, { meter: this.meter, flats: task.flats, names: stage === 'result' ? 'none' : this.letters(hint), ...(some && { marks: some }), words: stage === 'result' }));
    // The same stretch of keys for the whole piece, so nothing jumps while playing.
    const every = this.steps.flatMap((s) => s.notes);
    const low = Math.min(...every) - (Math.min(...every) % 12);
    // With a left hand in play, middle C stays in sight, so it is clear where low is.
    const high = Math.max(Math.max(...every) + 1, this.steps.some((s) => s.hand) ? Math.min(low + 19, profileById(this.hooks.save().profileId).high) : 0);
    const wanted = free ? this.steps[0]!.notes : now?.notes ?? [];
    // A key that belongs to what is being played right now lights up green, any other one does not.
    const right = breathe || free ? this.hooks.held : new Set((index < 0 ? this.steps : this.steps.slice(Math.max(0, index - 2), index + (stage === 'play' ? 2 : 1))).flatMap((s) => s.notes));
    this.steps.slice(0, Math.max(0, index)).forEach((s, k) => s.low && this.at[k]! + s.low >= (this.at[index] ?? 0) && lowsOf(s).forEach((n) => right.add(n)));
    set('p-keys', drawKeys(low, high, hint ? wanted : [], this.hooks.held, new Set(hand === 'left' ? wanted : hand === 'both' ? lowsOf(now!) : []), right));
  }
}
