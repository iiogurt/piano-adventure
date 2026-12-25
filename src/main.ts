import { AudioEngine, LAYERS } from './audio/engine';
import { Score } from './audio/score';
import { SCENES } from './content/world';
import { MAX_ZOOM, parseSave } from './core/save';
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
audio.apply(save.sound);
const mapper = new InputMapper(profileById(save.profileId), save.features, save.learned, save.knobMode);
const setup = new Setup(save, mapper, audio, store, () => game.drawMenu());
const view = new WorldView($('world') as HTMLCanvasElement);
view.zoom = save.zoom;
const game = new Game(save, store, audio, new Score(audio), view, setup);

// ---- controller
/** Buttons show piano keys as long as a controller is there, also while the computer keyboard is used to walk. */
const badges = (midi: boolean) => {
  document.body.classList.toggle('midi', midi);
  game.choice.letters = midi;
};
badges(save.profileId !== 'computer');
const PAD_KEYS: Record<number, string> = { 2: 'ArrowUp', 6: 'ArrowDown', 5: 'ArrowLeft', 7: 'ArrowRight', 8: 'Enter' };
const PAD_WAYS = { 2: 'up', 5: 'left', 6: 'down', 7: 'right' } as const;
function onMidi(event: MidiEvent, port: string): void {
  audio.resume();
  if (port !== 'Computer keyboard') badges(true);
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
      if (!game.arcade.drumming) audio.noteOn(i.note, i.velocity);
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
      if (game.arcade.active) return game.arcade.pad(i.index);
      if (game.rival.active || game.rescuer.active) return; // one drummer is enough
      if (game.performer.leads && i.index >= 1 && i.index <= 4) return game.performer.action(`chair${i.index - 1}`);
      const way = PAD_WAYS[i.index as keyof typeof PAD_WAYS];
      if (game.choice.active && i.index <= 8) return game.choice.only || i.index === 0 ? game.choice.confirm() : game.choice.pick(i.index - 1);
      if (game.menuOpen && PAD_KEYS[i.index]) return void game.menuKey(PAD_KEYS[i.index]!);
      if (!game.inWorld) return audio.drum(i.index || 1, i.velocity);
      if (way) game.stick.add(way);
      else if (view.near) game.interact(); // any pad that does not walk
      else audio.drum(i.index || 1, i.velocity);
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
      if (game.importer.active) return game.importer.action(i.action);
      if (game.arcade.active) return game.arcade.action(i.action);
      if (game.rival.active) return game.rival.action(i.action);
      if (game.rescuer.active) return game.rescuer.action(i.action);
      if (game.performer.active) game.performer.action(i.action);
      else if (i.action === 'play') game.choice.active ? game.choice.confirm() : game.interact();
      else if (i.action === 'stop') game.choice.active ? game.choice.pick(-1) : game.toggleMenu();
      else if (i.action === 'metronome') audio.beating ? audio.stopBeat() : audio.startBeat(66);
      return;
  }
  if (game.importer.active) return game.importer.input(i);
  if (game.arcade.active) return game.arcade.input(i);
  if (game.rival.active) return game.rival.input(i);
  if (game.rescuer.active) return game.rescuer.input(i);
  if (game.performer.active) game.performer.input(i);
  else if (i.type === 'noteOn') {
    if (game.choice.active) game.choice.note(i.note);
    else if (game.inWorld) {
      // The button says E, and that is true on the piano as well, in any octave.
      if (view.near && i.note % 12 === 4) game.interact();
      else game.freeNote(i.note);
    }
    else game.hurry();
  }
}

