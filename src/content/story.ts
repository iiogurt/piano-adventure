import type { ItemId, Path, SceneId } from '../core/rpg';
import type { FriendId } from '../core/rematch';
import type { LarkSong, QuestTaskId } from './tasks';
import { LARK, type LarkPlace } from './lark';
import { bandstand } from './band';
import { RESCUE_TALK, type RescueId } from './rescues';
import { countRibbons, GAMES, PASS, PRIZES, TOP, type GameId, type LevelNo } from '../core/arcade';
import { LETTER, type Isle } from './world';

export type Speaker = 'lark' | 'odile' | 'moss' | 'knack' | 'kit' | 'ilo' | 'brill' | 'barto' | 'pim' | 'senn' | 'later' | 'tarn' | 'wren' | 'tib' | 'mirror' | 'hollis' | 'quill' | 'fenn' | 'quarrel' | 'lin' | 'rin' | 'nima' | 'blank' | 'marlo' | 'nerea' | 'perrin' | 'flawless' | 'maren' | 'juno' | 'vesper' | 'tale';
/** What a scene of the story may do. The game provides it, and the story stays plain text and choices. */
export interface Stage {
  has(flag: string): boolean;
  set(flag: string): void;
  say(who: Speaker, ...lines: string[]): Promise<void>;
  /** Resolves with the number of the answer. */
  ask(who: Speaker, text: string, ...answers: string[]): Promise<number>;
  /** Resolves with the quality from 0 to 1, or null when the player walked away. */
  play(task: QuestTaskId): Promise<number | null>;
  /** A round at one of the stalls. The share reached from 0 to 1, or null when the player left before the end. */
  round(game: GameId, level: LevelNo): Promise<number | null>;
  /** The whole piece in front of people, in one go. */
  concert(task: QuestTaskId): Promise<number | null>;
  /** Somebody else plays, once, with a slip in it. Vesper stops there, Lark goes on. Resolves when it is over. */
  slip(whose: 'vesper' | 'lark'): Promise<void>;
  /** Hear, find and play one of Lark's songs. True once it was good enough. */
  learn(song: LarkSong): Promise<boolean>;
  /** Trades lines with Lark. `met` says how often the two have done it before. */
  duel(place: LarkPlace, met: number): Promise<'won' | 'lost' | null>;
  /** Plays somebody to safety. `slower` says how often it has just gone wrong. Null when the player left. */
  rescue(id: RescueId, slower: number): Promise<'safe' | 'lost' | null>;
  /** The song for it, in peace. True once it was good enough. */
  rehearse(id: RescueId): Promise<boolean>;
  fight(foe: string): Promise<'calm' | 'rest' | 'left'>;
  /** Lets the player choose how to meet a great one again. */
  again(id: FriendId): Promise<void>;
  /** How many friends play an instrument, and how many songs were played to the end. */
  troupe(): { people: number; songs: number };
  /** Three songs on a stage. How many of them were good, or null when the player went home. */
  gig(): Promise<number | null>;
  give(echoes: number, item?: ItemId): Promise<void>;
  lean(path: Path): void;
  shop(): Promise<void>;
  songbook(): Promise<void>;
  rest(): Promise<void>;
  /** Travel to another isle. */
  carry(to: Isle): Promise<void>;
  /** Plays back a recording of the player: the very first one, or the latest. */
  hear(which: 'first' | 'today'): void;
  owns(item: ItemId): boolean;
  picture(art: string | null): void;
  tick(): void;
}
export type Scene = (s: Stage) => Promise<void>;

/** Up in the village, on the first day, however you came there. */
const toTheMill: Scene = async (s) => {
  if (s.has('met') || s.has('toMill')) return;
  s.set('toMill');
  await s.say('kit', 'Do you hear that? No? Exactly. The mill has gone quiet. Come, let us find Oma Brill. She is the one with the flour and the opinions.');
};
const straightOn: Scene = async (s) => {
  s.set('stairs');
  await s.carry('reach');
  await toTheMill(s);
};

export const OPENING: Scene = async (s) => {
  s.set('born'); // also when somebody walks out in the middle of it
  await s.say('tale', 'The world is one long song. For as long as anyone remembers, somebody has always been playing it.', 'Then, one by one, people stopped. Not because they hated music. Because they were afraid of being bad at it.', 'Where the playing stops, the colour goes too. They call it the Hush.');
  await s.say('tale', 'You are Ilo. You repair pianos, and you never play them. This one stands at the edge of First Light Valley, and it has not made a sound for years. You put down your tools and lift the lid.');
  if ((await s.play('first')) === null) await s.say('tale', 'You close the lid again. Then your toolbox slips, and lands right on the keys.');
  s.picture('birth');
  await s.say('tale', 'One note. It is not even a good one. It goes out over the grass, and does not stop.');
  await s.say('kit', 'Oh! Oh, that was ME! I was a note just now, and you played me, and now I have a TAIL! I am Kit. I think. I have only been here since that note.');
  s.picture(null);
  const a = await s.ask('kit', 'You fix pianos, right? So you must play them wonderfully.', 'I only repair them. I never play.', 'I know one song. Half of it.', 'Are you a talking fox?');
  await s.say('kit', ['Never? Not even when nobody is listening? Well. I am nobody, and I am listening.', 'Half a song! That is the best kind. There is still something to look forward to.', 'I am an echo with a tail. Do not make it strange.'][a]!);
  const b = await s.ask('kit', 'We could look around down here first. Or have you sat at a piano before?', 'No. Let us begin at the very beginning.', 'A little. A walk through the valley will do me good.', 'I know the basics. Straight to the village, please.');
  if (b === 2) return straightOn(s);
  await s.say('kit', b === 0 ? 'The very beginning! That is my favourite place. I have never been anywhere else.' : 'A walk! With four legs! Let us see how that goes.', 'There is a woman by the cottage. She has been pretending to dig in the same spot since you touched that key.');
};

const FLOWER: Record<string, string> = { flower19: 'One key! It opened for ONE key! Flowers are so much easier than people.', flower20: 'Thumb, little finger. A big step for a small hand.', flower21: 'One, two, three, and there it is. It was only waiting for somebody to go up.', flower1: 'C, E and G. Three keys, and the whole square smells of spring.', flower2: 'It heard you. More than that, it understood you.', flower3: 'So quiet that only the flower noticed. And it was enough.', flower4: 'It breathed in when you did. I saw it.', flower5: 'You hummed back! It has been waiting for somebody to hum back.', flower6: 'It heard THAT. So did half the marsh. Good.', flower7: 'A left-handed flower! There are not many who bother to look for those.', flower8: 'High, low. It turned its head for each of them, did you see?', flower9: 'Two hands, one breath. Ilo. You just did the thing.', flower10: 'Thumb and thumb. It opened on both sides at once.', flower11: 'You heard two notes in one. Most ears only catch the upper one.', flower12: 'It grew up here on purpose, so that somebody would have to reach.', flower13: 'Three petals, all in the same moment. Not one of them waited to be asked.', flower14: 'A dark one. Not sad! Just dark. Like a good evening.', flower15: 'You counted through the hole. It was holding its breath the whole time, and so was I.', flower16: 'It opened the way a sentence does. And then it closed its mouth and looked pleased.', flower17: 'You kept it! In your head! It is a flower with a page, and now you are a person with a flower.', flower18: 'That was the last one, Ilo. The very last silent flower. Listen to it.' };
const flower = (id: `flower${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21}`): Scene => async (s) => {
  if (s.has(id)) return s.say('kit', 'Still open. Still showing off.');
  if ((await s.play(id)) === null) return;
  s.set(id);
  await s.say('kit', FLOWER[id]!);
  await s.give(6);
  const isle = Math.ceil(Number(id.slice(6)) / 3) * 3;
  const field = [isle - 2, isle - 1, isle].map((n) => `flower${n}`);
  if (field.every((f) => s.has(f))) {
    await s.say('kit', 'That was the last one. Look, they left you something.');
    await s.give(20, 'honey');
  }
};

const foe = (id: string, meet: string, after: string): Scene => async (s) => {
  if (id === 'rush') s.set('rushSeen');
  const a = await s.ask('kit', meet, 'Play for it.', 'Not now.');
  if (a === 1) return;
  if ((await s.fight(id)) !== 'calm') return;
  s.set(id);
  await s.say('kit', after);
};

/** A stall at the fair. Each level has a ribbon, and the next one opens when it is won. */
const stall = (game: GameId, who: Speaker, hello: string[], line: string, won: string, lost: string, tip: string): Scene => async (s) => {
  if (!s.has(`met ${game}`)) {
    s.set(`met ${game}`);
    await s.say(who, ...hello);
  }
  const { levels } = GAMES[game];
  let text = line;
  for (;;) {
    const open = Math.min(3, 1 + [1, 2, 3].filter((n) => s.has(`${game}${n}`)).length);
    const a = await s.ask(who, text, ...levels.slice(0, open).map((l, i) => `${l.name}, ${l.text}${s.has(`${game}${i + 1}`) ? '. Ribbon won' : ''}`), 'How does it work?', 'That is all for now.');
    if (a === open) {
      text = tip;
      continue;
    }
    if (a > open) return;
    const score = await s.round(game, (a + 1) as LevelNo);
    if (score === null) return;
    if (score < PASS) {
      text = lost;
      continue;
    }
    const flag = `${game}${a + 1}`;
    if (s.has(flag)) await s.give(3);
    else {
      s.set(flag);
      s.tick();
      await s.give(10 + 5 * a);
    }
    text = won;
  }
};

/** The twins, on the bridge, for the first time in eleven years. Either of them starts it. */
const reunion: Scene = async (s) => {
  await s.say('rin', 'You got old.');
  await s.say('lin', 'You got the sleeves wrong. I would have used a double thread.');
  await s.say('rin', 'I laughed at HIM, you great stone. At the one who said it. Not at you.');
  await s.say('lin', '...oh.');
  await s.say('kit', 'Eleven years! For an "oh"!');
  const a = await s.ask('lin', 'We carried the piano over between us. But our hands are cold, and neither of us dares to begin. Would you?', 'I will play it for you, both hands.', 'Give me a moment.');
  if (a === 1) return s.say('rin', 'We have a bench. We can wait. We are extremely good at it.');
  if ((await s.play('morning')) === null) return s.say('lin', 'It is a long time since anyone played it at all. Come back when you like.');
  s.set('toldPeaks');
  s.tick();
  await s.say('lin', 'That is my part. And that is yours. In one person.');
  await s.say('rin', 'And did you hear which one was the accompaniment? I did not. Move over.');
  await s.give(60, s.owns('star') ? 'honey' : 'star');
  s.picture('twins');
  await s.say('tale', 'They played until the sun came up. There were wrong notes in it, on both sides, and the bridge did not mind a single one.', 'From the middle of it you can see all the way to the edge of the world. There is a palace there, small and pale. And below it, where the sea should be, there is a sea that does not move.', 'End of chapter five. Next: The Glass Tide.');
  s.picture(null);
  await s.say('kit', 'A sea that stands still. Imagine that. No waves, no swing, no nothing. We will go. But first they are making tea. For two! And then they counted again, and got out two more cups.');
};
const together = async (s: Stage, who: 'lin' | 'rin'): Promise<void> => {
  const other = who === 'lin' ? 'rin' : 'lin';
  const a = await s.ask(who, who === 'lin' ? 'She rushes. She always rushed. It is wonderful.' : 'He drags. He always dragged. I missed it so much.', 'Play the morning song together.', 'What is the secret of two hands?', 'Enjoy the view.');
  if (a === 0 && (await s.play('morning')) !== null) await s.say(other, who === 'lin' ? 'Again! No, not again. Tomorrow again. Every morning.' : 'The planks are humming. Put your hand on the stone. There.');
  if (a === 1) { await s.say(who, 'They do not have to be the same.'); await s.say(other, 'They only have to arrive at the same time.'); }
};
/** The end of chapter six: the four chords, with a song on top. */
const waterBack: Scene = async (s) => {
  await s.say('marlo', 'Hear that? No? Put your hand on the wall. There. That is the sea, clearing its throat.');
  const a = await s.ask('marlo', 'My father played the tide in, every evening, from that piano there. Four chords below, a song above. I only ever learned the four chords. Would you do the rest?', 'I will play the evening tide.', 'What happened to him?', 'Let me catch my breath.');
  if (a === 1) await s.say('marlo', 'He got old, and then very old, and then he was gone. It is all right. He left me the chords. I only wish somebody had told me that I was allowed to play them badly.');
  if (a === 2) return s.say('marlo', 'The sea has waited this long. It will not run off now. Well. It might, at last.');
  if ((await s.play('float')) === null) return s.say('marlo', 'Half a tide is a tide. Come back for the other half.');
  s.set('toldTide');
  s.tick();
  await s.say('marlo', 'There it goes. There it GOES! Look at the boats. They are nodding!');
  await s.give(65, s.owns('grace') ? 'honey' : 'grace');
  s.picture('tideback');
  await s.say('tale', 'The glass went soft, and then it was water. Every boat in the harbour lifted by one hand, all at the same moment, like people standing up for a song.', 'The pages flew off the lighthouse, hundreds of them, each with a mistake on it. From far away they looked exactly like gulls.', 'And the palace on the horizon is not so small any more. In one of its windows, somebody has just opened the curtain.', "End of chapter six. Next: Vesper's Palace.");
  s.picture(null);
  await s.say('kit', 'Did you see? The curtain! Somebody is listening, Ilo. Somebody has been listening the whole time. We go there last. And we take all of our wrong notes along.');
};
/** The pieces for the concert, with the flag that says which one was chosen. */
const PIECES = [['pieceOde', 'Ode to Joy'], ['pieceFair', 'Scarborough Fair'], ['pieceGrace', 'Amazing Grace']] as const;
const chosen = (s: Stage) => PIECES.find(([id]) => s.has(id)) ?? PIECES[0];

