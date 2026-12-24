/**
 * How the villagers move. Each drawing is a puppet: soft regions that turn or
 * shift around a joint. All places are in pixels of the drawing itself.
 */
export interface Beat {
  /** Seconds, with an own offset for everyone so nobody moves in step. */
  t: number;
  /** Slow wandering between -1 and 1. Another `seed` wanders on its own. */
  drift(speed: number, seed?: number): number;
  /** From 0 to 1 and back while the person does their own little thing. */
  act: number;
  /** The same moment as `n` separate pulses. */
  pulses(n: number): number;
  /** 1 while Ilo stands close. */
  near: number;
  /** Jumps to 1 with every note the player plays, and fades. */
  music: number;
  /** Opens and closes from 0 to 1 while speaking. */
  talk: number;
}
export interface Move { turn?: number; x?: number; y?: number; /** Cloth: how far it ripples sideways. */ ripple?: number }
export interface Part { /** Middle and radius. */ at: [x: number, y: number, rx: number, ry: number]; joint?: [x: number, y: number]; move(b: Beat): Move }
export interface Rig {
  /** Parents come before what they carry: a head before its hat. */
  parts: Part[];
  body(b: Beat): { lean?: number; stretch?: number; hop?: number };
  /** Middle and half size of each eye. The lid slides down over it. */
  eyes?: [x: number, y: number, rx: number, ry: number][];
  /** Take the skin of the closed eye from the cheek, where hair hangs over the brow. */
  cheek?: boolean;
  /** Brighter than drawn, for dark clothes in dark places. */
  light?: number;
  /** The habit: how long it lasts, and about how often it comes. */
  act: { lasts: number; every: number };
}
const { sin, cos } = Math;
const breath = (b: Beat, speed = 1.5) => sin(b.t * speed);

