import { AudioEngine, LAYERS } from './audio/engine';
import { Score } from './audio/score';
import { SCENES } from './content/world';
import { parseSave } from './core/save';
import { Game } from './game';
import { InputMapper, type GameInput } from './midi/mapper';
import type { MidiEvent } from './midi/parse';
import { detectProfile, profileById } from './midi/profiles';
import { connectComputerKeyboard, connectMidi } from './midi/sources';
import { Setup } from './ui/setup';
import { WorldView } from './ui/view';

const KEY = 'unplayed-isles-save';
const $ = (id: string) => document.getElementById(id)!;
const readStore = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};
const firstRun = readStore() === null;
const save = parseSave(readStore());
const store = () => {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window: play on without saving */ }
};

const audio = new AudioEngine();
const mapper = new InputMapper(profileById(save.profileId), save.features, save.learned, save.knobMode);
const setup = new Setup(save, mapper, store, () => game.drawMenu());
const view = new WorldView($('world') as HTMLCanvasElement);
const game = new Game(save, store, audio, new Score(audio), view, setup);

// ---- controller
const PAD_WAYS = { 2: 'up', 5: 'left', 6: 'down', 7: 'right' } as const;
function onMidi(event: MidiEvent, port: string): void {
  audio.resume();
  const input = mapper.map(event, port);
  const letGo = event.type === 'noteOff' || (event.type === 'cc' && event.value === 0);
  if (game.menuOpen && !letGo) {
    setup.heard = describe(event, input);
    const el = document.getElementById('heard');
    if (el) el.textContent = setup.heard;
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
      game.held.add(i.note);
      if (setup.listening) return setup.measure(i.velocity);
      break;
    case 'noteOff':
      audio.noteOff(i.note);
      game.held.delete(i.note);
      break;
    case 'sustain':
      audio.sustain(i.down);
      break;
    case 'pad': {
      const way = PAD_WAYS[i.index as keyof typeof PAD_WAYS];
      if (game.choice.active && i.index <= 8) return game.choice.pick(i.index - 1);
      if (!game.inWorld) return audio.drum(i.index, i.velocity);
      if (way) game.stick.add(way);
      else if (i.index === 8 || i.index === 3) game.interact();
      else audio.drum(i.index, i.velocity);
      return;
    }
    case 'padOff': {
      const way = PAD_WAYS[i.index as keyof typeof PAD_WAYS];
      if (way) game.stick.delete(way);
      return;
    }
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
      $('world').style.filter = `brightness(${0.75 + i.level * 0.5})`;
      return;
    case 'action':
      if (game.performer.active) game.performer.action(i.action);
      else if (i.action === 'play') game.choice.active ? game.choice.pick(0) : game.interact();
      else if (i.action === 'stop') game.choice.active ? game.choice.pick(-1) : game.toggleMenu();
      else if (i.action === 'metronome') audio.beating ? audio.stopBeat() : audio.startBeat(66);
      return;
  }
  if (game.performer.active) game.performer.input(i);
  else if (i.type === 'noteOn') {
    if (game.choice.active) game.choice.note(i.note);
    else if (game.inWorld) game.freeNote(i.note);
  }
}

// ---- computer keyboard and mouse
const WAYS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
addEventListener('keydown', (e) => {
  audio.resume();
  if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') {
    if (game.performer.active) game.performer.action('stop');
    else if (game.choice.active) game.choice.pick(-1, true);
    else game.toggleMenu();
    return;
  }
  if (game.performer.active) return;
  if (game.choice.active) {
    if (/^Digit[1-9]$/.test(e.code)) game.choice.pick(Number(e.code.slice(5)) - 1, true);
    else if (e.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) game.choice.pick(0, true);
    return;
  }
  if (!game.inWorld) return;
  const way = WAYS[e.code];
  if (way) {
    game.stick.add(way);
    e.preventDefault();
  } else if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter')) {
    e.preventDefault(); // or the same press would also answer the first question
    game.interact();
  }
});
addEventListener('keyup', (e) => {
  const way = WAYS[e.code];
  if (way) game.stick.delete(way);
});
addEventListener('blur', () => game.stick.clear());
$('world').addEventListener('pointerdown', (e) => {
  audio.resume();
  game.clickAt(e.clientX, e.clientY);
});
// Letters are piano keys only when there is something to play or to answer. Elsewhere they walk.
connectComputerKeyboard(onMidi, () => (game.performer.active || game.choice.active || setup.listening) && !(document.activeElement instanceof HTMLButtonElement));

void connectMidi(onMidi, (names) => {
  setup.ports = names;
  const found = names.map(detectProfile).find(Boolean);
  // Only choose for the player when they have not chosen yet.
  if (found && firstRun && save.profileId === 'computer') setup.useProfile(found.id);
  $('device').innerHTML = `${profileById(save.profileId).name}. ${setup.midiText()}`;
  game.drawMenu();
}).then((state) => {
  setup.midi = state;
  $('device').innerHTML = `${profileById(save.profileId).name}. ${setup.midiText()}`;
  game.drawMenu();
});

// ---- title
let last = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.frame(dt);
  requestAnimationFrame(loop);
}
async function boot(): Promise<void> {
  const start = $('start');
  try {
    await Promise.all([
      view.load(Object.values(SCENES).map((s) => s.art)),
      audio.load((p) => ($('loading').textContent = `Tuning the piano, ${Math.round(p * 100)}%`)),
      document.fonts.load('46px "Noto Music"', '\u266A').catch(() => {}),
    ]);
  } catch {
    $('loading').textContent = 'Some pictures did not load. Check your connection and reload the page.';
    return;
  }
  $('loading').hidden = true;
  start.innerHTML = save.rpg.started
    ? '<button class="main" data-start="on">Continue</button><button data-start="new">New adventure</button>'
    : '<button class="main" data-start="on">Begin</button>';
  start.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-start]');
    if (!b) return;
    if (b.dataset.start === 'new' && !b.dataset.sure) {
      b.dataset.sure = '1';
      b.textContent = 'Start over? Skills stay';
      return;
    }
    b.blur();
    audio.resume();
    $('title').hidden = true;
    requestAnimationFrame(loop);
    void game.begin(b.dataset.start === 'new');
  });
}
void boot();
if (import.meta.env.MODE === 'e2e') Object.assign(window, { __view: view }); // lets the browser test aim its clicks
