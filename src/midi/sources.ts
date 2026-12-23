import { parseMidi, type MidiEvent } from './parse';

export type Listener = (event: MidiEvent, portName: string) => void;
export type MidiState = 'unsupported' | 'blocked' | 'ready';

/** Listens to every connected MIDI input, and picks up devices plugged in later. */
export async function connectMidi(listen: Listener, portsChanged: (names: string[]) => void): Promise<MidiState> {
  if (!navigator.requestMIDIAccess) return 'unsupported';
  let access: MIDIAccess;
  try {
    access = await navigator.requestMIDIAccess();
  } catch {
    return 'blocked';
  }
  const attach = () => {
    const names: string[] = [];
    for (const port of access.inputs.values()) {
      if (port.state !== 'connected') continue;
      const name = port.name ?? 'MIDI input';
      names.push(name);
      port.onmidimessage = (m) => {
        const event = m.data && parseMidi(m.data);
        if (event) listen(event, name);
      };
    }
    portsChanged(names);
  };
  access.onstatechange = attach;
  attach();
  return 'ready';
}

const KEY_CODES = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon'];

/** Lets someone without a controller try the game. Shift plays loudly. */
export function connectComputerKeyboard(listen: Listener, enabled: () => boolean): void {
  const held = new Set<string>();
  const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'SELECT' || (t instanceof HTMLInputElement && t.type !== 'checkbox'));
  addEventListener('keydown', (e) => {
    if (!enabled() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    const i = KEY_CODES.indexOf(e.code);
    if (i < 0 && (e.code !== 'Space' || e.target instanceof HTMLButtonElement)) return;
    e.preventDefault();
    held.add(e.code);
    if (i < 0) listen({ type: 'cc', channel: 0, controller: 64, value: 127 }, 'Computer keyboard');
    else listen({ type: 'noteOn', channel: 0, note: 60 + i, velocity: e.shiftKey ? 105 : 45 }, 'Computer keyboard');
  });
  const release = (code: string) => {
    if (!held.delete(code)) return;
    const i = KEY_CODES.indexOf(code);
    if (i < 0) listen({ type: 'cc', channel: 0, controller: 64, value: 0 }, 'Computer keyboard');
    else listen({ type: 'noteOff', channel: 0, note: 60 + i }, 'Computer keyboard');
  };
  addEventListener('keyup', (e) => {
    if (held.has(e.code)) e.preventDefault();
    release(e.code);
  });
  addEventListener('blur', () => [...held].forEach(release));
}
