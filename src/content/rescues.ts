import type { Rpg } from '../core/rpg';
import type { Sky } from '../core/weather';
import type { Pt } from '../core/nav';
import type { Scene, Speaker } from './story';

/** Six evenings on which somebody needs a song they can hold on to. */
export const RESCUE_IDS = ['bridge', 'mere', 'crown', 'span', 'quay', 'hall'] as const;
export type RescueId = (typeof RESCUE_IDS)[number];

export interface Rescue {
  /** The song has been played in the story before. */
  needs: string;
  song: string;
  title: string;
  /** For the quest list. */
  where: string;
  who: string;
  /** Somebody of this place who is out there now, and cannot also stand here. */
  gone?: string;
  /** A picture that floats, instead of somebody who walks. */
  boat?: boolean;
  size: number;
  /** From danger to safety. */
  path: Pt[];
  storm: Partial<Sky>;
  /** What hides the way: its colour, and how thick it is at the start. */
  veil: { colour: string; most: number };
  /** Only a small light falls on the page. */
  dark?: boolean;
  /** Said on the screen, after a good line and after one that fell apart. */
  closer: string[];
  back: string;
}
export const RESCUES: Record<RescueId, Rescue> = {
  bridge: {
    needs: 'awake', song: 'ode', title: 'The storm on the bridge', where: 'on the Sleeping Bridge', who: 'pim', size: 0.86,
    path: [[60, 350], [350, 395], [620, 455], [780, 485], [905, 510], [965, 575], [930, 640]],
    storm: { rain: 1, wind: 1, mist: 0.8, sun: 0 }, veil: { colour: '16 28 46', most: 0.62 },
    closer: ['Pim heard that! There, one step!', 'More! Pim is walking on the beat!', 'I can see the bird under the coat!', 'Nearly here!'], back: 'Pim has stopped. Stay with the drums, and Pim will too.',
  },
  mere: {
    needs: 'mirror', song: 'moonlight', title: 'The boat in the fog', where: 'by the Still Water', who: 'tibBoat', boat: true, size: 1.35,
    path: [[1240, 470], [1170, 505], [1090, 555], [1020, 625]],
    storm: { rain: 0, wind: 0.1, mist: 1, sun: 0 }, veil: { colour: '150 170 188', most: 0.8 },
    closer: ['The little lamp turned round! Tib hears you!', 'Tib is paddling with both hands!', 'Softly now, and still Tib hears it!', 'I can count the freckles!'], back: 'The lamp is drifting off. Give Tib the next line, big and round.',
  },
  crown: {
    needs: 'quarrel', song: 'jacques', title: 'The chain', where: 'under the Two Bells', who: 'fenn', size: 0.84,
    path: [[600, 725], [680, 772], [730, 825], [810, 880], [980, 900]],
    storm: { rain: 0.5, wind: 1, mist: 0.5, sun: 0 }, veil: { colour: '34 18 30', most: 0.6 },
    closer: ['Fenn looked down! It is in the boots!', 'Both hands! Fenn is coming!', 'Further! Away from that bell!', 'One more, and the bell can do what it likes!'], back: 'Fenn stopped to listen. Nothing came up through the stones. The next line!',
  },
  span: {
    needs: 'blank', song: 'odetwins', title: 'White on white', where: 'on the bridge between the peaks', who: 'nima', gone: 'nima', size: 0.82,
    path: [[1850, 285], [1680, 330], [1520, 400], [1360, 455], [1220, 510]],
    storm: { rain: 1, wind: 1, mist: 1, sun: 0 }, veil: { colour: '206 218 232', most: 0.8 },
    closer: ['A red hat! No, a paintbrush! It is Nima!', 'The planks hold as long as you play!', 'Nima is right over the middle!', 'Two more steps!'], back: 'The planks went thin. Nima is holding on. Left hand first, then the tune!',
  },
  quay: {
    needs: 'flawless', song: 'fair', title: 'The tide comes home', where: 'at the Harbour of Still Boats', who: 'nereaBoat', boat: true, size: 1.6,
    path: [[2010, 930], [1800, 1060], [1500, 1130], [1220, 1150], [1010, 1140]],
    storm: { rain: 1, wind: 1, mist: 0.6, sun: 0 }, veil: { colour: '10 30 44', most: 0.62 },
    closer: ['She rows on your ONE! Every time!', 'Over the big one! Did you see?', 'I can hear her counting!', 'Get the rope ready!'], back: 'That wave turned the boat round. Find the ONE again. She is waiting for it.',
  },
  hall: {
    needs: 'finale', song: 'vesper', title: 'The dark before the concert', where: 'in the great hall of the palace', who: 'juno', size: 0.96, dark: true,
    path: [[330, 800], [520, 760], [700, 740], [880, 730], [1050, 740]],
    storm: { wind: 1, sun: 0 }, veil: { colour: '5 6 16', most: 0.86 },
    closer: ['Listen, the glasses stopped rattling!', 'Juno is walking! By ear!', 'Round the chairs, and not one clink!', 'Nearly at the steps!'], back: 'It got dark again over there. Your hands know this. Let them.',
  },
};
export const rescued = (f: Rpg['flags']): number => RESCUE_IDS.filter((id) => f[`safe ${id}`]).length;
/** Somebody is out there at this moment. */
export const calls = (id: RescueId) => ({ flags: f }: Rpg): boolean => !!f[RESCUES[id].needs] && !f[`safe ${id}`];
export const calmed = (id: RescueId) => ({ flags: f }: Rpg): boolean => !!f[`safe ${id}`];
export const nextCall = (r: Rpg): RescueId | undefined => RESCUE_IDS.find((id) => calls(id)(r));

