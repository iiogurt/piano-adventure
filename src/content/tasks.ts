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
/** Writes a melody as "E3 F4 D2:2": note, finger, and beats when not 1. A last "!" is loud and "?" is soft. */
export function tune(text: string, all?: Touch, join?: Step['join']): Step[] {
  return text.split(' ').map((t) => {
    const m = /^([A-G])(\d)(?::([\d.]+))?([!?])?$/.exec(t);
    if (!m) throw new Error(`Bad note in tune: ${t}`);
    const touch = m[4] === '!' ? 'loud' : m[4] === '?' ? 'soft' : all;
    return { notes: [NOTE[m[1]!]!], fingers: m[2]!, beats: Number(m[3] ?? 1), ...(touch && { touch }), ...(join && { join }) };
  });
}
const chord = (names: string, fingers = '1 3 5'): Step => ({ notes: [...names].map((n) => NOTE[n]!), fingers, beats: 4, pedal: true });

export const ODE = ['E3 E3 F4 G5 G5 F4 E3 D2', 'C1 C1 D2 E3 E3:1.5 D2:0.5 D2:2', 'E3 E3 F4 G5 G5 F4 E3 D2', 'C1 C1 D2 E3 D2:1.5 C1:0.5 C1:2'];
const CLAIR = ['C1 C1 C1 D2 E3:2 D2:2', 'C1 E3 D2 D2 C1:4'];
/** The song of the marsh: said out loud, then answered softly. */
export const MOONLIGHT = [tune(CLAIR[0]!, 'loud', 'smooth'), tune(CLAIR[1]!, 'loud', 'smooth'), tune(CLAIR[0]!, 'soft', 'smooth'), tune(CLAIR[1]!, 'soft', 'smooth')];
const ROW = ['G5 E3 E3:2 F4 D2 D2:2', 'C1 D2 E3 F4 G5 G5 G5:2', 'G5 E3 E3:2 F4 D2 D2:2', 'C1 E3 G5 G5 C1:4'];
const SAINTS = ['C1 E3 F4 G5 C1 E3 F4 G5', 'C1 E3 F4 G5 E3:2 C1:2', 'E3:2 D2:2 E3 E3 D2 C1', 'E3 G5 G5 F4 E3:2 F4:2'];

const task = (t: Partial<Task> & Pick<Task, 'title' | 'goal' | 'phrases'>): Task => ({ kind: 'read', bpm: 66, skills: ['Reading'], ...t });

const OAR = ['C1:2 D2:2 E3:2 D2:2', 'E3 F4 G5 F4 E3:2 C1:2', 'G5 F4 E3 D2 C1:4'].map((p) => tune(p, undefined, 'smooth'));
const HOP = ['C1 C1 G5 G5 E3 E3 C1:2', 'C1 E3 G5 E3 C1 E3 G5:2'].map((p) => tune(p, undefined, 'short'));

