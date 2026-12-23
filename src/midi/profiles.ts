/** What a controller has, and which MIDI message each control sends. */
export const ACTIONS = ['play', 'stop', 'loop', 'metronome', 'tap'] as const;
export type Action = (typeof ACTIONS)[number];

export type ControlId =
  | `action:${Action}`
  | `pad:${number}`
  | `fader:${number}`
  | `knob:${number}`
  | 'sustain'
  | 'expression'
  | 'light';

export const FEATURES = ['pads', 'faders', 'sustain', 'pressure', 'buttons', 'expression'] as const;
export type Feature = (typeof FEATURES)[number];

/** Binding key: `cc:<number>` on any channel, or `note:<0-based channel>:<note>`. */
export type Bindings = Record<string, ControlId>;

export interface Profile {
  id: string;
  name: string;
  detail: string;
  low: number;
  high: number;
  features: Record<Feature, boolean>;
  bindings: Bindings;
  /** Matches MIDI port names, to preselect a profile. */
  match?: RegExp;
}

const PEDALS_AND_WHEEL: Bindings = { 'cc:64': 'sustain', 'cc:11': 'expression', 'cc:1': 'light' };

function ccRow(kind: 'fader' | 'knob', numbers: number[]): Bindings {
  return Object.fromEntries(numbers.map((cc, i) => [`cc:${cc}`, `${kind}:${i + 1}` as ControlId]));
}

/**
 * Defaults from the KeyLab 88 mk3 manual 1.0.0: pads in section 2.10,
 * knobs in 5.4.10.4 and faders in 5.4.11.3 (User program).
 */
const KEYLAB_PAD_NOTES = [44, 45, 46, 47, 40, 41, 42, 43, 36, 37, 38, 39];
const KEYLAB: Bindings = {
  ...PEDALS_AND_WHEEL,
  ...ccRow('knob', [74, 71, 76, 77, 93, 18, 19, 16, 17]),
  ...ccRow('fader', [73, 75, 79, 72, 80, 81, 82, 83, 85]),
  ...Object.fromEntries(KEYLAB_PAD_NOTES.map((n, i) => [`note:9:${n}`, `pad:${i + 1}` as ControlId])),
};

/** Many pad controllers send notes 36 to 51 on channel 10. Others can be taught in the menu. */
const COMMON_PADS: Bindings = Object.fromEntries(
  Array.from({ length: 16 }, (_, i) => [`note:9:${36 + i}`, `pad:${i + 1}` as ControlId]),
);

const all = (on: Partial<Record<Feature, boolean>>): Record<Feature, boolean> => ({
  pads: false, faders: false, sustain: false, pressure: false, buttons: false, expression: false, ...on,
});

export const PROFILES: Profile[] = [
  {
    id: 'keylab88mk3', name: 'Arturia KeyLab 88 mk3', detail: 'Keys, pads, faders, knobs, buttons', low: 21, high: 108,
    features: all({ pads: true, faders: true, sustain: true, pressure: true, buttons: true }),
    bindings: KEYLAB, match: /key ?lab.*88|^kl.*88/i,
  },
  {
    id: 'pads61', name: '61 keys with pads', detail: 'Pads, plus knobs or faders you teach', low: 36, high: 96,
    features: all({ pads: true, faders: true, sustain: true }), bindings: { ...PEDALS_AND_WHEEL, ...COMMON_PADS },
  },
  {
    id: 'keys49', name: '49 keys', detail: 'Keys and pedal', low: 36, high: 84,
    features: all({ sustain: true }), bindings: PEDALS_AND_WHEEL,
  },
  {
    id: 'mini25', name: '25 mini keys', detail: 'Songs move to fit, any octave counts', low: 48, high: 72,
    features: all({ pads: true }), bindings: { ...PEDALS_AND_WHEEL, ...COMMON_PADS },
  },
  {
    id: 'piano', name: 'Digital piano', detail: 'Keys and pedal only', low: 21, high: 108,
    features: all({ sustain: true }), bindings: PEDALS_AND_WHEEL,
  },
  {
    id: 'computer', name: 'Computer keyboard', detail: 'A to ; for keys, space for pedal', low: 60, high: 76,
    features: all({ sustain: true }), bindings: PEDALS_AND_WHEEL,
  },
];

export const profileById = (id: string): Profile => PROFILES.find((p) => p.id === id) ?? PROFILES.at(-1)!;
export const detectProfile = (portName: string): Profile | undefined => PROFILES.find((p) => p.match?.test(portName));

/** Keyboards of 32 keys or fewer rely on octave buttons, so any octave is accepted. */
export const anyOctave = (p: Profile): boolean => p.high - p.low + 1 <= 32;
