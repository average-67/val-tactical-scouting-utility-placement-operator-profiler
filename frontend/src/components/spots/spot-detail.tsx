import type { AbilityRow, GameRef, Share as ShareValue, Spot } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { GamesPopover } from '@/components/shared/games-popover'
import type { GameItem } from '@/components/shared/games-popover'
import { Share } from '@/components/shared/share'
import { useTeamList } from '@/hooks/use-teams'
import { abilityTitle } from '@/lib/map/layer'
import { shortDate } from '@/lib/text/history-text'
import { BUY, capitalise, sideWord } from '@/lib/text/format'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

const BUY_ORDER = ['pistol', 'eco', 'half', 'full'] as const

export const gameItems = (refs: GameRef[], nameOf: (slug: string) => string): GameItem[] =>
  refs.map((g, i) => ({
    id: `${g.date}|${g.opponent}|${g.map_no}|${i}`,
    label: `${g.date ? shortDate(g.date) : 'date unknown'} vs ${nameOf(g.opponent)}${g.map_no ? `, map ${g.map_no}` : ''}`,
  }))

// One row per round type: the spot's rounds of that type over the team's rounds of that type.
function BuySplit({ by }: { by: NonNullable<Spot['by_buy']> }) {
  const rows = BUY_ORDER.flatMap((k) => (by[k] ? [[k, by[k] as ShareValue] as const] : []))
  if (rows.length === 0) return null
  return (
    <ul className="grid gap-1">
      {rows.map(([k, s]) => (
        <li key={k} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3">
          <span>{BUY[k]}</span>
          <span className="h-2 rounded-sm bg-muted" aria-hidden>
            <span
              className={cn(
                'block h-full rounded-sm',
                isSmall(s) ? 'bg-muted-foreground/40' : 'bg-chart-1',
              )}
              style={{ width: `${s.total ? (100 * s.count) / s.total : 0}%` }}
            />
          </span>
          <Share share={s} unit="rounds" percent />
        </li>
      ))}
    </ul>
  )
}

type SpotDetailProps = { s: Spot; ability?: AbilityRow }

export function SpotDetail({ s, ability }: SpotDetailProps) {
  const { name } = useTeamList()
  const title = `${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()} on ${sideWord(s.side)}${s.callout ? `, near ${s.callout}` : ''}`
  return (
    <Block
      title={title}
      sub="Rounds of each buy type with a cast at this spot, of the team's rounds of that type."
    >
      <div className="grid gap-4 text-sm">
        <div>
          Rounds with this cast: <Share share={s.rounds} unit="rounds" percent />. Maps:{' '}
          {s.games?.length ? (
            <GamesPopover
              items={gameItems(s.games, name)}
              title={`Maps behind ${s.maps.count} of ${s.maps.total}`}
            >
              <Share share={s.maps} unit="maps" />
            </GamesPopover>
          ) : (
            <Share share={s.maps} unit="maps" />
          )}
        </div>
        {s.by_buy && <BuySplit by={s.by_buy} />}
        {s.aim && (
          <div>
            Aimed alike{s.aim.toward ? ` toward ${s.aim.toward}` : ''}:{' '}
            <Share share={s.aim.within} unit="casts" percent />.
            {s.aim.wall && (
              <>
                {' '}
                The dashed line is an estimated wall, {s.aim.wall.length_m} m along that aim: it is
                not where the wall landed. Rounds with this cast:{' '}
                <Share share={s.rounds} unit="rounds" />.
              </>
            )}
          </div>
        )}
        {s.check && (
          <div>
            Earlier events: <Share share={s.check.older} unit="rounds" percent />. Newest event:{' '}
            <Share share={s.check.newer} unit="rounds" percent />.
          </div>
        )}
        {ability?.games?.length ? (
          <div>
            Every {abilityTitle(ability.ability).toLowerCase()} cast on this map:{' '}
            <GamesPopover
              items={gameItems(ability.games, name)}
              title={`Maps behind ${ability.rounds.count} of ${ability.rounds.total} rounds`}
            >
              <Share share={ability.rounds} unit="rounds" />
            </GamesPopover>
          </div>
        ) : null}
      </div>
    </Block>
  )
}
