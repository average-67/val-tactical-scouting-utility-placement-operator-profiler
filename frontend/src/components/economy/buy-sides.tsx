import { useState } from 'react'
import type { BuyKind, BuyShare, Side } from '@/api/generated'
import { Hint, Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { SideDot } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { isSmall, percentOf } from '@/lib/stats/shapes'
import { BUY, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { BUY_FILL, BUY_LIMIT, sideMix } from './economy-data'

const BUY_TEXT: Record<BuyKind, string> = {
  pistol: 'text-background',
  eco: 'text-background',
  half: 'text-foreground',
  full: 'text-background [[data-theme=light]_&]:text-foreground',
}

type BarProps = {
  rows: BuyShare[]
  chosen?: BuyKind
  onChoose: (buy?: BuyKind) => void
  league?: boolean
  thin?: boolean
}

function Stack({ rows, chosen, onChoose, league, thin }: BarProps) {
  return (
    <div className={cn('flex gap-0.5 bg-track', thin ? 'h-2.5' : 'h-14')}>
      {rows.map((b) => {
        const s = league ? b.league : b.rounds
        if (s.total === 0 || s.count === 0) return null
        const pct = percentOf(s)
        return (
          <Tip
            key={b.buy}
            side={league ? 'bottom' : 'top'}
            tip={
              <>
                {`${BUY[b.buy]}: ${s.count}/${s.total} rounds${isSmall(s) ? '' : ` (${pct}%)`}${league ? ', the league' : `, the league ${percentOf(b.league)}%`}`}
                {b.buy !== 'pistol' && <span className="block">{BUY_LIMIT[b.buy]}</span>}
              </>
            }
          >
            <span
              tabIndex={0}
              onPointerEnter={() => onChoose(b.buy)}
              onPointerLeave={() => onChoose()}
              className={cn(
                'flex min-w-fit items-center justify-center text-label font-medium transition-[opacity,margin] duration-(--dur) ease-(--ease) focus-visible:outline-2 focus-visible:outline-ring',
                BUY_TEXT[b.buy],
                BUY_FILL[b.buy],
                league && 'opacity-60',
                chosen === b.buy && (thin ? '-mb-1 hover:-mb-1.5' : '-my-0.5 hover:-my-[3px]'),
                chosen && chosen !== b.buy && 'opacity-40',
              )}
              style={{ width: `${(100 * s.count) / s.total}%` }}
            >
              {!thin && !isSmall(s) && `${pct}%`}
            </span>
          </Tip>
        )
      })}
    </div>
  )
}

function SideRow({ side, rows }: { side: Side; rows: BuyShare[] }) {
  const total = rows[0].rounds.total
  const [chosen, setChosen] = useState<BuyKind>()
  return (
    <li>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="flex items-center gap-2 font-medium">
          <SideDot side={side} />
          {SIDE_LABEL[side]}
        </span>
        <Hint
          tip={rows.map((b) => (
            <span key={b.buy} className="block">
              {BUY[b.buy]} <Share share={b.rounds} unit="rounds" percent compact />
            </span>
          ))}
        >
          <span className="text-label text-muted-foreground">{total} rounds</span>
        </Hint>
      </div>
      <Stack rows={rows} chosen={chosen} onChoose={setChosen} />
      <div className="mt-1">
        <Stack rows={rows} chosen={chosen} onChoose={setChosen} league thin />
      </div>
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
      mark="credits"
      title="Buys by side"
      sub="Rounds on that side, split by buy. Pistol rounds are not counted."
      lead="Thick bar: this team. Thin bar: the league."
    >
      <ul className="grid gap-6 @3xl:grid-cols-2">
        {sides.map(({ side, rows }) => (
          <SideRow key={side} side={side} rows={rows} />
        ))}
      </ul>
      <p className="mt-4 flex flex-wrap items-center gap-3 text-caption text-faint">
        {(['eco', 'half', 'full'] as const).map((k) => (
          <Hint key={k} tip={BUY_LIMIT[k]}>
            <span>
              <span aria-hidden className={cn('mr-1 inline-block size-2', BUY_FILL[k])} />
              {BUY[k]}
            </span>
          </Hint>
        ))}
      </p>
    </Block>
  )
}
