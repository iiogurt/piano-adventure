import type { AudioEngine } from '../audio/engine';
import type { Task } from '../content/tasks';
import { fitToKeys, PhraseFollower, type Heard, type Step } from '../core/phrase';
import { steadiness, TapTempo } from '../core/pulse';
import type { Save } from '../core/save';
import { EaseMeter } from '../core/skills';
import type { GameInput } from '../midi/mapper';
import { anyOctave, profileById } from '../midi/profiles';
import { drawKeys, drawStaff } from './notation';
import { esc } from './html';

export interface Played { quality: number; even: number | null; ease: number | null; /** How well notes were joined or kept short, where asked. */ joined: number | null; strays: number; take: { ms: number; input: GameInput }[] }
interface Hooks {
  save: () => Save;
  held: Set<number>;
  /** A right note, so the world can answer. */
  sing: () => void;
  say: (text: string) => void;
}

/** The one place where music is played: quests, encounters and the songbook all come here. */
export class Performer {
  private task!: Task;
  private phrase = 0;
  private steps: Step[] = [];
  private follow!: PhraseFollower;
  private speech = '';
  private strays = 0;
  private strayHere = 0;
  private steady: number[] = [];
  private joins = { good: 0, all: 0 };
  private ease = new EaseMeter();
  private bpm = 66;
  private take: Played['take'] = [];
  private timers: ReturnType<typeof setTimeout>[] = [];
  private tapTempo = new TapTempo();
  private finish: ((p: Played | null) => void) | null = null;
  private showAll = false;
  private breath: { from: number; note: number } | null = null;

