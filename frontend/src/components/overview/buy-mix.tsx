import type { BuyRecord } from '@/api/generated'
import { BUY } from '@/lib/text/format'
import { cn } from '@/lib/utils'

export const FILL = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4']

type BuyMixProps = { economy: BuyRecord[] }

// One stacked bar: how the team's rounds split over the buy kinds, x of n under each.
export function BuyMix({ economy }: BuyMixProps) {
  const all = economy.reduce((n, b) => n + b.won.total, 0)
  if (all === 0) return null
  return (
    <div className="mb-4">
      <p className="mb-1 text-label text-muted-foreground">Rounds by buy</p>
      <div
        role="img"
        aria-label={`Rounds by buy: ${economy.map((b) => `${BUY[b.buy] ?? b.buy} ${b.won.total} of ${all} rounds`).join(', ')}`}
        className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-track"
      >
        {economy.map((b, i) => (
          <span
            key={b.buy}
            className={cn('block h-full', FILL[i % 4], b.won.total < 8 && 'opacity-40')}
            style={{ width: `${(100 * b.won.total) / all}%` }}
          />
        ))}
      </div>
    </div>
  )
}
