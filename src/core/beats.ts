/**
 * The drums that carry the player. Every style is written on a grid of four steps
 * to a beat, in layers: the first keeps the time, and the others join as phrases are won.
 * Nothing here has a pitch, so it can never be mistaken for a note to play.
 */
export const PIECES = ['kick', 'snare', 'rim', 'hat', 'open', 'ride', 'crash', 'shaker', 'tamb', 'brush', 'sweep', 'ekick', 'esnare', 'eclap', 'ehat', 'eopen', 'tom', 'wood', 'spoon', 'conga', 'slap', 'tin'] as const;
export type Piece = (typeof PIECES)[number];
export const BEAT_IDS = ['soft', 'lofi', 'pop', 'house', 'rock', 'march', 'swing', 'waltz'] as const;
export type BeatId = (typeof BEAT_IDS)[number];
/** What the player may choose for a piece: a style, plain clicks, or silence. */
export type BeatChoice = BeatId | 'clicks' | 'off';
/** The same choice for the whole game, where `auto` is the style that fits each piece. */
export type BeatSetting = 'auto' | 'clicks' | 'off';

type Line = readonly [Piece, string, level: number];
type Pattern = readonly (readonly Line[])[];
interface Style {
  name: string;
  /** Slower than this, the calm pattern keeps it flowing. */
  calmBelow: number;
  calm?: 'soft' | 'lofi';
  four: Pattern;
  three: Pattern;
}

/** X is strong, x is normal, o is light, and a dot is nothing. */
const FORCE: Record<string, number> = { X: 1, x: 0.72, o: 0.4 };
export const STYLES: Record<BeatId, Style> = {
  soft: {
    name: 'Soft', calmBelow: 0,
    four: [[['brush', 'X...x...x...x...', 0.88], ['shaker', '..o...o...o...o.', 0.84]], [['rim', '........x.......', 0.63]], [['ride', 'x...o...x...o...', 0.38]]],
    three: [[['brush', 'X...x...x...', 0.88], ['shaker', '..o...o...o.', 0.84]], [['rim', '........o...', 0.63]], [['ride', 'x...........', 0.42]]],
  },
  lofi: {
    name: 'Lo-fi', calmBelow: 0,
    four: [[['kick', 'X.......x.......', 0.6], ['rim', '....x.......x...', 0.42], ['hat', 'o...o...o...o...', 0.3]], [['hat', '..o...o...o...o.', 0.26], ['kick', '..........o.....', 0.5]], [['shaker', '.o.o.o.o.o.o.o.o', 0.24], ['snare', '.............o..', 0.18]]],
    three: [[['kick', 'X...........', 0.6], ['rim', '........x...', 0.42], ['hat', 'o...x...o...', 0.3]], [['hat', '..o...o...o.', 0.26]], [['shaker', '.o.o.o.o.o.o', 0.24], ['kick', '......o.....', 0.4]]],
  },
  pop: {
    name: 'Pop', calmBelow: 62, calm: 'lofi',
    four: [[['kick', 'X.......X.......', 0.66], ['esnare', '....X.......X...', 0.42], ['ehat', 'x...x...x...x...', 0.24]], [['ehat', '..o...o...o...o.', 0.26], ['kick', '......o...o.....', 0.55]], [['eclap', '....x.......x...', 0.3], ['shaker', '.o.o.o.o.o.o.o.o', 0.24]]],
    three: [[['kick', 'X...........', 0.66], ['esnare', '....x...x...', 0.34], ['ehat', 'x...x...x...', 0.24]], [['ehat', '..o...o...o.', 0.26]], [['eclap', '........x...', 0.3], ['shaker', '.o.o.o.o.o.o', 0.24]]],
  },
  house: {
    name: 'House', calmBelow: 76, calm: 'lofi',
    four: [[['ekick', 'X...X...X...X...', 0.53], ['ehat', '..x...x...x...x.', 0.22]], [['eclap', '....X.......X...', 0.32]], [['eopen', '..x...x...x...x.', 0.19], ['ehat', 'oo.ooo.ooo.ooo.o', 0.16]]],
    three: [[['ekick', 'X...X...X...', 0.53], ['ehat', '..x...x...x.', 0.22]], [['eclap', '........X...', 0.32]], [['eopen', '..x...x...x.', 0.19], ['ehat', 'oo.ooo.ooo.o', 0.16]]],
  },
  rock: {
    name: 'Rock', calmBelow: 66, calm: 'lofi',
    four: [[['kick', 'X.......X.......', 0.72], ['snare', '....X.......X...', 0.5], ['hat', 'x...x...x...x...', 0.3]], [['hat', '..o...o...o...o.', 0.32], ['kick', '..........x.....', 0.62]], [['tamb', '....x.......x...', 0.26], ['kick', '......o.........', 0.55]]],
    three: [[['kick', 'X...........', 0.72], ['snare', '........X...', 0.46], ['hat', 'x...x...x...', 0.3]], [['hat', '..o...o...o.', 0.32], ['kick', '......o.....', 0.55]], [['tamb', '....x...x...', 0.24]]],
  },
  march: {
    name: 'March', calmBelow: 58, calm: 'soft',
    four: [[['kick', 'X.......X.......', 0.6], ['snare', '....x.......x...', 0.36], ['rim', 'o...o...o...o...', 0.24]], [['snare', '......oo......oo', 0.26]], [['tamb', '....x.......x...', 0.26], ['shaker', '..o...o...o...o.', 0.28]]],
    three: [[['kick', 'X...........', 0.6], ['snare', '....x...x...', 0.3]], [['snare', '......oo..oo', 0.24]], [['tamb', '....x...x...', 0.24]]],
  },
  swing: {
    name: 'Swing', calmBelow: 60, calm: 'soft',
    four: [[['ride', 'x...X..ox...X..o', 0.54], ['kick', 'o...o...o...o...', 0.76]], [['hat', '....X.......X...', 0.61]], [['brush', 'o...x..oo...x..o', 0.54]]],
    three: [[['ride', 'X...x..ox...', 0.54], ['kick', 'x...........', 0.83]], [['hat', '....x...x...', 0.54]], [['brush', 'o...x..oo..o', 0.54]]],
  },
  waltz: {
    name: 'Waltz', calmBelow: 0,
    four: [[['kick', 'X.......x.......', 0.7], ['brush', '....x...o...x...', 0.53]], [['shaker', '..o...o...o...o.', 0.45]], [['tamb', '............o...', 0.34]]],
    three: [[['kick', 'X...........', 0.78], ['brush', '....x...x...', 0.56]], [['shaker', '..o...o...o.', 0.48], ['rim', '........o...', 0.36]], [['ride', 'x...o...o...', 0.25], ['tamb', '........o...', 0.31]]],
  },
};
export const LAYERS_OF_BEAT = 3;

