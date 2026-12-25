/**
 * The score. Every cue is a loop in three layers of equal length:
 *   base  always there, the breath of the place
 *   tune  joins when the first people have been helped
 *   full  joins when the place wakes up
 * Lines are written "E5:1.5 r:1", one string for each bar.
 */
const V = { // sound, level, place from left to right, how much hall
  strings: { program: 48, volume: 84, pan: 58, hall: 70 },
  slow: { program: 49, volume: 92, pan: 70, hall: 80 },
  cello: { program: 42, volume: 84, pan: 82, hall: 60 },
  bass: { program: 43, volume: 88, pan: 74, hall: 40 },
  pizz: { program: 45, volume: 92, pan: 50, hall: 60 },
  harp: { program: 46, volume: 92, pan: 40, hall: 70 },
  choir: { program: 52, volume: 62, pan: 64, hall: 95 },
  horn: { program: 60, volume: 72, pan: 44, hall: 85 },
  oboe: { program: 68, volume: 62, pan: 60, hall: 75 },
  bassoon: { program: 70, volume: 76, pan: 72, hall: 60 },
  clarinet: { program: 71, volume: 78, pan: 56, hall: 70 },
  flute: { program: 73, volume: 76, pan: 68, hall: 80 },
  celesta: { program: 8, volume: 72, pan: 84, hall: 85 },
  warm: { program: 89, volume: 48, pan: 64, hall: 80 },
  timpani: { program: 47, volume: 78, pan: 64, hall: 80 },
};
const line = (voice, bars, velocity = 74, shift = 0) => ({ ...V[voice], kind: 'line', bars, velocity, shift });
const pad = (voice, velocity = 60, low = 55, high = 74) => ({ ...V[voice], kind: 'pad', velocity, low, high });
const bass = (voice, velocity = 66, shift = 0) => ({ ...V[voice], kind: 'bass', velocity, shift });
/** Steps of the chord, two to a beat. A dot is a rest. */
const roll = (voice, pattern, velocity = 58, low = 60) => ({ ...V[voice], kind: 'roll', pattern, velocity, low });
const hits = (voice, pattern, velocity = 60) => ({ ...V[voice], kind: 'hits', pattern, velocity });

