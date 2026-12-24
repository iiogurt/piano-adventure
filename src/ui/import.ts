import { Band } from '../audio/band';
import type { AudioEngine } from '../audio/engine';
import { BEAT_IDS, STYLES, type BeatId } from '../core/beats';
import { TapTempo } from '../core/pulse';
import type { GameInput } from '../midi/mapper';
import { firstBar, guessBpm, ownSteps, readMidiFile, tidy, toPhrases, type MidiFile, type OwnSong, type Played } from '../core/smf';
import { drawStaff } from './notation';
import { esc } from './html';

/** Lets the player bring a song: played to the game once, or from a MIDI file. Both stay in this browser. */
export class Importer {
  private file: MidiFile | null = null;
  private part = 0;
  private from = 1;
  private bars = 8;
  private easy = true;
  private title = '';
  private name = '';
  private problem = '';
  private finish: ((s: OwnSong | null) => void) | null = null;
  private timer: ReturnType<typeof setTimeout>[] = [];
  private beat: BeatId = 'pop';
  private band: Band;
  /** Being played to the game: getting ready, or listening since the first note. */
  private stage: 'choose' | 'ready' | 'listening' = 'choose';
  private taken: Played[] = [];
  private down = new Map<number, Played>();
  private bpm = 90;
  private steady = true;
  private meter = 4;
  /** The beat of the bar on which the tune begins. */
  private starts = 1;
  /** Twice or half as many beats for the same notes. */
  private count = 1;
  private t0 = 0;
  private silence: ReturnType<typeof setTimeout> | undefined;
  private taps = new TapTempo();

