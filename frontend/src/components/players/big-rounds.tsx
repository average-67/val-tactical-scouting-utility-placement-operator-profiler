import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { HeatCell } from '@/components/shared/heat-cell'
import { Block } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { gamesLine, tip } from '@/lib/stats/tip'
import { BIG_COLUMNS, bigRoundsGrid, CLUTCHES, columnTops, MULTIKILLS } from './big-rounds-data'

type BigRoundsBlockProps = { players: Player[] }

const GROUPS = [
  { label: 'Multikills', span: MULTIKILLS.length },
  { label: 'Clutches won', span: CLUTCHES.length },
  { label: 'Spike', span: 2 },
]

export function BigRoundsBlock({ players }: BigRoundsBlockProps) {
  const rows = bigRoundsGrid(players)
  if (rows.every((r) => r.cells.every((c) => !c))) return null
  const tops = columnTops(rows)
  return (
    <Block
      mark="skull"
      title="Who carries the big rounds?"
      sub="Multikills: rounds with that many kills. Clutches: rounds won out of rounds played as the last player alive against that many. Plants: attack rounds with the spike planted. Defuses: defence rounds with it defused."
      lead="Redder: more often than the rest of the team."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Big rounds by player</caption>
          <thead>
            <tr>
              <td />
              {GROUPS.map((g) => (
                <th
                  key={g.label}
                  colSpan={g.span}
                  className="text-label font-normal text-muted-foreground"
                >
                  {g.label}
                </th>
              ))}
            </tr>
            <tr>
              <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                Player
              </th>
              {BIG_COLUMNS.map((c) => (
                <th key={c} scope="col" className="text-label font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row" className="pr-2 text-left font-medium whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    {r.agent && <AgentIcon name={r.agent} size={20} />}
                    <span>
                      <PlayerFlag handle={r.name} />
                      {r.name}
                    </span>
                  </span>
                </th>
                {r.cells.map((c, i) => (
                  <HeatCell
                    key={BIG_COLUMNS[i]}
                    share={c?.share}
                    top={tops[i]}
                    tip={c ? tip(`${r.name}: ${c.what}`, gamesLine(c.share, 'rounds')) : ''}
                    empty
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
