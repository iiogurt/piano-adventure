export type Touch = 'soft' | 'medium' | 'loud';
/** Velocity limits. They differ between keyboards and hands, so the game measures them. */
export interface TouchRange { softMax: number; loudMin: number }
export const DEFAULT_TOUCH: TouchRange = { softMax: 58, loudMin: 88 };

export const touchOf = (velocity: number, r: TouchRange): Touch =>
  velocity <= r.softMax ? 'soft' : velocity >= r.loudMin ? 'loud' : 'medium';

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Null when the two sets are too close to tell apart, so the player can try again. */
export function calibrateTouch(soft: number[], loud: number[]): TouchRange | null {
  if (!soft.length || !loud.length) return null;
  const lo = median(soft);
  const hi = median(loud);
  if (hi - lo < 15) return null;
  return { softMax: Math.round(lo + (hi - lo) * 0.35), loudMin: Math.round(lo + (hi - lo) * 0.7) };
}
