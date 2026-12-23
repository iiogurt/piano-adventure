/**
 * How even the player's own beat was, from 0 to 1. There is no clock to chase:
 * the tempo is taken from the playing, so slow and steady scores full marks.
 */
export function steadiness(onsets: number[], beats: number[]): number | null {
  const perBeat: number[] = [];
  for (let i = 1; i < onsets.length; i++) {
    const b = beats[i - 1];
    const gap = onsets[i]! - onsets[i - 1]!;
    if (b && gap > 0) perBeat.push(gap / b);
  }
  if (perBeat.length < 3) return null;
  const sorted = [...perBeat].sort((a, b) => a - b);
  const typical = sorted[sorted.length >> 1]!;
  const drift = perBeat.reduce((sum, g) => sum + Math.min(1, Math.abs(g - typical) / typical), 0) / perBeat.length;
  return Math.max(0, 1 - drift * 2);
}

export class TapTempo {
  private taps: number[] = [];
  /** Returns beats a minute from the second tap on. A pause of two seconds starts again. */
  tap(ms: number): number | null {
    if (ms - (this.taps.at(-1) ?? ms) > 2000) this.taps = [];
    this.taps = [...this.taps, ms].slice(-5);
    if (this.taps.length < 2) return null;
    const bpm = (60000 * (this.taps.length - 1)) / (this.taps.at(-1)! - this.taps[0]!);
    return Number.isFinite(bpm) ? Math.round(Math.min(200, Math.max(30, bpm))) : null;
  }
}