const theme = [
  'E5:1.5 G5:.5 A5:1 G5:1', 'E5:2 D5:1 C5:1', 'D5:1.5 E5:.5 G5:1 E5:1', 'D5:3 r:1',
  'E5:1.5 G5:.5 A5:1 C6:1', 'G5:2 E5:1 C5:1', 'D5:1 F5:1 E5:1 D5:1', 'D5:3 G4:1',
  'C5:1.5 D5:.5 E5:1 A5:1', 'A5:2 G5:1 F5:1', 'G5:1.5 E5:.5 C5:2', 'D5:3 r:1',
  'A5:1 G5:1 F5:1 C5:1', 'E5:2 G5:2', 'F5:1 E5:1 D5:1 A4:1', 'C5:2 D5:2',
];
const themeUnder = ['G4:4', 'E4:2 G4:2', 'B3:4', 'D4:2 B3:2', 'A4:4', 'G4:4', 'F4:2 A4:2', 'G4:4', 'E4:4', 'F4:2 A4:2', 'E4:4', 'D4:2 B3:2', 'A4:4', 'B4:4', 'A4:2 F4:2', 'G4:4'];
const bridge = [
  'C5:2 A4:1 C5:1', 'G4:3 r:1', 'F4:1 A4:1 E5:2', 'C5:3 r:1', 'D5:2 F5:1 D5:1', 'C5:3 A4:1',
  'Bb4:1 D5:1 G4:2', 'G4:3 r:1', 'A4:1.5 D5:.5 E5:2', 'F5:2 D5:2', 'C5:1 A4:1 F4:2', 'G4:4',
];
const hollow = ['r:2 E4:1 B4:1', 'C5:3 A4:1', 'G4:4', 'B4:3 r:1', 'F4:1 A4:1 E5:2', 'C5:4', 'D5:2 B4:2', 'G#4:4'];
const marsh = [
  'F#5:1.5 E5:.5 D5:2', 'A4:1 D5:1 F#5:2', 'G5:1.5 F#5:.5 D5:2', 'E5:3 r:1',
  'F#5:1.5 E5:.5 D5:1 A5:1', 'A5:2 F#5:1 E5:1', 'D5:1 E5:1 F#5:1 B4:1', 'A4:3 r:1',
  'D5:1.5 E5:.5 F#5:2', 'G5:1 F#5:1 D5:2', 'A5:1.5 F#5:.5 D5:2', 'E5:1 G5:1 E5:2',
  'B5:2 A5:1 G5:1', 'F#5:2 D5:2', 'E5:1 F#5:1 G5:1 E5:1', 'E5:2 D5:2',
];
const mere = ['r:2 B4:1 E5:1', 'G5:3 E5:1', 'D5:4', 'F#5:3 r:1', 'G5:1 E5:1 B4:2', 'C5:2 E5:2', 'E5:2 F#5:2', 'D#5:4'];
const wood = [
  'C5:1 D5:1 E5:1 C5:1', 'A4:2 r:2', 'E5:1 F5:1 A5:2', 'G5:3 r:1',
  'A5:1.5 G5:.5 F5:1 E5:1', 'D5:2 F5:2', 'E5:1 C5:1 A4:1 G4:1', 'D5:3 r:1',
  'C5:1 D5:1 E5:1 G5:1', 'A5:2 E5:2', 'F5:1.5 E5:.5 D5:1 C5:1', 'D5:2 G4:2',
  'E5:1 F5:1 G5:1 C6:1', 'A5:2 F5:2', 'E5:1.5 D5:.5 C5:1 D5:1', 'C5:4',
];
/** The second voice answers one bar later, like the bells. */
const woodAnswer = [
  'r:4', 'C4:1 D4:1 E4:1 C4:1', 'A3:2 r:2', 'E4:1 F4:1 G4:2',
  'r:4', 'A4:1.5 G4:.5 F4:1 D4:1', 'C4:2 E4:2', 'G4:1 F4:1 D4:1 B3:1',
  'r:4', 'C4:1 D4:1 E4:1 G4:1', 'A4:2 F4:2', 'B3:1 D4:1 G4:2',
  'r:4', 'F4:1 E4:1 D4:1 F4:1', 'G4:2 E4:1 G4:1', 'E4:2 G4:2',
];
const crown = ['r:1 F5:1 E5:1 D5:1', 'F5:2 A4:2', 'G5:1.5 F5:.5 D5:2', 'E5:3 r:1', 'D5:1 F5:1 A5:2', 'G5:2 D5:2', 'F5:1 E5:1 D5:1 E5:1', 'C#5:4'];
/** Under the theme of the village, now that it has come home: a voice that waits, and answers. */
const palaceUnder = [
  'G4:2 C5:2', 'C5:1 B4:1 A4:2', 'B4:2 D5:2', 'C5:2 B4:2', 'A4:2 C5:2', 'C5:1 B4:1 G4:2', 'A4:2 F4:2', 'B4:2 D5:2',
  'A4:2 C5:2', 'C5:2 A4:2', 'C5:2 G4:2', 'B4:2 G4:2', 'C5:2 A4:2', 'B4:2 G4:2', 'A4:1 F4:1 D4:2', 'E4:2 D4:2',
];
/** The same tune, as somebody remembers it who has not played for a long time. */
const hall = ['r:2 E5:1 G5:1', 'A5:2 G5:2', 'E5:3 r:1', 'D5:1 C5:1 A4:2', 'r:2 A4:1 C5:1', 'D5:2 F5:2', 'E5:2 D5:1 B4:1', 'C5:4'];
const battle = [
  'A4:1 C5:.5 E5:.5 D5:1 C5:1', 'B4:1.5 C5:.5 A4:2', 'A4:1 C5:.5 F5:.5 E5:1 C5:1', 'B4:3 r:1',
  'E5:1 D5:.5 C5:.5 A4:2', 'G4:1 C5:1 E5:2', 'F5:1 E5:.5 D5:.5 A4:2', 'G#4:1 B4:1 E4:2',
  'A4:1 C5:1 F5:2', 'G5:1 F5:.5 E5:.5 D5:2', 'E5:1.5 D5:.5 C5:2', 'C5:1 B4:1 A4:2',
  'D5:1 F5:.5 E5:.5 D5:2', 'C5:1 B4:1 C5:1 E5:1', 'D5:1 B4:1 G#4:2', 'A4:3 r:1',
];
const answer = (bars, from) => bars.map((b, i) => (i % 8 >= from ? b : 'r:4'));

