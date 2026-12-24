import type { AudioEngine } from './engine';

/** The recorded cues. They are written in tools/score/music.mjs, where the tempo and the bars live too. */
export const CUES = { valley: { bpm: 66, bars: 16 }, village: { bpm: 72, bars: 16 }, bridge: { bpm: 56, bars: 12 }, hollow: { bpm: 48, bars: 8 }, marsh: { bpm: 63, bars: 16 }, mere: { bpm: 50, bars: 8 }, wood: { bpm: 66, bars: 16 }, crown: { bpm: 54, bars: 8 }, peaks: { bpm: 69, bars: 16 }, eyrie: { bpm: 52, bars: 8 }, tide: { bpm: 60, bars: 16 }, light: { bpm: 50, bars: 8 }, palace: { bpm: 63, bars: 16 }, hall: { bpm: 52, bars: 8 }, fair: { bpm: 92, bars: 16 }, battle: { bpm: 96, bars: 16 }, boss: { bpm: 108, bars: 16 } } as const;
export type CueId = keyof typeof CUES;
const PARTS = ['base', 'tune', 'full'] as const;
type Take = { id: CueId; gain: GainNode; parts: GainNode[]; buffers: AudioBuffer[]; next: number; pass: number; sources: Set<AudioBufferSourceNode> };

/** Which parts sound. The orchestra gathers as the isle wakes, or as a creature calms. */
export function mix(cue: CueId, awake: number, calm: number, pass: number): [number, number, number] {
  if (cue === 'boss') return [1, 1, calm > 0.6 ? 1 : 0];
  if (cue === 'battle') return [1, 1, calm > 0.35 ? 0.9 : 0];
  // Before anyone is helped the tune only visits, every other time round.
  return [1, awake >= 1 || pass % 2 === 1 ? 1 : 0, awake >= 2 ? 1 : 0];
}

/** Plays the music of the scene: three recordings that run together and are mixed live. */
export class Score {
  /** From 0 to 3, how much of the isle is awake. */
  awake = 0;
  /** From 0 to 1, how calm the creature is. */
  calm = 0;
  private want: CueId | null = null;
  private now: Take | null = null;
  private loading = false;
  /** Three cues stay ready: the place, the encounter in it, and its great turn. */
  private ready = new Map<CueId, AudioBuffer[]>();

  constructor(private audio: AudioEngine) {
    setInterval(() => void this.plan(), 200);
  }
  to(cue: CueId): void {
    this.want = cue;
    void this.plan();
  }

  private async plan(): Promise<void> {
    const { ctx } = this.audio;
    if (!this.want || ctx.state !== 'running') return;
    if (this.now?.id !== this.want && !this.loading) {
      const id = this.want;
      this.loading = true;
      const buffers = await this.fetch(id).catch(() => null);
      this.loading = false;
      if (id !== this.want) return;
      this.leave();
      if (buffers) this.start(id, buffers);
      else this.want = null; // play on without music rather than ask again five times a second
    }
    const n = this.now;
    if (!n) return;
    const t = ctx.currentTime;
    const cue = CUES[n.id];
    if (n.next < t) n.next = t + 0.05; // after the tab slept
    if (n.next < t + 0.6) {
      for (const [i, buffer] of n.buffers.entries()) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(n.parts[i]!);
        src.start(n.next); // the last chord rings into the next round
        n.sources.add(src);
        src.onended = () => n.sources.delete(src);
      }
      n.next += (cue.bars * 240) / cue.bpm;
      n.pass++;
    }
    mix(n.id, this.awake, this.calm, n.pass - 1).forEach((v, i) => n.parts[i]!.gain.setTargetAtTime(v, t, 1.4));
  }
  private start(id: CueId, buffers: AudioBuffer[]): void {
    const { ctx } = this.audio;
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + (id === 'battle' || id === 'boss' ? 0.6 : 2));
    const levels = mix(id, this.awake, this.calm, 0);
    const parts = PARTS.map((_, i) => {
      const g = ctx.createGain();
      g.gain.value = levels[i]!;
      g.connect(gain);
      return g;
    });
    gain.connect(this.audio.music);
    this.now = { id, gain, parts, buffers, next: t + 0.08, pass: 0, sources: new Set() };
  }
  private leave(): void {
    const n = this.now;
    this.now = null;
    if (!n) return;
    const t = this.audio.ctx.currentTime;
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setTargetAtTime(0, t, 0.5);
    n.sources.forEach((s) => s.stop(t + 3));
    setTimeout(() => n.gain.disconnect(), 3500);
  }
  private async fetch(id: CueId): Promise<AudioBuffer[]> {
    let b = this.ready.get(id);
    if (!b) {
      b = await Promise.all(PARTS.map(async (p) => {
        const res = await fetch(`./music/${id}-${p}.mp3`);
        if (!res.ok) throw new Error(`No music for ${id}`);
        return this.audio.ctx.decodeAudioData(await res.arrayBuffer());
      }));
    }
    this.ready.delete(id);
    this.ready.set(id, b);
    while (this.ready.size > 3) this.ready.delete(this.ready.keys().next().value!);
    return b;
  }
}
