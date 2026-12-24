import { describe, expect, it } from 'vitest';
import { LARK, larkAt, larkNext, met, PLACES } from '../src/content/lark';
import { LARK_BOOK, LARK_SONGS, SONGBOOK, type LarkSong } from '../src/content/tasks';
import { SCENES, quests } from '../src/content/world';
import { dice, larkCopies, larkPlays, larkScore, manner, mean, mine, plan, turnAt, wins } from '../src/core/rival';
import { COATS, newRpg } from '../src/core/rpg';
import { COAT_DYE } from '../src/ui/view';
import { judge, onsets, type Hit } from '../src/core/take';
import { DEFAULT_TOUCH } from '../src/core/touch';

const songs = PLACES.map((p) => LARK_SONGS[p]);
const long = (t: (typeof songs)[number]) => t.phrases.map((p) => onsets(p).at(-1)!);

describe('a duel', () => {
  it('begins with the player, swaps the roles, and lets the player play the whole song', () => {
    for (const t of songs) {
      const turns = plan(t.phrases, t.meter ?? 4);
      expect(turns[0]).toMatchObject({ who: 'you', kind: 'phrase', phrase: 0, from: 0 });
      for (const who of ['you', 'lark']) {
        const played = turns.filter((x) => x.who === who && x.kind === 'phrase').map((x) => x.phrase);
        expect(new Set(played).size, `${t.title}: ${who}`).toBe(t.phrases.length);
        if (who === 'you') expect(played.length).toBeGreaterThanOrEqual(4);
      }
      expect(turns.slice(-2).map((x) => [x.who, x.kind])).toEqual([['you', 'idea'], ['lark', 'copy']]);
      expect(turns.at(-3)!.who).toBe('lark');
      turns.forEach((x, i) => i && expect(x.from).toBe(turns[i - 1]!.from + turns[i - 1]!.beats));
      for (const x of turns) expect(x.beats % (t.meter ?? 4), t.title).toBe(0);
    }
  });
  it('gives a key to the turn it was meant for', () => {
    const turns = plan(LARK_SONGS.reeds.phrases, 4);
    expect(mine(turns, 0)).toBe(turns[0]);
    expect(mine(turns, 9)).toBeNull();
    expect(mine(turns, 15.7)).toBe(turns[2]); // a little early
    expect(turnAt(turns, 9999)).toBe(turns.length);
  });
  it('has a Lark who gets better every time, and can always be beaten', () => {
    const scores = [0, 1, 2, 3, 4, 5].map((n) => mean(songs.flatMap((t) => Array.from({ length: 40 }, (_, i) => {
      const random = dice(i * 31 + n * 97);
      const beat = 60000 / (t.bpm * 0.8);
      return mean(t.phrases.map((p) => larkScore(p, beat, larkPlays(p, beat, manner(n), random))));
    }))));
    scores.forEach((s, i) => i && expect(s).toBeGreaterThan(scores[i - 1]!));
    expect(scores[0]).toBeGreaterThan(0.45);
    expect(scores[0]).toBeLessThan(0.65);
    expect(scores[5]).toBeGreaterThan(0.72);
    expect(scores[5]).toBeLessThan(0.86);
  });
  it('is won by somebody who only just plays well enough', () => {
    const t = LARK_SONGS.camp;
    const beat = 60000 / 60;
    const you = mean(t.phrases.map((p) => {
      const at = onsets(p);
      const hits: Hit[] = p.map((s, i) => ({ ms: at[i]! * beat + (i % 2 ? 70 : -60), note: s.notes[0]!, velocity: 70, off: (at[i]! + s.beats * 0.9) * beat }));
      return judge(p, beat, hits, { anyOctave: false, touch: DEFAULT_TOUCH, pedals: null }).score;
    }));
    expect(you).toBeGreaterThan(0.75);
    expect(wins(0.7, 0.703)).toBe(true); // what looks like a tie goes to the player
    expect(wins(0.6, 0.7)).toBe(false);
  });
  it('gives back an idea with one odd note, and copes with silence', () => {
    const idea: Hit[] = [60, 62, 64, 67].map((note, i) => ({ ms: i * 500, note, velocity: 80, off: Infinity }));
    const back = larkCopies(idea, manner(0), dice(5));
    expect(back.filter((h, i) => h.note !== idea[i]!.note)).toHaveLength(1);
    expect(back.every((h, i) => h.ms <= idea[i]!.ms && Number.isFinite(h.off))).toBe(true);
    expect(larkCopies([], manner(3), dice(5))).toEqual([]);
  });
  it('is played with songs that fill their bars and stay in the songbook', () => {
    for (const [id, t] of Object.entries(LARK_SONGS)) {
      const book = SONGBOOK.find((s) => s.id === LARK_BOOK[id as LarkSong]);
      expect(book?.task.phrases, id).toEqual(t.phrases);
      if (t.chords) t.phrases.forEach((p, i) => expect(t.chords![i]!.split(' ').length * (t.meter ?? 4), `${id} ${i}`).toBe(onsets(p).at(-1)));
    }
    const c = SONGBOOK.find((s) => s.id === 'cucaracha')!.task;
    c.phrases.forEach((p, i) => expect(c.chords![i]!.split(' ').length * 4).toBe(onsets(p).at(-1)));
    expect(long(LARK_SONGS.camp)).toEqual([8, 8]);
  });
});

describe('Lark on the road', () => {
  it('waits in six places, and in the palace only after all of them', () => {
    const r = newRpg();
    expect(larkNext(r)).toBeUndefined();
    for (const f of ['buns', 'lanterns', 'hop', 'letter', 'gap', 'waves', 'line']) r.flags[f] = true;
    expect(larkAt('court')(r)).toBe(false);
    PLACES.forEach((p, i) => {
      expect(larkNext(r)).toBe(p);
      expect(quests(r).find((q) => q.title.startsWith('The fastest'))?.done).toBe(false);
      r.flags[`lark ${p}`] = true;
      expect(met(r.flags)).toBe(i + 1);
    });
    expect(larkAt('court')(r)).toBe(true);
    for (const id of Object.keys(LARK)) expect(Object.values(SCENES).filter((s) => s.actors.some((a) => a.id === id)), id).toHaveLength(1);
    // While Kit has no voice, she waits somewhere else.
    r.flags.hushed = true;
    expect(larkAt('span')(r)).toBe(false);
    r.flags.blank = true;
    expect(larkAt('span')(r)).toBe(true);
  });
});

it('has a colour for every coat', () => {
  for (const c of COATS) expect(COAT_DYE[c], c).toBeDefined();
});