/** Two lines that open and close like a pair of hands. */
const peaks = [
  'G4:1 B4:1 D5:2', 'E5:1.5 D5:.5 B4:2', 'C5:1 E5:1 G5:2', 'F#5:1 E5:1 D5:2',
  'D5:1 G5:1 B5:2', 'A5:1 G5:1 E5:2', 'C5:1 D5:1 E5:1 C5:1', 'D5:3 r:1',
  'G5:1.5 F#5:.5 D5:2', 'F#5:1 E5:1 D5:1 B4:1', 'E5:1 G5:1 C6:2', 'B5:2 G5:2',
  'A5:1 G5:1 E5:1 C5:1', 'D5:1 F#5:1 A5:2', 'G5:1.5 F#5:.5 E5:2', 'D5:4',
];
const peaksUnder = [
  'G4:1 D4:1 B3:2', 'B3:1.5 D4:.5 E4:2', 'G4:1 E4:1 C4:2', 'A3:1 C4:1 D4:2',
  'G4:1 D4:1 B3:2', 'C4:1 E4:1 G4:2', 'A3:1 B3:1 C4:1 E4:1', 'D4:3 r:1',
  'B3:1.5 D4:.5 G4:2', 'D4:1 F#4:1 A4:1 F#4:1', 'G4:1 E4:1 C4:2', 'D4:2 B3:2',
  'C4:1 E4:1 G4:1 E4:1', 'A4:1 F#4:1 D4:2', 'B3:1.5 D4:.5 E4:2', 'G4:2 A4:2',
];
/** Early light: a tune that a beginner could almost whistle along. */
const valley = [
  'C5:1 F5:1 A5:2', 'G5:1.5 F5:.5 D5:2', 'D5:1 F5:1 A5:1 F5:1', 'G5:3 r:1',
  'C5:1 F5:1 A5:1 C6:1', 'A5:2 F5:2', 'G5:1 F5:1 D5:1 F5:1', 'G5:3 r:1',
  'A5:1.5 G5:.5 F5:2', 'D5:1 F5:1 A5:2', 'A5:1 G5:1 F5:1 C5:1', 'E5:2 G5:2',
  'F5:1 D5:1 Bb4:2', 'C5:1 F5:1 A5:2', 'Bb5:1 A5:1 G5:1 D5:1', 'F5:4',
];
const valleyUnder = ['A4:4', 'F4:2 A4:2', 'F4:4', 'E4:2 G4:2', 'A4:4', 'F4:4', 'Bb4:2 G4:2', 'F4:2 G4:2', 'F4:4', 'F4:2 D4:2', 'A4:4', 'G4:4', 'D4:2 F4:2', 'A4:2 F4:2', 'G4:2 Bb4:2', 'A4:4'];
const eyrie = ['r:2 B4:1 G5:1', 'E5:3 r:1', 'D5:2 B4:2', 'C5:3 r:1', 'r:2 B4:1 B5:1', 'G5:3 E5:1', 'C5:2 E5:2', 'F#5:3 r:1'];

/** A sea that has forgotten how to move, and remembers it bar by bar. */
const tide = [
  'E5:2 C5:1 G4:1', 'A4:3 r:1', 'F5:2 E5:1 C5:1', 'D5:3 r:1',
  'E5:1 G5:1 C6:2', 'B5:1 A5:1 E5:2', 'F5:1 A5:1 G5:1 F5:1', 'D5:4',
  'G5:2 E5:1 C5:1', 'E5:1 D5:1 A4:2', 'A4:1 C5:1 F5:2', 'G5:1 F5:1 D5:2',
  'E5:1.5 G5:.5 C6:2', 'A5:2 E5:2', 'F5:1 E5:1 D5:1 B4:1', 'C5:4',
];
const tideUnder = [
  'C4:2 E4:2', 'E4:1 C4:1 A3:2', 'A3:2 C4:2', 'B3:1 D4:1 G4:2',
  'G4:2 E4:2', 'C4:1 E4:1 A4:2', 'C4:2 A3:2', 'B3:2 G3:2',
  'E4:2 G4:2', 'C4:2 E4:2', 'F4:2 A4:2', 'D4:2 B3:2',
  'E4:2 C4:2', 'E4:1 C4:1 A3:2', 'A3:2 D4:1 F4:1', 'E4:4',
];
const light = ['r:1 A4:1 C5:1 D5:1', 'E5:3 r:1', 'F5:1 E5:1 C5:2', 'A4:3 r:1', 'r:1 D5:1 F5:1 A5:1', 'G5:2 E5:2', 'F5:1 E5:1 D5:1 C5:1', 'B4:3 r:1'];

