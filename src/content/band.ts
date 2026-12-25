import { CHAIRS, type Chair, type Line, type Part, type Seat } from '../core/ensemble';
import type { Rpg } from '../core/rpg';
import type { Scene } from './story';

type Strokes = NonNullable<Part['strokes']>;
/** The same few sounds for everything a beat can ask for. */
const strokes = (low: Strokes['kick'], back: Strokes['kick'], tick: Strokes['kick'], light: Strokes['kick']): Strokes => ({
  kick: low!, ekick: low!, snare: back!, esnare: back!, eclap: back!, rim: tick!, hat: light!, ehat: light!, open: light!, eopen: light!, ride: light!, brush: light!,
});

export interface Musician {
  id: string;
  name: string;
  chair: Chair;
  plays: string;
  /** What has to have happened between the two of you. */
  after: string;
  text: string;
  size: number;
  part: Part;
}
/** Everybody you have helped picks up what they have at home. */
export const MUSICIANS: readonly Musician[] = [
  { id: 'moss', name: 'Moss', chair: 'beat', plays: 'a wooden box', after: 'stones', size: 1.1, text: 'Built it himself. Warm, round and never in a hurry.', part: { strokes: strokes(['conga', 1.1], ['slap', 1.4], ['wood', 0.9], ['shaker', 0.75]) } },
  { id: 'brill', name: 'Oma Brill', chair: 'beat', plays: 'drum and spoons', after: 'mill', size: 1, text: 'Tock, tock, tock. The mill has never kept better time.', part: { strokes: strokes(['tom', 0.8], ['spoon', 2.2], ['spoon', 1.3], ['tamb', 0.5]) } },
  { id: 'nima', name: 'Nima', chair: 'beat', plays: 'a paint tin', after: 'signs', size: 0.82, text: 'Two brushes, one tin. Light and quick, with a few splashes.', part: { strokes: strokes(['tom', 0.65], ['tin', 0.5], ['tin', 0.25], ['brush', 0.85]) } },
  { id: 'barto', name: 'Barto', chair: 'low', plays: 'double bass', after: 'barto', size: 1.06, text: 'It was at the bottom of the backpack. Do not ask how.', part: { voice: 'upright' } },
  { id: 'hollis', name: 'Hollis', chair: 'low', plays: 'tuba', after: 'lefty', size: 1.1, text: 'Whoever rings great bells has the breath for it.', part: { voice: 'tuba' } },
  { id: 'nerea', name: 'Nerea', chair: 'low', plays: 'cello', after: 'waves', size: 1.05, text: 'Long, dark notes that come and go like a swell.', part: { voice: 'cello', up: 12 } },
  { id: 'odile', name: 'Odile', chair: 'chords', plays: 'harmonium', after: 'knack', size: 1.02, text: 'Forty years of teaching, and she still counts under her breath.', part: { voice: 'harmonium' } },
  { id: 'marlo', name: 'Marlo', chair: 'chords', plays: 'accordion', after: 'chords', size: 1.1, text: 'Three notes at once, and salt in the bellows.', part: { voice: 'accordion' } },
  { id: 'perrin', name: 'Perrin', chair: 'chords', plays: 'guitar', after: 'holes', size: 1.02, text: 'Plays every song to the end now. Every single one.', part: { voice: 'nylon' } },
  { id: 'pim', name: 'Pim', chair: 'air', plays: 'bird whistle', after: 'bird', size: 0.7, text: 'The wooden bird answers whenever you leave it room.', part: { voice: 'whistle', up: 12 } },
  { id: 'rin', name: 'Right', chair: 'air', plays: 'violin', after: 'shift', size: 1.02, text: 'High up is the best place for it.', part: { voice: 'violin' } },
  { id: 'juno', name: 'Juno', chair: 'air', plays: 'trumpet', after: 'byheart', size: 1, text: 'Softly! The plants in the glasshouse are used to it.', part: { voice: 'trumpet' } },
];
export const CHAIR_NAMES: Record<Chair, { name: string; text: string; auto: string }> = {
  beat: { name: 'Beat', text: 'Keeps the time.', auto: 'The drums that belong to the song' },
  low: { name: 'Bass', text: 'Plays the lowest note of every chord.', auto: 'The bass that belongs to the song' },
  chords: { name: 'Chords', text: 'Fills in the harmony.', auto: 'The sound that belongs to the song' },
  air: { name: 'Answers', text: 'Waits until the tune leaves room, and then answers it.', auto: 'What belongs to the song' },
};