/** What is struck at a step, counted from the first beat of the piece. */
export function strikes(style: BeatId, step: number, o: { meter: number; layers: number; bpm: number; last?: boolean }): [Piece, number][] {
  const own = STYLES[style];
  const s = own.calm && o.bpm < own.calmBelow ? STYLES[own.calm] : own;
  const pattern = o.meter === 3 ? s.three : s.four; // two beats to a bar walk through the pattern of four
  const long = o.meter === 3 ? 12 : 16;
  const at = ((step % long) + long) % long;
  const out: [Piece, number][] = [];
  for (const layer of pattern.slice(0, o.layers)) for (const [piece, line, level] of layer) {
    const force = FORCE[line[at]!];
    if (force) out.push([piece, force * level]);
  }
  // With everybody on board, the last bar leans into the next phrase.
  if (o.last && o.layers >= LAYERS_OF_BEAT && s === own && style !== 'soft' && style !== 'waltz' && at >= long - 2) out.push([style === 'house' || style === 'pop' ? 'esnare' : 'snare', at === long - 1 ? 0.3 : 0.2]);
  return out;
}
/** The last of four steps comes a little early or late, so a swinging beat rolls and a lo-fi one leans back. */
export const lean = (style: BeatId, step: number): number => (style === 'swing' && step % 4 === 3 ? -1 / 12 : style === 'lofi' && step % 2 === 1 ? 0.035 : 0);

/** The style for a piece that names none. */
export const fitting = (meter: number, gentle: boolean): BeatId => (gentle ? 'soft' : meter === 3 ? 'waltz' : 'lofi');
export const beatName = (b: BeatChoice): string => (b === 'clicks' ? 'Clicks' : b === 'off' ? 'Silent' : STYLES[b].name);
export const isBeat = (v: unknown): v is BeatChoice => v === 'clicks' || v === 'off' || BEAT_IDS.includes(v as BeatId);
