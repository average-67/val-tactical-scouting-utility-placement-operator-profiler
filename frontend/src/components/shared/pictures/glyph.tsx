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

export const PIXEL_ART =
  'turn lean drop-shadow-[0.375rem_0.375rem_0_rgb(0_0_0/0.35)] [--by:4deg] [--turn:-5deg]'

type MarkArtProps = { name: GlyphName; size?: string }

export const MarkArt = ({ name, size = 'size-20' }: MarkArtProps) => (
  <span
    data-tone={TONE[name]}
    className="absolute inset-0 grid items-center justify-items-end pr-[14%]"
  >
    <Glyph name={name} className={cn(PIXEL_ART, 'relative text-tone', size)} />
  </span>
)
