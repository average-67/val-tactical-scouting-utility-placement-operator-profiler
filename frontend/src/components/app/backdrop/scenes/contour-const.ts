export const CELL = 8
export const GAP = 0.55
export const DOT = 4
export const INK = 0.05
export const SHADE = { reach: 0.8, ink: 0.075 }
export const DRIFT = 0.0006
export const PACE = 0.375
export const RISE = { area: 350000, size: [120, 260], height: [3, 5], life: [7000, 9000] }
/** The ring of light a click sends out: its speed in px a ms, its width and how far it goes. */
export const RING = { pace: 0.55, width: 26, reach: 620 }
export const LIT = {
  reach: 180,
  wobble: [0.04, 0.02],
  line: 0.45,
  fill: 0.16,
  back: 0.002,
  fade: 200,
  step: 12,
  round: 4,
  min: 0.2,
  grow: 1500,
  oval: [0.6, 1],
  coast: 0.25,
  home: 0.15,
  slip: 0.5,
  settle: 30,
  glide: 300,
  lead: 0.06,
  slow: 0.5,
  fast: 700,
  shrink: 800,
}
