import type { Climate } from '../core/weather';
import type { Pt } from '../core/nav';
import type { SceneId } from '../core/rpg';

/** How a painting moves. What moves in it is written in `<painting>-life.webp`, made by `tools/life`. */
export interface Life {
  climate: Climate;
  /** The flag after which the sun comes out here. */
  awake: string;
  /** Where the light falls in from. */
  sun: Pt;
  /** The middle of the circle a rainbow is part of. */
  bow?: Pt;
  /** Where the water runs, in pixels a second. Without it, water only ripples. */
  stream?: Pt;
  /** How high the waves are. */
  swell?: number;
  /** The flag that lets the water move at all. */
  runs?: string;
  /** Things that hang: the point they hang from, half their width, and their length. */
  swings?: readonly (readonly [number, number, number, number])[];
}
export const LIVES: Partial<Record<SceneId, Life>> = {
  meadow: { climate: 'mild', awake: 'odile', sun: [1750, -260], bow: [1240, 900] },
  brook: { climate: 'mild', awake: 'stones', sun: [1900, -240], stream: [-14, 62] },
  camp: { climate: 'mild', awake: 'buns', sun: [2150, -220] },
  village: { climate: 'mild', awake: 'mill', sun: [2100, -160], bow: [1300, 860] },
  fair: { climate: 'night', awake: 'met', sun: [1000, -300] },
  bridge: { climate: 'mild', awake: 'lanterns', sun: [1990, -190], bow: [1240, 900] },
  hollow: { climate: 'mild', awake: 'awake', sun: [420, -260] },
  landing: { climate: 'marsh', awake: 'oar', sun: [2150, -120] },
  reeds: { climate: 'marsh', awake: 'aloud', sun: [2150, -160] },
  mere: { climate: 'night', awake: 'mirror', sun: [1150, -300] },
  grove: { climate: 'mild', awake: 'lefty', sun: [2000, -200], bow: [1340, 900], swings: [[1575, 665, 64, 190], [1094, 128, 50, 118], [231, 175, 50, 160], [252, 376, 42, 120], [1651, 124, 42, 115]] },
  ropes: { climate: 'mild', awake: 'letter', sun: [1700, -260], stream: [30, 40], swings: [[396, 225, 58, 155], [1934, 244, 48, 150], [1476, 149, 36, 95], [1290, 200, 34, 95]] },
  crown: { climate: 'mild', awake: 'quarrel', sun: [2050, -140], swings: [[632, 124, 145, 395], [1432, 165, 78, 245]] },
  ledge: { climate: 'snow', awake: 'samefingers', sun: [1900, -260], swings: [[270, 775, 170, 330]] },
  span: { climate: 'snow', awake: 'gap', sun: [2050, -240] },
  eyrie: { climate: 'snow', awake: 'blank', sun: [2100, 60], swings: [[1420, 155, 36, 130]] },
  quay: { climate: 'sea', awake: 'chords', sun: [2150, -200], swell: 5, runs: 'flawless' },
  flats: { climate: 'sea', awake: 'changes', sun: [2200, -200], swell: 7, runs: 'flawless' },
  light: { climate: 'night', awake: 'flawless', sun: [1500, -200], swell: 2.5, runs: 'flawless' },
  court: { climate: 'mild', awake: 'line', sun: [-80, -240] },
  garden: { climate: 'indoors', awake: 'byheart', sun: [1300, -320] },
  hall: { climate: 'indoors', awake: 'finale', sun: [260, -260] },
};
