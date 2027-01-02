import { LEVELS, sizeOf } from '@/lib/map/dots'

const levels = Array.from({ length: LEVELS }, (_, i) => i + 1)
const fade = (colour: string) =>
  levels.map((i) => `color-mix(in oklab, ${colour} ${40 + 10 * i}%, var(--card))`)

export const HEAT_RAMP = levels.map((i) => `var(--heat-${i})`)
export const MORE_RAMP = fade('var(--chart-1)')
export const FEWER_RAMP = fade('var(--chart-2)')

type HeatLegendProps = { most: string }

export const HeatLegend = ({ most }: HeatLegendProps) => (
  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
    <span>fewer</span>
    <span aria-hidden className="flex items-center gap-1">
      {HEAT_RAMP.map((background, i) => (
        <span
          key={background}
          className="aspect-square"
          style={{ background, width: `${sizeOf(i + 1)}rem` }}
        />
      ))}
    </span>
    <span>more: up to {most}</span>
  </div>
)
