import type { BeatId } from '../core/beats';
import type { MoveId } from '../core/battle';
import type { Card } from '../core/find';
import type { Step } from '../core/phrase';
import type { Skill, SkillLevels } from '../core/skills';
import type { Touch } from '../core/touch';

/** One thing to play. `read` shows notation, `ear` hides it, `breathe` is a single long note, `free` is made up on the spot and never judged, and `guide` shows and asks one small thing after another. */
export interface Task {
  title: string;
  kind: 'read' | 'ear' | 'breathe' | 'free' | 'guide';
  goal: string;
  bpm: number;
  skills: Skill[];
  phrases: Step[][];
  /** Beats in a bar, 4 when not given. */
  meter?: number;
  /** The drums that fit. The game picks a quiet style when none is named. */
  beat?: BeatId;
  /** For the band: written for each phrase, one for each bar, and found by ear when missing. */
  chords?: string[];
  opening?: string;
  /** Read at sight: nobody plays it first, though Hear it still works. A new one is written every time. */
  sight?: boolean;
  /** No lit keys and no finger numbers, unless two misses in a row ask for them. */
  dark?: boolean;
  /** By heart: the page is there for finding the notes, and gone when it is played in time. */
  memory?: boolean;
  /** Ends an encounter. Phrases that were played before are not taught again. Only a whole song has a show. */
  finish?: 'song' | 'burst';
  /** It was passed on another day, so it begins with the whole piece. Single phrases can still be practised. */
  knows?: boolean;
  /** In front of people: one go from start to end, with nothing marked on the way. */
  recital?: boolean;
  /** On a stage with the band: straight to the show, once, whatever happens. */
  gig?: boolean;
  /** Who plays the chords along, on the same piano. */
  duet?: string;
  /** Written with flats instead of sharps. */
  flats?: boolean;
  /** For a guide: what it shows, one after another. */
  cards?: Card[];
  /** Who is teaching, when it is not Kit. */
  voice?: string;
}

const NOTE: Record<string, number> = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };
/**
 * Writes a melody for one or two hands. "L" and "R" say which hand goes on: the left one
 * plays an octave lower. "C5/E3" is a low C that rings under the right hand for a bar,
 * and "C5~2/E3" for two beats. "G1=C1" is both hands at once, for the same time.
 * The left hand can hold a whole chord: "CEG531/E3".
 */
export function hands(text: string, join?: Step['join']): Step[] {
  let hand: 'left' | 'right' = 'right';
  return text.split(' ').flatMap((t): Step[] => {
    if (t === 'L' || t === 'R') {
      hand = t === 'L' ? 'left' : 'right';
      return [];
    }
    const same = t.includes('=');
    const [under, over] = same || t.includes('/') ? t.split(/[=/]/) : [null, t];
    const [step] = tune(over!, undefined, join);
    if (!under) return [{ ...step!, hand, notes: step!.notes.map((n) => n - (hand === 'left' ? 12 : 0)) }];
    const m = /^([A-G]+)(\d+)(?:~(\d))?$/.exec(under);
    if (!m) throw new Error(`Bad low note: ${t}`);
    const lows = [...m[1]!].map((n) => NOTE[n]! - 12);
    return [{ ...step!, hand: 'both', notes: [...lows, ...step!.notes], low: same ? step!.beats : Number(m[3] ?? 4), lowFinger: [...m[2]!].join(' '), ...(lows.length > 1 && { lows: lows.length }) }];
  });
}
/**
 * Writes a melody as "E3 F4 D2:2": note, finger, and beats when not 1. A last "!" is loud and "?" is soft.
 * "F#'4" is F sharp an octave up with finger 4, and "r:2" a rest. "CEG135:4p" is a chord, and "p" a fresh pedal.
 * "x:2" is a hole in the page: two beats that nobody can read.
 */
