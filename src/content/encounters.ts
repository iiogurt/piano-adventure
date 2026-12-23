import type { Step } from '../core/phrase';
import type { Skill } from '../core/skills';
import type { Touch } from '../core/touch';

export interface Encounter {
  id: string;
  name: string;
  isle: string;
  goal: string;
  piece: string;
  bpm: number;
  skills: Skill[];
  look: 'a' | 'b' | 'c';
  progress: string;
  opening: string;
  ending: string;
  phrases: Step[][];
}

const NOTE: Record<string, number> = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };
/** Writes a melody as "E3 F4 D2:2": note, finger, and beats when not 1. */
function tune(text: string, touch?: Touch): Step[] {
  return text.split(' ').map((t) => {
    const m = /^([A-G])(\d)(?::([\d.]+))?$/.exec(t);
    if (!m) throw new Error(`Bad note in tune: ${t}`);
    return { notes: [NOTE[m[1]!]!], fingers: m[2]!, beats: Number(m[3] ?? 1), ...(touch && { touch }) };
  });
}
const chord = (names: string, fingers: string): Step => ({
  notes: [...names].map((n) => NOTE[n]!), fingers, beats: 4, pedal: true,
});

export const ENCOUNTERS: Encounter[] = [
  {
    id: 'bridge', name: 'The Sleeping Bridge', isle: 'Lantern Marsh', look: 'a', bpm: 60,
    goal: 'Cross softly. Loud notes wake the stones.', piece: 'A quiet step', skills: ['Touch', 'Reading'],
    progress: 'Stones crossed',
    opening: 'Shh. Lean into the keys slowly, as if they were asleep too.',
    ending: 'Not one stone stirred. I did not know you could be that quiet.',
    phrases: [tune('F4 F4 G5 F4 E3 D2 C1:2', 'soft'), tune('E3 E3 F4 E3 D2 E3 C1:2', 'soft')],
  },
  {
    id: 'later', name: 'The Later', isle: "Millwright's Reach", look: 'a', bpm: 72,
    goal: 'Wake it with four phrases, at any speed you like.', piece: 'Ode to Joy, Beethoven', skills: ['Pulse', 'Reading'],
    progress: 'Waking',
    opening: 'It always says tomorrow. Slow is fine. Just keep it even.',
    ending: 'Look, its eyes are open. You did it today.',
    phrases: [
      tune('E3 E3 F4 G5 G5 F4 E3 D2'), tune('C1 C1 D2 E3 E3:1.5 D2:0.5 D2:2'),
      tune('E3 E3 F4 G5 G5 F4 E3 D2'), tune('C1 C1 D2 E3 D2:1.5 C1:0.5 C1:2'),
    ],
  },
  {
    id: 'tide', name: 'Raise the Tide', isle: 'The Glass Tide', look: 'c', bpm: 60,
    goal: 'Play each chord, then let the pedal breathe: up, and down again.', piece: 'Four chords', skills: ['Harmony', 'Ease'],
    progress: 'Tide',
    opening: 'New chord first, pedal just after. That keeps the water clear.',
    ending: 'Hear that? No blur at all. The whole bay is ringing.',
    phrases: [[chord('CEG', '1 3 5'), chord('CFA', '1 3 5'), chord('DGB', '1 3 5'), chord('CEG', '1 3 5')]],
  },
];
