import { parseAgain, type FriendId, type Meeting } from './rematch';
import { newLineup, parseLineup, type Lineup } from './ensemble';
import type { SkillLevels } from './skills';

export const ITEMS = {
  tea: { name: 'Ginger tea', price: 12, text: 'Restores 3 courage in an encounter.' },
  honey: { name: 'Honey drop', price: 8, text: 'Kit shows every key for your next move.' },
  gloves: { name: 'Felt gloves', price: 45, text: 'Worn. Soft touch calms 30% more.' },
  metronome: { name: 'Brass metronome', price: 45, text: 'Worn. Steady beat calms 30% more.' },
  tuningfork: { name: 'Silver tuning fork', price: 45, text: 'Worn. Listening calms 30% more.' },
  clair: { name: 'Au clair de la lune', price: 25, text: 'Sheet music. A new song for your songbook.' },
  saints: { name: 'When the Saints', price: 25, text: 'Sheet music. A new song for your songbook.' },
  row: { name: 'Lightly Row', price: 25, text: 'Sheet music. A new song for your songbook.' },
  paperlight: { name: 'Paper lantern', price: 45, text: 'Worn. Melodies calm 30% more.' },
  largo: { name: 'Largo from the New World', price: 30, text: 'Sheet music for both hands. A new song for your songbook.' },
  acorn: { name: 'Bronze acorn', price: 45, text: 'Worn. Chords calm 30% more.' },
  star: { name: 'Twinkle, Twinkle', price: 30, text: 'Sheet music for both hands. A new song for your songbook.' },
  scarf: { name: 'Painted scarf', price: 45, text: 'Worn. Breathing wins back one more courage.' },
  grace: { name: 'Amazing Grace', price: 30, text: 'Sheet music for both hands. A new song for your songbook.' },
  page: { name: 'Torn page', price: 45, text: 'Worn. The first time a creature gets to you costs no courage.' },
  ember: { name: 'Ember coat', price: 30, text: 'A coat dyed the colour of embers.' },
  plum: { name: 'Plum coat', price: 30, text: 'A coat dyed deep plum.' },
  leaf: { name: 'Copper leaf coat', price: 35, text: 'A coat the colour of an old wood in autumn.' },
  ice: { name: 'Glacier coat', price: 35, text: 'A coat as blue as old ice.' },
  kelp: { name: 'Kelp coat', price: 35, text: 'A coat as green as the sea on a good day.' },
  minuet: { name: 'Minuet in G', price: 30, text: 'Sheet music. A new song for your songbook.' },
  bow: { name: 'Velvet bow', price: 45, text: 'Worn. Your first move in every encounter calms half as much again.' },
  daisy: { name: 'Daisy Bell', price: 0, won: true, text: 'Won at the fair. A new song for your songbook.' },
  firefly: { name: 'Firefly in a jar', price: 0, won: true, text: 'Worn. Every move calms a little more.' },
  fairday: { name: 'Fairground coat', price: 0, won: true, text: 'Won with nine ribbons. A coat the colour of roses.' },
  augustin: { name: 'Oh, du lieber Augustin', price: 0, won: true, text: 'Won at the fair. A new song for your songbook.' },
  sparkler: { name: 'Everlasting sparkler', price: 0, won: true, text: 'Won with all fifteen ribbons. Worn. Listening and chords both calm 30% more.' },
  flame: { name: 'Little flame', price: 0, won: true, text: 'Worn. Every encounter begins with one note of flow.' },
  feather: { name: 'Two-coloured feather', price: 0, won: true, text: 'Worn. A big finish leaves you one note of flow.' },
  tell: { name: 'William Tell, Rossini', price: 0, won: true, text: 'Won from old friends. A new song for your songbook.' },
  sunrise: { name: 'Sunrise coat', price: 0, won: true, text: 'Won with all fifteen seals. A coat the colour of the first light.' },
  cucaracha: { name: 'La Cucaracha', price: 0, won: true, text: 'Won from Lark. A new song for your songbook.' },
  crimson: { name: 'Crimson coat', price: 0, won: true, text: 'A gift from Lark. A coat as red as hers.' },
  bonnie: { name: 'My Bonnie', price: 0, won: true, text: 'Thanks from three people who got home. A new song for your songbook.' },
  beacon: { name: 'Beacon coat', price: 0, won: true, text: 'Thanks from all six. A coat as bright as a lighthouse.' },
  camptown: { name: 'Camptown Races', price: 0, won: true, text: 'Left on the edge of the stage. A new song for your songbook.' },
  midnight: { name: 'Midnight coat', price: 35, text: 'A coat for concerts, dark blue, with room at the elbows.' },
} as const;
export type ItemId = keyof typeof ITEMS;
export const CHARMS: ItemId[] = ['gloves', 'metronome', 'tuningfork', 'paperlight', 'acorn', 'scarf', 'page', 'bow', 'firefly', 'sparkler', 'flame', 'feather'];
export const COATS: ItemId[] = ['ember', 'plum', 'leaf', 'ice', 'kelp', 'midnight', 'fairday', 'sunrise', 'crimson', 'beacon'];
export const SHEETS: ItemId[] = ['clair', 'saints', 'row', 'largo', 'star', 'grace', 'minuet', 'daisy', 'augustin', 'tell', 'cucaracha', 'bonnie', 'camptown'];
/** Prizes, which nobody can buy. */
export const WON = (Object.keys(ITEMS) as ItemId[]).filter((id) => 'won' in ITEMS[id]);

