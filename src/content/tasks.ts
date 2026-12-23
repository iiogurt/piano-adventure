import type { MoveId } from '../core/battle';
import type { Step } from '../core/phrase';
import type { Skill, SkillLevels } from '../core/skills';
import type { Touch } from '../core/touch';

/** One thing to play. `read` shows notation, `ear` hides it, `breathe` is a single long note. */
export interface Task {
  title: string;
  kind: 'read' | 'ear' | 'breathe';
  goal: string;
  bpm: number;
  skills: Skill[];
  phrases: Step[][];
  opening?: string;
}

const NOTE: Record<string, number> = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };
/** Writes a melody as "E3 F4 D2:2": note, finger, and beats when not 1. */
export function tune(text: string, touch?: Touch): Step[] {
  return text.split(' ').map((t) => {
    const m = /^([A-G])(\d)(?::([\d.]+))?$/.exec(t);
    if (!m) throw new Error(`Bad note in tune: ${t}`);
    return { notes: [NOTE[m[1]!]!], fingers: m[2]!, beats: Number(m[3] ?? 1), ...(touch && { touch }) };
  });
}
const chord = (names: string, fingers = '1 3 5'): Step => ({ notes: [...names].map((n) => NOTE[n]!), fingers, beats: 4, pedal: true });

export const ODE = ['E3 E3 F4 G5 G5 F4 E3 D2', 'C1 C1 D2 E3 E3:1.5 D2:0.5 D2:2', 'E3 E3 F4 G5 G5 F4 E3 D2', 'C1 C1 D2 E3 D2:1.5 C1:0.5 C1:2'];
const CLAIR = ['C1 C1 C1 D2 E3:2 D2:2', 'C1 E3 D2 D2 C1:4'];
const SAINTS = ['C1 E3 F4 G5 C1 E3 F4 G5', 'C1 E3 F4 G5 E3:2 C1:2', 'E3:2 D2:2 E3 E3 D2 C1', 'E3 G5 G5 F4 E3:2 F4:2'];

const task = (t: Partial<Task> & Pick<Task, 'title' | 'goal' | 'phrases'>): Task => ({ kind: 'read', bpm: 66, skills: ['Reading'], ...t });

/** Pieces that can be played at any piano. `needs` is a story flag or a bought sheet. */
export const SONGBOOK: { id: string; needs?: string; task: Task }[] = [
  { id: 'steps', task: task({ title: 'First steps', goal: 'Five neighbours, up and down.', phrases: [tune('C1 D2 E3 F4 G5:2 G5:2'), tune('G5 F4 E3 D2 C1:4')] }) },
  { id: 'tide', task: task({ title: 'Four chords', goal: 'Play the chord, then lift the pedal and press it again.', bpm: 60, skills: ['Harmony', 'Ease'], phrases: [[chord('CEG'), chord('CFA'), chord('DGB'), chord('CEG')]] }) },
  { id: 'quiet', needs: 'lanterns', task: task({ title: 'A quiet step', goal: 'As soft as you can.', bpm: 60, skills: ['Touch', 'Reading'], phrases: [tune('F4 F4 G5 F4 E3 D2 C1:2', 'soft'), tune('E3 E3 F4 E3 D2 E3 C1:2', 'soft')] }) },
  { id: 'clair', needs: 'clair', task: task({ title: 'Au clair de la lune, French song', goal: 'Smooth, like moonlight.', phrases: [...CLAIR, ...CLAIR].map((p) => tune(p)) }) },
  { id: 'saints', needs: 'saints', task: task({ title: 'When the Saints, American song', goal: 'Let it swing.', bpm: 88, skills: ['Pulse', 'Reading'], phrases: SAINTS.map((p) => tune(p)) }) },
  { id: 'ode', needs: 'awake', task: task({ title: 'Ode to Joy, Beethoven', goal: 'Four phrases, your own tempo.', bpm: 72, skills: ['Pulse', 'Reading'], phrases: ODE.map((p) => tune(p)) }) },
];