/** Pieces that can be played at any piano. `needs` is a story flag or a bought sheet. */
export const SONGBOOK: { id: string; needs?: string; task: Task }[] = [
  { id: 'steps', task: task({ title: 'First steps', goal: 'Five neighbours, up and down.', phrases: [tune('C1 D2 E3 F4 G5:2 G5:2'), tune('G5 F4 E3 D2 C1:4')] }) },
  { id: 'tide', task: task({ title: 'Four chords', goal: 'Play the chord, then lift the pedal and press it again.', bpm: 60, skills: ['Harmony', 'Ease'], phrases: [[chord('CEG'), chord('CFA'), chord('DGB'), chord('CEG')]] }) },
  { id: 'quiet', needs: 'lanterns', task: task({ title: 'A quiet step', goal: 'As soft as you can.', bpm: 60, skills: ['Touch', 'Reading'], phrases: [tune('F4 F4 G5 F4 E3 D2 C1:2', 'soft'), tune('E3 E3 F4 E3 D2 E3 C1:2', 'soft')] }) },
  { id: 'clair', needs: 'clair', task: task({ title: 'Au clair de la lune, French song', goal: 'Smooth, like moonlight.', skills: ['Touch', 'Reading'], phrases: [...CLAIR, ...CLAIR].map((p) => tune(p, undefined, 'smooth')) }) },
  { id: 'oar', needs: 'oar', task: task({ title: "The ferry keeper's song", goal: 'Join the notes, like an oar that never leaves the water.', bpm: 60, skills: ['Touch', 'Reading'], phrases: OAR }) },
  { id: 'frogs', needs: 'hop', task: task({ title: 'Frogs on lily pads', goal: 'Every note short and light.', bpm: 76, skills: ['Touch', 'Pulse'], phrases: HOP }) },
  { id: 'row', needs: 'row', task: task({ title: 'Lightly Row, German song', goal: 'Smooth, and never in a hurry.', bpm: 80, skills: ['Pulse', 'Reading'], phrases: ROW.map((p) => tune(p, undefined, 'smooth')) }) },
  { id: 'moonlight', needs: 'mirror', task: task({ title: 'Moonlight and its echo', goal: 'Say it out loud. Then answer yourself, softly.', bpm: 66, skills: ['Touch', 'Reading'], phrases: MOONLIGHT }) },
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
  oar: task({
    title: "The ferry keeper's song", goal: 'Join the notes. No holes between them.', skills: ['Touch', 'Reading'], bpm: 60, phrases: OAR,
    opening: 'Hold each key until the next one sounds. Like walking: one foot is always on the ground.',
  }),
  hop: task({
    title: 'Frogs on lily pads', goal: 'Short and light. Leave the key as soon as it speaks.', skills: ['Touch', 'Pulse'], bpm: 72, phrases: HOP,
    opening: 'The dots mean short. Touch, and spring away. If you stay too long, the lily pad sinks.',
  }),
  answer: task({
    title: 'Across the water', kind: 'ear', goal: 'No notes to read. Listen, then answer.', skills: ['Ear'], bpm: 60,
    opening: 'Shh. Wren is playing. Can you hear it? Answer with the same notes.',
    phrases: [tune('E3 G5 E3:2'), tune('C1 D2 E3 G5'), tune('G5 E3 D2 C1')],
  }),
  aloud: task({
    title: 'Out loud', goal: 'f is loud, p is soft. First big, then small. Both on purpose.', skills: ['Touch', 'Reading'], bpm: 66,
    opening: 'Loud does not mean hitting. Let the weight of your arm fall into the key.',
    phrases: [tune('C1! E3! G5:2! C1? E3? G5:2?'), tune('G5! F4! E3:2! G5? F4? E3:2?'), tune('C1! D2! E3! F4! G5:4!')],
  }),
  flower4: task({ title: 'A silent flower', goal: 'Three notes, joined into one breath.', phrases: [tune('E3 F4 G5:2', undefined, 'smooth')], skills: ['Touch'] }),
  flower5: task({ title: 'A silent flower', kind: 'ear', goal: 'It hums to you. Hum back.', phrases: [tune('G5 F4 G5:2')], skills: ['Ear'] }),
  flower6: task({ title: 'A silent flower', goal: 'This one is a little deaf. Play loud.', phrases: [tune('C1! G5! C1:2!')], skills: ['Touch'] }),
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
export function battleTask(move: MoveId, turn: number, skills: SkillLevels, known: Partial<Record<'clair' | 'saints' | 'row' | 'smooth' | 'short', boolean>>): Task {
  /** What was learned in the marsh comes back every other turn. */
  const again = turn % 2 === 1;
  const pick = <T>(list: T[]): T => list[turn % list.length]!;
  switch (move) {
    case 'melody': {
      const smooth = known.smooth && again;
      const list = [...MELODY.slice(0, skills.Reading > 0.25 ? 6 : 4), ...(known.clair ? CLAIR : []), ...(known.saints ? SAINTS.slice(0, 2) : []), ...(known.row ? ROW.slice(0, 2) : [])];
      return task({ title: 'Melody', goal: smooth ? 'Join the notes under the curved line.' : 'Read it at your own pace.', skills: smooth ? ['Reading', 'Touch'] : ['Reading'], phrases: [tune(pick(list), undefined, smooth ? 'smooth' : undefined)] });
    }
    case 'steady':
      return task({ title: 'Steady beat', goal: known.short && again ? 'Even, and short. Dots mean spring away.' : 'Even matters. Fast does not.', skills: ['Pulse'], phrases: [tune(pick(STEADY.slice(0, skills.Pulse > 0.25 ? 4 : 2)), undefined, known.short && again ? 'short' : undefined)] });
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
