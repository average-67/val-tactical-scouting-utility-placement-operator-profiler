import { ArrowDown, ArrowUp } from 'lucide-react'
import type { BuyStyle, Share } from '@/api/generated'
import { Hint } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block } from '@/components/shared/layout'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { isSmall, live, percentOf, shareText, solid } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { BUYS, STYLE_ROWS, styleEnds } from './economy-data'
import { LeagueLine } from '@/components/shared/bars'

type BuyStyleBlockProps = { style: BuyStyle[] }

const END = {
  best: { Arrow: ArrowUp, look: 'text-chart-2', words: 'Their best against the league.' },
  worst: { Arrow: ArrowDown, look: 'text-negative', words: 'Their worst against the league.' },
} as const

type RowProps = {
  label: string
  unit: string
  mine: Share
  league: Share
  buy: string
  end?: keyof typeof END
  dim: boolean
}

function Row({ label, unit, mine, league, buy, end, dim }: RowProps) {
  const mark = end && END[end]
  const tip = live(mine)
    ? `${buy}, ${label.toLowerCase()}: ${shareText(mine, unit)}${
        solid(league) ? `, the league ${shareText(league, unit)}` : ''
      }${isSmall(mine) ? '. Too few rounds to read.' : ''}${mark ? `. ${mark.words}` : ''}`
    : `${buy}, ${label.toLowerCase()}: no rounds`
  return (
    <li>
      <Hint wide tip={tip}>
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              'text-label',
              mark ? 'font-medium text-foreground' : 'text-muted-foreground',
            )}
          >
            {label}
          </span>
          <span
            className={cn('tabular-nums', isSmall(mine) ? 'text-muted-foreground' : 'font-medium')}
          >
            {mark && (
              <mark.Arrow
                aria-hidden
                strokeWidth={3.5}
                className={cn('mr-1 inline size-4 align-[-0.225em]', mark.look)}
              />
            )}
            {solid(mine) ? `${percentOf(mine)}%` : '—'}
          </span>
        </div>
        <div className="relative mt-1.5 h-2 rounded-full bg-track">
          {live(mine) && (
            <span
              className="absolute inset-y-0 left-0 block rounded-full bg-bar"
              style={{ width: `${percentOf(mine)}%`, opacity: dim || isSmall(mine) ? 0.5 : 1 }}
            />
          )}
          {solid(league) && <LeagueLine at={percentOf(league)} />}
        </div>
        <div aria-hidden className="mt-1 text-caption">
          &nbsp;
        </div>
      </Hint>
    </li>
  )
}

export function BuyStyleBlock({ style }: BuyStyleBlockProps) {
  const { row } = useAccuracyRows()
  if (style.length === 0) return null
  const { best, worst } = styleEnds(style)
  return (
    <Block
      mark="credits"
      title="Stats by buy"
      sub="Per buy: rounds won, rounds with the first kill, attack rounds planted in the first 40 s, rounds with an Operator. The test icon is for rounds won only."
      lead="The white line is the league. Arrow up: their best against it. Arrow down: their worst. Operators are not judged."
      aside={<HoldsUp row={row('overview_economy_across_events')} unit="rounds" />}
    >
      <div className="grid gap-x-6 gap-y-6 md:grid-cols-3">
        {BUYS.map((b) => {
          const s = style.find((x) => x.buy === b)
          return (
            <section key={b} aria-label={BUY[b]}>
              <h3 className="mb-3 border-b pb-1 text-section font-semibold">{BUY[b]}</h3>
              {s ? (
                <ul className="space-y-3">
                  {STYLE_ROWS.map((r) => {
                    const is = (x?: { buy: string; key: string }) => x?.buy === b && x.key === r.key
                    const end = is(best) ? 'best' : is(worst) ? 'worst' : undefined
                    return (
                      <Row
                        key={r.key}
                        label={r.label}
                        unit={r.unit}
                        buy={BUY[b]}
                        end={end}
                        dim={!end && !!(best || worst)}
                        mine={s[r.key]}
                        league={s[`league_${r.key}`]}
                      />
                    )
                  })}
                </ul>
              ) : (
                <p className="text-muted-foreground">No rounds with this buy.</p>
              )}
            </section>
          )
        })}
      </div>
    </Block>
  )
}
