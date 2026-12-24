/** The voices of the player's own keyboard. A matter of taste, so it is a setting. */
export const PIANOS = {
  grand: { name: 'Concert grand', text: 'Full and clear, from a real grand piano' },
  felt: { name: 'Felt piano', text: 'Soft hammers, close and warm' },
  strings: { name: 'Grand and strings', text: 'An orchestra breathes in under your notes' },
  electric: { name: 'Electric piano', text: 'Round and mellow, with a slow shimmer' },
  celesta: { name: 'Music box', text: 'Small bells over a quiet piano' },
  harp: { name: 'Harp', text: 'Plucked, bright and airy' },
} as const;
export type PianoId = keyof typeof PIANOS;
export interface Sound { piano: PianoId; /** How much of the hall you hear, 0 to 1. */ room: number; /** Background music, 0 to 1. */ music: number; /** Wind and rain, 0 to 1. */ nature: number }
export const DEFAULT_SOUND: Sound = { piano: 'grand', room: 0.45, music: 0.7, nature: 0.5 };