export const RIGS: Record<string, Rig> = {
  // Straight as a ruler, and nods at every note.
  odile: {
    act: { lasts: 2.6, every: 7 },
    body: (b) => ({ lean: 7 * b.drift(0.45), stretch: 0.011 * breath(b, 1.3) - 0.01 * b.music }),
    parts: [
      { at: [32, 100, 38, 60], joint: [70, 90], move: (b) => ({ turn: 0.05 * sin(b.t * 1.3) }) },
      { at: [90, 45, 48, 58], joint: [90, 88], move: (b) => ({ turn: 0.07 * b.drift(0.45, 1) - 0.04 * b.near, y: 7 * b.pulses(3) + 5 * b.music }) },
      { at: [40, 235, 30, 62], joint: [32, 175], move: (b) => ({ turn: 0.04 * b.drift(0.7, 2) - 0.09 * b.act }) },
      { at: [148, 220, 20, 48], joint: [138, 175], move: (b) => ({ turn: 0.05 * b.drift(0.6, 3) }) },
      { at: [80, 335, 90, 45], move: (b) => ({ ripple: 3.5 + 2 * b.act }) },
    ],
  },
  // Slow as his stones. Looks down at his hands, and is surprised by them.
  moss: {
    act: { lasts: 3.4, every: 9 },
    body: (b) => ({ lean: 6 * b.drift(0.35), stretch: 0.013 * breath(b, 1) - 0.01 * b.music }),
    parts: [
      { at: [105, 50, 48, 66], joint: [105, 98], move: (b) => ({ turn: 0.06 * b.drift(0.35, 1) + 0.1 * b.act - 0.04 * b.near, y: 5 * b.act + 4 * b.music }) },
      { at: [38, 240, 34, 62], joint: [25, 180], move: (b) => ({ turn: 0.03 * b.drift(0.6, 2) - 0.12 * b.act }) },
      { at: [172, 205, 24, 60], joint: [160, 145], move: (b) => ({ turn: 0.03 * b.drift(0.5, 3) + 0.08 * b.act }) },
      { at: [105, 300, 60, 34], move: () => ({ ripple: 2 }) },
    ],
  },
  // Counts everything, with her head and the ladle.
  brill: {
    act: { lasts: 2.8, every: 7 },
    body: (b) => ({ lean: 9 * b.drift(0.5), stretch: 0.012 * breath(b) - 0.014 * b.music }),
    parts: [
      { at: [40, 215, 40, 90], joint: [50, 150], move: (b) => ({ turn: 0.05 * b.drift(0.6, 2) - 0.1 * b.act }) },
      { at: [118, 52, 66, 72], joint: [115, 102], move: (b) => ({ turn: 0.09 * b.drift(0.45, 1) - 0.05 * b.near, y: 9 * b.pulses(4) + 6 * b.music }) },
      { at: [111, 135, 20, 48], joint: [104, 90], move: (b) => ({ turn: 0.1 * sin(b.t * 1.7 - 0.6) + 0.12 * b.pulses(4) }) },
      { at: [172, 240, 17, 46], joint: [172, 205], move: (b) => ({ turn: 0.07 * sin(b.t * 2.1) + 0.09 * b.act * sin(b.t * 9) }) },
      { at: [97, 275, 30, 48], joint: [97, 232], move: (b) => ({ turn: 0.05 * sin(b.t * 1.9) }) },
      { at: [105, 345, 115, 55], move: (b) => ({ ripple: 4 + 2 * b.act }) },
    ],
  },
  // Everything on him rings. Laughs with the whole load.
  barto: {
    act: { lasts: 1.9, every: 8 },
    body: (b) => ({ lean: 9 * b.drift(0.55), stretch: 0.014 * breath(b, 1.3) - 0.03 * b.pulses(5) - 0.014 * b.music }),
    parts: [
      { at: [160, 85, 150, 105], joint: [175, 215], move: (b) => ({ turn: 0.05 * sin(b.t * 1.1) + 0.05 * b.act * sin(b.t * 14) }) },
      { at: [205, 172, 72, 62], joint: [205, 225], move: (b) => ({ turn: 0.07 * b.drift(0.5, 1) - 0.08 * b.act - 0.03 * b.near, y: 6 * b.music }) },
      ...([[22, 190, 158, 0], [32, 328, 296, 1], [54, 345, 312, 2], [281, 155, 118, 3], [182, 365, 338, 4]] as const).map(([x, y, hang, i]): Part => (
        { at: [x, y, 22, 36], joint: [x, hang], move: (b) => ({ turn: 0.17 * sin(b.t * (2.1 + i * 0.17) + i) + 0.2 * b.act * sin(b.t * 13 + i) }) })),
      { at: [262, 300, 34, 85], joint: [240, 215], move: (b) => ({ turn: 0.06 * sin(b.t * 1.6), ripple: 3 }) },
    ],
  },
  // Holds the bird up to see whether it will fly.
  pim: {
    act: { lasts: 2.4, every: 6 },
    body: (b) => ({ lean: 10 * b.drift(0.9), stretch: 0.013 * breath(b, 1.9) + 0.035 * b.act - 0.02 * b.music, hop: 5 * b.act * b.pulses(3) }),
    parts: [
      { at: [75, 48, 66, 60], joint: [85, 98], move: (b) => ({ turn: 0.1 * b.drift(0.8, 1) - 0.13 * b.act - 0.07 * b.near, y: 5 * b.music }) },
      { at: [62, 14, 46, 22], move: () => ({ ripple: 2.5 }) },
      { at: [128, 146, 52, 74], joint: [85, 165], move: (b) => ({ y: -22 * b.act + 2 * b.drift(1.1, 2), turn: 0.04 * b.drift(0.7, 3) }) },
      { at: [138, 118, 24, 26], joint: [128, 140], move: (b) => ({ turn: 0.22 * b.act * sin(b.t * 16) }) },
      { at: [130, 172, 14, 26], joint: [130, 150], move: (b) => ({ turn: 0.22 * sin(b.t * 2.6) }) },
      { at: [25, 205, 32, 42], joint: [55, 150], move: (b) => ({ turn: 0.05 * sin(b.t * 1.8) }) },
      { at: [80, 222, 62, 28], move: () => ({ ripple: 2.5 }) },
    ],
  },
  // Lifts the lantern to see who is there.
  senn: {
    act: { lasts: 3.6, every: 9 },
    body: (b) => ({ lean: 8 * b.drift(0.35), stretch: 0.009 * breath(b, 1.1) - 0.008 * b.music }),
    parts: [
      { at: [150, 68, 66, 88], joint: [140, 135], move: (b) => ({ turn: 0.07 * b.drift(0.35, 1) - 0.09 * b.act - 0.04 * b.near, y: 4 * b.music }) },
      { at: [165, 132, 34, 40], joint: [165, 90], move: (b) => ({ turn: 0.05 * sin(b.t * 1.2), ripple: 2 }) },
      { at: [228, 250, 66, 115], joint: [150, 200], move: (b) => ({ y: -26 * b.act + 2 * b.drift(0.6, 2) }) },
      { at: [231, 275, 50, 70], joint: [238, 212], move: (b) => ({ turn: 0.09 * sin(b.t * 1.7) + 0.07 * b.act * sin(b.t * 3.4) }) },
      { at: [65, 430, 95, 100], move: () => ({ ripple: 7 }) },
      { at: [235, 400, 30, 75], move: () => ({ ripple: 6 }) },
    ],
  },
  // Looks up from under the hat, as if to read the weather.
  tarn: {
    light: 1.35,
    act: { lasts: 3.4, every: 8 },
    body: (b) => ({ lean: 11 * b.drift(0.4), stretch: 0.012 * breath(b, 1.2) - 0.012 * b.music }),
    parts: [
      { at: [112, 62, 88, 78], joint: [125, 115], move: (b) => ({ turn: 0.07 * b.drift(0.4, 1) - 0.15 * b.act - 0.06 * b.near, y: 6 * b.music }) },
      { at: [140, 160, 24, 48], joint: [130, 108], move: (b) => ({ turn: 0.06 * sin(b.t * 1.5), ripple: 1.5 }) },
      { at: [38, 335, 46, 130], joint: [70, 200], move: (b) => ({ turn: 0.025 * b.drift(0.7, 2) }) },
      { at: [122, 258, 14, 38], joint: [122, 222], move: (b) => ({ turn: 0.18 * sin(b.t * 2) }) },
      { at: [190, 235, 24, 46], joint: [180, 185], move: (b) => ({ turn: 0.08 * b.drift(0.8, 3) - 0.14 * b.act }) },
      { at: [185, 325, 24, 52], move: () => ({ ripple: 5 }) },
    ],
  },
  // The thumbs never quite stop playing.
  wren: {
    act: { lasts: 3.6, every: 5.5 },
    body: (b) => ({ lean: 10 * b.drift(0.5) + 6 * b.act * sin(b.t * 2.4), stretch: 0.01 * breath(b, 1.4) - 0.01 * b.music }),
    parts: [
      { at: [88, 45, 54, 62], joint: [80, 92], move: (b) => ({ turn: 0.08 * b.drift(0.5, 1) + 0.09 * b.act * sin(b.t * 2.4) - 0.1 * b.near, y: 5 * b.music }) },
      { at: [71, 135, 15, 80], joint: [66, 45], move: (b) => ({ turn: 0.05 * sin(b.t * 1.5), ripple: 2 }) },
      { at: [122, 138, 50, 56], joint: [80, 165], move: (b) => ({ turn: 0.05 * b.drift(0.8, 2) + 0.05 * b.act * sin(b.t * 2.4) }) },
      { at: [118, 137, 15, 12], move: (b) => ({ y: 4 * b.act * Math.max(0, sin(b.t * 11)) }) },
      { at: [144, 135, 13, 13], move: (b) => ({ y: 4 * b.act * Math.max(0, cos(b.t * 8)) }) },
      { at: [70, 230, 20, 36], joint: [80, 190], move: (b) => ({ turn: 0.07 * sin(b.t * 1.7) }) },
      { at: [32, 225, 42, 68], move: () => ({ ripple: 4 }) },
      { at: [85, 335, 85, 55], move: () => ({ ripple: 5 }) },
    ],
  },
  // Hops. The frog lands a little later.
  tib: {
    act: { lasts: 1.5, every: 5 },
    body: (b) => ({ lean: 11 * b.drift(1), stretch: 0.014 * breath(b, 2) + 0.05 * b.act - 0.1 * b.pulses(2) * (1 - b.act) - 0.02 * b.music, hop: 34 * b.act * b.pulses(2) }),
    parts: [
      { at: [95, 62, 68, 60], joint: [88, 100], move: (b) => ({ turn: 0.1 * b.drift(0.9, 1) - 0.09 * b.near, y: 5 * b.music }) },
      { at: [95, 14, 30, 24], joint: [95, 32], move: (b) => ({ y: -9 * b.act - 4 * Math.max(0, sin(b.t * 0.9)) ** 12, turn: 0.05 * b.drift(1.2, 4) }) },
      { at: [145, 185, 28, 58], joint: [125, 135], move: (b) => ({ turn: 0.07 * b.drift(1.1, 2) - 0.13 * b.act }) },
      { at: [45, 205, 30, 60], joint: [50, 150], move: (b) => ({ turn: 0.07 * b.drift(1, 3) + 0.13 * b.act }) },
      { at: [16, 208, 26, 36], joint: [50, 172], move: (b) => ({ turn: 0.06 * sin(b.t * 2.2) }) },
    ],
  },
  // Cannot stand still: taps a foot that is always a little ahead.
  lark: {
    act: { lasts: 1.6, every: 4.2 },
    body: (b) => ({ lean: 10 * b.drift(1.1), stretch: 0.013 * breath(b, 1.9) - 0.02 * b.pulses(5) * b.act - 0.016 * b.music, hop: 4 * b.act * b.pulses(5) }),
    parts: [
      { at: [106, 48, 50, 54], joint: [104, 92], move: (b) => ({ turn: 0.08 * b.drift(0.9, 1) + 0.09 * b.act * sin(b.t * 5) - 0.06 * b.near, y: 5 * b.music }) },
      { at: [128, 142, 15, 26], joint: [127, 112], move: (b) => ({ turn: 0.13 * sin(b.t * 2.1) }) },
      { at: [58, 245, 26, 52], joint: [62, 150], move: (b) => ({ turn: 0.05 * b.drift(1, 2) + 0.07 * b.act * sin(b.t * 9) }) },
      { at: [167, 215, 20, 40], joint: [160, 140], move: (b) => ({ turn: 0.06 * b.drift(1.1, 3) }) },
    ],
  },
  // Rings the air with her mallet, just to feel the weight of it.
  hollis: {
    act: { lasts: 2.6, every: 7 },
    body: (b) => ({ lean: 9 * b.drift(0.4), stretch: 0.011 * breath(b, 1.3) - 0.012 * b.music }),
    parts: [
      { at: [100, 45, 56, 58], joint: [102, 88], move: (b) => ({ turn: 0.08 * b.drift(0.45, 1) - 0.06 * b.near, y: 5 * b.music + 4 * b.pulses(3) }) },
      { at: [196, 220, 42, 85], joint: [160, 125], move: (b) => ({ turn: 0.05 * b.drift(0.7, 2) - 0.17 * b.act + 0.16 * b.pulses(3) }) },
      { at: [26, 205, 32, 95], joint: [36, 115], move: (b) => ({ turn: 0.035 * sin(b.t * 1.4) }) },
      { at: [115, 318, 72, 48], move: () => ({ ripple: 3 }) },
    ],
  },
  // Checks the satchel again. Everything is still there. Checks once more.
  quill: {
    act: { lasts: 2.2, every: 4.5 },
    body: (b) => ({ lean: 11 * b.drift(0.8), stretch: 0.013 * breath(b, 2) - 0.012 * b.music, hop: 3 * b.act * b.pulses(2) }),
    parts: [
      { at: [122, 46, 50, 54], joint: [120, 90], move: (b) => ({ turn: 0.1 * b.drift(1, 1) + 0.15 * b.act - 0.08 * b.near, y: 4 * b.music }) },
      { at: [98, 125, 92, 48], move: () => ({ ripple: 3 }) },
      { at: [48, 250, 58, 66], joint: [85, 190], move: (b) => ({ turn: 0.05 * sin(b.t * 1.9) + 0.07 * b.act * sin(b.t * 10) }) },
      { at: [22, 215, 24, 24], joint: [35, 240], move: (b) => ({ y: -7 * b.pulses(3), turn: 0.06 * sin(b.t * 2.4) }) },
    ],
  },
  // Listens with the feet. The head sinks, and comes up again just in time.
  fenn: {
    act: { lasts: 4.2, every: 7 },
    body: (b) => ({ lean: 6 * b.drift(0.35), stretch: 0.013 * breath(b, 1.05) - 0.016 * b.act - 0.02 * b.music }),
    parts: [
      { at: [112, 58, 62, 66], joint: [105, 105], move: (b) => ({ turn: 0.05 * b.drift(0.4, 1) + 0.12 * b.act - 0.06 * b.near, y: 8 * b.act + 6 * b.music }) },
      { at: [118, 130, 38, 48], joint: [118, 92], move: (b) => ({ turn: 0.05 * sin(b.t * 1.2), ripple: 2 }) },
      { at: [70, 225, 62, 34], move: () => ({ ripple: 3 }) },
    ],
  },
  // Slow and broad. Lifts his chin to look across at the other side.
  lin: {
    act: { lasts: 3.6, every: 7 },
    body: (b) => ({ lean: 7 * b.drift(0.35), stretch: 0.013 * breath(b, 1.1) - 0.012 * b.music }),
    parts: [
      { at: [116, 48, 52, 62], joint: [110, 88], move: (b) => ({ turn: 0.06 * b.drift(0.4, 1) - 0.1 * b.act - 0.05 * b.near, y: 5 * b.music }) },
      { at: [70, 58, 14, 26], joint: [78, 42], move: (b) => ({ turn: 0.1 * sin(b.t * 1.6) }) },
      { at: [36, 200, 36, 100], joint: [44, 105], move: (b) => ({ turn: 0.035 * b.drift(0.6, 2) + 0.04 * b.act }) },
      { at: [110, 305, 92, 42], move: () => ({ ripple: 3 }) },
    ],
  },
  // Cannot stand still. Counts a tune with her head.
  rin: {
    act: { lasts: 2.2, every: 5 },
    body: (b) => ({ lean: 10 * b.drift(0.8), stretch: 0.012 * breath(b, 1.7) - 0.012 * b.music, hop: 2 * b.act * b.pulses(3) }),
    parts: [
      { at: [98, 45, 48, 58], joint: [95, 88], move: (b) => ({ turn: 0.09 * b.drift(0.8, 1) + 0.07 * b.act * sin(b.t * 6) - 0.07 * b.near, y: 5 * b.music }) },
      { at: [52, 46, 12, 28], joint: [62, 26], move: (b) => ({ turn: 0.16 * sin(b.t * 2.3) }) },
      { at: [34, 170, 34, 85], joint: [45, 100], move: (b) => ({ turn: 0.03 * b.drift(0.9, 2) }) },
      { at: [90, 272, 76, 34], move: () => ({ ripple: 2.5 }) },
    ],
  },
  // Rocks from foot to foot, like somebody on a boat. Laughs from the belly.
  marlo: {
    act: { lasts: 2.4, every: 6 },
    body: (b) => ({ lean: 12 * sin(b.t * 0.9), stretch: 0.014 * breath(b, 1.2) - 0.014 * b.music, hop: 3 * b.act * b.pulses(4) }),
    parts: [
      { at: [122, 50, 50, 62], joint: [118, 92], move: (b) => ({ turn: 0.05 * b.drift(0.5, 1) - 0.1 * b.act - 0.06 * b.near, y: 5 * b.music }) },
      { at: [82, 250, 26, 28], joint: [82, 224], move: (b) => ({ turn: 0.22 * sin(b.t * 0.9 + 0.6) }) },
      { at: [30, 215, 32, 95], joint: [42, 115], move: (b) => ({ turn: 0.035 * b.drift(0.7, 2) }) },
      { at: [105, 300, 92, 34], move: () => ({ ripple: 2.5 }) },
    ],
  },
  // Stands very still, and lets only the braid swing.
  nerea: {
    act: { lasts: 3, every: 6.5 },
    body: (b) => ({ lean: 6 * b.drift(0.4), stretch: 0.012 * breath(b, 1.2) - 0.012 * b.music }),
    parts: [
      { at: [92, 45, 48, 56], joint: [92, 84], move: (b) => ({ turn: 0.06 * b.drift(0.5, 1) + 0.12 * b.act - 0.06 * b.near, y: 5 * b.act + 5 * b.music }) },
      { at: [82, 128, 15, 40], joint: [74, 88], move: (b) => ({ turn: 0.1 * sin(b.t * 1.5) }) },
      { at: [28, 220, 28, 80], joint: [36, 130], move: (b) => ({ turn: 0.05 * b.act * sin(b.t * 5) + 0.025 * b.drift(0.7, 2) }) },
      { at: [88, 292, 54, 36], move: () => ({ ripple: 2.5 }) },
    ],
  },
  // Upright as a door. Only the keys may move, and they are wrapped in wool.
  maren: {
    act: { lasts: 2.6, every: 7 },
    body: (b) => ({ lean: 5 * b.drift(0.4), stretch: 0.012 * breath(b, 1.1) - 0.012 * b.music }),
    parts: [
      { at: [82, 48, 46, 56], joint: [85, 88], move: (b) => ({ turn: 0.05 * b.drift(0.45, 1) + 0.13 * b.act * sin(b.t * 2.4) - 0.05 * b.near, y: 6 * b.music }) },
      { at: [66, 238, 22, 34], joint: [68, 210], move: (b) => ({ turn: 0.13 * sin(b.t * 1.7) + 0.1 * b.act * sin(b.t * 9) }) },
      { at: [82, 335, 80, 32], move: () => ({ ripple: 2.5 }) },
    ],
  },
  // Always has a tune in the shoulders.
  juno: {
    act: { lasts: 3, every: 5 },
    body: (b) => ({ lean: 11 * b.drift(0.8), stretch: 0.014 * breath(b, 1.6) - 0.02 * b.pulses(4) * b.act - 0.016 * b.music, hop: 3 * b.act * b.pulses(3) }),
    parts: [
      { at: [72, 52, 66, 60], joint: [75, 95], move: (b) => ({ turn: 0.07 * b.drift(0.8, 1) + 0.1 * b.act * sin(b.t * 4) - 0.06 * b.near, y: 6 * b.music }) },
      { at: [72, 16, 62, 24], move: () => ({ ripple: 2.5 }) },
      { at: [64, 242, 32, 26], joint: [62, 215], move: (b) => ({ turn: 0.12 * sin(b.t * 2.1) }) },
      { at: [22, 215, 28, 85], joint: [32, 120], move: (b) => ({ turn: 0.045 * b.drift(0.9, 2) }) },
    ],
  },
  // The hands remember more than the face lets on.
  vesper: {
    act: { lasts: 2.8, every: 6 },
    body: (b) => ({ lean: 6 * b.drift(0.35), stretch: 0.013 * breath(b, 1) - 0.012 * b.music }),
    parts: [
      { at: [88, 48, 48, 60], joint: [88, 88], move: (b) => ({ turn: 0.05 * b.drift(0.4, 1) + 0.09 * b.act - 0.06 * b.near, y: 4 * b.act + 5 * b.music }) },
      { at: [64, 90, 22, 34], joint: [66, 58], move: (b) => ({ turn: 0.06 * sin(b.t * 1.2), ripple: 1.5 }) },
      { at: [28, 215, 28, 75], joint: [34, 120], move: (b) => ({ turn: 0.03 * b.drift(0.6, 2) + 0.05 * b.act * sin(b.t * 6) }) },
      { at: [32, 278, 14, 20], joint: [32, 255], move: (b) => ({ turn: 0.12 * b.act * sin(b.t * 10) }) },
    ],
  },
  // Looks at a page that is not there, finds a mistake in it, and winces.
  perrin: {
    act: { lasts: 1.6, every: 4 },
    body: (b) => ({ lean: 9 * b.drift(0.9), stretch: 0.013 * breath(b, 1.9) - 0.018 * b.act - 0.012 * b.music }),
    parts: [
      { at: [82, 45, 50, 58], joint: [82, 90], move: (b) => ({ turn: 0.08 * b.drift(0.9, 1) + 0.12 * b.act * sin(b.t * 9) - 0.07 * b.near, y: 6 * b.act + 5 * b.music }) },
      { at: [24, 200, 26, 85], joint: [34, 110], move: (b) => ({ turn: 0.04 * b.drift(1, 2) - 0.06 * b.act }) },
      { at: [50, 215, 16, 22], joint: [50, 196], move: (b) => ({ turn: 0.12 * sin(b.t * 2.2) }) },
      { at: [76, 288, 60, 34], move: () => ({ ripple: 3 }) },
    ],
  },
  // Tilts her head at a sign that is not there yet.
  nima: {
    act: { lasts: 1.8, every: 4.5 },
    body: (b) => ({ lean: 11 * b.drift(1), stretch: 0.014 * breath(b, 2) + 0.03 * b.act - 0.02 * b.music, hop: 9 * b.act * b.pulses(2) }),
    parts: [
      { at: [86, 50, 48, 58], joint: [86, 92], move: (b) => ({ turn: 0.1 * b.drift(0.9, 1) + 0.14 * b.act - 0.08 * b.near, y: 5 * b.music }) },
      { at: [66, 122, 14, 42], joint: [66, 88], move: (b) => ({ turn: 0.12 * sin(b.t * 2.2) }) },
      { at: [110, 122, 14, 40], joint: [110, 88], move: (b) => ({ turn: 0.12 * sin(b.t * 2.2 + 0.7) }) },
      { at: [76, 180, 78, 60], move: () => ({ ripple: 3 }) },
      { at: [142, 215, 16, 34], joint: [138, 185], move: (b) => ({ turn: 0.1 * b.drift(1.1, 3) - 0.2 * b.act }) },
    ],
  },
};

