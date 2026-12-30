import type { Player } from '@/api/generated'
import { HeatCell } from '@/components/shared/heat-cell'
import { Block } from '@/components/shared/layout'
import { PlayerName } from '@/components/shared/names'
import { NAME_CELL, NameTag } from '@/components/shared/pair-table'
import { Table } from '@/components/ui/table'
import { oneBar } from '@/lib/stats/tip-bar'
import { shareCard } from '@/lib/stats/tip-cards'
import { cn } from '@/lib/utils'
import { BIG_COLUMNS, bigRoundsGrid, CLUTCHES, COLUMN_HEAT, MULTIKILLS } from './big-rounds-data'

const GROUP_STARTS: number[] = [MULTIKILLS.length, MULTIKILLS.length + CLUTCHES.length]
const split = (i: number) => GROUP_STARTS.includes(i) && 'border-l'

type BigRoundsBlockProps = { players: Player[] }

export function BigRoundsBlock({ players }: BigRoundsBlockProps) {
  const rows = bigRoundsGrid(players)
  if (rows.every((r) => r.cells.every((c) => !c))) return null
  return (
    <Block
      mark="skull"
      title="Key rounds"
      lead="How many rounds each player got several kills, won as the last alive, planted or defused."
      sub="2K is a round with two kills. 1v2 is a round won as the last alive against two. Point at a number to see out of how many rounds."
    >
      <Table>
        <caption className="sr-only">Key rounds by player</caption>
        <thead>
          <tr>
            <th scope="col" className={NAME_CELL}>
              Player
            </th>
            {BIG_COLUMNS.map((c, i) => (
              <th key={c} scope="col" className={cn('px-2', split(i))}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row" className={NAME_CELL}>
                <NameTag name={r.name} agent={r.agent}>
                  <PlayerName name={r.name} />
                </NameTag>
              </th>
              {r.cells.map((c, i) => (
                <td key={BIG_COLUMNS[i]} className={cn('h-14 px-2', split(i))}>
                  <HeatCell
                    sm
                    share={c?.share}
                    tip={
                      c
                        ? oneBar(
                            shareCard(r.name, c.share, {
                              sub: c.what,
                              unit: 'rounds',
                            }),
                            c.share,
                          )
                        : undefined
                    }
                    heat={COLUMN_HEAT[i]?.heat}
                    depth={c?.share.count ? COLUMN_HEAT[i]?.depth : 0}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </Block>
  )
}
