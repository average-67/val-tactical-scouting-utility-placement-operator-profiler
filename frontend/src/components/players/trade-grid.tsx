import { HeatCell } from '@/components/shared/heat-cell'
import { Block } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import type { Player } from '@/api/generated'
import { live, percentOf } from '@/lib/stats/shapes'
import { tradeGrid } from './fights-data'

type TradeGridBlockProps = { players: Player[] }

// Each cell: how many of the row player's deaths the column player avenged within 5 s.
export function TradeGridBlock({ players }: TradeGridBlockProps) {
  const { cols, rows } = tradeGrid(players)
  const top = Math.max(
    1,
    ...rows.flatMap((r) => r.cells.flatMap((c) => (live(c) ? percentOf(c) : 0))),
  )
  if (rows.every((r) => r.cells.every((c) => !live(c)))) return null
  return (
    <Block
      title="Who trades for whom?"
      sub="Rows: the player who died. Columns: the teammate who killed their killer within 5 s. Darker is more of their deaths. A record, not a forecast."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Deaths traded, by who died and who traded</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                Died
              </th>
              {cols.map((c) => (
                <th key={c} scope="col" className="text-label font-medium">
                  <span className="inline-flex items-center gap-1">
                    <PlayerFlag handle={c} />
                    {c}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row" className="pr-2 text-left font-medium">
                  <span className="inline-flex items-center gap-1">
                    <PlayerFlag handle={r.name} />
                    {r.name}
                  </span>
                </th>
                {r.cells.map((c, i) => (
                  <HeatCell
                    key={cols[i]}
                    share={c}
                    top={top}
                    empty={cols[i] === r.name}
                    tip={
                      c
                        ? `${cols[i]} traded ${r.name}'s death in ${c.count} of ${c.total} deaths (${percentOf(c)}%)`
                        : ''
                    }
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  )
}
