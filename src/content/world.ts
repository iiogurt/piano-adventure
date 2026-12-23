import type { Foe } from '../core/battle';
import type { Poly, Pt } from '../core/nav';
import type { Rpg, SceneId } from '../core/rpg';
import type { CueId } from '../audio/score';

/** Positions are pixels in the painted scene, 2064 by 1168. A figure stands on its x, y. */
export interface Actor {
  id: string;
  name: string;
  sprite?: string;
  at: Pt;
  /** Where to stop when walking up to it. */
  stand?: Pt;
  verb: string;
  size?: number;
  reach?: number;
  float?: boolean;
  /** For things painted into the scene: the part that can be clicked, as x, y, width, height. */
  area?: [number, number, number, number];
  /** Starts by itself when touched. */
  bumps?: boolean;
  when?: (r: Rpg) => boolean;
}
export interface Exit { x: number; y: number; w: number; h: number; to: SceneId; at: Pt; label: string; needs?: string; blocked?: string }
export interface SceneDef {
  id: SceneId;
  name: string;
  art: string;
  cue: CueId;
  floor: Poly;
  blocks: Poly[];
  /** Painted things that hide a figure standing behind them. */
  fronts: { poly: Poly; base: number }[];
  /** Height of an adult at a given y. */
  tall: (y: number) => number;
  lights: Pt[];
  /** Open ground where encounters are staged. */
  arena: Pt;
  actors: Actor[];
  exits: Exit[];
}

const has = (f: string) => (r: Rpg) => !!r.flags[f];
const not = (f: string) => (r: Rpg) => !r.flags[f];

