import type { Gait } from '../core/walk';

/** The walking sheets of the villagers, measured when the drawings were cut out. */
export const GAITS: Record<string, Gait> = {
  barto: { frames: 33, w: 164, h: 263, feet: 246, tall: 236, stride: 122, cadence: 0.62, start: 0.7 },
  brill: { frames: 33, w: 154, h: 270, feet: 251, tall: 236, stride: 159, cadence: 0.68, start: 0.33 },
  tarn: { frames: 33, w: 150, h: 269, feet: 250, tall: 236, stride: 151, cadence: 0.66, start: 0.58 },
  senn: { frames: 33, w: 168, h: 271, feet: 252, tall: 236, stride: 186, cadence: 0.62, start: 0.7 },
  wren: { frames: 33, w: 156, h: 321, feet: 303, tall: 236, stride: 154, cadence: 0.66, start: 0.03 },
  pim: { frames: 34, w: 156, h: 270, feet: 251, tall: 236, stride: 138, cadence: 0.86, start: 0.21 },
  tib: { frames: 33, w: 146, h: 268, feet: 250, tall: 236, stride: 133, cadence: 0.9, start: 0.58 },
};