type Lines = [Speaker, ...string[]][];
interface Words { before: Lines; safe: Lines; lost: Lines; after: string }
const WORDS: Record<RescueId, Words> = {
  bridge: {
    before: [
      ['tale', 'The light goes out of the sky as if somebody had closed a lid. Then the rain comes, all of it at once.'],
      ['kit', 'There is somebody at the far end of the bridge. Small. With a wooden bird under one arm. Ilo, that is PIM!'],
      ['tale', 'Pim takes one step, and stops. The keys of the bridge are wet and black, and the lanterns have blown out.'],
      ['ilo', 'Pim can hear, even if Pim cannot see. Something steady to walk on. The Ode. Everybody knows how that one goes on.'],
    ],
    safe: [
      ['pim', 'I walked on it! On the song! One foot was "joy" and the other foot was the bit after it!'],
      ['kit', 'And the bird is dry! You are not dry at all, but the bird is completely dry!'],
      ['pim', 'I could not see the edge. But I always knew when the next step was. So I just did that one, and then the next one.'],
    ],
    lost: [['tale', 'Pim crouches behind the old arch, out of the wind, and waves. Nobody has fallen. Nobody is going to.'], ['kit', 'Pim is all right there. Breathe out. We make it slower, and we try again.']],
    after: 'This is where Pim came through the storm. The stones still smell of rain. Shall we play it once more?',
  },
  mere: {
    before: [
      ['tale', 'Fog comes over the water without a sound, and the lanterns go out of sight one after the other. All but one, and that one is moving.'],
      ['kit', 'Hello? HELLO? It is Tib! In a boat! With a frog! And without any oars!'],
      ['ilo', 'Fog swallows a shout, and then you cannot tell where it came from. But a tune that is loud, and then soft, and always from here...'],
      ['kit', 'Loud so that Tib hears it. Soft so that Tib has to listen. Oh, that is CLEVER.'],
    ],
    safe: [
      ['tib', 'I was not lost! The FROG was lost. I was with the frog.', 'When you played it loud I knew where you were. When you played it soft I stopped splashing, to hear it. And then I heard how close I was.'],
      ['kit', 'Where are your oars, Tib?'],
      ['tib', '...Those are lost.'],
    ],
    lost: [['tale', 'The boat bumps softly against a lantern post, and stays. Far out, somebody small begins to tell a frog a story.'], ['kit', 'Tib has got hold of a post. We have time. Slower, and bigger in the loud ones.']],
    after: 'The fog is gone, and so are the oars. Tib still says it was the frog. Shall we play the moonlight again?',
  },
  crown: {
    before: [
      ['tale', 'The wind has turned. High up in the old tree a link of chain opens by the width of a finger, and the great bell sinks a hand deeper.'],
      ['kit', 'And who is standing right under it, picking mushrooms? FENN! FENN! Fenn cannot hear me. Fenn cannot hear ANYTHING!'],
      ['ilo', 'Not with the ears. With the boots. Low notes come along the ground.'],
      ['kit', 'The right hand asks and the left hand answers! And the left hand goes straight into Fenn\'s feet!'],
    ],
    safe: [
      ['tale', 'Fenn takes the last step. Behind that green hat the great bell drops, sweeps over the very spot with one enormous note, and hangs still again. The chain has caught.'],
      ['fenn', 'Ohh. THAT one I heard. Up to the hat.', 'I felt somebody walking down there under the stones. First the one foot, then the other. I thought, that is good company, I will go along. And here you are.'],
      ['kit', 'You were nearly a mushroom, Fenn!'],
      ['fenn', 'A lime? No, thank you.'],
    ],
    lost: [['tale', 'The chain catches on a branch as thick as a barrel, and holds. Fenn has found another mushroom.'], ['kit', 'It holds! For now. Again, slower. And give the left hand a bit of weight.']],
    after: 'Hollis has put a new chain on the great bell. Fenn has asked for the music again. Shall we?',
  },
  span: {
    before: [
      ['tale', 'Snow comes up from below, the way it does here, and in one breath the other mountain is gone.'],
      ['rin', 'Nima went over to paint a sign. A small one, Nima said. That was an hour ago.'],
      ['lin', 'The middle of the bridge is made of what you played. In this wind it will not last by itself. It must be played NOW, while somebody walks on it.'],
      ['ilo', 'Both hands, then. The left one lays the planks.'],
      ['kit', 'And the right one shows where!'],
    ],
    safe: [
      ['nima', 'I had my eyes shut! The whole way! I put my foot down on every low note, and there was a plank under it. EVERY time!'],
      ['lin', 'I heard you miss one.'],
      ['rin', 'And I heard you go on.'],
      ['nima', 'The sign says "Mind the gap". I think I will take it down.'],
    ],
    lost: [['tale', 'Nima sits down in the lee of the far gate and pulls the hat over both ears. It is a good hat.'], ['lin', 'The gate is dry, and there is bread in the box. Take the time you need. Left hand alone first, if that helps.']],
    after: 'Nima has painted a new sign here. It says "Mind the music". Shall we lay the planks once more?',
  },
  quay: {
    before: [
      ['tale', 'The sea has remembered everything now, also how to be angry. The boats pull at their ropes, and out beyond the wall something blue goes up, and down, and up.'],
      ['marlo', 'Nerea went out. First time in eleven years. And I said, go on, it is only a little swell. I SAID that.'],
      ['kit', 'She is rowing against it. She pulls when it pushes. She needs to know when!'],
      ['ilo', 'It comes in threes. ONE, two, three. If the low notes fall on every ONE, she can pull on them.'],
    ],
    safe: [
      ['nerea', 'Do not make such faces. I have been wet before.', 'A wave is not strong all the time. It is strong once, and then it breathes twice. I had forgotten where the once was. You told me.'],
      ['marlo', 'I will never say "only a little swell" again.'],
      ['nerea', 'You will. And I will go out again. Here, hold this. It is a fish.'],
    ],
    lost: [['tale', 'Nerea drops the anchor, folds her arms, and waits for the sea to get tired first. She has done this before. The sea has not.'], ['kit', 'The anchor holds. She is not even worried! Slower, and a nice round ONE.']],
    after: 'A blue boat, a coil of rope, and a fish that somebody has forgotten. Shall we play the three beats again?',
  },
  hall: {
    before: [
      ['tale', 'Tonight there is a concert, and all six hundred chairs are waiting for it. Then a black cloud stands in the windows, a gust goes through the hall, and every candle is out at once.'],
      ['kit', 'It is dark. It is VERY dark. Ilo, is that your foot? Is that MY foot?'],
      ['vesper', 'Juno has just come in, with forty glasses on a tray, and there is a step somewhere. There is always a step. And you can hardly see the page.'],
      ['ilo', 'I do not need the whole page. I have had this tune since the first morning.'],
      ['vesper', 'Then play it, so that Juno knows where we are. And if you miss a note, let us hear how one goes on.'],
    ],
    safe: [
      ['tale', 'The cloud moves on. One after the other the candles come back, and there stands Juno, one hand on the stage, with forty glasses on a tray.'],
      ['juno', 'Not one! I did not drop ONE! I just went to where the music was.'],
      ['vesper', 'It was in this room, and it was just as quiet, when I stopped. You went on. In the dark. I think I shall sleep very well tonight.'],
    ],
    lost: [['tale', 'Juno sits down on the floor with the tray, very carefully, and eats an orange in the dark.'], ['vesper', 'It is only dark. It is not a disaster. I would have liked to know that earlier. Take a breath, and begin again.']],
    after: 'The candles burn, and Juno has left you an orange on the edge of the stage. Shall we play it once more, with the lights down?',
  },
};