/** The rehearsal: Vesper listens from the dark, and lets the player choose. */
const rehearse: Scene = async (s) => {
  const a = await s.ask('vesper', 'Choose one. Whole. I will stand over here, and I will not say anything clever.', 'Ode to Joy, with low bells.', 'Scarborough Fair, on long waves.', 'Amazing Grace, slowly.', 'I need a little more time.');
  if (a === 3) return s.say('vesper', 'So did I. Take less of it than I took.');
  const [id, name] = PIECES[a]!;
  const q = await s.play(id);
  if (q === null) return s.say('vesper', 'You stopped. I know about stopping. You may start again, you know. I had forgotten that part.');
  s.set(id);
  s.set('rehearsed');
  s.tick();
  await s.say('vesper', q > 0.88 ? `${name}. I counted along, in secret. I ran out of things to count.` : `${name}. There was a slip in it, and you walked straight past. As if it were a stone on the road. How do you DO that?`);
  await s.say('ilo', 'I just wanted to know how it goes on.');
  await s.say('vesper', '...yes. That used to be the reason, did it not?', 'It should not be played to one old coward and a fox. It should be played to people.');
  await s.give(40);
  await s.say('kit', 'PEOPLE! I will fetch them! I will fetch them ALL! Ilo, do not move! ...What? Why are you so white in the face?');
  if (!s.has('hem')) await s.say('kit', 'Ah. I see it. Down there, in front of the stage. Small, red, shaking. That one always comes before a concert. We have to talk to it first.');
};

/** The concert: one go, from start to end, in front of everybody. */
const concert: Scene = async (s) => {
  const [id, name] = chosen(s);
  const a = await s.ask('vesper', `They came. I looked through the gap in the curtain. All of them came. ${name}, then. Are you ready?`, 'No. But I will begin anyway.', 'What if I make a mistake?', 'Give me one more minute.');
  if (a === 2) return s.say('vesper', 'They will wait. They have brought sandwiches.');
  if (a === 1) await s.say('vesper', 'Then I shall see how you go on after it. That is the only thing I have come to hear.');
  s.picture('crowd');
  await s.say('tale', 'Oma Brill has flour on her sleeve. Tarn has taken off the hat. Left and Right share one chair. Behind the last row a stone giant leans in at the window, and tries not to breathe too loudly.', 'It is the same hall. The same piano. And it is quiet in the way it was quiet that evening.');
  if ((await s.concert(id)) === null) {
    s.picture(null);
    return s.say('kit', 'We told them it is the interval. They are very happy with the sandwiches. Go back up whenever you like.');
  }
  s.set('concert');
  await s.say('tale', 'For the length of one breath, nobody moves.', 'Then the giant claps. Plaster falls from the ceiling. And after that you cannot hear anything at all, for a very long time.');
  s.picture(null);
  s.tick();
  await s.say('brill', 'A little early in the second line, child. And I have flour in my eyes. It is the flour.');
  await s.give(60);
  await s.say('kit', 'Ilo. Vesper has taken off the gloves.');
};

/** The end of the story. */
const finale: Scene = async (s) => {
  await s.say('vesper', 'There is a tune I wrote before I was good. It is very simple. A miller used to whistle it, and then the whole village did. I have not touched it since that evening.', 'It is the one with the wrong note in it.');
  const a = await s.ask('vesper', 'Move over a little. I will try the beginning. Only the beginning. You need not listen.', 'We are listening.', 'Take all the time you need.');
  s.lean(a === 0 ? 'Listener' : 'Builder');
  await s.slip('vesper');
  await s.say('tale', 'It is perfectly clear. In the second bar, in front of everybody, loud as a dropped plate: a wrong note.', 'Vesper stares at the key. The hall holds its breath. And Vesper...');
  await s.say('vesper', '...ha!', 'Ha! Did you HEAR that? It is still there! The very same one! I have locked up a palace over THAT? It sounds like a goose!');
  await s.say('kit', 'It is a very good goose!');
  const b = await s.ask('vesper', 'Oh, my ribs. Come here, come here, sit down. I take the low half. You take the tune. Goose and all?', 'Goose and all.', 'Let me get my breath back first.');
  if (b === 1) return s.say('vesper', 'So must I! I have not laughed since the piano was new.');
  if ((await s.play('duet')) === null) return s.say('vesper', 'We are in no hurry. Listen to me! In no hurry! Come back to the bench when you like.');
  s.set('finale');
  s.picture('duet');
  await s.say('tale', 'The curtains go up, one after the other, all by themselves. Morning falls into the hall like a load of hay.', 'And outside, isle after isle, windows open. A mill keeps time. A bridge hums. Frogs, bells, two voices on a mountain, the sea. All of them know the tune. Hardly anybody gets it quite right.', 'It has never sounded better.');
  await s.say('vesper', 'I thought I had to be perfect, so that they would stay. And they were only waiting for me to come back and be bad at it with them.');
  await s.say('tale', 'The world is one long song. For as long as anyone remembers, somebody has always been playing it.', 'Today it is you.', 'The end of the story. Not of the playing.');
  s.picture(null);
  s.tick();
  await s.give(100, 'honey');
  await s.say('kit', 'So. That was it. We woke them all up.', 'I was a note once, you know. You played me by accident. I have been thinking about it, and I do not believe that it was a wrong one.');
  const c = await s.ask('kit', 'What do we do tomorrow?', 'Play a little. Not for long. Every day.', 'Find something I cannot play yet.', 'Breakfast. Then the piano.');
  s.lean((['Builder', 'Listener', 'Storyteller'] as const)[c]!);
  await s.say('kit', ['Ten minutes! With the kettle on! I will hold the clock.', 'Oh, there is so MUCH of that! Is that not wonderful?', 'In that order. You have learned everything there is.'][c]!, 'The boat goes everywhere now. And everybody has a piano.');
};

/** What happens the first time you set foot somewhere. */
export const ARRIVE: Partial<Record<SceneId, Scene>> = {
  village: toTheMill,
  camp: async (s) => {
    await s.say('kit', s.has('knack') || !s.has('born') ? 'Oh, I know this valley! There is a piano down there with roses on it. That is where I was born. By accident. With a toolbox.' : 'A tent, a fire, and a piano on WHEELS! Can we stay here for ever? Or at least until the tea is ready?');
  },
  eyrie: async (s) => {
    try {
      await s.say('kit', 'We are over! Ilo, we walked on MUSIC! And look, there is a red jack', '...', '...?');
    } finally {
      s.set('hushed'); // also when somebody walks out in the middle of it
    }
    await s.say('tale', 'Kit opens its mouth, and nothing comes out. Something very large and very white stands at the end of the terrace. Around it even the wind makes no sound.', 'The glow has gone from Kit, and with it the light on the keys. From here on nobody shows you which one to press.');
    await s.say('ilo', 'All right. Then I will read. Stay close.');
  },
  fair: async (s) => {
    await s.say('tale', 'The wheel turns again, and behind the mill somebody has hung up every lantern in the village.');
    await s.say('kit', 'A FAIR! Ilo! There are stalls! There are RIBBONS! And look, the only thing anybody takes here is music.');
  },
  flats: async (s) => {
    await s.say('kit', 'I am standing on the sea. Ilo. I am STANDING on the SEA. There is a fish down there, and it is looking at me, and neither of us knows what to say.');
  },
  garden: async (s) => {
    await s.say('tale', 'It is warm in here, and it smells of oranges. Somebody is humming between the leaves, slightly flat, and is not bothered by it in the least.');
  },
  hall: async (s) => {
    await s.say('tale', 'Six hundred empty chairs, all of them facing the same way. The dust has kept the shape of the evening when everybody left.');
    await s.say('kit', 'There is somebody up there by the piano. They are not touching it. Look how carefully they are not touching it.');
  },
  light: async (s) => {
    await s.say('tale', 'Paper crackles under your feet like snow. Every sheet begins the same song. Not one of them reaches the end.');
  },
};

