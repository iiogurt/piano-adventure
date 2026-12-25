import type { Foe } from '../core/battle';
import type { Poly, Pt } from '../core/nav';
import type { Stroller } from '../core/roam';
import type { Rpg, SceneId } from '../core/rpg';
import type { CueId } from '../audio/score';
import { LARK_PLACES, larkAt, larkNext, met, PLACES } from './lark';
import { countRibbons, TOP } from '../core/arcade';
import { joined, MUSICIANS } from './band';
import { calls, calmed, nextCall, RESCUE_IDS, rescued, RESCUES } from './rescues';

/** Positions are pixels in the painted scene, 2064 by 1168. A figure stands on its x, y. */
export interface Actor {
  id: string;
  name: string;
  sprite?: string;
  at: Pt;
  /** Where to stop when walking up to it. */
  stand?: Pt;
  verb: string;
  /** People stroll between these and their first place. */
  strolls?: Pt[];
  /** Set while they walk about. */
  walks?: Stroller;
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
export type Isle = 'valley' | 'reach' | 'marsh' | 'wood' | 'peaks' | 'tide' | 'palace';
export interface SceneDef {
  id: SceneId;
  name: string;
  isle: Isle;
  art: string;
  cue: CueId;
  floor: Poly;
  blocks: Poly[];
  /** Ground that opens later. */
  shut?: { until: string; poly: Poly };
  /** Water that moves again once a flag is set. */
  sea?: { after: string; poly: Poly };
  /** The same place in another light, once a flag is set. */
  later?: { after: string; art: string };
  /** Painted things that hide a figure standing behind them, traced closely, each in as many parts as it takes. */
  fronts: { polys: Poly[]; base: number }[];
  /** Height of an adult at a given y. */
  tall: (y: number) => number;
  lights: Pt[];
  /** Open ground where encounters are staged. */
  arena: Pt;
  actors: Actor[];
  /** Things that only stand there: picture, foot and height. */
  props?: { pic: string; at: Pt; h: number }[];
  exits: Exit[];
}

const has = (f: string) => (r: Rpg) => !!r.flags[f];
const not = (f: string) => (r: Rpg) => !r.flags[f];

/** Whoever has been up in the village may go anywhere in the valley. */
const free = (s: SceneDef, r: Rpg): boolean => s.isle === 'valley' && !!r.flags.stairs;
/** Whether the ground that opens later is open. */
export const opened = (s: SceneDef, r: Rpg): boolean => !s.shut || !!r.flags[s.shut.until] || free(s, r);
/** What is in the way right now. */
export const walls = (s: SceneDef, r: Rpg): Poly[] => (opened(s, r) ? s.blocks : [...s.blocks, s.shut!.poly]);
/** Whether a road is still closed. */
export const closed = (e: Exit, s: SceneDef, r: Rpg): boolean => !!e.needs && !r.flags[e.needs] && !free(s, r);

export const SCENES: Record<SceneId, SceneDef> = {
  meadow: {
    id: 'meadow', isle: 'valley', name: 'First Light Valley', art: 'meadow', cue: 'valley', arena: [1040, 680],
    floor: [[655, 545], [690, 490], [860, 465], [930, 455], [1010, 455], [1075, 480], [1090, 530], [1180, 580], [1270, 610], [1370, 650], [1500, 645], [1590, 600], [1690, 590], [1740, 545], [1850, 495], [1950, 445], [2064, 405], [2064, 495], [1980, 520], [1880, 555], [1770, 600], [1755, 680], [1690, 715], [1620, 740], [1570, 800], [1530, 880], [1500, 930], [1350, 920], [1300, 935], [1180, 900], [1060, 850], [920, 850], [850, 860], [800, 830], [760, 800], [660, 790], [600, 745], [470, 745], [440, 680], [470, 630], [540, 600], [600, 590]],
    blocks: [],
    fronts: [{ base: 655, polys: [[[1786, 648], [1790, 600], [1797, 550], [1806, 528], [1830, 522], [1850, 536], [1853, 590], [1852, 652], [1820, 660]]] }],
    tall: (y) => 146 + (y - 480) * 0.16,
    lights: [[680, 295], [938, 325], [1010, 222], [1066, 362], [1168, 354], [1270, 352], [1378, 340]],
    actors: [
      { id: 'odile', name: 'Odile', sprite: 'odile', at: [1180, 700], strolls: [[960, 590], [1330, 790], [980, 780]], verb: 'Talk', when: (r) => !r.flags.oops || !!r.flags.knack },
      { id: 'oldpiano', name: 'Old piano', at: [520, 460], stand: [650, 620], verb: 'Play', reach: 120, area: [410, 310, 240, 240] },
      { id: 'flower19', name: 'Silent flower', sprite: 'flower', at: [1420, 860], verb: 'Play to it', when: not('flower19') },
      { id: 'flower19', name: 'Open flower', sprite: 'flowerOpen', at: [1420, 860], verb: 'Smell', when: has('flower19') },
    ],
    exits: [{ x: 1960, y: 395, w: 110, h: 135, to: 'brook', at: [150, 810], label: 'To the Brook', needs: 'odile', blocked: 'Somebody by the cottage is waving at us. With a trowel. I think we should say good morning first.' }],
  },
  brook: {
    id: 'brook', isle: 'valley', name: 'The Brook of Lost Keys', art: 'brook', cue: 'valley', arena: [420, 790],
    floor: [[0, 765], [150, 745], [330, 712], [400, 690], [425, 640], [400, 600], [440, 560], [520, 520], [430, 495], [400, 470], [500, 455], [530, 405], [610, 405], [700, 425], [735, 455], [690, 500], [660, 560], [640, 610], [660, 655], [850, 605], [1100, 548], [1400, 482], [1500, 478], [1620, 502], [1750, 458], [1860, 400], [1830, 330], [1900, 290], [2064, 240], [2064, 305], [1945, 332], [1965, 390], [1905, 440], [1980, 485], [1890, 535], [1770, 580], [1790, 680], [1730, 715], [1680, 640], [1655, 562], [1480, 612], [1200, 682], [950, 742], [770, 778], [820, 850], [780, 915], [620, 940], [520, 890], [300, 860], [0, 880]],
    blocks: [],
    shut: { until: 'stones', poly: [[900, 480], [1040, 450], [1140, 860], [950, 880]] },
    later: { after: 'stones', art: 'brookset' },
    fronts: [],
    tall: (y) => 136 + (y - 400) * 0.1,
    lights: [],
    actors: [
      { id: 'moss', name: 'Moss', sprite: 'moss', at: [540, 750], strolls: [[380, 780], [600, 480], [460, 850]], verb: 'Talk', size: 1.12 },
      { id: 'slabs', name: 'The bridge', at: [830, 700], stand: [790, 700], verb: 'Look', reach: 80, area: [700, 580, 500, 200], when: not('stones') },
      { id: 'spinet', name: "Moss's piano", at: [480, 280], stand: [570, 440], verb: 'Play', reach: 90, area: [415, 210, 140, 130] },
      { id: 'oops', name: 'Oops', sprite: 'oops', at: [1760, 520], verb: 'Face it', size: 0.6, reach: 110, when: not('oops') },
      { id: 'flower20', name: 'Silent flower', sprite: 'flower', at: [710, 870], verb: 'Play to it', when: not('flower20') },
      { id: 'flower20', name: 'Open flower', sprite: 'flowerOpen', at: [710, 870], verb: 'Smell', when: has('flower20') },
    ],
    exits: [
      { x: 0, y: 740, w: 70, h: 160, to: 'meadow', at: [1890, 520], label: 'To the meadow' },
      { x: 1995, y: 220, w: 75, h: 100, to: 'camp', at: [150, 800], label: 'To the camp', needs: 'oops', blocked: 'There is a hedgehog on the path, Ilo. Rolled up. I do not like to step over anybody who is worrying.' },
    ],
  },
  camp: {
    id: 'camp', isle: 'valley', name: 'The Foot of the Stairs', art: 'camp', cue: 'valley', arena: [1060, 720],
    floor: [[0, 795], [150, 765], [350, 705], [430, 655], [480, 595], [600, 575], [700, 605], [800, 600], [900, 590], [985, 530], [970, 465], [1060, 440], [1130, 475], [1260, 490], [1400, 490], [1480, 520], [1530, 570], [1575, 570], [1600, 515], [1700, 405], [1850, 270], [1960, 165], [2064, 135], [2064, 330], [1960, 385], [1850, 485], [1765, 575], [1740, 640], [1765, 690], [1870, 735], [1850, 785], [1650, 780], [1580, 850], [1480, 900], [1300, 920], [1080, 905], [900, 880], [760, 880], [650, 850], [580, 825], [540, 790], [420, 775], [300, 800], [180, 850], [0, 865]],
    blocks: [],
    fronts: [],
    tall: (y) => 152 + (y - 450) * 0.13,
    lights: [[780, 475], [1558, 440], [1800, 560], [1132, 165], [1426, 270], [1548, 220]],
    actors: [
      { id: 'lark camp', name: 'Lark', sprite: 'lark', at: [620, 700], strolls: [[720, 780], [560, 660]], verb: 'Talk', size: 1, when: larkAt('camp') },
      { id: 'odile', name: 'Odile', sprite: 'odile', at: [980, 690], strolls: [[860, 660], [1120, 780], [1260, 650]], verb: 'Talk', when: (r) => !!r.flags.oops && !r.flags.knack },
      { id: 'wagon', name: 'Piano on wheels', at: [1230, 330], stand: [1170, 510], verb: 'Play', reach: 120, area: [1140, 210, 200, 240] },
      { id: 'fire', name: 'Campfire', at: [780, 480], stand: [770, 625], verb: 'Rest', reach: 90, area: [690, 400, 190, 130] },
      { id: 'knack', name: 'The Knack', sprite: 'knack', at: [1640, 640], verb: 'Face it', size: 0.95, reach: 130, when: not('knack') },
      { id: 'flower21', name: 'Silent flower', sprite: 'flower', at: [1000, 860], verb: 'Play to it', when: not('flower21') },
      { id: 'flower21', name: 'Open flower', sprite: 'flowerOpen', at: [1000, 860], verb: 'Smell', when: has('flower21') },
    ],
    exits: [
      { x: 0, y: 760, w: 70, h: 140, to: 'brook', at: [1900, 330], label: 'To the Brook' },
      { x: 1920, y: 120, w: 150, h: 140, to: 'village', at: [610, 800], label: "Up to Millwright's Reach", needs: 'knack', blocked: 'That bird has spread its tail over the whole staircase. It says these stairs are only for the talented.' },
    ],
  },
  village: {
    id: 'village', isle: 'reach', name: "Millwright's Reach", art: 'village', cue: 'village', arena: [1000, 700],
    floor: [[560, 735], [600, 690], [735, 660], [720, 575], [640, 520], [760, 455], [860, 430], [990, 400], [1010, 330], [1085, 345], [1085, 420], [1250, 510], [1420, 590], [1530, 560], [1650, 490], [1760, 460], [1900, 410], [2064, 350], [2064, 430], [1960, 455], [1880, 490], [1790, 530], [1740, 590], [1630, 650], [1450, 705], [1500, 765], [1620, 830], [1660, 890], [1560, 925], [1480, 965], [1400, 985], [1280, 975], [1130, 920], [1080, 870], [990, 850], [950, 885], [820, 865], [640, 880], [560, 902], [500, 928], [445, 918], [450, 862], [500, 832], [520, 800]],
    blocks: [[[1255, 850], [1262, 790], [1300, 755], [1420, 755], [1462, 800], [1462, 870], [1400, 912], [1290, 905]]],
    fronts: [{
      base: 850,
      polys: [
        [[1267, 795], [1268, 780], [1276, 770], [1290, 760], [1310, 748], [1330, 742], [1360, 741], [1385, 744], [1410, 750], [1425, 755], [1440, 764], [1452, 776], [1456, 790], [1458, 806], [1451, 823], [1449, 850], [1443, 868], [1428, 882], [1400, 892], [1360, 896], [1325, 893], [1300, 884], [1283, 868], [1272, 845], [1267, 822]],
        [[1421, 668], [1426, 666], [1437, 667], [1439, 675], [1437, 685], [1437, 725], [1436, 738], [1432, 745], [1432, 760], [1440, 768], [1420, 770], [1420, 700], [1422, 684]],
        [[1351, 667], [1355, 663], [1366, 661], [1369, 668], [1385, 670], [1397, 677], [1403, 681], [1422, 683], [1422, 688], [1404, 687], [1409, 697], [1422, 702], [1422, 710], [1412, 706], [1402, 697], [1393, 682], [1380, 678], [1368, 675], [1367, 690], [1370, 699], [1377, 704], [1375, 712], [1373, 728], [1361, 733], [1351, 727], [1352, 714], [1350, 705], [1356, 696], [1359, 690], [1360, 675], [1352, 673]],
      ],
    }],
    tall: (y) => 158 + (y - 400) * 0.17,
    lights: [[925, 285], [1062, 68], [1412, 262], [1310, 228], [385, 768], [203, 655], [1363, 712], [1350, 1018], [1712, 852], [1810, 520], [1862, 375], [2022, 435], [590, 60], [322, 178]],
    actors: [
      { id: 'brill', name: 'Oma Brill', sprite: 'brill', at: [790, 520], strolls: [[930, 480], [880, 640]], verb: 'Talk' },
      { id: 'barto', name: 'Barto', sprite: 'barto', at: [1190, 520], strolls: [[1075, 480], [1080, 620]], verb: 'Trade', size: 1.06 },
      { id: 'pim', name: 'Pim', sprite: 'pim', at: [1130, 800], strolls: [[960, 760], [1200, 690], [1000, 640], [1180, 880]], verb: 'Talk', size: 0.68 },
      { id: 'piano', name: 'Village piano', at: [440, 640], stand: [590, 740], verb: 'Play', reach: 190, area: [270, 500, 250, 270] },
      { id: 'bench', name: 'Bench by the well', at: [1580, 935], stand: [1540, 900], verb: 'Rest', reach: 130, area: [1470, 890, 220, 140] },
      { id: 'flower1', name: 'Silent flower', sprite: 'flower', at: [640, 840], verb: 'Play to it', when: not('flower1') },
      { id: 'flower1', name: 'Open flower', sprite: 'flowerOpen', at: [640, 840], verb: 'Smell', when: has('flower1') },
    ],
    exits: [
      { x: 435, y: 845, w: 65, h: 95, to: 'camp', at: [1430, 730], label: 'Down to First Light Valley' },
      { x: 1945, y: 300, w: 130, h: 180, to: 'bridge', at: [150, 390], label: 'To the Sleeping Bridge', needs: 'mill', blocked: 'Oma Brill asked for help first. The mill is just over there.' },
      { x: 990, y: 320, w: 110, h: 50, to: 'fair', at: [260, 1060], label: 'To the music fair', needs: 'mill', blocked: 'There is a meadow behind the mill, with stalls on it. All dark. I think they are waiting for the wheel to turn.' },
    ],
  },
  fair: {
    id: 'fair', isle: 'reach', name: 'The Music Fair', art: 'fair', cue: 'fair', arena: [1040, 660],
    floor: [[0, 1015], [180, 985], [330, 905], [470, 860], [500, 805], [640, 765], [740, 700], [765, 610], [720, 525], [740, 470], [850, 440], [880, 385], [960, 390], [1230, 398], [1370, 420], [1400, 520], [1480, 545], [1590, 550], [1575, 640], [1570, 710], [1600, 790], [1690, 840], [1620, 880], [1450, 880], [1300, 845], [1180, 840], [1000, 850], [860, 890], [740, 885], [690, 930], [600, 985], [470, 1030], [430, 1110], [400, 1150], [0, 1150]],
    blocks: [[[790, 395], [935, 385], [945, 425], [860, 462], [800, 440]]],
    props: [{ pic: 'rack', at: [862, 448], h: 126 }, { pic: 'house', at: [985, 878], h: 205 }],
    fronts: [],
    tall: (y) => 146 + (y - 400) * 0.17,
    lights: [[268, 278], [400, 242], [776, 138], [872, 122], [976, 84], [1384, 110], [1478, 150], [1561, 160], [1874, 268], [783, 230], [558, 308], [1040, 258], [1100, 278], [1213, 290], [1287, 283], [404, 530], [500, 522], [334, 566], [453, 566], [536, 586], [372, 592], [576, 558], [538, 540], [408, 616], [488, 618]],
    actors: [
      { id: 'lanternStall', name: 'Senn', sprite: 'senn', at: [830, 590], strolls: [[900, 680], [950, 610]], verb: 'Lantern Catch', size: 1.12, when: has('lanterns') },
      { id: 'lanternShut', name: 'Lantern pond', at: [430, 560], stand: [790, 610], verb: 'Look', reach: 130, area: [260, 480, 390, 200], when: not('lanterns') },
      { id: 'duelStall', name: 'Pim', sprite: 'pim', at: [1110, 440], strolls: [[1160, 490], [1220, 460]], verb: 'Echo Duel', size: 0.68, when: has('bird') },
      { id: 'duelShut', name: 'Puppet stage', at: [1140, 300], stand: [1110, 430], verb: 'Look', reach: 130, area: [1010, 40, 380, 330], when: not('bird') },
      { id: 'drumStall', name: 'Oma Brill', sprite: 'brill', at: [1410, 600], strolls: [[1330, 540], [1380, 690]], verb: 'Mill Drummer' },
      { id: 'rocketStall', name: 'Barto', sprite: 'barto', at: [985, 500], strolls: [[1010, 560]], verb: 'Firework Chords', size: 1.06, when: has('barto') },
      { id: 'rocketShut', name: 'Box of rockets', at: [860, 430], stand: [910, 490], verb: 'Look', reach: 110, area: [790, 310, 150, 130], when: not('barto') },
      { id: 'weatherStall', name: 'Odile', sprite: 'odile', at: [1090, 800], strolls: [[1180, 790], [1010, 800]], verb: 'The Weather House' },
      { id: 'bandstand', name: 'The stage', at: [1330, 330], stand: [1350, 430], verb: 'Play tonight', reach: 100, area: [1270, 210, 130, 170] },
      { id: 'prizes', name: 'Prize board', at: [1690, 720], stand: [1540, 770], verb: 'Prizes', reach: 130, area: [1590, 530, 210, 290] },
    ],
    exits: [{ x: 0, y: 1000, w: 90, h: 168, to: 'village', at: [1030, 430], label: "To Millwright's Reach" }],
  },
  bridge: {
    id: 'bridge', isle: 'reach', name: 'The Sleeping Bridge', art: 'bridge', cue: 'bridge', arena: [1040, 745],
    floor: [[0, 325], [180, 322], [350, 360], [560, 405], [622, 440], [660, 465], [740, 475], [900, 480], [1000, 458], [1030, 490], [1010, 565], [960, 600], [1030, 655], [1160, 672], [1275, 645], [1300, 580], [1240, 510], [1225, 445], [1330, 420], [1440, 440], [1510, 510], [1490, 570], [1540, 635], [1700, 650], [1790, 685], [1900, 675], [2064, 690], [2064, 890], [1985, 900], [1890, 800], [1850, 765], [1720, 735], [1560, 730], [1450, 700], [1360, 750], [1260, 800], [1240, 880], [960, 880], [780, 845], [600, 795], [440, 705], [620, 625], [760, 600], [760, 562], [650, 540], [600, 500], [340, 485], [170, 450], [0, 408]],
    blocks: [],
    fronts: [
      { base: 768, polys: [[[1833, 462], [1857, 440], [1858, 432], [1890, 434], [1918, 440], [1923, 452], [1918, 470], [1912, 500], [1903, 540], [1898, 570], [1890, 605], [1884, 625], [1866, 640], [1849, 640], [1841, 680], [1832, 720], [1822, 760], [1800, 768], [1780, 750], [1787, 690], [1795, 650], [1800, 600], [1800, 560], [1812, 530], [1822, 500], [1830, 480]]] },
      { base: 500, polys: [[[588, 292], [615, 250], [640, 238], [680, 236], [680, 285], [665, 295], [650, 315], [642, 340], [640, 360], [648, 366], [643, 380], [644, 410], [648, 450], [653, 500], [612, 500], [604, 470], [602, 410], [598, 378], [592, 350], [575, 335], [564, 316], [575, 300]]] },
      { base: 472, polys: [[[680, 236], [705, 240], [728, 258], [745, 275], [758, 278], [757, 300], [754, 320], [760, 335], [758, 380], [760, 420], [764, 446], [760, 460], [745, 474], [722, 468], [726, 440], [722, 380], [718, 350], [710, 330], [713, 310], [705, 295], [692, 288], [680, 285]]] },
    ],
    tall: (y) => 128 + (y - 350) * 0.2,
    lights: [[488, 370], [1385, 745], [1378, 685], [1125, 480], [85, 272]],
    actors: [
      { id: 'rescue bridge', name: 'Somebody is out there', at: [800, 765], verb: 'Help', reach: 95, when: calls('bridge') },
      { id: 'rescue bridge', name: 'A place to remember', at: [800, 765], verb: 'Remember', reach: 70, when: calmed('bridge') },
      { id: 'lark bridge', name: 'Lark', sprite: 'lark', at: [900, 520], strolls: [[960, 545], [830, 505]], verb: 'Talk', size: 1, when: larkAt('bridge') },
      { id: 'senn', name: 'Senn', sprite: 'senn', at: [1000, 730], strolls: [[880, 780], [1150, 750], [1050, 840]], verb: 'Talk', size: 1.12 },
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
    id: 'hollow', isle: 'reach', name: 'The Hollow Stage', art: 'hollow', cue: 'hollow', arena: [1100, 900],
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
  landing: {
    id: 'landing', isle: 'marsh', name: 'Lantern Marsh', art: 'landing', cue: 'marsh', arena: [1010, 700],
    floor: [[700, 405], [780, 372], [900, 366], [1000, 338], [1100, 350], [1200, 388], [1300, 422], [1450, 458], [1560, 502], [1650, 542], [1760, 566], [1850, 574], [2064, 622], [2064, 722], [1900, 688], [1720, 636], [1690, 640], [1676, 655], [1620, 655], [1560, 650], [1420, 665], [1330, 720], [1290, 790], [1235, 830], [1130, 880], [1060, 895], [960, 850], [850, 800], [735, 775], [700, 815], [600, 865], [560, 872], [430, 850], [510, 795], [590, 740], [600, 690], [500, 655], [430, 612], [505, 575], [530, 505], [620, 492], [690, 472]],
    blocks: [],
    fronts: [
      { base: 800, polys: [
        [[806, 693], [813, 693], [814, 720], [814, 770], [815, 796], [808, 796], [808, 740], [806, 710]],
        [[775, 707], [787, 709], [800, 702], [806, 699], [807, 706], [793, 712], [797, 718], [797, 740], [790, 752], [783, 755], [784, 798], [777, 798], [777, 756], [769, 742], [766, 722], [772, 716], [777, 714]],
      ] },
      { base: 652, polys: [[[1638, 556], [1650, 555], [1668, 556], [1672, 545], [1681, 544], [1680, 570], [1676, 600], [1672, 648], [1662, 648], [1667, 600], [1671, 562], [1647, 561], [1647, 571], [1657, 576], [1657, 600], [1650, 610], [1643, 616], [1638, 650], [1633, 650], [1638, 616], [1628, 605], [1629, 585], [1634, 574], [1641, 571], [1642, 561]]] },
      { base: 940, polys: [[[1226, 820], [1238, 815], [1240, 810], [1247, 812], [1246, 840], [1243, 880], [1240, 935], [1232, 935], [1235, 880], [1234, 845], [1215, 841], [1200, 848], [1208, 858], [1209, 875], [1205, 893], [1195, 901], [1192, 906], [1200, 935], [1185, 935], [1188, 908], [1172, 893], [1170, 870], [1174, 855], [1184, 849], [1200, 842], [1225, 830]]] },
    ],
    tall: (y) => 138 + (y - 380) * 0.14,
    lights: [[565, 332], [655, 420], [430, 525], [936, 284], [1279, 345], [1551, 425], [1790, 490], [1972, 522], [1642, 592], [783, 732], [406, 778], [535, 852], [1190, 875], [139, 940], [597, 205], [758, 153], [1453, 232], [255, 390], [440, 370], [650, 175]],
    actors: [
      { id: 'tarn', name: 'Tarn', sprite: 'tarn', at: [745, 600], strolls: [[900, 470], [620, 580], [880, 690]], verb: 'Talk', size: 1.08 },
      { id: 'tib', name: 'Tib', sprite: 'tib', at: [1010, 790], strolls: [[1180, 780], [900, 760], [1150, 650], [1040, 580]], verb: 'Talk', size: 0.72 },
      { id: 'barto', name: 'Barto', sprite: 'barto', at: [1180, 440], strolls: [[1370, 500], [1270, 580]], verb: 'Trade', size: 1.06 },
      { id: 'reedPiano', name: 'Piano under the reeds', at: [1470, 330], stand: [1400, 470], verb: 'Play', reach: 150, area: [1370, 210, 220, 180] },
      { id: 'boat', name: "Tarn's boat", at: [330, 960], stand: [500, 845], verb: 'Go home', reach: 110, area: [40, 850, 460, 270] },
      { id: 'flower4', name: 'Silent flower', sprite: 'flower', at: [830, 405], verb: 'Play to it', when: not('flower4') },
      { id: 'flower4', name: 'Open flower', sprite: 'flowerOpen', at: [830, 405], verb: 'Smell', when: has('flower4') },
    ],
    exits: [{ x: 1985, y: 600, w: 80, h: 140, to: 'reeds', at: [140, 610], label: 'To the Reed Walk', needs: 'oar', blocked: 'It is too dark out there without the lanterns. The person in the big hat seems to know the way.' }],
  },
  reeds: {
    id: 'reeds', isle: 'marsh', name: 'The Reed Walk', art: 'reeds', cue: 'marsh', arena: [1020, 760],
    floor: [[0, 585], [120, 566], [400, 552], [640, 562], [700, 522], [760, 488], [850, 450], [895, 436], [905, 385], [820, 362], [800, 335], [900, 322], [1000, 312], [1070, 312], [1075, 340], [1010, 368], [965, 385], [955, 432], [1130, 436], [1190, 424], [1250, 362], [1262, 300], [1220, 235], [1205, 208], [1265, 208], [1335, 262], [1362, 330], [1355, 420], [1315, 455], [1385, 560], [1425, 640], [1600, 655], [1750, 712], [1900, 775], [2064, 860], [2064, 1010], [1980, 945], [1850, 878], [1700, 800], [1560, 778], [1430, 762], [1395, 800], [1330, 845], [1250, 890], [1100, 920], [950, 922], [890, 902], [800, 875], [700, 795], [645, 730], [625, 650], [500, 632], [300, 640], [150, 655], [0, 665]],
    blocks: [],
    fronts: [
      { base: 902, polys: [[[862, 785], [873, 784], [875, 800], [878, 840], [881, 880], [884, 903], [878, 903], [873, 850], [868, 815], [845, 811], [842, 815], [855, 825], [859, 843], [853, 857], [842, 862], [828, 855], [822, 840], [824, 823], [834, 816], [834, 808], [848, 804], [864, 808]]] },
      { base: 796, polys: [[[1376, 684], [1390, 686], [1415, 680], [1419, 675], [1429, 675], [1427, 690], [1418, 725], [1408, 765], [1399, 797], [1393, 797], [1402, 760], [1410, 725], [1416, 688], [1394, 691], [1402, 702], [1403, 718], [1397, 730], [1388, 737], [1376, 735], [1366, 722], [1365, 710], [1370, 695], [1378, 691]]] },
    ],
    tall: (y) => 130 + (y - 300) * 0.13,
    lights: [[132, 474], [650, 484], [743, 428], [1146, 360], [1371, 178], [739, 227], [1471, 548], [1383, 712], [1971, 712], [841, 838]],
    actors: [
      { id: 'lark reeds', name: 'Lark', sprite: 'lark', at: [900, 640], strolls: [[1120, 560], [780, 560]], verb: 'Talk', size: 1, when: larkAt('reeds') },
      { id: 'wren', name: 'Wren', sprite: 'wren', at: [1268, 262], strolls: [[1310, 340], [1300, 430]], verb: 'Talk', size: 0.98 },
      { id: 'flit', name: 'Flitter', sprite: 'flit', at: [1000, 355], verb: 'Face it', size: 0.62, float: true, reach: 100, when: not('flit') },
      { id: 'bellow', name: 'Bellower', sprite: 'bellow', at: [1090, 850], verb: 'Face it', size: 0.8, reach: 110, when: not('bellow') },
      { id: 'murmur', name: 'Murmur', sprite: 'murmur', at: [1700, 762], verb: 'Face it', size: 0.86, float: true, bumps: true, reach: 115, when: not('murmur') },
      { id: 'flower5', name: 'Silent flower', sprite: 'flower', at: [760, 780], verb: 'Play to it', when: not('flower5') },
      { id: 'flower5', name: 'Open flower', sprite: 'flowerOpen', at: [760, 780], verb: 'Smell', when: has('flower5') },
    ],
    exits: [
      { x: 0, y: 550, w: 70, h: 130, to: 'landing', at: [1930, 650], label: 'To the landing' },
      { x: 1985, y: 810, w: 80, h: 210, to: 'mere', at: [130, 620], label: 'To the Still Water', needs: 'aloud', blocked: 'Wait. Somebody is playing on the jetty behind us, very softly. Let us go and listen first.' },
    ],
  },
  mere: {
    id: 'mere', isle: 'marsh', name: 'The Still Water', art: 'mere', cue: 'mere', arena: [1010, 990],
    floor: [[0, 550], [60, 545], [200, 600], [400, 690], [480, 738], [600, 745], [760, 755], [880, 755], [1000, 790], [1100, 820], [1250, 822], [1450, 842], [1600, 808], [1720, 768], [1800, 738], [1900, 738], [2000, 795], [2000, 880], [1940, 950], [1830, 1010], [1690, 1065], [1500, 1095], [1200, 1115], [950, 1115], [750, 1095], [650, 1050], [520, 1050], [410, 990], [310, 925], [280, 870], [345, 830], [330, 785], [200, 740], [100, 695], [0, 648]],
    blocks: [],
    fronts: [],
    tall: (y) => 146 + (y - 700) * 0.18,
    lights: [[1001, 610], [1064, 606], [972, 566], [1160, 548], [1325, 566], [1468, 643], [1590, 552], [1444, 540], [952, 545], [1512, 505]],
    actors: [
      { id: 'rescue mere', name: 'A light in the fog', at: [1010, 840], verb: 'Help', reach: 95, when: calls('mere') },
      { id: 'rescue mere', name: 'A place to remember', at: [1010, 840], verb: 'Remember', reach: 70, when: calmed('mere') },
      { id: 'mirror', name: 'The old mirror', at: [1250, 780], stand: [1230, 880], verb: 'Look into it', reach: 180, area: [1165, 575, 165, 220] },
      { id: 'flower6', name: 'Silent flower', sprite: 'flower', at: [1790, 860], verb: 'Play to it', when: not('flower6') },
      { id: 'flower6', name: 'Open flower', sprite: 'flowerOpen', at: [1790, 860], verb: 'Smell', when: has('flower6') },
    ],
    exits: [{ x: 0, y: 530, w: 70, h: 140, to: 'reeds', at: [1950, 870], label: 'To the Reed Walk' }],
  },
  grove: {
    id: 'grove', isle: 'wood', name: 'Belfry Wood', art: 'grove', cue: 'wood', arena: [1000, 640],
    floor: [[735, 500], [780, 420], [850, 392], [960, 388], [1010, 330], [1130, 325], [1145, 400], [1190, 455], [1240, 505], [1330, 535], [1520, 530], [1650, 515], [1760, 455], [1900, 408], [2064, 372], [2064, 442], [1960, 462], [1880, 500], [1790, 535], [1740, 580], [1600, 625], [1430, 645], [1415, 760], [1360, 775], [1230, 765], [850, 765], [790, 800], [722, 800], [712, 700], [660, 680], [540, 660], [550, 635], [690, 590]],
    blocks: [],
    fronts: [],
    tall: (y) => 130 + (y - 400) * 0.13,
    lights: [[770, 262], [385, 385], [492, 390], [552, 382], [822, 252], [1224, 258], [488, 698], [673, 780]],
    actors: [
      { id: 'hollis', name: 'Hollis', sprite: 'hollis', at: [880, 520], strolls: [[1000, 450], [800, 620]], verb: 'Talk', size: 1.12 },
      { id: 'fenn', name: 'Fenn', sprite: 'fenn', at: [820, 730], strolls: [[960, 720], [1000, 610]], verb: 'Talk', size: 0.84 },
      { id: 'barto', name: 'Barto', sprite: 'barto', at: [1200, 580], strolls: [[1300, 690], [1160, 710]], verb: 'Trade', size: 1.06 },
      { id: 'treePiano', name: 'Piano under the shingles', at: [1335, 380], stand: [1335, 550], verb: 'Play', reach: 135, area: [1240, 240, 210, 210] },
      { id: 'skiff', name: "Tarn's boat", at: [430, 1010], stand: [745, 775], verb: 'Go aboard', reach: 100, area: [280, 830, 340, 300] },
      { id: 'flower7', name: 'Silent flower', sprite: 'flower', at: [1600, 575], verb: 'Play to it', when: not('flower7') },
      { id: 'flower7', name: 'Open flower', sprite: 'flowerOpen', at: [1600, 575], verb: 'Smell', when: has('flower7') },
    ],
    exits: [{ x: 1985, y: 350, w: 80, h: 110, to: 'ropes', at: [150, 935], label: 'To the Fallen Bells', needs: 'lefty', blocked: 'Hollis says nobody walks among the bells without a left hand. Yours is still in your pocket.' }],
  },
  ropes: {
    id: 'ropes', isle: 'wood', name: 'The Fallen Bells', art: 'ropes', cue: 'wood', arena: [1090, 680],
    floor: [[0, 900], [200, 870], [310, 845], [420, 838], [505, 808], [610, 740], [720, 710], [805, 670], [800, 610], [840, 545], [895, 505], [935, 485], [895, 420], [845, 350], [770, 312], [700, 275], [720, 245], [850, 262], [905, 300], [945, 345], [990, 410], [1030, 470], [1200, 492], [1370, 520], [1440, 585], [1560, 588], [1700, 566], [1790, 522], [1860, 495], [1960, 452], [2020, 440], [2020, 510], [1930, 535], [1800, 552], [1740, 590], [1650, 625], [1530, 640], [1480, 680], [1430, 725], [1340, 755], [1230, 765], [1080, 768], [940, 772], [760, 772], [700, 785], [620, 845], [570, 880], [500, 905], [400, 945], [200, 990], [0, 1005]],
    blocks: [],
    fronts: [],
    tall: (y) => 114 + (y - 300) * 0.13,
    lights: [[738, 552], [1494, 482]],
    actors: [
      { id: 'lark ropes', name: 'Lark', sprite: 'lark', at: [660, 765], strolls: [[760, 740], [560, 820]], verb: 'Talk', size: 1, when: larkAt('ropes') },
      { id: 'quill', name: 'Quill', sprite: 'quill', at: [1090, 590], strolls: [[1240, 560], [960, 580], [1180, 660]], verb: 'Talk', size: 0.98 },
      { id: 'tangle', name: 'Tangle', sprite: 'tangle', at: [880, 720], verb: 'Face it', size: 0.66, float: true, reach: 100, when: not('tangle') },
      { id: 'sulk', name: 'Sulk', sprite: 'sulk', at: [1330, 700], verb: 'Face it', size: 0.74, reach: 105, when: not('sulk') },
      { id: 'skip', name: 'Skipper', sprite: 'skip', at: [1660, 592], verb: 'Face it', size: 0.62, bumps: true, reach: 105, when: not('skip') },
      { id: 'flower8', name: 'Silent flower', sprite: 'flower', at: [775, 285], verb: 'Play to it', when: not('flower8') },
      { id: 'flower8', name: 'Open flower', sprite: 'flowerOpen', at: [775, 285], verb: 'Smell', when: has('flower8') },
    ],
    exits: [
      { x: 0, y: 890, w: 70, h: 130, to: 'grove', at: [1910, 440], label: 'To the clearing' },
      { x: 1935, y: 430, w: 90, h: 110, to: 'crown', at: [150, 900], label: 'To the Two Bells', needs: 'letter', blocked: 'Quill still has a letter that nobody can read. I think we will want to know what it says before we go on.' },
    ],
  },
  crown: {
    id: 'crown', isle: 'wood', name: 'The Two Bells', art: 'crown', cue: 'crown', arena: [1080, 880],
    floor: [[0, 850], [110, 810], [330, 785], [400, 710], [560, 690], [680, 735], [760, 830], [900, 860], [960, 785], [1010, 740], [1190, 735], [1260, 760], [1420, 760], [1530, 715], [1470, 690], [1430, 640], [1500, 600], [1640, 600], [1730, 650], [1790, 700], [1780, 740], [1690, 760], [1630, 790], [1620, 865], [1500, 880], [1370, 880], [1310, 945], [1150, 965], [900, 955], [760, 940], [660, 905], [570, 870], [520, 830], [440, 850], [430, 915], [300, 965], [0, 1010]],
    blocks: [],
    fronts: [{ base: 935, polys: [[[463, 801], [480, 790], [479, 786], [483, 782], [487, 786], [486, 790], [505, 803], [501, 809], [500, 833], [520, 844], [521, 854], [518, 858], [518, 866], [500, 930], [480, 935], [455, 908], [455, 855], [450, 850], [450, 840], [468, 833], [468, 808]]] }],
    tall: (y) => 132 + (y - 600) * 0.14,
    lights: [[322, 655], [483, 822], [1423, 920], [1682, 808], [1594, 462], [1375, 640], [375, 735], [1545, 540]],
    actors: [
      { id: 'rescue crown', name: 'Something creaks', at: [1090, 900], verb: 'Help', reach: 95, when: calls('crown') },
      { id: 'rescue crown', name: 'A place to remember', at: [1090, 900], verb: 'Remember', reach: 70, when: calmed('crown') },
      { id: 'quarrel', name: 'The Quarrel', sprite: 'quarrel', at: [1130, 800], stand: [1080, 910], verb: 'Face it', size: 1.75, reach: 170, when: not('quarrel') },
      { id: 'bells', name: 'The two bells', at: [1000, 690], stand: [1080, 850], verb: 'Look up', reach: 170, area: [500, 60, 1000, 460], when: has('quarrel') },
      { id: 'flower9', name: 'Silent flower', sprite: 'flower', at: [1640, 670], verb: 'Play to it', when: not('flower9') },
      { id: 'flower9', name: 'Open flower', sprite: 'flowerOpen', at: [1640, 670], verb: 'Smell', when: has('flower9') },
    ],
    exits: [{ x: 0, y: 830, w: 70, h: 190, to: 'ropes', at: [1830, 525], label: 'To the Fallen Bells' }],
  },
  ledge: {
    id: 'ledge', isle: 'peaks', name: "Left's Ledge", art: 'ledge', cue: 'peaks', arena: [1040, 660],
    floor: [[543, 608], [652, 580], [760, 560], [847, 535], [912, 490], [978, 482], [1043, 472], [1141, 466], [1217, 484], [1347, 536], [1477, 580], [1575, 568], [1690, 578], [1570, 618], [1560, 700], [1608, 720], [1695, 785], [1792, 850], [1912, 905], [2020, 958], [2064, 967], [2064, 1075], [1955, 1090], [1792, 1040], [1650, 982], [1590, 930], [1445, 765], [1282, 717], [1130, 750], [978, 760], [826, 760], [739, 750], [695, 760], [652, 800], [608, 836], [543, 880], [434, 815], [543, 752], [578, 745], [568, 695], [521, 652]],
    blocks: [],
    fronts: [],
    tall: (y) => 124 + (y - 450) * 0.13,
    lights: [[812, 392], [1171, 310], [508, 368], [612, 405], [752, 408]],
    actors: [
      { id: 'lin', name: 'Left', sprite: 'lin', at: [980, 590], strolls: [[1120, 540], [840, 660]], verb: 'Talk', size: 1.1, when: not('blank') },
      { id: 'barto', name: 'Barto', sprite: 'barto', at: [1330, 640], strolls: [[1420, 690], [1210, 660]], verb: 'Trade', size: 1.06 },
      { id: 'ledgePiano', name: 'The piano with one long bench', at: [1370, 420], stand: [1300, 545], verb: 'Play', reach: 135, area: [1275, 280, 185, 195] },
      { id: 'gondola', name: "Tarn's boat", at: [270, 960], stand: [520, 815], verb: 'Go aboard', reach: 100, area: [120, 760, 320, 330] },
      { id: 'flower10', name: 'Silent flower', sprite: 'flower', at: [660, 640], verb: 'Play to it', when: not('flower10') },
      { id: 'flower10', name: 'Open flower', sprite: 'flowerOpen', at: [660, 640], verb: 'Smell', when: has('flower10') },
    ],
    exits: [{ x: 1994, y: 950, w: 70, h: 140, to: 'span', at: [420, 430], label: 'To the bridge', needs: 'samefingers', blocked: 'Left is still holding out a hand towards the piano. I think we should not leave a person standing like that.' }],
  },
  span: {
    id: 'span', isle: 'peaks', name: 'The Bridge Without a Middle', art: 'span', cue: 'peaks', arena: [760, 700],
    floor: [[0, 234], [109, 266], [250, 272], [358, 296], [456, 308], [521, 352], [608, 390], [695, 425], [782, 450], [869, 456], [978, 484], [1086, 474], [1195, 440], [1260, 408], [1336, 415], [1370, 424], [1506, 348], [1560, 337], [1700, 302], [1800, 287], [1900, 252], [2064, 215], [2064, 275], [1960, 292], [1900, 325], [1780, 385], [1690, 425], [1645, 424], [1500, 510], [1440, 505], [1370, 505], [1300, 498], [1228, 530], [1150, 560], [1130, 652], [1080, 717], [1050, 800], [1030, 847], [900, 856], [600, 856], [380, 852], [250, 860], [205, 830], [222, 760], [265, 700], [312, 625], [362, 570], [365, 521], [305, 445], [245, 378], [130, 330], [0, 315]],
    blocks: [],
    shut: { until: 'gap', poly: [[1372, 395], [1500, 325], [1665, 424], [1500, 535]] },
    fronts: [],
    tall: (y) => 120 + (y - 400) * 0.12,
    lights: [],
    actors: [
      { id: 'rescue span', name: 'Snow, and somebody in it', at: [1130, 600], verb: 'Help', reach: 95, when: calls('span') },
      { id: 'rescue span', name: 'A place to remember', at: [1130, 600], verb: 'Remember', reach: 70, when: calmed('span') },
      { id: 'lark span', name: 'Lark', sprite: 'lark', at: [700, 700], strolls: [[600, 640], [620, 780]], verb: 'Talk', size: 1, when: larkAt('span') },
      { id: 'nima', name: 'Nima', sprite: 'nima', at: [640, 520], strolls: [[820, 520], [500, 460], [720, 600]], verb: 'Talk', size: 0.82 },
      { id: 'wobble', name: 'Wobble', sprite: 'wobble', at: [1180, 492], verb: 'Face it', size: 0.8, bumps: true, reach: 105, when: not('wobble') },
      { id: 'glance', name: 'Glance', sprite: 'glance', at: [450, 690], verb: 'Face it', size: 0.66, reach: 105, when: not('glance') },
      { id: 'numb', name: 'Numbling', sprite: 'numb', at: [930, 760], verb: 'Face it', size: 0.68, reach: 105, when: not('numb') },
      { id: 'gap', name: 'Where the bridge stops', at: [1470, 440], stand: [1340, 465], verb: 'Look across', reach: 80, area: [1360, 330, 290, 220], when: not('gap') },
      { id: 'lin', name: 'Left', sprite: 'lin', at: [1130, 520], strolls: [[1010, 580], [900, 540]], verb: 'Talk', size: 1.1, when: has('blank') },
      { id: 'rin', name: 'Right', sprite: 'rin', at: [1250, 465], strolls: [[1090, 600], [980, 510]], verb: 'Talk', size: 1.02, when: has('blank') },
      { id: 'flower11', name: 'Silent flower', sprite: 'flower', at: [300, 790], verb: 'Play to it', when: not('flower11') },
      { id: 'flower11', name: 'Open flower', sprite: 'flowerOpen', at: [300, 790], verb: 'Smell', when: has('flower11') },
    ],
    exits: [
      { x: 0, y: 220, w: 120, h: 125, to: 'ledge', at: [1930, 1010], label: "To Left's house" },
      { x: 1990, y: 200, w: 74, h: 90, to: 'eyrie', at: [140, 950], label: "To Right's house", needs: 'gap', blocked: 'There is a hole in the way. A very deep one. I looked.' },
    ],
  },
  eyrie: {
    id: 'eyrie', isle: 'peaks', name: "Right's Eyrie", art: 'eyrie', cue: 'eyrie', arena: [1040, 740],
    floor: [[0, 900], [100, 892], [215, 852], [300, 805], [400, 768], [480, 748], [532, 728], [516, 690], [514, 650], [508, 605], [545, 580], [610, 566], [730, 550], [790, 525], [870, 486], [930, 470], [1040, 452], [1130, 444], [1195, 458], [1260, 482], [1395, 538], [1500, 552], [1530, 600], [1500, 640], [1440, 672], [1350, 695], [1240, 700], [1210, 780], [1190, 855], [900, 860], [850, 835], [715, 812], [665, 782], [590, 800], [520, 815], [430, 842], [345, 878], [285, 920], [200, 975], [150, 1010], [0, 1020]],
    blocks: [],
    fronts: [
      { base: 995, polys: [[[205, 880], [215, 870], [235, 858], [238, 848], [243, 858], [260, 870], [266, 880], [257, 890], [258, 908], [272, 916], [270, 935], [283, 1000], [240, 1012], [210, 990], [213, 932], [207, 918], [218, 908], [215, 890]]] },
      { base: 925, polys: [[[272, 905], [338, 862], [338, 884], [272, 928]], [[274, 935], [340, 893], [342, 910], [276, 955]], [[333, 850], [342, 842], [355, 848], [358, 918], [345, 921], [337, 905]]] },
      { base: 882, polys: [[[356, 848], [430, 810], [432, 832], [358, 872]], [[358, 880], [432, 842], [434, 860], [360, 897]], [[426, 800], [437, 794], [449, 800], [453, 862], [440, 869], [430, 860]]] },
      { base: 847, polys: [[[450, 800], [520, 782], [520, 802], [450, 822]], [[452, 830], [522, 812], [522, 828], [452, 845]], [[515, 775], [525, 768], [537, 774], [538, 836], [526, 839], [518, 830]]] },
      { base: 835, polys: [[[537, 782], [592, 775], [592, 790], [537, 800]], [[538, 806], [594, 800], [594, 814], [538, 822]], [[592, 724], [611, 713], [617, 703], [623, 712], [642, 724], [634, 735], [634, 754], [648, 760], [646, 772], [650, 820], [612, 832], [594, 815], [595, 772], [590, 758], [602, 750], [602, 733]]] },
    ],
    tall: (y) => 128 + (y - 600) * 0.13,
    lights: [[105, 782], [237, 897], [475, 645], [617, 742], [360, 312], [601, 360], [913, 265], [1227, 358], [1427, 428], [440, 330], [762, 295], [660, 95]],
    actors: [
      { id: 'rin', name: 'Right', sprite: 'rin', at: [760, 680], strolls: [[840, 580], [700, 610]], verb: 'Talk', size: 1.02, when: not('blank') },
      { id: 'blank', name: 'The Blank', sprite: 'blank', at: [1130, 620], stand: [1010, 730], verb: 'Face it', size: 1.7, reach: 160, when: not('blank') },
      { id: 'ram', name: 'The Blank', sprite: 'blank', at: [1130, 590], stand: [1010, 690], verb: 'Sit with it', size: 1.7, reach: 160, when: has('blank') },
      { id: 'chimes', name: 'Wind chimes', at: [1420, 400], stand: [1300, 525], verb: 'Listen', reach: 110, area: [1300, 60, 250, 370] },
      { id: 'flower12', name: 'Silent flower', sprite: 'flower', at: [1440, 610], verb: 'Play to it', when: not('flower12') },
      { id: 'flower12', name: 'Open flower', sprite: 'flowerOpen', at: [1440, 610], verb: 'Smell', when: has('flower12') },
    ],
    exits: [{ x: 0, y: 885, w: 70, h: 145, to: 'span', at: [1940, 270], label: 'To the bridge' }],
  },
  quay: {
    id: 'quay', isle: 'tide', name: 'The Harbour of Still Boats', art: 'quay', cue: 'tide', arena: [960, 640],
    floor: [[140, 700], [200, 600], [290, 550], [400, 600], [480, 606], [560, 588], [640, 540], [720, 510], [810, 462], [840, 410], [930, 380], [1010, 360], [1110, 395], [1210, 442], [1300, 486], [1400, 512], [1480, 480], [1530, 458], [1620, 470], [1690, 520], [1800, 600], [1890, 675], [1945, 742], [1840, 822], [1770, 765], [1690, 690], [1610, 628], [1530, 592], [1440, 620], [1340, 650], [1215, 636], [1185, 700], [1060, 762], [960, 810], [800, 806], [680, 806], [640, 868], [560, 838], [505, 792], [480, 700], [380, 690], [260, 716]],
    blocks: [],
    fronts: [{ base: 830, polys: [[[402, 645], [430, 645], [438, 840], [405, 840]], [[278, 712], [402, 662], [402, 690], [284, 734]]] }],
    tall: (y) => 122 + (y - 450) * 0.13,
    lights: [[148, 418], [748, 310], [1062, 70], [398, 210], [662, 170], [400, 395]],
    sea: { after: 'flawless', poly: [[790, 1050], [960, 930], [1190, 815], [1400, 712], [1500, 700], [1640, 790], [1790, 862], [1900, 790], [2064, 640], [2064, 1168], [0, 1168], [0, 960], [200, 900], [330, 1090], [620, 1010], [740, 1090]] },
    actors: [
      { id: 'rescue quay', name: 'A blue boat, far out', at: [980, 770], verb: 'Help', reach: 95, when: calls('quay') },
      { id: 'rescue quay', name: 'A place to remember', at: [980, 770], verb: 'Remember', reach: 70, when: calmed('quay') },
      { id: 'marlo', name: 'Marlo', sprite: 'marlo', at: [900, 610], strolls: [[1060, 540], [760, 700]], verb: 'Talk', size: 1.12 },
      { id: 'barto', name: 'Barto', sprite: 'barto', at: [1360, 580], strolls: [[1480, 540], [1230, 560]], verb: 'Trade', size: 1.06 },
      { id: 'quayPiano', name: 'The piano under the awning', at: [1470, 330], stand: [1420, 516], verb: 'Play', reach: 120, area: [1375, 215, 180, 180] },
      { id: 'tideBoat', name: "Tarn's boat", at: [350, 1000], stand: [530, 795], verb: 'Go aboard', reach: 100, area: [215, 880, 290, 215] },
      { id: 'flower13', name: 'Silent flower', sprite: 'flower', at: [560, 660], verb: 'Play to it', when: not('flower13') },
      { id: 'flower13', name: 'Open flower', sprite: 'flowerOpen', at: [560, 660], verb: 'Smell', when: has('flower13') },
    ],
    exits: [{ x: 1810, y: 680, w: 130, h: 130, to: 'flats', at: [500, 770], label: 'Down onto the glass', needs: 'chords', blocked: 'The harbour master is still standing there with three fingers in the air. Let us hear what they are for.' }],
  },
  flats: {
    id: 'flats', isle: 'tide', name: 'The Glass Flats', art: 'flats', cue: 'tide', arena: [980, 620],
    floor: [[205, 560], [325, 525], [410, 600], [495, 690], [545, 650], [570, 560], [620, 470], [560, 400], [500, 330], [600, 318], [700, 302], [900, 278], [980, 282], [1060, 298], [1200, 300], [1262, 338], [1290, 372], [1400, 390], [1500, 398], [1540, 460], [1500, 520], [1475, 610], [1540, 668], [1620, 672], [1690, 640], [1735, 594], [1810, 560], [1900, 590], [2000, 628], [2064, 652], [2064, 742], [1950, 690], [1850, 645], [1775, 625], [1745, 660], [1690, 700], [1645, 790], [1665, 880], [1640, 930], [1600, 990], [1480, 1060], [1370, 1075], [1230, 1040], [1090, 1030], [950, 1025], [840, 975], [720, 930], [560, 920], [420, 885], [310, 845], [345, 800], [395, 790], [360, 710], [290, 650]],
    blocks: [],
    shut: { until: 'waves', poly: [[1700, 500], [1840, 520], [1850, 700], [1735, 700], [1700, 640]] },
    fronts: [
      { base: 690, polys: [[[1828, 592], [1850, 592], [1853, 680], [1831, 680]]] },
      { base: 735, polys: [[[1932, 650], [1954, 650], [1957, 726], [1935, 726]]] },
      { base: 775, polys: [[[2017, 690], [2041, 690], [2044, 766], [2021, 766]]] },
      { base: 648, polys: [[[1718, 543], [1741, 541], [1744, 622], [1722, 624]]] },
    ],
    tall: (y) => 118 + (y - 450) * 0.1,
    lights: [],
    sea: { after: 'waves', poly: [[1705, 715], [1765, 655], [1850, 690], [1960, 745], [2064, 800], [2064, 850], [1905, 765], [1870, 830], [1740, 875], [1685, 870], [1665, 795]] },
    actors: [
      { id: 'lark flats', name: 'Lark', sprite: 'lark', at: [1000, 500], strolls: [[1150, 420], [900, 640]], verb: 'Talk', size: 1, when: larkAt('flats') },
      { id: 'nerea', name: 'Nerea', sprite: 'nerea', at: [760, 400], strolls: [[920, 380], [680, 520]], verb: 'Talk', size: 1.02 },
      { id: 'shell', name: 'A shell as big as a loaf', at: [655, 250], stand: [650, 330], verb: 'Hold it to your ear', reach: 85, area: [590, 205, 140, 70] },
      { id: 'brittle', name: 'Brittle', sprite: 'brittle', at: [760, 820], verb: 'Face it', size: 0.6, reach: 105, when: not('brittle') },
      { id: 'smudge', name: 'Smudge', sprite: 'smudge', at: [1200, 880], verb: 'Face it', size: 0.78, reach: 105, when: not('smudge') },
      { id: 'redo', name: 'Redo', sprite: 'redo', at: [1390, 690], verb: 'Face it', size: 0.7, reach: 110, when: not('redo') },
      { id: 'waves', name: 'The boat on dry glass', at: [1650, 520], stand: [1590, 720], verb: 'Climb aboard', reach: 95, area: [1515, 170, 360, 470], when: not('waves') },
      { id: 'sail', name: 'The boat, afloat', at: [1650, 520], stand: [1590, 720], verb: 'Climb aboard', reach: 95, area: [1515, 170, 360, 470], when: has('waves') },
      { id: 'flower14', name: 'Silent flower', sprite: 'flower', at: [1480, 950], verb: 'Play to it', when: not('flower14') },
      { id: 'flower14', name: 'Open flower', sprite: 'flowerOpen', at: [1480, 950], verb: 'Smell', when: has('flower14') },
    ],
    exits: [
      { x: 170, y: 510, w: 160, h: 90, to: 'quay', at: [1700, 600], label: 'Up to the harbour' },
      { x: 1994, y: 625, w: 70, h: 120, to: 'light', at: [440, 945], label: 'To the lighthouse', needs: 'waves', blocked: 'The jetty stops in the air. We need water under that boat.' },
    ],
  },
  light: {
    id: 'light', isle: 'tide', name: 'The Paper Lighthouse', art: 'light', cue: 'light', arena: [1060, 660],
    floor: [[235, 985], [480, 868], [540, 820], [610, 772], [630, 715], [700, 680], [740, 610], [800, 565], [880, 525], [960, 510], [1100, 510], [1300, 508], [1420, 512], [1470, 545], [1520, 600], [1490, 660], [1480, 705], [1560, 745], [1580, 790], [1500, 822], [1395, 790], [1300, 800], [1180, 788], [1050, 775], [950, 785], [880, 800], [790, 798], [715, 805], [660, 860], [605, 915], [530, 985], [385, 1065], [330, 1035]],
    blocks: [],
    fronts: [
      { base: 1105, polys: [[[360, 990], [386, 990], [389, 1108], [362, 1108]]] },
      { base: 1050, polys: [[[477, 938], [500, 938], [503, 1056], [480, 1056]]] },
      { base: 1000, polys: [[[589, 892], [611, 892], [613, 985], [591, 985]]] },
    ],
    tall: (y) => 122 + (y - 550) * 0.13,
    lights: [[314, 258], [488, 498], [878, 345], [1045, 345], [742, 390], [1734, 315]],
    sea: { after: 'flawless', poly: [[0, 700], [60, 830], [200, 900], [340, 1130], [560, 1060], [800, 1110], [1200, 1100], [1600, 1080], [1850, 950], [1950, 740], [2064, 700], [2064, 1168], [0, 1168]] },
    actors: [
      { id: 'perrin', name: 'Perrin', sprite: 'perrin', at: [900, 610], strolls: [[1020, 550], [800, 700]], verb: 'Talk', size: 0.98 },
      { id: 'holes', name: 'Torn pages on a line', at: [1400, 330], stand: [1400, 540], verb: 'Look at them', reach: 95, area: [1250, 220, 350, 240] },
      { id: 'flawless', name: 'The Flawless', sprite: 'flawless', at: [1290, 665], stand: [1130, 730], verb: 'Face it', size: 1.7, reach: 150, when: not('flawless') },
      { id: 'moth', name: 'The Flawless', sprite: 'flawless', at: [1310, 655], stand: [1130, 730], verb: 'Sit with it', size: 1.7, reach: 150, when: has('flawless') },
      { id: 'flower15', name: 'Silent flower', sprite: 'flower', at: [700, 755], verb: 'Play to it', when: not('flower15') },
      { id: 'flower15', name: 'Open flower', sprite: 'flowerOpen', at: [700, 755], verb: 'Smell', when: has('flower15') },
    ],
    exits: [{ x: 235, y: 930, w: 125, h: 130, to: 'flats', at: [1930, 645], label: 'Back across the water' }],
  },
  court: {
    id: 'court', isle: 'palace', name: 'The Court of Covered Pianos', art: 'court', cue: 'palace', arena: [1000, 640],
    floor: [[480, 800], [620, 880], [690, 870], [840, 930], [960, 880], [1020, 862], [1090, 840], [1190, 862], [1300, 890], [1440, 830], [1460, 790], [1570, 750], [1740, 690], [1830, 640], [1895, 600], [1860, 545], [1840, 480], [1720, 480], [1655, 530], [1570, 530], [1400, 500], [1300, 505], [1150, 440], [1090, 425], [1000, 400], [860, 395], [780, 405], [710, 435], [660, 475], [570, 500], [585, 595], [470, 690], [410, 710], [470, 765]],
    blocks: [],
    fronts: [],
    tall: (y) => 146 + (y - 550) * 0.13,
    lights: [[983, 157], [1314, 272]],
    actors: [
      { id: 'lark court', name: 'Lark', sprite: 'lark', at: [940, 660], strolls: [[840, 760], [1010, 580]], verb: 'Talk', size: 1, when: larkAt('court') },
      { id: 'maren', name: 'Maren', sprite: 'maren', at: [1290, 610], strolls: [[1150, 540], [1420, 660]], verb: 'Talk', size: 1.04 },
      { id: 'barto', name: 'Barto', sprite: 'barto', at: [800, 520], strolls: [[920, 480], [720, 580]], verb: 'Trade', size: 1.06 },
      { id: 'courtPiano', name: 'The piano without its sheet', at: [1500, 420], stand: [1470, 560], verb: 'Play', reach: 105, area: [1400, 290, 230, 220] },
      { id: 'palaceBoat', name: "Tarn's boat", at: [460, 990], stand: [545, 805], verb: 'Go aboard', reach: 100, area: [310, 870, 310, 240] },
      { id: 'ditto', name: 'Ditto', sprite: 'ditto', at: [1130, 780], verb: 'Face it', size: 0.72, reach: 110, when: not('ditto') },
      { id: 'flower16', name: 'Silent flower', sprite: 'flower', at: [650, 720], verb: 'Play to it', when: not('flower16') },
      { id: 'flower16', name: 'Open flower', sprite: 'flowerOpen', at: [650, 720], verb: 'Smell', when: has('flower16') },
    ],
    exits: [{ x: 1710, y: 465, w: 150, h: 85, to: 'garden', at: [330, 720], label: 'Into the winter garden', needs: 'line', blocked: 'The lady with the keys is shaking her head at us. Very quietly. Let us ask her first.' }],
  },
  garden: {
    id: 'garden', isle: 'palace', name: 'The Winter Garden', art: 'garden', cue: 'palace', arena: [980, 800],
    floor: [[110, 610], [200, 570], [300, 595], [400, 625], [520, 612], [640, 612], [780, 592], [900, 545], [960, 515], [1100, 515], [1190, 545], [1290, 592], [1400, 602], [1520, 600], [1560, 640], [1640, 672], [1695, 660], [1790, 598], [1900, 650], [1870, 720], [1850, 765], [1870, 800], [1950, 830], [1880, 880], [1830, 960], [1790, 1010], [1700, 1010], [1560, 1000], [1480, 1090], [900, 1120], [640, 1110], [560, 1040], [440, 980], [330, 920], [270, 850], [170, 800], [130, 720]],
    blocks: [],
    fronts: [],
    tall: (y) => 158 + (y - 700) * 0.12,
    lights: [],
    actors: [
      { id: 'juno', name: 'Juno', sprite: 'juno', at: [1080, 700], strolls: [[880, 790], [1260, 800]], verb: 'Talk' },
      { id: 'pond', name: 'The pond', at: [700, 500], stand: [760, 640], verb: 'Sit down by the water', reach: 110, area: [510, 390, 380, 200] },
      { id: 'wag', name: 'Wag', sprite: 'wag', at: [1600, 790], verb: 'Face it', size: 0.98, reach: 120, when: not('wag') },
      { id: 'flower17', name: 'Silent flower', sprite: 'flower', at: [500, 800], verb: 'Play to it', when: not('flower17') },
      { id: 'flower17', name: 'Open flower', sprite: 'flowerOpen', at: [500, 800], verb: 'Smell', when: has('flower17') },
    ],
    exits: [
      { x: 90, y: 560, w: 130, h: 90, to: 'court', at: [1650, 640], label: 'Back to the court' },
      { x: 1770, y: 585, w: 140, h: 75, to: 'hall', at: [440, 830], label: 'Into the great hall', needs: 'wag', blocked: 'The heron has not finished looking at us through those little glasses. It is writing something down.' },
    ],
  },
  hall: {
    id: 'hall', isle: 'palace', name: 'The Hall Where It Happened', art: 'hall', cue: 'hall', arena: [860, 860], later: { after: 'finale', art: 'hallopen' },
    floor: [[205, 800], [300, 748], [430, 712], [590, 652], [680, 600], [820, 515], [950, 470], [1000, 450], [1010, 495], [1055, 560], [1175, 628], [1205, 592], [1080, 538], [1095, 498], [1275, 492], [1290, 572], [1410, 584], [1570, 538], [1730, 594], [1685, 680], [1620, 692], [1440, 652], [1440, 700], [1560, 745], [1640, 765], [1790, 760], [1870, 710], [1960, 708], [2030, 780], [1960, 860], [1850, 1060], [1780, 1150], [810, 1150], [490, 1040], [390, 960], [235, 885]],
    blocks: [],
    fronts: [],
    tall: (y) => 176 + (y - 650) * 0.13,
    lights: [[1355, 400], [450, 565], [1025, 285], [1800, 480], [370, 505], [615, 400]],
    actors: [
      { id: 'rescue hall', name: 'The lights', at: [700, 720], verb: 'Help', reach: 95, when: calls('hall') },
      { id: 'rescue hall', name: 'A place to remember', at: [700, 720], verb: 'Remember', reach: 70, when: calmed('hall') },
      { id: 'vesper', name: 'Vesper', sprite: 'vesper', at: [1240, 560], stand: [1330, 625], verb: 'Talk', reach: 135, when: not('finale') },
      { id: 'vesper', name: 'Vesper', sprite: 'vesper', at: [1180, 720], strolls: [[960, 680], [1330, 800]], verb: 'Talk', when: has('finale') },
      { id: 'grand', name: 'The concert grand', at: [1460, 470], stand: [1440, 610], verb: 'Play', reach: 90, area: [1330, 340, 260, 230], when: has('finale') },
      { id: 'hem', name: 'Hem', sprite: 'hem', at: [1130, 830], verb: 'Face it', size: 0.66, reach: 110, when: not('hem') },
      { id: 'flower18', name: 'Silent flower', sprite: 'flower', at: [620, 860], verb: 'Play to it', when: not('flower18') },
      { id: 'flower18', name: 'Open flower', sprite: 'flowerOpen', at: [620, 860], verb: 'Smell', when: has('flower18') },
    ],
    exits: [{ x: 190, y: 735, w: 100, h: 90, to: 'garden', at: [1500, 720], label: 'Back to the garden' }],
  },
};
/** Where Kit carries you when it was enough for one go. */
export const HOME: Record<Isle, { scene: SceneId; at: Pt; name: string }> = {
  valley: { scene: 'meadow', at: [700, 640], name: 'the old piano' },
  reach: { scene: 'village', at: [1540, 900], name: 'the well' },
  marsh: { scene: 'landing', at: [880, 620], name: 'the landing' },
  wood: { scene: 'grove', at: [900, 700], name: 'the clearing' },
  peaks: { scene: 'ledge', at: [900, 640], name: "Left's ledge" },
  tide: { scene: 'quay', at: [700, 640], name: 'the harbour' },
  palace: { scene: 'court', at: [700, 800], name: 'the court of the palace' },
};

export const FOES: Record<string, Foe> = {
  oops: {
    id: 'oops', name: 'Oops', says: 'What if I press the wrong one?', unrest: 45, reward: 12, likes: 'melody', likesText: 'It has never heard a wrong note turn into the next right one. Any little tune will show it.',
    calm: 'It uncurls, puts one paw on a key of its own back, and hits exactly the wrong one. Nothing happens. It does it again, for fun.',
    intents: [
      { text: 'It curls up tight. "Do not look. I might do it wrong."', hit: 'You begin to wonder about your own fingers.', answer: 'melody', answered: 'You simply play. One ear comes out.' },
      { text: 'It trembles, and all its keys rattle.', hit: 'The rattle goes right through your hands.', answer: 'steady', answered: 'Your even beat holds the rattling still.' },
      { text: 'It holds its breath, just in case.', hit: 'You hold yours, too.', answer: 'breathe', answered: 'You breathe out. After a while, so does it.' },
    ],
  },
  knack: {
    id: 'knack', name: 'The Knack', says: 'You either have it, or you do not.', unrest: 66, reward: 30, likes: 'melody', likesText: 'All those medals, and not one of them is for practising. It has never heard anybody learn a song from the beginning.',
    calm: 'The great tail folds up. "You could not do that this morning," it says. "I was watching."',
    phases: [{ at: 0.5, beat: 'soft', turn: 'It spreads its tail over the whole staircase. "A line or two, anybody can do that. But a SONG?"', intent: { text: 'It waits for one whole song, and it is quite sure that there will be none.', hit: '"I thought so," it says, and polishes a medal.', answer: 'melody', answered: 'It forgets to look bored.' } }],
    intents: [
      { text: 'It says: "The gifted ones never had to practise."', hit: 'You look at your hands. They look like hands.', answer: 'melody', answered: 'You practise right in front of it. It cannot look away.' },
      { text: 'It rattles its medals to put you off.', hit: 'You lose count.', answer: 'steady', answered: 'You count on. The medals begin to swing in time.' },
      { text: 'It turns its back on you, very slowly.', hit: 'It is hard to play to a back.', answer: 'hush', answered: 'You play so softly that it has to turn round to hear.' },
    ],
  },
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
    phases: [
      { at: 0.67, guard: 'steady', beat: 'lofi', turn: 'It pulls the mist over its head, like a blanket. Your notes sink into it.', intent: { text: 'The mist is thick and soft. Only an even beat could get through.', hit: 'The mist swallows most of it.', answer: 'steady', answered: 'Beat by beat the mist tears open. There it is!' } },
      { at: 0.34, beat: 'pop', turn: 'It lifts its head. "I know this song. How did it end?"', intent: { text: 'It is awake enough to listen. It is waiting for the whole song, up to the ending.', hit: '"That is not the song," it mumbles, and its eye begins to close.', answer: 'melody', answered: 'It hums along.' } },
    ],
    intents: [
      { text: 'It breathes out: "You are tired. Start fresh on Monday."', hit: 'Monday does sound nice. One courage drifts off.', answer: 'steady', answered: 'You are already playing. Monday can wait.' },
      { text: 'Grey mist rolls over the stage.', hit: 'You cannot see the keys for a moment.', answer: 'listen', answered: 'You do not need to see. You hear the way.' },
      { text: 'It mumbles: "It was not good enough anyway."', hit: 'That one stings.', answer: 'melody', answered: 'You play on. That is the whole answer.' },
      { text: 'Its great arm slides towards you, heavy as sleep.', hit: 'Your arms feel heavy too.', answer: 'breathe', answered: 'You breathe, and let the weight pass through.' },
    ],
  },
  murmur: {
    id: 'murmur', name: 'Murmur', says: 'They can hear you. They can all hear you.', unrest: 80, reward: 25, likes: 'listen', likesText: 'All those whispers are guesses. It has never once listened to what people really say.',
    calm: 'The whispers stop, one by one. The last of them says: "That was nice." Then it blushes.',
    intents: [
      { text: 'It whispers: "What will they think?"', hit: 'You think about what they think. You miss a breath.', answer: 'melody', answered: 'You play. They will have to think about that.' },
      { text: 'It wraps itself around your ears.', hit: 'Everything sounds like laughing.', answer: 'listen', answered: 'You listen closely. Nobody is laughing at all.' },
      { text: 'It whispers behind its hand, and looks away.', hit: 'You shrink a little.', answer: 'chord', answered: 'You take up all the space of three notes.' },
    ],
  },
  bellow: {
    id: 'bellow', name: 'Bellower', says: 'LOUDER! I CAN NOT HEAR MYSELF!', unrest: 85, reward: 25, likes: 'hush', likesText: 'It shouts because nobody ever leaned in to listen. Something soft would make it curious.',
    calm: 'It closes its mouth. A very small croak comes out of the horn, perfectly in tune.',
    intents: [
      { text: 'It takes an enormous breath.', hit: 'BWAAAARP. Your hair stands up.', answer: 'hush', answered: 'You play so softly that it has to hold its breath to hear.' },
      { text: 'It stamps its foot, never twice at the same speed.', hit: 'The planks jump, and so do you.', answer: 'steady', answered: 'It cannot help it. It stamps along with you.' },
      { text: 'It drums on its belly to drown you out.', hit: 'You press harder and harder. Your hands get tired.', answer: 'breathe', answered: 'You do not shout back. You let one note ring.' },
    ],
  },
  flit: {
    id: 'flit', name: 'Flitter', says: 'Ooh, a light! Ooh, another one! What were we doing?', unrest: 75, reward: 25, likes: 'steady', likesText: 'It wants to follow something. Anything. Give it one beat to hold on to.',
    calm: 'It lands on your shoulder and looks at one thing, for a whole minute.',
    intents: [
      { text: 'It has seen something shiny. You look too.', hit: 'What was the next note again?', answer: 'steady', answered: 'You keep counting. The shiny thing can wait.' },
      { text: 'It says: "Try a different song! And another one!"', hit: 'You start three songs and finish none.', answer: 'melody', answered: 'One phrase, from its beginning to its end.' },
      { text: 'It buzzes in circles around your head.', hit: 'You lose the thread.', answer: 'listen', answered: 'You close your eyes and follow only one sound.' },
    ],
  },
  mirror: {
    id: 'mirror', name: 'The Mirror', says: 'Others are so much better.', unrest: 160, reward: 70, likes: 'melody', likesText: 'It only knows how to show others. Nobody ever stayed long enough to show it a song of their own.',
    calm: 'The silver face stops frowning. It is only your own.',
    phases: [
      { at: 0.67, guard: 'listen', beat: 'lofi', turn: 'The glass turns to silver, and your own notes come back at you.', intent: { text: 'It throws back everything it is shown. It cannot throw back somebody who listens.', hit: 'Most of it bounces off the glass.', answer: 'listen', answered: 'You listen, and answer. The glass has nothing to copy, and goes clear.' } },
      { at: 0.34, beat: 'pop', turn: 'The silver runs down like rain. Behind it stands somebody with your coat on.', intent: { text: 'It waits. It would like to hear all of it, both the loud and the quiet part.', hit: 'It starts to look for somebody better.', answer: 'melody', answered: 'It keeps looking at you.' } },
    ],
    intents: [
      { text: 'It says: "A child of six plays this. With one hand."', hit: 'You look at your own hands. They look slow.', answer: 'melody', answered: 'Then you and the child both know a lovely song.' },
      { text: 'It copies you, half a beat too early.', hit: 'You hurry to keep up with yourself.', answer: 'steady', answered: 'You keep your own time. The mirror has to wait.' },
      { text: 'It shows you Vesper, playing without one mistake.', hit: 'It is beautiful, and it hurts.', answer: 'hush', answered: 'You answer softly. The picture ripples and is gone.' },
      { text: 'It shows you nothing at all.', hit: 'For a moment you are not sure you are there.', answer: 'chord', answered: 'You are here. All three notes of you.' },
    ],
  },
  tangle: {
    id: 'tangle', name: 'Tangle', says: 'This hand! No, that hand! No, the OTHER that hand!', unrest: 85, reward: 28, likes: 'steady', likesText: 'It pulls both ropes at once. If somebody counted, it could pull them in turn.',
    calm: 'One mitten lets go. Then the other takes hold. Left, right, left, right. It starts to giggle.',
    intents: [
      { text: 'It throws you a rope end. Two. Seven.', hit: 'You catch the wrong one with the wrong hand.', answer: 'steady', answered: 'One at a time, in your own time. The ropes fall into line.' },
      { text: 'It ties your sleeves together.', hit: 'Now both hands want to go the same way.', answer: 'breathe', answered: 'You breathe out, and the knot slips open by itself.' },
      { text: 'It asks: "Which one is left? Quick!"', hit: 'You have to think about it. Everybody does.', answer: 'melody', answered: 'You play it instead. Your hands knew all along.' },
    ],
  },
  sulk: {
    id: 'sulk', name: 'Sulk', says: 'Nobody ever picks me. It is always the other one.', unrest: 90, reward: 28, likes: 'hush', likesText: 'It is strong, and it was told so often to be quiet that it stopped. A gentle voice might reach it.',
    calm: 'It lifts its nose from its paws. The cracked bell hums, very low, and warm as bread.',
    intents: [
      { text: 'It turns its back to you. The bell scrapes.', hit: 'You feel a little unwanted yourself.', answer: 'hush', answered: 'You play so gently that one ear turns round.' },
      { text: 'It mutters: "I am slow. I am clumsy. Ask the other one."', hit: 'Your left hand believes it, for a moment.', answer: 'melody', answered: 'You play on with exactly the hand you have.' },
      { text: 'It thumps the ground with one heavy paw.', hit: 'Everything low in you shakes.', answer: 'chord', answered: 'Three notes land just beside the thump. It sounds like a song.' },
    ],
  },
  skip: {
    id: 'skip', name: 'Skipper', says: 'This bit is boring. Skip it! Next! Next!', unrest: 90, reward: 28, likes: 'melody', likesText: 'It is made of all the pages somebody skipped. It has never heard one of them to the end.',
    calm: 'It sits down in the middle of a page, and stays there. It wants to know how it goes on.',
    intents: [
      { text: 'It is about to hop over the hard part.', hit: 'You hop too. The hard part is still there when you land.', answer: 'melody', answered: 'You go through it, note by note. It was only four notes long.' },
      { text: 'It tears off a corner and eats it.', hit: 'Was there not a rest just there?', answer: 'steady', answered: 'You count the missing beat out loud. It spits the corner out.' },
      { text: 'It thumps its foot. Next! Next! Next!', hit: 'You start the ending before the middle is over.', answer: 'listen', answered: 'You listen to this note. Not to the next one.' },
    ],
  },
  quarrel: {
    id: 'quarrel', name: 'The Quarrel', says: 'Both hands at once! Perfectly! Now! / You cannot even do one!', unrest: 170, reward: 80, likes: 'melody', likesText: 'Two heads, and one song between them. Neither has ever waited for the other to finish.',
    calm: 'One head sings. The other waits, and then sings it back.',
    phases: [
      { at: 0.67, rule: 'left', beat: 'swing', turn: 'The bright head snatches the high bell rope. "Mine!" Now only your left hand has a rope.' },
      { at: 0.34, beat: 'rock', turn: 'Both heads drop their ropes, and look at each other. "You start," says one. "No, you."', intent: { text: 'Neither dares to begin. They need to hear the whole song, one hand after the other.', hit: 'They look away from each other again.', answer: 'melody', answered: 'One head nods. Then the other.' } },
    ],
    intents: [
      { text: 'The bright head cries: "Everything! Together! Straight away!"', hit: 'It is far too much at once. You lose the thread.', answer: 'melody', answered: 'One hand. Then the other. That is how it always begins.' },
      { text: 'The dark head grumbles: "Too fast. Wrong hand. I would start again."', hit: 'You start again. And again.', answer: 'steady', answered: 'You carry on, evenly, and the grumbling has to keep up.' },
      { text: 'Both heads shout at the same time.', hit: 'You hear neither of them, and not yourself either.', answer: 'listen', answered: 'You listen to one of them, all the way through. The other falls silent.' },
      { text: 'The great wings open, and every bell on them rings.', hit: 'Your shoulders jump up to your ears.', answer: 'breathe', answered: 'You let your shoulders fall. The bells swing out.' },
    ],
  },
  wobble: {
    id: 'wobble', name: 'Wobble', says: 'Oh no. Oh no no no. One of us is going to fall.', unrest: 90, reward: 32, likes: 'steady', likesText: 'It is perfectly well balanced. It only forgets that, whenever nobody counts.',
    calm: 'The stones settle, one on top of the other. It lifts one foot. Then it remembers it has none, and laughs.',
    intents: [
      { text: 'It leans to the left. Too far to the left.', hit: 'You lean along, without wanting to.', answer: 'steady', answered: 'One, two, three, four. The stones find their middle.' },
      { text: 'It reaches out with both arms and grabs yours.', hit: 'Now two of you are wobbling.', answer: 'chord', answered: 'Three notes, side by side. That is something to stand on.' },
      { text: 'It holds its breath, so that nothing moves.', hit: 'Your shoulders go hard as rock.', answer: 'breathe', answered: 'You breathe out. So does every single stone.' },
    ],
  },
  glance: {
    id: 'glance', name: 'Glance', says: 'Where are my feet? There. And now? Still there. And now?', unrest: 90, reward: 32, likes: 'listen', likesText: 'It never looks up from its own hooves. If it listened, it would hear that they are doing very well.',
    calm: 'It looks up. There are mountains! They must have been there all this time.',
    intents: [
      { text: 'It stares at your hands. You stare too.', hit: 'You looked down, and lost your place on the page.', answer: 'melody', answered: 'You keep your eyes on the page. Your fingers know the way.' },
      { text: 'It checks every step twice before it takes it.', hit: 'The tune falls apart into single notes.', answer: 'steady', answered: 'You keep walking. A small mistake is no reason to stop.' },
      { text: 'It asks: "Are you sure that is the right key?"', hit: 'You were sure. A moment ago.', answer: 'listen', answered: 'You do not look. You listen. Yes, that is the one.' },
    ],
  },
  numb: {
    id: 'numb', name: 'Numbling', says: 'C-c-cannot feel my f-f-fingers.', unrest: 95, reward: 32, likes: 'hush', likesText: 'Cold hands go stiff, and stiff hands hit too hard. Something slow and soft would warm it.',
    calm: 'It opens its hands and closes them again. A drop falls from its nose. "W-warm," it says.',
    intents: [
      { text: 'It takes your hands into its cold ones.', hit: 'Your fingers feel like ten small icicles.', answer: 'hush', answered: 'You play softly and slowly, until the feeling comes back.' },
      { text: 'It shivers so hard that the snow jumps.', hit: 'You shiver along. Every note comes twice.', answer: 'chord', answered: 'One warm chord, all at once, like a blanket.' },
      { text: 'It pulls its scarf up, and stops moving at all.', hit: 'You nearly stop, too.', answer: 'breathe', answered: 'You breathe into your hands. Then into the snow.' },
    ],
  },
  brittle: {
    id: 'brittle', name: 'Brittle', says: 'Not so loud. Not so near. Not so anything!', unrest: 95, reward: 36, likes: 'hush', likesText: 'It has one small crack, and spends the whole day hiding it. Something gentle would show it that nothing breaks.',
    calm: 'It turns the cup around, so that you can see the crack. "It is where the tea comes out," it says. "I like it, actually."',
    intents: [
      { text: 'It tiptoes around you with its claws pressed together.', hit: 'You hardly dare to touch the keys.', answer: 'hush', answered: 'Soft is not the same as afraid. It hears the difference.' },
      { text: 'It shows you its crack, and hides it again.', hit: 'You start counting your own cracks.', answer: 'chord', answered: 'Three notes, close together. That is how a cup holds.' },
      { text: 'It holds its breath, in case breathing is too much.', hit: 'You hold yours. Your hands go stiff.', answer: 'breathe', answered: 'You breathe out. The cup steams a little.' },
    ],
  },
  smudge: {
    id: 'smudge', name: 'Smudge', says: 'everythingrunsintoeverything', unrest: 95, reward: 36, likes: 'chord', likesText: 'Somebody pressed the pedal long ago, and never let it up. A clear chord with a fresh pedal would help it see its own arms.',
    calm: 'The ink clears. It counts its arms. Nine! It had been guessing at six.',
    intents: [
      { text: 'It melts all your notes into one grey cloud.', hit: 'You cannot tell the old sound from the new one.', answer: 'chord', answered: 'New chord, new pedal. The water is clear again.' },
      { text: 'It hums something. Or several things.', hit: 'You nod politely. You heard nothing.', answer: 'listen', answered: 'You wait for one single note inside the fog, and find it.' },
      { text: 'It wraps one long soft arm around the beat.', hit: 'One, two, thrfffour.', answer: 'steady', answered: 'You put the beats down one by one, like stepping stones.' },
    ],
  },
  redo: {
    id: 'redo', name: 'Redo', says: 'No. From the beginning. No. From the beginning.', unrest: 110, reward: 38, likes: 'steady', likesText: 'It has started the same walk nine hundred times, and never once seen the end of it. If the beat simply went on, so would it.',
    calm: 'It makes a mistake, and keeps going. It is so surprised that it goes all the way to the end. "So THAT is what is there," it says.',
    intents: [
      { text: 'It crawls back to where it started.', hit: 'You go back too. The first bar is getting very good. The rest is not.', answer: 'steady', answered: 'You simply go on. It turns its head, and follows.' },
      { text: 'It asks: "Was that one clean? Really clean?"', hit: 'You think about the last note, and miss the next.', answer: 'melody', answered: 'You are already playing the next line. That one is over.' },
      { text: 'It pulls itself into its shell, to begin the day again.', hit: 'You would like to do that too.', answer: 'breathe', answered: 'You breathe once. The day carries on, and it is not such a bad one.' },
    ],
  },
  flawless: {
    id: 'flawless', name: 'The Flawless', says: 'Start again. From the beginning. This time, without the mistake.', unrest: 190, reward: 100, likes: 'melody', likesText: 'It tears a page for every wrong note. It has never stayed to hear how the song ends.',
    calm: 'It waits for you to stop. You do not stop. And so, for the first time in its life, it hears an ending.',
    phases: [
      { at: 0.67, guard: 'chord', beat: 'waltz', turn: 'It folds itself up, wing over wing, until there is no way in.', intent: { text: 'A hundred sharp paper edges. One thin note slips off. Several together could hold.', hit: 'Most of it slides off the paper.', answer: 'chord', answered: 'Three notes at once! The paper opens like a door.' } },
      { at: 0.34, beat: 'waltz', turn: 'Its wings are full of holes. It has torn up everything except the ending.', intent: { text: 'It waits for you to stop at a hole. Play the whole song, and do not stop.', hit: '"From the beginning," it whispers.', answer: 'melody', answered: 'It turns the page instead of tearing it.' } },
    ],
    intents: [
      { text: 'It tears a hole in the page you are reading.', hit: 'You stop at the edge of it, and wait for permission.', answer: 'melody', answered: 'You count through the hole and come out on the other side.' },
      { text: 'It holds up your last mistake, very politely.', hit: 'You look at it. You look at it for a long time.', answer: 'breathe', answered: 'Yes, that was one. You breathe out, and give it back.' },
      { text: 'It asks for silence until you are ready.', hit: 'You wait to be ready. It is taking a while.', answer: 'steady', answered: 'You start before you are ready. That is how anybody ever started.' },
      { text: 'It folds its wings over the last bar. "Not good enough to finish."', hit: 'You leave the ending out. It feels like a stair that is not there.', answer: 'chord', answered: 'You put one full chord at the end. Finished. Not perfect. Finished.' },
    ],
  },
  blank: {
    id: 'blank', name: 'The Blank', says: '                    ...what comes next?', unrest: 180, reward: 90, likes: 'melody', likesText: 'It eats the note you are thinking about. It cannot eat what your hands know by themselves.',
    calm: 'The white sinks out of the air, as snow. Behind it everything is still there.',
    phases: [
      { at: 0.67, rule: 'memory', beat: 'lofi', turn: 'It breathes on the page. The notes turn to snow, and fall off.' },
      { at: 0.34, beat: 'march', turn: 'The snow stops in the air. "I remember..." it says. "There was a middle, too."', intent: { text: 'It is holding its breath. It wants the whole song, with its middle.', hit: 'A few flakes begin to fall again.', answer: 'melody', answered: 'The snow hangs still, and listens.' } },
    ],
    intents: [
      { text: 'Everything goes white. The keys, the page, your name.', hit: 'You had it. You had it just now.', answer: 'melody', answered: 'You do not think of the next note. Your hands simply play it.' },
      { text: 'It asks: "What if you forget, in front of everybody?"', hit: 'You imagine it. In great detail.', answer: 'breathe', answered: 'Then there would be a small silence. You try one out. It is quite nice.' },
      { text: 'It lowers its head. The beat vanishes under the snow.', hit: 'Where was the one?', answer: 'steady', answered: 'You start counting again. Anywhere. That is always allowed.' },
      { text: 'It wipes out the middle of the song.', hit: 'You stand before the hole and look down.', answer: 'chord', answered: 'You lay one chord across it, and walk on.' },
    ],
  },
  ditto: {
    id: 'ditto', name: 'Ditto', says: 'What shall I sound like? Like you? I can do you.', unrest: 100, reward: 38, likes: 'listen', likesText: 'It can copy anybody in the world. Nobody has ever listened long enough to hear what it sounds like itself.',
    calm: 'It opens its mouth to copy you, and something else comes out. A small, crooked, entirely new sound. It looks behind itself to see who that was.',
    intents: [
      { text: 'It lifts its paw exactly when you lift your hand.', hit: 'You watch yourself being watched, and lose the thread.', answer: 'steady', answered: 'You keep your own time. It stumbles, and taps along.' },
      { text: 'It plays your last tune back at you, without one hair out of place.', hit: 'It was better than yours. It was also yours.', answer: 'listen', answered: 'You listen, and answer. Now it is a conversation.' },
      { text: 'It goes completely smooth and shows you your own face.', hit: 'You try to look like a pianist.', answer: 'breathe', answered: 'You breathe on it. The picture mists over, and somebody draws a smile in it.' },
    ],
  },
  wag: {
    id: 'wag', name: 'Wag', says: 'Hm. Hm! I see. And you intend to do this in public?', unrest: 120, reward: 42, likes: 'melody', likesText: 'It has written about ten thousand concerts. It has not simply heard one since it bought the pencil.',
    calm: 'It lowers the glasses. Then it lowers the pencil. "Would you mind," it asks, "if I just sat down?"',
    intents: [
      { text: 'It raises the opera glasses and finds your left hand.', hit: 'Your left hand has never felt so looked at.', answer: 'chord', answered: 'You give the left hand something good to hold. Let it look.' },
      { text: 'It underlines something. Twice.', hit: 'You would very much like to know what.', answer: 'melody', answered: 'You are in the next line already. The pencil cannot keep up.' },
      { text: 'It clears its throat, so that everyone may hear it.', hit: 'You shrink a little.', answer: 'hush', answered: 'You play so softly that it has to stop rustling to hear you.' },
      { text: 'It quotes somebody famous. At length.', hit: 'You nod. You have stopped playing.', answer: 'steady', answered: 'The beat goes on under the quotation, and is much more interesting.' },
    ],
  },
  hem: {
    id: 'hem', name: 'Hem', says: 'Whatifeverybodylooks. Whatifnobodylooks.', unrest: 110, reward: 42, likes: 'hush', likesText: 'It used to be the curtain of this hall. It has only ever wanted to keep people safe behind it.',
    calm: 'Its knees stop shaking. "I will hold you until it begins," it says. "And then I will open. That is what a curtain is for."',
    intents: [
      { text: 'Its knees shake so much that the whole floor hums.', hit: 'Now your knees are doing it too.', answer: 'breathe', answered: 'You breathe out, longer than in. The floor goes quiet.' },
      { text: 'It pulls its wings over its eyes, and over yours.', hit: 'You cannot find middle C. It was there this morning.', answer: 'hush', answered: 'You play the smallest thing you know. There it is. There is middle C.' },
      { text: 'It counts the empty chairs. There are so many.', hit: 'You start counting too.', answer: 'steady', answered: 'You count to four instead, and then again to four.' },
    ],
  },
};

export const LETTER = ['To whoever is still playing:', 'I stopped because of one wrong note. Everyone heard it. By now, I think, nobody remembers it but me.', 'Do not come looking. And if you must, bring both hands. One to ask, and one to answer.'];

/** Won at the three stalls of the fair, up to nine. */
export const ribbons = (r: Rpg): number => countRibbons((f) => !!r.flags[f]);
export interface Quest { title: string; text: string; done: boolean }
export function quests(r: Rpg): Quest[] {
  const f = r.flags;
  const count = (...keys: string[]) => keys.filter((k) => f[k]).length;
  const main = !f.met ? 'Talk to Oma Brill, by the mill.'
    : !f.mill ? 'Sit down at the village piano and give the mill its beat.'
      : !f.lanterns ? 'Cross the Sleeping Bridge, east of the village. Find who keeps the lanterns.'
        : !f.clench ? 'Free the road to the east. Something is holding it shut.'
          : !f.awake ? 'Wake The Later on the Hollow Stage.'
            : !f.told ? 'Go home and tell Oma Brill.' : 'The mill turns. The isle is awake.';
  const valley: Quest = {
    title: 'The first note', done: !!f.knack,
    text: !f.odile ? 'Say good morning to the woman by the cottage.'
      : !f.stones ? 'Follow the path east to the brook. Somebody there is muttering at a bridge.'
        : !f.fingers && !f.oops ? 'Talk to Moss once more. He has five stones left over.'
          : !f.oops ? 'Cross the bridge. Something small is worrying on the path.'
            : !f.buns ? 'Go on to the camp, and play your first song on the piano on wheels.'
              : !f.knack ? 'Face the proud bird at the foot of the stairs.' : 'You played one key, and then a whole song. The valley is awake.',
  };
  const list: Quest[] = f.born && !f.met && !f.toMill ? [valley] : [{ title: 'The mill that lost its beat', text: main, done: !!f.told }];
  if (list[0] !== valley && (f.odile || f.stairs && f['seen camp'])) list.push(valley);
  const dawn = count('flower19', 'flower20', 'flower21');
  if (dawn) list.push({ title: 'Flowers of the valley', text: `${dawn} of 3 have opened. One grows in each place.`, done: dawn === 3 });
  if (f.birdAsked) list.push({ title: 'The bird that forgot', text: f.bird ? 'The wooden bird sings again.' : 'Help Pim find the song of the wooden bird, by ear.', done: !!f.bird });
  if (f.mill) {
    const n = ribbons(r);
    list.push({ title: 'The music fair', done: n === TOP, text: !f['seen fair'] ? 'Lanterns are lit on the meadow behind the mill. The path runs between the mill and the stall in the village.' : n === TOP ? 'All fifteen ribbons are yours.' : `${n} of ${TOP} ribbons. Every stall has three, and the board has prizes for 3, 6 and 9.` });
  }
  const people = joined(f).length;
  if (people) list.push({
    title: 'A band of your own', done: people === MUSICIANS.length && !!r.items.camptown,
    text: `${people} of ${MUSICIANS.length} friends play along. Choose who in the menu, under Band.${r.items.camptown ? '' : f['seen fair'] ? ' The stage at the fair is free tonight.' : ''}`,
  });
  const next = larkNext(r);
  if (f.larkSeen || next) list.push({
    title: 'The fastest hands on the isles', done: !!f.lark,
    text: f.lark ? 'You played together, and you stopped at the same time.'
      : met(f) === PLACES.length ? (f.line ? 'Lark is in the court of covered pianos. She does not want a duel this time.' : 'You traded lines six times. Lark is on her way to the palace.')
        : !next ? `${met(f)} of 6 duels. Lark has run ahead. You will meet her further down the road.`
          : `${f.larkSeen ? `${met(f)} of 6 duels. Lark waits` : 'Somebody is playing very, very fast'} ${LARK_PLACES[next].where}.`,
  });
  const call = nextCall(r);
  if (call || rescued(f)) list.push({
    title: 'Somebody out there', done: rescued(f) === RESCUE_IDS.length,
    text: call ? `${rescued(f)} of ${RESCUE_IDS.length} brought home. Somebody needs a song you know, ${RESCUES[call].where}.` : rescued(f) === RESCUE_IDS.length ? 'Six people got home on your music.' : `${rescued(f)} of ${RESCUE_IDS.length} brought home. For now everybody is safe.`,
  });
  if (f.rushSeen) list.push({ title: 'In a hurry', text: f.rush ? 'The Rushling found its own tempo.' : 'Something is racing in circles behind the shrine on the bridge.', done: !!f.rush });
  if (f.told) list.unshift({
    title: 'The lights that were afraid', done: !!f.toldMarsh,
    text: !f.marsh ? 'The Later knows the way north. It is resting on the Hollow Stage, beyond the bridge.'
      : !f.oar ? 'Talk to Tarn, who keeps the ferry and the lanterns.'
        : !f.aloud ? 'Follow the Reed Walk to the east. Somebody there is playing very softly.'
          : !f.mirror ? 'Go to the Still Water, past the reeds, and look into the old mirror.'
            : !f.toldMarsh ? 'Go back to the landing and tell Tarn.' : 'The lanterns burn on every post. The marsh is awake.',
  });
  if (f.toldMarsh) list.unshift({
    title: 'The bells that would not agree', done: !!f.toldWood,
    text: !f.wood ? "Two bells are ringing in a wood beyond the marsh. Tarn's boat, at the landing, can take us."
      : !f.lefty ? 'Talk to Hollis, who keeps the bells of the wood.'
        : !f.letter ? 'Go east to the Fallen Bells. A letter carrier is lost there.'
          : !f.quarrel ? 'Go on to the Two Bells, and face what is arguing between them.'
            : !f.toldWood ? 'Go back to the clearing and tell Hollis.' : 'The two bells ring in turn. The wood is awake.',
  });
  if (f.toldWood) list.unshift({
    title: 'The bridge without a middle', done: !!f.toldPeaks,
    text: !f.peaks ? "Two people on two mountains have not spoken for years. Tarn's boat, in the clearing of Belfry Wood, can take us."
      : !f.samefingers ? 'Talk to Left, on the ledge.'
        : !f.gap ? (f.wobble ? 'Stand where the bridge stops, and lay planks of sound across.' : 'Take the stairs to the bridge. Something is wobbling right in front of the hole.')
          : !f.shift ? 'Cross the bridge, and find Right.'
            : !f.blank ? 'Face The Blank, behind Right. No glowing keys this time.'
              : !f.toldPeaks ? 'Go back to the bridge. Two people are standing on it.' : 'The bridge has a middle again. The peaks are awake.',
  });
  const palace: Quest | null = f.toldTide ? {
    title: 'The last window', done: !!f.finale,
    text: !f.palace ? "Somebody in the palace has opened a curtain. Tarn's boat, in the harbour, knows the way."
      : !f.line ? 'Talk to the doorkeeper, in the court of covered pianos.'
        : !f.byheart ? 'Go through the arch into the winter garden, and find whoever sings in there.'
          : !f.free ? 'Sit down by the pond, and play something that nobody has ever written.'
            : !f.wag ? 'A heron with a red pencil guards the door of the great hall. Face it.'
              : !f.promised ? 'Climb the steps in the great hall. Somebody is standing by the piano.'
                : !f.rehearsed ? 'Choose a piece with Vesper, and rehearse it.'
                  : !f.hem ? 'Something small and red is trembling in front of the stage. Talk to it before the concert.'
                    : !f.concert ? 'The chairs are full. Go up to the piano, and play for them.'
                      : !f.finale ? 'There is one place left on the bench. Go to Vesper.' : 'All curtains are open. The isles are playing again.',
  } : null;
  if (f.toldPeaks) list.unshift({
    title: 'The sea that stands still', done: !!f.toldTide,
    text: !f.tide ? "Below the bridge lies a sea that does not move. Tarn's boat, at Left's Ledge, can take us down."
      : !f.chords ? 'Talk to Marlo, in the harbour.'
        : !f.changes ? 'Take the ramp down onto the glass, and find the net mender.'
          : !f.waves ? (f.redo ? 'Climb into the boat on the dry glass, and play the water back.' : 'There is a boat on the dry glass. A very stubborn snail sits in front of it.')
            : !f.fair ? 'Cross the jetty to the lighthouse, and talk to the person among the pages.'
              : !f.holes ? 'Look at the torn pages on the washing line.'
                : !f.flawless ? 'Face The Flawless. Whatever happens, do not start again.'
                  : !f.toldTide ? 'The tide is coming in. Go and tell Marlo, in the harbour.' : 'The boats are floating. The tide is awake.',
  });
  if (f.nima) list.push({ title: 'Signs nobody has read', text: f.signs ? 'You read three signs that were still wet. More of them are in your songbook, new every time.' : 'Read the signs that Nima paints, at first sight.', done: !!f.signs });
  if (palace) list.unshift(palace);
  if (f.shellHeard) list.push({ title: 'What the shell remembers', text: f.shell ? 'Bright and dark are only one key apart.' : 'Hold the big shell to your ear, down on the flats, and play back what it says.', done: !!f.shell });
  const tide = count('flower13', 'flower14', 'flower15');
  if (tide) list.push({ title: 'Flowers of the tide', text: `${tide} of 3 have opened. One grows in each place.`, done: tide === 3 });
  const last = count('flower16', 'flower17', 'flower18');
  if (last) list.push({ title: 'Flowers of the palace', text: `${last} of 3 have opened. One grows in each place.`, done: last === 3 });
  const peaks = count('flower10', 'flower11', 'flower12');
  if (peaks) list.push({ title: 'Flowers of the peaks', text: `${peaks} of 3 have opened. One grows in each place.`, done: peaks === 3 });
  if (f.lowAsked) list.push({ title: 'What the floor remembers', text: f.low ? 'Fenn felt every note of it.' : 'Play low notes for Fenn, who hears them through the ground.', done: !!f.low });
  const wood = count('flower7', 'flower8', 'flower9');
  if (wood) list.push({ title: 'Flowers of the wood', text: `${wood} of 3 have opened. One grows in each place.`, done: wood === 3 });
  if (f.hopAsked) list.push({ title: 'Frogs out of step', text: f.hop ? 'The frogs hop in time, short and light.' : 'Help Tib teach the frogs to jump, with short notes.', done: !!f.hop });
  const marsh = count('flower4', 'flower5', 'flower6');
  if (marsh) list.push({ title: 'Flowers of the marsh', text: `${marsh} of 3 have opened. One grows in each place.`, done: marsh === 3 });
  const open = count('flower1', 'flower2', 'flower3');
  if (open) list.push({ title: 'Silent flowers', text: `${open} of 3 have opened. One grows in each place.`, done: open === 3 });
  return list;
}
/** How awake a place is, from 0 (grey) to 1. Colour comes back as you play. */
export function colour(scene: SceneId, r: Rpg): number {
  const f = r.flags;
  const on = (...keys: string[]) => keys.filter((k) => f[k]).length / keys.length;
  if (scene === 'fair') return 0.7 + 0.3 * on('bird', 'awake');
  if (SCENES[scene].isle === 'valley') {
    if (f.knack) return 1;
    if (scene === 'meadow') return 0.5 + 0.3 * on('odile') + 0.2 * on('hum', 'flower19');
    if (scene === 'brook') return 0.4 + 0.4 * on('stones', 'fingers') + 0.2 * on('oops', 'flower20');
    return 0.45 + 0.35 * on('buns') + 0.1 * on('flower21');
  }
  if (SCENES[scene].isle === 'marsh') {
    if (f.mirror) return 1;
    if (scene === 'landing') return 0.35 + 0.35 * on('oar') + 0.3 * on('hop', 'flower4');
    if (scene === 'reeds') return 0.3 + 0.35 * on('answer', 'aloud') + 0.35 * on('murmur', 'bellow', 'flit', 'flower5');
    return 0.3 + 0.2 * on('flower6');
  }
  if (SCENES[scene].isle === 'wood') {
    if (f.quarrel) return 1;
    if (scene === 'grove') return 0.4 + 0.3 * on('lefty') + 0.3 * on('low', 'flower7');
    if (scene === 'ropes') return 0.35 + 0.3 * on('letter') + 0.35 * on('tangle', 'sulk', 'skip', 'flower8');
    return 0.35 + 0.2 * on('flower9');
  }
  if (SCENES[scene].isle === 'palace') {
    if (f.finale) return 1;
    if (scene === 'court') return 0.45 + 0.35 * on('line') + 0.2 * on('ditto', 'flower16');
    if (scene === 'garden') return 0.45 + 0.3 * on('byheart', 'free') + 0.2 * on('wag', 'flower17');
    return 0.4 + 0.35 * on('rehearsed', 'hem', 'concert') + 0.1 * on('flower18');
  }
  if (SCENES[scene].isle === 'tide') {
    if (f.flawless) return 1;
    if (scene === 'quay') return 0.45 + 0.35 * on('chords') + 0.2 * on('flower13');
    if (scene === 'flats') return 0.4 + 0.3 * on('changes', 'waves') + 0.3 * on('brittle', 'smudge', 'redo', 'shell', 'flower14');
    return 0.4 + 0.25 * on('fair', 'holes') + 0.1 * on('flower15');
  }
  if (SCENES[scene].isle === 'peaks') {
    if (f.blank) return 1;
    if (scene === 'ledge') return 0.45 + 0.35 * on('samefingers') + 0.2 * on('flower10');
    if (scene === 'span') return 0.4 + 0.25 * on('gap') + 0.35 * on('wobble', 'glance', 'numb', 'signs', 'flower11');
    return 0.4 + 0.2 * on('shift') + 0.15 * on('chimes', 'flower12');
  }
  if (f.awake) return 1;
  if (scene === 'village') return 0.35 + 0.4 * on('mill') + 0.25 * on('bird', 'flower1');
  if (scene === 'bridge') return 0.25 + 0.45 * on('lanterns') + 0.3 * on('dozer', 'rush', 'clench', 'flower2');
  return 0.2 + 0.2 * on('flower3');
}
