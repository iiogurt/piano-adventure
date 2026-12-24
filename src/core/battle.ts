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
export interface Foe {
  id: string;
  name: string;
  says: string;
  unrest: number;
  likes: MoveId;
  likesText: string;
  intents: Intent[];
  reward: number;
  calm: string;
}
export interface Fight { foe: Foe; unrest: number; courage: number; turn: number; revealed: boolean; /** The torn page has already taken one for you. */ spared?: boolean }

export const startFight = (foe: Foe, r: Rpg): Fight => ({ foe, unrest: foe.unrest, courage: r.courage, turn: 0, revealed: false });
export const intentOf = (f: Fight): Intent => f.foe.intents[f.turn % f.foe.intents.length]!;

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
  if (r.charm === 'bow' && f.turn === 0) c *= 1.5;
  const path = move === 'listen' ? 'Listener' : move === 'melody' ? 'Storyteller' : move === 'chord' ? 'Builder' : null;
  if (path) c *= 1 + 0.15 * Math.min(3, pull(r, path));
  return Math.round(c);
}

export interface TurnResult { calm: number; answered: boolean; intent: Intent; over: 'calm' | 'rest' | null }
/** Plays out one turn: the player's move, then what the creature had in mind. */
export function takeTurn(f: Fight, move: MoveId, quality: number, skills: SkillLevels, r: Rpg, hands = false): TurnResult {
  const intent = intentOf(f);
  const calm = calmOf(move, quality, f, skills, r, hands);
  f.unrest = Math.max(0, f.unrest - calm);
  if (move === 'listen') f.revealed = true;
  if (move === 'breathe') f.courage = Math.min(maxCourage(r), f.courage + (r.charm === 'scarf' ? 3 : 2));
  const answered = intent.answer === move;
  if (f.unrest === 0) return { calm, answered, intent, over: 'calm' };
  if (!answered && r.charm === 'page' && !f.spared) f.spared = true;
  else if (!answered) f.courage--;
  f.turn++;
  return { calm, answered, intent, over: f.courage <= 0 ? 'rest' : null };
}
