import type { BuyKind, BuyShare, Side } from '@/api/generated'
import { Hint } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { Stack } from '@/components/shared/stack'
import { SideDot } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { isSmall, percentText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { BUY, SIDE_LABEL } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { BUY_FILL, BUY_LIMIT, sideMix } from './economy-data'

const BUY_TEXT: Record<BuyKind, string> = {
  pistol: 'text-background',
  eco: 'text-background',
  half: 'text-foreground',
  full: 'text-background [[data-theme=light]_&]:text-foreground',
}

const partOf = (b: BuyShare) => ({ key: b.buy, fill: `${BUY_FILL[b.buy]} ${BUY_TEXT[b.buy]}` })

const limitOf = (buy: BuyKind) => (buy === 'pistol' ? undefined : BUY_LIMIT[buy])

const teamPart = (b: BuyShare) => ({
  ...partOf(b),
  count: b.rounds.count,
  text: isSmall(b.rounds) ? undefined : percentText(b.rounds),
  tip: tip(
    BUY[b.buy],
    gamesLine(b.rounds, 'rounds'),
    againstLine(b.rounds, b.league, undefined, 'rounds'),
    limitOf(b.buy),
  ),
})

const leaguePart = (b: BuyShare) => ({
  ...partOf(b),
  count: b.league.count,
  tip: tip(`${BUY[b.buy]}, the league`, gamesLine(b.league, 'rounds'), limitOf(b.buy)),
})

function SideRow({ side, rows }: { side: Side; rows: BuyShare[] }) {
  const total = rows[0].rounds.total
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
          <span className="text-label text-muted-foreground">{unitCount(total, 'rounds')}</span>
        </Hint>
      </div>
      <Stack
        parts={rows.map(teamPart)}
        total={total}
        league={{ parts: rows.map(leaguePart), total: rows[0].league.total }}
      />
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
      <Legend
        items={[
          ...(['eco', 'half', 'full'] as const).map((k) => ({
            name: BUY[k],
            look: BUY_FILL[k],
            tip: BUY_LIMIT[k],
          })),
          { name: 'League, the thin bar', look: 'h-1! bg-chart-5 opacity-60' },
        ]}
      />
      <ul className="grid gap-6 @2xl:grid-cols-2">
        {sides.map(({ side, rows }) => (
          <SideRow key={side} side={side} rows={rows} />
        ))}
      </ul>
    </Block>
  )
}
