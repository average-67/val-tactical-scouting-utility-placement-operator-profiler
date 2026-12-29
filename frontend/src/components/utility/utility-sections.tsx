import { AccuracyKind, Side, type Spot } from '@/api/generated'
import { HoldsUp } from '@/components/shared/holds-up'
import { utilityCalls } from '@/components/start/answer-calls'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { teamTarget } from '@/lib/nav/nav'
import { MapSide } from '@/components/map/use-map-view'
import { spotKeep } from '@/components/spots/spots-data'
import { Hero } from '@/components/shared/hero'
import { AgentName, PlayerName } from '@/components/shared/names'
import { EmptyState } from '@/components/shared/section'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { splash } from '@/lib/game/head-art'
import { portrait } from '@/lib/game/val-assets'
import { abilityTitle } from '@/lib/map/layer'
import { GREY_UNDER, numberOf, percentText, solid, xOfN } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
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

/** The spot of the headline, and the ones it was picked from. */
function firstSpot({ rows, spotsOut, side: asked, agent, player, ability }: UtilityView) {
  const side = asked ?? MapSide.both
  const kept = (spotsOut?.spots ?? []).filter(spotKeep({ side, agent, player, ability }))
  const theirs = side === MapSide.both ? kept.filter((x) => x.side === Side.defender) : kept
  return { kept, spot: headlineSpot(rows, theirs) ?? headlineSpot(rows, kept) }
}

/** The next spots after the headline, on its side, each with its piece of the map. */
export function useNextSpots(v: UtilityView) {
  const { row } = useAccuracyRows()
  const { kept, spot } = firstSpot(v)
  if (!v.map || !v.spotsOut || !spot) return []
  const page = (ability: string) =>
    teamTarget(v.team, 'utility', { window: v.window, map: v.map, side: v.side, ability })
  const found: Spot[] = [spot]
  for (let i = 0; i < 2; i++) {
    const others = kept.filter(
      (s) => s.side === spot.side && !found.some((f) => f.ability === s.ability),
    )
    const one = headlineSpot(v.rows, others)
    if (one) found.push(one)
  }
  return found
    .slice(1)
    .flatMap((s) => utilityCalls({ ...v.spotsOut!, spots: [s] }, v.map!, s.side, page))
    .map((call) => ({
      name: spot.side === Side.attacker ? 'Then expect' : 'Then clear',
      call: { ...call, test: <HoldsUp row={row(AccuracyKind.spots_own)} /> },
    }))
}

/** The spot they come back to most, and whose it is. */
export function UtilityHero({ v }: ViewProps) {
  const { rows, allowed, map } = v
  const { spot } = firstSpot(v)
  const [line] = utilityLines(v.lines.filter((l) => allowed.has(l.row.ability)))
  const who = spot?.agent ?? rows[0]?.agent
  const owner = spot?.owner ?? spot?.players[0]
  return (
    <Hero
      mark="smoke"
      title={
        spot?.side === Side.attacker ? 'What do they set up first?' : 'What should you clear first?'
      }
      lead="The spot they come back to most."
      name={spot?.callout ?? (who ? <AgentName name={who} map={map} /> : 'No favourite')}
      note={
        spot && (
          <>
            {capitalise(sideWord(spot.side))},{' '}
            {owner ? (
              <PlayerName name={owner} map={map} />
            ) : (
              <AgentName name={spot.agent} map={map} />
            )}
          </>
        )
      }
      ground={map && splash(map)}
      figure={who && portrait(who)}
      stats={
        spot && [
          {
            label: 'Rounds there',
            ...numberOf(spot.rounds, 'rounds'),
            league: solid(spot.league) ? `league ${percentText(spot.league)}` : undefined,
            tip: tip(
              'Rounds there',
              gamesLine(spot.rounds, 'rounds'),
              againstLine(spot.rounds, spot.league, undefined, 'rounds'),
            ),
          },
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
