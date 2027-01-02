import { useNotice } from '@/hooks/screen/use-notice'
import { rem } from '@/lib/app/grow'
import { FINE } from '@/lib/app/winter/winter-art'

export type Bulb = readonly [x: number, y: number]

const COLOURS = [1, 2, 3, 4].map((n) => `var(--snow-bulb-${n})`)
const STRINGS = 3
const PATTERNS = ['twinkle', 'chase', 'steady']

type StringProps = { bulbs: readonly Bulb[]; of: number }

const Bulbs = ({ bulbs, of }: StringProps) =>
  bulbs.map(
    ([x, y], i) =>
      i % STRINGS === of && (
        <path key={i} fill={COLOURS[i % COLOURS.length]} d={`M${x} ${y}h1v1h-1z`} />
      ),
  )

const usePattern = (live: boolean) => {
  const clicks = useNotice((s) => s.clicks)
  return live ? PATTERNS[clicks % PATTERNS.length] : 'steady'
}

type LightsProps = {
  bulbs: readonly Bulb[]
  size: readonly [width: number, height: number]
  live: boolean
}

export function Lights({ size: [width, height], live, bulbs }: LightsProps) {
  const pattern = usePattern(live)
  return Array.from({ length: STRINGS }, (_, of) => (
    <svg
      key={of}
      data-lights={pattern}
      data-string={of}
      width={rem(width * FINE)}
      height={rem(height * FINE)}
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 overflow-visible"
    >
      <Bulbs bulbs={bulbs} of={of} />
    </svg>
  ))
}
