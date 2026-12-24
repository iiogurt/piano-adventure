import type { Gait } from '../core/walk';

/** The walking sheets of the villagers, measured when the drawings were cut out. */
export const GAITS: Record<string, Gait> = {
  lark: { frames: 33, w: 162, h: 272, feet: 252, tall: 236, stride: 145, cadence: 0.84, start: 0.27 },
  barto: { frames: 33, w: 164, h: 263, feet: 246, tall: 236, stride: 122, cadence: 0.62, start: 0.7 },
  brill: { frames: 33, w: 154, h: 270, feet: 251, tall: 236, stride: 159, cadence: 0.68, start: 0.33 },
  tarn: { frames: 33, w: 150, h: 269, feet: 250, tall: 236, stride: 151, cadence: 0.66, start: 0.58 },
  senn: { frames: 33, w: 168, h: 271, feet: 252, tall: 236, stride: 186, cadence: 0.62, start: 0.7 },
  wren: { frames: 33, w: 156, h: 321, feet: 303, tall: 236, stride: 154, cadence: 0.66, start: 0.03 },
  pim: { frames: 34, w: 156, h: 270, feet: 251, tall: 236, stride: 138, cadence: 0.86, start: 0.21 },
  tib: { frames: 33, w: 146, h: 268, feet: 250, tall: 236, stride: 133, cadence: 0.9, start: 0.58 },
  hollis: { frames: 34, w: 154, h: 271, feet: 251, tall: 236, stride: 158, cadence: 0.62, start: 0.15 },
  quill: { frames: 33, w: 162, h: 273, feet: 253, tall: 236, stride: 165, cadence: 0.78, start: 0.39 },
  fenn: { frames: 33, w: 154, h: 257, feet: 242, tall: 236, stride: 110, cadence: 0.52, start: 0.97 },
  lin: { frames: 33, w: 156, h: 270, feet: 252, tall: 236, stride: 166, cadence: 0.62, start: 0.21 },
  rin: { frames: 34, w: 144, h: 270, feet: 252, tall: 236, stride: 148, cadence: 0.8, start: 0.32 },
  nima: { frames: 33, w: 150, h: 271, feet: 252, tall: 236, stride: 144, cadence: 0.86, start: 0.67 },
  marlo: { frames: 32, w: 150, h: 268, feet: 249, tall: 236, stride: 155, cadence: 0.62, start: 0.75 },
  nerea: { frames: 33, w: 148, h: 263, feet: 247, tall: 236, stride: 147, cadence: 0.64, start: 0.27 },
  maren: { frames: 33, w: 152, h: 272, feet: 253, tall: 236, stride: 150, cadence: 0.62, start: 0.52 },
  juno: { frames: 33, w: 150, h: 269, feet: 251, tall: 236, stride: 147, cadence: 0.76, start: 0.21 },
  odile: { frames: 33, w: 162, h: 268, feet: 250, tall: 236, stride: 143, cadence: 0.62, start: 0.48 },
  moss: { frames: 34, w: 156, h: 269, feet: 251, tall: 236, stride: 136, cadence: 0.58, start: 0.15 },
  vesper: { frames: 33, w: 154, h: 270, feet: 251, tall: 236, stride: 152, cadence: 0.58, start: 0.15 },
  perrin: { frames: 34, w: 152, h: 267, feet: 249, tall: 236, stride: 148, cadence: 0.8, start: 0.47 },
};