/** The fair behind the mill, a little out of breath. */
const fair = [
  'C5:.5 F5:.5 A5:1 G5:.5 F5:.5 A5:1', 'G5:.5 E5:.5 C5:1 D5:.5 E5:.5 C5:1', 'F5:.5 G5:.5 A5:1 C6:1 A5:1', 'Bb5:1 F5:1 D5:2',
  'C5:.5 F5:.5 A5:1 G5:.5 F5:.5 C5:1', 'E5:1 G5:1 Bb5:1 G5:1', 'A5:1 F5:1 C5:1 A4:1', 'G4:1 C5:1 C5:1 r:1',
  'D5:.5 F5:.5 Bb5:1 A5:.5 Bb5:.5 F5:1', 'A5:1 F5:1 C5:2', 'Bb4:.5 D5:.5 G5:1 F5:.5 D5:.5 Bb4:1', 'C5:1 E5:1 G5:2',
  'A5:.5 Bb5:.5 C6:1 A5:1 F5:1', 'D5:1 F5:1 Bb5:2', 'G5:1 E5:1 D5:1 E5:1', 'F5:1 C5:1 F5:1 r:1',
];
const fairUnder = [
  'A4:2 F4:2', 'G4:2 E4:2', 'A4:2 C5:2', 'D4:2 F4:2', 'A4:2 C5:2', 'Bb4:2 G4:2', 'F4:2 A4:2', 'E4:3 r:1',
  'F4:2 D4:2', 'F4:2 A4:2', 'G4:2 D4:2', 'E4:2 G4:2', 'F4:2 A4:2', 'F4:2 D4:2', 'E4:2 G4:2', 'A4:3 r:1',
];

/** For the great ones, once they change: the same key as the battle, wide awake, and turning to the light. */
const boss = [
  'A4:.5 B4:.5 C5:1 E5:1.5 D5:.5', 'C5:1 B4:.5 A4:.5 E4:2', 'F4:.5 A4:.5 C5:1 F5:1.5 E5:.5', 'D5:1 C5:.5 B4:.5 G4:2',
  'A4:.5 C5:.5 E5:1 A5:1.5 G5:.5', 'F5:1 E5:.5 D5:.5 C5:2', 'D5:1 F5:1 E5:1 D5:1', 'E5:3 r:1',
  'C5:.5 E5:.5 G5:1 C6:1.5 B5:.5', 'A5:1 G5:.5 E5:.5 D5:2', 'F5:.5 A5:.5 C6:1 A5:1.5 G5:.5', 'G5:1 E5:1 C5:2',
  'A5:1.5 G5:.5 F5:1 E5:1', 'D5:1 E5:1 F5:1 A5:1', 'G#5:1 E5:1 B4:1 E5:1', 'A5:3 r:1',
];