// ---- computer keyboard and mouse
const WAYS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
/** Lists and sliders use the arrow keys themselves. */
const busyField = (t: EventTarget | null) => t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type === 'range');
addEventListener('keydown', (e) => {
  audio.resume();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') {
    if (e.repeat) return;
    if (game.importer.active) return game.importer.action('stop');
    if (game.arcade.active) return game.arcade.action('stop');
    if (game.rival.active) return game.rival.action('stop');
    if (game.rescuer.active) return game.rescuer.action('stop');
    if (game.performer.active) game.performer.action('stop');
    else if (game.choice.active) game.choice.pick(-1, true);
    else game.toggleMenu();
    return;
  }
  if (game.importer.active) {
    if (e.code === 'Enter' && !e.repeat && game.importer.recording) {
      e.preventDefault();
      game.importer.action('stop');
    }
    return;
  }
  const stage = game.arcade.active ? game.arcade : game.rival.active ? game.rival : game.rescuer.active ? game.rescuer : null;
  if (stage) {
    if (e.code === 'Enter' && !e.repeat) {
      e.preventDefault();
      stage.action('again');
    }
    return;
  }
  if (game.performer.active) {
    // The letters are piano keys now, so only Enter speaks to the page.
    if (e.code === 'Enter' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      document.querySelector<HTMLElement>('#p-controls .main, #p-controls [data-act="loop"]')?.click();
    }
    return;
  }
  if (game.choice.active) {
    // Holding a key down is one answer, not ten. Only the arrows may run on.
    if (e.repeat ? e.code.startsWith('Arrow') && game.choice.key(e.code) : game.choice.key(e.code)) e.preventDefault();
    return;
  }
  if (game.menuOpen) {
    if (busyField(e.target) && !(e.target instanceof HTMLInputElement && /^Arrow(Up|Down)$/.test(e.code))) return;
    if (game.menuKey(e.code)) e.preventDefault();
    return;
  }
  if (!e.repeat && game.hurry()) return e.preventDefault();
  if (!game.inWorld) return;
  const way = WAYS[e.code];
  if (way) {
    game.stick.add(way);
    e.preventDefault();
  } else if (!e.repeat && ['KeyE', 'Enter', 'NumpadEnter', 'Space'].includes(e.code)) {
    e.preventDefault(); // or the same press would also answer the first question
    game.interact();
  } else if (['Minus', 'NumpadSubtract', 'Equal', 'NumpadAdd'].includes(e.code)) zoom(/Sub|Minus/.test(e.code) ? 0.92 : 1.08);
  else if (!e.repeat && (e.code === 'KeyM' || e.code === 'KeyI')) game.toggleMenu();
  else if (!e.repeat && e.code === 'KeyP') void game.daily();
}, true);
addEventListener('keyup', (e) => {
  const way = WAYS[e.code];
  if (way) game.stick.delete(way);
});
addEventListener('blur', () => game.stick.clear());
function zoom(by: number): void {
  save.zoom = view.zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom * by));
  store();
}
$('world').addEventListener('wheel', (e) => {
  e.preventDefault(); // a trackpad pinch must not zoom the page as well
  if (game.inWorld) zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.002));
}, { passive: false });
$('world').addEventListener('pointerdown', (e) => {
  audio.resume();
  game.clickAt(e.clientX, e.clientY);
});
document.addEventListener('pointerdown', () => game.hurry());
// Letters are piano keys only while there is something to play. Elsewhere they walk.
connectComputerKeyboard(onMidi, () => game.performer.active || game.arcade.active || game.rival.active || game.rescuer.active || setup.listening || game.importer.recording);

void connectMidi(onMidi, (names) => {
  setup.ports = names;
  const found = names.map(detectProfile).find(Boolean);
  // Only choose for the player when they have not chosen yet.
  if (found && firstRun && save.profileId === 'computer') setup.useProfile(found.id);
  badges(names.length > 0 && (found !== undefined || save.profileId !== 'computer'));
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
      view.load(Object.values(SCENES).flatMap((s) => (s.later ? [s.art, s.later.art] : [s.art]))),
      audio.load((p) => ($('loading').textContent = `Tuning the piano, ${Math.round(p * 100)}%`)),
      document.fonts.load('46px "Noto Music"', '\u266A').catch(() => {}),
    ]);
  } catch {
    $('loading').textContent = 'Some pictures did not load. Check your connection and reload the page.';
    return;
  }
  $('loading').hidden = true;
  start.innerHTML = save.rpg.started
    ? `<button class="main" data-start="on">Continue</button>${save.rpg.flags.mill ? '<button data-start="daily">Five minutes with Kit</button>' : ''}<button data-start="new">New adventure</button>`
    : '<button class="main" data-start="on">Begin</button>';
  start.querySelector('button')!.focus({ preventScroll: true });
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
    void game.begin(b.dataset.start === 'new', b.dataset.start === 'daily');
  });
}
void boot();
if (import.meta.env.MODE === 'e2e') Object.assign(window, { __view: view, __game: game }); // lets the browser test aim its clicks