  constructor(private root: HTMLElement, private audio: AudioEngine) {
    this.band = new Band(audio);
    root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.own;
      if (!this.finish || !act) return;
      if (act === 'cancel') this.close(null);
      if (act === 'hear') this.preview();
      if (act === 'save') this.save();
      if (act === 'teach') this.ready();
      if (act === 'done') this.action('stop');
      if (act === 'back') {
        this.stage = 'choose';
        this.quiet();
        this.draw();
      }
      if (act === 'tap') this.action('tap');
    });
    root.addEventListener('change', (e) => void this.change(e.target));
  }
  get active(): boolean {
    return this.finish !== null;
  }
  /** The keys are listened to, so letters on the computer are piano keys. */
  get recording(): boolean {
    return this.active && this.stage !== 'choose';
  }
  open(): Promise<OwnSong | null> {
    this.file = null;
    this.stage = 'choose';
    this.taken = [];
    this.problem = '';
    this.draw();
    this.root.hidden = false;
    return new Promise((r) => (this.finish = r));
  }
  /** Buttons of the controller, and Esc. */
  action(a: string): void {
    if (a === 'tap' && this.stage === 'ready') {
      const bpm = this.taps.tap(performance.now());
      if (bpm) {
        this.bpm = Math.round(Math.min(168, Math.max(50, bpm)));
        this.draw();
      }
    } else if (a !== 'stop') return;
    else if (this.stage === 'listening') this.done();
    else if (this.stage === 'ready') {
      this.stage = 'choose';
      this.quiet();
      this.draw();
    } else this.close();
  }
  private ready(): void {
    this.quiet();
    this.stage = 'ready';
    this.problem = '';
    this.audio.duck(0, 0.3);
    this.draw();
    (document.activeElement as HTMLElement | null)?.blur(); // so the letters play
  }
  input(i: GameInput): void {
    if (this.stage === 'choose' || (i.type !== 'noteOn' && i.type !== 'noteOff')) return;
    const now = performance.now();
    if (i.type === 'noteOn') {
      if (this.stage === 'ready') {
        this.stage = 'listening';
        this.taken = [];
        this.down.clear();
        this.t0 = now;
        if (this.steady) this.band.start(this.audio.ctx.currentTime, 60 / this.bpm, { from: (this.starts - 1) * 4, beats: 400, meter: this.meter, beat: this.beat, layers: 2, along: 'none', chords: [] });
        this.draw();
      }
      // The drums are heard a moment after they are planned, and the player follows what is heard.
      const n: Played = { ms: this.taken.length ? Math.max(1, now - this.t0 - (this.steady ? this.audio.delay : 0)) : 0, note: i.note, long: 0 };
      this.taken.push(n);
      this.down.set(i.note, n);
      const el = document.getElementById('own-count');
      if (el) el.textContent = `${this.taken.length} ${this.taken.length === 1 ? 'note' : 'notes'}`;
    } else {
      const n = this.down.get(i.note);
      if (n) n.long = now - this.t0 - n.ms;
      this.down.delete(i.note);
    }
    // Two silent bars, and it is over.
    clearTimeout(this.silence);
    if (this.stage === 'listening' && !this.down.size) this.silence = setTimeout(() => this.done(), Math.max(4000, (60000 / this.bpm) * this.meter * 2));
  }
  private done(): void {
    const now = performance.now();
    for (const n of this.down.values()) n.long = now - this.t0 - n.ms;
    this.down.clear();
    this.quiet();
    this.stage = 'choose';
    this.problem = this.taken.length < 4 ? 'That was very short. A tune needs four notes at least.' : '';
    if (this.problem) {
      this.taken = [];
      this.file = null;
    } else {
      if (!this.steady) this.bpm = guessBpm(this.taken);
      this.count = 1;
      this.easy = false;
      this.name = 'What you just played';
      this.title = 'My tune';
      this.retidy(true);
    }
    this.draw();
  }
  private retidy(fresh = false): void {
    this.file = tidy(this.taken, this.bpm * this.count, { steady: this.steady, starts: this.starts, meter: this.meter });
    this.part = 0;
    this.from = 1;
    const end = this.file.parts[0]!.notes.at(-1)!.start;
    if (fresh) this.bars = [4, 8, 12, 16].find((n) => n * this.meter > end) ?? 16;
  }
  close(song: OwnSong | null = null): void {
    this.stage = 'choose';
    this.quiet();
    this.finish?.(song);
    this.finish = null;
  }

  private song(): Pick<OwnSong, 'bpm' | 'meter' | 'phrases'> {
    return toPhrases(this.file!, this.file!.parts[this.part]!, this.from, this.bars, this.easy);
  }
  private async change(t: EventTarget | null): Promise<void> {
    if (!this.finish || !(t instanceof HTMLInputElement || t instanceof HTMLSelectElement)) return;
    this.quiet();
    if (t.id === 'own-file' && t instanceof HTMLInputElement) {
      const f = t.files?.[0];
      if (!f) return;
      try {
        if (f.size > 4e6) throw new Error('This file is too large to be a MIDI file.');
        this.file = readMidiFile(new Uint8Array(await f.arrayBuffer()));
        this.problem = '';
        this.taken = [];
        this.beat = this.file.meter === 3 ? 'waltz' : 'pop';
        this.name = f.name;
        this.title = f.name.replace(/\.(midi?|kar)$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 60);
        this.choosePart(this.guess());
      } catch (e) {
        this.file = null;
        this.problem = e instanceof Error && !(e instanceof RangeError) ? e.message : 'This file is damaged.';
      }
    } else if (t.id === 'own-part') this.choosePart(Number(t.value));
    else if (t.id === 'own-from') this.from = Math.max(1, Math.round(Number(t.value)) || 1);
    else if (t.id === 'own-bars') this.bars = Number(t.value);
    else if (t.id === 'own-easy') this.easy = (t as HTMLInputElement).checked;
    else if (t.id === 'own-title') this.title = t.value.trim().slice(0, 60);
    else if (t.id === 'own-beat') this.beat = t.value as BeatId;
    else if (t.id === 'own-bpm') this.bpm = Math.round(Math.min(168, Math.max(50, Number(t.value) || 90)));
    else if (t.id === 'own-steady') this.steady = (t as HTMLInputElement).checked;
    else if (t.id === 'own-meter') {
      this.meter = Number(t.value);
      this.starts = Math.min(this.starts, this.meter);
    } else if (t.id === 'own-starts') this.starts = Number(t.value);
    else if (t.id === 'own-counting') this.count = Number(t.value);
    if (['own-meter', 'own-starts', 'own-counting'].includes(t.id) && this.stage === 'choose' && this.taken.length) this.retidy();
    const id = t.id;
    this.draw();
    document.getElementById(id)?.focus({ preventScroll: true });
  }
  private choosePart(n: number): void {
    this.part = n;
    this.from = firstBar(this.file!.parts[n]!, this.file!.meter);
  }
  /** The tune is usually called so. Otherwise it is a part with one note at a time, not too low. */
  private guess(): number {
    const worth = this.file!.parts.map(({ name, notes }) => {
      const starts = new Set(notes.map((n) => Math.round(n.start * 8))).size;
      const mean = notes.reduce((a, n) => a + n.note, 0) / notes.length;
      return (/melod|vocal|voice|lead|sing/i.test(name) ? 3 : 0) + starts / notes.length + (mean > 58 && mean < 86 ? 1 : 0) + Math.min(1, starts / 60) - (/bass|drum|pad|string/i.test(name) ? 1 : 0);
    });
    return worth.indexOf(Math.max(...worth));
  }
  private preview(): void {
    this.quiet();
    const { bpm, meter, phrases } = this.song();
    let at = 150;
    this.band.start(this.audio.ctx.currentTime + 0.15, 60 / bpm, { from: 0, beats: phrases.flat().reduce((a, [, b]) => a + b, 0), meter, beat: this.beat, layers: 3, along: 'none', chords: [] });
    for (const [note, beats] of phrases.flat()) {
      const ms = (beats * 60000) / bpm;
      if (note) this.timer.push(setTimeout(() => this.audio.noteOn(note, 74), at), setTimeout(() => this.audio.noteOff(note), at + ms * 0.93));
      at += ms;
    }
    this.audio.duck(0, 0.1);
    this.timer.push(setTimeout(() => this.audio.duck(1, 1), at));
  }
  private quiet(): void {
    this.band.stop();
    clearTimeout(this.silence);
    if (!this.timer.length) {
      if (this.stage === 'choose') this.audio.duck(1, 1);
      return;
    }
    this.timer.forEach(clearTimeout);
    this.timer = [];
    this.audio.allOff();
    this.audio.duck(1, 1);
  }
  private save(): void {
    const s = this.song();
    if (s.phrases.length) this.close({ id: `own-${Date.now().toString(36)}`, title: this.title || 'My song', ...s, beat: this.beat });
  }

  private draw(): void {
    const { file } = this;
    const pick = (id: string, name: string, list: readonly (readonly [string | number, string])[], now: string | number) =>
      `<label class="tick"><span>${name}</span><select id="${id}">${list.map(([v, t]) => `<option value="${v}" ${v === now ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    const beat = pick('own-beat', 'Drums', BEAT_IDS.map((b) => [b, STYLES[b].name] as const), this.beat);
    const time = pick('own-meter', 'Beats in a bar', [[4, '4, most songs'], [3, '3, like a waltz'], [2, '2']], this.meter)
      + pick('own-starts', 'It begins on beat', Array.from({ length: this.meter }, (_, i) => [i + 1, String(i + 1)] as const), this.starts);
    if (this.stage !== 'choose') {
      const on = this.stage === 'listening';
      this.root.innerHTML = `<div class="card"><div class="row between"><h1>Play it to the game</h1>${on ? '' : '<button data-own="back">Back <kbd>Esc</kbd></button>'}</div>
        <p>${on ? 'I am listening. Play the tune, one note at a time. When you stop for a while, I will write it down.' : `Think of any tune you love, and play it with one hand. ${this.steady ? 'The drums begin with your first note.' : 'Take the speed you like, and keep it even.'} Small wobbles are tidied up afterwards.`}</p>
        ${on ? `<div class="row"><b id="own-count" aria-live="off">${this.taken.length} notes</b><button class="main" data-own="done">That was it <kbd>Enter</kbd></button></div>`
    : `<div class="columns"><section><label class="tick"><span>Play to a beat<br><small>Best when the tune is new to your fingers</small></span><input type="checkbox" id="own-steady" ${this.steady ? 'checked' : ''}></label>
        ${this.steady ? `<label class="tick"><span>Beats a minute</span><input type="number" id="own-bpm" min="50" max="168" value="${this.bpm}"></label><button data-own="tap">Tap the speed</button>` : ''}</section><section>${this.steady ? beat : ''}${time}</section></div>
        <p class="hint">Ready when you are. Play the first note.</p>`}</div>`;
      return;
    }
    const song = file && this.song();
    const played = this.taken.length > 0;
    this.root.innerHTML = `<div class="card"><div class="row between"><h1>Bring your own song</h1><button data-own="cancel">Back <kbd>Esc</kbd></button></div>
      <p>${file ? '' : 'Any song you love, in two ways: play the tune to the game once, or open a MIDI file (.mid). '}The game writes it down and teaches it like every other piece, with drums and a show at the end. It stays on this computer.</p>
      <div class="row"><button class="${file ? '' : 'main'}" data-own="teach">${played ? 'Play it again' : 'Play it to the game'}</button><label class="file"><span>${file && !played ? 'Choose another file' : 'Choose a MIDI file'}</span><input type="file" id="own-file" accept=".mid,.midi,.kar,audio/midi"></label><span>${file ? esc(this.name) : ''}</span></div>
      ${this.problem ? `<p class="hint" role="alert">${esc(this.problem)}</p>` : ''}
      ${file && song ? `<div class="columns"><section>
        <label class="tick"><span>Name</span><input type="text" id="own-title" maxlength="60" value="${esc(this.title)}"></label>
        ${played ? time : pick('own-part', 'Who has the tune?', file.parts.map((p, i) => [i, `${p.name.slice(0, 32)} (${p.notes.length} notes)`] as const), this.part)}${beat}</section><section>
        ${played ? pick('own-counting', 'How the notes are counted', [[1, 'As played'], [2, 'Twice as long'], [0.5, 'Half as long']], this.count) : `<label class="tick"><span>Start at bar</span><input type="number" id="own-from" min="1" max="999" value="${this.from}"></label>`}
        ${pick('own-bars', 'How long', [4, 8, 12, 16].map((n) => [n, `${n} bars`] as const), this.bars)}
        <label class="tick"><span>Move it to easy keys<br><small>Mostly white keys</small></span><input type="checkbox" id="own-easy" ${this.easy ? 'checked' : ''}></label></section></div>
        ${song.phrases.length ? `<div class="own-staff">${drawStaff(ownSteps(song.phrases[0]!), -1, 'The first phrase', { meter: song.meter })}</div>
        <p>${song.phrases.length} ${song.phrases.length === 1 ? 'phrase' : 'phrases'}, ${song.bpm} beats a minute. ${played ? 'Not quite right? Change how it is counted, or play it again.' : 'Not the tune you know? Try another part, or another bar.'}</p>` : '<p class="hint">This part is silent here. Try another bar or another part.</p>'}
        <div class="row"><button data-own="hear" ${song.phrases.length ? '' : 'disabled'}>Hear it</button><button class="main" data-own="save" ${song.phrases.length ? '' : 'disabled'}>Add to my songbook</button></div>` : ''}</div>`;
  }
}