export const CUES = {
  boss: {
    bpm: 108,
    chords: 'Am Am/G F G Am F Dm E7 C G/B F C/E F Dm E7 Am',
    base: [roll('pizz', '0 2 3 2 1 2 3 2', 64, 57), bass('pizz', 78, -12), pad('slow', 48, 55, 72), hits('bass', 'b . b . f . b .', 66), hits('timpani', 'b . . b f . . .', 54)],
    tune: [line('horn', boss, 66, -12), line('clarinet', boss, 66)],
    full: [line('strings', boss, 74), line('flute', boss, 62), pad('choir', 52, 57, 74), roll('celesta', '. 3 . 4 . 5 . 4', 42, 69), pad('horn', 50, 52, 66)],
  },
  fair: {
    bpm: 92,
    chords: 'F C7 F Bb F/C C7 F C7 Bb F/A Gm7 C7 F Bb C7 F',
    base: [pad('warm', 44, 52, 70), bass('pizz', 66), roll('pizz', '. . 2 . . . 2 .', 56, 53), roll('harp', '0 . 2 . 3 . 2 .', 48, 57), hits('celesta', '. . . . . . 4 .', 36)],
    tune: [line('clarinet', fair.map((b, i) => (i < 8 ? b : 'r:4')), 68), line('flute', fair.map((b, i) => (i >= 8 ? b : 'r:4')), 68), line('bassoon', fairUnder, 50, -12)],
    full: [line('strings', fair, 60), line('horn', fairUnder, 48), pad('slow', 44, 53, 70), roll('celesta', '. 1 . 3 . 4 . 3', 34, 69), hits('timpani', 'b . . . f . . .', 34)],
  },
  tide: {
    bpm: 60,
    chords: 'Cadd9 Am7 Fmaj7 G C/E Am7 Dm7 Gsus4 Cadd9 Am9 Fmaj7 G/B C/G Am7 Dm7 Cadd9',
    base: [pad('slow', 48, 52, 71), pad('warm', 44, 50, 68), bass('cello', 54), roll('harp', '0 2 3 4 5 4 3 2', 48, 55), hits('celesta', '. . . . . . 5 .', 32)],
    tune: [line('clarinet', tide, 64), line('horn', tideUnder, 46), bass('bass', 50, -12)],
    full: [line('strings', tide, 60), line('slow', tideUnder, 52), pad('choir', 50, 57, 74), roll('pizz', '0 . . 2 . . 3 .', 44, 55)],
  },
  light: {
    bpm: 50,
    chords: 'Dm9 Am7 Fmaj7 Am Bbmaj7 C/E Dm7 Gsus4',
    base: [pad('choir', 44, 50, 67), pad('slow', 44, 50, 67), bass('cello', 50), roll('harp', '0 . 2 . 3 . 5 .', 42, 57), hits('celesta', '. . . 4 . . . .', 32)],
    tune: [line('oboe', light, 52), bass('bass', 48, -12)],
    full: [line('strings', light, 58), line('flute', light, 42, 12), pad('horn', 40, 50, 64), roll('celesta', '. 1 . 3 . 4 . 5', 32, 69)],
  },
  valley: {
    bpm: 66,
    chords: 'Fadd9 Dm7 Bbmaj7 C F/A Dm7 Gm7 Csus4 Dm7 Bbmaj7 F/C C Bbmaj7 F/A Gm7 Fadd9',
    base: [pad('slow', 48, 53, 72), pad('warm', 44, 50, 68), bass('cello', 54), roll('harp', '0 . 2 . 3 . 2 .', 50, 53), hits('celesta', '. . . . 4 . . .', 34)],
    tune: [line('flute', valley.map((b, i) => (i < 8 ? b : 'r:4')), 60), line('clarinet', valley.map((b, i) => (i >= 8 ? b : 'r:4')), 64), line('horn', valleyUnder, 44), bass('bass', 48, -12)],
    full: [line('strings', valley, 64), line('slow', valleyUnder, 54), pad('choir', 44, 53, 72), roll('pizz', '0 . 2 . 1 . 2 .', 48, 53)],
  },
  village: {
    bpm: 72,
    chords: 'Cadd9 Am7 Em7 G/B Fmaj7 C/E Dm7 Gsus4 Am7 Fmaj7 C/G G/B Fmaj7 Em7 Dm7 Gsus4',
    base: [pad('slow', 56), pad('warm', 46, 52, 70), bass('cello', 62), bass('bass', 58, -12), roll('harp', '0 1 2 3 4 3 2 1', 56), hits('celesta', '. . . . . . 4 .', 40)],
    tune: [line('clarinet', theme.map((b, i) => (i < 8 ? b : 'r:4')), 72), line('flute', answer(theme, 0).map((b, i) => (i >= 8 ? b : 'r:4')), 72), line('horn', themeUnder, 50)],
    full: [line('strings', theme, 70), line('slow', theme, 56, -12), pad('choir', 52, 57, 74), roll('pizz', '0 . 2 . 1 . 2 .', 54, 55), hits('timpani', 'b . . . . . . .', 38)],
  },
  bridge: {
    bpm: 56,
    chords: 'Fmaj7 C/E Dm9 Am7 Bbmaj7 F/A Gm7 Csus4 Dm9 Bbmaj7 F/C C',
    base: [pad('slow', 50, 53, 72), pad('warm', 46, 50, 68), bass('cello', 56), roll('harp', '0 . 2 . 4 . 3 .', 52, 58), hits('celesta', '. . . 3 . . . 5', 36)],
    tune: [line('flute', bridge, 66), line('clarinet', bridge.map((b, i) => (i % 4 > 1 ? b : 'r:4')), 48, -12), bass('bass', 54, -12)],
    full: [line('strings', bridge, 62), pad('choir', 54, 55, 74), pad('horn', 40, 50, 62), roll('harp', '. 1 . 3 . 5 . 4', 46, 67)],
  },
  hollow: {
    bpm: 48,
    chords: 'Am9 Fmaj7 C/G Em Dm9 Am Esus4 E7',
    base: [pad('slow', 46, 48, 67), pad('choir', 44, 48, 65), bass('cello', 52), bass('bass', 54, -12), hits('celesta', '. . 3 . . . . 1', 34), hits('timpani', 'b . . . . . . .', 26)],
    tune: [line('clarinet', hollow, 58), roll('harp', '0 . . 2 . . 3 .', 46, 57)],
    full: [line('strings', hollow, 60, 12), line('horn', hollow, 46), pad('strings', 46, 60, 76)],
  },
  marsh: {
    bpm: 63,
    chords: 'Dadd9 Bm7 Gmaj7 A Dadd9 F#m7 Gmaj7 Asus4 Bm7 Gmaj7 D/F# Em7 Gmaj7 D/F# Em7 Asus4',
    base: [pad('slow', 50, 54, 73), pad('warm', 46, 50, 69), bass('cello', 56), bass('bass', 52, -12), roll('harp', '0 2 4 . 3 . 2 .', 52, 57), hits('celesta', '. . . 5 . . 3 .', 40)],
    tune: [line('flute', marsh.map((b, i) => (i < 8 ? b : 'r:4')), 68), line('oboe', answer(marsh, 0).map((b, i) => (i >= 8 ? b : 'r:4')), 62), roll('celesta', '. . 4 . . . 5 .', 36, 69)],
    full: [line('strings', marsh, 66), line('slow', marsh, 50, -12), pad('choir', 54, 57, 76), pad('horn', 38, 50, 64), roll('pizz', '0 . . 2 . . 3 .', 48, 57)],
  },
  mere: {
    bpm: 50,
    chords: 'Em9 Cmaj7 G/B D Cmaj7 Am7 Bsus4 B7',
    base: [pad('choir', 46, 52, 69), pad('slow', 44, 52, 69), bass('cello', 50), hits('celesta', '. . 5 . . 3 . .', 38), roll('harp', '0 . 2 . 4 . . .', 42, 59)],
    tune: [line('oboe', mere, 58), bass('bass', 50, -12)],
    full: [line('strings', mere, 60), line('flute', mere, 48, 12), pad('horn', 40, 50, 64), roll('celesta', '. 1 . 3 . 5 . 4', 36, 69)],
  },
  wood: {
    bpm: 66,
    chords: 'Cadd9 Am7 Fmaj7 C/E Fmaj7 Dm7 Am7 Gsus4 Cadd9 Am7 Dm7 G C/E Fmaj7 C/G C',
    base: [pad('slow', 50, 53, 72), pad('warm', 44, 50, 68), bass('cello', 56), roll('harp', '0 . 2 4 . 3 . 2', 50, 57), hits('celesta', '. . 4 . . . . 2', 38)],
    tune: [line('clarinet', wood, 68), line('bassoon', woodAnswer, 60), hits('celesta', '5 . . . . . . .', 34)],
    full: [line('strings', wood, 62), line('horn', woodAnswer, 52), pad('choir', 50, 57, 74), bass('bass', 54, -12), roll('pizz', '0 . 2 . 1 . 3 .', 48, 55)],
  },
  crown: {
    bpm: 54,
    chords: 'Dm9 Bbmaj7 Gm7 A Dm Gm7 Bbmaj7 A7',
    base: [pad('choir', 44, 50, 67), pad('slow', 44, 50, 67), bass('cello', 52), bass('bass', 50, -12), hits('celesta', '4 . . . 1 . . .', 42), hits('timpani', 'b . . . . . . .', 24)],
    tune: [line('oboe', crown, 56), roll('harp', '0 . 2 . 4 . 3 .', 44, 57)],
    full: [line('strings', crown, 60), line('horn', crown, 44, -12), pad('strings', 44, 57, 74), hits('celesta', '. . 3 . . . 5 .', 34)],
  },
  peaks: {
    bpm: 69,
    chords: 'Gadd9 Em7 Cmaj7 D G/B Cmaj7 Am7 Dsus4 Gadd9 Bm7 Cmaj7 G/D Cmaj7 D Em7 Dsus4',
    base: [pad('slow', 50, 54, 73), pad('warm', 44, 50, 68), bass('cello', 56), roll('harp', '0 2 . 3 . 4 . 2', 50, 57), hits('celesta', '. . . . 5 . . .', 36)],
    tune: [line('flute', peaks, 66), line('horn', peaksUnder, 50), bass('bass', 52, -12)],
    full: [line('strings', peaks, 62), line('slow', peaksUnder, 54), pad('choir', 50, 57, 74), roll('pizz', '0 . 2 . 3 . 2 .', 48, 55)],
  },
  eyrie: {
    bpm: 52,
    chords: 'Em9 Cmaj7 G/B Am7 Em9 Cmaj7 Am7 Bsus4',
    base: [pad('choir', 44, 52, 69), pad('slow', 42, 52, 69), bass('cello', 48), hits('celesta', '. 5 . . . . 3 .', 36)],
    tune: [line('clarinet', eyrie, 56), roll('harp', '0 . . 3 . . 2 .', 42, 59), bass('bass', 48, -12)],
    full: [line('strings', eyrie, 58), line('flute', eyrie, 44, 12), pad('horn', 40, 50, 64), roll('celesta', '. 2 . 4 . 3 . 5', 34, 69)],
  },
  palace: {
    bpm: 63,
    chords: 'Cadd9 Am7 G Gsus4 Fmaj7 C/E Dm7 G Am7 Fmaj7 C/G G Fmaj7 Em7 Dm7 Gsus4',
    base: [pad('slow', 48, 52, 71), pad('choir', 38, 55, 72), bass('cello', 54), roll('harp', '0 . 2 . 4 . 3 2', 48, 55), hits('celesta', '. . . . 5 . . .', 32)],
    tune: [line('oboe', theme.map((b, i) => (i < 8 ? b : 'r:4')), 58), line('clarinet', theme.map((b, i) => (i >= 8 ? b : 'r:4')), 62), line('horn', palaceUnder, 46, -12), bass('bass', 52, -12)],
    full: [line('strings', theme, 68), line('slow', palaceUnder, 56), line('flute', theme, 44, 12), pad('horn', 46, 50, 66), roll('pizz', '0 . 2 . 3 . 2 .', 48, 55), hits('timpani', 'b . . . . . f .', 34)],
  },
  hall: {
    bpm: 52,
    chords: 'Am9 Fmaj7 Am7 Dm7 Fmaj7 Dm7 Gsus4 Cadd9',
    base: [pad('slow', 44, 50, 67), pad('warm', 40, 50, 67), bass('cello', 48), hits('celesta', '. . . 4 . . . .', 32)],
    tune: [line('clarinet', hall, 54), roll('harp', '0 . 2 . 3 . 2 .', 42, 57), bass('bass', 48, -12)],
    full: [line('strings', hall, 62), line('slow', hall, 50, -12), pad('choir', 46, 55, 72), pad('horn', 42, 50, 64), roll('celesta', '. 2 . 4 . 3 . 5', 32, 69)],
  },
  battle: {
    bpm: 96,
    chords: 'Am Am/G Fmaj7 E7 Am C Dm E7 Fmaj7 G C/E Am Dm Am/E E7 Am',
    base: [roll('pizz', '0 2 1 2 3 2 1 2', 62, 57), bass('pizz', 74, -12), pad('slow', 44, 55, 72), hits('bass', 'b . . . f . . .', 66), hits('timpani', 'b . . . . . f .', 46)],
    tune: [line('clarinet', battle, 70), line('bassoon', battle, 58, -12)],
    full: [line('strings', battle, 72), line('strings', battle, 58, -12), pad('horn', 50, 52, 66), roll('celesta', '. 3 . 4 . 3 . 5', 42, 69), pad('choir', 44, 57, 72)],
  },
};

