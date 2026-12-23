import { DEFAULT_SOUND, PIANOS, type PianoId, type Sound } from '../content/sound';
import { ACTIONS, FEATURES, PROFILES, profileById, type Bindings, type ControlId, type Feature } from '../midi/profiles';
import type { KnobMode } from '../midi/mapper';
import { newRpg, parseRpg, type Rpg } from './rpg';
import { newSkills, SKILLS, type SkillLevels } from './skills';
import { DEFAULT_TOUCH, type TouchRange } from './touch';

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
  /** The first thing you ever played here, as [ms, key, strength], where strength 0 lets go. */
  first: [number, number, number][];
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
  return { version: 1, profileId: p.id, features: { ...p.features }, learned: {}, knobMode: 'absolute', touch: { ...DEFAULT_TOUCH }, sound: { ...DEFAULT_SOUND }, zoom: 1.05, skills: newSkills(), finished: {}, first: [], rpg: newRpg() };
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
    const { piano, room, music } = raw.sound;
    save.sound = { piano: typeof piano === 'string' && Object.hasOwn(PIANOS, piano) ? (piano as PianoId) : DEFAULT_SOUND.piano, room: num(room, 0, 1, DEFAULT_SOUND.room), music: num(music, 0, 1, DEFAULT_SOUND.music) };
  }
  save.zoom = num(raw.zoom, 1, MAX_ZOOM, save.zoom);
  if (isObj(raw.skills)) for (const s of SKILLS) save.skills[s] = num(raw.skills[s], 0, 1, 0);
  if (isObj(raw.finished)) for (const [k, v] of Object.entries(raw.finished)) save.finished[k] = num(v, 0, 1e6, 0);
  if (Array.isArray(raw.first)) save.first = raw.first.slice(0, 600).filter((n): n is [number, number, number] =>
    Array.isArray(n) && n.length === 3 && n.every((v) => typeof v === 'number' && v >= 0) && n[0] < 6e5 && n[1] < 128 && n[2] < 128);
  save.rpg = parseRpg(raw.rpg);
  return save;
}
