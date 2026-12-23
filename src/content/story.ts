import type { ItemId, Path } from '../core/rpg';
import type { QuestTaskId } from './tasks';

export type Speaker = 'kit' | 'ilo' | 'brill' | 'barto' | 'pim' | 'senn' | 'later' | 'tale';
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

const FLOWER: Record<string, string> = { flower1: 'C, E and G. Three keys, and the whole square smells of spring.', flower2: 'It heard you. More than that, it understood you.', flower3: 'So quiet that only the flower noticed. And it was enough.' };
const flower = (id: 'flower1' | 'flower2' | 'flower3'): Scene => async (s) => {
  if (s.has(id)) return s.say('kit', 'Still open. Still showing off.');
  if ((await s.play(id)) === null) return;
  s.set(id);
  await s.say('kit', FLOWER[id]!);
  await s.give(6);
  if (['flower1', 'flower2', 'flower3'].every((f) => s.has(f))) {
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
      await s.say('tale', 'That night the mill turned until morning, and nobody asked it to stop.', 'Far to the north, over the marsh, a hundred lanterns went out one after another. Somebody there is playing so softly that it hurts.', 'End of chapter one. Next: Lantern Marsh.');
      s.picture(null);
      await s.say('kit', 'We will go. But there is no rush. Stay a while. There is a piano, and there is an evening.');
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
    } else {
      const a = await s.ask('barto', 'Back again! Buying, or just warming your hands?', 'Show me what you have.', 'Heard any news?', 'Just looking.');
      if (a === 1) return s.say('barto', s.has('awake') ? 'News? You are the news. I sold three songbooks this morning, and one was to me.' : s.has('mill') ? 'The mill turns, so people talk. They say the lights on the bridge went out. Bring soft hands.' : 'There is a flower by the edge of the square that never opens. C, E, G, the old folk say. Whatever that means.');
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
};
