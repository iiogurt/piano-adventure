import type { MidiEvent } from './parse';
import { ACTIONS, type Action, type Bindings, type ControlId, type Feature, type Profile } from './profiles';

/** What the game hears, whatever hardware it came from. Levels run from 0 to 1. */
export type GameInput =
  | { type: 'noteOn'; note: number; velocity: number }
  | { type: 'noteOff'; note: number }
  | { type: 'sustain'; down: boolean }
  | { type: 'pressure'; level: number }
  | { type: 'pad'; index: number; velocity: number }
  | { type: 'padOff'; index: number }
  | { type: 'fader'; index: number; level: number }
  | { type: 'knob'; index: number; level: number }
  | { type: 'expression'; level: number }
  | { type: 'light'; level: number }
  | { type: 'action'; action: Action };

export type KnobMode = 'absolute' | 'relative64' | 'twos' | 'relative16';

/** The four encoder codings in the KeyLab mk3 manual, section 5.4.10.2. */
export function knobDelta(mode: Exclude<KnobMode, 'absolute'>, value: number): number {
  if (mode === 'twos') return value < 64 ? value : value - 128;
  return value - (mode === 'relative64' ? 64 : 16);
}

/** Mackie Control button notes, which DAW ports send for transport buttons. */
const MCU_BUTTONS: Record<number, Action> = { 86: 'loop', 89: 'metronome', 93: 'stop', 94: 'play' };
export const isDawPort = (name: string): boolean => /\b(daw|mcu|hui|mackie)\b/i.test(name);

const featureOf = (id: ControlId): Feature | null => {
  if (id.startsWith('pad:')) return 'pads';
  if (id.startsWith('fader:') || id.startsWith('knob:')) return 'faders';
  if (id === 'sustain' || id === 'expression') return id;
  return null; // buttons and the wheel cost nothing when absent
};

export const bindingKey = (e: MidiEvent): string | null =>
  e.type === 'cc' ? `cc:${e.controller}` : e.type === 'noteOn' || e.type === 'noteOff' ? `note:${e.channel}:${e.note}` : null;

export class InputMapper {
  private knobs = new Map<number, number>();
  private latched = new Set<string>();
  private learning: ((key: string) => void) | null = null;

  constructor(
    public profile: Profile,
    public features: Record<Feature, boolean> = { ...profile.features },
    /** Bindings taught by the player. They win over the profile. */
    public learned: Bindings = {},
    public knobMode: KnobMode = 'absolute',
  ) {}

  /** The next control touched is assigned to `id`. */
  learn(id: ControlId, done: (key: string) => void): void {
    this.learning = (key) => {
      for (const k of Object.keys(this.learned)) if (this.learned[k] === id) delete this.learned[k];
      this.learned[key] = id;
      done(key);
    };
  }
  cancelLearn(): void {
    this.learning = null;
  }

  map(e: MidiEvent, portName = ''): GameInput | null {
    const key = bindingKey(e);
    if (this.learning && key && (e.type === 'noteOn' || (e.type === 'cc' && e.value > 0))) {
      const finish = this.learning;
      this.learning = null;
      this.latched.add(key); // the press that taught a button must not also fire it
      finish(key);
      return null;
    }
    const id = key ? this.learned[key] : undefined;
    if (!id && isDawPort(portName)) {
      // DAW ports carry buttons as notes. They must never sound as piano keys.
      const action = e.type === 'noteOn' ? MCU_BUTTONS[e.note] : undefined;
      return action && this.features.buttons ? { type: 'action', action } : null;
    }
    const control = id ?? (key ? this.profile.bindings[key] : undefined);
    if (control && key) {
      const feature = featureOf(control);
      if (feature && !this.features[feature]) return null;
      return this.fromControl(control, key, e);
    }
    // Pads play on the drum channel. A pad with an unknown number still talks and confirms, as pad 0.
    if (e.type === 'noteOn' && e.channel === 9 && this.features.pads) return { type: 'pad', index: 0, velocity: e.velocity };
    if (e.type === 'noteOff' && e.channel === 9 && this.features.pads) return { type: 'padOff', index: 0 };
    if (e.type === 'noteOn') return { type: 'noteOn', note: e.note, velocity: e.velocity };
    if (e.type === 'noteOff') return { type: 'noteOff', note: e.note };
    if (e.type === 'pressure' && this.features.pressure) return { type: 'pressure', level: e.value / 127 };
    return null;
  }

  private fromControl(id: ControlId, key: string, e: MidiEvent): GameInput | null {
    const value = e.type === 'cc' ? e.value : e.type === 'noteOn' ? e.velocity : 0;
    const level = value / 127;
    const [kind, arg = ''] = id.split(':');
    const index = Number(arg);
    // Buttons and pads act once when pressed, not again while a value is held or on release.
    const pressed = value > 0 && !this.latched.has(key);
    if (value > 0) this.latched.add(key);
    else this.latched.delete(key);
    switch (kind) {
      case 'sustain':
        return { type: 'sustain', down: value >= 64 };
      case 'expression':
        return { type: 'expression', level };
      case 'light':
        return { type: 'light', level };
      case 'fader':
        return { type: 'fader', index, level };
      case 'knob': {
        if (this.knobMode === 'absolute') return { type: 'knob', index, level };
        const next = Math.min(1, Math.max(0, (this.knobs.get(index) ?? 0.5) + knobDelta(this.knobMode, value) / 127));
        this.knobs.set(index, next);
        return { type: 'knob', index, level: next };
      }
      case 'pad':
        if (value === 0) return { type: 'padOff', index };
        return pressed ? { type: 'pad', index, velocity: value } : null;
      case 'action':
        return pressed && (ACTIONS as readonly string[]).includes(arg) ? { type: 'action', action: arg as Action } : null;
      default:
        return null;
    }
  }
}
