import {
  AccuracyKind,
  Side,
  useMapsOperator,
  useOperator,
  useOverview,
  useSpots,
  useVetoPlan,
  VetoAction,
  VetoWho,
} from '@/api/generated'
import { Hero } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { MapName } from '@/components/shared/names'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useDetail, useTeamList } from '@/hooks/use-teams'
import { hunts } from '@/lib/forecast/hunts'
import { splash } from '@/lib/game/head-art'
import { portrait } from '@/lib/game/val-assets'
import { abilityTitle } from '@/lib/map/layer'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, shareText } from '@/lib/stats/shapes'
import { mapTotals, mapWithMost } from '@/lib/stats/totals'
import { capitalise, mapTitle } from '@/lib/text/format'
import { operatorCalls, utilityCalls } from './answer-calls'
import { useUs } from './use-us'

type AnswerProps = { team: string; window: string }

/** The first thing on Start: which map to get ready against this opponent, and what waits there. */
export function Answer({ team, window }: AnswerProps) {
  const us = useUs(team)
  return us ? <Plan key={`${team}|${us}`} them={team} us={us} window={window} /> : null
}

/** How they hold the Operator early on defence, and the trap they set most. */
function useWaiting(team: string, map: string | undefined, window: string) {
  const { row } = useAccuracyRows()
  const query = { enabled: useDetail(team) === true && !!map }
  const on = { map: map ?? '', window }
  const spots = useSpots(team, on, { query })
  const held = useOperator(team, on, { query })
  const timing = useMapsOperator(team, on, { query })
  const pending = query.enabled && (spots.isPending || held.isPending || timing.isPending)
  const found = ok(spots.data)
  const when = ok(timing.data)
  if (!map || pending) return { pending }
  const operator = operatorCalls(
    { map, held: ok(held.data), timing: when, test: row(AccuracyKind.operator_timing_windows) },
    undefined,
    teamTarget(team, 'operator', on),
  ).find((c) => c.id.startsWith('time'))
  const early = when?.windows.find((w) => operator?.id === `time ${w.start_s}`)?.rate
  const hunt = found && hunts(found).at(0)
  const spot = hunt?.spots[0]
  const trap =
    spot &&
    utilityCalls({ ...found!, spots: [spot] }, map, Side.defender, (ability) =>
      teamTarget(team, 'utility', { ...on, ability }),
    ).at(0)
  return {
    pending,
    operator,
    forward: !!early && 2 * early.count > early.total,
    spot,
    trap: trap && { ...trap, test: <HoldsUp row={row(AccuracyKind.spots_own)} /> },
  }
}

/** The map to get ready: their likeliest pick, or the one they play most while too few of their vetoes are known. */
function useNextMap(them: string, us: string, window: string) {
  const { row } = useAccuracyRows()
  const plan = useVetoPlan(them, { opponent: us, window })
  const overview = useOverview(them, { window })
  const step = (action: VetoAction) =>
    ok(plan.data)?.order.find((s) => s.who === VetoWho.team && s.action === action)
  const pick = step(VetoAction.pick)
  const ban = step(VetoAction.ban)
  const maps = ok(overview.data)?.maps ?? []
  const map = pick ? pick.map : mapWithMost(maps, (m) => m.maps.total)
  const pending = plan.isPending || overview.isPending
  if (!map) return { pending }
  const played = {
    count: maps.find((m) => m.map === map)?.maps.total ?? 0,
    total: mapTotals(maps).maps.total,
  }
  const note = pick
    ? `Their likeliest pick${pick.rate?.count ? `, picked in ${shareText(pick.rate, 'series')} before` : ''}`
    : `Their most played map: ${shareText(played, 'maps')}`
  const test = pick && <HoldsUp row={row(AccuracyKind.veto_pick)} unit="picks" />
  const n = pick?.rate?.total
  const early = n && n < GREY_UNDER ? `Only ${n} series so far: ` : ''
  return { pending, map, note, test, first: ban && mapTitle(ban.map), pick: !!pick, early }
}

/** What waits on the map to get ready, up to two calls; undefined while they load. */
export function useWaits(team: string, window: string) {
  const us = useUs(team)
  const next = useNextMap(team, us ?? '', window)
  const { pending, operator, trap } = useWaiting(team, next.map, window)
  if (next.pending || pending) return undefined
  return [
    ...(operator ? [{ name: 'Expect', call: operator }] : []),
    ...(trap ? [{ name: 'Clear', call: trap }] : []),
  ]
}

type PlanProps = { them: string; us: string; window: string }

function Plan({ them, us, window }: PlanProps) {
  const { name } = useTeamList()
  const next = useNextMap(them, us, window)
  const { map, note, test, first, pick, early } = next
  const { pending, operator, forward, spot, trap } = useWaiting(them, map, window)
  if (next.pending || pending)
    return <Skeleton role="status" aria-label="Loading" className="h-105" />
  if (!map || !note) return null
  return (
    <Hero
      mark="crosshair"
      title={`How should ${name(us)} prepare for ${name(them)}?`}
      lead={`The map to get ready${operator || trap ? ', and what waits when you attack there' : ''}.`}
      sub="What to expect, not a promise: the badge opens its test on later games."
      name={<MapName map={map} />}
      note={note}
      test={test}
      ground={splash(map)}
      figure={spot && portrait(spot.agent)}
      actions={[
        { label: 'Plan the maps', to: teamTarget(them, 'veto', { vs: us, window, chosen: map }) },
        { label: 'Beat the forecast', to: teamTarget(them, 'forecast', { vs: us, map }) },
      ]}
    >
      {pick
        ? `${early}${name(them)} is most likely to pick it${first ? `, and to ban ${first} first` : ''}.`
        : `${name(them)} plays it most.`}
      {(operator || trap) && (
        <>
          {' '}
          When you attack,{' '}
          {operator && `expect their Operator ${forward ? 'up front' : 'far back'}`}
          {operator && trap && ', and '}
          {trap &&
            spot &&
            `clear ${spot.callout ?? 'their spot'} for ${capitalise(spot.agent)}'s ${abilityTitle(spot.ability).toLowerCase()}`}
          .
        </>
      )}
    </Hero>
  )
}
