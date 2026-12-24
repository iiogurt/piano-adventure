import type { Rpg } from '../core/rpg';
import type { Scene, Stage } from './story';
import type { LarkSong } from './tasks';

/** Six places to trade lines in, and one where nobody wins. */
export type LarkPlace = Exclude<LarkSong, 'court'>;
export const LARK_PLACES: Record<LarkPlace, { needs: (f: Rpg['flags']) => boolean; where: string; song: string; hello: string }> = {
  camp: { needs: (f) => !!f.buns, where: 'by the fire at the foot of the stairs', song: 'Hot Cross Buns', hello: 'We take Hot Cross Buns. Everybody knows it, so nobody has an excuse.' },
  bridge: { needs: (f) => !!f.lanterns, where: 'on the Sleeping Bridge', song: 'Jingle Bells', hello: 'We take Jingle Bells. Yes, in spring! People are furious. I love it.' },
  reeds: { needs: (f) => !!f.hop, where: 'among the reeds of the marsh', song: 'Yankee Doodle', hello: 'We take Yankee Doodle. It was made for running away.' },
  ropes: { needs: (f) => !!f.letter, where: 'by the fallen bells in the wood', song: 'Lightly Row', hello: 'We take Lightly Row, with two hands. The right one has a line, then the left one. Mine hardly ever talk to each other.' },
  span: { needs: (f) => !!f.gap && (!f.hushed || !!f.blank), where: 'on the bridge between the peaks', song: 'Aura Lee', hello: 'We take Aura Lee. It is slow. I picked a slow one, and I would rather not talk about it.' },
  flats: { needs: (f) => !!f.waves, where: 'out on the glass flats', song: 'Silent Night', hello: 'We take Silent Night. Three beats, and the left hand rocks. You cannot hurry it. I have tried, it just falls over.' },
};
export const PLACES = Object.keys(LARK_PLACES) as LarkPlace[];
export const met = (f: Rpg['flags']): number => PLACES.filter((p) => f[`lark ${p}`]).length;
export const won = (f: Rpg['flags']): number => PLACES.filter((p) => f[`won ${p}`]).length;
export const larkAt = (place: LarkSong) => ({ flags: f }: Rpg): boolean => (place === 'court' ? !!f.line && met(f) === PLACES.length : LARK_PLACES[place].needs(f));
/** The next place where she waits. */
export const larkNext = (r: Rpg): LarkPlace | undefined => PLACES.find((p) => !r.flags[`lark ${p}`] && larkAt(p)(r));

const HELLO: string[][] = [
  ['Mind your toes! Or stand still and be amazed. I am Lark. Eleven songs in nine minutes, that is my record. There were supposed to be twelve.', 'You fix pianos? Then trade lines with me. You play one, I play one. The drums keep the time, because I certainly will not.'],
  ['You again! I have been practising. Well, I have been playing. It is nearly the same.', 'I am down to eight minutes. One of the songs may have been missing its middle.'],
  ['There was a crowd yesterday, and they clapped. Then a small boy asked for something he could sing along to. I did not know one that he could keep up with.', 'Never mind! Drums!'],
  ['Do you ever stop at the place that goes wrong? I always jump over it. There are quite a lot of those places by now. I have to jump rather far.'],
  ['I tried it slowly. At night, on my own, so that nobody would hear. It was AWFUL. I could hear everything!', 'I am going to try again tonight. Tell nobody. Come on, lines!'],
  ['I know why I am fast, you know. If I slow down, people have time to notice.', 'Notice what? Well. Me. ...Anyway! Drums!'],
];
const WON: string[][] = [
  ['What? No. Those drums were slow. Those drums were definitely slow.', 'Fine. You were THERE, on every beat. How do you do that? Do you just wait for it? See you further down the road. Bring your ears!'],
  ['Again! And you never even hurry. It is infuriating. ...Is it nice?'],
  ['Somebody could have sung along to that. I nearly did. I stopped myself just in time.'],
  ['You jumped over nothing. I was listening so hard that I forgot to be annoyed.'],
  ['I was better, though. Was I not? Say it. Say it! ...Thank you.'],
  ['You win, and I do not even mind. How odd. I always thought that minding was the whole point.'],
];
const LOST: string[][] = [
  ['Ha! Did you see that? You did not. It was too fast!', 'Your lines were good, though. Annoyingly good. I never said that. See you further down the road!'],
  ['Mine! ...You played the end better. I only got there first.'],
  ['I won, and it is over already. It always is. Do you have that too?'],
  ['Mine, and with fewer wrong notes than ever. I counted them. I have never counted them before.'],
  ['Mine! And this time I know why. I played it slowly last night. Eleven times.'],
  ['I won. And I heard your lines, all of them, because for once I was not busy with my next one. They were lovely.'],
];

