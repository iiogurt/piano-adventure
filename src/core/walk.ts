/**
 * Walking in a painted scene that is seen from above at an angle. The feet stay
 * where they land because the legs follow the ground covered, never the clock.
 */
/** How much shorter the ground looks going away from us than going sideways. */
export const GROUND = 0.62;

/** Clockwise from walking towards us: S, SE, E, NE, N, NW, W, SW. */
export type Dir = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** Which drawn row a direction uses. The left half is the right half mirrored. */
export const rowOf = (d: Dir): { row: number; flip: boolean } => (d <= 4 ? { row: d, flip: false } : { row: 8 - d, flip: true });

/** The angle on the ground, in eighths of a turn. */
const eighths = (dx: number, dy: number): number => ((Math.atan2(dx, dy / GROUND) * 4) / Math.PI + 8) % 8;
export function dirOf(dx: number, dy: number, now?: Dir): Dir {
  const a = eighths(dx, dy);
  if (now !== undefined) {
    // Stay on the present row until clearly past the border, so a path along it does not flicker.
    const off = Math.abs(((a - now + 12) % 8) - 4);
    if (off < 0.68) return now;
  }
  return (Math.round(a) % 8) as Dir;
}
/** One step of turning, the short way round. */
export function turn(now: Dir, want: Dir): Dir {
  const d = (want - now + 8) % 8;
  return (d === 0 ? now : (now + (d <= 4 ? 1 : 7)) % 8) as Dir;
}
/** Length on the ground of a step on the screen. */
export const ground = (dx: number, dy: number): number => Math.hypot(dx, dy / GROUND);

/** A sheet of walking frames: column 0 stands, the others are one full stride of both feet. */
export interface Gait { frames: number; w: number; h: number; feet: number; tall: number; stride: number; /** Strides in a second at an easy walk. */ cadence?: number; /** The moment of the stride to set off from. */ start?: number }
/** Measured in the drawings: how far the planted foot travels back during one stride. */
export const ILO: Gait = { frames: 34, w: 229, h: 401, feet: 376, tall: 360, stride: 262 };
export const KIT: Gait = { frames: 21, w: 246, h: 219, feet: 201, tall: 196, stride: 128 };

/** The part of a stride covered by a step, for a figure drawn `height` tall. */
export const strides = (g: Gait, height: number, dx: number, dy: number): number => ground(dx, dy) / ((g.stride * height) / g.tall);
