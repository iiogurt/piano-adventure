import { DEFAULT_SOUND, PIANOS, type PianoId, type Sound } from '../content/sound';
import { ACTIONS, FEATURES, PROFILES, profileById, type Bindings, type ControlId, type Feature } from '../midi/profiles';
import type { KnobMode } from '../midi/mapper';
import { isBeat, type BeatChoice, type BeatSetting } from './beats';
import type { OwnSong } from './smf';
import { STANDARDS, type StandardId } from './take';
import { newDaily, parseDaily, type Daily } from './daily';
import { newRpg, parseRpg, type Rpg } from './rpg';
import { newSkills, SKILLS, type SkillLevels } from './skills';
import { DEFAULT_TOUCH, type TouchRange } from './touch';

export const NAMES = ['help', 'all', 'never'] as const;
export type Names = (typeof NAMES)[number];
export const MAX_ZOOM = 1.7;
export interface Save {
  version: 1;
  profileId: string;
  features: Record<Feature, boolean>;
  learned: Bindings;
  knobMode: KnobMode;
  touch: TouchRange;
  /** Missing in saves before 0.3. */
  sound: Sound;
  /** 1 shows as much of the place as fits, more is closer. */
  zoom: number;
  skills: SkillLevels;
  finished: Record<string, number>;
  /** The best result for each song, from 1 to 3. */
  stars: Record<string, number>;
  /** How well something has to be played before the way goes on. */
  standard: StandardId;
  /** Drums that fit each piece, plain clicks, or nothing. */
  beat: BeatSetting;
  /** What the player chose instead for single pieces, by title. */
  beats: Record<string, BeatChoice>;
  /** Which notes on the page carry their letter. `help` shows it together with the lit key. */
  names: Names;
  /** The whole band while learning too. Otherwise it waits for the show. */
  band: boolean;
  /** Songs the player brought along. */
  own: OwnSong[];
  /** The first thing you ever played here, as [ms, key, strength], where strength 0 lets go. */
  first: [number, number, number][];
  /** Five minutes with Kit. They belong to the player, so a new adventure keeps them. */
  daily: Daily;
  /** The adventure. Missing in saves from 0.1, which then start it fresh. */
  rpg: Rpg;
}

const KNOB_MODES: readonly string[] = ['absolute', 'relative64', 'twos', 'relative16'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isControl = (v: unknown): v is ControlId =>
  typeof v === 'string' &&
  (/^(pad|fader|knob):\d{1,2}$/.test(v) || ['sustain', 'expression', 'light'].includes(v) || ACTIONS.some((a) => v === `action:${a}`));
const num = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

export function newSave(): Save {
  const p = profileById('computer');
  return { version: 1, profileId: p.id, features: { ...p.features }, learned: {}, knobMode: 'absolute', touch: { ...DEFAULT_TOUCH }, sound: { ...DEFAULT_SOUND }, zoom: 1.05, skills: newSkills(), finished: {}, stars: {}, standard: 'normal', beat: 'auto', beats: {}, names: 'help', band: false, own: [], first: [], daily: newDaily(), rpg: newRpg() };
}

/** Reads a save defensively: a damaged field falls back to its default, the rest is kept. */
export function parseSave(text: string | null): Save {
  const save = newSave();
  let raw: unknown;
  try {
    raw = JSON.parse(text ?? '');
  } catch {
    return save;
  }
  if (!isObj(raw)) return save;
  const profile = PROFILES.find((p) => p.id === raw.profileId);
  if (profile) {
    save.profileId = profile.id;
    save.features = { ...profile.features };
  }
  if (isObj(raw.features)) for (const f of FEATURES) if (typeof raw.features[f] === 'boolean') save.features[f] = raw.features[f];
  if (isObj(raw.learned)) for (const [k, v] of Object.entries(raw.learned)) if (/^(cc:\d+|note:\d+:\d+)$/.test(k) && isControl(v)) save.learned[k] = v;
  if (typeof raw.knobMode === 'string' && KNOB_MODES.includes(raw.knobMode)) save.knobMode = raw.knobMode as KnobMode;
  if (isObj(raw.touch)) {
    const softMax = num(raw.touch.softMax, 1, 126, DEFAULT_TOUCH.softMax);
    const loudMin = num(raw.touch.loudMin, 2, 127, DEFAULT_TOUCH.loudMin);
    if (softMax < loudMin) save.touch = { softMax, loudMin };
  }
  if (isObj(raw.sound)) {
    const { piano, room, music, nature } = raw.sound;
    save.sound = { piano: typeof piano === 'string' && Object.hasOwn(PIANOS, piano) ? (piano as PianoId) : DEFAULT_SOUND.piano, room: num(room, 0, 1, DEFAULT_SOUND.room), music: num(music, 0, 1, DEFAULT_SOUND.music), nature: num(nature, 0, 1, DEFAULT_SOUND.nature) };
  }
  if (NAMES.includes(raw.names as Names)) save.names = raw.names as Names;
  save.zoom = num(raw.zoom, 1, MAX_ZOOM, save.zoom);
  if (isObj(raw.skills)) for (const s of SKILLS) save.skills[s] = num(raw.skills[s], 0, 1, 0);
  if (isObj(raw.finished)) for (const [k, v] of Object.entries(raw.finished)) save.finished[k] = num(v, 0, 1e6, 0);
  if (isObj(raw.stars)) for (const [k, v] of Object.entries(raw.stars)) save.stars[k] = Math.round(num(v, 0, 3, 0));
  if (typeof raw.standard === 'string' && Object.hasOwn(STANDARDS, raw.standard)) save.standard = raw.standard as StandardId;
  // Before 0.12 there were only clicks, on or off.
  if (raw.beat === 'auto' || raw.beat === 'clicks' || raw.beat === 'off') save.beat = raw.beat;
  else if (raw.clicks === false) save.beat = 'off';
  if (isObj(raw.beats)) for (const [k, v] of Object.entries(raw.beats).slice(0, 300)) if (isBeat(v)) save.beats[k] = v;
  if (typeof raw.band === 'boolean') save.band = raw.band;
  if (Array.isArray(raw.own)) save.own = raw.own.slice(0, 60).flatMap((o): OwnSong[] => {
    if (!isObj(o) || typeof o.id !== 'string' || typeof o.title !== 'string' || !Array.isArray(o.phrases)) return [];
    const phrases = o.phrases.filter((p): p is [number, number][] => Array.isArray(p) && p.length > 0 && p.every((n) =>
      Array.isArray(n) && n.length === 2 && Number.isInteger(n[0]) && n[0] >= 0 && n[0] < 128 && [0.5, 1, 1.5, 2, 3, 4].includes(n[1])) && p.some((n) => n[0] > 0));
    return phrases.length ? [{ id: o.id, title: o.title.slice(0, 60), bpm: num(o.bpm, 30, 200, 100), meter: [2, 3, 4].includes(o.meter as number) ? (o.meter as number) : 4, phrases, ...(isBeat(o.beat) && o.beat !== 'clicks' && o.beat !== 'off' && { beat: o.beat }) }] : [];
  });
  if (Array.isArray(raw.first)) save.first = raw.first.slice(0, 600).filter((n): n is [number, number, number] =>
    Array.isArray(n) && n.length === 3 && n.every((v) => typeof v === 'number' && v >= 0) && n[0] < 6e5 && n[1] < 128 && n[2] < 128);
  save.daily = parseDaily(raw.daily, SKILLS);
  save.rpg = parseRpg(raw.rpg);
  return save;
}
