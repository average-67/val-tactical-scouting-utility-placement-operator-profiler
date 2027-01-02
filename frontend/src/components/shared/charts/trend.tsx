import type { HeroStat } from '@/components/shared/cards/hero'
import { numberOf, pct, type Share } from '@/lib/stats/shapes'
import { trendCard, type TrendPoint } from '@/lib/stats/trend'

const WIDE = 79
const HIGH = 24

type TrendLineProps = { values: number[]; floor?: number }

export function TrendLine({ values, floor = 0 }: TrendLineProps) {
  if (values.length === 0) return null
  const top = Math.max(...values, floor)
  const step = WIDE / values.length
  const line = values.map((value, i) => {
    const y = HIGH - 4 - ((HIGH - 4) * Math.max(0, value - floor)) / (top - floor || 1)
    return `${i ? 'L' : 'M'}${i * step} ${y}H${(i + 1) * step}`
  })
  return (
    <svg
      aria-hidden
      data-bar=""
      viewBox={`0 0 ${WIDE} ${HIGH}`}
      preserveAspectRatio="none"
      className="wipes h-6 w-20 min-w-0 self-end"
    >
      <path d={`${line.join('')}V${HIGH}H0Z`} className="fill-current" />
    </svg>
  )
}

export const trendStat = (
  label: string,
  share: Share,
  unit: string,
  points: TrendPoint[],
): HeroStat => ({
  label,
  ...numberOf(share, unit),
  trend: <TrendLine values={points.map((p) => pct(p.share))} />,
  ...(points.length > 0 && { tip: trendCard(label, share, unit, points) }),
})
