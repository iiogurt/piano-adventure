import { AudioEngine, LAYERS } from './audio/engine';
import { ENCOUNTERS, type Encounter } from './content/encounters';
import { fitToKeys, PhraseFollower, type Heard, type Step } from './core/phrase';
import { steadiness, TapTempo } from './core/pulse';
import { parseSave } from './core/save';
import { EaseMeter, grow, SKILLS } from './core/skills';
import { calibrateTouch } from './core/touch';
import { InputMapper, type GameInput, type KnobMode } from './midi/mapper';
import type { MidiEvent } from './midi/parse';
import { anyOctave, detectProfile, PROFILES, profileById, type ControlId, type Feature } from './midi/profiles';
import { connectComputerKeyboard, connectMidi, type MidiState } from './midi/sources';
import { drawKeys, drawStaff } from './ui/notation';

const KEY = 'unplayed-isles-save';
const app = document.querySelector<HTMLElement>('#app')!;
const live = document.querySelector<HTMLElement>('#live')!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const readStore = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};
const firstRun = readStore() === null;
let save = parseSave(readStore());
const store = () => {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window: play on without saving */ }
};

const audio = new AudioEngine();
const mapper = new InputMapper(profileById(save.profileId), save.features, save.learned, save.knobMode);
const tapTempo = new TapTempo();
let ports: string[] = [];
let midi: MidiState | 'waiting' = 'waiting';
let lastHeard = 'Nothing yet';

type Take = { ms: number; input: GameInput }[];
interface Play { enc: Encounter; phrase: number; steps: Step[]; follow: PhraseFollower; speech: string; steady: number[]; ease: EaseMeter; bpm: number; take: Take }
let play: Play | null = null;
let screen: 'home' | 'setup' | 'play' | 'rest' = 'home';
/** While set, the setup screen is measuring soft and loud playing. */
let measuring: { soft: number[]; loud: number[] } | null = null;
let touchNote = '';
let teaching: ControlId | null = null;
let lastTake: Take = [];
let timers: ReturnType<typeof setTimeout>[] = [];
const held = new Set<number>();

const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
function hush(): void {
  timers.forEach(clearTimeout);
  timers = [];
  audio.allOff();
}
function useProfile(id: string): void {
  const p = profileById(id);
  save.profileId = p.id;
  save.features = { ...p.features };
  mapper.profile = p;
  mapper.features = save.features;
  store();
}
function look(l: string): void {
  document.body.dataset.look = l;
}

// ---- input
function onMidi(event: MidiEvent, port: string): void {
  audio.resume();
  const input = mapper.map(event, port);
  const letGo = event.type === 'noteOff' || (event.type === 'cc' && event.value === 0);
  if (screen === 'setup' && !letGo) {
    lastHeard = describe(event, input);
    const el = document.querySelector('#heard');
    if (el) el.textContent = lastHeard;
  }
  if (input) onInput(input);
}
function describe(e: MidiEvent, input: GameInput | null): string {
  const raw = e.type === 'cc' ? `control ${e.controller} at ${e.value}` : e.type === 'noteOn' ? `note ${e.note}, strength ${e.velocity}` : e.type;
  if (!input) return `${raw}, no job yet`;
  if (input.type === 'action') return `${raw}: ${input.action}`;
  return `${raw}: ${input.type}${'index' in input ? ` ${input.index}` : ''}`;
}

