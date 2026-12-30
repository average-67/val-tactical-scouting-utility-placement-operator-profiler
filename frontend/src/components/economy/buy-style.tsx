import type { BuyStyle } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block, Note } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { LeagueBeside } from '@/components/shared/league'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { isFaded, solid } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BuyCard } from './buy-card'
import { EndLabel } from './end-label'
import { BUY_GUN, BUY_LIMIT, BUYS, endAt, type Ends, STYLE_ROWS, styleEnds } from './economy-data'

type BuyStyleBlockProps = { style: BuyStyle[] }

type TileProps = { s: BuyStyle; ends: Ends }

function Tile({ s, ends }: TileProps) {
  return (
    <BarList
      stacked
      items={STYLE_ROWS.map((r) => {
        const { end, hint } = endAt(ends, s.buy, r.key)
        const league = s[`league_${r.key}`]
        return {
          key: r.key,
          name: `${BUY[s.buy]}, ${r.label.toLowerCase()}`,
          label: <EndLabel end={end}>{r.label}</EndLabel>,
          hint,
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
  const ends = styleEnds(style)
  const few = style.some((s) => STYLE_ROWS.some((r) => isFaded(s[r.key])))
  return (
    <Block
      mark="credits"
      title="Stats by buy"
      sub="Per buy: rounds won, rounds with the first kill, attack rounds planted in the first 40 s. The test icon is for rounds won only."
      lead="The white line is the league. Arrow up: their best against it. Arrow down: their worst."
      test={<HoldsUp row={row('overview_economy_across_events')} unit="rounds" />}
    >
      {few && <Legend items={[]} few="rounds" />}
      <div className="grid gap-3 @lg:grid-cols-3">
        {BUYS.map((b) => {
          const s = style.find((x) => x.buy === b)
          return (
            <BuyCard key={b} title={BUY[b]} gun={BUY_GUN[b]} tip={BUY_LIMIT[b]}>
              {s ? <Tile s={s} ends={ends} /> : <Note>No rounds with this buy.</Note>}
            </BuyCard>
          )
        })}
      </div>
    </Block>
  )
}