const rescue = (id: RescueId): Scene => async (s) => {
  const { before, safe, lost, after } = WORDS[id];
  const again = s.has(`safe ${id}`);
  const tell = async (l: Lines) => { for (const [who, ...said] of l) await s.say(who, ...said); };
  if (!again && !s.has(`saw ${id}`)) {
    await tell(before);
    s.set(`saw ${id}`);
  }
  let line = again ? after : 'You know this song. Your first note starts the drums, and then it goes on until everybody is safe. Ready?';
  for (let slower = 0; ;) {
    const a = await s.ask('kit', line, 'Play, now!', 'Let me practise the song first.', again ? 'Another time.' : 'Not yet. I will be back.');
    if (a === 2) return again ? undefined : s.say('kit', 'They are holding on. Really. Nobody here is in a hurry except the weather.');
    if (a === 1) {
      line = (await s.rehearse(id)) ? 'You have it! Now for the real thing?' : 'It is all right. We can also just try.';
      continue;
    }
    const end = await s.rescue(id, slower);
    if (end === 'safe') break;
    if (end === 'lost') {
      slower++;
      await tell(lost);
      line = 'Once more, a little slower?';
    } else line = 'Shall we begin again? They are still holding on.';
  }
  if (again) {
    await s.say('kit', 'That one would get anybody home.');
    return s.give(5);
  }
  s.set(`safe ${id}`);
  await tell(safe);
  await s.give(30);
  const n = RESCUE_IDS.filter((x) => s.has(`safe ${x}`)).length;
  if (n >= 3 && !s.owns('bonnie')) {
    await s.give(0, 'bonnie');
    await s.say('kit', 'A song came with the thanks! My Bonnie Lies over the Ocean. It is about waiting for somebody to come home. It is in your songbook.');
  }
  if (n === RESCUE_IDS.length && !s.owns('beacon')) {
    await s.give(0, 'beacon');
    await s.say('kit', 'And a coat! From all six of them. It is as bright as a lighthouse, so that next time everybody can see where the music comes from.');
  }
};
export const RESCUE_TALK: Record<string, Scene> = Object.fromEntries(RESCUE_IDS.map((id) => [`rescue ${id}`, rescue(id)]));