function onInput(i: GameInput): void {
  switch (i.type) {
    case 'noteOn':
      audio.noteOn(i.note, i.velocity);
      held.add(i.note);
      if (measuring) return measureTouch(i.velocity);
      break;
    case 'noteOff':
      audio.noteOff(i.note);
      held.delete(i.note);
      break;
    case 'sustain':
      audio.sustain(i.down);
      break;
    case 'pressure':
      play?.ease.add(i.level);
      return;
    case 'pad':
      return audio.drum(i.index, i.velocity);
    case 'fader': {
      const layer = LAYERS[i.index - 1];
      if (layer) audio.setLayer(layer, i.level);
      else if (i.index === 9) audio.setMaster(i.level);
      return;
    }
    case 'knob':
      if (i.index === 1) audio.setBrightness(i.level);
      return;
    case 'expression':
      return audio.setMaster(i.level);
    case 'light':
      document.documentElement.style.setProperty('--light', String(0.7 + i.level * 0.6));
      return;
    case 'action':
      return onAction(i.action);
  }
  if (screen === 'play' && play) {
    play.take.push({ ms: performance.now(), input: i });
    const f = play.follow;
    if (i.type === 'noteOn') respond(f.noteOn(i.note, i.velocity, performance.now()), i.note);
    if (i.type === 'noteOff') f.noteOff(i.note);
    if (i.type === 'sustain' && i.down) respond(f.pedalDown());
    paintHud();
  }
}

function onAction(a: string): void {
  if (a === 'tap') {
    const bpm = tapTempo.tap(performance.now());
    if (bpm && play) {
      play.bpm = bpm;
      if (audio.beating) audio.startBeat(bpm);
      paintHud();
    }
  } else if (a === 'metronome') {
    if (audio.beating) audio.stopBeat();
    else audio.startBeat(play?.bpm ?? 60);
    paintHud();
  } else if (a === 'stop') {
    leavePlay();
  } else if (play && screen === 'play') {
    if (a === 'play') demo();
    if (a === 'loop') startPhrase(play.phrase, 'Again, from the top of this phrase.');
  }
}

// ---- playing
function begin(id: string): void {
  hush();
  const enc = ENCOUNTERS.find((e) => e.id === id)!;
  look(enc.look);
  play = { enc, phrase: 0, steps: [], follow: null!, speech: '', steady: [], ease: new EaseMeter(), bpm: enc.bpm, take: [] };
  screen = 'play';
  startPhrase(0, enc.opening);
}
function startPhrase(n: number, speech: string): void {
  if (!play) return;
  const p = mapper.profile;
  play.phrase = n;
  play.steps = fitToKeys(play.enc.phrases[n]!, p.low, p.high);
  play.follow = new PhraseFollower(play.steps, { touch: save.touch, anyOctave: anyOctave(p), hasPedal: save.features.sustain });
  play.speech = speech;
  render();
}
function demo(): void {
  if (!play) return;
  hush();
  let at = 0;
  for (const s of play.steps.slice(play.follow.index)) {
    const ms = (s.beats * 60000) / play.bpm;
    later(() => s.notes.forEach((n) => audio.noteOn(n, s.touch === 'soft' ? 42 : 72)), at);
    later(() => s.notes.forEach((n) => audio.noteOff(n)), at + ms * 0.95);
    at += ms;
  }
}
function respond(h: Heard | null, note = 60): void {
  if (!h || !play) return;
  const { enc, follow } = play;
  switch (h.kind) {
    case 'stray':
      play.speech = `Not that one. Look for the glowing key${follow.current!.notes.length > 1 ? 's' : ''}. Nothing is lost.`;
      break;
    case 'touch':
      play.speech = h.want === 'soft' ? 'A stone stirred. Same note, with a lighter arm.' : 'More weight. Let your arm fall into it.';
      break;
    case 'needPedal':
      play.speech = 'Beautiful. Keep holding. Now lift the pedal, and press it again.';
      break;
    case 'step':
      if (enc.id === 'tide') play.speech = 'Clear water. On to the next chord.';
      audio.bell(note, 0.12);
      break;
    case 'done': {
      audio.swell(play.steps.at(-1)!.notes[0]!);
      const even = steadiness(follow.onsets, play.steps.map((s) => s.beats));
      if (even !== null) play.steady.push(even);
      if (play.phrase + 1 < enc.phrases.length) {
        const praise = even === null ? 'Lovely.' : even > 0.8 ? 'That was wonderfully even.' : 'You got there. Next time, breathe with the beat.';
        const next = play.phrase + 1;
        startPhrase(next, `${praise} Phrase ${next + 1} of ${enc.phrases.length}.`);
      } else finish();
      break;
    }
  }
  if (play) live.textContent = play.speech;
}
function finish(): void {
  if (!play) return;
  const { enc, steady, ease } = play;
  const even = steady.length ? steady.reduce((a, b) => a + b, 0) / steady.length : null;
  for (const s of enc.skills) {
    const evidence = s === 'Pulse' ? even ?? 0.5 : s === 'Ease' ? ease.ease : 0.8;
    if (evidence !== null) save.skills = grow(save.skills, s, evidence);
  }
  save.finished[enc.id] = (save.finished[enc.id] ?? 0) + 1;
  store();
  lastTake = play.take;
  audio.stopBeat();
  screen = 'rest';
  render();
}
function replay(): void {
  hush();
  const t0 = lastTake[0]?.ms ?? 0;
  for (const { ms, input } of lastTake)
    later(() => {
      if (input.type === 'noteOn') audio.noteOn(input.note, input.velocity);
      if (input.type === 'noteOff') audio.noteOff(input.note);
      if (input.type === 'sustain') audio.sustain(input.down);
    }, ms - t0);
}
function leavePlay(): void {
  hush();
  audio.stopBeat();
  play = null;
  screen = 'home';
  render();
}

