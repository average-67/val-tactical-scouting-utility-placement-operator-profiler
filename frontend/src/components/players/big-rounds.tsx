import { Table } from '@/components/ui/table'
import { Fragment } from 'react'
import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { HeatCell } from '@/components/shared/heat-cell'
import { Hint } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { gamesLine, tip } from '@/lib/stats/tip'
import { BIG_COLUMNS, bigRoundsGrid, CLUTCHES, columnTops, MULTIKILLS } from './big-rounds-data'

type BigRoundsBlockProps = { players: Player[] }

const Gap = () => <td aria-hidden className="w-4 min-w-4" />

const GROUPS = [
  {
    label: 'Multikills/rounds',
    span: MULTIKILLS.length,
    tip: 'Rounds with that many kills.',
  },
  {
    label: 'Clutches/rounds',
    span: CLUTCHES.length,
    tip: 'Rounds won out of rounds played as the last player alive against that many.',
  },
  {
    label: 'Spike/rounds',
    span: 2,
    tip: 'Plants: attack rounds with the spike planted. Defuses: defence rounds with it defused.',
  },
]

export function BigRoundsBlock({ players }: BigRoundsBlockProps) {
  const rows = bigRoundsGrid(players)
  if (rows.every((r) => r.cells.every((c) => !c))) return null
  const tops = columnTops(rows)
  const starts = [MULTIKILLS.length, MULTIKILLS.length + CLUTCHES.length]
  return (
    <Block
      mark="skull"
      title="Key rounds"
      lead="Redder: more often than the rest of the team."
      sub="How often each player gets several kills, wins as the last alive, plants and defuses."
    >
      <div className="overflow-x-auto">
        <Table className="w-full min-w-[860px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Key rounds by player</caption>
          <thead>
            <tr>
              <td />
              {GROUPS.map((g, i) => (
                <Fragment key={g.label}>
                  {i > 0 && <Gap />}
                  <th
                    scope="colgroup"
                    colSpan={g.span}
                    className="rounded-sm bg-raised/75 px-2 py-1.5 text-[calc(15px*var(--fs,1))] font-semibold"
                  >
                    <Hint tip={g.tip}>{g.label}</Hint>
                  </th>
                </Fragment>
              ))}
            </tr>
            <tr>
              <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                Player
              </th>
              {BIG_COLUMNS.map((c, i) => (
                <Fragment key={c}>
                  {starts.includes(i) && <Gap />}
                  <th scope="col" className="text-label font-medium">
                    {c}
                  </th>
                </Fragment>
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
                  <Fragment key={BIG_COLUMNS[i]}>
                    {starts.includes(i) && <Gap />}
                    <HeatCell
                      share={c?.share}
                      top={tops[i]}
                      tip={c ? tip(`${r.name}: ${c.what}`, gamesLine(c.share, 'rounds')) : ''}
                      empty
                    />
                  </Fragment>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Block>
  )
}
