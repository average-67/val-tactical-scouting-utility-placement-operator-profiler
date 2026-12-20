import type { BuyRecord } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { BUY } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const FILL = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4']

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
        aria-label="Share of rounds by buy"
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
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-label">
        {economy.map((b, i) => (
          <li key={b.buy} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', FILL[i % 4])} />
            {BUY[b.buy] ?? b.buy}:{' '}
            <Share share={{ count: b.won.total, total: all }} unit="rounds" />
          </li>
        ))}
      </ul>
    </div>
  )
}