// ---- setup
function measureTouch(velocity: number): void {
  if (!measuring) return;
  if (measuring.soft.length < 5) measuring.soft.push(velocity);
  else measuring.loud.push(velocity);
  if (measuring.loud.length === 5) {
    const range = calibrateTouch(measuring.soft, measuring.loud);
    measuring = null;
    if (range) {
      save.touch = range;
      store();
      touchNote = 'Learned. The game now knows your soft and your loud.';
    } else touchNote = 'Those two sounded alike. Try again with a bigger difference.';
  }
  render();
}
const touchText = () =>
  !measuring ? touchNote || 'Every keyboard feels different. Play for a moment so the game knows yours.'
    : measuring.soft.length < 5 ? `Play softly: ${measuring.soft.length} of 5` : `Now play loudly: ${measuring.loud.length} of 5`;

const FEATURE_TEXT: Record<Feature, [string, string]> = {
  pads: ['Pads', 'Off: no drum parts'],
  faders: ['Faders and knobs', 'Off: the mix stays as it is'],
  sustain: ['Sustain pedal', 'Off: pedal steps are skipped'],
  pressure: ['Key pressure', 'Off: tension is not judged'],
  buttons: ['Transport buttons', 'Off: use the buttons on screen'],
  expression: ['Expression pedal', 'Off: use the volume on your speakers'],
};
const TEACHABLE: [ControlId, string][] = [
  ['action:play', 'Hear the phrase'], ['action:loop', 'Start the phrase again'], ['action:metronome', 'Beat on or off'],
  ['action:tap', 'Tap the tempo'], ['action:stop', 'Leave'], ['fader:1', 'Piano level'], ['fader:2', 'Strings level'],
  ['fader:3', 'Bells level'], ['fader:4', 'Beat level'], ['fader:9', 'Overall level'], ['knob:1', 'Brightness'],
  ['pad:1', 'Low drum'], ['pad:5', 'Hand drum'], ['pad:9', 'Shaker'], ['sustain', 'Sustain pedal'], ['expression', 'Expression pedal'], ['light', 'Lantern light'],
];
const KNOB_TEXT: Record<KnobMode, string> = { absolute: 'Absolute (default)', relative64: 'Relative, centre 64', twos: "Relative, two's complement", relative16: 'Relative, centre 16' };

