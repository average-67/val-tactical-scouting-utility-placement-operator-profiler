import type { AssistPair, Player } from '@/api/generated'
import { HeatCell } from '@/components/shared/charts/heat-cell'
import { Block } from '@/components/shared/layout/block'
import { NameTag } from '@/components/shared/charts/pair-table'
import { Table } from '@/components/ui/table'
import { pct } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'

type AssistGridProps = { players: Player[]; pairs: AssistPair[]; open?: string }

export function AssistGrid({ players, pairs, open }: AssistGridProps) {
  if (pairs.length === 0) return null
  const most = Math.max(1, ...pairs.map((p) => pct(p.kills)))
  const of = (killer: string, assister: string) =>
    pairs.find((p) => p.killer === killer && p.assister === assister)?.kills
  return (
    <Block
      mark="crosshair"
      title="Assists between players"
      lead="Each row: a player's kills, and who helped with them. A strong pair is worth keeping apart."
      sub="Kills of the row's player with an assist of the column's player, over every map of the window. A kill can have several helpers."
      few="kills"
    >
      <Table label="Who helps whom" className="min-w-[36rem] border-spacing-1 text-label">
        <thead>
          <tr>
            <th scope="col" className="text-left text-caption font-normal text-muted-foreground">
              Kill by
            </th>
            {players.map(({ name }) => (
              <th key={name} scope="col" className="font-medium">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map(({ name: killer, agents }) => (
            <tr key={killer} aria-current={killer === open || undefined}>
              <th scope="row" className="pr-2 text-left font-medium">
                <NameTag name={killer} agent={agents[0]?.agent} />
              </th>
              {players.map(({ name: assister }) => {
                const share = of(killer, assister)
                return (
                  <td key={assister}>
                    {killer === assister ? (
                      <span aria-hidden className="block text-center text-faint">
                        ·
                      </span>
                    ) : (
                      <HeatCell
                        share={share}
                        depth={share && pct(share) / most}
                        tip={
                          share &&
                          shareCard(`${assister} helps ${killer}`, share, { unit: 'kills' })
                        }
                      />
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </Table>
    </Block>
  )
}
