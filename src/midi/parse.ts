/** Turns raw MIDI bytes into typed events. Channels are 0-based here (MIDI channel 10 is 9). */
export type MidiEvent =
  | { type: 'noteOn'; channel: number; note: number; velocity: number }
  | { type: 'noteOff'; channel: number; note: number }
  | { type: 'cc'; channel: number; controller: number; value: number }
  | { type: 'pressure'; channel: number; value: number }
  | { type: 'pitchBend'; channel: number; value: number };

export function parseMidi(data: ArrayLike<number>): MidiEvent | null {
  const status = data[0];
  if (status === undefined || status < 0x80 || status >= 0xf0) return null;
  const channel = status & 0x0f;
  const a = data[1];
  const b = data[2];
  if (a === undefined) return null;
  const kind = status & 0xf0;
  if (kind === 0xd0) return { type: 'pressure', channel, value: a };
  if (b === undefined) return null;
  switch (kind) {
    case 0x90:
      return b === 0 ? { type: 'noteOff', channel, note: a } : { type: 'noteOn', channel, note: a, velocity: b };
    case 0x80:
      return { type: 'noteOff', channel, note: a };
    case 0xb0:
      return { type: 'cc', channel, controller: a, value: b };
    case 0xe0:
      return { type: 'pitchBend', channel, value: ((b << 7) | a) - 8192 };
    default:
      return null; // program change and polyphonic pressure are not used by the game
  }
}