export function tune(text: string, all?: Touch, join?: Step['join']): Step[] {
  return text.split(' ').map((t) => {
    const rest = /^r(?::([\d.]+))?$/.exec(t);
    if (rest) return { notes: [], beats: Number(rest[1] ?? 1) };
    if (t.startsWith('x:')) return { notes: [], beats: Number(t.slice(2)), torn: true };
    const m = /^((?:[A-G][#b]?'?)+)(\d+)(?::([\d.]+))?(p?)([!?])?$/.exec(t);
    if (!m) throw new Error(`Bad note in tune: ${t}`);
    const touch = m[5] === '!' ? 'loud' : m[5] === '?' ? 'soft' : all;
    const notes = m[1]!.match(/[A-G][#b]?'?/g)!.map((n) => NOTE[n[0]!]! + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + (n.endsWith("'") ? 12 : 0));
    return { notes, fingers: [...m[2]!].join(' '), beats: Number(m[3] ?? 1), ...(m[4] && { pedal: true }), ...(touch && { touch }), ...(join && { join }) };
  });
}
const chord = (names: string, fingers = '1 3 5'): Step => ({ notes: [...names].map((n) => NOTE[n]!), fingers, beats: 4, pedal: true });

export const ODE = ['E3 E3 F4 G5 G5 F4 E3 D2', 'C1 C1 D2 E3 E3:1.5 D2:0.5 D2:2', 'E3 E3 F4 G5 G5 F4 E3 D2', 'C1 C1 D2 E3 D2:1.5 C1:0.5 C1:2'];
const CLAIR = ['C1 C1 C1 D2 E3:2 D2:2', 'C1 E3 D2 D2 C1:4'];
/** The song of the marsh: said out loud, then answered softly. */
export const MOONLIGHT = [tune(CLAIR[0]!, 'loud', 'smooth'), tune(CLAIR[1]!, 'loud', 'smooth'), tune(CLAIR[0]!, 'soft', 'smooth'), tune(CLAIR[1]!, 'soft', 'smooth')];
const ROW = ['G5 E3 E3:2 F4 D2 D2:2', 'C1 D2 E3 F4 G5 G5 G5:2', 'G5 E3 E3:2 F4 D2 D2:2', 'C1 E3 G5 G5 C1:4'];
const SAINTS = ['C1 E3 F4 G5 C1 E3 F4 G5', 'C1 E3 F4 G5 E3:2 C1:2', 'E3:2 D2:2 E3 E3 D2 C1', 'E3 G5 G5 F4 E3:2 F4:2'];

/** The morning song of the bells: one hand asks, the other answers. */
export const JACQUES = [
  'C1 D2 E3 C1 L C5 D4 E3 C5', 'E3 F4 G5:2 L E3 F2 G1:2',
  'G4:0.5 A5:0.5 G4:0.5 F3:0.5 E2 C1 L G2:0.5 A1:0.5 G2:0.5 F3:0.5 E4 C5', 'C1 L G1 R C1:2 L C5 G1 C5:2',
].map((p) => hands(p));
/** The same bells when the right hand has no rope. */
export const JACQUES_LEFT = ['L C5 D4 E3 C5 C5 D4 E3 C5', 'L E3 F2 G1:2 E3 F2 G1:2', 'L G2:0.5 A1:0.5 G2:0.5 F3:0.5 E4 C5 G2:0.5 A1:0.5 G2:0.5 F3:0.5 E4 C5', 'L C5 G1 C5:2 C5 G1 C5:2'].map((p) => hands(p));
const LARGO = ['C5/E3:1.5 G5:0.5 G5:2 C5/E3:1.5 D2:0.5 C1:2', 'G1/D2 E3 G5:1.5 E3:0.5 G1/D2:4', 'C5/E3:1.5 G5:0.5 G5:2 C5/E3:1.5 D2:0.5 C1:2', 'G1/D2 E3 D2:1.5 C1:0.5 C5/C1:4'];
const ODE_BOTH = ['C5/E3 E3 F4 G5 G1/G5 F4 E3 D2', 'C5/C1 C1 D2 E3 G1/E3:1.5 D2:0.5 D2:2', 'C5/E3 E3 F4 G5 G1/G5 F4 E3 D2', 'C5/C1 C1 D2 E3 G1~2/D2:1.5 C1:0.5 C5~2/C1:2'];
/** The same song with a left hand that walks: what the twins used to play. */
export const ODE_TWINS = ['C5~2/E3 E3 G1~2/F4 G5 C5~2/G5 F4 G1~2/E3 D2', 'C5~2/C1 C1 G1~2/D2 E3 C5~2/E3:1.5 D2:0.5 G1~2/D2:2', 'C5~2/E3 E3 G1~2/F4 G5 C5~2/G5 F4 G1~2/E3 D2', 'C5~2/C1 C1 G1~2/D2 E3 G1~2/D2:1.5 C1:0.5 C5~2/C1:2'].map((p) => hands(p));
/** Thumb with thumb, little finger with little finger: the hands move like a mirror. */
const SAME = ['G1=C1:2 E3=E3:2 C5=G5:4', 'G1=C1 F2=D2 E3=E3:2 D4=F4 C5=G5:3', 'C5=G5 D4=F4 E3=E3 F2=D2 G1=C1:4'];
const PLANKS = ['C5~2/E3 F4 G1~2/G5 F4 C5~2/E3 D2 C5~2/C1:2', 'C5~2/C1 E3 G1~2/D2 F4 C5~2/E3 D2 G1~2/D2:2', 'C5~2/E3 F4 G1~2/G5 F4 G1~2/E3 D2 C5~2/C1:2'];
const SHIFT = ["C1 E3 G5:2 G1 B3 D'5:2", "D'5 B3 G1:2 G5 E3 C1:2", "C5~2/C1 E3 C5~2/G5:2 G1~2/G1 B3 G1~2/D'5:2", "G1~2/D'5 B3 G1~2/G1:2 C5~2/G5 E3 C5~2/C1:2"];
const MORNING = ['G1=C1 E3=E3 C5=G5:2 C5~2/E3 D2 G1~2/D2:2', 'C5~2/E3 F4 G1~2/G5 F4 G1~2/E3 D2 C5=C1:2'];
const STAR = ['C5~2/C1 C1 C5~2/G4 G4 F2~2/A5 A5 C5~2/G4:2', 'F2~2/F4 F4 C5~2/E3 E3 G1~2/D2 D2 C5~2/C1:2', 'C5~2/G5 G5 F2~2/F4 F4 C5~2/E3 E3 G1~2/D2:2'];

/** Scarborough Fair, with an open fifth under every bar. */
const FAIR = ["DA51~3/D1:2 D1 DA51~3/A5 A5 A5 CG51~3/E2:1.5 F3:0.5 E2 DA51~3/D1:3", "r:1 A2 C'4 DA51~3/D'5:2 C'4 DG52~3/A2 B3 G1 DA51~3/A2:3",
  "r:2 D'5 DA51~3/D'5:2 D'5 CF52~3/C'4:2 A2 CF52~3/A5 G4 F3 CG51~3/E2 C1:2", 'DA51~3/D1:2 A5 CG51~3/G4:2 F3 CG51~3/E3 D2 C1 DA51~3/D1:3'];
/** The same tune on a page with holes in it. */
export const TORN = ['D1:2 D1 x:3 E2:1.5 F3:0.5 E2 D1:3', "r:1 A2 C'4 D'5:2 C'4 x:3 A2:3", "r:2 D'5 D'5:2 D'5 x:3 A5 G4 F3 E2 C1:2", 'D1:2 A5 G4:2 F3 x:3 D1:3'].map((p) => tune(p));
const WAVES = ['C1p E3 G5 E3 C1p E2 A5 E2', 'C1p F3 A5 F3 D1p G3 B5 G3', 'C1p E3 G5 E3 CEG135:4p'];
/** The song of the tide: four chords in the left hand, and a tune that floats on them. */
const FLOAT = ['CEG531/E3 G5 E3:2 CEA531/E3 D2 C1:2', 'CFA521/F4 G5 F4:2 DGB521/D2 E3 D2:2', 'CEG531/E3 G5 E3:2 CEA531/C1 D2 E3:2', 'CFA521/F4 E3 F4:2 DGB521~2/D2:2 CEG531~2/C1:2'];
const GRACE = ["r:2 C1 F2~3/F3:2 A5:0.5 F3:0.5 F2~3/A5:2 G4 D4~3/F3:2 D1", "C5~3/C1:2 C1 F2~3/F2:2 A4:0.5 F2:0.5 F2~3/A4:2 G3 C5~3/C'5:3",
  "r:2 A3 F2~3/C'5:2 A3:0.5 F1:0.5 F2~3/A3:2 G2 D4~3/F3:2 D1", 'C5~3/C1:2 C1 F2~3/F2:2 A4:0.5 F2:0.5 C5~3/A4:2 G3 F2~3/F2:3'];

/** Vesper's song. It is the tune of the village, and of everything after it. */
export const VESPER = ['E2:1.5 G4:0.5 A5 G4 E2:2 D1 C1', 'D1:1.5 E2:0.5 G4 E2 D1:4', "E1:1.5 G2:0.5 A3 C'5 G4:2 E2 C1", 'D2 F4 E3 D2 C1:4'];
const VESPER_CHORDS = ['C Am', 'G G', 'C Am', 'G C'];
const VESPER_BOTH = ['C5/E2:1.5 G4:0.5 A5 G4 C5/E2:2 D1 C1', 'G1/D1:1.5 E2:0.5 G4 E2 G1/D1:4', "C5/E1:1.5 G2:0.5 A3 C'5 C5/G4:2 E2 C1", 'G1/D2 F4 E3 D2 C5/C1:4'];
/** One line that opens and closes, like a sentence. */
const LINE = ['C1? D2 E3 F4 G5:3! r', 'G5! F4 E3 D2 C1:3? r', 'E3? G5! F4 D2 E3 D2 C1:2?'].map((p) => tune(p, undefined, 'smooth'));
/** Keys that sound well together, whatever comes next. */
const FREE: Step[] = [{ notes: [60, 62, 64, 67, 69, 72, 74, 76], beats: 4 }];
const FREE_CHORDS = ['C Am F G C Am F C'];
const MINUET = ["D'5 G1:0.5 A2:0.5 B3:0.5 C'4:0.5 D'5 G1 G1", "E'5 C'3:0.5 D'4:0.5 E'5:0.5 F#'5:0.5 G'5 G1 G1", "C'4 D'5:0.5 C'4:0.5 B3:0.5 A2:0.5 B3 C'4:0.5 B3:0.5 A2:0.5 G1:0.5", 'A3 B4:0.5 A3:0.5 G2:0.5 F#1:0.5 G2:3'];

/** Short pieces that did not exist a moment ago, for reading at sight. The last one is for the left hand. */
export function freshSigns(random: () => number = Math.random): Step[][] {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)]!;
  let at = pick([0, 2, 4]);
  return [false, false, true].map((left) => {
    const beats = [...pick([[1, 1, 2], [1, 1, 1, 1], [2, 1, 1]]), ...pick([[1, 1, 2], [2, 2], [4]])];
    const notes = beats.map((b, i) => {
      if (i === beats.length - 1) at = pick([0, 2, 4].filter((p) => p !== at));
      else if (i) at = pick([-1, 1, -1, 1, 2, -2].map((d) => at + d).filter((p) => p >= 0 && p <= 4));
      return `${'CDEFG'[at]}${left ? 5 - at : at + 1}:${b}`;
    });
    return hands(`${left ? 'L ' : ''}${notes.join(' ')}`);
  });
}

const LEFT_STEPS = ['L C5:2 G1:2 C5:2 G1:2', 'L C5 D4 E3 F2 G1:2 G1:2', 'L G1 F2 E3 D4 C5:4'];

const task = (t: Partial<Task> & Pick<Task, 'title' | 'goal' | 'phrases'>): Task => ({ kind: 'read', bpm: 66, skills: ['Reading'], ...t });

const OAR = ['C1:2 D2:2 E3:2 D2:2', 'E3 F4 G5 F4 E3:2 C1:2', 'G5 F4 E3 D2 C1:4'].map((p) => tune(p, undefined, 'smooth'));
const HOP = ['C1 C1 G5 G5 E3 E3 C1:2', 'C1 E3 G5 E3 C1 E3 G5:2'].map((p) => tune(p, undefined, 'short'));

/** Tunes that everybody knows, open from the start. All of them are old enough to belong to everyone. */
const hit = (id: string, title: string, bpm: number, phrases: string[], more: Partial<Task> = {}) => ({
  id, hit: true, task: task({ title, goal: 'A tune you know. Let the beat carry you.', bpm, skills: ['Pulse', 'Reading'], phrases: phrases.map((p) => tune(p)), ...more }),
});
const QUICK = 'G1:0.5 G1:0.5';
const GALLOP = `G1 ${QUICK} G1 ${QUICK}`;
const KING = "A1 B2 C'3 D'4 E'5 C'3 E'5:2";
const BELL = "C'3 B2:0.5 C'3:0.5 A1 C'3 B2:0.5 C'3:0.5 A1";
const SWAN = "E'5:2 A1:0.5 B2:0.5 C'3:0.5 D'4:0.5 E'5:1.5 C'3:0.5 E'5:1.5 C'3:0.5";
/** The gallop at the end of the overture. The two quick notes always lead to a beat. */
const TELL = [`r:3 ${QUICK} ${GALLOP} C'3 D'4 E'5 ${QUICK}`, `${GALLOP} C'3 E'5:0.5 E'5:0.5 D'4 B2 G1:3 ${QUICK}`, `${GALLOP} C'3 D'4 E'5 C'1:0.5 E'3:0.5`, "G'5:2.5 F'4:0.5 E'3:0.5 D'2:0.5 C'1 E'3 C'1:2"];
const HITS = [
  hit('jingle', 'Jingle Bells, Pierpont', 104, ['E3 E3 E3:2 E3 E3 E3:2', 'E3 G5 C1:1.5 D2:0.5 E3:4', 'F4 F4 F4:1.5 F4:0.5 F4 E3 E3 E3:0.5 E3:0.5', 'G5 G5 F4 D2 C1:4'], { beat: 'march', chords: ['C C', 'C C', 'F C', 'G C'] }),
  hit('korobeiniki', 'Korobeiniki, the tune of the falling blocks', 132, ["E'5:2 B2 C'3 D'4:2 C'3 B2", "A1:2 A1 C'3 E'5:2 D'4 C'3", "B2:3 C'3 D'4:2 E'5:2", "C'3:2 A1:2 A1:4"], { beat: 'house', chords: ['E E', 'Am Am', 'E E', 'Am Am'] }),
  hit('king', 'In the Hall of the Mountain King, Grieg', 120, [KING, "D#'4 B2 D#'4:2 D'4 Bb2 D'4:2", KING, "D#'4 B2 D'4 B2 A1:4"], { beat: 'house', chords: ['Am Am', 'B Bb', 'Am Am', 'E Am'] }),
  hit('spring', 'Spring, Vivaldi', 92, ['r:3 C1 E3 E3 E3 D2:0.5 C1:0.5', 'G5:3 G5:0.5 F4:0.5 E3 E3 E3 D2:0.5 C1:0.5', 'G5:3 G5:0.5 F4:0.5 E3 F4:0.5 G5:0.5 F4 E3', 'D2:4 C1:4'], { beat: 'pop', chords: ['C C', 'C C', 'C C', 'G C'] }),
  hit('cancan', 'Can-can, Offenbach', 138, ['C1:4 D2 F4 E3 D2', 'G5:2 G5:2 G4 A5 E2 F3', 'D1:2 D1:2 D1 F3 E2 D1', "C1 C'5 B4 A3 G4 F3 E2 D1 C1:4"], { beat: 'march', chords: ['C G', 'C F', 'G G', 'C G C'] }),
  hit('elise', 'Für Elise, Beethoven', 66, ["r:2 E'5:0.5 D#'4:0.5 E'5:0.5 D#'4:0.5 E'5:0.5 B2:0.5 D'4:0.5 C'3:0.5", 'A5:1.5 C1:0.5 E2:0.5 A5:0.5 B5:1.5 E1:0.5 G#3:0.5 B5:0.5', "C'5:2 E'5:0.5 D#'4:0.5 E'5:0.5 D#'4:0.5 E'5:0.5 B2:0.5 D'4:0.5 C'3:0.5", "A5:1.5 C1:0.5 E2:0.5 A5:0.5 B5:1.5 E1:0.5 C'5:0.5 B4:0.5 A3:3"], { meter: 3, beat: 'lofi', chords: ['Am Am', 'Am E', 'Am Am', 'Am E Am'] }),
  hit('carol', 'Carol of the Bells, Leontovych', 100, [BELL, "E'5 D'4:0.5 E'5:0.5 C'3 E'5 D'4:0.5 E'5:0.5 C'3", BELL, "C'3 B2:0.5 C'3:0.5 A1 A1:3"], { meter: 3, beat: 'waltz', chords: ['Am Am', 'C C', 'F F', 'F Am'] }),
  hit('neon', 'Neon over the Marsh, a dance tune of our own', 112, ["A1:0.5 A1:0.5 C'3:0.5 A1:0.5 E'5 D'4 C'3:0.5 C'3:0.5 D'4:0.5 C'3:0.5 A1:2", "B2:0.5 B2:0.5 D'4:0.5 B2:0.5 E'5 D'4 C'3:0.5 D'4:0.5 C'3:0.5 B2:0.5 A1:2", "A1:0.5 A1:0.5 C'3:0.5 A1:0.5 E'5 D'4 C'3:0.5 C'3:0.5 D'4:0.5 C'3:0.5 A1:2", "E'5 E'5 D'4:0.5 C'3:0.5 B2 A1:4"], { beat: 'house', chords: ['Am F', 'G Am', 'Am F', 'E Am'] }),
  hit('fifth', 'Symphony No. 5, Beethoven', 104, ["r:0.5 G4:0.5 G4:0.5 G4:0.5 Eb2:2 r:0.5 F3:0.5 F3:0.5 F3:0.5 D1:2", "r:0.5 G2:0.5 G2:0.5 G2:0.5 Eb1:0.5 Ab3:0.5 Ab3:0.5 Ab3:0.5 G2:0.5 Eb'5:0.5 Eb'5:0.5 Eb'5:0.5 C'4:2", "r:0.5 G2:0.5 G2:0.5 G2:0.5 D1:0.5 Ab3:0.5 Ab3:0.5 Ab3:0.5 G2:0.5 F'5:0.5 F'5:0.5 F'5:0.5 D'4:2", "r:0.5 G'5:0.5 G'5:0.5 F'4:0.5 Eb'3:0.5 G'5:0.5 G'5:0.5 F'4:0.5 Eb'3 C'1 G'5:2"], { goal: 'Short, short, short, long. The rest is as strong as the notes.', beat: 'rock', flats: true, chords: ['Cm G', 'Cm Cm', 'G G', 'Cm Cm'] }),
  hit('swan', 'Swan Lake, Tchaikovsky', 96, [SWAN, "E'5:1.5 A1:0.5 C'3:0.5 A1:0.5 F1:0.5 C'3:0.5 A2:2 r:0.5 D'4:0.5 C'3:0.5 B2:0.5", SWAN, "E'5:1.5 A1:0.5 C'3:0.5 A1:0.5 F1:0.5 C'3:0.5 A2:4"], { goal: 'One long wing, then four quick steps up to it.', beat: 'pop', chords: ['Am Am', 'F Am', 'Am Am', 'F Am'] }),
  hit('canon', 'Canon, Pachelbel', 80, ["E'5:2 D'4:2 C'3:2 B2:2", "A3:2 G2:2 A3:2 B4:2", "C'1 E'3 G'5 F'4 E'3 C'1 E'3 D'2", "C'3 A1 C'3 G'5 F'4 A'5 G'4 F'3", "E'5:2 D'4:2 C'3:2"], { goal: 'Every step has its chord. Let them carry you.', beat: 'lofi', meter: 2, chords: ['C G Am Em', 'F C F G', 'C G Am Em', 'F C F G', 'C G C'] }),
  hit('toccata', 'Toccata in D minor, Bach', 92, ["A'5:0.5 G'4:0.5 A'5:3 G'5:0.5 F'4:0.5 E'3:0.5 D'2:0.5 C#'1 D'2", 'A5:0.5 G4:0.5 A5:3 E3 F4 C#1 D2', "C#1:0.5 E2:0.5 G3:0.5 Bb4:0.5 C#'5:2 D'5:4", 'A5:0.5 G4:0.5 A5:0.5 F3:0.5 A5:0.5 E2:0.5 A5:0.5 D1:0.5 A5:0.5 C#1:0.5 A5:0.5 D1:0.5 A5:0.5 E2:0.5 A5:0.5 F3:0.5', 'A5:0.5 G4:0.5 A5:3 G5:0.5 F4:0.5 E3:0.5 D2:0.5 C#1 D2'], { goal: 'The loudest organ in the world, on ten fingers.', beat: 'rock', chords: ['Dm Dm', 'Dm Dm', 'A Dm', 'Dm Dm', 'Dm Dm'] }),
  hit('moonlight1', 'Moonlight Sonata, Beethoven', 126, ["E1 A3 C'5 E1 A3 C'5 E1 A3 C'5 E1 A3 C'5", "F1 A3 C'5 F1 A3 C'5 F1 Bb3 D'5 F1 Bb3 D'5", "E1 G#3 D'5 E1 A3 C'5 E1 A3 B4 D1 G#3 B5", 'C1 E2 A5 C1 E2 A5 C1 E2 A5 A5:3'], { goal: 'Always three, always even. Broken chords by moonlight.', beat: 'soft', meter: 3, skills: ['Harmony', 'Pulse'], chords: ['Am Am Am Am', 'F F Bb Bb', 'E Am Am E', 'Am Am Am Am'] }),
  hit('ride', 'Ride of the Valkyries, Wagner', 152, ["A2:1.5 E1:0.5 A2 C'4:3 A2:3", "C'2:1.5 A1:0.5 C'2 E'4:3 C'2:3", "E'3:1.5 C'1:0.5 E'3 G'5:3 G1:3", "C'4:1.5 G1:0.5 C'4 E'5:3 E'5:3"], { goal: 'Long, short, long. Hold on to the reins.', beat: 'rock', meter: 3, chords: ['Am Am Am', 'Am Am Am', 'C C C', 'C C C'] }),
  hit('entertainer', 'The Entertainer, Joplin', 126, ["r:3 D1:0.5 D#2:0.5 E3:0.5 C'5 E3:0.5 C'5 E3:0.5 C'5:0.5 r:2 r:0.5 C'2:0.5 D'3:0.5 D#'4:0.5", "E'5:0.5 C'2:0.5 D'3:0.5 E'5 B1:0.5 D'4 C'3:2 r D1:0.5 D#2:0.5", "E3:0.5 C'5 E3:0.5 C'5 E3:0.5 C'5:0.5 r:3 A4:0.5 G3:0.5", "F#1:0.5 A2:0.5 C'4:0.5 E'5 D'4:0.5 C'3:0.5 A1:0.5 D'4:4", "E3:0.5 C'5 E3:0.5 C'5 E3:0.5 C'5:0.5 r:2 r:0.5 C'2:0.5 D'3:0.5 D#'4:0.5", "E'5:0.5 C'2:0.5 D'3:0.5 E'5 B1:0.5 D'4 C'3:4"], { goal: 'Ragtime. The tune dances between the beats, and the beat stays put.', beat: 'march', chords: ['C C C', 'G C', 'C C', 'D G', 'C C', 'G C'] }),
  hit('sleeves', 'Greensleeves, English song', 108, ["r:2 A1 C'3:2 D'4 E'5:1.5 F'5:0.5 E'4 D'4:2 B2", "G1:1.5 A2:0.5 B3 C'4:2 A2 A2:1.5 G#1:0.5 A2 B3:2 G#2", "E1:2 A2 C'3:2 D'4 E'5:1.5 F'5:0.5 E'4 D'4:2 B2", "G1:1.5 A2:0.5 B3 C'4:1.5 B3:0.5 A2 G#2:1.5 F#1:0.5 G#2 A3:3"], { goal: 'Three beats, and a little lift on the way.', beat: 'waltz', meter: 3, chords: ['Am Am C G', 'G Am Am E', 'E Am C G', 'G Am E Am'] }),
  hit('sailor', 'Drunken Sailor, sea shanty', 116, ['A5 A5:0.5 A5:0.5 A5 A5:0.5 A5:0.5 A5 D1 F3 A5', 'G5 G5:0.5 G5:0.5 G5 G5:0.5 G5:0.5 G5 C1 E3 G5', "A2 A2:0.5 A2:0.5 A2 A2:0.5 A2:0.5 A1 B2 C'3 D'4", "C'5 A4 G3 E2 D1:2 D1:2"], { goal: 'All hands on deck, and all together.', beat: 'rock', chords: ['Dm Dm', 'C C', 'Dm Dm', 'C Dm'] }),
  hit('sakura', 'Sakura, Japanese song', 76, ["D'3 D'3 E'4:2 D'3 D'3 E'4:2", "D'3 E'4 F'5 E'4 D'3 E'4:0.5 D'3:0.5 Bb1:2", 'A3 F1 A3 Bb4 A3 A3:0.5 F1:0.5 E1:2', "D'3 D'3 E'4:2 D'3 D'3 E'4:2", "A1 Bb2 E'5:0.5 D'4:0.5 Bb2 A1:4"], { goal: 'Cherry blossom. Leave air between the petals.', beat: 'lofi', flats: true, chords: ['Dm Dm', 'Dm Bb', 'Dm Dm', 'Dm Dm', 'Bb Dm'] }),
  hit('susanna', 'Oh! Susanna, Foster', 116, ['r:3 C1:0.5 D2:0.5 E3 G5 G5:1.5 A5:0.5 G5 E3 C1:1.5 D2:0.5', 'E3 E3 D2 C1 D2:3 C1:0.5 D2:0.5', 'E3 G5 G5:1.5 A5:0.5 G5 E3 C1:1.5 D2:0.5', 'E3 E3 D2 D2 C1:4'], { goal: 'A banjo would like to join in.', beat: 'pop', chords: ['C C C', 'C G', 'C C', 'G C'] }),
];

const FREE_TASK = task({
  title: 'Free play', kind: 'free', goal: 'Nothing on the page. Nothing to get wrong.', skills: ['Imagination', 'Ease'], bpm: 69, phrases: [FREE], chords: FREE_CHORDS,
  opening: 'The strings begin when you do. All glowing keys fit. Play one, and listen what it would like next.',
});
/** The first lines and the last. */
/** One hand from the low G to A, as it is sung in Vienna. */
const AUGUSTIN = ["G'4:0.5 A'5:0.5 G'4 F'3 E'3 C'1 C'1 D'2 G1 G1 E'3 C'1 C'1", "G'4:0.5 A'5:0.5 G'4 F'3 E'3 C'1 C'1 D'2 G1 G1 C'2:3", "D'2 G1 G1 E'3 C'1 C'1 D'2 G1 G1 E'3 C'1 C'1", "G'4:0.5 A'5:0.5 G'4 F'3 E'3 C'1 C'1 D'2 G1 G1 C'2:3"];
const DAISY = ["G'3:3 E'3:3 C'3:3 G3:3 A1:1 B2:1 C'3:1 A1:2 C'3:1 G1:3 r:3", "D'2:3 G'5:3 E'3:3 C'1:3 A1:1 B2:1 C'3:1 D'4:2 E'5:1 D'4:3 r:3", "r:2 G1:1 C'2:2 E'4:1 D'3:2 G1:1 C'1:2 E'3:1 D'2:1 E'3:1 F'4:1 G'5:1 E'3:1 C'1:1 D'2:2 G1:1 C'2:3"];

/** Pieces that can be played at any piano. `needs` is a story flag or a bought sheet. */
/** The first songs. Three keys are enough for one, five for the other. */
const BUNS = ['E3 D2 C1:2 E3 D2 C1:2', 'C1:0.5 C1:0.5 C1:0.5 C1:0.5 D2:0.5 D2:0.5 D2:0.5 D2:0.5 E3 D2 C1:2'].map((p) => tune(p));
export const LAMB = ['E3 D2 C1 D2 E3 E3 E3:2', 'D2 D2 D2:2 E3 G5 G5:2', 'E3 D2 C1 D2 E3 E3 E3 E3', 'D2 D2 E3 D2 C1:4'].map((p) => tune(p));

/** What Lark plays in each place, and what you have to know to trade lines with her. */
const YANKEE = ['C2 C2 D3 E4 C2 E4 D3:2', 'C2 C2 D3 E4 C2:2 B1:2', 'C1 C1 D2 E3 F4 E3 D2 C1', 'B4 G2 A3 B4 C5:2 C5:2'].map((p) => tune(p.replace(/([CDEF])(?=\d)/g, "$1'")));
const LIGHTLY = ['G5 E3 E3:2 F4 D2 D2:2', 'L C5 D4 E3 F2 G1 G1 G1:2', 'G5 E3 E3:2 F4 D2 D2:2', 'L C5 E3 G1 G1 C5:4'].map((p) => hands(p));
const AURA = ["C5/G1 C'4 B3 C'4 D4/D'5 A2 D'5:2", "G1/C'4 B3 A2 B3 C5/C'4:4", "C5~2/E'5 E'5 F'5 E'4 D4/D'5 A2 D'5:2", "G1/C'4 B3 A2 B3 C5/C'4:4"].map((p) => hands(p));
const SILENT = ['CG51~3/G2:1.5 A3:0.5 G2 CG51~3/E1:3 CG51~3/G2:1.5 A3:0.5 G2 CG51~3/E1:3', "DG52~3/D'5:2 D'5 DG52~3/B3:3 CG51~3/C'5:2 C'5 CG51~3/G2:3",
  "CF52~3/A2:2 A2 CF52~3/C'4:1.5 B3:0.5 A2 CG51~3/G2:1.5 A3:0.5 G2 CG51~3/E1:3", "CG51~3/C'5:1.5 G3:0.5 E1 DG52~3/G4:1.5 F3:0.5 D1 CG51~3/C1:3 r:3"].map((p) => hands(p));
const AULD = ["r:3 G1 C'2:1.5 C'2:0.5 C'2 E'4", "D'3:1.5 C'2:0.5 D'3 E'4 C'1:1.5 C'1:0.5 E'3 G'5", "A'5:3 A'5 G'4:1.5 E'2:0.5 E'2 C'1", "D'3:1.5 C'2:0.5 D'3 E'4 C'3:1.5 A2:0.5 A2 G1", "C'4:4"].map((p) => tune(p));
const larkTask = (title: string, goal: string, bpm: number, phrases: Step[][], more: Partial<Task> = {}): Task => task({ title, goal, bpm, phrases, skills: ['Pulse', 'Reading'], ...more });
export const LARK_SONGS = {
  camp: larkTask('Hot Cross Buns', 'Two lines, and you know them both.', 76, BUNS, { beat: 'pop' }),
  bridge: HITS.find((h) => h.id === 'jingle')!.task,
  reeds: larkTask('Yankee Doodle, American song', 'Up on his pony. The thumb stays on B until the last line.', 104, YANKEE, { beat: 'march', chords: ['C G', 'C G', 'C F', 'G C'] }),
  ropes: larkTask('Lightly Row, for two hands', 'The right hand asks, the left hand answers.', 88, LIGHTLY, { beat: 'lofi', skills: ['Hands together', 'Pulse'], chords: ['C G', 'C C', 'C G', 'C C'] }),
  span: larkTask('Aura Lee, Poulton', 'A very old tune that a very famous singer borrowed.', 80, AURA, { beat: 'soft', skills: ['Hands together', 'Reading'], chords: ['C Dm', 'G C', 'C Dm', 'G C'] }),
  flats: larkTask('Silent Night, Gruber', 'Three slow beats. The left hand holds two notes, and rocks.', 92, SILENT, { beat: 'waltz', meter: 3, skills: ['Harmony', 'Hands together'], chords: ['C C C C', 'G G C C', 'F F C C', 'C G C C'] }),
  court: larkTask('Auld Lang Syne, for two', 'Lark plays the chords. You sing the tune on top of them.', 76, AULD, { duet: 'Lark', skills: ['Pulse', 'Ease'], chords: ['C C', 'G C', 'F C', 'G F', 'C'], opening: 'She takes the low half of the piano, and you take the high half. Only the notes on the page are yours.' }),
} satisfies Record<string, Task>;
export type LarkSong = keyof typeof LARK_SONGS;
/** Where each of them stands in the songbook. */
export const LARK_BOOK: Record<LarkSong, string> = { camp: 'buns', bridge: 'jingle', reeds: 'lark reeds', ropes: 'lark ropes', span: 'lark span', flats: 'lark flats', court: 'auld' };
/** For whoever has beaten her three times. */
const CUCARACHA = ["r:2.5 C1:0.5 C1:0.5 C1:0.5 F3:1.5 A5 C1:0.5 C1:0.5 C1:0.5", "F3:1.5 A5 r:1.5 F3 F3 E2:0.5 E2:0.5 D1:0.5 D1:0.5", "C1:2.5 C1:0.5 C1:0.5 C1:0.5 E2:1.5 G4 C1:0.5 C1:0.5 C1:0.5", "E2:1.5 G4 r:1.5 C'5 D'5:0.5 C'5:0.5 Bb4:0.5 A3:0.5 G2 F1:4"].map((p) => tune(p));

const CAMPTOWN = ['G5 G5 E3 G5 A5 G4 E2:2 E2 D1:3 E2 D1:3', 'G5 G5 E3 G5 A5 G4 E2:2 D2:2 E3 D2 C1:4', "C1:1.5 C1:0.5 E2 G3 C'5:4 A4:1.5 A4:0.5 C'5 A4 G3:4", 'G5 E3:0.5 E3:0.5 G5 G5 A5 G4 E2:2 D2 E3 F4 E3 D2 D2 C1:2'].map((p) => tune(p));
const BONNIE = ["r:2 G1 E'5:1.5 D'4:0.5 C'3 D'4 C'3 A2 G1 E1:4 G1", "E'5:1.5 D'4:0.5 C'3 C'3 B2 C'3 D'4:5 G1", "E'5:1.5 D'4:0.5 C'3 D'4 C'3 A2 G1 E1:4 G1", "A2 D'4 C'3 B2 A1 B2 C'3:6"].map((p) => tune(p));

export const SONGBOOK: { id: string; needs?: string; hit?: boolean; task: Task }[] = [
  ...HITS,
  { id: 'buns', needs: 'buns', task: task({ title: 'Hot Cross Buns', goal: 'The very first one.', bpm: 60, beat: 'soft', phrases: BUNS }) },
  { id: 'lamb', needs: 'knack', task: task({ title: 'Mary Had a Little Lamb', goal: 'The Knack asks for it every evening.', bpm: 66, phrases: LAMB }) },
  { id: 'steps', task: task({ title: 'First steps', goal: 'Five neighbours, up and down.', phrases: [tune('C1 D2 E3 F4 G5:2 G5:2'), tune('G5 F4 E3 D2 C1:4')] }) },
  { id: 'tide', task: task({ title: 'Four chords', goal: 'Play the chord, then lift the pedal and press it again.', bpm: 60, skills: ['Harmony', 'Ease'], beat: 'soft', phrases: [[chord('CEG'), chord('CFA'), chord('DGB'), chord('CEG')]] }) },
  { id: 'quiet', needs: 'lanterns', task: task({ title: 'A quiet step', goal: 'As soft as you can.', bpm: 60, skills: ['Touch', 'Reading'], phrases: [tune('F4 F4 G5 F4 E3 D2 C1:2', 'soft'), tune('E3 E3 F4 E3 D2 E3 C1:2', 'soft')] }) },
  { id: 'clair', needs: 'clair', task: task({ title: 'Au clair de la lune, French song', goal: 'Smooth, like moonlight.', skills: ['Touch', 'Reading'], phrases: [...CLAIR, ...CLAIR].map((p) => tune(p, undefined, 'smooth')) }) },
  { id: 'oar', needs: 'oar', task: task({ title: "The ferry keeper's song", goal: 'Join the notes, like an oar that never leaves the water.', bpm: 60, skills: ['Touch', 'Reading'], phrases: OAR }) },
  { id: 'frogs', needs: 'hop', task: task({ title: 'Frogs on lily pads', goal: 'Every note short and light.', bpm: 76, skills: ['Touch', 'Pulse'], phrases: HOP }) },
  { id: 'row', needs: 'row', task: task({ title: 'Lightly Row, German song', goal: 'Smooth, and never in a hurry.', bpm: 80, skills: ['Pulse', 'Reading'], phrases: ROW.map((p) => tune(p, undefined, 'smooth')) }) },
  { id: 'moonlight', needs: 'mirror', task: task({ title: 'Moonlight and its echo', goal: 'Say it out loud. Then answer yourself, softly.', bpm: 66, skills: ['Touch', 'Reading'], phrases: MOONLIGHT }) },
  { id: 'leftsteps', needs: 'lefty', task: task({ title: 'Song of the big bell', goal: 'Only the left hand. Little finger on the low C.', bpm: 60, skills: ['Hands together', 'Reading'], phrases: LEFT_STEPS.map((p) => hands(p)) }) },
  { id: 'jacques', needs: 'quarrel', task: task({ title: 'Frère Jacques, French song', goal: 'The right hand asks. The left hand answers.', bpm: 76, skills: ['Hands together', 'Reading'], phrases: JACQUES }) },
  { id: 'largo', needs: 'largo', task: task({ title: 'Largo from the New World, Dvořák', goal: 'Hold each low note while the tune walks above it.', bpm: 60, skills: ['Hands together', 'Touch'], phrases: LARGO.map((p) => hands(p)) }) },
  { id: 'odeboth', needs: 'toldWood', task: task({ title: 'Ode to Joy, both hands', goal: 'Low bells under the tune you know.', bpm: 66, skills: ['Hands together', 'Reading'], phrases: ODE_BOTH.map((p) => hands(p)) }) },
  { id: 'same', needs: 'samefingers', task: task({ title: 'Mirror hands', goal: 'The same fingers in both hands, at the same moment.', bpm: 56, skills: ['Hands together', 'Reading'], phrases: SAME.map((p) => hands(p)) }) },
  { id: 'signs', needs: 'signs', task: task({ title: 'Painted signs, new every time', goal: 'Read it the first time you see it.', bpm: 56, sight: true, phrases: freshSigns(() => 0.4) }) },
  { id: 'star', needs: 'star', task: task({ title: 'Twinkle, Twinkle, both hands', goal: 'The right hand moves up one step, and comes home again.', bpm: 72, skills: ['Hands together', 'Reading'], phrases: [STAR[0]!, STAR[1]!, STAR[2]!, STAR[0]!, STAR[1]!].map((p) => hands(p)) }) },
  { id: 'odetwins', needs: 'blank', task: task({ title: 'Ode to Joy, the way the twins play it', goal: 'The left hand walks while the right hand sings.', bpm: 66, skills: ['Hands together', 'Reading'], phrases: ODE_TWINS }) },
  { id: 'waves', needs: 'waves', task: task({ title: 'Waves', goal: 'One chord, note by note. A fresh pedal for every wave.', bpm: 66, skills: ['Harmony', 'Touch'], beat: 'soft', phrases: WAVES.map((p) => tune(p)) }) },
  { id: 'fair', needs: 'fair', task: task({ title: 'Scarborough Fair, English song', goal: 'Three beats in a bar. The left hand is a slow swell under the tune.', bpm: 76, meter: 3, skills: ['Harmony', 'Hands together'], phrases: FAIR.map((p) => hands(p)) }) },
  { id: 'float', needs: 'toldTide', task: task({ title: 'The evening tide', goal: 'Four chords below, one song above.', bpm: 60, skills: ['Harmony', 'Hands together'], phrases: FLOAT.map((p) => hands(p)) }) },
  { id: 'grace', needs: 'grace', task: task({ title: 'Amazing Grace, both hands', goal: 'Three slow beats. Let every line breathe.', bpm: 72, meter: 3, skills: ['Hands together', 'Reading'], phrases: GRACE.map((p) => hands(p)) }) },
  { id: 'free', needs: 'free', task: FREE_TASK },
  { id: 'line', needs: 'line', task: task({ title: 'One long line', goal: 'Begin quietly, grow to the middle, and let it go.', bpm: 60, skills: ['Touch', 'Ease'], phrases: LINE }) },
  { id: 'vesper', needs: 'finale', task: task({ title: "Vesper's Song, both hands", goal: 'You have known this tune since the first morning.', bpm: 66, skills: ['Hands together', 'Reading'], phrases: VESPER_BOTH.map((p) => hands(p)) }) },
  { id: 'minuet', needs: 'minuet', task: task({ title: 'Minuet in G, Petzold', goal: 'Three light beats. The first one bows.', bpm: 84, meter: 3, skills: ['Reading', 'Pulse'], phrases: MINUET.map((p) => tune(p)) }) },
  { id: 'daisy', needs: 'daisy', task: task({ title: 'Daisy Bell, Dacre', goal: 'Three beats in a bar, and room for two on the bicycle.', bpm: 132, meter: 3, skills: ['Pulse', 'Reading'], phrases: DAISY.map((p) => tune(p)) }) },
  { id: 'tell', needs: 'tell', task: task({ title: 'William Tell, Rossini', goal: 'Hold on to your hat. The horses are quick, and quite even.', bpm: 138, beat: 'march', skills: ['Pulse', 'Reading'], phrases: TELL.map((p) => tune(p)), chords: ['C C C', 'C G G', 'C C', 'G C'] }) },
  ...(['reeds', 'ropes', 'span', 'flats'] as const).map((id) => ({ id: `lark ${id}`, needs: `knows ${id}`, task: LARK_SONGS[id] })),
  { id: 'auld', needs: 'lark', task: LARK_SONGS.court },
  { id: 'cucaracha', needs: 'cucaracha', task: task({ title: 'La Cucaracha, Mexican song', goal: 'Three quick ones, and then a proud long one.', bpm: 112, beat: 'house', flats: true, skills: ['Pulse', 'Reading'], phrases: CUCARACHA, chords: ['F F', 'F F', 'C C', 'C C F'] }) },
  { id: 'augustin', needs: 'augustin', task: task({ title: 'Oh, du lieber Augustin, Viennese song', goal: 'Everything is gone, and he sings all the same. One big beat in every bar.', bpm: 138, meter: 3, beat: 'waltz', skills: ['Pulse', 'Reading'], phrases: AUGUSTIN.map((p) => tune(p)), chords: ['C C G C', 'C C G C', 'G C G C', 'C C G C'] }) },
  { id: 'camptown', needs: 'camptown', task: task({ title: 'Camptown Races, Stephen Foster', goal: 'Quick and cheeky. The long notes are for the others to answer.', bpm: 112, beat: 'pop', skills: ['Pulse', 'Reading'], phrases: CAMPTOWN, chords: ['C C G G', 'C C G C', 'C C F C', 'C C G C'] }) },
  { id: 'bonnie', needs: 'bonnie', task: task({ title: 'My Bonnie Lies over the Ocean, Scottish song', goal: 'Three beats, like a boat. The very first note comes on beat three.', bpm: 104, meter: 3, beat: 'waltz', skills: ['Pulse', 'Reading'], phrases: BONNIE, chords: ['C C F C C', 'C C G G', 'C F C C', 'F G C C'] }) },
  { id: 'saints', needs: 'saints', task: task({ title: 'When the Saints, American song', goal: 'Let it swing.', bpm: 88, beat: 'swing', skills: ['Pulse', 'Reading'], phrases: SAINTS.map((p) => tune(p)) }) },
  { id: 'ode', needs: 'awake', task: task({ title: 'Ode to Joy, Beethoven', goal: 'Four phrases, one song.', bpm: 72, beat: 'pop', skills: ['Pulse', 'Reading'], phrases: ODE.map((p) => tune(p)) }) },
];

const guide = (title: string, goal: string, voice: string, skills: Task['skills'], cards: Card[]): Task => ({ title, goal, kind: 'guide', bpm: 60, skills, phrases: [], cards, voice });
const ONE_TO_FIVE = ['1', '2', '3', '4', '5'];
export const QUEST_TASKS = {
  // ---- First Light Valley
  first: guide('The old piano', 'It has not made a sound for years.', '', ['Ease'], [
    { say: 'Something glows between the keys. Press one. Any one. There is no wrong key.', done: 'It rings.', want: { any: true } },
  ]),
  sit: guide('How to sit', 'Look at the picture, and do the same.', 'Odile', ['Ease'], [
    { art: 'sit', say: 'Sit on the front half of the stool. Both feet flat on the floor, shoulders low, elbows about as high as the keys. When it feels easy, press any key.', done: 'There. Now you can breathe in there.', want: { any: true } },
    { art: 'hand', say: 'Now the hand. Round, as if you held an egg: firm enough to keep it, soft enough not to break it. Play any key, with the tip of a finger.', done: 'And the egg is still whole.', want: { any: true } },
    { say: 'Last one. Lift your arm a little, let it fall onto one key, and leave it there, heavy and lazy. Hold the key while you breathe out.', done: 'That is how it should feel. Always. If something is tight, come back to this.', want: { hold: 2.5 } },
  ]),
  stones: guide('Finding your way', 'No hurry, and no counting. Every key has its place.', 'Moss', ['Reading'], [
    { say: 'Look at the black keys. They come in groups of two and groups of three. Find the groups of TWO, and press both keys of each.', done: 'Two. And then a gap. I see it.', want: { group: 2, places: 3 } },
    { say: 'Now the groups of THREE. All three keys of each, please.', done: 'Two, three, two, three! All the way along!', want: { group: 3, places: 3 } },
    { say: 'The white key just LEFT of a group of two is called C. It is the front door of the whole piano. Find one.', done: 'C. The front door.', want: { key: 0, places: 1 } },
    { say: 'Every group of two has its own C. Find more of them, high and low.', done: 'They are all called the same, and they all sound related. Like cousins.', want: { key: 0, places: 4 } },
    { say: 'And the white key just LEFT of a group of THREE is called F. Find some.', done: 'C before the two, F before the three. Now nobody can get lost.', want: { key: 5, places: 2 } },
  ]),
  fingers: guide('Five fingers', 'The thumb is number one, the little finger is number five.', 'Moss', ['Reading', 'Ease'], [
    { say: 'Right hand. Your thumb is number 1, and it goes on the glowing C. One finger for every key: 1, 2, 3, 4, 5.', done: 'Five stones, five fingers. It fits!', want: { run: [60, 62, 64, 65, 67] }, labels: ONE_TO_FIVE },
    { say: 'And home again: 5, 4, 3, 2, 1. The hand stays where it is. Only the fingers walk.', done: 'Down the steps, and in at the door.', want: { run: [67, 65, 64, 62, 60] }, labels: ONE_TO_FIVE },
    { say: 'Now with gaps: 1, 3, 5, 3, 1. Fingers 2 and 4 wait on their own keys.', done: 'They waited. Good fingers.', want: { run: [60, 64, 67, 64, 60] }, labels: ONE_TO_FIVE },
    { say: 'And all mixed up: 3, 2, 1, 2, 3, 5, 1. You need not look at your hand. It knows where it is.', done: 'I could build a house on that hand.', want: { run: [64, 62, 60, 62, 64, 67, 60] }, labels: ONE_TO_FIVE },
  ]),
  warm: guide('Warm fingers', 'Slowly, and as even as you can.', 'Kit', ['Ease'], [
    { say: 'Up and down once. Every finger gets a turn at the fire.', done: 'Warm. Next.', want: { run: [60, 62, 64, 65, 67, 65, 64, 62, 60] }, labels: ONE_TO_FIVE },
    { say: 'Neighbours in pairs: 1 2, 2 3, 3 4, 4 5. Finger 4 is the shy one. Be nice to it.', done: 'It did it! Did you see? Number four!', want: { run: [60, 62, 62, 64, 64, 65, 65, 67] }, labels: ONE_TO_FIVE },
    { say: 'And one long one to finish. Hold it, and let your shoulders drop.', done: 'Like toast.', want: { hold: 3 } },
  ]),
  hum: task({ title: 'What the piano remembers', kind: 'ear', goal: 'No notes to read. Listen, then answer.', skills: ['Ear'], bpm: 58, opening: 'There is a tune stuck in this piano. Only the beginning of it.', phrases: [tune('E2:1.5 G4:0.5 A5 G4 E2:4')] }),
  buns: task({ title: 'Hot Cross Buns', goal: 'Three keys, and it is a real song.', bpm: 60, beat: 'soft', phrases: BUNS }),
  flower19: task({ title: 'A silent flower', goal: 'One key, two times. It is a small flower.', phrases: [tune('C1:2 C1:2')] }),
  flower20: task({ title: 'A silent flower', goal: 'Thumb, then little finger.', phrases: [tune('C1:2 G5:2')] }),
  flower21: task({ title: 'A silent flower', goal: 'Three neighbours, going up.', phrases: [tune('C1 D2 E3:2')] }),
  mill: task({
    title: 'The mill song', goal: 'Give the wheel an even beat. Slow is welcome.', skills: ['Pulse', 'Reading'], bpm: 60,
    opening: 'The wheel turns only when the beat is even. Listen how it should go.',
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
  lefty: task({
    title: 'Song of the big bell', goal: 'Left hand only. Little finger on the low C, thumb on G.', skills: ['Hands together', 'Reading'], bpm: 60, phrases: LEFT_STEPS.map((p) => hands(p)),
    opening: 'A new sign, for low notes. Fingers count from the thumb, so the left little finger is 5.',
  }),
  low: task({
    title: 'What the floor remembers', kind: 'ear', goal: 'Low notes, for the left hand. Listen, then answer.', skills: ['Ear', 'Hands together'], bpm: 60,
    opening: 'Put your left hand on the low C, E and G. Then listen with your feet.',
    phrases: ['L C5 G1 C5:2', 'L G1 E3 C5:2', 'L C5 D4 E3 C5'].map((p) => hands(p)),
  }),
  letter: task({
    title: 'Three lines of a letter', goal: 'Upper lines for the right hand, lower lines for the left. One after the other.', skills: ['Hands together', 'Reading'], bpm: 60,
    opening: 'Rest both hands on the keys now, each on its own C. Only one plays at a time.',
    phrases: ['C1 E3 G5:2 L G1 E3 C5:2', 'E3 D2 C1:2 L E3 D4 C5:2', 'L C5 D4 E3 F2 R G5 F4 E3 D2', 'C1:2 L C5:2'].map((p) => hands(p)),
  }),
  samefingers: task({
    title: 'Mirror hands', goal: 'Both thumbs together, then both little fingers. The hands do the same thing.', skills: ['Hands together', 'Reading'], bpm: 50, phrases: SAME.map((p) => hands(p)),
    opening: 'Both hands at once, the easy way: the same finger on each side. Left thumb on the low G, right thumb on middle C.',
  }),
  gap: task({
    title: 'Planks of sound', goal: 'The left hand lays a plank every two beats. The right hand walks on it.', skills: ['Hands together', 'Pulse'], bpm: 54, phrases: PLANKS.map((p) => hands(p)),
    opening: 'Left lays down the low notes. Hold each one for two beats, and the tune will not fall.',
  }),
  shift: task({
    title: 'Over the pass', goal: 'The right hand moves house. Look where the thumb goes next.', skills: ['Reading', 'Hands together'], bpm: 60, phrases: SHIFT.map((p) => hands(p)),
    opening: 'Five fingers are not enough for a mountain. Move the whole hand, so the thumb lands on G.',
  }),
  signs: task({
    title: 'Signs nobody has read', goal: 'New to everybody. Look first, then play.', skills: ['Reading'], bpm: 56, sight: true, phrases: freshSigns(() => 0.4),
    opening: 'The paint is still wet, so nobody can play it to you first. Find the first note, and look where it goes.',
  }),
  chimes: task({
    title: 'What the wind plays', kind: 'ear', goal: 'High chimes, then low ones. One hand each.', skills: ['Ear', 'Hands together'], bpm: 60,
    phrases: ['E3 G5 L C5 G1', 'G5 E3 C1 L C5', 'L C5 E3 G1 R C1'].map((p) => hands(p)),
  }),
  morning: task({
    title: 'The morning song', goal: 'Both hands, from the first step to the last.', skills: ['Hands together', 'Reading'], bpm: 60, phrases: MORNING.map((p) => hands(p)),
    opening: 'The song that held the bridge up, every morning, for forty years.',
  }),
  chords: task({
    title: 'Three at once', goal: 'First note by note. Then the same three keys together, with the pedal.', skills: ['Harmony', 'Reading'], bpm: 60, beat: 'soft',
    opening: 'A chord is only a small tune that cannot wait. Thumb, middle finger, little finger. Press the pedal just after the three notes sound.',
    phrases: ['C1 E3 G5:2 CEG135:4p', 'C1 F3 A5:2 CFA135:4p', 'D1 G3 B5:2 DGB135:4p', 'CEG135:4p CFA135:4p DGB135:4p CEG135:4p'].map((p) => tune(p)),
  }),
  changes: task({
    title: 'One finger moves', goal: 'Look which notes stay. Only the others have to go anywhere.', skills: ['Harmony', 'Reading'], bpm: 60, beat: 'soft',
    opening: 'From the first chord to the second, two fingers stay at home and one moves a single step. Feel how little it is.',
    phrases: ['CEG135:2 CEA125:2 CEG135:2 CEA125:2', 'CEA125:2 CFA135:2 CEA125:2 CFA135:2', 'CEG135:4p CEA125:4p CFA135:4p DGB135:4p'].map((p) => tune(p)),
  }),
  waves: task({
    title: 'Waves', goal: 'The same chords, note by note. A fresh pedal for every wave.', skills: ['Harmony', 'Touch'], bpm: 60, beat: 'soft',
    opening: 'Press the pedal with the first note of each wave, just after it sounds. Then let it carry the other three.',
    phrases: WAVES.map((p) => tune(p)),
  }),
  shell: task({
    title: 'What the shell remembers', kind: 'ear', goal: 'Bright or dark? Only the middle note decides.', skills: ['Ear', 'Harmony'], bpm: 60, beat: 'soft',
    opening: 'Listen to the middle note. Once it is a white key and sounds like morning. Once it is the black key just below it, and sounds like evening.',
    phrases: ['C1 E3 G5:2', 'C1 Eb3 G5:2', 'C1 E3 G5:2 C1 Eb3 G5:2'].map((p) => tune(p)),
  }),
  fair: task({
    title: 'Scarborough Fair', goal: 'The left hand holds two notes for a whole bar. The tune floats on them.', skills: ['Harmony', 'Hands together'], bpm: 72, meter: 3, phrases: FAIR.map((p) => hands(p)),
    opening: 'Three beats in every bar. Left hand down on the first one, and let it ring.',
  }),
  holes: task({
    title: 'A page with holes', goal: 'Where the page is torn, keep counting. Come back in on time.', skills: ['Pulse', 'Reading'], bpm: 60, beat: 'soft',
    opening: 'You cannot read what is in the hole, and you do not have to. The beat goes on without you. Count, and climb back in.',
    phrases: ['C1 E3 x:2 C1 D2 E3:2', 'G5 F4 E3 D2 x:2 C1:2', 'E3 F4 G5:2 x:4 G5 F4 E3 D2 C1:4'].map((p) => tune(p)),
  }),
  float: task({
    title: 'The evening tide', goal: 'Four chords in the left hand, and a song on top of them.', skills: ['Harmony', 'Hands together'], bpm: 56, phrases: FLOAT.map((p) => hands(p)),
    opening: 'You know all four chords. Now they move down to your left hand, and your right hand is free to sing.',
  }),
  line: task({
    title: 'One long line', goal: 'Begin quietly, grow to the middle, and let it go. All in one breath.', skills: ['Touch', 'Ease'], bpm: 60, phrases: LINE,
    opening: 'A phrase is a sentence. It has one word that matters most. Walk toward it, and then walk home.',
  }),
  byheart: task({
    title: 'By heart', goal: 'Look at it for as long as you like. When you play it in time, the page goes away.', skills: ['Reading', 'Ear'], bpm: 66, memory: true,
    phrases: VESPER.slice(0, 2).map((p) => tune(p)), chords: VESPER_CHORDS.slice(0, 2),
    opening: 'Do not learn eight notes. Learn one shape: up a little, and down the stairs.',
  }),
  pond: { ...FREE_TASK, title: 'What the pond says' },
  pieceOde: task({
    title: 'Ode to Joy, for the concert', goal: 'Low bells under the tune you know. From the first note to the last.', skills: ['Hands together', 'Reading'], bpm: 66, phrases: ODE_BOTH.map((p) => hands(p)),
    opening: 'This is the rehearsal. Take it apart, and put it back together.',
  }),
  pieceFair: task({
    title: 'Scarborough Fair, for the concert', goal: 'Three beats in a bar, and a slow swell under the tune.', skills: ['Harmony', 'Hands together'], bpm: 72, meter: 3, phrases: FAIR.map((p) => hands(p)),
    opening: 'This is the rehearsal. Take it apart, and put it back together.',
  }),
  pieceGrace: task({
    title: 'Amazing Grace, for the concert', goal: 'Three slow beats. Let every line breathe.', skills: ['Hands together', 'Reading'], bpm: 69, meter: 3, phrases: GRACE.map((p) => hands(p)),
    opening: 'This is the rehearsal. Take it apart, and put it back together.',
  }),
  duet: task({
    title: "Vesper's Song, for two", goal: 'Vesper plays the chords. You play only the tune on the page.', skills: ['Ear', 'Reading', 'Ease'], bpm: 66, duet: 'Vesper',
    phrases: VESPER.map((p) => tune(p)), chords: VESPER_CHORDS,
    opening: 'Vesper takes the low half of the piano, and you take the high half. The low notes are not yours. Just sing on top of them.',
  }),
  flower16: task({ title: 'A silent flower', goal: 'Quiet, louder, quiet. One breath.', phrases: [tune('C1? G5! C1:2?', undefined, 'smooth')], skills: ['Touch'] }),
  flower17: task({ title: 'A silent flower', goal: 'Look at it once. Then it closes its page.', phrases: [tune('G5 E3 F4 D2 C1:4')], skills: ['Reading'], memory: true }),
  flower18: task({ title: 'A silent flower', goal: 'The last one. Give it a proper ending, with both hands.', phrases: [hands('G1~2/D2 B1 CEG531~2/C2:2')], skills: ['Harmony', 'Hands together'] }),
  flower13: task({ title: 'A silent flower', goal: 'It opens three petals at the same moment.', phrases: [tune('C1 E3 G5 r CEG135:4p')], skills: ['Harmony'], beat: 'soft' }),
  flower14: task({ title: 'A silent flower', kind: 'ear', goal: 'It hums a dark little chord, note by note.', phrases: [tune('A1 C\'3 E\'5:2')], skills: ['Ear', 'Harmony'] }),
  flower15: task({ title: 'A silent flower', goal: 'The snail ate a hole in its page. Count through it.', phrases: [tune('C1 E3 x:2 G5:4')], skills: ['Pulse'] }),
  flower10: task({ title: 'A silent flower', goal: 'Both thumbs, then both little fingers.', phrases: [hands('G1=C1:2 C5=G5:2')], skills: ['Hands together'] }),
  flower11: task({ title: 'A silent flower', kind: 'ear', goal: 'It hums two notes at once. One for each hand.', phrases: [hands('C5=E3:2 G1=G5:2')], skills: ['Ear', 'Hands together'] }),
  flower12: task({ title: 'A silent flower', goal: 'It grows a little higher up. Move your hand to it.', phrases: [tune("G1 B3 D'5:2")] }),
  flower7: task({ title: 'A silent flower', goal: 'It grows on the left. Use that hand.', phrases: [hands('L C5 E3 G1:2')], skills: ['Hands together'] }),
  flower8: task({ title: 'A silent flower', kind: 'ear', goal: 'High, then low. One hand each.', phrases: [hands('E3 G5 L E3 G1')], skills: ['Ear', 'Hands together'] }),
  flower9: task({ title: 'A silent flower', goal: 'Now truly together. Hold the low note until the end.', phrases: [hands('C5/E3 F4 G5:2')], skills: ['Hands together'] }),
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
const LEFT = ['L C5 G1 E3 G1 C5 G1 C5:2', 'L C5 C5 G1 G1 C5 C5 G1:2'];
const TURNS = ['C1 D2 E3 C1 L C5 D4 E3 C5', 'E3 F4 G5:2 L E3 F2 G1:2', 'L C5 E3 G1:2 R G5 E3 C1:2', 'G5 E3 C1:2 L G1 E3 C5:2'];
const UNDER = ['C5/E3 D2 C1 D2 C5/E3:2 E3:2', 'C5/C1 E3 G5 E3 G1/D2:4', 'C5/G5 F4 E3 D2 C5/C1:4'];
const EAR_EASY = ['C1 E3 G5:2', 'G5 E3 C1:2', 'E3 F4 G5:2', 'C1 D2 E3:2', 'G5 G5 C1:2'];
const EAR_MORE = ['C1 D2 E3 C1', 'G5 F4 E3 D2', 'E3 G5 E3 C1', 'C1 G5 F4 E3'];
const FOUR = ['CEG135:2 CEA125:2 CEG135:4p', 'CEA125:4p CFA135:4p', 'CFA135:2 DGB135:2 CEG135:4p', 'CEG135:4p CEA125:4p'];
const CHORDS = [['CEG', 'DGB'], ['CEG', 'CFA'], ['CFA', 'CEG'], ['DGB', 'CEG']];

/** Two phrases that belong together: a question, and an answer that comes home. */
/** For the valley: three or five keys, and nothing long. */
const EASY = { melody: ['C1 D2 E3:2', 'E3 D2 C1:2', 'C1 D2 E3 D2 C1:4', 'E3 E3 D2 D2 C1:4'], steady: ['C1 C1 C1 C1', 'C1 C1 G5 G5', 'E3 E3 C1 C1'], hush: ['E3:2 C1:2', 'E3 D2 C1:2'], listen: ['C1 E3:2', 'E3 C1:2', 'C1 G5:2'] };
const FINISH = [
  ['C1 D2 E3 G5 E3:2 D2:2', 'C1 D2 E3 G5 D2:2 C1:2'], ['E3 E3 G5:2 F4 E3 D2:2', 'E3 E3 G5:2 F4 D2 C1:2'],
  ['G5:1.5 F4:0.5 E3 C1 D2:2 G5:2', 'G5:1.5 F4:0.5 E3 D2 C1:4'], ['C1 E3 G5 E3 F4 D2 G5:2', 'C1 E3 G5 E3 F4 D2 C1:2'],
];
/** What three clean phrases in a row are for: two phrases in one breath, from a mastered song if there is one. */
export function finishTask(turn: number, skills: SkillLevels, songs: Task[] = [], first = false): Task {
  const long = songs.filter((s) => s.phrases.length > 1);
  const base = { goal: 'Two phrases, one breath. Everything you have.', finish: 'burst' as const };
  if (first) return task({ title: 'Big finish', skills: ['Reading', 'Pulse'], beat: 'pop', ...base, phrases: [tune('C1 D2 E3:2 C1 D2 E3:2'), tune('E3 E3 D2 D2 C1:4')] });
  if (long.length) {
    const song = long[turn % long.length]!;
    const n = (turn % Math.floor(song.phrases.length / 2)) * 2;
    return { ...song, ...base, title: `Big finish: ${song.title}`, phrases: song.phrases.slice(n, n + 2), ...(song.chords && { chords: song.chords.slice(n, n + 2) }) };
  }
  return task({ title: 'Big finish', skills: ['Reading', 'Pulse'], beat: 'pop', ...base, phrases: FINISH[turn % (skills.Reading > 0.25 ? 4 : 2)]!.map((p) => tune(p)) });
}

/** A fresh, short phrase for each turn of an encounter. Longer ones come once a skill has grown. */
export function battleTask(move: MoveId, turn: number, skills: SkillLevels, known: Partial<Record<'clair' | 'saints' | 'row' | 'smooth' | 'short' | 'left' | 'turns' | 'under' | 'together' | 'four' | 'waves' | 'float' | 'heart' | 'first', boolean>> & { songs?: Task[] }): Task {
  /** What was learned in the marsh comes back every other turn. */
  const again = turn % 2 === 1;
  const pick = <T>(list: T[]): T => list[turn % list.length]!;
  if (known.first && move !== 'breathe') {
    if (move === 'chord') return task({ title: 'Two keys at once', goal: 'Fingers 1 and 3, down together. Then again.', skills: ['Harmony'], beat: 'soft', phrases: [tune('CE13:2 CE13:2')] });
    const base = { title: { melody: 'Melody', steady: 'Steady beat', hush: 'Soft touch', listen: 'Listen' }[move], phrases: [tune(pick(EASY[move]), move === 'hush' ? 'soft' : undefined)] };
    return task({ ...base, ...{
      melody: { goal: 'A few notes. That is all it takes.' }, steady: { goal: 'Even matters. Fast does not.', skills: ['Pulse' as const] },
      hush: { goal: 'As quietly as you can.', skills: ['Touch' as const] }, listen: { kind: 'ear' as const, goal: 'No notes to read. Listen, then answer.', skills: ['Ear' as const] },
    }[move] });
  }
  switch (move) {
    case 'melody': {
      // Songs the player has mastered come along into the adventure.
      if (known.songs?.length && turn % 3 === 0) {
        const song = known.songs[Math.floor(turn / 3) % known.songs.length]!;
        const n = Math.floor(turn / 3) % song.phrases.length;
        return { ...song, goal: 'You know this one. It does not, yet.', phrases: [song.phrases[n]!], ...(song.chords && { chords: [song.chords[n]!] }) };
      }
      if (known.heart && turn % 4 === 1) return task({ title: 'Melody, by heart', goal: 'Look at it well. The page goes away.', skills: ['Reading', 'Ear'], memory: true, phrases: [tune(VESPER[(turn >> 2) % 4]!)] });
      if (known.float && turn % 4 === 2) return task({ title: 'Melody over chords', goal: 'Hold the chord with your left hand. Sing with your right.', skills: ['Reading', 'Harmony', 'Hands together'], bpm: 56, phrases: [hands(FLOAT[(turn >> 2) % 4]!)] });
      if (known.together && turn % 4 === 0) return task({ title: 'Melody, both hands at once', goal: 'The hands move like a mirror.', skills: ['Reading', 'Hands together'], bpm: 56, phrases: [hands([...SAME.slice(1), ...MORNING][(turn >> 2) % 4]!)] });
      if (known.turns && !again) {
        const under = known.under && turn % 4 === 2;
        return task({ title: 'Melody for two hands', goal: under ? 'Hold the low note while the tune goes on.' : 'One hand asks, the other answers.', skills: ['Reading', 'Hands together'], phrases: [hands(under ? UNDER[(turn >> 2) % 3]! : TURNS[(turn >> 1) % 4]!)] });
      }
      const smooth = known.smooth && again;
      const list = [...MELODY.slice(0, skills.Reading > 0.25 ? 6 : 4), ...(known.clair ? CLAIR : []), ...(known.saints ? SAINTS.slice(0, 2) : []), ...(known.row ? ROW.slice(0, 2) : [])];
      return task({ title: 'Melody', goal: smooth ? 'Join the notes under the curved line.' : 'Read it, then play it in time.', skills: smooth ? ['Reading', 'Touch'] : ['Reading'], phrases: [tune(pick(list), undefined, smooth ? 'smooth' : undefined)] });
    }
    case 'steady':
      if (known.left && !again) return task({ title: 'Steady beat', goal: 'The left hand is a good drummer. Keep it even.', skills: ['Pulse', 'Hands together'], phrases: [hands(LEFT[(turn >> 1) % 2]!)] });
      return task({ title: 'Steady beat', goal: known.short && again ? 'Even, and short. Dots mean spring away.' : 'Even matters. Fast does not.', skills: ['Pulse'], phrases: [tune(pick(STEADY.slice(0, skills.Pulse > 0.25 ? 4 : 2)), undefined, known.short && again ? 'short' : undefined)] });
    case 'hush':
      return task({ title: 'Soft touch', goal: 'As quietly as you can.', skills: ['Touch'], phrases: [tune(pick(HUSH), 'soft')] });
    case 'listen':
      return task({ title: 'Listen', kind: 'ear', goal: 'No notes to read. Listen, then answer.', skills: ['Ear'], phrases: [tune(pick(skills.Ear > 0.3 ? EAR_MORE : EAR_EASY))] });
    case 'chord':
      if (known.waves && turn % 3 === 1) return task({ title: 'Chord, in waves', goal: 'Note by note, with a fresh pedal for every wave.', skills: ['Harmony'], beat: 'soft', phrases: [tune(pick(WAVES))] });
      if (known.four && turn % 3 === 2) return task({ title: 'Chords that lean on each other', goal: 'Look which notes stay.', skills: ['Harmony'], beat: 'soft', phrases: [tune(pick(FOUR))] });
      return task({ title: 'Chord', goal: 'Three fingers together, then a fresh pedal.', skills: ['Harmony'], beat: 'soft', phrases: [pick(CHORDS).map((c) => chord(c))] });
    case 'breathe':
      return task({ title: 'Breathe', kind: 'breathe', goal: 'Press one key gently. Hold it while you breathe out.', skills: ['Ease'], phrases: [tune('G5:4')] });
  }
}