// ---- screens
const bar = (v: number) => `<span class="meterbar"><i style="width:${Math.round(v * 100)}%"></i></span>`;
function render(): void {
  document.body.dataset.scene = play?.enc.id ?? '';
  document.body.className = screen === 'play' ? '' : 'menu';
  app.innerHTML = { home, setup, play: playing, rest }[screen]();
  if (screen === 'play') paintHud();
}
function home(): string {
  return `<h1>The Unplayed Isles</h1>
  <p>The world is one long song. Somebody has to keep playing it. This is an early prototype: three encounters, temporary sounds and still pictures.</p>
  <div class="grid">${ENCOUNTERS.map((e) => `<button class="choice" data-go="${e.id}"><span>${esc(e.name)}</span><small>${e.skills.join(' and ')}${save.finished[e.id] ? `, played ${save.finished[e.id]}` : ''}</small></button>`).join('')}</div>
  <div class="columns"><section class="stack"><h2>Ilo's strengths</h2><div>${SKILLS.map((s) => `<div class="skill"><span>${s}</span>${bar(save.skills[s])}</div>`).join('')}</div></section>
  <section class="stack"><h2>Your instrument</h2><p>${esc(mapper.profile.name)}. ${midiText()}</p><div class="row"><button data-do="setup" class="${firstRun ? 'main' : ''}">Set up instrument</button></div>
  <h2>Compare the looks</h2><div class="row">${[['a', 'Overgrown dawn'], ['b', 'Paper theatre'], ['c', 'Glass tide']].map(([k, n]) => `<button data-look-to="${k}" aria-pressed="${document.body.dataset.look === k}">${n}</button>`).join('')}</div></section></div>`;
}
const midiText = () =>
  midi === 'unsupported' ? 'This browser cannot reach MIDI devices. Use Chrome or Edge on a computer.'
    : midi === 'blocked' ? 'MIDI is blocked. Allow it for this page in the browser, then reload.'
      : midi === 'waiting' ? 'Your browser may ask to allow MIDI devices.'
        : ports.length ? `Connected: ${esc(ports.join(', '))}.` : 'No MIDI device found yet. Plug one in at any time.';

