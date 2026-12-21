import type { AbilityRow } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { PickIcon } from '@/components/shared/pick-icon'
import { Share } from '@/components/shared/share'
import { Tip } from '@/components/shared/hint'
import { abilityTitle } from '@/lib/map/layer'
import { capitalise } from '@/lib/text/format'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { PlayerFlag } from '@/components/shared/player-flag'
import { roundPos } from './utility-data'

type AbilityTileProps = {
  r: AbilityRow
  on: boolean
  onHover: (a?: string) => void
}

// One ability: icon (the filter control), caster, share bar and the median cast time on a 0-100 s axis.
export function AbilityTile({ r, on, onHover }: AbilityTileProps) {
  const small = isSmall(r.rounds)
  const pct = r.rounds.total ? (100 * r.rounds.count) / r.rounds.total : 0
  return (
    <li
      onMouseEnter={() => onHover(r.ability)}
      onMouseLeave={() => onHover(undefined)}
      onFocus={() => onHover(r.ability)}
      onBlur={() => onHover(undefined)}
      className={cn(
        'grid gap-1.5 rounded-md p-2 hover:bg-accent-tint',
        on && 'bg-accent',
        small && 'opacity-60',
      )}
    >
      <div className="flex items-center gap-2">
        <PickIcon kind="ability" name={r.ability} size={32} />
        <div className="min-w-0">
          <p className="truncate">{abilityTitle(r.ability)}</p>
          <p className="flex items-center gap-1 text-caption text-muted-foreground">
            <AgentIcon name={capitalise(r.agent)} size={16} />
            {r.top_player && (
              <span className="truncate">
                <PlayerFlag handle={r.top_player} />
                {r.top_player}
              </span>
            )}
          </p>
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-track" aria-hidden>
        <div
          className={cn('h-full rounded-full', small ? 'bg-muted-foreground/40' : 'bg-bar')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <Share share={r.rounds} unit="rounds" percent />
      {r.median_t === null ? (
        <Tip tip="Under 2 maps">
          <span className="text-label text-faint">no median time</span>
        </Tip>
      ) : (
        <div>
          <div className="relative h-1 rounded-full bg-track" aria-hidden>
            <span
              className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-2"
              style={{ left: `${roundPos(r.median_t)}%` }}
            />
          </div>
          <p className="mt-0.5 flex justify-between text-caption text-faint">
            <span>0 s</span>
            <span className="xn">
              median {Math.round(r.median_t)} s, {r.timed.count} of {r.timed.total} casts
            </span>
            <span>100 s</span>
          </p>
        </div>
      )}
      {r.buy_phase.total > 0 && (
        <p className="text-caption text-muted-foreground">
          In buy phase: <Share share={r.buy_phase} unit="casts" percent compact />
        </p>
      )}
    </li>
  )
}
