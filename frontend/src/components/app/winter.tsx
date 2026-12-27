import { useAccess, useBackgroundEffects } from '@/lib/app/theme'
import { CELL, COLS, LEFT, type Part, RIGHT, ROWS, SNOWMAN_PARTS } from '@/lib/app/winter-art'

const WINTER = [11, 0, 1] // December to February

const draw = (parts: Part[]) =>
  parts.map(({ ink, d }) => <path key={ink} d={d} fill={`var(--snow-${ink})`} />)

const PIXELS = {
  width: COLS * CELL,
  height: ROWS * CELL,
  viewBox: `0 0 ${COLS} ${ROWS}`,
  shapeRendering: 'crispEdges',
  className: 'shrink-0',
} as const

/** Winter only, with the Snow switch: snow on the corners of the page head, and a snowman. */
export function Winter() {
  const snow = useBackgroundEffects((s) => s.snow)
  const still = useAccess((s) => s.still)
  if (!snow || still || !WINTER.includes(new Date().getMonth())) return null
  return (
    <div
      aria-hidden
      data-winter
      className="pointer-events-none absolute -inset-x-[3px] -top-6 z-[1] flex print:hidden"
    >
      <div className="hidden flex-1 overflow-hidden sm:flex">
        <svg {...PIXELS}>{draw(LEFT)}</svg>
      </div>
      <div className="flex flex-1 justify-end overflow-hidden">
        <svg {...PIXELS}>
          {draw(RIGHT)}
          <g className="hidden lg:block">{draw(SNOWMAN_PARTS)}</g>
        </svg>
      </div>
    </div>
  )
}
