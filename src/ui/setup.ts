import type { AudioEngine } from '../audio/engine';
import { PIANOS, type PianoId } from '../content/sound';
import type { Save } from '../core/save';
import { calibrateTouch } from '../core/touch';
import type { InputMapper, KnobMode } from '../midi/mapper';
import { PROFILES, profileById, type ControlId, type Feature } from '../midi/profiles';
import type { MidiState } from '../midi/sources';
import { esc } from './html';

const FEATURE_TEXT: Record<Feature, [string, string]> = {
  pads: ['Pads', 'Off: walk with the arrow keys or the mouse'],
  faders: ['Faders and knobs', 'Off: the mix stays as it is'],
  sustain: ['Sustain pedal', 'Off: pedal steps are skipped'],
  pressure: ['Key pressure', 'Off: tension is not judged'],
  buttons: ['Transport buttons', 'Off: use the buttons on screen'],
  expression: ['Expression pedal', 'Off: use the volume on your speakers'],
};
const TEACHABLE: [ControlId, string][] = [
  ['pad:2', 'Walk up'], ['pad:5', 'Walk left'], ['pad:6', 'Walk down'], ['pad:7', 'Walk right'], ['pad:8', 'Talk or open'],
  ['action:play', 'Hear the phrase, or talk'], ['action:loop', 'Start the phrase again'], ['action:metronome', 'Another beat'],
  ['action:tap', 'Tap the tempo'], ['action:stop', 'Leave, or open the menu'], ['fader:1', 'Piano level'], ['fader:2', 'Music level'],
  ['fader:3', 'Level of voices and answers'], ['fader:4', 'Beat level'], ['fader:9', 'Overall level'], ['knob:1', 'Brightness'],
  ['sustain', 'Sustain pedal'], ['expression', 'Expression pedal'], ['light', 'Lantern light'],
];
const KNOB_TEXT: Record<KnobMode, string> = { absolute: 'Absolute (default)', relative64: 'Relative, centre 64', twos: "Relative, two's complement", relative16: 'Relative, centre 16' };

/** The instrument page: which controller, what it has, how it feels, and what each control does. */
export class Setup {
  heard = 'Nothing yet';
  ports: string[] = [];
  midi: MidiState | 'waiting' = 'waiting';
  private measuring: { soft: number[]; loud: number[] } | null = null;
  private note = '';
  private teaching: ControlId | null = null;

  constructor(private save: Save, private mapper: InputMapper, private audio: AudioEngine, private store: () => void, private redraw: () => void) {}

  get listening(): boolean {
    return this.measuring !== null;
  }
  /** A short phrase, so the voice can be judged by ear. */
  private preview(): void {
    this.previewing.forEach(clearTimeout);
    this.audio.allOff();
    this.previewing = ([[0, 48, 60, 1700], [0, 64, 62, 420], [430, 67, 68, 420], [860, 72, 78, 420], [1290, 71, 66, 200], [1500, 67, 60, 1300], [1500, 55, 52, 1300], [1500, 76, 74, 1300]] as const).flatMap(([at, note, strength, long]) => [
      setTimeout(() => this.audio.noteOn(note, strength), at), setTimeout(() => this.audio.noteOff(note), at + long)]);
  }
  private previewing: ReturnType<typeof setTimeout>[] = [];
  useProfile(id: string): void {
    const p = profileById(id);
    this.save.profileId = p.id;
    this.save.features = { ...p.features };
    this.mapper.profile = p;
    this.mapper.features = this.save.features;
    this.store();
  }
  close(): void {
    this.measuring = null;
    this.teaching = null;
    this.mapper.cancelLearn();
  }
  measure(velocity: number): void {
    const m = this.measuring;
    if (!m) return;
    (m.soft.length < 5 ? m.soft : m.loud).push(velocity);
    if (m.loud.length === 5) {
      const range = calibrateTouch(m.soft, m.loud);
      this.measuring = null;
      if (range) {
        this.save.touch = range;
        this.store();
        this.note = 'Learned. The game now knows your soft and your loud.';
      } else this.note = 'Those two sounded alike. Try again with a bigger difference.';
    }
    this.redraw();
  }
  /** Handles a click on the page. Returns false when it was not for this page. */
  click(d: DOMStringMap): boolean {
    if (d.profile) this.useProfile(d.profile);
    else if (d.piano) {
      this.save.sound.piano = d.piano as PianoId;
      this.audio.apply(this.save.sound);
      this.preview();
    }
    else if (d.do === 'measure') this.measuring = { soft: [], loud: [] };
    else if (d.do === 'forget') {
      for (const k of Object.keys(this.save.learned)) delete this.save.learned[k];
      this.store();
    } else if (d.do === 'teach') {
      if (this.teaching) {
        this.teaching = null;
        this.mapper.cancelLearn();
      } else {
        this.teaching = document.querySelector<HTMLSelectElement>('#job')!.value as ControlId;
        this.mapper.learn(this.teaching, () => {
          this.teaching = null;
          this.store();
          this.redraw();
        });
      }
    } else return false;
    return true;
  }
  change(t: EventTarget | null): void {
    if (t instanceof HTMLInputElement && t.dataset.sound) {
      this.save.sound[t.dataset.sound as 'room' | 'music' | 'nature'] = Number(t.value);
      this.audio.apply(this.save.sound);
    } else if (t instanceof HTMLInputElement && t.dataset.feature) this.save.features[t.dataset.feature as Feature] = t.checked;
    else if (t instanceof HTMLSelectElement && t.id === 'knobs') this.save.knobMode = this.mapper.knobMode = t.value as KnobMode;
    else return;
    this.store();
  }

