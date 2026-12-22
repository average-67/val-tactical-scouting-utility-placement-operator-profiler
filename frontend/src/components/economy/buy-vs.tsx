import type { BuyVs } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BUYS, buyGrid, vsTint } from './economy-data'

type BuyVsBlockProps = { vs: BuyVs[] }

const lower = (s: string) => s.toLowerCase()

function Cell({ c }: { c?: BuyVs }) {
  if (!c || !live(c.won)) return <td className="h-16 rounded-sm bg-track text-faint">—</td>
  const tint = vsTint(c)
  const few = isSmall(c.won)
  const tip = `${BUY[c.buy]} against a ${lower(BUY[c.against])}: won ${c.won.count} of ${c.won.total} (${percentOf(c.won)}%)${
    live(c.league)
      ? `, the league ${percentOf(c.league)}% (${c.league.count} of ${c.league.total})`
      : ''
  }${few ? '. Too few rounds to read.' : ''}`
  return (
    <Tip tip={tip}>
      <td
        tabIndex={0}
        className={`h-16 min-w-24 rounded-sm px-1 tabular-nums focus-visible:outline-2 focus-visible:outline-ring ${few ? 'text-muted-foreground opacity-60' : ''}`}
        style={{
          background: `color-mix(in oklab, var(--${tint?.tone ?? 'positive'}) ${few ? 0 : (tint?.mix ?? 0)}%, var(--track))`,
        }}
      >
        <span className="block text-section font-semibold">{percentOf(c.won)}%</span>
        <span className="block text-caption text-muted-foreground">
          {few ? 'too few: ' : 'won '}
          {c.won.count} of {c.won.total}
        </span>
      </td>
    </Tip>
  )
}

// Buy against buy as a 3x3, tinted by the gap to the league.
export function BuyVsBlock({ vs }: BuyVsBlockProps) {
  const grid = buyGrid(vs)
  if (grid.every((r) => r.every((c) => !c))) return null
  return (
    <Block
      title="What wins against what?"
      sub="Overtime is left out."
      lead="Left: their buy. Top: the enemy's. Green: they win more than the league, red: less."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Rounds won by their buy and the opponent's buy</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                Their buy / opponent's
              </th>
              {BUYS.map((b) => (
                <th key={b} scope="col" className="text-label font-medium">
                  vs {lower(BUY[b])}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BUYS.map((b, i) => (
              <tr key={b}>
                <th scope="row" className="pr-2 text-left font-medium">
                  {BUY[b]}
                </th>
                {grid[i].map((c, j) => (
                  <Cell key={BUYS[j]} c={c} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  )
}
