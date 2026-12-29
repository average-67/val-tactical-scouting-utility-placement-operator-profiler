export const HEAT_RAMP = ['var(--heat-1)', 'var(--heat-2)', 'var(--heat-3)', 'var(--heat-4)']

const stopOf = (colour: string, i: number) =>
  `color-mix(in oklab, ${colour} ${i === 0 ? 55 : 100}%, transparent) ${(100 * i) / (HEAT_RAMP.length - 1)}%`

type HeatLegendProps = { max: number | string; unit: string }

export const HeatLegend = ({ max, unit }: HeatLegendProps) => (
  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
    <span>fewer</span>
    <span
      aria-hidden
      className="h-bar w-44 rounded-full bg-track"
      style={{ backgroundImage: `linear-gradient(90deg, ${HEAT_RAMP.map(stopOf).join(', ')})` }}
    />
    <span>
      more: up to {max} {unit}
    </span>
  </div>
)
