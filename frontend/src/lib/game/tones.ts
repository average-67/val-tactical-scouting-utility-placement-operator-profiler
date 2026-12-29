import type { GlyphName } from './glyphs'

export const TONES = ['gold', 'orange', 'pink', 'violet', 'blue', 'cyan', 'green'] as const
export type Tone = (typeof TONES)[number]

/** The colour of a tile comes from its mark, so one subject has one colour on every page. */
export const TONE: Record<GlyphName, Tone> = {
  crosshair: 'orange',
  spike: 'orange',
  scope: 'violet',
  smoke: 'violet',
  flash: 'gold',
  shield: 'blue',
  ban: 'pink',
  credits: 'gold',
  pin: 'cyan',
  skull: 'pink',
  clock: 'green',
  scissors: 'cyan',
}