  midiText(): string {
    return this.midi === 'unsupported' ? 'This browser cannot reach MIDI devices. Use Chrome or Edge on a computer.'
      : this.midi === 'blocked' ? (window.top === window ? 'MIDI is blocked here. Allow it for this page in the browser, then reload.' : 'This preview cannot reach a MIDI keyboard. Run the game on your computer for that.')
        : this.midi === 'waiting' ? 'Your browser may ask to allow MIDI devices.'
          : this.ports.length ? `Connected: ${esc(this.ports.join(', '))}.` : 'No MIDI device found yet. Plug one in at any time.';
  }
  private touchText(): string {
    const m = this.measuring;
    if (!m) return this.note || 'Every keyboard feels different. Play for a moment so the game knows yours.';
    return m.soft.length < 5 ? `Play softly: ${m.soft.length} of 5` : `Now play loudly: ${m.loud.length} of 5`;
  }
  soundHtml(): string {
    const { sound } = this.save;
    const slider = (id: 'room' | 'music' | 'nature', name: string, low: string, high: string) => `<label class="tick"><span>${name}<br><small>${low} to ${high}</small></span><input type="range" min="0" max="1" step="0.05" data-sound="${id}" value="${sound[id]}"></label>`;
    return `<p>How should your piano sound? Pick one to hear it, or simply play while this page is open.</p>
    <div class="grid">${Object.entries(PIANOS).map(([id, p]) => `<button class="choice" data-piano="${id}" aria-pressed="${id === sound.piano}"><span>${p.name}</span><small>${p.text}</small></button>`).join('')}</div>
    <div class="columns"><section class="stack"><h3>Around it</h3>${slider('room', 'Room', 'small and close', 'a great hall')}${slider('music', 'Background music', 'silent', 'full')}${slider('nature', 'Wind and rain', 'silent', 'full')}</section></div>`;
  }
  html(): string {
    const { save, teaching } = this;
    return `<p>Everything can be played on any of these. Extra controls add comfort, never locks. ${this.midiText()}</p>
    <div class="grid">${PROFILES.map((p) => `<button class="choice" data-profile="${p.id}" aria-pressed="${p.id === save.profileId}"><span>${p.name}</span><small>${p.detail}</small></button>`).join('')}</div>
    <div class="columns"><section class="stack"><h3>What it has</h3><div>${Object.entries(FEATURE_TEXT).map(([f, [n, d]]) => `<label class="tick"><span>${n}<br><small>${d}</small></span><input type="checkbox" data-feature="${f}" ${save.features[f as Feature] ? 'checked' : ''}></label>`).join('')}</div></section>
    <section class="stack"><h3>Your touch</h3><p>${this.touchText()}</p><div class="row"><button data-do="measure">${this.measuring ? 'Start again' : 'Learn my touch'}</button></div>
    <h3>Teach a control</h3><p>${teaching ? 'Now press or move the control you want.' : 'Pick a job, then touch any button, pad, knob, fader or key.'}</p>
    <div class="row"><select id="job" aria-label="Job to teach">${TEACHABLE.map(([id, n]) => `<option value="${id}" ${id === teaching ? 'selected' : ''}>${n}${Object.values(save.learned).includes(id) ? ' (taught)' : ''}</option>`).join('')}</select><button data-do="teach">${teaching ? 'Cancel' : 'Teach'}</button><button data-do="forget">Forget all taught</button></div>
    <label class="tick"><span>Knobs send</span><select id="knobs">${Object.entries(KNOB_TEXT).map(([k, n]) => `<option value="${k}" ${k === save.knobMode ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <p>Last control heard: <span id="heard">${esc(this.heard)}</span></p></section></div>`;
  }
}
