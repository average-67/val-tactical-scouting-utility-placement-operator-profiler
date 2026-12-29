import { Side } from '@/api/generated'
import { MapSide } from '@/components/map/use-map-view'
import { spotKeep } from '@/components/spots/spots-data'
import { Hero } from '@/components/shared/hero'
import { EmptyState } from '@/components/shared/section'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { splash } from '@/lib/game/head-art'
import { portrait } from '@/lib/game/val-assets'
import { abilityTitle } from '@/lib/map/layer'
import { GREY_UNDER, numberOf, xOfN } from '@/lib/stats/shapes'
import { headlineSpot, noCellWhy, utilityLines } from './utility-data'
import type { Removal, UtilityView } from './utility-data'

type ViewProps = { v: UtilityView }

type NoAbilityProps = ViewProps & { map: string; remove: Removal[] }

export function NoAbility({ v, map, remove }: NoAbilityProps) {
  const { ability, rowsAll, base, drawn, againstName } = v
  const noCell = !!ability && !rowsAll.some((r) => r.ability === ability)
  return (
    <EmptyState
      what={noCell ? `No ${abilityTitle(ability)} cell to draw` : 'No ability for these filters'}
      why={
        noCell
          ? noCellWhy({ ability, hasRow: false, drawn, againstName })
          : `${base.length}/${rowsAll.length} abilities on ${mapTitle(map)} match every filter above.`
      }
      remove={remove}
    />
  )
}

/** The spot they come back to most, and whose it is. */
export function UtilityHero({ v }: ViewProps) {
  const { rows, allowed, map, spotsOut, side = MapSide.both, agent, player, ability } = v
  const kept = (spotsOut?.spots ?? []).filter(spotKeep({ side, agent, player, ability }))
  const theirs = side === MapSide.both ? kept.filter((x) => x.side === Side.defender) : kept
  const spot = headlineSpot(rows, theirs) ?? headlineSpot(rows, kept)
  const [line] = utilityLines(v.lines.filter((l) => allowed.has(l.row.ability)))
  const who = spot?.agent ?? rows[0]?.agent
  return (
    <Hero
      mark="smoke"
      title={
        spot?.side === Side.attacker ? 'What do they set up first?' : 'What should you clear first?'
      }
      lead="The spot they come back to most."
      name={spot?.callout ?? (who ? capitalise(who) : 'No favourite')}
      note={
        spot &&
        `${capitalise(sideWord(spot.side))}, ${spot.owner ?? spot.players[0] ?? capitalise(spot.agent)}`
      }
      ground={map && splash(map)}
      figure={who && portrait(who)}
      stats={
        spot && [
          { label: 'Rounds there', ...numberOf(spot.rounds, 'rounds') },
          ...(spot.league.total > 0
            ? [{ label: 'The league', ...numberOf(spot.league, 'rounds') }]
            : []),
          ...(spot.median_s === null || spot.timed.count < GREY_UNDER
            ? []
            : [
                {
                  label: 'Usually at',
                  value: `${Math.round(spot.median_s)} s`,
                  sample: xOfN(spot.timed, 'casts'),
                },
              ]),
        ]
      }
    >
      {spot ? (
        `Expect ${capitalise(spot.agent)}'s ${abilityTitle(spot.ability).toLowerCase()} at ${spot.callout} on ${sideWord(spot.side)}.`
      ) : line ? (
        <>
          {line.lead} {line.rest}
        </>
      ) : (
        'No ability here is placed often enough to name a favourite.'
      )}
    </Hero>
  )
}