const talking = (at: Part['at'], far: number): Part => ({ at, move: (b) => ({ y: far * b.talk }) });
const face = (at: Part['at'], joint: Part['joint'], more = 1): Part => ({
  at, joint: joint!, move: (b) => ({ turn: more * (0.028 * b.drift(0.5, 1) + 0.022 * b.act), y: more * (1.6 * b.drift(0.7, 3) + 2.6 * b.act + 3 * b.music) }),
});
const upright = (far: number): Rig['body'] => (b) => ({ lean: far * b.drift(0.4), stretch: 0.007 * breath(b, 1.4) });

/** The large faces beside the words. They breathe, blink, nod and speak. */
export const FACES: Record<string, Rig & { /** Width on the screen, and where it stands. */ wide: number; shift?: [number, number] }> = {
  odile: { wide: 235, act: { lasts: 1.8, every: 5 }, body: upright(4), eyes: [[194, 111, 9, 5], [233, 105, 7, 5]], parts: [
    { at: [60, 200, 66, 100], joint: [120, 180], move: (b) => ({ turn: 0.02 * sin(b.t * 1.2) }) }, face([180, 85, 95, 115], [175, 185], 0.9), talking([213, 150, 26, 15], 2.8)] },
  moss: { wide: 300, act: { lasts: 2.6, every: 7 }, body: upright(5), eyes: [[232, 88, 11, 5], [272, 85, 9, 5]], parts: [
    face([230, 95, 100, 125], [235, 200], 0.9), talking([255, 150, 42, 34], 3.6)] },
  brill: { wide: 270, act: { lasts: 1.6, every: 5 }, body: upright(4), eyes: [[91, 47, 8, 4], [116, 42, 9, 4.5]], parts: [
    face([112, 45, 66, 82], [110, 100]), talking([105, 73, 20, 14], 2.2), { at: [146, 270, 26, 42], joint: [146, 228], move: (b) => ({ turn: 0.06 * sin(b.t * 2) }) }] },
  barto: { wide: 290, act: { lasts: 1.8, every: 5 }, body: upright(6), eyes: [[222, 242, 9, 5], [253, 234, 7, 6]], parts: [
    { at: [150, 100, 180, 120], joint: [180, 250], move: (b) => ({ turn: 0.02 * sin(b.t * 1.1) }) }, face([225, 235, 90, 95], [225, 320]), talking([232, 286, 42, 28], 3.6),
    { at: [337, 210, 26, 48], joint: [337, 160], move: (b) => ({ turn: 0.16 * sin(b.t * 2.2) }) }, { at: [84, 260, 20, 26], joint: [84, 235], move: (b) => ({ turn: 0.16 * sin(b.t * 2.5) }) }] },
  pim: { wide: 230, act: { lasts: 1.3, every: 4 }, body: upright(4), cheek: true, eyes: [[77, 63, 8, 6], [102, 67, 7.5, 6]], parts: [
    face([80, 50, 66, 62], [85, 100], 1.3), talking([88, 90, 17, 10], 2), { at: [120, 160, 48, 36], joint: [90, 180], move: (b) => ({ y: -7 * b.act + b.drift(1, 2) }) }] },
  senn: { wide: 270, act: { lasts: 2.4, every: 7 }, body: upright(3), eyes: [[115, 51, 7, 3], [134, 53, 6, 3]], parts: [
    face([125, 60, 62, 82], [120, 115], 0.8), talking([127, 80, 13, 11], 1.6), { at: [87, 262, 36, 66], joint: [87, 200], move: (b) => ({ turn: 0.06 * sin(b.t * 1.5) }) }] },
  tarn: { wide: 270, act: { lasts: 2, every: 6 }, body: upright(7), eyes: [[262, 116, 11, 5], [307, 124, 10, 5]], parts: [
    face([255, 105, 175, 145], [250, 225], 1), talking([272, 180, 44, 28], 4.5)] },
  wren: { wide: 250, act: { lasts: 2, every: 5 }, body: upright(7), eyes: [[194, 104, 12, 7], [238, 114, 11, 7]], parts: [
    face([205, 105, 120, 150], [195, 225], 1), talking([206, 168, 32, 18], 3.4), { at: [330, 385, 90, 80], joint: [240, 430], move: (b) => ({ turn: 0.025 * b.drift(0.8, 2), y: 3 * b.act }) }] },
  tib: { wide: 215, act: { lasts: 1.3, every: 4 }, body: upright(9), eyes: [[171, 152, 12, 7], [222, 160, 11, 6]], parts: [
    face([185, 120, 150, 155], [190, 240], 1.5), { at: [185, 30, 70, 46], joint: [185, 62], move: (b) => ({ y: -9 * Math.max(0, sin(b.t * 1.1)) ** 10 }) }, talking([190, 216, 40, 22], 4.6)] },
  lark: { wide: 270, act: { lasts: 1.2, every: 3.4 }, body: upright(8), eyes: [[238, 118, 12, 6], [281, 115, 10, 6]], parts: [
    face([250, 95, 110, 110], [235, 185], 1.4), talking([265, 159, 28, 14], 3), { at: [262, 292, 26, 48], joint: [262, 235], move: (b) => ({ turn: 0.06 * sin(b.t * 1.8) }) }] },
  hollis: { wide: 260, act: { lasts: 1.8, every: 5 }, body: upright(6), eyes: [[187, 101, 13, 6], [232, 98, 11, 6]], parts: [
    face([180, 85, 92, 118], [180, 195]), talking([210, 143, 32, 20], 3.6), { at: [310, 215, 62, 135], joint: [325, 340], move: (b) => ({ turn: 0.03 * b.drift(0.6, 2) - 0.07 * b.act }) }] },
  quill: { wide: 240, act: { lasts: 1.3, every: 3.5 }, body: upright(8), eyes: [[221, 102, 10, 7], [262, 100, 9, 7]], parts: [
    face([215, 80, 100, 112], [212, 175], 1.3), talking([238, 137, 26, 15], 3.2), { at: [42, 430, 58, 60], joint: [110, 460], move: (b) => ({ turn: 0.04 * b.drift(0.9, 2), y: 3 * b.act }) }] },
  fenn: { wide: 265, act: { lasts: 2.8, every: 6 }, body: upright(5), eyes: [[233, 137, 13, 6], [276, 135, 10, 6]], parts: [
    face([230, 120, 125, 145], [220, 235]), talking([256, 205, 52, 30], 4), { at: [252, 262, 56, 60], joint: [252, 200], move: (b) => ({ turn: 0.04 * sin(b.t * 1.3), ripple: 2 }) }] },
  lin: { wide: 265, act: { lasts: 2.2, every: 6 }, body: upright(5), eyes: [[232, 102, 11, 5], [268, 100, 9, 5]], parts: [
    face([215, 90, 100, 130], [205, 200], 0.9), talking([247, 160, 36, 30], 3.6)] },
  rin: { wide: 245, act: { lasts: 1.5, every: 4 }, body: upright(7), eyes: [[212, 135, 12, 6], [250, 130, 9, 6]], parts: [
    face([190, 100, 110, 130], [200, 215], 1.1), { at: [100, 110, 26, 60], joint: [125, 60], move: (b) => ({ turn: 0.08 * sin(b.t * 2.1) }) }, talking([230, 180, 30, 18], 3.2)] },
  marlo: { wide: 285, act: { lasts: 1.8, every: 5 }, body: upright(8), eyes: [[177, 81, 9, 4], [209, 78, 8, 4]], parts: [
    face([175, 80, 88, 105], [165, 165], 1.1), talking([190, 114, 26, 16], 3), { at: [128, 388, 30, 34], joint: [128, 352], move: (b) => ({ turn: 0.1 * sin(b.t * 1.3) }) }] },
  nerea: { wide: 250, act: { lasts: 2.2, every: 6 }, body: upright(4), eyes: [[161, 83, 9, 5], [192, 80, 7, 5]], parts: [
    face([165, 80, 85, 105], [155, 160], 0.9), talking([175, 119, 22, 13], 2.6), { at: [128, 220, 24, 60], joint: [118, 160], move: (b) => ({ turn: 0.05 * sin(b.t * 1.5) }) }] },
  maren: { wide: 257, act: { lasts: 2, every: 6 }, body: upright(4), eyes: [[142, 79, 9, 5], [173, 76, 7, 5]], parts: [
    face([140, 80, 85, 100], [140, 150], 0.8), talking([157, 114, 22, 13], 2.5), { at: [105, 400, 44, 50], joint: [110, 350], move: (b) => ({ turn: 0.07 * sin(b.t * 1.5) }) }] },
  juno: { wide: 251, act: { lasts: 1.8, every: 4.5 }, body: upright(8), eyes: [[139, 104, 9, 5], [173, 103, 7, 5]], parts: [
    face([135, 90, 105, 105], [140, 165], 1.3), talking([155, 137, 23, 13], 2.8)] },
  vesper: { wide: 246, act: { lasts: 2.4, every: 6 }, body: upright(4), eyes: [[147, 75, 9, 5], [177, 73, 7, 5]], parts: [
    face([145, 75, 85, 100], [145, 150], 0.8), talking([160, 111, 20, 12], 2.3), { at: [78, 120, 26, 45], joint: [85, 70], move: (b) => ({ turn: 0.04 * sin(b.t * 1.2) }) }] },
  perrin: { wide: 235, act: { lasts: 1.2, every: 3.5 }, body: upright(7), eyes: [[164, 95, 8, 5], [196, 93, 7, 5]], parts: [
    face([165, 85, 85, 105], [160, 165], 1.4), talking([177, 133, 20, 12], 2.6)] },
  nima: { wide: 235, act: { lasts: 1.3, every: 3.5 }, body: upright(8), eyes: [[201, 145, 14, 8], [250, 136, 11, 8]], parts: [
    face([195, 110, 115, 125], [200, 215], 1.4), { at: [165, 290, 28, 90], joint: [150, 200], move: (b) => ({ turn: 0.05 * sin(b.t * 1.9) }) }, { at: [278, 270, 24, 80], joint: [265, 195], move: (b) => ({ turn: 0.05 * sin(b.t * 1.9 + 0.6) }) }, talking([223, 186, 28, 16], 3.4)] },
  kit: { wide: 230, shift: [8, 34], act: { lasts: 1.4, every: 4 }, body: upright(8), eyes: [[81, 197, 17, 18], [173, 203, 22, 18]], parts: [
    { at: [330, 370, 110, 145], joint: [235, 480], move: (b) => ({ turn: 0.07 * sin(b.t * 1.9) + 0.05 * b.act * sin(b.t * 7) }) },
    face([125, 150, 170, 180], [130, 300], 1.4), { at: [45, 50, 42, 62], joint: [62, 110], move: (b) => ({ turn: -0.2 * Math.max(0, sin(b.t * 0.7)) ** 20 }) },
    { at: [250, 60, 48, 72], joint: [232, 118], move: (b) => ({ turn: 0.18 * Math.max(0, sin(b.t * 0.53 + 2)) ** 20 }) }, { at: [288, 148, 38, 42], joint: [262, 178], move: (b) => ({ turn: 0.1 * sin(b.t * 2.3) }) },
    talking([115, 264, 36, 20], 5)] },
};
