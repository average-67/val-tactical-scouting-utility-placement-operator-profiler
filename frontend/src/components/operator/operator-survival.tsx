import { usePlayers } from '@/api/generated'
import { fought } from '@/components/players/fights-data'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { AgentIcon } from '@/components/shared/agent-icon'
import { useLineup } from '@/hooks/use-lineup'
import { ok } from '@/lib/query/api'
import { live } from '@/lib/stats/shapes'

type OperatorSurvivalProps = { team: string; window?: string; map?: string }

/** Who keeps the most expensive gun alive, of those who held it. */
export function OperatorSurvival({ team, window, map }: OperatorSurvivalProps) {
  const { player } = useLineup()
  const players = ok(usePlayers(team, { window, map }).data)?.players ?? []
  const held = fought(players).flatMap((p) => {
    const share = p.operator_survival
    return share && live(share) ? [{ p, share }] : []
  })
  if (held.length === 0) return null
  return (
    <Block
      mark="scope"
      title="Who lives with the Operator?"
      lead="Longer bar: they survive more of the rounds they hold it."
      sub="Rounds they were not killed in, out of the rounds they held the Operator at the end of the buy phase. The line is all other players."
    >
      <BarList
        items={held
          .toSorted((a, b) => b.share.total - a.share.total)
          .map(({ p, share }) => ({
            key: p.name,
            label: p.name,
            icon: p.agents[0] && <AgentIcon name={p.agents[0].agent} size={32} />,
            share,
            link: player(p.name, map),
            ref: p.league_operator_survival ?? undefined,
          }))}
      />
    </Block>
  )
}
