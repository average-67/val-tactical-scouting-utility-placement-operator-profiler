import {
  AccuracyKind,
  type HistorySeries,
  Side,
  useMapsOperator,
  useOperator,
  useOverview,
  useSheet,
  useSpots,
  useVetoPlan,
  VetoAction,
  VetoWho,
} from '@/api/generated'
import { Hero } from '@/components/shared/cards/hero'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { AheadBar, Signature } from '@/components/shared/cards/signature'
import { trendStat } from '@/components/shared/charts/trend'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { MapArt } from '@/components/shared/pictures/map-image'
import { MapName } from '@/components/shared/layout/names'
import { ShareIcon } from '@/components/shared/charts/share'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useLinks } from '@/hooks/address/use-links'
import { tipOn } from '@/lib/app/tips/tips'
import { useDetail, useTeamList } from '@/hooks/data/use-teams'
import { hunts } from '@/lib/forecast/hunts'
import { splash } from '@/lib/game/head-art'
import { portrait } from '@/lib/game/val-assets'
import { abilityTitle } from '@/lib/map/layer'
import { teamTarget, vetoTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { mapTrend, sideTrend } from '@/lib/stats/map-trend'
import { GREY_UNDER, live, numberOf, pct, percent, percentText, solid } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { signedText } from '@/lib/text/units'
import { mapTotals, mapWithMost } from '@/lib/stats/totals'
import { capitalise, mapTitle } from '@/lib/text/format'
import { operatorCalls, utilityCalls } from './answer-calls'
import { useUs } from './use-us'

const NAMED = 3

type AnswerProps = { team: string; window: string; matches?: HistorySeries[] }

export function Answer({ team, window, matches = [] }: AnswerProps) {
  const us = useUs(team)
  return <Plan key={`${team}|${us}`} them={team} us={us} window={window} matches={matches} />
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
    others: mapTotals(maps.filter((m) => m.map !== map)).maps,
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
              league:
                next.ban.shown.length > 1 &&
                `Then ${next.ban.shown.slice(1, NAMED).map(mapTitle).join(' and ')}`,
              ground: <MapArt map={next.ban.map} />,
              test: <HoldsUp row={row(AccuracyKind.veto_first_ban)} />,
            },
          },
        ]
      : []),
  ]
}

type PlanProps = { them: string; us?: string; window: string; matches: HistorySeries[] }

function Plan({ them, us, window, matches }: PlanProps) {
  const { name } = useTeamList()
  const links = useLinks()
  const sheet = ok(useSheet(them, { opponent: us, window }).data)
  const next = useNextMap(them, us ?? '', window)
  const { map, note, test, early, record, others } = next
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
  const five = sheet?.maps.find((m) => m.map === map)?.comp
  const { won } = mapTrend(matches, map)
  const { attack, defence } = sideTrend(matches, map)
  const gap = record && others ? percent(record.maps) - percent(others) : 0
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
      stats={[
        ...(record ? [trendStat('Maps won', record.maps, 'maps', won)] : []),
        ...(live(attack.share) ? [trendStat('Attack', attack.share, 'rounds', attack.points)] : []),
        ...(live(defence.share)
          ? [trendStat('Defence', defence.share, 'rounds', defence.points)]
          : []),
      ]}
      actions={
        us
          ? [
              { label: 'Plan the maps', to: vetoTarget(them, { vs: us, window }) },
              { label: 'Beat the forecast', to: teamTarget(them, 'forecast', { vs: us, map }) },
            ]
          : []
      }
    >
      {early && <p className="mb-3 text-label text-muted-foreground">{early}</p>}
      {five?.comp && (
        <p className="mb-4 text-label font-normal text-muted-foreground">
          <Signature
            label="Usual five"
            picks={five.comp.map((agent) => ({
              name: capitalise(agent),
              icon: <AgentIcon name={agent} size={32} />,
              go: links.agent(agent, map),
              tip: shareCard('This five', five.rate, { unit: 'maps', sub: `On ${mapTitle(map)}` }),
            }))}
          />
        </p>
      )}
      {record && solid(record.maps) && solid(others) && (
        <AheadBar
          label={`Wins ${gap < 0 ? 'less' : 'more'} here than on other maps`}
          part={pct(record.maps) / 100}
          line={pct(others) / 100}
          note={
            <span {...tipOn(shareCard('Other maps', others, { unit: 'maps', sub: 'Won' }))}>
              Other maps {percentText(others)}
            </span>
          }
          value={`${signedText(gap)} points`}
          behind={gap < 0}
        />
      )}
      {!us && waits.length > 0 && (
        <p className="text-label font-medium">When you attack: {waits.join(', ')}.</p>
      )}
    </Hero>
  )
}
