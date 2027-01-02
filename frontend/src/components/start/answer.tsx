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
import { Hero } from '@/components/shared/cards/hero'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { MapArt } from '@/components/shared/pictures/map-image'
import { MapName } from '@/components/shared/layout/names'
import { ShareIcon } from '@/components/shared/charts/share'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useDetail, useTeamList } from '@/hooks/data/use-teams'
import { hunts } from '@/lib/forecast/hunts'
import { splash } from '@/lib/game/head-art'
import { portrait } from '@/lib/game/val-assets'
import { abilityTitle } from '@/lib/map/layer'
import { teamTarget, vetoTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, numberOf } from '@/lib/stats/shapes'
import { mapTotals, mapWithMost } from '@/lib/stats/totals'
import { capitalise, mapTitle } from '@/lib/text/format'
import { operatorCalls, utilityCalls } from './answer-calls'
import { useUs } from './use-us'

type AnswerProps = { team: string; window: string }

export function Answer({ team, window }: AnswerProps) {
  const us = useUs(team)
  return <Plan key={`${team}|${us}`} them={team} us={us} window={window} />
}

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

export function useNextMap(them: string, us: string, window: string) {
  const { row } = useAccuracyRows()
  const plan = useVetoPlan(them, { opponent: us, window }, { query: { enabled: !!us } })
  const overview = useOverview(them, { window })
  const step = (action: VetoAction) =>
    ok(plan.data)?.order.find((s) => s.who === VetoWho.team && s.action === action)
  const pick = step(VetoAction.pick)
  const ban = step(VetoAction.ban)
  const maps = ok(overview.data)?.maps ?? []
  const map = pick ? pick.map : mapWithMost(maps, (m) => m.maps.total)
  const pending = (!!us && plan.isPending) || overview.isPending
  if (!map) return { pending }
  const record = maps.find((m) => m.map === map)
  const played = {
    count: record?.maps.total ?? 0,
    total: mapTotals(maps).maps.total,
  }
  const note = !pick ? (
    <>
      Played in <ShareIcon share={played} />
    </>
  ) : pick.rate?.count ? (
    <>
      Picked <ShareIcon share={pick.rate} unit="series" />
    </>
  ) : (
    'Their likeliest pick'
  )
  const test = pick && <HoldsUp row={row(AccuracyKind.veto_pick)} unit="picks" />
  const n = pick?.rate?.total
  const early = n && n < GREY_UNDER ? `Only ${n} series so far.` : ''
  return {
    pending,
    map,
    note,
    test,
    ban,
    pick: !!pick,
    early,
    record,
  }
}

export function useWaits(team: string, window: string) {
  const { row } = useAccuracyRows()
  const us = useUs(team)
  const next = useNextMap(team, us ?? '', window)
  const { pending, operator, trap } = useWaiting(team, next.map, window)
  if (next.pending || pending) return undefined
  return [
    ...(operator ? [{ name: 'Expect', call: operator }] : []),
    ...(trap ? [{ name: 'Clear', call: trap }] : []),
    ...(next.ban?.rate
      ? [
          {
            name: 'They ban first',
            call: {
              id: 'ban',
              page: vetoTarget(team, { vs: us, window }),
              title: mapTitle(next.ban.map),
              ...numberOf(next.ban.rate, 'series'),
              ground: <MapArt map={next.ban.map} />,
              test: <HoldsUp row={row(AccuracyKind.veto_first_ban)} />,
            },
          },
        ]
      : []),
  ]
}

type PlanProps = { them: string; us?: string; window: string }

function Plan({ them, us, window }: PlanProps) {
  const { name } = useTeamList()
  const next = useNextMap(them, us ?? '', window)
  const { map, note, test, ban, pick, early, record } = next
  const { pending, operator, forward, spot, trap } = useWaiting(them, map, window)
  if (next.pending || pending)
    return <Skeleton role="status" aria-label="Loading" className="h-105" />
  if (!map || !note) return null
  const waits = [
    operator && `Operator ${forward ? 'up front' : 'far back'}`,
    trap &&
      spot &&
      `${capitalise(spot.agent)}'s ${abilityTitle(spot.ability).toLowerCase()}${spot.callout ? ` at ${spot.callout}` : ''}`,
  ].filter(Boolean)
  const text = [
    early,
    pick && ban && `First ban: ${mapTitle(ban.map)}.`,
    waits.length > 0 && `When you attack: ${waits.join(', ')}.`,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <Hero
      mark="crosshair"
      title={us ? `Plan of ${name(us)} vs ${name(them)}` : `Main map of ${name(them)}`}
      lead={`The map to get ready${operator || trap ? ', and what waits when you attack there' : ''}.`}
      sub="What to expect, not a promise: the badge opens its test on later games."
      name={<MapName map={map} />}
      note={note}
      test={test}
      ground={splash(map)}
      figure={spot && portrait(spot.agent)}
      stats={
        us || !record
          ? []
          : [
              { label: 'Maps won', ...numberOf(record.maps, 'maps') },
              { label: 'Rounds won', ...numberOf(record.rounds, 'rounds') },
            ]
      }
      actions={
        us
          ? [
              { label: 'Plan the maps', to: vetoTarget(them, { vs: us, window }) },
              { label: 'Beat the forecast', to: teamTarget(them, 'forecast', { vs: us, map }) },
            ]
          : []
      }
      said={text}
    />
  )
}