export const SCENES: Record<SceneId, SceneDef> = {
  village: {
    id: 'village', name: "Millwright's Reach", art: 'village', cue: 'village', arena: [1000, 700],
    floor: [[560, 735], [600, 690], [735, 660], [720, 575], [640, 520], [760, 455], [860, 430], [990, 400], [1010, 330], [1085, 345], [1085, 420], [1250, 510], [1420, 590], [1530, 560], [1650, 490], [1760, 460], [1900, 410], [2064, 350], [2064, 430], [1960, 455], [1880, 490], [1790, 530], [1740, 590], [1630, 650], [1450, 705], [1500, 765], [1620, 830], [1660, 890], [1560, 925], [1480, 965], [1400, 985], [1280, 975], [1130, 920], [1080, 870], [990, 850], [950, 885], [820, 865], [640, 880], [560, 870], [520, 800]],
    blocks: [[[1255, 850], [1262, 790], [1300, 755], [1420, 755], [1462, 800], [1462, 870], [1400, 912], [1290, 905]]],
    fronts: [{ poly: [[1266, 850], [1268, 795], [1300, 757], [1345, 740], [1345, 662], [1440, 662], [1445, 775], [1455, 850], [1400, 900], [1290, 895]], base: 850 }],
    tall: (y) => 158 + (y - 400) * 0.17,
    lights: [[925, 285], [1062, 68], [1412, 262], [1310, 228], [385, 768], [203, 655], [1363, 712], [1350, 1018], [1712, 852], [1810, 520], [1862, 375], [2022, 435], [590, 60], [322, 178]],
    actors: [
      { id: 'brill', name: 'Oma Brill', sprite: 'brill', at: [790, 520], verb: 'Talk' },
      { id: 'barto', name: 'Barto', sprite: 'barto', at: [1190, 520], stand: [1070, 560], verb: 'Trade', size: 1.06 },
      { id: 'pim', name: 'Pim', sprite: 'pim', at: [1130, 800], verb: 'Talk', size: 0.68 },
      { id: 'piano', name: 'Village piano', at: [440, 640], stand: [590, 740], verb: 'Play', reach: 190, area: [270, 500, 250, 270] },
      { id: 'bench', name: 'Bench by the well', at: [1580, 935], stand: [1540, 900], verb: 'Rest', reach: 130, area: [1470, 890, 220, 140] },
      { id: 'flower1', name: 'Silent flower', sprite: 'flower', at: [640, 840], verb: 'Play to it', when: not('flower1') },
      { id: 'flower1', name: 'Open flower', sprite: 'flowerOpen', at: [640, 840], verb: 'Smell', when: has('flower1') },
    ],
    exits: [{ x: 1945, y: 300, w: 130, h: 180, to: 'bridge', at: [150, 390], label: 'To the Sleeping Bridge', needs: 'mill', blocked: 'Oma Brill asked for help first. The mill is just over there.' }],
  },
  bridge: {
    id: 'bridge', name: 'The Sleeping Bridge', art: 'bridge', cue: 'bridge', arena: [1040, 745],
    floor: [[0, 325], [180, 322], [350, 360], [560, 405], [622, 440], [660, 465], [740, 475], [900, 480], [1000, 458], [1030, 490], [1010, 565], [960, 600], [1030, 655], [1160, 672], [1275, 645], [1300, 580], [1240, 510], [1225, 445], [1330, 420], [1440, 440], [1510, 510], [1490, 570], [1540, 635], [1700, 650], [1790, 685], [1900, 675], [2064, 690], [2064, 890], [1985, 900], [1890, 800], [1850, 765], [1720, 735], [1560, 730], [1450, 700], [1360, 750], [1260, 800], [1240, 880], [960, 880], [780, 845], [600, 795], [440, 705], [620, 625], [760, 600], [760, 562], [650, 540], [600, 500], [340, 485], [170, 450], [0, 408]],
    blocks: [],
    fronts: [
      { poly: [[1788, 610], [1835, 440], [1925, 440], [1880, 600], [1835, 770], [1778, 762]], base: 768 },
      { poly: [[588, 340], [640, 330], [656, 500], [606, 505]], base: 500 },
    ],
    tall: (y) => 128 + (y - 350) * 0.2,
    lights: [[488, 370], [1385, 745], [1378, 685], [1125, 480], [85, 272]],
    actors: [
      { id: 'senn', name: 'Senn', sprite: 'senn', at: [1000, 730], verb: 'Talk', size: 1.12 },
      { id: 'dozer', name: 'Dozer', sprite: 'dozer', at: [700, 690], verb: 'Face it', size: 0.72, float: true, bumps: true, reach: 105, when: not('dozer') },
      { id: 'rush', name: 'Rushling', sprite: 'rush', at: [1420, 500], verb: 'Face it', size: 0.62, reach: 100, when: not('rush') },
      { id: 'clench', name: 'Clenchroot', sprite: 'clench', at: [1650, 695], verb: 'Face it', size: 0.8, bumps: true, reach: 110, when: not('clench') },
      { id: 'flower2', name: 'Silent flower', sprite: 'flower', at: [330, 462], verb: 'Play to it', when: not('flower2') },
      { id: 'flower2', name: 'Open flower', sprite: 'flowerOpen', at: [330, 462], verb: 'Smell', when: has('flower2') },
    ],
    exits: [
      { x: 0, y: 300, w: 80, h: 160, to: 'village', at: [1880, 450], label: "To Millwright's Reach" },
      { x: 1980, y: 660, w: 90, h: 260, to: 'hollow', at: [160, 1085], label: 'To the Hollow Stage', needs: 'lanterns', blocked: 'The path is too dark to follow. Someone should wake the lanterns.' },
    ],
  },
  hollow: {
    id: 'hollow', name: 'The Hollow Stage', art: 'hollow', cue: 'hollow', arena: [1100, 900],
    floor: [[0, 1050], [240, 1010], [420, 930], [530, 890], [555, 760], [610, 650], [690, 580], [850, 570], [880, 640], [1040, 670], [1200, 745], [1270, 800], [1390, 830], [1560, 840], [1660, 880], [1840, 950], [1850, 990], [1660, 950], [1500, 1010], [1440, 1075], [1120, 1070], [1000, 1010], [850, 975], [700, 1010], [560, 1100], [440, 1150], [0, 1150]],
    blocks: [],
    fronts: [],
    tall: (y) => 146 + (y - 560) * 0.2,
    lights: [],
    actors: [
      { id: 'later', name: 'The Later', at: [1400, 560], stand: [1160, 780], verb: 'Wake it', reach: 330, area: [980, 110, 740, 480] },
      { id: 'flower3', name: 'Silent flower', sprite: 'flower', at: [720, 640], verb: 'Play to it', when: not('flower3') },
      { id: 'flower3', name: 'Open flower', sprite: 'flowerOpen', at: [720, 640], verb: 'Smell', when: has('flower3') },
    ],
    exits: [{ x: 0, y: 1000, w: 80, h: 170, to: 'bridge', at: [1910, 740], label: 'To the Sleeping Bridge' }],
  },
};

