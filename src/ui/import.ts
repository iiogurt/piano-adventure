import type { AudioEngine } from '../audio/engine';
import { firstBar, ownSteps, readMidiFile, toPhrases, type MidiFile, type OwnSong } from '../core/smf';
import { drawStaff } from './notation';
import { esc } from './html';

/** Lets the player bring a MIDI file. It is read here and stays in this browser. */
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

  constructor(private root: HTMLElement, private audio: AudioEngine) {
    root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.own;
      if (!this.finish || !act) return;
      if (act === 'cancel') this.close(null);
      if (act === 'hear') this.preview();
      if (act === 'save') this.save();
    });
    root.addEventListener('change', (e) => void this.change(e.target));
  }
  get active(): boolean {
    return this.finish !== null;
  }
  open(): Promise<OwnSong | null> {
    this.file = null;
    this.problem = '';
    this.draw();
    this.root.hidden = false;
    return new Promise((r) => (this.finish = r));
  }
  close(song: OwnSong | null = null): void {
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
    const { bpm, phrases } = this.song();
    let at = 150;
    for (const [note, beats] of phrases.flat()) {
      const ms = (beats * 60000) / bpm;
      if (note) this.timer.push(setTimeout(() => this.audio.noteOn(note, 74), at), setTimeout(() => this.audio.noteOff(note), at + ms * 0.93));
      at += ms;
    }
    this.audio.duck(0, 0.1);
    this.timer.push(setTimeout(() => this.audio.duck(1, 1), at));
  }
  private quiet(): void {
    if (!this.timer.length) return;
    this.timer.forEach(clearTimeout);
    this.timer = [];
    this.audio.allOff();
    this.audio.duck(1, 1);
  }
  private save(): void {
    const s = this.song();
    if (s.phrases.length) this.close({ id: `own-${Date.now().toString(36)}`, title: this.title || 'My song', ...s });
  }

  private draw(): void {
    const { file } = this;
    const song = file && this.song();
    this.root.innerHTML = `<div class="card"><div class="row between"><h1>Bring your own song</h1><button data-own="cancel">Back <kbd>Esc</kbd></button></div>
      <p>Choose a MIDI file (.mid) of any song you love. The game takes the tune, writes it for a beginner, and teaches it like every other piece. The file stays on this computer.</p>
      <div class="row"><label class="file"><span>${file ? 'Choose another file' : 'Choose a MIDI file'}</span><input type="file" id="own-file" accept=".mid,.midi,.kar,audio/midi"></label><span>${file ? esc(this.name) : ''}</span></div>
      ${this.problem ? `<p class="hint" role="alert">${esc(this.problem)}</p>` : ''}
      ${file && song ? `<div class="columns"><section>
        <label class="tick"><span>Name</span><input type="text" id="own-title" maxlength="60" value="${esc(this.title)}"></label>
        <label class="tick"><span>Who has the tune?</span><select id="own-part">${file.parts.map((p, i) => `<option value="${i}" ${i === this.part ? 'selected' : ''}>${esc(p.name.slice(0, 32))} (${p.notes.length} notes)</option>`).join('')}</select></label></section><section>
        <label class="tick"><span>Start at bar</span><input type="number" id="own-from" min="1" max="999" value="${this.from}"></label>
        <label class="tick"><span>How long</span><select id="own-bars">${[4, 8, 12, 16].map((n) => `<option value="${n}" ${n === this.bars ? 'selected' : ''}>${n} bars</option>`).join('')}</select></label>
        <label class="tick"><span>Move it to easy keys<br><small>Mostly white keys</small></span><input type="checkbox" id="own-easy" ${this.easy ? 'checked' : ''}></label></section></div>
        ${song.phrases.length ? `<div class="own-staff">${drawStaff(ownSteps(song.phrases[0]!), -1, 'The first phrase', { meter: song.meter })}</div>
        <p>${song.phrases.length} ${song.phrases.length === 1 ? 'phrase' : 'phrases'}, ${song.bpm} beats a minute. Not the tune you know? Try another part, or another bar.</p>` : '<p class="hint">This part is silent here. Try another bar or another part.</p>'}
        <div class="row"><button data-own="hear" ${song.phrases.length ? '' : 'disabled'}>Hear it</button><button class="main" data-own="save" ${song.phrases.length ? '' : 'disabled'}>Add to my songbook</button></div>` : ''}</div>`;
  }
}