function setup(): string {
  return `<div class="row between"><h1>What are you playing?</h1><button class="main" data-do="home">Done</button></div>
  <p>Every encounter works on any of these. Extra controls add ways to play, never locks. ${midiText()}</p>
  <div class="grid">${PROFILES.map((p) => `<button class="choice" data-profile="${p.id}" aria-pressed="${p.id === save.profileId}"><span>${p.name}</span><small>${p.detail}</small></button>`).join('')}</div>
  <div class="columns"><section class="stack"><h2>What it has</h2><div>${Object.entries(FEATURE_TEXT).map(([f, [n, d]]) => `<label class="tick"><span>${n}<br><small>${d}</small></span><input type="checkbox" data-feature="${f}" ${save.features[f as Feature] ? 'checked' : ''}></label>`).join('')}</div></section>
  <section class="stack"><h2>Your touch</h2><p>${touchText()}</p><div class="row"><button data-do="measure">${measuring ? 'Start again' : 'Learn my touch'}</button></div>
  <h2>Teach a control</h2><p>${teaching ? 'Now press or move the control you want.' : 'Pick a job, then touch any button, pad, knob, fader or key.'}</p>
  <div class="row"><select id="job" aria-label="Job to teach">${TEACHABLE.map(([id, n]) => `<option value="${id}" ${id === teaching ? 'selected' : ''}>${n}${Object.values(save.learned).includes(id) ? ' (taught)' : ''}</option>`).join('')}</select><button data-do="teach">${teaching ? 'Cancel' : 'Teach'}</button><button data-do="forget">Forget all taught</button></div>
  <label class="tick"><span>Knobs send</span><select id="knobs">${Object.entries(KNOB_TEXT).map(([k, n]) => `<option value="${k}" ${k === save.knobMode ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <p>Last control heard: <span id="heard">${esc(lastHeard)}</span></p></section></div>`;
}
function playing(): string {
  const { enc, phrase } = play!;
  return `<div class="play"><div class="row between"><div><h1 style="font-size:36px">${esc(enc.name)}</h1><p>${esc(enc.goal)}</p></div>
  <div>${enc.progress}: phrase ${phrase + 1} of ${enc.phrases.length}<div class="progress">${enc.phrases.map((_, i) => `<i class="${i < phrase ? 'on' : ''}"></i>`).join('')}</div></div></div>
  <div class="speech"><b>Kit</b><span id="speech"></span></div>
  <div class="hud"><div id="staff"></div><div id="keys"></div></div>
  <div class="row"><button class="main" data-act="play">Hear it</button><button data-act="loop">Start again</button><button data-act="metronome" id="beat"></button><button data-act="tap">Tap tempo</button><button data-act="stop">Leave</button><span>${esc(enc.piece)}. No clock, take your time.</span></div></div>`;
}
function paintHud(): void {
  if (screen !== 'play' || !play) return;
  const { steps, follow } = play;
  const set = (id: string, html: string) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  const all = steps.flatMap((s) => s.notes);
  set('speech', esc(play.speech));
  set('staff', drawStaff(steps, follow.index, `${play.enc.piece}, note ${follow.index + 1} of ${steps.length}`));
  set('keys', drawKeys(Math.min(...all) - (Math.min(...all) % 12), Math.max(...all) + 1, follow.current?.notes ?? [], held));
  const beat = document.getElementById('beat');
  if (beat) {
    beat.textContent = `Beat, ${play.bpm} a minute`;
    beat.setAttribute('aria-pressed', String(audio.beating));
  }
}
function rest(): string {
  const { enc, steady, follow } = play!;
  const even = steady.length ? Math.round((steady.reduce((a, b) => a + b, 0) / steady.length) * 100) : null;
  return `<h1>${esc(enc.name)}, awake</h1><p style="font-size:24px">${esc(enc.ending)}</p>
  <p>${even === null ? `Every chord rang clear, with ${follow.strays} stray notes along the way.` : `Your beat was ${even}% even, measured against your own tempo.`}</p>
  <div>${enc.skills.map((s) => `<div class="skill" style="max-width:440px"><span>${s}</span>${bar(save.skills[s])}</div>`).join('')}</div>
  <div class="row"><button class="main" data-do="replay">Hear what I played</button><button data-go="${enc.id}">Play it again</button><button data-do="home">Rest here</button></div>
  <p>Miss a day and nothing is lost. Kit keeps the fire going.</p>`;
}

app.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  audio.resume();
  b.blur(); // so the space bar works the pedal, not the last button
  const d = b.dataset;
  if (d.go) return begin(d.go);
  if (d.act) return onAction(d.act);
  if (d.profile) useProfile(d.profile);
  if (d.lookTo) look(d.lookTo);
  if (d.do === 'replay') return replay();
  if (d.do === 'home' || d.do === 'setup') {
    hush();
    play = null;
    measuring = null;
    teaching = null;
    mapper.cancelLearn();
    screen = d.do;
  }
  if (d.do === 'measure') measuring = { soft: [], loud: [] };
  if (d.do === 'forget') {
    for (const k of Object.keys(save.learned)) delete save.learned[k];
    store();
  }
  if (d.do === 'teach') {
    if (teaching) {
      teaching = null;
      mapper.cancelLearn();
    } else {
      teaching = document.querySelector<HTMLSelectElement>('#job')!.value as ControlId;
      mapper.learn(teaching, () => {
        teaching = null;
        store();
        render();
      });
    }
  }
  render();
});
app.addEventListener('change', (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement && t.dataset.feature) save.features[t.dataset.feature as Feature] = t.checked;
  else if (t instanceof HTMLSelectElement && t.id === 'knobs') save.knobMode = mapper.knobMode = t.value as KnobMode;
  else return;
  store();
});

render();
connectComputerKeyboard(onMidi, () => !(document.activeElement instanceof HTMLButtonElement));
void connectMidi(onMidi, (names) => {
  ports = names;
  const found = names.map(detectProfile).find(Boolean);
  // Only choose for the player when they have not chosen yet.
  if (found && firstRun && save.profileId === 'computer') useProfile(found.id);
  if (screen === 'home' || screen === 'setup') render();
}).then((state) => {
  midi = state;
  if (screen === 'home' || screen === 'setup') render();
});