export const QUEST_TASKS = {
  mill: task({
    title: 'The mill song', goal: 'Give the wheel an even beat. Slow is welcome.', skills: ['Pulse', 'Reading'], bpm: 60,
    opening: 'The wheel follows you, not the other way round. Pick a tempo you could keep all day.',
    phrases: [tune('C1 C1 C1 C1 G5 G5 G5 G5'), tune('C1 G5 C1 G5 E3 E3 C1:2'), tune('G5 E3 C1 E3 G5 G5 C1:2')],
  }),
  lanterns: task({
    title: 'A quiet step', goal: 'Play softly. Loud notes blow the lanterns out.', skills: ['Touch', 'Reading'], bpm: 60,
    opening: 'Lean into the keys slowly, as if they were asleep too.',
    phrases: [tune('F4 F4 G5 F4 E3 D2 C1:2', 'soft'), tune('E3 E3 F4 E3 D2 E3 C1:2', 'soft')],
  }),
  bird: task({
    title: "The bird's song", kind: 'ear', goal: 'No notes to read. Listen, then answer.', skills: ['Ear'],
    opening: 'I will sing it first. Press Hear it as often as you like.',
    phrases: [tune('G5 E3 G5:2'), tune('C1 E3 G5:2'), tune('G5 F4 E3 C1')],
  }),
  flower1: task({ title: 'A silent flower', goal: 'Three notes, and it may open.', phrases: [tune('C1 E3 G5:2')] }),
  flower2: task({ title: 'A silent flower', kind: 'ear', goal: 'It hums to you. Hum back.', phrases: [tune('E3 D2 C1:2')], skills: ['Ear'] }),
  flower3: task({ title: 'A silent flower', goal: 'Three soft notes.', phrases: [tune('G5 E3 C1:2', 'soft')], skills: ['Touch'] }),
} satisfies Record<string, Task>;
export type QuestTaskId = keyof typeof QUEST_TASKS;

const MELODY = ['E3 D2 C1 D2 E3 E3 E3:2', 'C1 D2 E3 F4 G5:2 G5:2', 'G5 E3 E3:2 F4 D2 D2:2', 'C1 E3 G5 E3 F4 D2 C1:2', 'E3 F4 G5 E3 D2 F4 E3:2', 'G5 F4 E3 F4 G5 C1 G5:2'];
const STEADY = ['C1 C1 G5 G5 C1 C1 G5 G5', 'G5:2 E3 E3 G5:2 E3 E3', 'C1 D2 E3:2 C1 D2 E3:2', 'C1 G5 E3 G5 C1 G5 E3:2'];
const HUSH = ['G5 F4 E3 D2 C1:4', 'E3 D2 E3 F4 E3:4', 'C1 E3 D2 C1:2 G5:3'];
const EAR_EASY = ['C1 E3 G5:2', 'G5 E3 C1:2', 'E3 F4 G5:2', 'C1 D2 E3:2', 'G5 G5 C1:2'];
const EAR_MORE = ['C1 D2 E3 C1', 'G5 F4 E3 D2', 'E3 G5 E3 C1', 'C1 G5 F4 E3'];
const CHORDS = [['CEG', 'DGB'], ['CEG', 'CFA'], ['CFA', 'CEG'], ['DGB', 'CEG']];

/** A fresh, short phrase for each turn of an encounter. Longer ones come once a skill has grown. */
export function battleTask(move: MoveId, turn: number, skills: SkillLevels, songs: { clair: boolean; saints: boolean }): Task {
  const pick = <T>(list: T[]): T => list[turn % list.length]!;
  switch (move) {
    case 'melody':
      return task({ title: 'Melody', goal: 'Read it at your own pace.', phrases: [tune(pick([...MELODY.slice(0, skills.Reading > 0.25 ? 6 : 4), ...(songs.clair ? CLAIR : []), ...(songs.saints ? SAINTS.slice(0, 2) : [])]))] });
    case 'steady':
      return task({ title: 'Steady beat', goal: 'Even matters. Fast does not.', skills: ['Pulse'], phrases: [tune(pick(STEADY.slice(0, skills.Pulse > 0.25 ? 4 : 2)))] });
    case 'hush':
      return task({ title: 'Soft touch', goal: 'As quietly as you can.', skills: ['Touch'], phrases: [tune(pick(HUSH), 'soft')] });
    case 'listen':
      return task({ title: 'Listen', kind: 'ear', goal: 'No notes to read. Listen, then answer.', skills: ['Ear'], phrases: [tune(pick(skills.Ear > 0.3 ? EAR_MORE : EAR_EASY))] });
    case 'chord':
      return task({ title: 'Chord', goal: 'Three fingers together, then a fresh pedal.', skills: ['Harmony'], phrases: [pick(CHORDS).map((c) => chord(c))] });
    case 'breathe':
      return task({ title: 'Breathe', kind: 'breathe', goal: 'Press one key gently. Hold it while you breathe out.', skills: ['Ease'], phrases: [tune('G5:4')] });
  }
}
