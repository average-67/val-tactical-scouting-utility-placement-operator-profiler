import { glyphCells } from '@/lib/app/glyph'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { cn } from '@/lib/utils'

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

type MarkArtProps = { name: GlyphName; size?: string }

export const MarkArt = ({ name, size = 'size-20' }: MarkArtProps) => (
  <span
    data-tone={TONE[name]}
    className="absolute inset-0 grid items-center justify-items-end pr-[14%]"
  >
    <Glyph name={name} className={cn('turn relative text-tone [--by:0deg]', size)} />
  </span>
)
