import type { Foe } from '../core/battle';
import type { Poly, Pt } from '../core/nav';
import type { Stroller } from '../core/roam';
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
export type Isle = 'reach' | 'marsh';
export interface SceneDef {
  id: SceneId;
  name: string;
  isle: Isle;
  art: string;
  cue: CueId;
  floor: Poly;
  blocks: Poly[];
  /** Painted things that hide a figure standing behind them, traced closely, each in as many parts as it takes. */
  fronts: { polys: Poly[]; base: number }[];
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
    id: 'village', isle: 'reach', name: "Millwright's Reach", art: 'village', cue: 'village', arena: [1000, 700],
    floor: [[560, 735], [600, 690], [735, 660], [720, 575], [640, 520], [760, 455], [860, 430], [990, 400], [1010, 330], [1085, 345], [1085, 420], [1250, 510], [1420, 590], [1530, 560], [1650, 490], [1760, 460], [1900, 410], [2064, 350], [2064, 430], [1960, 455], [1880, 490], [1790, 530], [1740, 590], [1630, 650], [1450, 705], [1500, 765], [1620, 830], [1660, 890], [1560, 925], [1480, 965], [1400, 985], [1280, 975], [1130, 920], [1080, 870], [990, 850], [950, 885], [820, 865], [640, 880], [560, 870], [520, 800]],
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
    exits: [{ x: 1945, y: 300, w: 130, h: 180, to: 'bridge', at: [150, 390], label: 'To the Sleeping Bridge', needs: 'mill', blocked: 'Oma Brill asked for help first. The mill is just over there.' }],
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
      { id: 'mirror', name: 'The old mirror', at: [1250, 780], stand: [1230, 880], verb: 'Look into it', reach: 180, area: [1165, 575, 165, 220] },
      { id: 'flower6', name: 'Silent flower', sprite: 'flower', at: [1790, 860], verb: 'Play to it', when: not('flower6') },
      { id: 'flower6', name: 'Open flower', sprite: 'flowerOpen', at: [1790, 860], verb: 'Smell', when: has('flower6') },
    ],
    exits: [{ x: 0, y: 530, w: 70, h: 140, to: 'reeds', at: [1950, 870], label: 'To the Reed Walk' }],
  },
};
/** Where Kit carries you when it was enough for one go. */
export const HOME: Record<Isle, { scene: SceneId; at: Pt; name: string }> = {
  reach: { scene: 'village', at: [1540, 900], name: 'the well' },
  marsh: { scene: 'landing', at: [880, 620], name: 'the landing' },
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
    intents: [
      { text: 'It says: "A child of six plays this. With one hand."', hit: 'You look at your own hands. They look slow.', answer: 'melody', answered: 'Then you and the child both know a lovely song.' },
      { text: 'It copies you, half a beat too early.', hit: 'You hurry to keep up with yourself.', answer: 'steady', answered: 'You keep your own time. The mirror has to wait.' },
      { text: 'It shows you Vesper, playing without one mistake.', hit: 'It is beautiful, and it hurts.', answer: 'hush', answered: 'You answer softly. The picture ripples and is gone.' },
      { text: 'It shows you nothing at all.', hit: 'For a moment you are not sure you are there.', answer: 'chord', answered: 'You are here. All three notes of you.' },
    ],
  },
};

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
  const list: Quest[] = [{ title: 'The mill that lost its beat', text: main, done: !!f.told }];
  if (f.birdAsked) list.push({ title: 'The bird that forgot', text: f.bird ? 'The wooden bird sings again.' : 'Help Pim find the song of the wooden bird, by ear.', done: !!f.bird });
  if (f.rushSeen) list.push({ title: 'In a hurry', text: f.rush ? 'The Rushling found its own tempo.' : 'Something is racing in circles behind the shrine on the bridge.', done: !!f.rush });
  if (f.told) list.unshift({
    title: 'The lights that were afraid', done: !!f.toldMarsh,
    text: !f.marsh ? 'The Later knows the way north. It is resting on the Hollow Stage, beyond the bridge.'
      : !f.oar ? 'Talk to Tarn, who keeps the ferry and the lanterns.'
        : !f.aloud ? 'Follow the Reed Walk to the east. Somebody there is playing very softly.'
          : !f.mirror ? 'Go to the Still Water, past the reeds, and look into the old mirror.'
            : !f.toldMarsh ? 'Go back to the landing and tell Tarn.' : 'The lanterns burn on every post. The marsh is awake.',
  });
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
  if (SCENES[scene].isle === 'marsh') {
    if (f.mirror) return 1;
    if (scene === 'landing') return 0.35 + 0.35 * on('oar') + 0.3 * on('hop', 'flower4');
    if (scene === 'reeds') return 0.3 + 0.35 * on('answer', 'aloud') + 0.35 * on('murmur', 'bellow', 'flit', 'flower5');
    return 0.3 + 0.2 * on('flower6');
  }
  if (f.awake) return 1;
  if (scene === 'village') return 0.35 + 0.4 * on('mill') + 0.25 * on('bird', 'flower1');
  if (scene === 'bridge') return 0.25 + 0.45 * on('lanterns') + 0.3 * on('dozer', 'rush', 'clench', 'flower2');
  return 0.2 + 0.2 * on('flower3');
}