const byId = (id: Seat): Musician | undefined => MUSICIANS.find((m) => m.id === id);
export const joined = (f: Rpg['flags']): Musician[] => MUSICIANS.filter((m) => f[m.after]);
/** Who sits where right now. A chair whose person is not there yet goes to whoever fits. */
export const seated = (r: Rpg): Musician[] => CHAIRS.flatMap((c) => {
  const m = byId(r.band[c]);
  return m && m.chair === c && r.flags[m.after] ? [m] : [];
});
export function lineOf(r: Rpg): Line {
  const here = seated(r);
  return Object.fromEntries(CHAIRS.map((c) => [c, here.find((m) => m.chair === c)?.part ?? (r.band[c] === 'none' ? 'none' : 'auto')])) as Line;
}
/** Those who have just become friends. They take a free chair, but never push anybody off one. */
export function newcomers(r: Rpg): Musician[] {
  const list = joined(r.flags).filter((m) => !r.flags[`plays ${m.id}`]);
  for (const m of list) {
    r.flags[`plays ${m.id}`] = true;
    if (r.band[m.chair] === 'auto') r.band[m.chair] = m.id;
  }
  return list;
}
/** "Moss, Barto and Odile". */
export const names = (list: readonly string[]): string => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

/** Who comes to listen, once you know them. */
const GUESTS: readonly (readonly [sprite: string, flag: string])[] = [
  ['senn', 'senn'], ['brill', 'met'], ['barto', 'met'], ['pim', 'bird'], ['odile', 'odile'], ['moss', 'mossMet'], ['tib', 'oar'], ['tarn', 'tarn'], ['wren', 'wren'], ['hollis', 'hollis'],
  ['lark', 'larkSeen'], ['quill', 'quill'], ['lin', 'lin'], ['rin', 'rin'], ['nima', 'nima'], ['marlo', 'marlo'], ['nerea', 'nerea'], ['perrin', 'perrin'], ['maren', 'maren'], ['juno', 'juno'],
];
export const guests = (r: Rpg): string[] => {
  const busy = seated(r).map((m) => m.id);
  return GUESTS.filter(([s, f]) => r.flags[f] && !busy.includes(s)).map(([s]) => s);
};
/** Where the band and the listeners stand at the fair. */
export const BANDSTAND = {
  ilo: [1182, 292], kit: [1128, 300], back: [1182, 430],
  band: [[1082, 268], [1284, 268], [1134, 244], [1236, 244]],
  crowd: [[1090, 452], [1260, 440], [1000, 420], [1350, 470], [1175, 470], [1000, 540], [1040, 500], [1300, 510], [1130, 520], [1215, 525], [1060, 570], [1180, 580]],
} as const;
export const SET_LENGTH = 3;

/** An evening on the stage of the fair: three songs you know, one after the other, with your own band. */
export const bandstand: Scene = async (s) => {
  const { people, songs } = s.troupe();
  if (songs < SET_LENGTH) {
    await s.say('kit', 'A real stage! With a curtain! People play three songs here, one after the other.', songs ? `We know ${songs} so far. Any piano with a songbook will do, and then we come back.` : 'We need three songs we can play to the end. Any piano with a songbook will do, and then we come back.');
    return;
  }
  if (!s.has('gig')) await s.say('kit', 'A real stage! With a curtain! Three songs in a row, everybody who wants to listen, and us.', people ? `And ${people === 1 ? 'one friend who plays along' : `${people} friends who could play along`}. You choose who, in the menu, under Band.` : 'I will hum along. Quietly. More or less.');
  const a = await s.ask('kit', 'The lanterns are lit. Shall we play tonight?', 'Yes, tonight.', 'Not tonight.');
  if (a !== 0) return;
  const good = await s.gig();
  if (good === null) return s.say('kit', 'Next time. The stage is not going anywhere. I looked underneath, and it is nailed down.');
  s.set('gig');
  const first = good === SET_LENGTH && !s.owns('camptown');
  await s.say('kit', good === SET_LENGTH ? 'Three songs. THREE! And nobody went home. Did you see that nobody went home?' : good ? `${good === 1 ? 'One song' : 'Two songs'} that everybody was humming, and ${good === 1 ? 'two' : 'one'} that was more of an adventure. That is an evening!` : 'It wobbled all over the place, and you finished every single song. That is what being on a stage is.');
  await s.give(5 + good * 10, first ? 'camptown' : undefined);
  if (first) await s.say('kit', 'Somebody left sheet music on the edge of the stage. Camptown Races! It goes "doo-dah". That is my part. I am going to be very good at it.');
};