/** Shows her the song or trades lines with her. `n` is how many places came before this one. */
const duel = (place: LarkPlace): Scene => async (s) => {
  const flags = Object.fromEntries(PLACES.flatMap((p) => [`lark ${p}`, `won ${p}`]).filter((f) => s.has(f)).map((f) => [f, true as const]));
  const n = met(flags);
  const first = !s.has(`lark ${place}`);
  if (first && !s.has(`hi ${place}`)) {
    await s.say('lark', ...HELLO[n]!);
    if (n === 0) await s.say('kit', 'That was very fast. Was it also right?');
    if (n === 0) await s.say('lark', 'At my speed nobody can tell. That is the trick!');
    s.set('larkSeen');
    s.set(`hi ${place}`);
  }
  const { hello, song } = LARK_PLACES[place];
  for (let shown = false; ; shown = true) {
    const knows = s.has(`knows ${place}`) || place === 'camp';
    const line = shown ? (knows ? 'You have it. I can hear that you have it. So?' : 'It is still here, and so am I.') : first ? hello : s.has('lark') ? `${song}, for old times? I shall count. Out loud, if I have to.` : `${song} again? I have plenty of time. I never have plenty of time!`;
    const a = await s.ask('lark', line, ...(knows ? ['I am ready. Drums!', 'Show me the song again.'] : ['Show me the song first.']), 'Not now.');
    if (a === (knows ? 2 : 1)) return s.say('lark', 'Then I will play it eleven more times. Quickly.');
    if (!knows || a === 1) {
      if (await s.learn(place)) s.set(`knows ${place}`);
      continue;
    }
    break;
  }
  const end = await s.duel(place, first ? n : Math.max(0, n - 1));
  if (!end) return s.say('lark', 'Leaving in the middle? I do that too. It is all right. I will be here.');
  const fresh = end === 'won' && !s.has(`won ${place}`);
  if (end === 'won') s.set(`won ${place}`);
  if (first) {
    s.set(`lark ${place}`);
    await s.say('lark', ...(end === 'won' ? WON : LOST)[n]!);
    if (end === 'lost' && n === 0) await s.say('kit', 'She is good when she does not run! We can ask her again, any time. Or we just go on.');
  } else await s.say('lark', end === 'won' ? 'Yours! I am going to think about that fourth bar all night. Slowly.' : 'Mine! One more? No? You will be back. I can see it in your fingers.');
  await s.give(first ? (end === 'won' ? 20 : 12) : fresh ? 10 : 4);
  if (won({ ...flags, ...(end === 'won' && { [`won ${place}`]: true as const }) }) >= 3 && !s.owns('cucaracha')) {
    await s.say('lark', 'That makes three for you. So you get this one. It is called La Cucaracha, and it is about a cockroach who cannot walk. I always played it too fast. The poor thing.');
    await s.give(0, 'cucaracha');
  }
};

const court: Scene = async (s) => {
  if (s.has('lark')) {
    const a = await s.ask('lark', 'Eleven songs, in an hour and a half! There are gaps between them. People TALK to me in the gaps.', 'Play Auld Lang Syne with me.', 'Do you still play fast?', 'See you, Lark.');
    if (a === 0 && (await s.learn('court'))) await s.say('lark', 'Together at the end. Again! I am starting to think it is on purpose.');
    if (a === 1) await s.say('lark', 'Of course! Slowly first, until I like every note in it. Then a little faster. When it begins to run, I know which place to go back to. It turns out that is called practising.');
    return;
  }
  if (!s.has('larkSlip')) {
    await s.say('lark', 'Shh. I am about to play something slowly. In front of people. In a PALACE.');
    await s.slip('lark');
    s.set('larkSlip');
    await s.say('lark', 'That was wrong. In the second line. I heard it, and you heard it, and the lady with the keys heard it.');
    await s.say('kit', 'And then you went on.');
    await s.say('lark', 'And then I went ON! Without running! And nobody left. Look at them. They are all still here.');
  }
  const a = await s.ask('lark', 'I do not want to win against you today. I want to ask for something else, and it is much harder. Would you play a song WITH me?', 'Yes. You take the low notes.', 'Will you stay in time?', 'A little later.');
  if (a === 2) return s.say('lark', 'I can wait. I have only just learned how. It is rather nice.');
  if (a === 1) await s.say('lark', 'I will listen to you. That is how you do it, is it not? You were never waiting for the beat. You were listening.');
  if (!(await s.learn('court'))) return s.say('lark', 'Let us breathe, and begin again when you like. I am not going anywhere. Fancy that.');
  s.set('lark');
  await s.say('lark', 'We stopped at the same time. I have never in my life stopped at the same time as anybody.', 'Here. It is a coat like mine. I had it made for the first person who beat me, and then I was too cross to hand it over. Now it is for the first person I played with. That is better.');
  await s.give(40, 'crimson');
  await s.say('kit', 'It has a pocket for sheet music, and a smaller one for biscuits. She really thought about this.');
};

export const LARK: Record<string, (s: Stage) => Promise<void>> = {
  ...Object.fromEntries(PLACES.map((p) => [`lark ${p}`, duel(p)])),
  'lark court': court,
};