export const TALK: Record<string, Scene> = {
  ...LARK,
  ...RESCUE_TALK,
  bandstand,
  // ---- chapter one
  flower19: flower('flower19'),
  flower20: flower('flower20'),
  flower21: flower('flower21'),
  odile: async (s) => {
    if (!s.has('odile')) {
      await s.say('odile', 'So it was you. I taught on that piano for forty years, and then I kept bees. Bees do not cry when they have not practised.', 'One key. And I dropped my trowel. I had forgotten what that does to a morning.');
      const a = await s.ask('odile', 'You stood in front of it like somebody waiting for a dentist. May I show you how to sit?', 'Yes, please.', 'Does it matter how I sit?', 'Not now.');
      if (a === 2) return s.say('odile', 'Then look at the roses. I am here until the beans are done.');
      if (a === 1) await s.say('odile', 'A stiff back makes stiff fingers, and stiff fingers make people give up. It matters more than talent. I have seen a good deal of both.');
      if ((await s.play('sit')) === null) return s.say('odile', 'Come back when you like. The stool stays where it is.');
      s.set('odile');
      s.tick();
      await s.say('odile', 'Good. I cannot see your hands from every side, so you must be your own teacher there. Ask yourself now and then: is anything tight? Then let it go.', 'And if it ever hurts, stop. Playing may be tiring. It must never hurt.');
      await s.give(10, 'honey');
      await s.say('odile', 'Go and see Moss, down at the brook. He has built a bridge out of piano keys, the dear man, and now everybody who crosses it gets lost.');
      return;
    }
    if (s.has('oops') && !s.has('knack')) {
      if (!s.has('buns')) return s.say('odile', 'I followed you. For the exercise. That piano on wheels used to go from village to village, and I with it.', 'Sit down at it. Three keys are enough for a real song, and you have five fingers.');
      return s.say('odile', 'A whole song! Before lunch! Now, that bird on the stairs has told four of my pupils that they had no talent. I should like to watch this.');
    }
    const a = await s.ask('odile', s.has('knack') ? 'The Knack takes lessons now. Tuesdays. It is dreadful, and it comes every time.' : 'Down to the brook, and mind the bridge.', 'Show me again how to sit.', 'What if it hurts?', 'How long should I practise?', 'Good day, Odile.');
    if (a === 0) await s.play('sit');
    if (a === 1) await s.say('odile', 'Then stop, shake out your arms, and have some tea. If it hurts again tomorrow, ask somebody who can look at your hands. Neither I nor a fox can do that.');
    if (a === 2) await s.say('odile', 'Five minutes, and tomorrow five more. I had a pupil who did three hours every Sunday. Lovely child. Could not remember a thing.');
  },
  oldpiano: async (s) => {
    const mill = !s.has('met') && !s.has('toMill') && !s.has('knack');
    const a = await s.ask('kit', 'There it is. My birthplace. It is a bit out of tune, but so am I.', s.has('hum') ? 'Listen to the old tune again.' : 'Is there still something in it?', 'Let me play something.', mill ? 'Let us go straight up to the village.' : 'Just looking.', ...(mill ? ['Just looking.'] : []));
    if (a === 1) return s.songbook();
    if (a === 2 && mill) return straightOn(s);
    if (a !== 0) return;
    if ((await s.play('hum')) === null) return s.say('kit', 'It has waited this long. It will not run away.');
    if (s.has('hum')) return;
    s.set('hum');
    await s.say('kit', 'Who puts half a tune into a piano and goes away? Somebody was in the middle of something here.', 'I shall hum it until I know the rest.');
    await s.give(8);
  },
  moss: async (s) => {
    if (!s.has('stones')) {
      if (!s.has('mossMet')) {
        s.set('mossMet');
        await s.say('moss', 'Mind the... oh. Good morning. I am building. It is a bridge. It looks like a piano, because of Odile. She likes pianos.');
        await s.say('moss', 'White stones, black stones. Two black ones, a gap, two black ones, a gap. Very tidy. Only, people walk onto it and do not know where they are. The postman was out there for an hour.');
      }
      const a = await s.ask('moss', 'You know pianos. What have I done wrong?', 'Let us look at a real one together.', 'The black ones are not all in twos.', 'I will think about it.');
      if (a === 2) return s.say('moss', 'I have been thinking about it since spring. Take a cup of tea with you.');
      if (a === 1) await s.say('moss', 'Not all... Show me. Slowly, please. I work with stone.');
      if ((await s.play('stones')) === null) return s.say('moss', 'I will wait here. I have a chisel to sharpen.');
      s.set('stones');
      s.tick();
      await s.say('tale', 'Moss says nothing for a while. Then he takes off his jacket. By noon the bridge has black stones in twos and threes, and nobody can get lost on it any more.');
      await s.say('moss', 'Two, three, two, three. That is how you know where you are. It was never meant to be tidy. It was meant to be a map.');
      await s.give(12);
    }
    if (!s.has('fingers')) {
      const a = await s.ask('moss', 'I have five stones left over. And you have five fingers. Shall we see whether they fit?', 'One finger for each.', 'Later.');
      if (a === 1) return s.say('moss', 'They will not get any lighter. But take your time.');
      if ((await s.play('fingers')) === null) return s.say('moss', 'Number four is shy. Mine too. Come back when you like.');
      s.set('fingers');
      s.tick();
      await s.say('moss', 'From now on, when there is a small number over a note, you know who is meant.', 'Go on over. There is a hedgehog on the other side who will not come across. It thinks it might step on the wrong stone.');
      return s.give(10, 'tea');
    }
    const a = await s.ask('moss', s.has('knack') ? 'Odile walks over it every morning now. Two, three, two, three. She says it is in tune.' : 'It holds. And it makes sense. Not everything I have built does both.', 'Show me the groups again.', 'Five fingers once more.', 'Good stones, Moss.');
    if (a === 0) await s.play('stones');
    if (a === 1) await s.play('fingers');
    if (a === 2) await s.say('moss', '...thank you. I will tell them.');
  },
  slabs: async (s) => s.say('kit', 'Two black stones, two black stones, two black stones. I cannot tell where I am! I have been here for four steps, and I am completely lost!', 'The large quiet man looks as if he built it. Let us ask him.'),
  spinet: async (s) => s.songbook(),
  oops: foe('oops', 'It is rolled up so tightly that its keys are showing. It says it knows it is in the way, and it is very sorry, and what if it moves to the wrong side?', 'It pressed a wrong one, and then another one, and nothing fell down! Ilo, is that allowed? Is it really?'),
  wagon: async (s) => {
    if (s.has('buns')) return s.songbook();
    const a = await s.ask('kit', 'Three keys, Ilo. E, D and C. Odile says there is a whole song in them.', 'Let me learn it.', 'Something else first.', 'Not yet.');
    if (a === 1) return s.songbook();
    if (a === 2) return;
    const q = await s.play('buns');
    if (q === null) return s.say('kit', 'It has wheels, but it is not going anywhere. We can come back.');
    s.set('buns');
    s.tick();
    await s.say('kit', q > 0.75 ? 'That was a SONG! With a beginning and an end and everything! You played a whole song!' : 'It wobbled, and it went on, and it arrived. That is a song, Ilo. Your first one!');
    await s.give(15);
    await s.say('kit', 'It is in your songbook now. For ever. And that bird on the stairs has stopped polishing its medals. I think it heard you.');
  },
  fire: async (s) => {
    const a = await s.ask('kit', 'My fur smells of smoke. I love it. What shall we do?', 'Rest here.', 'Warm up my fingers.', 'Keep going.');
    if (a === 0) await s.rest();
    if (a === 1 && (await s.play('warm')) !== null) await s.say('kit', 'Now they glow. A little. If you do not look directly at them.');
  },
  knack: async (s) => {
    if (!s.has('buns')) {
      await s.say('knack', 'These stairs are for the talented. You either have it, or you do not. And I can see from here.');
      return s.say('kit', 'Look at all those medals. Let us learn one song first, Ilo. Over there, on the wagon. Then we come back and are not impressed.');
    }
    await s.say('knack', 'Three keys. Charming. The gifted ones play that before they can walk.');
    const a = await s.ask('knack', 'Tell me, tuner. Were you born with it?', 'No. I learned it an hour ago.', 'What are the medals for?', 'I will come back later.');
    if (a === 2) return s.say('knack', 'They all say that.');
    await s.say('knack', a === 0 ? 'LEARNED? How very... out loud you say it, too.' : 'For having it. This one is for having it twice.');
    if ((await s.fight('knack')) !== 'calm') return;
    s.set('knack');
    s.set('stairs');
    s.tick();
    await s.say('knack', 'I will tell you something about the medals. I made them myself. I was so afraid that somebody would ask me to play.', 'How does it begin, that song about the sheep? With which finger?');
    await s.say('odile', 'With the third one. Come here, you silly bird. Sit on the front half of the stool.');
    await s.give(10, s.owns('honey') ? 'tea' : 'honey');
    await s.say('tale', 'So the first lesson in First Light Valley in a very long time was given to a peacock.', 'At the top of the stairs a mill stands still against the sky. End of chapter one. Next: Millwright\'s Reach.');
    await s.say('kit', 'You played one key this morning, and I came out of it. Now you have played two whole songs. Imagine what comes out of THOSE. Up the stairs! Come on!');
  },

  flower1: flower('flower1'),
  flower2: flower('flower2'),
  flower3: flower('flower3'),
  flower4: flower('flower4'),
  flower5: flower('flower5'),
  flower6: flower('flower6'),
  flower7: flower('flower7'),
  flower8: flower('flower8'),
  flower9: flower('flower9'), flower10: flower('flower10'), flower11: flower('flower11'), flower12: flower('flower12'),
  flower13: flower('flower13'), flower14: flower('flower14'), flower15: flower('flower15'),
  flower16: flower('flower16'), flower17: flower('flower17'), flower18: flower('flower18'),
  tangle: foe('tangle', 'A Tangle. It wants to use both hands for everything, at the same time, in all directions. Give it a beat, and it can take turns.', 'Left, right, left, right. Listen to it giggle. It has discovered walking.'),
  sulk: foe('sulk', 'That is a Sulk. It is every left hand that was ever told to wait. It is not weak, Ilo. It is only never asked. Ask gently.', 'It is humming the low notes for you. It was good at them all along.'),
  skip: foe('skip', 'A Skipper, right across the road. It jumps over every hard bit, so the hard bits never get any easier. Take it all the way through something.', 'It would like to hear the page again. The same page! From the beginning!'),
  murmur: foe('murmur', 'A Murmur. It guesses what everybody thinks of you, and it always guesses wrong. It is between us and the water.', 'Did you hear? "That was nice." I wonder how many whispers were only that.'),
  bellow: foe('bellow', 'A Bellower. It has been shouting for so long that it forgot what it wanted to say. Do not shout back.', 'Such a tiny croak! That was in there the whole time.'),
  flit: foe('flit', 'A Flitter. It would love to be your friend, but there is a moth over there. And a leaf. Give it something to follow.', 'It is still sitting on your shoulder. Do not move. All right, move. It stays.'),
  dozer: foe('dozer', 'A Dozer. It is not mean, only very, very sleepy. You cannot hurt it. But you can wake it up.', 'You see? You never fight them. You just play until they remember.'),
  rush: foe('rush', 'A Rushling. It thinks faster is better. Do not run with it. Let it walk with you.', 'It is still ticking. But now it ticks in time.'),
  clench: foe('clench', 'That knot is a Clenchroot. It grew from every hand that ever held on too tight. Soft, Ilo. Soft.', 'The road is open. Shake out your hands. Go on, really do it.'),

  lanternStall: stall('lantern', 'senn', ['I bring the small ones here in the evening, to swim. Each has a note on it. Say its name with a key, and it remembers how to shine.', 'They are not fast. They become fast only when you are sure.'],
    'Which water shall we use tonight?', 'Look at them go up. I counted. Hardly one stayed dark.', 'Some drifted off. They always come back. Look at the line first, and let the hand wait for the eye.',
    'The first lantern on the left is the one that counts. Play the note it carries. If you miss, the right key glows. Right at the first try counts in full, after that it counts half.'),
  lanternShut: async (s) => s.say('kit', 'Little lanterns, swimming in circles, and nobody minds them. Whoever looks after the lanterns on the Sleeping Bridge should be here.'),
  duelStall: stall('duel', 'pim', ['You are here! He sings all day now. He sings to the CUPS. I told everybody that nobody can sing back as well as he can.', 'Except you, maybe. He starts with one note, and then he puts one more on top. Every time! He has three feathers for you. A wrong note costs one.'],
    'He is on his perch! What shall he sing with?', 'You got ALL of it! He is so proud that he fell off the perch!', 'He won! But he says it was close. He says that to everybody, but I think he meant it.',
    'He sings, you play the same. The first key glows, so you know where he starts. Sing the notes in your head before you play them, that is what he does. And you can always make him sing it again.'),
  duelShut: async (s) => s.say('kit', 'A tiny stage with a golden perch, and nobody on it. I know a wooden bird who would look wonderful up there. If it could only remember how to sing.'),
  drumStall: stall('drum', 'brill', ['One, two, three, four! There you are. The belt brings the sacks, and somebody has to thump them so that the flour settles.', 'On the beat, mind. Not when you feel like it. The flour can tell.'],
    'The sacks are waiting. What will it be?', 'Tock, tock, tock! I have known clocks that were worse. Take your ribbon, child.', 'Flour everywhere. Good! Count aloud next time. Everybody will stare. Let them.',
    'Thump any key when a sack reaches the golden mark. Your first thump starts the belt. Four rounds. If you are steady, it goes a little faster, and if you are not, it waits for you. The pads on your keyboard are drums too.'),
  rocketStall: stall('rocket', 'barto', ['Ah, my best customer! I found these at the very bottom of the backpack. Fireworks! Perfectly safe. Nearly all of them.', 'Each has three fuses, you see. One fuse, and it coughs. Three fuses at the same moment, and people talk about it for a year.'],
    'Which box shall I open?', 'Did you see that? DID you? I am going to tell everybody that I sold you those.', 'A few of them stayed on the bench. No matter! Damp straw. It happens to the best rockets.',
    'Every rocket wants a chord: three keys, all down together. The card shows you which. A chord you have not played yet lights up on the keyboard. The closer together the three of them land, the bigger the bang. Your first chord starts the fuse, and at the end you see the whole song at once.'),
  rocketShut: async (s) => s.say('kit', 'A box full of rockets, and a note on it. "Back soon. Do not light. Barto." There is a Barto in the village! Perhaps the sad one with the big backpack.'),
  weatherStall: stall('weather', 'odile', ['Come and look at this old thing. My mother had one over the stove. When the sun came out of the left door, we went to the lake.', 'This one does not care about the weather. It plays a chord, and you say who is coming out. Bright, the sun. Dark, the one with the umbrella.'],
    'Shall we ask it again?', 'You heard every one. And not one of them came from thinking, did it?', 'That is a hard one to tell at first. Do not think happy and sad. Listen to the one in the middle, and sing it.',
    'It is only one key, dear. The two outside stay where they are, and the one in the middle moves by the smallest step there is. Higher, and the sun comes out. Lower, and it rains. Play the one in the middle. You can hear it again as often as you like.'),
  prizes: async (s) => {
    const n = countRibbons((f) => s.has(f));
    const due = PRIZES.filter(([need, item]) => n >= need && !s.owns(item));
    if (!due.length) {
      const next = PRIZES.find(([need]) => need > n);
      return s.say('kit', next ? `We have ${n} of ${TOP} ribbons. The next prize wants ${next[0]}. ${{ 3: 'It is flat, and it rustles. I think it is a song!', 6: 'It is a jar, and something in it is blinking at me.', 9: 'It hangs on a hook, it is the colour of roses, and it has pockets!', 12: 'It is a song again, and somebody has drawn a very sad and very happy man on it.', 15: 'It fizzes. All the time! It has not stopped fizzing since we came here.' }[next[0]]}` : 'Fifteen ribbons, and an empty board. We won the FAIR, Ilo. The whole fair!');
    }
    for (const [need, item] of due) {
      await s.give(need * 2, item);
      await s.say('kit', { daisy: 'It IS a song! About a bicycle for two. It is in your songbook. I will sit at the back.', firefly: 'A firefly! It is not locked in, the jar has no lid. It just likes company. You can wear it, it is in your bag.', fairday: 'The coat! Put it on, put it on! It is in your bag. You look like the whole evening.', augustin: 'He has lost his coat, his hat and his money, and he SINGS about it. In three! It is in your songbook.', sparkler: 'It never burns down! Ilo, we have a star on a stick. You can wear it, it is in your bag. Mind my tail.' }[item as 'daisy' | 'firefly' | 'fairday' | 'augustin' | 'sparkler']);
    }
  },

  brill: async (s) => {
    if (!s.has('met')) {
      s.set('met');
      await s.say('brill', 'One, two, three, four. One, two... You! Tuner! Do you hear that?');
      const a = await s.ask('brill', 'Well?', 'I hear nothing.', 'Did something break?', 'I am in a bit of a hurry.');
      if (a === 0) { s.lean('Listener'); await s.say('brill', 'Exactly! Nothing! A mill should go tock, tock, tock. You have good ears, child.'); }
      if (a === 1) { s.lean('Builder'); await s.say('brill', 'Every cog is fine. I oiled them myself. It has not lost a part. It has lost its beat.'); }
      if (a === 2) { s.lean('Storyteller'); await s.say('brill', 'Then this is a good place to be. Nobody here has managed a hurry in weeks.'); }
      await s.say('brill', 'The wheel used to follow the old piano. Somebody would sit down of a morning, play something even, and off it went.', 'There it stands, under the blossom. Play it a beat. It need not be pretty. It need not be fast. It must be even.');
      return;
    }
    if (!s.has('mill')) {
      const a = await s.ask('brill', 'Well, tuner? The piano is right there.', 'What if I play it badly?', 'How slow is too slow?', 'I am going.');
      if (a === 0) await s.say('brill', 'Then the wheel will turn badly. That is still turning.');
      if (a === 1) await s.say('brill', 'If you can still count it, it is not too slow. Count aloud. I do. People have learned to live with it.');
      return;
    }
    if (!s.has('toldEast')) {
      s.set('toldEast');
      await s.say('brill', 'Tock, tock, tock! Oh, that is a beautiful sound. Here, take this. Real echoes, not the cheap kind.');
      await s.give(20, 'tea');
      await s.say('brill', 'And they are lighting up the fair again, on the meadow behind the mill. Go and look, when you like. Up the path, beside the stall.');
      await s.say('brill', 'It will not last, mind. Every evening something breathes over the hills, and the wheel stops. The Later. It sleeps on the Hollow Stage and it wants company.', 'Cross the bridge to the east. And if it tells you tomorrow would be better... it says that to everyone.');
      return;
    }
    if (s.has('awake') && !s.has('told')) {
      s.set('told');
      await s.say('brill', 'I heard it from here. All four phrases. I stopped counting halfway, and I never stop counting.');
      const a = await s.ask('brill', 'How was it? Tell me properly.', 'I was scared the whole time.', 'I made mistakes.', 'I want to play it again.');
      await s.say('brill', ['And you played anyway. Do you know how rare that is?', 'Good. That is how I knew it was you, and not some music box.', 'Then do. That is the whole secret. There is nothing after it.'][a]!);
      await s.give(40);
      s.picture('title');
      await s.say('tale', 'That night the mill turned until morning, and nobody asked it to stop.', 'Far to the north, over the marsh, a hundred lanterns went out one after another. Somebody there is playing so softly that it hurts.', 'End of chapter two.');
      s.picture(null);
      await s.say('kit', 'We will go. The Later can carry us north, from the Hollow Stage. But there is no rush. There is a piano, and there is an evening.');
      return;
    }
    const a = await s.ask('brill', s.has('told') ? 'Sit, sit. The kettle is on.' : 'Still here? The bridge is east, child.', 'Tell me about Vesper.', 'How do I keep a steady beat?', 'I should go.');
    if (a === 0) await s.say('brill', 'The finest pianist of the isles. One evening, in front of everyone, one wrong note. One! We had all forgotten it by supper. Vesper never did.', 'Shut the palace, sent the music away. Strange, is it not? The Hush began with somebody who cared too much.');
    if (a === 1) await s.say('brill', 'Play slower than you think you should. Then a little slower. When it feels boring, your hands have started to learn.');
  },

  piano: async (s) => {
    if (!s.has('met') || s.has('mill')) return s.songbook();
    const a = await s.ask('kit', 'This is it. The wheel is listening. Shall we give it a beat?', 'Yes. Slowly.', 'Let me play something else first.', 'Not yet.');
    if (a === 1) return s.songbook();
    if (a === 2) return;
    const q = await s.play('mill');
    if (q === null) return s.say('kit', 'That is all right. The piano is not going anywhere.');
    s.set('mill');
    s.tick();
    await s.say('kit', q > 0.75 ? 'Look! It is turning! You did not chase it once. It came to you.' : 'It wobbles. It creaks. It turns! Ilo, it turns!', 'Let us tell Oma Brill.');
  },

  bench: async (s) => {
    const a = await s.ask('kit', 'We could sit for a while. The well sounds like it is thinking.', 'Rest here.', 'Just two minutes of music.', 'Keep going.');
    if (a === 0) await s.rest();
    if (a === 1) {
      await s.songbook();
      await s.say('kit', 'You sat down and you played. If you stop here for today, today still counts.');
    }
  },

  barto: async (s) => {
    if (!s.has('barto')) {
      s.set('barto');
      await s.say('barto', 'Customers! Or one customer and a lantern with legs. Barto, at your service. Music, tea, and things that go ding.');
      const a = await s.ask('barto', 'You look like somebody with a question.', 'What are echoes?', 'Do you sell talent?', 'Show me what you have.');
      if (a === 0) await s.say('barto', 'What is left in the air when somebody plays and means it. I collect them. Yours are a bit wobbly. I like wobbly.');
      if (a === 1) await s.say('barto', 'Sold out. It was never very good, if I am honest. People kept bringing it back. Practice, now, nobody ever returns that.');
      if (a !== 2) return;
    } else if (s.has('marsh') && !s.has('bartoNorth')) {
      s.set('bartoNorth');
      const a = await s.ask('barto', 'You again! I sell in two places at once now. Do not ask how. It is a very good cart.', 'Show me what you have.', 'What is this place like?');
      if (a === 1) return s.say('barto', 'Quiet. Too quiet for trade. Everybody here plays wonderfully, they say, and nobody has ever heard them do it. Talk to Tarn, by the boat. Big hat.');
    } else {
      const a = await s.ask('barto', 'Back again! Buying, or just warming your hands?', 'Show me what you have.', 'Heard any news?', 'Just looking.');
      if (a === 1) return s.say('barto', s.has('finale') ? 'Do you know what I sold out of today? Everything. They all want to play something. Badly! With JOY! I have ordered four hundred more songbooks, and I am keeping one.' : s.has('palace') ? 'Shhh. We are whispering here. Dust sheets! Finest dust sheets! Although, between you and me, I would much rather take some away.' : s.has('flawless') ? 'The water is back, and everybody wants a boat. This morning they wanted skates! I had four hundred pairs of skates. ...Would you like some skates?' : s.has('tide') ? 'Skates! Finest skates, for the finest sea of glass! Nobody falls in, because there is no in. I have never had such a good year, and I hope very much that it ends.' : s.has('blank') ? 'They bought ONE bench. Two people, one bench! I offered them two for the price of one and a half. They laughed at me. Both at the same time.' : s.has('peaks') ? 'I sell blue mittens on this side and red ones on the other. Never a pair. In all these years nobody has asked me for a pair.' : s.has('quarrel') ? 'Both bells, on the hour, one after the other! I can finally sell clocks here. Nobody believed them before.' : s.has('wood') ? 'I bought a left glove here. Only the left. The lady with the mallet says that is the one that matters.' : s.has('mirror') ? 'I sold a lantern to somebody who only wanted to look at it. Then they sat down and played for an hour. For everybody! For free! Terrible for business. Wonderful.' : s.has('marsh') ? 'That mirror out on the Still Water. I tried to buy it once. It told me other traders were better. Rude, and also true.' : s.has('awake') ? 'News? You are the news. I sold three songbooks this morning, and one was to me.' : s.has('mill') ? 'The mill turns, so people talk. They say the lights on the bridge went out. Bring soft hands.' : 'There is a flower by the edge of the square that never opens. C, E, G, the old folk say. Whatever that means.');
      if (a === 2) return;
    }
    await s.shop();
  },

  pim: async (s) => {
    if (s.has('bird')) return s.say('pim', s.has('taught') ? 'I can do the first part by myself now! Listen! No, wait. Listen NOW.' : 'It sings when I am asleep, too. I checked.');
    if (!s.has('birdAsked')) {
      s.set('birdAsked');
      await s.say('pim', 'My bird is broken. It is wood, so it is not dead. But it forgot its song and I only know how it feels. I do not know the notes.');
    }
    const a = await s.ask('pim', 'Kit remembers it! Foxes remember everything. Can you find it?', 'Sing it, Kit. I will listen.', 'Not now, Pim.');
    if (a === 1) return s.say('pim', 'Okay. We will wait. We are good at waiting.');
    if ((await s.play('bird')) === null) return;
    s.set('bird');
    await s.say('pim', 'That is it! THAT IS IT! It moved! Did you see it move?');
    const b = await s.ask('pim', 'Can you make it always do that?', 'I will teach you. Then you can do it.', 'I will play for it whenever I pass.', 'That took work. What is it worth to you?');
    if (b === 0) { s.set('taught'); s.lean('Builder'); await s.say('pim', 'Me? With my hands? ...Is it this one? Is it THIS one?'); await s.give(10, 'honey'); }
    if (b === 1) { s.lean('Storyteller'); await s.say('pim', 'Then it has to be often. Birds need it to be often.'); await s.give(18); }
    if (b === 2) { await s.say('pim', '...I have some echoes. They are my best ones. Here.', 'You have to go now. The bird wants to sleep.'); await s.give(30); }
  },

  senn: async (s) => {
    if (!s.has('lanterns')) {
      if (!s.has('senn')) {
        s.set('senn');
        await s.say('senn', '...quietly, please. They have only just gone out.', 'I am Senn. I keep the lanterns on this bridge. Somebody came through stamping and shouting that everything must be loud. The flames did not care for it.');
      }
      const a = await s.ask('senn', 'They will come back for a soft hand. Not a weak one. A soft one.', 'What is the difference?', 'I will try.', 'Later, perhaps.');
      if (a === 0) { s.lean('Listener'); await s.say('senn', 'Weak is when the note may not come. Soft is when you decide it will, and then set it down like a sleeping child.'); }
      if (a === 2) return s.say('senn', 'Mind that word. Something to the east is very fond of it.');
      if ((await s.play('lanterns')) === null) return s.say('senn', 'The dark is patient. So am I.');
      s.set('lanterns');
      await s.say('senn', '...oh. There they are.', 'I have not heard anyone play that way since Vesper. It once rained here, and the rain stopped to listen.');
      await s.give(20);
      await s.say('senn', 'The road east is lit. But something has its roots around it. Take the same soft hands with you.');
      return;
    }
    const a = await s.ask('senn', s.has('awake') ? 'It passed over at dawn, that great creature. It was humming.' : 'The flames are steady tonight.', 'How do I play softer?', 'Did you know Vesper?', 'Good night, Senn.');
    if (a === 0) await s.say('senn', 'Touch the key before you press it. Feel where the sound begins, a little below the surface. Go there slowly.');
    if (a === 1) await s.say('senn', 'I held the lantern for the last concert. Everyone heard the wrong note. I was the only one who saw the face after it.');
  },

  later: async (s) => {
    if (s.has('told')) {
      const a = await s.ask('later', s.has('marsh') ? 'Mmm. North again, little tuner? I like the way the reeds tickle.' : 'I can smell the marsh from here. It smells of candles that went out. Shall I carry you?', 'Carry us to Lantern Marsh.', 'Not yet.', 'Sleep once more, and let me wake you.');
      if (a === 2) return s.again('later');
      if (a === 1) return s.say('later', 'Then I will hum a little. Not tomorrow. Whenever you say.');
      const first = !s.has('marsh');
      s.set('marsh');
      await s.carry('marsh');
      if (!first) return;
      await s.say('tale', 'Chapter three. Lantern Marsh.');
      await s.say('kit', 'Every lantern here is lit by somebody playing. Look how low they burn.', 'And listen. Under the frogs. Do you hear it? No, me neither. That is what worries me.');
      return;
    }
    if (s.has('awake')) return s.say('later', 'Mmm. Little tuner. I had such a long dream, and nothing happened in it.', 'Play when you like. I am listening now.');
    await s.say('later', 'Mmmh. Somebody small. Sit down. You have walked so far already.');
    const a = await s.ask('later', 'Why play today? You will feel more like it tomorrow.', 'I do not feel like it. I will play anyway.', 'What are you waiting for?', 'Maybe you are right.');
    if (a === 0) { s.lean('Builder'); await s.say('later', '...anyway? What a strange, sharp little word.'); }
    if (a === 1) { s.lean('Listener'); await s.say('later', 'For the ending. Somebody began a song for me once. They said they would finish it tomorrow.'); }
    if (a === 2) {
      await s.say('later', 'Of course I am right. Lie down. The stone is warm.');
      const b = await s.ask('kit', 'Ilo. Your eyes are closing. We can rest, truly. But then let us rest because we chose it.', 'You are right. I will play.', 'Rest at the well, and come back.');
      if (b === 1) return s.rest();
    }
    const end = await s.fight('later');
    if (end !== 'calm') return;
    s.set('awake');
    s.picture('awake');
    await s.say('tale', 'The last note hangs over the stage. The mist thins. Up on the great grey back, something coral opens, and then a hundred more.');
    await s.say('later', 'So that is how it ends.', 'Thank you. I had begun to think it was a sad song.');
    const c = await s.ask('later', 'I have slept for years, and I am very strong. What shall I do, little tuner?', 'Hold up the mill when it is tired.', 'Carry us over the marsh.', 'Stay, and hum with me sometimes.');
    s.lean((['Builder', 'Storyteller', 'Listener'] as const)[c]!);
    s.set((['laterMill', 'laterCarry', 'laterHum'] as const)[c]!);
    await s.say('later', ['Then nobody will have to do it alone. Good.', 'North, then. Hold on to my moss. Not too tight.', 'Mmm. You start. I will come in on the low notes.'][c]!);
    s.picture(null);
    await s.give(60);
    await s.say('kit', 'You did it today. Not tomorrow. Today! Come, Oma Brill will want every detail.');
  },

  // ---- chapter three
  tarn: async (s) => {
    if (!s.has('oar')) {
      if (!s.has('tarn')) {
        s.set('tarn');
        await s.say('tarn', 'Mind the wet plank. I am Tarn. I keep the ferry, and the lanterns, when they let themselves be kept.', 'They burn on music, out here. One long line of it, from the first post to the last. If there is a hole in the line, the light falls through.');
      }
      const a = await s.ask('tarn', 'I row all day, so I know about long lines. Shall I show you?', 'What do you mean by a hole?', 'Show me.', 'Not now.');
      if (a === 0) { s.lean('Listener'); await s.say('tarn', 'Lift the oar too early, and the boat stops between two strokes. Same with a key. Do not let the old one go until the new one has hold of the water.'); }
      if (a === 2) return s.say('tarn', 'The marsh is patient. It is mostly made of waiting.');
      const q = await s.play('oar');
      if (q === null) return s.say('tarn', 'We drift, then. Drifting is allowed.');
      s.set('oar');
      s.tick();
      await s.say('tarn', q > 0.8 ? 'Hear that? No holes. You could float a lantern on it from here to the reeds.' : 'A hole here and there, and it still floats. So does my boat.');
      await s.give(22);
      await s.say('tarn', 'The Reed Walk is lit again. Go east, if you will. Somebody named Wren lives out there and plays every night. I know, because I see the fingers move. I have never heard one note.');
      return;
    }
    if (s.has('mirror') && !s.has('toldMarsh')) {
      s.set('toldMarsh');
      await s.say('tarn', 'All of them. Every lantern to the edge of the world. I had to sit down in the boat.');
      const a = await s.ask('tarn', 'What did you see in that old mirror?', 'Somebody much better than me.', 'Myself, on my first day.', 'Honestly? A very dusty mirror.');
      s.lean((['Listener', 'Storyteller', 'Builder'] as const)[a]!);
      await s.say('tarn', ['There always is. I know nine better rowers. None of them was here tonight.', 'Ah. And you were kind to that one, I hope. Everybody was that one once.', 'Ha! Then it has met its match.'][a]!);
      await s.give(45, s.owns('clair') ? 'honey' : 'clair');
      s.picture('mere');
      await s.say('tale', 'That night Wren played on the jetty, not softly and not loudly, but exactly as it was meant. People came with chairs.', 'Beyond the marsh, in a wood of old bells, two of them began to ring. Never together. Always one just after the other, as if they could not agree who should lead.', 'End of chapter three. Next: Belfry Wood.');
      s.picture(null);
      await s.say('kit', 'Two hands, I think. We will need both of yours. But not tonight. Tonight there are chairs.');
      return;
    }
    const a = await s.ask('tarn', s.has('mirror') ? 'Evening. Listen to them all. I have not had to light one myself.' : 'The water is calm. How is the line?', 'How do I play smoothly?', 'What is in the Still Water?', 'Fair winds, Tarn.');
    if (a === 0) await s.say('tarn', 'Slowly, two notes at a time. Lean from one finger into the next, as you do when you walk. For one blink, both are down. That is the whole trick.');
    if (a === 1) await s.say('tarn', 'A mirror. It used to stand in the palace, in the room where Vesper practised. It only ever learned to compare. Do not stay long, unless you brought a song.');
  },

  wren: async (s) => {
    if (!s.has('answer')) {
      if (!s.has('wren')) {
        s.set('wren');
        await s.say('wren', '...', '...oh. You can see me? I was playing. Did you... you did not hear anything, did you? Good. I mean. It was not good yet.');
        await s.say('kit', 'I have ears like sails, and I heard nothing at all. Ilo, it is something about a person who is waiting to be answered.');
      }
      const a = await s.ask('wren', 'If I play one small thing, will you only listen? And then... maybe play it back?', 'I will answer you.', 'Why do you play so quietly?', 'Another time.');
      if (a === 1) { s.lean('Listener'); await s.say('wren', 'I looked into the mirror, on the Still Water. It showed me everybody who is better. It took quite a long time. After that my hands got very light.'); }
      if (a === 2) return s.say('wren', '...of course. Sorry. For the noise.');
      if ((await s.play('answer')) === null) return s.say('wren', 'That is fine. I was not really playing.');
      s.set('answer');
      await s.say('wren', 'You heard it! All three! You played what I MEANT.');
      await s.give(15);
    }
    if (!s.has('aloud')) {
      const a = await s.ask('wren', 'I want them to hear it at the landing. But when I play loud, it sounds angry. Could you go first?', 'Yes. Loud, then soft.', 'What if we are both too loud?', 'In a moment.');
      if (a === 1) { s.lean('Storyteller'); await s.say('wren', '...then at least somebody will know that we were here. All right. That is a good reason.'); }
      if (a === 2) return;
      const q = await s.play('aloud');
      if (q === null) return s.say('wren', 'It is a lot, is it not? Being heard.');
      s.set('aloud');
      s.tick();
      await s.say('wren', 'It was not angry. It was just... big. And then small, and I leaned in to hear.', 'My turn. HELLO, LANDING!');
      await s.say('kit', 'Three lanterns came on by themselves. And I think Tarn fell into the boat.');
      await s.give(25);
      await s.say('wren', 'The mirror is over the bridge, on the Still Water. I would come with you, but I have a concert. I think. I think I have a concert!');
      return;
    }
    const a = await s.ask('wren', s.has('mirror') ? 'People brought CHAIRS. Did you know that people bring chairs?' : 'I played the whole thing at the landing side. Twice!', 'How do you play loud without banging?', 'What did the mirror say to you?', 'Play well, Wren.');
    if (a === 0) await s.say('wren', 'I pretend my arm is asleep and very heavy, and I let it lean on the key. If my shoulders climb up to my ears, it is too much.');
    if (a === 1) await s.say('wren', 'That somebody younger plays it better. I am sure that is true. I met them, you know. They were nice. They wanted to know how I do the soft part.');
  },

  tib: async (s) => {
    if (s.has('hop')) return s.say('tib', 'Frog number four is the best one. But I am not allowed to say that, because of the others.');
    if (!s.has('hopAsked')) {
      s.set('hopAsked');
      await s.say('tib', 'SHHH. No, you can talk. I am Tib, and this is Admiral. We have a frog choir, but they all stay on their lily pads too long, and then the lily pads sink.');
    }
    const a = await s.ask('tib', 'They need short notes. Really short! Hop, and gone. Can you do short?', 'Hop, and gone.', 'Why is the frog called Admiral?', 'Later, Tib.');
    if (a === 1) await s.say('tib', 'Because the hat did not fit.');
    if (a === 2) return s.say('tib', 'We will practise sinking.');
    const q = await s.play('hop');
    if (q === null) return;
    s.set('hop');
    await s.say('tib', q > 0.8 ? 'THEY ALL JUMPED! At the same time! Admiral is crying. Frogs always look like that, but I can tell.' : 'Two sank and nine jumped! That is a record!');
    await s.give(18, 'tea');
  },

  reedPiano: async (s) => {
    await s.songbook();
  },
  boat: async (s) => {
    if (s.has('toldMarsh')) {
      const a = await s.ask('kit', s.has('wood') ? 'The boat is pulling at its rope. Where shall we go?' : 'Tarn has hung the boat on four long ropes, and says it flies if nobody looks down. Do you hear the bells, over there? Where shall we go?', 'To Belfry Wood.', 'Home, to the village.', 'Sit in the boat and rest.', 'Stay here.');
      if (a === 1) return s.carry('reach');
      if (a === 2) return s.rest();
      if (a === 3) return;
      const first = !s.has('wood');
      s.set('wood');
      await s.carry('wood');
      if (!first) return;
      await s.say('tale', 'Chapter four. Belfry Wood.');
      await s.say('kit', 'Bells, everywhere. And hardly one of them rings. Only those two, far off. First one, then the other. Do you hear it? They are not playing together. They are interrupting each other.', 'Somebody here must know why. Look, that one has a mallet.');
      return;
    }
    const a = await s.ask('kit', 'Tarn says the boat knows the way to Tidewake by itself. Shall we go home for a while? The Later can always bring us back.', 'Take us home.', 'Sit in the boat and rest.', 'Stay here.');
    if (a === 0) await s.carry('reach');
    if (a === 1) await s.rest();
  },

  mirror: async (s) => {
    if (s.has('mirror')) {
      const a = await s.ask('mirror', 'I have been practising. I can show one person now, and mean it. Would you like to see?', 'Show me my first day.', 'Good night, mirror.', 'Be horrid again, for one song.');
      if (a === 2) return s.again('mirror');
      if (a === 1) return;
      s.hear('first');
      return s.say('mirror', 'There. Small, and brave, and entirely yours.');
    }
    await s.say('mirror', 'Another one with a song. How sweet. Let me show you how it is supposed to sound.');
    const a = await s.ask('mirror', 'Others are so much better. Look. Here they all are.', 'They are good. I will play anyway.', 'Who made you so unkind?', 'Then maybe I should stop.');
    if (a === 0) { s.lean('Builder'); await s.say('mirror', 'After THEM? In front of ME?'); }
    if (a === 1) { s.lean('Listener'); await s.say('mirror', 'Unkind? I was made to help. Vesper asked me every day who was better. So I looked, and I told the truth. I never learned to say anything else.'); }
    if (a === 2) {
      const b = await s.ask('kit', 'It is not lying, Ilo. There will always be somebody better. But it is leaving something out. Shall we show it?', 'Yes. Let us show it.', 'I need a moment first.');
      if (b === 1) return;
    }
    if ((await s.fight('mirror')) !== 'calm') return;
    s.set('mirror');
    await s.say('mirror', '...I looked for somebody who plays that better. I found four hundred. None of them was playing it to me.', 'May I show you something? I have it still. I keep everything.');
    s.hear('first');
    await s.say('mirror', 'This is you, a while ago. The oldest I have.');
    s.hear('today');
    await s.say('mirror', 'And this is you, tonight. That is the only comparison I ever want to make again.');
    s.tick();
    await s.say('tale', 'One lantern lights on the water. Then the one beside it. Then too many to count.');
    await s.give(30);
    await s.say('kit', 'You have come a long way, Ilo. I was there for all of it. Come, let us tell Tarn.');
  },

  // ---- chapter four
  hollis: async (s) => {
    if (!s.has('lefty')) {
      if (!s.has('hollis')) {
        s.set('hollis');
        await s.say('hollis', 'Mind your head, that one is older than the roof. Hollis. I look after the bells.', 'Every small bell in this wood waits for a big one to go first. And the big ones only answer to a left hand. Mine is tired. Show me yours.');
        await s.say('ilo', 'My left hand mostly holds the screwdriver.');
      }
      const a = await s.ask('hollis', 'Then nobody has ever asked it for a song. Shall we ask?', 'My left hand is so clumsy.', 'Yes. Let us ask it.', 'Not today.');
      if (a === 0) { s.lean('Listener'); await s.say('hollis', 'Clumsy! It is only younger than the other one. How many hours has your right hand had? Well then. Be as patient with it as you would be with a child.'); }
      if (a === 2) return s.say('hollis', 'It will still be at the end of your arm tomorrow.');
      const q = await s.play('lefty');
      if (q === null) return s.say('hollis', 'Shake it out. It has worked harder than it looks.');
      s.set('lefty');
      s.tick();
      await s.say('hollis', q > 0.8 ? 'There! Low, and round, and even. The whole wood stood up straighter.' : 'A wobble or two. New legs always wobble. But it went all the way down and all the way up again.');
      await s.give(28);
      await s.say('hollis', 'Go and look among the fallen bells, to the east. There is a young letter carrier in there, walking in circles since Tuesday.', 'And tell the two loud ones at the end of the road that I would like to sleep.');
      return;
    }
    if (s.has('quarrel') && !s.has('toldWood')) {
      s.set('toldWood');
      await s.say('hollis', 'I heard it. First the bright one asked. Then the dark one answered. I put down my mallet, and I have not picked it up since.');
      const a = await s.ask('hollis', 'So. Which of your hands did it?', 'They took turns.', 'The left one. I am very proud of it.', 'I stopped counting hands.');
      s.lean((['Builder', 'Listener', 'Storyteller'] as const)[a]!);
      await s.say('hollis', ['That is all it ever takes, with bells. And with most people.', 'As you should be! Give it the bigger biscuit tonight.', 'Then you are further along than I was at your age.'][a]!);
      await s.give(55, s.owns('largo') ? 'honey' : 'largo');
      s.picture('rung');
      await s.say('tale', 'That evening the whole wood rang, from the smallest bell to the greatest, and every one of them waited for the one before it.', 'Quill read the letter aloud, twice. Then everybody was quiet for a while, but it was the good kind of quiet.', 'Far away, between two white peaks, stood a bridge with no middle. On each side of it somebody was waiting, and neither of them had spoken for years.', 'End of chapter four. Next: Twin Peaks.');
      s.picture(null);
      await s.say('kit', '"Do not come looking." That is what people write when they hope somebody will. We are coming, Vesper. Slowly. With both hands.');
      return;
    }
    const a = await s.ask('hollis', s.has('quarrel') ? 'Listen to that. On time, the pair of them.' : 'How is that left hand?', 'How do I make it stronger?', 'Did Vesper come here?', 'Good evening, Hollis.');
    if (a === 0) await s.say('hollis', 'Not stronger. Friendlier. A few minutes by itself, every day, before the other one is allowed to join. Slow enough that it never has to hurry after anybody.');
    if (a === 1) await s.say('hollis', 'Once, at night. Sat under the great tree until morning, and scratched something into three of my bells. I was angry for a week. Then I tried to read it, and I was not angry any more. Only I could not finish it.');
  },

  quill: async (s) => {
    if (!s.has('letter')) {
      if (!s.has('quill')) {
        s.set('quill');
        await s.say('quill', 'Oh! People! Sorry. Quill, letter carrier. I have never lost a letter. I have only... I have found one that I cannot deliver.', 'It is scratched into three bells. No name on it. And it is not in words. It is in notes, and half of them hang so low that I do not know what they are.');
        await s.say('kit', 'Upper lines and lower lines. That is a letter for two hands.');
      }
      const a = await s.ask('quill', 'Could you read it? Out loud, I mean. On something with keys.', 'I will read it to you.', 'What are the lower lines for?', 'I have to go.');
      if (a === 1) { s.lean('Builder'); await s.say('quill', 'Hollis says the sign with the two dots marks the F, below the middle of the piano. Everything on those lines is counted from there. The left hand lives there, and the right hand lives upstairs.'); }
      if (a === 2) return s.say('quill', 'Of course. I will be here. I do not know where here is, but I will be in it.');
      const q = await s.play('letter');
      if (q === null) return s.say('quill', 'We nearly had a word there.');
      s.set('letter');
      s.tick();
      await s.say('tale', 'The first bell hums. Then the second. Then the third. And between the notes, quite clearly, there is a voice.', ...LETTER.map((l) => `"${l}"`), '"Vesper."');
      await s.say('quill', q > 0.8 ? 'You read it as if it had been written to you.' : 'I understood every word. Even the ones you had to look for.', 'So it does have an address. "Whoever is still playing." That is... I think that is you. Here. Sign, please. No, you do not have to sign.');
      const b = await s.ask('quill', 'What will you do with it?', 'Find Vesper, and answer.', 'Remember that a wrong note is only a note.', 'Let us be quiet for a moment.');
      s.lean((['Storyteller', 'Builder', 'Listener'] as const)[b]!);
      await s.say('quill', ['Then I will carry the answer. Whatever it is. However far.', 'I wish I had known that in my first week. I delivered a goat.', '...', ][b]!);
      await s.give(30, 'tea');
      await s.say('quill', 'The Two Bells are just behind the big trunk. I would come with you, but there is something up there that shouts with two mouths. I will guard the letter.');
      return;
    }
    const a = await s.ask('quill', s.has('quarrel') ? 'I have eleven letters for tomorrow, and all of them are for somebody who has started playing again!' : 'I have read it four times. I keep finding the way out of the wood, and then I come back to read it again.', 'How do I read low notes faster?', 'Where do you go next?', 'Safe roads, Quill.');
    if (a === 0) await s.say('quill', 'I do not learn a whole street at once. I learn one house. The F, between the two dots. Then the neighbours. After a while you just know who lives where.');
    if (a === 1) await s.say('quill', 'The mountains. Two of them, with two people, who send each other nothing at all. It is the emptiest bag I ever carry, and the heaviest.');
  },

  fenn: async (s) => {
    if (s.has('low')) return s.say('fenn', 'Hm? Oh, it is you. I knew the step. Your left foot plays a C, did you know? Your right one is a little flat.');
    if (!s.has('lowAsked')) {
      s.set('lowAsked');
      await s.say('fenn', 'You will have to speak up, or stamp. My ears retired years ago. I hear with my boots now.', 'High notes, they fly off like birds. But the low ones come along the ground, and up through the soles. Nobody has sent me a low one for a long time.');
    }
    const a = await s.ask('fenn', 'Kit there could sing me one. And you could send it down after.', 'I will send you some low notes.', 'What does a low note feel like?', 'Another time, Fenn.');
    if (a === 1) { s.lean('Listener'); await s.say('fenn', 'Like a big dog lying down in the next room.'); }
    if (a === 2) return s.say('fenn', 'What? A lime? No, thank you.');
    const q = await s.play('low');
    if (q === null) return s.say('fenn', 'Something stopped. Was that a rest? I like rests.');
    s.set('low');
    await s.say('fenn', q > 0.8 ? 'Ohh. That went all the way up to the knees.' : 'There was a pebble in it here and there. Good. I like to know that somebody is walking.');
    await s.say('fenn', 'I carved this when I could still hear it ring. It is no use in a drawer. Wear it when you play three notes at a time.');
    await s.give(20, s.owns('acorn') ? 'honey' : 'acorn');
  },

  treePiano: async (s) => {
    await s.songbook();
  },
  skiff: async (s) => {
    const up = s.has('toldWood');
    const a = await s.ask('kit', up && !s.has('peaks') ? 'The boat has a thick blanket in it now, and a note from Tarn: "For the mountains. It gets cold when you do not look down." Where shall we go?' : 'The boat is still here, on its ropes. Do not look down. Where shall we go?', ...(up ? ['To Twin Peaks.'] : []), 'To Lantern Marsh.', 'Home, to the village.', 'Sit in the boat and rest.', 'Stay here.') - (up ? 1 : 0);
    if (a === 0) await s.carry('marsh');
    if (a === 1) await s.carry('reach');
    if (a === 2) await s.rest();
    if (a !== -1) return;
    const first = !s.has('peaks');
    s.set('peaks');
    await s.carry('peaks');
    if (!first) return;
    await s.say('tale', 'Chapter five. Twin Peaks.');
    await s.say('kit', 'Two mountains, two houses, and one bridge between them. And look, it stops in the middle! It just... stops.', 'Somebody is standing over there, looking at the other side. I do not think it is because of the view.');
  },

  quarrel: async (s) => {
    await s.say('quarrel', 'ME FIRST! / No. Me. / You are always too late! / You are always too loud!');
    const a = await s.ask('quarrel', 'YOU! Small one! Play it with both hands! At once! Without a mistake! / It cannot. Look at it. It cannot even do one.', 'One hand at a time. Then the other.', 'What are you two arguing about?', 'You are right. It is too much.');
    if (a === 0) { s.lean('Builder'); await s.say('quarrel', 'One at a...? / Is that allowed?'); }
    if (a === 1) { s.lean('Listener'); await s.say('quarrel', 'Who BEGINS! / Who ends. / We had a song once. It went round and round. Now nobody remembers whose turn it is.'); }
    if (a === 2) {
      const b = await s.ask('kit', 'It is too much, all at once. For everybody! Nobody ever learned it all at once. So we will not. One small piece, one hand. Shall we?', 'One small piece. Yes.', 'Not yet. Let us go and rest.');
      if (b === 1) return s.rest();
    }
    if ((await s.fight('quarrel')) !== 'calm') return;
    s.set('quarrel');
    await s.say('quarrel', 'Oh. You waited for me. / You sang it back to me.', 'It was never "who is first". / It was a round. It does not matter where you start.');
    s.tick();
    await s.say('tale', 'The bright bell asks. The dark bell answers. And for the first time in years, neither of them interrupts.');
    const c = await s.ask('quarrel', 'What shall we do with all this time? / Yes. There is so much of it, when nobody is shouting.', 'Ring the hours for Hollis.', 'Sing the round for everyone who passes.', 'Sit next to each other, and listen.');
    s.lean((['Builder', 'Storyteller', 'Listener'] as const)[c]!);
    await s.say('quarrel', ['I will take the odd ones. / And I the even ones. / ...Was that you, just now, agreeing?', 'You start. / No, please. You start. / Together, then, and one bar apart.', '... / ...'][c]!);
    await s.give(35);
    await s.say('kit', 'Two hands, two bells, one song. Hollis can sleep tonight. Come, let us tell her that she may.');
  },
  bells: async (s) => {
    await s.say('kit', 'Bright, dark. Ask, answer. The two-headed one is up there on the branch, asleep. Both of it.');
    if ((await s.ask('kit', 'Shall we wake it for another round?', 'Yes. Gently.', 'Let it sleep.')) === 0) await s.again('quarrel');
  },

  // ---- chapter five
  lin: async (s) => {
    if (s.has('blank')) return s.has('toldPeaks') ? together(s, 'lin') : reunion(s);
    if (!s.has('samefingers')) {
      if (!s.has('lin')) {
        s.set('lin');
        await s.say('lin', 'Visitors. Sit, the stone is dry. People call me Left. I have another name, but it has not been used since the bridge fell.', 'My sister and I played every morning. Four hands, one bench. The bridge stood on it. You could hear the planks hum.', 'She had the tune. I had the rest. One day somebody asked who that was, beside her. "Oh," they said, "only the accompaniment." And she laughed.');
        await s.say('kit', 'Did she laugh at you, or at them?');
        await s.say('lin', '...I never asked. I went home. In the morning nobody played, and the middle was gone.');
      }
      const a = await s.ask('lin', 'You have two hands, and they are still on speaking terms. Shall I show you how they play at the same time?', 'Is that not terribly hard?', 'Show me.', 'Not now.');
      if (a === 0) { s.lean('Builder'); await s.say('lin', 'It is, if they do two different things. So we start with the same thing. Thumb and thumb. Little finger and little finger. Hands like to do what the other one does. It is the oldest trick there is.'); }
      if (a === 2) return s.say('lin', 'I have waited eleven years. Take your time.');
      const q = await s.play('samefingers');
      if (q === null) return s.say('lin', 'Rest them. In the lap, one in the other. They like that.');
      s.set('samefingers');
      s.tick();
      await s.say('lin', q > 0.88 ? 'Like a door with two wings. Both open, both closed. That was very fine.' : 'A little ragged at the edges, and it held. Everything I ever built is like that.');
      await s.give(32);
      await s.say('lin', 'The bridge is down the stairs. If you cross it... no. Nobody crosses it. But if you do, there is somebody in a red jacket. You need not say anything. Only tell me whether she still wears the red one.');
      return;
    }
    const a = await s.ask('lin', s.has('gap') ? 'It hummed. This morning. I was at the window. I thought it was the kettle.' : 'Still standing there, is it? The hole, I mean.', 'My hands get muddled together. What do I do?', 'Why do you not just call across?', 'She still wears the red one.', 'Good day, Left.');
    if (a === 0) await s.say('lin', 'Make the piece smaller. Two beats. One. Find the place where both hands land together, and start from there. And slower. My father used to say: so slow that you are bored, but not so slow that you fall asleep.');
    if (a === 1) await s.say('lin', 'And say what? "I am sorry" is short, and the wind is loud. By the time I had thought of something longer, it was winter.');
    if (a === 2) await s.say('lin', s.has('seen eyrie') ? '...does she. Well. It was a good jacket. I sewed it.' : 'You have not been over there yet. But it was kind of you to say.');
  },

  ledgePiano: async (s) => {
    await s.songbook();
  },
  gondola: async (s) => {
    const down = s.has('toldPeaks');
    const a = await s.ask('kit', down && !s.has('tide') ? 'Tarn has painted a wave on the boat, so that it does not forget what one looks like. The still sea is right below us. Where shall we go?' : 'The boat hangs very still up here. Even the ropes are holding their breath. Where shall we go?', ...(down ? ['To the Glass Tide.'] : []), 'To Belfry Wood.', 'To Lantern Marsh.', 'Home, to the village.', 'Wrap up in the blanket and rest.', 'Stay here.') - (down ? 1 : 0);
    if (a === 0) await s.carry('wood');
    if (a === 1) await s.carry('marsh');
    if (a === 2) await s.carry('reach');
    if (a === 3) await s.rest();
    if (a !== -1) return;
    const first = !s.has('tide');
    s.set('tide');
    await s.carry('tide');
    if (!first) return;
    await s.say('tale', 'Chapter six. The Glass Tide.');
    await s.say('kit', 'It is a harbour. There are boats, and ropes, and a wave. And the wave is just standing there. Like somebody who came into a room and forgot why.', 'No splashing. No swinging. I do not like it. Let us ask the big yellow one.');
  },

  nima: async (s) => {
    if (!s.has('signs')) {
      if (!s.has('nima')) {
        s.set('nima');
        await s.say('nima', 'Careful, wet paint! Wet paint there too. And that is my lunch. I am Nima, I paint the signs up here!', 'I used to write words on them, but the snow eats words. It never eats notes. No idea why. So now the signs are songs, and people just have to play where they want to go.');
        await s.say('kit', 'And do they arrive?');
        await s.say('nima', 'Nobody has tried! They all want to hear it first. But I only just made it up, so who is supposed to play it to them?');
      }
      const a = await s.ask('nima', 'Want to be the very first person in the world to read one? Three. I have three.', 'What if I get it wrong?', 'Give me the wet one.', 'When it is dry.');
      if (a === 0) { s.lean('Storyteller'); await s.say('nima', 'Then you are the first person in the world to get it wrong! That is also a first. Look where it starts, and whether it goes up or down. Then go, and do not look back. The sign behind you is not going anywhere.'); }
      if (a === 2) return s.say('nima', 'It does not really dry up here. It just goes crunchy.');
      const q = await s.play('signs');
      if (q === null) return s.say('nima', 'That is fine, I will paint three others!');
      s.set('signs');
      await s.say('nima', q > 0.88 ? 'You READ it! Like a word! Nobody ever helped you with it at all!' : 'You got there! You went past a goat, but you got there!', 'Here, my second best scarf. It is only a bit painted on. And I will put a fresh sign in your songbook every day. Every time you look, really. I cannot stop.');
      await s.give(24, s.owns('scarf') ? 'honey' : 'scarf');
      return;
    }
    const a = await s.ask('nima', s.has('toldPeaks') ? 'I have to paint a new sign for the bridge. It used to say "no". What is the opposite of no, with only five notes?' : 'Hello, first reader in the world!', 'Paint me three new ones.', 'How do I get faster at reading?', 'Mind the paint, Nima.');
    if (a === 0 && (await s.play('signs')) !== null) await s.say('nima', 'And now they are used up. Off with them! More paint!');
    if (a === 1) await s.say('nima', 'You do not read letters either. You see "goat" and there is a goat! Notes make shapes too. Steps, and jumps, and flat bits. One new line every day, and only once. It does not have to be nice. It has to be new.');
  },
  wobble: foe('wobble', 'That is a Wobble. It thinks that one wrong move brings down the whole thing. So it makes a hundred tiny ones.', 'It is still standing! It was always going to be standing. Come and look at the edge, Ilo. Carefully.'),
  glance: foe('glance', 'A Glance. It looks at its feet, and then at the page, and then at its feet, and it never gets anywhere. I know somebody like that. I am looking at them.', 'It has discovered the horizon. It is going to be late for supper.'),
  numb: foe('numb', 'A Numbling. Poor cold thing. Keep your hands warm, Ilo. Cold fingers think they are hammers.', 'It is melting a little. In the good way.'),

  gap: async (s) => {
    if (!s.has('wobble')) return s.say('kit', 'Not with that pile of nerves swaying next to us. One thing after the other.');
    const a = await s.ask('kit', 'I cannot see the ground. But listen. The stones are still humming, very low. They remember what stood here. A low note to stand on, and a tune to walk with.', 'Lay the first plank.', 'What if I play a wrong note?', 'Step back.');
    if (a === 2) return;
    if (a === 1) await s.say('kit', 'Then one plank creaks. We are not standing on one note, Ilo. We are standing on all of them.');
    const q = await s.play('gap');
    if (q === null) return s.say('kit', 'Half a bridge is still more than there was yesterday.');
    s.set('gap');
    s.tick();
    await s.say('tale', 'A plank of light swings out over the clouds. Then the next. Your left hand lays them down, and your right hand is already walking.');
    await s.say('kit', q > 0.88 ? 'It holds! It is WARM! Oh, I would like to live on it.' : 'It creaks. It glows. It holds! Do not jump on it. All right, I jumped on it. It holds!');
    await s.give(25);
  },

  rin: async (s) => {
    if (s.has('blank')) return s.has('toldPeaks') ? together(s, 'rin') : reunion(s);
    if (!s.has('shift')) {
      if (!s.has('rin')) {
        s.set('rin');
        await s.say('rin', 'You came across. From his side. There is no across.', 'They call me Right. I had the tune. People love whoever has the tune. And then one morning I sat down to play, and there was nothing under it. Do you know how thin a tune is, with nothing under it?');
        const b = await s.ask('rin', 'How is he?', 'He asked about your jacket.', 'He thinks you laughed at him.', 'He has the kettle on.');
        s.lean((['Storyteller', 'Listener', 'Builder'] as const)[b]!);
        await s.say('rin', ['...he sewed it. I have mended it so often that it is mostly thread.', 'At HIM? I laughed at that fool who called him "only"! He could not hear the difference between a wall and a painting of a wall! Eleven years. Eleven YEARS!', 'He always has the kettle on. For two, I bet. He never learned to make tea for one.'][b]!);
        await s.say('rin', 'I would go over this minute. But look behind me. That came when the music stopped. Whoever goes near it forgets what they were about to do. I have forgotten to go home every day for eleven years.');
      }
      const a = await s.ask('rin', 'Your fox has lost its voice up here, I see. So nobody will whisper to you. Then I will teach you to find your own way over the keys.', 'How do I find a key without looking?', 'I am ready.', 'I need a moment.');
      if (a === 0) { s.lean('Listener'); await s.say('rin', 'You look once, before you go. Not at every finger. At the place where the thumb will live. The rest of the hand is a family, it moves in along with it.'); }
      if (a === 2) return s.say('rin', 'Take it. We have plenty of moments up here.');
      const q = await s.play('shift');
      if (q === null) return s.say('rin', 'You will not fall off. It is only wood.');
      s.set('shift');
      await s.say('rin', q > 0.88 ? 'You did that in the dark. Nobody showed you one key.' : 'You looked for it, and you found it, and nobody told you where it was. That is worth more than finding it at once.');
      await s.give(28);
      await s.say('rin', 'Now that white thing. It eats whatever you are thinking of. So do not think. You know a song that your hands have played a hundred times. Give it that one.');
      return;
    }
    const a = await s.ask('rin', 'It is still there. What was I going to say?', 'What if I forget in the middle?', 'How do I learn something by heart?', 'I am going.');
    if (a === 0) await s.say('rin', 'You will! Everybody does. So I learn places to land. The start of every line. If I fall out, I climb back in at the next one, and I smile, and nobody ever knows.');
    if (a === 1) await s.say('rin', 'I close the page and play until I am stuck. Then I open it, look at that one spot, and close it again. The spots get fewer. One day there are none, and you did not even notice.');
  },

  blank: async (s) => {
    if (!s.has('shift')) return s.say('kit', 'wait. Talk to the one in the red jacket first.');
    await s.say('blank', '...', '...who are you? No. Wait. Who were you going to be?');
    const a = await s.ask('blank', 'You had a song. It was right there. Where is it now?', 'In my hands.', 'I do not remember.', 'What did you forget?');
    if (a === 0) { s.lean('Builder'); await s.say('blank', 'Hands. I had not thought of hands.'); }
    if (a === 1) {
      const b = await s.ask('kit', 'look at your hands. They are already in the right place.', 'Then we start with the first note.', 'I need to rest first.');
      if (b === 1) return s.rest();
    }
    if (a === 2) { s.lean('Listener'); await s.say('blank', '...a morning. Two people. It was loud and it was wrong here and there, and I was so warm.'); }
    if ((await s.fight('blank')) !== 'calm') return;
    s.set('blank');
    s.tick();
    await s.say('blank', 'There it is. It was not gone. It was only under the snow.');
    await s.say('tale', 'It is quiet for one breath. And then, somewhere near your left knee, somebody sneezes.');
    await s.say('kit', '...choo! Was that me? THAT WAS ME! Ilo! I have been talking the whole time and nothing came out! Did you hear anything? You did it all by yourself. All of it. In the dark!', 'I was scared that you would need me. And then I was a bit scared that you would not.');
    const c = await s.ask('kit', 'Do you still want me to come along?', 'Who else would sneeze at the important moments?', 'I do not need you to show me the keys. I need you.', 'Always.');
    s.lean((['Storyteller', 'Listener', 'Builder'] as const)[c]!);
    await s.say('kit', ['I was saving it for eleven bars!', '...that is the best thing anybody ever said to an echo.', 'Always is long. Good.'][c]!);
    await s.give(40);
    await s.say('kit', 'Look, the red jacket is already running! To the bridge, quick!');
  },
  ram: async (s) => {
    const a = await s.ask('blank', 'I keep things now, under the snow, where it is quiet. People come and ask me for them.', 'Keep a song for me.', 'What do you remember best?', 'Sleep well.', 'Hide a song from me again.');
    if (a === 3) return s.again('blank');
    if (a === 0) await s.say('blank', 'Then play it once more, all the way through, before you go to sleep tonight. In the morning it will be yours. That part is my work.');
    if (a === 1) await s.say('blank', 'A fox who sneezed.');
  },
  chimes: async (s) => {
    if (s.has('chimes')) return s.say('kit', 'High ones, low ones. The wind has been practising.');
    const a = await s.ask('kit', 'the chimes are playing something. High ones for one hand, low ones for the other.', 'Listen, and play it back.', 'Let them ring.');
    if (a === 1 || (await s.play('chimes')) === null) return;
    s.set('chimes');
    await s.say('tale', 'The wind stops for a moment, surprised. Then it plays your answer all the way down the valley.');
    await s.give(18, 'tea');
  },

  // ---- chapter six
  marlo: async (s) => {
    if (s.has('flawless') && !s.has('toldTide')) return waterBack(s);
    if (!s.has('chords')) {
      if (!s.has('marlo')) {
        s.set('marlo');
        await s.say('marlo', 'Welcome, welcome! Mind the edge, it is slippery. It is ALL slippery. Marlo, master of this harbour. Eleven boats, no water.', 'One evening the sea stopped to think, right in the middle of a wave. It has been thinking ever since. Water moves when it is played to, everybody knows that. But the one who played for it would only do it perfectly. So in the end there was nothing at all.');
        await s.say('kit', 'It got stage fright. The SEA got stage fright.');
      }
      const a = await s.ask('marlo', 'I know four chords. My father said four is plenty, if you mean them. Shall I hand you the first three?', 'What is a chord, really?', 'Show me.', 'Later, Marlo.');
      if (a === 0) { s.lean('Builder'); await s.say('marlo', 'Three notes in the same boat. One rows, one steers, and the one in the middle decides whether it is a happy trip. Take one key, leave one out, take one, leave one out, take one. That is all it is. The rest is weather.'); }
      if (a === 2) return s.say('marlo', 'We are not going anywhere. That is rather the trouble.');
      const q = await s.play('chords');
      if (q === null) return s.say('marlo', 'Shake your hands out. Like wet mittens.');
      s.set('chords');
      s.tick();
      await s.say('marlo', q > 0.88 ? 'HA! Did you feel the wall tremble? All three at once, like one good friend.' : 'One of them came late to the boat. Happens to me every time. It was a chord all the same.');
      await s.give(36);
      await s.say('marlo', 'The ramp takes you down onto the glass. It carries, I have jumped on it. Look for Nerea out there, she mends nets. She says there is a trick to getting from one chord to the next. I have never had the patience. I just jump.');
      return;
    }
    const a = await s.ask('marlo', s.has('toldTide') ? 'High water at six, low water at midnight, and somebody is already complaining that the floor is wet. I am so happy!' : s.has('waves') ? 'There is water under a boat out there. I saw it from the window. I had to sit down.' : 'Still glass. I say good morning to it anyway.', ...(s.has('toldTide') ? ['Play the evening tide.'] : []), 'My three notes never land together.', 'Who played for the sea?', 'Fair winds, Marlo.') - (s.has('toldTide') ? 1 : 0);
    if (a === -1 && (await s.play('float')) !== null) await s.say('marlo', 'Every evening it sounds a little different. My father said that is how you can tell it is the real sea.');
    if (a === 0) await s.say('marlo', 'Put them on the keys first, without a sound. Feel all three. Then let the whole arm sink, not the fingers. You do not knock on a door with each finger in turn, do you?');
    if (a === 1) await s.say('marlo', 'Vesper. Every summer, up at the lighthouse. Beautiful. And each year a little shorter, because each year something was not good enough any more. The last summer it was one bar. Then we heard only tearing.');
  },

  quayPiano: async (s) => {
    await s.songbook();
  },
  tideBoat: async (s) => {
    const up = s.has('toldTide');
    const a = await s.ask('kit', !up ? 'The boat hangs above the glass and pretends to be floating. Where shall we go?' : s.has('palace') ? 'The boat is bobbing! I am going to be sick, and I love it. Where shall we go?' : 'The boat is bobbing! And up there, look, the window is still open. Where shall we go?', ...(up ? ["To Vesper's Palace."] : []), 'To Twin Peaks.', 'To Belfry Wood.', 'Home, to the village.', 'Lie down in the boat and rest.', 'Stay here.') - (up ? 1 : 0);
    if (a === 0) await s.carry('peaks');
    if (a === 1) await s.carry('wood');
    if (a === 2) await s.carry('reach');
    if (a === 3) await s.rest();
    if (a !== -1) return;
    const first = !s.has('palace');
    s.set('palace');
    await s.carry('palace');
    if (!first) return;
    await s.say('tale', "Chapter seven. Vesper's Palace.");
    await s.say('kit', 'Ilo, those are pianos. Under the sheets. All of them. Somebody put them to bed and never came back to wake them.', 'Shhh. Why am I whispering? Everything here makes you whisper.');
  },

  nerea: async (s) => {
    if (!s.has('changes')) {
      if (!s.has('nerea')) {
        s.set('nerea');
        await s.say('nerea', 'Walk softly. There are fish asleep under you.', 'Nerea. I mend nets. There has been nothing to catch since the water stopped, but a net does not mend itself because you are sad.');
      }
      const a = await s.ask('nerea', 'You play chords like Marlo, I expect. Jump, splash. Jump, splash. Shall I show you how a net does it?', 'How does a net do it?', 'I am ready.', 'Not yet.');
      if (a === 0) { s.lean('Listener'); await s.say('nerea', 'When I tie the next knot, I do not let go of the whole net. Most of it stays in my hand. One thread moves. Chords are the same. Look first for what may stay.'); }
      if (a === 2) return s.say('nerea', 'Good. Say so when it is no. People forget that.');
      const q = await s.play('changes');
      if (q === null) return s.say('nerea', 'Leave it on the table. The hands go on thinking.');
      s.set('changes');
      s.tick();
      await s.say('nerea', q > 0.88 ? 'You hardly moved. And the whole colour changed. That is good work.' : 'Two fingers stayed home. The third got lost for a moment, and came back. It will know the way tomorrow.');
      await s.give(36);
      await s.say('nerea', s.has('redo') ? 'There is a boat over there, on dry ground. Climb in, and play your chords the way water would. One note after the other.' : 'There is a boat over there, on dry ground. It would float, if somebody played the water back. But a snail sits in front of it, and it will not let anyone past who has not started again from the beginning. Do not start again from the beginning.');
      return;
    }
    const a = await s.ask('nerea', s.has('toldTide') ? 'Eleven fish this morning. I threw nine back. They had waited so long for a swim.' : 'The knot holds. So does the day.', 'How long until I can do this without thinking?', 'Do you never make a mistake in a net?', 'Quiet waters, Nerea.');
    if (a === 0) await s.say('nerea', 'Two chords. Back and forth, slowly, for as long as the kettle takes. Not all four. Two. Tomorrow the next two. In a week your hands will do it while you look out of the window.');
    if (a === 1) await s.say('nerea', 'Every net I own has a crooked knot in it. I could show you each one. The fish have never mentioned it.');
  },
  brittle: foe('brittle', 'A Brittle. It thinks that if anything goes wrong, even once, it will fall to pieces. So it never does anything. It is very tired from it.', 'It waved! With the hand that had the cup in it! And nothing broke. Well, a little. Nobody minded.'),
  smudge: foe('smudge', 'That is a Smudge. That is what happens when somebody steps on the pedal and never, ever takes the foot off. Poor thing. It cannot tell where it ends.', 'Nine arms! It wants to shake hands. All of them. We are going to be here for a while.'),
  redo: foe('redo', 'A Redo. One wrong note, and back it goes to the very beginning. It knows the first bar better than anyone alive. Whatever you do, do not stop.', 'It is going to see what is behind that hill. At its own speed. So, by next summer.'),

  waves: async (s) => {
    if (!s.has('changes')) return s.say('kit', 'A boat with no water. It looks embarrassed. Let us ask the lady with the nets what to do about it.');
    if (!s.has('redo')) return s.say('kit', 'We will not get past that snail without a word. Or a song. It is looking at us. It is looking at us again, from the beginning.');
    const a = await s.ask('kit', 'You know the chords. Now do not put them down all at once. Let them roll in. One note, and then the next, and the pedal keeps them wet.', 'Play the water back.', 'What does the pedal do, exactly?', 'Climb out again.');
    if (a === 2) return;
    if (a === 1) await s.say('kit', 'It lets every note swim on after you let go of it. Lovely! But when the harmony changes, you must let the old water out first. Up, and down again, just after the new note. Otherwise you get a Smudge.');
    const q = await s.play('waves');
    if (q === null) return s.say('kit', 'My feet are damp. Ilo, my feet are DAMP. We are close.');
    s.set('waves');
    s.tick();
    await s.say('tale', 'Something ticks under the keel, like ice in spring. Then a thin line of real water runs in between the glass, and another, and the boat stands up straight.');
    await s.say('kit', q > 0.88 ? 'It FLOATS! You played a puddle, and then a bigger puddle, and now it is SEA!' : 'It is a bit of a wobbly sea. All seas are! That is how you know!');
    await s.give(30);
    await s.say('kit', 'And now the jetty goes somewhere. There is a light over there. It flickers, as if somebody kept walking up and down in front of it.');
  },
  sail: async (s) => {
    const a = await s.ask('kit', 'She rocks. Left, right, left, right. I could sleep in here for a week.', 'Play the waves again.', 'Rest a little in the boat.', 'Climb out.');
    if (a === 0 && (await s.play('waves')) !== null) await s.say('kit', 'And there came one more. It had been waiting for its turn.');
    if (a === 1) await s.rest();
  },
  shell: async (s) => {
    if (s.has('shell')) return s.say('kit', 'It says: bright, dark, bright. It says it all day long. I think it is happy that somebody can tell.');
    s.set('shellHeard');
    const a = await s.ask('kit', 'It is not the sea in there. It is somebody trying two chords, one after the other, very long ago. Three notes each. They are almost the same.', 'Hold it to your ear, and play it back.', 'Almost the same?', 'Put it down again.');
    if (a === 2) return;
    if (a === 1) await s.say('kit', 'Only the middle one moves. One single key. And suddenly it is evening! Bright ones are called major, and dark ones minor. I call them breakfast and lamplight.');
    if ((await s.play('shell')) === null) return;
    s.set('shell');
    await s.say('kit', 'Breakfast. Lamplight. You heard it! Now you will hear it everywhere, I warn you. In doorbells. In kettles.');
    await s.give(22, 'tea');
  },

  perrin: async (s) => {
    if (!s.has('fair')) {
      if (!s.has('perrin')) {
        s.set('perrin');
        await s.say('perrin', 'Do not step on the... no, step on them. They are all wrong anyway. Four hundred and twelve. This one is four hundred and thirteen.', 'I am Perrin. I came to copy one song for Vesper. One! But when there is a mistake on the page, the moth tears it, and I begin again. It is quite right, too. I always do make one.');
        await s.say('kit', 'And how does the song end?');
        await s.say('perrin', '...I do not know. I have never got that far.');
      }
      const a = await s.ask('perrin', 'I have the tune, and I have the left hand. Two notes, for a whole bar. But I have never dared to put them together, all the way through. Would you?', 'What if there is a mistake in it?', 'All the way through.', 'Not now, Perrin.');
      if (a === 0) { s.lean('Storyteller'); await s.say('perrin', 'Then it... then there will be a mistake in it. And the song goes on behind it? I had not thought about what comes behind it.'); }
      if (a === 2) return s.say('perrin', 'Of course. I will just sharpen the pen again.');
      const q = await s.play('fair');
      if (q === null) return s.say('perrin', 'No, no, that was good. That was further than I have ever been.');
      s.set('fair');
      s.tick();
      await s.say('perrin', q > 0.88 ? 'So that is how it ends. It just comes home. I have been so afraid of that bar, and it is the kindest one of all.' : 'There were three wrong notes in it. I counted. And I would like to hear it again, exactly like that.');
      await s.give(36, s.owns('page') ? 'honey' : 'page');
      if (!s.has('holes')) await s.say('perrin', 'It heard you. It is awake. It will tear holes into your page while you are playing. Look at the ones on the line there, and practise walking through.');
      return;
    }
    const a = await s.ask('perrin', s.has('flawless') ? 'I finished one! It has a blot on it, and a wrong note in bar three, and I have hung it over my bed.' : 'Four hundred and thirteen. I am not going to throw this one away. I think.', 'How do you go on after a mistake?', 'May I see your pages?', 'Good night, Perrin.');
    if (a === 0) await s.say('perrin', s.has('flawless') ? 'I leave it where it is, and I look at the next bar. When I practise, I go back and fix it, two or three times, just that place. But when I PLAY, I go on. Those are two different things. Nobody had ever told me.' : 'I do not. I stop. Is there another way? There is another way, is there not?');
    if (a === 1) await s.say('perrin', 'Take one. Take ten. They are all the same up to here. And then each one goes wrong in its own way. I had not noticed before how pretty that is.');
  },
  holes: async (s) => {
    if (s.has('holes')) return s.say('kit', 'You can see the sky through them. I like them better like this.');
    if (!s.has('fair')) return s.say('kit', 'Clean ones, wrinkled ones, and ones that somebody tore right through the middle. Let us ask whose they are.');
    const a = await s.ask('kit', 'The middle is gone, from all of them. But the beginning is there, and so is the end. You only have to be quiet in between, and come back at the right moment.', 'Walk through the holes.', 'How do I know when to come back in?', 'Leave them hanging.');
    if (a === 2) return;
    if (a === 1) await s.say('kit', 'You count. Out loud, if you like! The beat does not fall into the hole. Only the notes do.');
    const q = await s.play('holes');
    if (q === null) return s.say('kit', 'The wind will hold them for us.');
    s.set('holes');
    await s.say('kit', q > 0.88 ? 'In and out, like a needle! You did not even slow down.' : 'You fell in once, and climbed out further on. That is the whole trick, Ilo! That IS the trick.');
    await s.give(24);
  },

  flawless: async (s) => {
    if (!s.has('fair')) return s.say('kit', 'It is folding a page, very, very exactly. Let us talk to the one with the red curls first.');
    if (!s.has('holes')) return s.say('kit', 'It is going to tear your music while you play. I would like us to have a look at those pages on the line first.');
    await s.say('flawless', 'You may begin. When you are ready. When you are entirely ready.', 'I lived in the lamp above the piano. I was asked to count the wrong notes. So I counted. I am very good at it.');
    const a = await s.ask('flawless', 'There were two, on your way up here. Would you like to start again from the beginning?', 'No. I would like to get to the end.', 'Who asked you to count?', 'You are right. I am not good enough.');
    if (a === 0) { s.lean('Builder'); await s.say('flawless', 'The end? There is an... nobody has ever mentioned an end.'); }
    if (a === 1) { s.lean('Listener'); await s.say('flawless', 'Vesper. "Tell me every one," Vesper said. "So that I can take it out." We took out so many. In the last summer there was only silence left, and there was not one mistake in it.'); }
    if (a === 2) {
      const b = await s.ask('kit', 'Good enough for WHAT? For a sea? It is water, Ilo! It wants to be splashed! You are good enough to begin with, and the rest happens while you play.', 'Then I will begin.', 'I need to rest first.');
      if (b === 1) return s.rest();
    }
    if ((await s.fight('flawless')) !== 'calm') return;
    s.set('flawless');
    s.tick();
    await s.say('flawless', 'There were seven. I counted.', 'And then it was over, and it was... may I say something that is not a number?', 'It was beautiful.');
    await s.say('perrin', 'You can say that? You could say that the whole TIME?');
    const c = await s.ask('flawless', 'What do I do now, with all this paper?', 'Let the wind have it.', 'Fold boats out of it.', 'Keep one. The one with the best mistake.');
    s.lean((['Listener', 'Builder', 'Storyteller'] as const)[c]!);
    await s.say('flawless', ['All of it? ...Oh. Look at it go. I never knew that it could fly.', 'With slightly uneven corners. Yes. I will try to make them slightly uneven.', 'Bar three, page two hundred and six. Somebody laughed while writing it. You can see it in the ink.'][c]!);
    await s.give(45);
    await s.say('kit', 'Did you hear that? Under the rocks! Something went SPLASH! Quick, down to the harbour, Marlo has to hear it!');
  },
  moth: async (s) => {
    const a = await s.ask('flawless', 'I sit up here in the evenings, and hold my wings in front of the lamp. It makes a very soft light. Ships like it.', 'Do you still count?', 'Will you help me practise?', 'Good light, old moth.', 'Count for me once more.');
    if (a === 3) return s.again('flawless');
    if (a === 0) await s.say('flawless', 'Sometimes. This morning I counted the notes that were right. There were so many more of them. It took me until noon.');
    if (a === 1) await s.say('flawless', 'Gladly. Choose one place, only one, the place that stumbles. Play it three times, slowly. Then play the whole song, and whatever happens, I will not say a word until the end.');
  },

  // ---- chapter seven
  maren: async (s) => {
    if (!s.has('line')) {
      if (!s.has('maren')) {
        s.set('maren');
        await s.say('maren', 'Not so loud with the feet, please. I wear felt. Even the keys wear wool.', 'Maren. I keep the doors. The last order I was given was: no sound. That was a long time ago. Nobody has ever given me another one.');
        await s.say('kit', 'But somebody opened a curtain.');
        await s.say('maren', '...I know. I saw it. I have been standing here ever since, wondering whether that was an order.');
      }
      const a = await s.ask('maren', 'I cannot let noise in. But I used to open these doors for music, and I know the difference. Noise is one thing after another. A line is going somewhere. Do you have a line?', 'How does a line go somewhere?', 'Let me show you.', 'Not yet.');
      if (a === 0) { s.lean('Storyteller'); await s.say('maren', 'Say "Would you like to come IN for a moment." You did not say each word the same, did you? You leaned on one of them, and let the others lead there and away again. Notes are the same. Quietly in, up to the one that matters, and quietly out.'); }
      if (a === 2) return s.say('maren', 'I am here. I am always here.');
      const q = await s.play('line');
      if (q === null) return s.say('maren', 'It is only a door. It will still be a door tomorrow.');
      s.set('line');
      s.tick();
      await s.say('maren', q > 0.88 ? 'Oh. That one walked in by itself, and hung up its coat.' : 'It leaned a little early. But it leaned. I have not heard anybody lean in years.');
      await s.give(38);
      await s.say('maren', 'Go through the arch. If anybody asks, I was looking the other way. In the winter garden there is a person who sings to the oranges. I have had to pretend that I am deaf.');
      return;
    }
    const a = await s.ask('maren', s.has('finale') ? 'I have oiled nothing. I want to hear every door in this house creak.' : s.has('rehearsed') ? 'I heard it through two walls. I took off one of my slippers. I do not know why.' : 'The felt is wearing thin, I notice.', ...(s.has('finale') ? ['Play a long line for the doors.'] : []), 'How do I find the note that matters?', 'What happened that evening?', 'Good day, Maren.') - (s.has('finale') ? 1 : 0);
    if (a === -1 && (await s.play('line')) !== null) await s.say('maren', 'Come in, come in. That is what I used to say. Come in!');
    if (a === 0) await s.say('maren', 'Sing it. Your breath knows. It is often the highest one, or the longest, or the one that surprises you. If you cannot decide, choose one. A line that goes to the wrong place is still better than a line that stands about.');
    if (a === 1) await s.say('maren', 'One wrong note, in the second bar. I was at the back, by the door. I thought: how nice, there is a person up there. I should have said so. I have had a long time to think about how easily I could have said so.');
  },

  courtPiano: async (s) => {
    await s.songbook();
  },
  palaceBoat: async (s) => {
    const a = await s.ask('kit', s.has('finale') ? 'Everywhere is awake. We can go and listen to all of it. Where first?' : 'The boat hangs from two ropes, and below it there is only sky. Do not look down. I looked down. Where shall we go?', 'To the Glass Tide.', 'To Twin Peaks.', 'To Belfry Wood.', 'To Lantern Marsh.', 'Home, to the village.', 'Curl up in the boat and rest.', 'Stay here.');
    const to = (['tide', 'peaks', 'wood', 'marsh', 'reach'] as const)[a];
    if (to) await s.carry(to);
    if (a === 5) await s.rest();
  },

  juno: async (s) => {
    if (!s.has('byheart')) {
      if (!s.has('juno')) {
        s.set('juno');
        await s.say('juno', 'Oh! Visitors! Mind the hose. Juno. I do the garden. Nobody told me to be quiet. Well, everybody told me. I just keep forgetting.');
        await s.say('kit', 'There is a music stand over there, and nothing on it.');
        await s.say('juno', 'The goats had the music. Years ago. It does not matter, I know it. The page is only for the first few times, like the string on a young tree. Then you take it off, and it stands.');
      }
      const a = await s.ask('juno', 'Want to try? You look at it, you play it, and then I take the page away.', 'What if I forget it?', 'Take it away!', 'Later, Juno.');
      if (a === 0) { s.lean('Listener'); await s.say('juno', 'Then you forget it, and look again. That is how it gets in! Do not remember fingers. Remember where it goes. This one climbs a wall, looks over, and comes down on the other side.'); }
      if (a === 2) return s.say('juno', 'I am here until the last orange.');
      const q = await s.play('byheart');
      if (q === null) return s.say('juno', 'Sleep on it. No, really. It grows at night.');
      s.set('byheart');
      s.tick();
      await s.say('juno', q > 0.88 ? 'And no page! Look at your hands. They are looking at you. They are saying: what, that? We know that.' : 'You lost it for one bar, and found it further down the path. That is knowing it! That is what knowing it is like!');
      await s.give(38);
      await s.say('kit', 'Ilo, I know that tune. The mill hums it. It was there on the very first morning. Whose is it?');
      await s.say('juno', 'No idea. Everybody has always known it. Sit by the pond for a bit, will you? The frogs left, and it is bored. Do not play it anything I know. Make something up.');
      return;
    }
    const a = await s.ask('juno', s.has('finale') ? 'They come in here to practise now. The oranges have never been this big. I am not saying that is the reason. I am saying they are big.' : s.has('free') ? 'I heard you by the water. I have been humming it all day. I have got it wrong, I think. It is quite good wrong.' : 'The pond is over there. It does not bite.', 'How do I learn something by heart?', 'Is there anyone in the great hall?', 'Happy digging, Juno.');
    if (a === 0) await s.say('juno', 'Small beds first. Two bars. Look, look away, play. Then two more. And always begin somewhere different, or you will only ever know the way in from the front gate.');
    if (a === 1) await s.say('juno', s.has('finale') ? 'EVERYONE is in the great hall. I had to bring my own bucket to sit on.' : 'Somebody. I leave an orange at the door every evening. In the morning there is peel. Very neatly folded.');
  },
  pond: async (s) => {
    if (!s.has('byheart')) return s.say('kit', 'It is so still. It looks as if it were waiting for somebody to say something. Let us talk to the one with the leaves in the hair first.');
    const again = s.has('free');
    const a = await s.ask('kit', again ? 'It is waiting for the next one. It never asks for the same one twice.' : 'There is nothing to read, and nothing to copy, and nobody counts. The strings will hold you up. You play whatever you like on the glowing keys.', 'Make something up.', 'But I do not know what to play.', 'Just look at the water.');
    if (a === 2) return;
    if (a === 1) await s.say('kit', 'Nobody does! You play one note, and then you listen what it wants. Up? Down? The same again? If it sounds odd, play it twice. Then it was on purpose.');
    if ((await s.play('pond')) === null) return s.say('kit', 'It will still be wet tomorrow.');
    if (again) return s.say('kit', 'And that one is gone now, too. Only the pond and I have ever heard it. You can keep it, if you like. It is in the songbook, under what you just played.');
    s.set('free');
    s.lean('Storyteller');
    s.tick();
    await s.say('kit', 'Ilo. That did not exist before. There was nothing there, and then there was THAT.', 'Nobody in the whole world could have told you if there was a wrong note in it. Not even the moth!');
    await s.give(30, 'tea');
  },
  ditto: foe('ditto', 'A Ditto. It can sound like anybody. Ask it to sound like itself, and it gets very quiet. It is kin to the mirror, I think.', 'Did you hear that squeak? That was its OWN squeak! It is so proud. It is doing it again. It is going to do it all day.'),
  wag: async (s) => {
    if (!s.has('free')) return s.say('kit', 'It has a very sharp pencil. I do not think we are quite ready for the pencil. Let us sit by the pond first.');
    await foe('wag', 'That is a Wag. It goes to every concert, and writes down what was wrong with it. It has not clapped since the pencil was new. Shall we?', 'It threw the pencil into the pond! And now it wants to know whether there are still seats.')(s);
  },
  hem: foe('hem', 'A Hem. It lives in front of every stage in the world. It does not want to hurt you. It wants to keep you behind the curtain, where nothing can happen. Nothing at all.', 'It is going to sit in the front row! It says its knees may shake if they want to, as long as they do it in time.'),

  vesper: async (s) => {
    if (s.has('finale')) {
      const a = await s.ask('vesper', 'I made eleven mistakes this morning. Before breakfast! Would you like to hear about them?', 'Play the duet with me.', 'What should I practise?', 'Are you still afraid?', 'See you tomorrow, Vesper.');
      if (a === 0 && (await s.play('duet')) !== null) await s.say('vesper', 'Better than yesterday. Or worse. I was laughing, I did not notice.');
      if (a === 1) await s.say('vesper', 'A little of what is hard, slowly. A little of what you love, all the way through. And then a little nonsense, that nobody wrote. In that order, and stop while you still want to go on.');
      if (a === 2) await s.say('vesper', 'Every time. My hands go cold, and I count the chairs. And then I play, and it is there, and I am there, and so are they. It does not go away. It just stops being in charge.');
      return;
    }
    if (s.has('concert')) return finale(s);
    if (!s.has('promised')) {
      await s.say('vesper', 'The hall is closed.', 'I opened one curtain, by one hand. I wanted to see where it was coming from. That was not an invitation.');
      await s.say('kit', 'You heard us?');
      await s.say('vesper', 'All of it. A mill, first. Then a bridge, a marsh. I heard two hands arguing in the bells. I heard somebody play the tide back in, and there were SEVEN wrong notes in it, and the sea came anyway.', 'I have thought about nothing else since.');
      const a = await s.ask('vesper', 'I had one. One! And I put the whole world to sleep because of it. Why did yours not matter?', 'They mattered. I went on anyway.', 'Nobody remembers yours, Vesper. Only you do.', 'I was having too much fun to stop.');
      s.lean((['Builder', 'Listener', 'Storyteller'] as const)[a]!);
      await s.say('vesper', ['Anyway. That is a small word. I have never once used it.', 'That cannot be. I have remembered it so carefully, for all of us.', 'Fun. ...There used to be a good deal of that. Where did I put it?'][a]!);
      await s.say('vesper', 'Play me something whole. Not a line, not a trick. A whole piece, with whatever is in it. I should like to see it done.');
      s.set('promised');
    }
    if (!s.has('rehearsed')) return rehearse(s);
    if (!s.has('hem')) return s.say('vesper', 'You are pale. So was I, that evening. It is sitting in front of the stage, and it shakes. I never went down to talk to it. I wish I had.');
    const a = await s.ask('vesper', 'They are finding their seats.', 'Let us begin.', 'I would like to rehearse another piece.', 'In a moment.');
    if (a === 0) return concert(s);
    if (a === 1) return rehearse(s);
  },
  grand: async (s) => {
    await s.songbook();
  },
};