export const PATHS = ['Listener', 'Storyteller', 'Builder'] as const;
export type Path = (typeof PATHS)[number];
export const PATH_GIFT: Record<Path, string> = {
  Listener: 'Listening calms more, and reveals more.',
  Storyteller: 'Melodies calm more, and friends pay you better.',
  Builder: 'One more courage, and chords calm more.',
};
export const SCENE_IDS = ['meadow', 'brook', 'camp', 'village', 'fair', 'bridge', 'hollow', 'landing', 'reeds', 'mere', 'grove', 'ropes', 'crown', 'ledge', 'span', 'eyrie', 'quay', 'flats', 'light', 'court', 'garden', 'hall'] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export interface Rpg {
  started: boolean;
  scene: SceneId;
  x: number;
  y: number;
  echoes: number;
  courage: number;
  items: Partial<Record<ItemId, number>>;
  charm: ItemId | null;
  coat: ItemId | null;
  flags: Record<string, true>;
  paths: Record<Path, number>;
  /** Encounters with old friends. Missing in saves before 0.17. */
  again: Partial<Record<FriendId, Meeting>>;
  /** Who sits where in the band. Missing in saves before 0.23. */
  band: Lineup;
}

export const newRpg = (): Rpg => ({
  started: false, scene: 'meadow', x: 700, y: 640, echoes: 10, courage: 5, items: { tea: 1 }, charm: null, coat: null,
  flags: {}, paths: { Listener: 0, Storyteller: 0, Builder: 0 }, again: {}, band: newLineup(),
});

/** How far down a path you are: gifts, plus a half when your own words leaned that way. */
export const pull = (r: Rpg, p: Path): number => r.paths[p] + (r.flags[`lean${p}`] ? 0.5 : 0);
export const maxCourage = (r: Rpg): number => 5 + Math.min(2, r.paths.Builder);
/** Levels come from real playing only: there is no other way to earn one. */
export const level = (skills: SkillLevels): number => 1 + Math.floor(Object.values(skills).reduce((a, b) => a + b, 0) / 0.45);
export const pathPoints = (r: Rpg, skills: SkillLevels): number =>
  level(skills) - 1 - Object.values(r.paths).reduce((a, b) => a + b, 0);

export const isKept = (id: ItemId): boolean => ![...CHARMS, ...COATS, ...SHEETS].includes(id) ? false : true;
export function buy(r: Rpg, id: ItemId): boolean {
  if (WON.includes(id) || r.echoes < ITEMS[id].price || (isKept(id) && r.items[id])) return false;
  r.echoes -= ITEMS[id].price;
  r.items[id] = (r.items[id] ?? 0) + 1;
  return true;
}
export function use(r: Rpg, id: ItemId): boolean {
  if (!r.items[id]) return false;
  r.items[id]!--;
  return true;
}

/** Reads a saved adventure defensively. */
export function parseRpg(raw: unknown): Rpg {
  const r = newRpg();
  if (typeof raw !== 'object' || raw === null) return r;
  const o = raw as Record<string, unknown>;
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const obj = (v: unknown) => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
  r.started = o.started === true;
  if (r.started && SCENE_IDS.includes(o.scene as SceneId)) {
    r.scene = o.scene as SceneId;
    r.x = num(o.x, 0, 2064, r.x);
    r.y = num(o.y, 0, 1168, r.y);
  }
  r.echoes = Math.floor(num(o.echoes, 0, 1e6, r.echoes));
  if (o.items) {
    r.items = {};
    for (const [k, v] of Object.entries(obj(o.items))) if (k in ITEMS) r.items[k as ItemId] = Math.floor(num(v, 0, 99, 0));
  }
  if (CHARMS.includes(o.charm as ItemId) && r.items[o.charm as ItemId]) r.charm = o.charm as ItemId;
  if (COATS.includes(o.coat as ItemId) && r.items[o.coat as ItemId]) r.coat = o.coat as ItemId;
  for (const [k, v] of Object.entries(obj(o.flags))) if (v === true) r.flags[k] = true;
  // Adventures from before 0.18 began in the village. For them the valley is a place to visit, and nothing in it is shut.
  if (r.started && !r.flags.born) r.flags.stairs = true;
  for (const p of PATHS) r.paths[p] = Math.floor(num(obj(o.paths)[p], 0, 99, 0));
  r.again = parseAgain(o.again);
  r.band = parseLineup(o.band);
  r.courage = num(o.courage, 1, maxCourage(r), maxCourage(r));
  return r;
}
