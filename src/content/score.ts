import type { Instrument } from '../audio/engine';

/** One bar: a chord as MIDI notes (bass first), and melody lines written "E5:1.5 r:1". */
export interface Bar { chord: number[]; lines?: Partial<Record<Instrument, string>> }
export interface Cue {
  bpm: number;
  bars: Bar[];
  /** What accompanies: rolling harp, a pulse for encounters, or almost nothing. */
  feel: 'harp' | 'pulse' | 'still';
}
const C = [48, 55, 60, 64, 67], Am = [45, 52, 57, 60, 64], Em = [40, 52, 55, 59, 64], F = [41, 53, 57, 60, 65];
const G = [43, 50, 55, 59, 62], Dm = [38, 53, 57, 62, 65], E7 = [40, 52, 56, 59, 62];

/** The village cue is "The Unplayed Song", the theme that every isle will dress differently. */
export const CUES = {
  village: {
    bpm: 76, feel: 'harp',
    bars: [
      { chord: C, lines: { violin: 'E5:1.5 G5:.5 A5:1 G5:1' } }, { chord: Am, lines: { violin: 'E5:2 D5:1 C5:1' } },
      { chord: Em, lines: { violin: 'D5:1.5 E5:.5 G5:1 E5:1' } }, { chord: G, lines: { violin: 'D5:3 r:1', flute: 'r:2 B4:1 D5:1' } },
      { chord: F, lines: { violin: 'E5:1.5 G5:.5 A5:1 C6:1', flute: 'C5:4' } }, { chord: Em, lines: { violin: 'B5:1 A5:1 G5:2', flute: 'B4:4' } },
      { chord: F, lines: { violin: 'A5:1 G5:1 E5:1 D5:1', flute: 'A4:4' } }, { chord: C, lines: { violin: 'C5:4', flute: 'r:1 G4:1 C5:1 E5:1' } },
    ],
  },
  bridge: {
    bpm: 58, feel: 'harp',
    bars: [
      { chord: F, lines: { flute: 'C5:2 E5:2' } }, { chord: C, lines: { flute: 'D5:1 C5:1 G4:2' } },
      { chord: Dm, lines: { flute: 'A4:2 C5:1 D5:1' } }, { chord: Am, lines: { flute: 'E5:4' } },
      { chord: F }, { chord: C, lines: { violin: 'G4:4' } }, { chord: G, lines: { violin: 'D5:4' } }, { chord: Am, lines: { violin: 'C5:4' } },
    ],
  },
  hollow: {
    bpm: 50, feel: 'still',
    bars: [
      { chord: Am }, { chord: F, lines: { flute: 'r:1 E4:1 G4:1 A4:1' } }, { chord: Em, lines: { flute: 'G4:4' } }, { chord: Am },
      { chord: Dm, lines: { violin: 'A4:4' } }, { chord: Am, lines: { violin: 'C5:4' } }, { chord: E7, lines: { violin: 'B4:4' } }, { chord: Am },
    ],
  },
  battle: {
    bpm: 100, feel: 'pulse',
    bars: [
      { chord: Am, lines: { violin: 'E5:1.5 D5:.5 C5:1 A4:1' } }, { chord: F, lines: { violin: 'C5:3 r:1' } },
      { chord: C, lines: { violin: 'E5:1.5 G5:.5 E5:1 C5:1' } }, { chord: G, lines: { violin: 'D5:3 r:1' } },
      { chord: Am, lines: { flute: 'A4:1 C5:1 E5:2' } }, { chord: Dm, lines: { flute: 'D5:1 F5:1 A5:2' } },
      { chord: E7, lines: { violin: 'B4:2 D5:2' } }, { chord: Am, lines: { violin: 'C5:2 A4:2' } },
    ],
  },
} satisfies Record<string, Cue>;
export type CueId = keyof typeof CUES;
