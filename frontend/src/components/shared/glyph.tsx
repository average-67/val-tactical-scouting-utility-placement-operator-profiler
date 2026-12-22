import { glyphCells } from '@/lib/app/glyph'
import type { GlyphName } from '@/lib/game/glyphs'

type GlyphProps = { name: GlyphName; className?: string }

export const Glyph = ({ name, className = 'size-9' }: GlyphProps) => (
  <svg aria-hidden viewBox="0 0 9 9" shapeRendering="crispEdges" className={className}>
    <path
      fill="currentColor"
      d={glyphCells(name)
        .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
        .join('')}
    />
  </svg>
)
