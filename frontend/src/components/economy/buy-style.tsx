import { ArrowDown, ArrowUp } from 'lucide-react'
import type { BuyStyle } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Hint } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block, Note } from '@/components/shared/layout'
import { LEAGUE_LINE, Legend } from '@/components/shared/legend'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { isFaded, solid } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BUY_LIMIT, BUYS, STYLE_ROWS, styleEnds } from './economy-data'

type BuyStyleBlockProps = { style: BuyStyle[] }

const END = {
  best: { Arrow: ArrowUp, look: 'text-positive', words: 'Their best against the league.' },
  worst: { Arrow: ArrowDown, look: 'text-negative', words: 'Their worst against the league.' },
} as const

type TileProps = { s: BuyStyle; ends: ReturnType<typeof styleEnds> }

function Tile({ s, ends }: TileProps) {
  return (
    <BarList
      stacked
      nameLine={false}
      items={STYLE_ROWS.map((r) => {
        const is = (x?: { buy: string; key: string }) => x?.buy === s.buy && x.key === r.key
        const mark = is(ends.best) ? END.best : is(ends.worst) ? END.worst : undefined
        const league = s[`league_${r.key}`]
        return {
          key: r.key,
          name: `${BUY[s.buy]}, ${r.label.toLowerCase()}`,
          label: (
            <span className={mark && 'font-medium'}>
              {r.label}
              {mark && (
                <mark.Arrow
                  aria-hidden
                  strokeWidth={3.5}
                  className={`ml-1 inline size-4 align-[-0.225em] ${mark.look}`}
                />
              )}
            </span>
          ),
          hint: mark?.words,
          unit: r.unit,
          share: s[r.key],
          ref: solid(league) ? league : undefined,
          text: <Share share={s[r.key]} unit={r.unit} percent compact />,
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
      sub="Per buy: rounds won, rounds with the first kill, attack rounds planted in the first 40 s, rounds with an Operator. The test icon is for rounds won only."
      lead="The white line is the league. Arrow up: their best against it. Arrow down: their worst. Operators are not judged."
      aside={<HoldsUp row={row('overview_economy_across_events')} unit="rounds" />}
    >
      <Legend items={[LEAGUE_LINE]} few={few && 'rounds'} />
      <div className="grid gap-3 md:grid-cols-3">
        {BUYS.map((b) => {
          const s = style.find((x) => x.buy === b)
          return (
            <section key={b} aria-label={BUY[b]} className="rounded-md bg-raised p-3">
              <h3 className="mb-3 text-section font-semibold">
                <Hint tip={BUY_LIMIT[b]}>{BUY[b]}</Hint>
              </h3>
              {s ? <Tile s={s} ends={ends} /> : <Note>No rounds with this buy.</Note>}
            </section>
          )
        })}
      </div>
    </Block>
  )
}
