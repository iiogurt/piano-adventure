import type { ItemId, Path } from '../core/rpg';
import type { QuestTaskId } from './tasks';
import { LETTER, type Isle } from './world';

export type Speaker = 'kit' | 'ilo' | 'brill' | 'barto' | 'pim' | 'senn' | 'later' | 'tarn' | 'wren' | 'tib' | 'mirror' | 'hollis' | 'quill' | 'fenn' | 'quarrel' | 'tale';
/** What a scene of the story may do. The game provides it, and the story stays plain text and choices. */
export interface Stage {
  has(flag: string): boolean;
  set(flag: string): void;
  say(who: Speaker, ...lines: string[]): Promise<void>;
  /** Resolves with the number of the answer. */
  ask(who: Speaker, text: string, ...answers: string[]): Promise<number>;
  /** Resolves with the quality from 0 to 1, or null when the player walked away. */
  play(task: QuestTaskId): Promise<number | null>;
  fight(foe: string): Promise<'calm' | 'rest' | 'left'>;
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
type Scene = (s: Stage) => Promise<void>;

export const OPENING: Scene = async (s) => {
  await s.say('tale', 'The world is one long song. For as long as anyone remembers, somebody has always been playing it.', 'Then, one by one, people stopped. Not because they hated music. Because they were afraid of being bad at it.', 'Where the playing stops, the colour goes too. They call it the Hush.');
  await s.say('kit', 'You are awake! I am Kit. I was a note once. You played me, by accident, when you dropped your toolbox on that piano.');
  const a = await s.ask('kit', 'You fix pianos, right? So you must play them wonderfully.', 'I only tune them. I never play.', 'I know one song. Half of it.', 'Are you a talking fox?');
  await s.say('kit', ['Never? Not even when nobody is listening? Well. I am nobody, and I am listening.', 'Half a song! That is the best kind. There is still something to look forward to.', 'I am an echo with a tail. Do not make it strange.'][a]!);
  await s.say('kit', 'The mill has gone quiet. Come, let us find Oma Brill. She is the one with the flour and the opinions.');
};

const FLOWER: Record<string, string> = { flower1: 'C, E and G. Three keys, and the whole square smells of spring.', flower2: 'It heard you. More than that, it understood you.', flower3: 'So quiet that only the flower noticed. And it was enough.', flower4: 'It breathed in when you did. I saw it.', flower5: 'You hummed back! It has been waiting for somebody to hum back.', flower6: 'It heard THAT. So did half the marsh. Good.', flower7: 'A left-handed flower! There are not many who bother to look for those.', flower8: 'High, low. It turned its head for each of them, did you see?', flower9: 'Two hands, one breath. Ilo. You just did the thing.' };
const flower = (id: 'flower1' | 'flower2' | 'flower3' | 'flower4' | 'flower5' | 'flower6' | 'flower7' | 'flower8' | 'flower9'): Scene => async (s) => {
  if (s.has(id)) return s.say('kit', 'Still open. Still showing off.');
  if ((await s.play(id)) === null) return;
  s.set(id);
  await s.say('kit', FLOWER[id]!);
  await s.give(6);
  const field = id > 'flower6' ? ['flower7', 'flower8', 'flower9'] : id > 'flower3' ? ['flower4', 'flower5', 'flower6'] : ['flower1', 'flower2', 'flower3'];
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

export const TALK: Record<string, Scene> = {
  flower1: flower('flower1'),
  flower2: flower('flower2'),
  flower3: flower('flower3'),
  flower4: flower('flower4'),
  flower5: flower('flower5'),
  flower6: flower('flower6'),
  flower7: flower('flower7'),
  flower8: flower('flower8'),
  flower9: flower('flower9'),
  tangle: foe('tangle', 'A Tangle. It wants to use both hands for everything, at the same time, in all directions. Give it a beat, and it can take turns.', 'Left, right, left, right. Listen to it giggle. It has discovered walking.'),
  sulk: foe('sulk', 'That is a Sulk. It is every left hand that was ever told to wait. It is not weak, Ilo. It is only never asked. Ask gently.', 'It is humming the low notes for you. It was good at them all along.'),
  skip: foe('skip', 'A Skipper, right across the road. It jumps over every hard bit, so the hard bits never get any easier. Take it all the way through something.', 'It would like to hear the page again. The same page! From the beginning!'),
  murmur: foe('murmur', 'A Murmur. It guesses what everybody thinks of you, and it always guesses wrong. It is between us and the water.', 'Did you hear? "That was nice." I wonder how many whispers were only that.'),
  bellow: foe('bellow', 'A Bellower. It has been shouting for so long that it forgot what it wanted to say. Do not shout back.', 'Such a tiny croak! That was in there the whole time.'),
  flit: foe('flit', 'A Flitter. It would love to be your friend, but there is a moth over there. And a leaf. Give it something to follow.', 'It is still sitting on your shoulder. Do not move. All right, move. It stays.'),
  dozer: foe('dozer', 'A Dozer. It is not mean, only very, very sleepy. You cannot hurt it. But you can wake it up.', 'You see? You never fight them. You just play until they remember.'),
  rush: foe('rush', 'A Rushling. It thinks faster is better. Do not run with it. Let it walk with you.', 'It is still ticking. But now it ticks in time.'),
  clench: foe('clench', 'That knot is a Clenchroot. It grew from every hand that ever held on too tight. Soft, Ilo. Soft.', 'The road is open. Shake out your hands. Go on, really do it.'),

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
      await s.say('tale', 'That night the mill turned until morning, and nobody asked it to stop.', 'Far to the north, over the marsh, a hundred lanterns went out one after another. Somebody there is playing so softly that it hurts.', 'End of chapter one.');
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
      if (a === 1) return s.say('barto', s.has('quarrel') ? 'Both bells, on the hour, one after the other! I can finally sell clocks here. Nobody believed them before.' : s.has('wood') ? 'I bought a left glove here. Only the left. The lady with the mallet says that is the one that matters.' : s.has('mirror') ? 'I sold a lantern to somebody who only wanted to look at it. Then they sat down and played for an hour. For everybody! For free! Terrible for business. Wonderful.' : s.has('marsh') ? 'That mirror out on the Still Water. I tried to buy it once. It told me other traders were better. Rude, and also true.' : s.has('awake') ? 'News? You are the news. I sold three songbooks this morning, and one was to me.' : s.has('mill') ? 'The mill turns, so people talk. They say the lights on the bridge went out. Bring soft hands.' : 'There is a flower by the edge of the square that never opens. C, E, G, the old folk say. Whatever that means.');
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
      const a = await s.ask('later', s.has('marsh') ? 'Mmm. North again, little tuner? I like the way the reeds tickle.' : 'I can smell the marsh from here. It smells of candles that went out. Shall I carry you?', 'Carry us to Lantern Marsh.', 'Not yet.');
      if (a === 1) return s.say('later', 'Then I will hum a little. Not tomorrow. Whenever you say.');
      const first = !s.has('marsh');
      s.set('marsh');
      await s.carry('marsh');
      if (!first) return;
      await s.say('tale', 'Chapter two. Lantern Marsh.');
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

  // ---- chapter two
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
      await s.say('tale', 'That night Wren played on the jetty, not softly and not loudly, but exactly as it was meant. People came with chairs.', 'Beyond the marsh, in a wood of old bells, two of them began to ring. Never together. Always one just after the other, as if they could not agree who should lead.', 'End of chapter two. Next: Belfry Wood.');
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
      await s.say('tale', 'Chapter three. Belfry Wood.');
      await s.say('kit', 'Bells, everywhere. And hardly one of them rings. Only those two, far off. First one, then the other. Do you hear it? They are not playing together. They are interrupting each other.', 'Somebody here must know why. Look, that one has a mallet.');
      return;
    }
    const a = await s.ask('kit', 'Tarn says the boat knows the way to Tidewake by itself. Shall we go home for a while? The Later can always bring us back.', 'Take us home.', 'Sit in the boat and rest.', 'Stay here.');
    if (a === 0) await s.carry('reach');
    if (a === 1) await s.rest();
  },

  mirror: async (s) => {
    if (s.has('mirror')) {
      const a = await s.ask('mirror', 'I have been practising. I can show one person now, and mean it. Would you like to see?', 'Show me my first day.', 'Good night, mirror.');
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

  // ---- chapter three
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
      await s.say('tale', 'That evening the whole wood rang, from the smallest bell to the greatest, and every one of them waited for the one before it.', 'Quill read the letter aloud, twice. Then everybody was quiet for a while, but it was the good kind of quiet.', 'Far away, between two white peaks, stood a bridge with no middle. On each side of it somebody was waiting, and neither of them had spoken for years.', 'End of chapter three. Next: Twin Peaks.');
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
    const a = await s.ask('kit', 'The boat is still here, on its ropes. Do not look down. Where shall we go?', 'To Lantern Marsh.', 'Home, to the village.', 'Sit in the boat and rest.', 'Stay here.');
    if (a === 0) await s.carry('marsh');
    if (a === 1) await s.carry('reach');
    if (a === 2) await s.rest();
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
  },
};
