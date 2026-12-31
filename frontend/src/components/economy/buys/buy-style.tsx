import type { BuyStyle } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { Block, Note } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
import { LeagueBeside } from '@/components/shared/pictures/league'
import { Share } from '@/components/shared/charts/share'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { isFaded, solid } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BuyCard } from './buy-card'
import { BUY_GUN, BUY_LIMIT, BUYS, STYLE_ROWS } from '@/components/economy/economy-data'

type BuyStyleBlockProps = { style: BuyStyle[] }

type TileProps = { s: BuyStyle }

function Tile({ s }: TileProps) {
  return (
    <BarList
      stacked
      items={STYLE_ROWS.map((r) => {
        const league = s[`league_${r.key}`]
        return {
          key: r.key,
          name: `${BUY[s.buy]}, ${r.label.toLowerCase()}`,
          label: r.label,
          unit: r.unit,
          fill: r.fill,
          share: s[r.key],
          ref: solid(league) ? league : undefined,
          text: (
            <>
              <Share share={s[r.key]} unit={r.unit} percent compact />
              <LeagueBeside league={league} />
            </>
          ),
        }
      })}
    />
  )
}

export function BuyStyleBlock({ style }: BuyStyleBlockProps) {
  const { row } = useAccuracyRows()
  if (style.length === 0) return null
  const few = style.some((s) => STYLE_ROWS.some((r) => isFaded(s[r.key])))
  return (
    <Block
      mark="credits"
      title="Stats by buy"
      sub="Per buy: rounds won, rounds with the first kill, attack rounds planted in the first 40 s. The test icon is for rounds won only."
      lead="The white line is the league."
      test={<HoldsUp row={row('overview_economy_across_events')} unit="rounds" />}
    >
      {few && <Legend items={[]} few="rounds" />}
      <div className="grid gap-3 @lg:grid-cols-3">
        {BUYS.map((b) => {
          const s = style.find((x) => x.buy === b)
          return (
            <BuyCard key={b} title={BUY[b]} gun={BUY_GUN[b]} tip={BUY_LIMIT[b]}>
              {s ? <Tile s={s} /> : <Note>No rounds with this buy.</Note>}
            </BuyCard>
          )
        })}
      </div>
    </Block>
  )
}
