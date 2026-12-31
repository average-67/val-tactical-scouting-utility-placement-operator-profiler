import { usePlayers } from '@/api/generated'
import { fought } from '@/components/players/fights/fights-data'
import { PlayerName } from '@/components/shared/layout/names'
import { Ring } from '@/components/shared/charts/ring'
import { Block } from '@/components/shared/layout/block'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { useLineup } from '@/hooks/data/use-lineup'
import { ok } from '@/lib/query/api'
import { Share } from '@/components/shared/charts/share'
import { isSmall, live } from '@/lib/stats/shapes'

type OperatorSurvivalProps = { team: string; window?: string; map?: string }

export function OperatorSurvival({ team, window, map }: OperatorSurvivalProps) {
  const { player } = useLineup()
  const players = ok(usePlayers(team, { window, map }).data)?.players ?? []
  const held = fought(players).flatMap((p) => {
    const share = p.operator_survival
    return share && live(share) ? [{ p, share }] : []
  })
  if (held.length === 0) return null
  const byRounds = held.toSorted((a, b) => b.share.total - a.share.total)
  const enough = byRounds.filter(({ share }) => !isSmall(share))
  const few = byRounds.filter(({ share }) => isSmall(share))
  return (
    <Block
      mark="scope"
      title="Who lives with it?"
      lead="More of the ring: they survive more of the rounds they hold it."
      sub="Rounds they were not killed in, out of the rounds they held the Operator at the end of the buy phase. The long tick is all other players."
    >
      <div className="fill flex flex-col gap-4">
        <div className="flex grow flex-wrap items-center justify-around gap-4">
          {enough.map(({ p, share }) => (
            <Ring
              key={p.name}
              label={p.name}
              mark={<PlayerFlag handle={p.name} />}
              share={share}
              league={p.league_operator_survival}
              unit="rounds"
              go={player(p.name, map)}
            />
          ))}
        </div>
        {few.length > 0 && (
          <ul aria-label="Too few rounds to say" className="flex flex-wrap gap-x-5 gap-y-2">
            {few.map(({ p, share }) => (
              <li key={p.name} className="flex items-center gap-2 text-label text-muted-foreground">
                {p.agents[0] && <AgentIcon name={p.agents[0].agent} player={p.name} size={24} />}
                <PlayerName name={p.name} map={map} />
                <Share share={share} unit="rounds" percent />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Block>
  )
}
