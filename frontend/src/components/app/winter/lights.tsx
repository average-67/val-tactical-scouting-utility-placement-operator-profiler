import { useId } from 'react'
import { useNotice } from '@/hooks/use-notice'
import { FINE, STAR } from '@/lib/app/winter-art'
import { cn } from '@/lib/utils'
import { Sprite } from './sprite'

/** A bulb on the grid of what it hangs on. */
export type Bulb = readonly [x: number, y: number]

const COLOURS = ['#ff4d5e', '#ffd24a', '#35e0c0', '#ff6fb5', '#5fb4ff']
const STRINGS = 3 // that light up in turn
const PATTERNS = ['twinkle', 'chase', 'steady']

type StringProps = {
  bulbs: readonly Bulb[]
  of: number
  /** cells wide and high */
  big?: number
}

/** The bulbs of one string: each a cell of light with its glow around it. */
const Bulbs = ({ bulbs, of, big = 1 }: StringProps) =>
  bulbs.map(
    ([x, y], i) =>
      i % STRINGS === of && (
        <g key={i} fill={COLOURS[i % COLOURS.length]}>
          <path
            opacity={0.35}
            d={`M${x - 1} ${y}h${big + 2}v${big}h${-big - 2}zM${x} ${y - 1}h${big}v${big + 2}h${-big}z`}
          />
          <path d={`M${x} ${y}h${big}v${big}h${-big}z`} />
        </g>
      ),
  )

/** Every click on the page changes how the lights go; they stand still for who wants no motion. */
const usePattern = (live: boolean, turn = 0) => {
  const clicks = useNotice((s) => s.clicks)
  return live ? PATTERNS[(clicks + turn) % PATTERNS.length] : 'steady'
}

type LightsProps = {
  bulbs: readonly Bulb[]
  size: readonly [width: number, height: number]
  live: boolean
  /** which pattern it starts with */
  turn?: number
}

export function Lights({ size: [width, height], live, turn, bulbs }: LightsProps) {
  const pattern = usePattern(live, turn)
  return Array.from({ length: STRINGS }, (_, of) => (
    <svg
      key={of}
      data-lights={pattern}
      data-string={of}
      width={width * FINE}
      height={height * FINE}
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 overflow-visible"
    >
      <Bulbs bulbs={bulbs} of={of} />
    </svg>
  ))
}

/** Gold, on top of a tree `width` cells wide. */
export const TreeStar = ({ width }: { width: number }) => (
  <span
    className="absolute"
    style={{ left: ((width - STAR[0].length) / 2) * FINE, top: -3 * FINE }}
  >
    <Sprite rows={STAR} />
  </span>
)

const SWAG = 48 // cells from hook to hook
const DEEP = 6
const SWAGS = 15 // until the colours and the strings start again
const hang = (x: number) => Math.round(DEEP * (1 - ((x % SWAG) / (SWAG / 2) - 1) ** 2))
const WIDE = SWAG * SWAGS
const WIRE = Array.from({ length: WIDE }, (_, x) => `M${x} ${hang(x)}h1v1h-1z`).join('')
const HUNG = Array.from({ length: SWAGS * 4 }, (_, i): Bulb => {
  const x = 5 + i * 12
  return [x, hang(x) + 1]
})

/** A string of lights along the top edge of a card. It lights up as a whole under the pointer. */
export function Garland({ live, className }: { live: boolean; className?: string }) {
  const id = useId()
  const pattern = usePattern(live)
  const layer = (name: string, of?: number) => (
    <svg
      key={name}
      data-lights={of === undefined ? undefined : pattern}
      data-string={of}
      className="absolute inset-0 size-full"
    >
      <pattern
        id={id + name}
        width={WIDE * FINE}
        height={20}
        patternUnits="userSpaceOnUse"
        patternContentUnits="userSpaceOnUse"
      >
        <g transform={`scale(${FINE})`} shapeRendering="crispEdges">
          {of === undefined ? (
            <path d={WIRE} fill="var(--snow-wire)" />
          ) : (
            <Bulbs bulbs={HUNG} of={of} big={2} />
          )}
        </g>
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id}${name})`} />
    </svg>
  )
  return (
    <div data-garland className={cn('h-5', live && 'pointer-events-auto', className)}>
      {layer('wire')}
      {Array.from({ length: STRINGS }, (_, of) => layer(`string${of}`, of))}
    </div>
  )
}
