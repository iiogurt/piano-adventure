import type { ItemId, Rpg, SceneId } from './rpg';

/** The great ones, who play their old selves again for anyone who asks. `after` is the flag that says they are calm. */
export const FRIENDS = {
  later: { scene: 'hollow', after: 'awake', says: 'Mmm. I shall be asleep, then. Very, very asleep. You may begin.', calm: 'It opens one eye. "I was not really asleep. I heard every note."' },
  mirror: { scene: 'mere', after: 'mirror', says: 'I shall be horrid again. Only for one song. Ready? Others are so much better!', calm: 'The silver smiles. "That one was yours from beginning to end."' },
  quarrel: { scene: 'crown', after: 'quarrel', says: 'Let us shout like we used to! / Yes, let us! / I said it first! / No, I did!', calm: 'Both heads bow, at the same time, and bump into each other.' },
  blank: { scene: 'eyrie', after: 'blank', says: 'I will hide the song under the snow. You find it. That is the game.', calm: 'It shakes the snow from its horns. "You knew just where it was."' },
  flawless: { scene: 'light', after: 'flawless', says: 'I shall count again. I promise not to tell you how many.', calm: 'It folds its wings. "I lost count. I was listening."' },
} as const satisfies Record<string, { scene: SceneId; after: string; says: string; calm: string }>;
export type FriendId = keyof typeof FRIENDS;
export const FRIEND_IDS = Object.keys(FRIENDS) as FriendId[];

/** Three ways to meet again. Each one opens the next. */
export const WAYS = {
  1: { name: 'As it was', text: 'The same encounter, for the joy of it', reward: 15 },
  2: { name: 'Livelier', text: 'A fifth faster, and it surprises you', reward: 25 },
  3: { name: 'By heart', text: 'Livelier, and the page goes white for the song', reward: 40 },
} as const;
export type Way = keyof typeof WAYS;
/** Livelier by so much. */
export const LIVELY = 1.2;

/** What stays of the meetings: the hardest way that went well, and the best share of the whole song. */
export interface Meeting { way: 0 | Way; best: number }
export const PRIZES: readonly (readonly [number, ItemId])[] = [[3, 'feather'], [8, 'tell'], [15, 'sunrise']];

export const friends = (r: Rpg): FriendId[] => FRIEND_IDS.filter((id) => r.flags[FRIENDS[id].after]);
export const meeting = (r: Rpg, id: FriendId): Meeting => r.again[id] ?? { way: 0, best: 0 };
export const isOpen = (r: Rpg, id: FriendId, way: Way): boolean => !!r.flags[FRIENDS[id].after] && meeting(r, id).way >= way - 1;
export const seals = (r: Rpg): number => FRIEND_IDS.reduce((n, id) => n + meeting(r, id).way, 0);

/** Writes down a meeting that went well. Nothing is ever lost by a worse one. */
export function meet(r: Rpg, id: FriendId, way: Way, share: number): { first: boolean; better: boolean; before: number; echoes: number } {
  const old = meeting(r, id);
  const best = Math.round(Math.min(1, Math.max(0, share)) * 100);
  const first = way > old.way;
  r.again[id] = { way: first ? way : old.way, best: Math.max(old.best, best) };
  return { first, better: best > old.best, before: old.best, echoes: first ? WAYS[way].reward : 6 };
}
/** Prizes that are earned and not yet given. */
export const due = (r: Rpg): ItemId[] => PRIZES.filter(([n, item]) => seals(r) >= n && !r.items[item]).map(([, item]) => item);

export function parseAgain(raw: unknown): Rpg['again'] {
  const again: Rpg['again'] = {};
  if (typeof raw !== 'object' || raw === null) return again;
  for (const id of FRIEND_IDS) {
    const m = (raw as Record<string, Partial<Meeting> | undefined>)[id];
    if (!m || typeof m !== 'object') continue;
    const best = typeof m.best === 'number' && Number.isFinite(m.best) ? Math.round(Math.min(100, Math.max(0, m.best))) : 0;
    if (m.way === 1 || m.way === 2 || m.way === 3 || m.way === 0) again[id] = { way: m.way, best };
  }
  return again;
}