/** Extra keyboards and small answers of the world, recorded note by note. */
export const SETS = {
  electric: { program: 4, notes: 'C2 F2 Bb2 Eb3 Ab3 C4 F4 Bb4 Eb5 Ab5 C6 F6', seconds: 3.4, velocity: 84 },
  celesta: { program: 8, notes: 'C3 G3 C4 F4 Bb4 Eb5 Ab5 C6 F6', seconds: 2.4, velocity: 90 },
  harp: { program: 46, notes: 'C2 G2 C3 F3 Bb3 Eb4 Ab4 C5 F5 Bb5 Eb6', seconds: 2.8, velocity: 84 },
  strings: { program: 49, notes: 'C2 G2 C3 F3 Bb3 Eb4 Ab4 C5 F5 Bb5 Eb6', seconds: 5, velocity: 80 },
  flute: { program: 73, notes: 'C4 F4 Bb4 Eb5 Ab5 C6', seconds: 1.6, velocity: 80 },
  clarinet: { program: 71, notes: 'D3 G3 C4 F4 Bb4 Eb5', seconds: 1.6, velocity: 80 },
  bassoon: { program: 70, notes: 'C2 F2 Bb2 Eb3 Ab3 C4', seconds: 1.6, velocity: 84 },
  bass: { program: 33, notes: 'E1 A1 D2 G2 C3', seconds: 1.8, velocity: 96 },
  synthbass: { program: 38, notes: 'E1 A1 D2 G2 C3', seconds: 1.2, velocity: 96 },
  guitar: { program: 30, notes: 'E2 A2 D3 G3 C4 F4', seconds: 2.6, velocity: 92 },
  synth: { program: 90, notes: 'G3 C4 F4 Bb4 Eb5 Ab5', seconds: 2, velocity: 84 },
  // The people in the player's own band.
  upright: { program: 32, notes: 'E1 A1 D2 G2 C3', seconds: 1.8, velocity: 96 },
  tuba: { program: 58, notes: 'E1 A1 D2 G2 C3', seconds: 1.8, velocity: 84 },
  cello: { program: 42, notes: 'C2 F2 Bb2 Eb3 Ab3 C4', seconds: 3.4, velocity: 80 },
  harmonium: { program: 20, notes: 'C3 F3 Bb3 Eb4 Ab4 C5 F5', seconds: 3.4, velocity: 76 },
  accordion: { program: 21, notes: 'C3 F3 Bb3 Eb4 Ab4 C5 F5', seconds: 3, velocity: 78 },
  nylon: { program: 24, notes: 'E2 A2 D3 G3 C4 F4 Bb4 Eb5', seconds: 2.4, velocity: 88 },
  whistle: { program: 79, notes: 'C5 F5 Bb5 Eb6 Ab6', seconds: 1.6, velocity: 78 },
  violin: { program: 40, notes: 'G3 C4 F4 Bb4 Eb5 Ab5 C6', seconds: 2.4, velocity: 78 },
  trumpet: { program: 59, notes: 'G3 C4 F4 Bb4 Eb5 Ab5', seconds: 1.8, velocity: 82 },
};
/** The drums, one hit each: kit, key, seconds, strength. */
export const KIT = {
  kick: [0, 36, 0.5, 100], snare: [0, 38, 0.6, 96], rim: [0, 37, 0.35, 92], hat: [0, 42, 0.3, 88], open: [0, 46, 0.7, 84], ride: [0, 51, 1.1, 84], crash: [0, 49, 2.4, 92],
  shaker: [0, 70, 0.3, 92], tamb: [0, 54, 0.45, 88], brush: [40, 38, 0.4, 84], sweep: [40, 40, 0.6, 84],
  ekick: [25, 36, 0.3, 104], esnare: [25, 38, 0.4, 96], eclap: [25, 39, 0.5, 96], ehat: [25, 42, 0.25, 92], eopen: [25, 46, 0.5, 88],
  tom: [0, 43, 0.6, 92], wood: [0, 77, 0.3, 88], spoon: [0, 85, 0.25, 84], conga: [0, 64, 0.5, 90], slap: [0, 62, 0.3, 90], tin: [0, 66, 0.4, 76],
};