  constructor(private root: HTMLElement, private audio: AudioEngine, private hooks: Hooks) {
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b?.dataset.act) return;
      b.blur();
      this.action(b.dataset.act);
    });
  }
  get active(): boolean {
    return this.finish !== null;
  }

  /** Resolves with how it went, or null when the player left. */
  start(task: Task, showAll = false): Promise<Played | null> {
    this.task = task;
    this.showAll = showAll;
    this.strays = 0;
    this.steady = [];
    this.joins = { good: 0, all: 0 };
    this.ease = new EaseMeter();
    this.bpm = task.bpm;
    this.take = [];
    this.audio.duck(0, 0.35);
    this.root.hidden = false;
    const done = new Promise<Played | null>((r) => (this.finish = r));
    this.begin(0, task.opening ?? (task.kind === 'ear' ? 'Listen first. Then play it back.' : task.kind === 'breathe' ? 'Any key you like. Let the sound carry you.' : task.goal));
    return done;
  }

  private begin(n: number, speech: string): void {
    const save = this.hooks.save();
    const p = profileById(save.profileId);
    this.phrase = n;
    this.strayHere = 0;
    this.breath = null;
    this.steps = fitToKeys(this.task.phrases[n]!, p.low, p.high);
    this.follow = new PhraseFollower(this.steps, { touch: save.touch, anyOctave: anyOctave(p), hasPedal: save.features.sustain });
    this.speech = speech;
    this.render();
    if (this.task.kind === 'ear') this.timers.push(setTimeout(() => this.demo(), 700));
  }

  input(i: GameInput): void {
    if (i.type === 'pressure') return this.ease.add(i.level);
    if (i.type !== 'noteOn' && i.type !== 'noteOff' && i.type !== 'sustain') return;
    const now = performance.now();
    this.take.push({ ms: now, input: i });
    if (this.task.kind === 'breathe') this.breathe(i, now);
    else if (i.type === 'noteOn') this.respond(this.follow.noteOn(i.note, i.velocity, now), i.note);
    else if (i.type === 'noteOff') this.respond(this.follow.noteOff(i.note, now));
    else if (i.down) this.respond(this.follow.pedalDown());
    if (this.active) this.paint();
  }

  action(a: string): void {
    if (a === 'play') this.demo();
    if (a === 'loop') this.begin(this.phrase, 'Again, from the top of this phrase.');
    if (a === 'stop') this.end(null);
    if (a === 'metronome') this.audio.beating ? this.audio.stopBeat() : this.audio.startBeat(this.bpm);
    if (a === 'tap') {
      const bpm = this.tapTempo.tap(performance.now());
      if (bpm) {
        this.bpm = bpm;
        if (this.audio.beating) this.audio.startBeat(bpm);
      }
    }
    if (this.active) this.paint();
  }

  private demo(): void {
    this.hush();
    let at = 0;
    const steps = this.steps.slice(this.task.kind === 'ear' ? 0 : this.follow.index);
    for (const [i, s] of steps.entries()) {
      const ms = (s.beats * 60000) / this.bpm;
      if (s.hand === 'both') {
        const [low, ...rest] = s.notes;
        const ring = ((s.low ?? s.beats) * 60000) / this.bpm;
        this.timers.push(setTimeout(() => s.notes.forEach((n) => this.audio.noteOn(n, n === low ? 56 : 70)), at));
        this.timers.push(setTimeout(() => rest.forEach((n) => this.audio.noteOff(n)), at + ms * 0.95), setTimeout(() => this.audio.noteOff(low!), at + ring * 0.96));
        at += ms;
        continue;
      }
      this.timers.push(setTimeout(() => s.notes.forEach((n) => this.audio.noteOn(n, s.touch === 'soft' ? 40 : s.touch === 'loud' ? 102 : 68)), at));
      this.timers.push(setTimeout(() => s.notes.forEach((n) => this.audio.noteOff(n)), at + ms * (s.join === 'short' ? 0.3 : s.join === 'smooth' && steps[i + 1] && steps[i + 1]!.notes[0] !== s.notes[0] ? 1.03 : 0.95)));
      at += ms;
    }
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
      if (seconds >= 3) return this.end({ quality: Math.min(1, seconds / 4) });
      this.speech = 'A little longer. There is nowhere to be.';
    }
  }

  private respond(h: Heard | null, note = 60): void {
    if (!h) return;
    switch (h.kind) {
      case 'stray':
        this.strays++;
        this.strayHere++;
        this.speech = this.task.kind === 'ear' && this.strayHere < 2
          ? 'Close. Higher or lower? Hear it again if you like.'
          : `Not that one. Look for the glowing key${this.follow.current!.notes.length > 1 ? 's' : ''}. Nothing is lost.`;
        break;
      case 'touch':
        this.speech = h.want === 'soft' ? 'Too bright. Same note, with a lighter arm.' : 'More weight. Let your arm fall into it.';
        break;
      case 'needPedal':
        this.speech = 'Beautiful. Keep holding. Now lift the pedal, and press it again.';
        break;
      case 'step':
        this.strayHere = 0;
        const hand = this.steps[h.index + 1]?.hand;
        // An answered request must not stay on screen.
        this.speech = h.rang === false ? 'The low note went away. Let it ring until its time is up.' : hand && hand !== this.steps[h.index]!.hand ? { left: 'Now the left hand.', right: h.rang ? 'It rings on underneath. Lovely.' : 'Now the right hand.', both: 'Now both hands together.' }[hand]
          : h.rang ? 'It rings on underneath. Lovely.' : this.steps[h.index]!.pedal ? 'Clear water. On to the next chord.' : h.smooth === false ? 'A small gap. Let the old key go only when the new one sounds.'
          : h.smooth ? 'Joined, like one breath.' : this.steps[h.index]!.touch === 'soft' ? 'Yes. Just like that.' : this.steps[h.index]!.touch === 'loud' ? 'Yes! That carried.' : 'Yes. Keep going.';
        this.audio.bell(note, 0.12);
        this.hooks.sing();
        break;
      case 'short':
        this.speech = h.ok ? 'Light. Off it goes.' : 'Shorter. Touch the key and spring away.';
        break;
      case 'done':
        this.hooks.sing();
        this.phraseDone();
        break;
    }
    if (h.kind !== 'step' && h.kind !== 'partial' && h.kind !== 'short') this.hooks.say(this.speech);
  }

  private phraseDone(): void {
    this.audio.swell(this.steps.at(-1)!.notes[0]!);
    const even = steadiness(this.follow.onsets, this.steps.map((s) => s.beats));
    if (even !== null) this.steady.push(even);
    this.joins.good += this.follow.joins.good;
    this.joins.all += this.follow.joins.all;
    const next = this.phrase + 1;
    if (next >= this.task.phrases.length) {
      const notes = this.task.phrases.flat().length;
      const mean = this.meanEven();
      const clean = Math.max(0, 1 - this.strays / (notes * 1.5));
      const pulse = this.task.skills.includes('Pulse');
      const q = pulse ? clean * 0.4 + (mean ?? 0.6) * 0.6 : clean * 0.75 + (mean ?? 0.8) * 0.25;
      return this.end({ quality: this.joined === null ? q : q * 0.6 + this.joined * 0.4 });
    }
    const praise = even === null ? 'Lovely.' : even > 0.8 ? 'That was wonderfully even.' : 'You got there. Next time, breathe with the beat.';
    this.begin(next, `${praise} Phrase ${next + 1} of ${this.task.phrases.length}.`);
  }
  private get joined(): number | null {
    return this.joins.all ? this.joins.good / this.joins.all : null;
  }
  private meanEven(): number | null {
    return this.steady.length ? this.steady.reduce((a, b) => a + b, 0) / this.steady.length : null;
  }

  private end(result: { quality: number } | null): void {
    const finish = this.finish;
    this.finish = null;
    this.hush(result !== null);
    this.audio.stopBeat();
    this.audio.duck(1, 1.2);
    this.root.hidden = true;
    finish?.(result && { quality: result.quality, even: this.meanEven(), ease: this.ease.ease, joined: this.joined, strays: this.strays, take: this.take });
  }
  /** Stops a running demonstration. The last played notes may ring on. */
  private hush(ring = false): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (!ring) this.audio.allOff();
  }

  private render(): void {
    const t = this.task;
    this.root.innerHTML = `<div class="sheet"><div class="row between"><div><h2>${esc(t.title)}</h2><p>${esc(t.goal)}</p></div>
      ${t.phrases.length > 1 ? `<div class="progress" role="img" aria-label="Phrase ${this.phrase + 1} of ${t.phrases.length}">${t.phrases.map((_, i) => `<i class="${i < this.phrase ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>
      <p class="kitsay"><b>Kit</b> <span id="p-speech"></span><i id="p-hand" hidden></i></p>
      <div class="hud"><div id="p-staff"></div><div id="p-keys"></div></div>
      <div class="row">${t.kind === 'breathe' ? '' : `<button class="${t.kind === 'ear' ? 'main' : ''}" data-act="play">Hear it</button><button data-act="loop">Start again</button><button data-act="metronome" id="p-beat"></button><button data-act="tap">Tap tempo</button>`}<button data-act="stop">Leave</button></div></div>`;
    this.paint();
  }
  private paint(): void {
    const set = (id: string, html: string) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const { steps, follow, task } = this;
    const all = steps.flatMap((s) => s.notes);
    // Help fades as reading grows: later on, the key lights up only after a miss.
    const reading = this.hooks.save().skills.Reading;
    const hint = this.showAll || task.kind === 'breathe' || this.strayHere >= (task.kind === 'ear' ? 2 : 1) || (task.kind === 'read' && reading < 0.5);
    set('p-speech', esc(this.speech));
    const hand = follow.current?.hand;
    const sign = document.getElementById('p-hand');
    if (sign) {
      sign.hidden = !hand;
      sign.className = hand ?? '';
      sign.textContent = hand === 'both' ? 'Both hands' : hand === 'left' ? 'Left hand' : 'Right hand';
    }
    set('p-staff', task.kind === 'read' ? drawStaff(steps[0]!.hand ? task.phrases[this.phrase]! : steps, follow.index, `${esc(task.title)}, note ${follow.index + 1} of ${steps.length}`)
      : task.kind === 'ear' ? `<div class="echoes" role="img" aria-label="Note ${follow.index + 1} of ${steps.length}">${steps.map((_, i) => `<i class="${i < follow.index ? 'on' : i === follow.index ? 'now' : ''}"></i>`).join('')}</div>`
        : `<div class="breath ${this.breath ? 'out' : ''}"><i></i></div>`);
    // With a left hand in play, middle C stays in sight, so it is clear where low is.
    const from = Math.min(...all) - (Math.min(...all) % 12);
    const to = Math.max(Math.max(...all) + 1, steps.some((s) => s.hand) ? Math.min(from + 19, profileById(this.hooks.save().profileId).high) : 0);
    const wanted = follow.current?.notes ?? [];
    set('p-keys', drawKeys(from, to, hint ? wanted : [], this.hooks.held, new Set(hand === 'left' ? wanted : hand === 'both' ? wanted.slice(0, 1) : [])));
    const beat = document.getElementById('p-beat');
    if (beat) {
      beat.textContent = `Beat, ${this.bpm} a minute`;
      beat.setAttribute('aria-pressed', String(this.audio.beating));
    }
  }
}