export const FOES: Record<string, Foe> = {
  dozer: {
    id: 'dozer', name: 'Dozer', says: 'Five more minutes...', unrest: 60, reward: 15, likes: 'melody', likesText: 'It has forgotten how a tune goes. Any melody wakes it.',
    calm: 'The little ghost blinks, stretches, and hums your tune all the way home.',
    intents: [
      { text: 'It is about to yawn. Yawns are catching.', hit: 'You yawn too. One courage slips away.', answer: 'steady', answered: 'Your beat is steadier than its yawn.' },
      { text: 'It looks at you with very sad eyes.', hit: 'Your shoulders sink a little.', answer: 'melody', answered: 'It forgets to be sad. It listens.' },
      { text: 'It curls up to sleep on your feet.', hit: 'So heavy. So warm.', answer: 'chord', answered: 'Three notes at once! It sits right up.' },
    ],
  },
  rush: {
    id: 'rush', name: 'Rushling', says: 'Faster! They are bored! Faster!', unrest: 75, reward: 25, likes: 'steady', likesText: 'Under the ticking there is a small, frightened heartbeat. An even beat calms it.',
    calm: 'The clock hands slow down. It tucks its head under a wing, and breathes with you.',
    intents: [
      { text: 'It is about to run circles around you.', hit: 'Everything spins. You lose a little courage.', answer: 'steady', answered: 'You keep your own tempo. It stumbles into step.' },
      { text: 'It ticks louder and louder.', hit: 'You can hardly hear yourself think.', answer: 'listen', answered: 'You listen past the noise. It goes quiet.' },
      { text: 'It pecks at your sleeve. Now! Now! Now!', hit: 'You rush, and trip over your own feet.', answer: 'breathe', answered: 'One long breath. There is no hurry.' },
    ],
  },
  clench: {
    id: 'clench', name: 'Clenchroot', says: 'Hold on tight. Tighter.', unrest: 80, reward: 25, likes: 'hush', likesText: 'It is holding on because it is afraid. A soft touch lets it let go.',
    calm: 'Root by root, it opens its hand. There is a flower in its palm. The road east is free.',
    intents: [
      { text: 'Its roots reach for your wrists.', hit: 'Your hands go stiff.', answer: 'hush', answered: 'Your hands stay light. There is nothing to grab.' },
      { text: 'It squeezes itself smaller and tighter.', hit: 'You hold your breath without noticing.', answer: 'breathe', answered: 'You breathe out, and so does the ground.' },
      { text: 'It pulls the stones together with a groan.', hit: 'The road shakes under you.', answer: 'chord', answered: 'Your chord is wider than its fist.' },
    ],
  },
  later: {
    id: 'later', name: 'The Later', says: 'Tomorrow. You will feel more like it tomorrow.', unrest: 150, reward: 60, likes: 'melody', likesText: 'Long ago somebody played it one whole song. It is still waiting for the ending.',
    calm: 'One amber eye opens. Then the other.',
    intents: [
      { text: 'It breathes out: "You are tired. Start fresh on Monday."', hit: 'Monday does sound nice. One courage drifts off.', answer: 'steady', answered: 'You are already playing. Monday can wait.' },
      { text: 'Grey mist rolls over the stage.', hit: 'You cannot see the keys for a moment.', answer: 'listen', answered: 'You do not need to see. You hear the way.' },
      { text: 'It mumbles: "It was not good enough anyway."', hit: 'That one stings.', answer: 'melody', answered: 'You play on. That is the whole answer.' },
      { text: 'Its great arm slides towards you, heavy as sleep.', hit: 'Your arms feel heavy too.', answer: 'breathe', answered: 'You breathe, and let the weight pass through.' },
    ],
  },
};

export interface Quest { title: string; text: string; done: boolean }
export function quests(r: Rpg): Quest[] {
  const f = r.flags;
  const main = !f.met ? 'Talk to Oma Brill, by the mill.'
    : !f.mill ? 'Sit down at the village piano and give the mill its beat.'
      : !f.lanterns ? 'Cross the Sleeping Bridge, east of the village. Find who keeps the lanterns.'
        : !f.clench ? 'Free the road to the east. Something is holding it shut.'
          : !f.awake ? 'Wake The Later on the Hollow Stage.'
            : !f.told ? 'Go home and tell Oma Brill.' : 'The mill turns. The isle is awake.';
  const list: Quest[] = [{ title: 'The mill that lost its beat', text: main, done: !!f.told }];
  if (f.birdAsked) list.push({ title: 'The bird that forgot', text: f.bird ? 'The wooden bird sings again.' : 'Help Pim find the song of the wooden bird, by ear.', done: !!f.bird });
  if (f.rushSeen) list.push({ title: 'In a hurry', text: f.rush ? 'The Rushling found its own tempo.' : 'Something is racing in circles behind the shrine on the bridge.', done: !!f.rush });
  const open = ['flower1', 'flower2', 'flower3'].filter((k) => f[k]).length;
  if (open) list.push({ title: 'Silent flowers', text: `${open} of 3 have opened. One grows in each place.`, done: open === 3 });
  return list;
}
/** How awake a place is, from 0 (grey) to 1. Colour comes back as you play. */
export function colour(scene: SceneId, r: Rpg): number {
  const f = r.flags;
  const on = (...keys: string[]) => keys.filter((k) => f[k]).length / keys.length;
  if (f.awake) return 1;
  if (scene === 'village') return 0.35 + 0.4 * on('mill') + 0.25 * on('bird', 'flower1');
  if (scene === 'bridge') return 0.25 + 0.45 * on('lanterns') + 0.3 * on('dozer', 'rush', 'clench', 'flower2');
  return 0.2 + 0.2 * on('flower3');
}
