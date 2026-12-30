import { ChartKind, type TipChart } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { LeagueLine } from './marks'

export function TipChartView({ chart }: { chart: TipChart }) {
  if (chart.kind !== ChartKind.bars) return null
  return (
    <div className="grid gap-[5px]">
      {chart.bars.map((bar, i) => (
        <span key={i} className="relative block h-bar rounded-full bg-track">
          <span
            className={cn(
              'tip-grow absolute inset-y-0 left-0 rounded-full',
              bar.look ?? 'bg-bar',
              bar.few && 'opacity-few',
            )}
            style={{ width: `${bar.part}%` }}
          />
          {bar.line !== undefined && <LeagueLine at={bar.line} />}
        </span>
      ))}
    </div>
  )
}
