const WIDE = 100
const HIGH = 32
const EDGE = 3

type TrendLineProps = { values: number[]; floor?: number }

export function TrendLine({ values, floor = 0 }: TrendLineProps) {
  if (values.length === 0) return null
  const top = Math.max(...values, floor)
  const line = values.map((value, i) => {
    const x = (WIDE * i) / (values.length - 1)
    const y = HIGH - EDGE - ((HIGH - 2 * EDGE) * Math.max(0, value - floor)) / (top - floor || 1)
    return `${x},${y}`
  })
  return (
    <svg
      aria-hidden
      data-bar=""
      viewBox={`0 0 ${WIDE} ${HIGH}`}
      preserveAspectRatio="none"
      className="wipes h-6 max-w-20 min-w-0 flex-1 self-end overflow-visible"
    >
      <polygon
        points={`0,${HIGH} ${line.join(' ')} ${WIDE},${HIGH}`}
        className="fill-current opacity-15"
      />
      <polyline
        points={line.join(' ')}
        vectorEffect="non-scaling-stroke"
        strokeWidth={1.5}
        className="fill-none stroke-current"
      />
    </svg>
  )
}
