import type { BeatId } from './beats';
import type { Skill, SkillLevels } from './skills';
import { maxCourage, pull, type Rpg } from './rpg';

export const MOVES = {
  melody: { name: 'Melody', skill: 'Reading', text: 'Read a short phrase' },
  steady: { name: 'Steady beat', skill: 'Pulse', text: 'Keep it even' },
  hush: { name: 'Soft touch', skill: 'Touch', text: 'Play it quietly' },
  listen: { name: 'Listen', skill: 'Ear', text: 'Hear it, then play it back' },
  chord: { name: 'Chord', skill: 'Harmony', text: 'Notes together, with pedal' },
  breathe: { name: 'Breathe', skill: 'Ease', text: 'One long note. Wins back courage' },
} as const satisfies Record<string, { name: string; skill: Skill; text: string }>;
export type MoveId = keyof typeof MOVES;

/** What a creature is about to do. The right move answers it, whatever its strength. */
export interface Intent { text: string; hit: string; answer: MoveId; answered: string }
/** The great ones change their music on the way. A phase begins when this share of unrest is left. */
export interface Phase {
  at: number;
  /** What everybody sees when it begins. */
  turn: string;
  /** What it does for as long as it is guarded, or, in the last phase, until it hears the song. */
  intent?: Intent;
  /** Only this move opens the guard. Until then the others get through, but only a little. */
  guard?: MoveId;
  /** What changes for the song: the left hand alone, or no page. */
  rule?: 'left' | 'memory';
  beat?: BeatId;
}
export interface Foe {
  id: string;
  name: string;
  says: string;
  unrest: number;
  likes: MoveId;
  likesText: string;
  intents: Intent[];
  phases?: Phase[];
  reward: number;
  calm: string;
}
export interface Fight { foe: Foe; unrest: number; courage: number; turn: number; revealed: boolean; /** How many phases have begun, 0 before the first change. */ phase: number; guarded: boolean; /** Clean phrases in a row, up to FLOW. */ flow: number; /** The torn page has already taken one for you. */ spared?: boolean; /** The first move is made. */ moved?: boolean }

export const startFight = (foe: Foe, r: Rpg, courage = r.courage, turn = 0): Fight => ({ foe, unrest: foe.unrest, courage, turn, revealed: false, phase: 0, guarded: false, flow: r.charm === 'flame' ? 1 : 0 });
/** So many clean phrases in a row open the big finish. */
export const FLOW = 3;
export const phaseOf = (f: Fight): Phase | undefined => f.foe.phases?.[f.phase - 1];
/** The last phase of a great one. Only its whole song ends it. */
export const inFinale = (f: Fight): boolean => !!f.foe.phases && f.phase === f.foe.phases.length;
export const canFinish = (f: Fight): boolean => inFinale(f) || f.flow >= FLOW;
export const intentOf = (f: Fight): Intent => ((f.guarded || inFinale(f)) && phaseOf(f)?.intent) || f.foe.intents[f.turn % f.foe.intents.length]!;

const CHARM: Partial<Record<string, MoveId>> = { gloves: 'hush', metronome: 'steady', tuningfork: 'listen', paperlight: 'melody', acorn: 'chord' };
const BASE: Record<MoveId, number> = { melody: 24, steady: 22, hush: 22, listen: 18, chord: 28, breathe: 6 };

/**
 * How much one move calms the creature. Quality runs from 0 to 1, but playing
 * the notes at all is worth more than half: trying always moves things forward.
 * Playing with the left hand too (`hands`) counts for more.
 */
export function calmOf(move: MoveId, quality: number, f: Fight, skills: SkillLevels, r: Rpg, hands = false): number {
  let c = BASE[move] * (0.6 + 0.4 * Math.min(1, Math.max(0, quality)));
  c *= 1 + 0.6 * skills[MOVES[move].skill];
  if (hands) c *= 1.2 + 0.3 * skills['Hands together'];
  if (f.foe.likes === move) c *= 1.6;
  if (r.charm && CHARM[r.charm] === move) c *= 1.3;
  if (r.charm === 'firefly') c *= 1.12;
  if (r.charm === 'sparkler' && (move === 'listen' || move === 'chord')) c *= 1.3;
  if (r.charm === 'bow' && !f.moved) c *= 1.5;
  const path = move === 'listen' ? 'Listener' : move === 'melody' ? 'Storyteller' : move === 'chord' ? 'Builder' : null;
  if (path) c *= 1 + 0.15 * Math.min(3, pull(r, path));
  return Math.round(c);
}

export interface TurnResult { calm: number; /** The guard opened. */ opened: boolean; /** A new phase begins. */ phase: Phase | null; answered: boolean; intent: Intent; over: 'calm' | 'rest' | null }
export interface Playing {
  hands?: boolean;
  /** Passed at the first take. Leave it out when there was no take to pass. */
  clean?: boolean;
  /** The big finish, or the whole song in the last phase. */
  finish?: boolean;
}
/** Plays out one turn: the player's move, then what the creature had in mind. */
export function takeTurn(f: Fight, move: MoveId, quality: number, skills: SkillLevels, r: Rpg, { hands = false, clean, finish = false }: Playing = {}): TurnResult {
  const intent = intentOf(f);
  const last = inFinale(f);
  const opened = f.guarded && move === phaseOf(f)!.guard;
  let much = calmOf(move, quality, f, skills, r, hands) * (1 + 0.1 * f.flow) * (finish ? 2.2 : 1);
  if (f.guarded && !opened) much *= 0.4;
  if (opened) f.guarded = false;
  // Every phase is met, however strong the move. In the last one the song has the last word.
  const next = f.foe.phases?.[f.phase];
  const floor = last ? (finish ? 0 : Math.min(f.unrest, Math.ceil(f.foe.unrest * 0.1))) : next ? Math.round(f.foe.unrest * next.at) : 0;
  const before = f.unrest;
  f.moved = true;
  f.unrest = last && finish ? 0 : Math.max(floor, f.unrest - Math.round(much));
  let calm = before - f.unrest;
  let phase: Phase | null = null;
  if (next && f.unrest === floor) {
    phase = next;
    f.phase++;
    // A big finish goes right through: no guard goes up, and what is left of it still counts.
    f.guarded = !!next.guard && !finish;
    if (finish) {
      const after = f.foe.phases![f.phase];
      f.unrest = Math.max(Math.round(f.foe.unrest * (after?.at ?? next.at)), f.unrest - Math.round(much - calm));
      if (after && f.unrest === Math.round(f.foe.unrest * after.at)) f.unrest++; // the next change waits for the next move
    }
  }
  calm = before - f.unrest;
  // A slip lowers the flow. It never ends anything.
  if (finish) f.flow = r.charm === 'feather' ? 1 : 0;
  else if (clean !== undefined) f.flow = clean ? Math.min(FLOW, f.flow + 1) : Math.max(0, f.flow - 1);
  if (move === 'listen') f.revealed = true;
  if (move === 'breathe') f.courage = Math.min(maxCourage(r), f.courage + (r.charm === 'scarf' ? 3 : 2));
  const answered = intent.answer === move;
  if (f.unrest === 0) return { calm, opened, phase, answered, intent, over: 'calm' };
  if (!answered && r.charm === 'page' && !f.spared) f.spared = true;
  else if (!answered) f.courage--;
  f.turn++;
  return { calm, opened, phase, answered, intent, over: f.courage <= 0 ? 'rest' : null };
}
