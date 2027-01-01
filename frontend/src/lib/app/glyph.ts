import { GLYPHS, type GlyphName } from '@/lib/game/glyphs'

export const glyphCells = (name: GlyphName) =>
  GLYPHS[name]
    .split(' ')
    .flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' ? [[x, y] as const] : [])))
