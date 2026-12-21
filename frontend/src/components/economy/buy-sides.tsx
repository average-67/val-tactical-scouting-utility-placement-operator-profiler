import type { BuyShare, Side } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { SideDot } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { percentOf } from '@/lib/stats/shapes'
import { BUY, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { BUY_FILL, sideMix } from './economy-data'

type BarProps = { rows: BuyShare[]; league?: boolean; thin?: boolean }

// One stacked bar over eco, half and full; the segment tooltip gives the full numbers.
function Stack({ rows, league, thin }: BarProps) {
  return (
    <div className={cn('flex gap-0.5 overflow-hidden rounded-full bg-track', thin ? 'h-2' : 'h-7')}>
      {rows.map((b) => {
        const s = league ? b.league : b.rounds
        if (s.total === 0 || s.count === 0) return null
        const pct = percentOf(s)
        return (
          <Tip
            key={b.buy}
            tip={`${BUY[b.buy]}: ${s.count} of ${s.total} rounds (${pct}%)${league ? ', every other team' : `, the league ${percentOf(b.league)}%`}`}
          >
            <span
              tabIndex={0}
              className={cn(
                'flex items-center justify-center text-label font-medium text-background focus-visible:outline-2 focus-visible:outline-ring',
                BUY_FILL[b.buy],
                league && 'opacity-60',
              )}
              style={{ width: `${(100 * s.count) / s.total}%` }}
            >
              {!thin && pct >= 10 && `${pct}%`}
            </span>
          </Tip>
        )
      })}
    </div>
  )
}

function SideRow({ side, rows }: { side: Side; rows: BuyShare[] }) {
  const total = rows[0].rounds.total
  return (
    <li>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="flex items-center gap-2 font-medium">
          <SideDot side={side} />
          {SIDE_LABEL[side]}
        </span>
        <span className="text-label text-muted-foreground">{total} rounds after the pistol</span>
      </div>
      <Stack rows={rows} />
      <div className="mt-1">
        <Stack rows={rows} league thin />
      </div>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-label text-muted-foreground">
        {rows.map((b) => (
          <li key={b.buy}>
            {BUY[b.buy]}: <Share share={b.rounds} unit="rounds" percent />, league{' '}
            {percentOf(b.league)}%
          </li>
        ))}
      </ul>
    </li>
  )
}

type BuySidesBlockProps = { mix: BuyShare[] }

export function BuySidesBlock({ mix }: BuySidesBlockProps) {
  const sides = (['attacker', 'defender'] as const).flatMap((side) => {
    const rows = sideMix(mix, side)
    return rows.length ? [{ side, rows }] : []
  })
  if (sides.length === 0) return null
  return (
    <Block
      title="How do they spend on each side?"
      sub="Each bar is the team's rounds after the pistol round on that side, split by buy. The thin bar under it is every other team. A record of what they did; it repeats only in part."
    >
      <ul className="space-y-5">
        {sides.map(({ side, rows }) => (
          <SideRow key={side} side={side} rows={rows} />
        ))}
      </ul>
      <p className="mt-4 flex flex-wrap items-center gap-3 text-caption text-faint">
        {(['eco', 'half', 'full'] as const).map((k) => (
          <span key={k}>
            <span aria-hidden className={cn('mr-1 inline-block size-2', BUY_FILL[k])} />
            {BUY[k]}
          </span>
        ))}
        <span>Thin bar: every other team</span>
      </p>
    </Block>
  )
}
