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
import { numbers } from '@/components/habits/call-art'
import { type Call, pictured } from '@/components/shared/call-cards'
import { HoldsUp } from '@/components/shared/holds-up'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useDetail, useTeamList } from '@/hooks/use-teams'
import { hunts } from '@/lib/forecast/hunts'
import { splash } from '@/lib/game/head-art'
import { abilityTitle } from '@/lib/map/layer'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { xOfN } from '@/lib/stats/shapes'
import { mapTotals, mapWithMost } from '@/lib/stats/totals'
import { capitalise, mapTitle } from '@/lib/text/format'
import { AnswerBlock } from './answer-block'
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
  const picked = !!pick?.map && !!pick.rate
  const map = picked ? pick.map! : mapWithMost(maps, (m) => m.maps.total)
  const pending = plan.isPending || overview.isPending
  if (!map) return { pending }
  const first =
    picked && ban?.map && ban.rate ? { map: mapTitle(ban.map), rate: ban.rate } : undefined
  const played = {
    count: maps.find((m) => m.map === map)?.maps.total ?? 0,
    total: mapTotals(maps).maps.total,
  }
  const call: Call = {
    id: 'map',
    page: teamTarget(them, 'veto', { vs: us, window, chosen: map }),
    ...pictured(splash(map)),
    title: `${mapTitle(map)}, their ${picked ? 'likeliest pick' : 'most played map'}`,
    note: first && `They ban ${first.map} first: ${xOfN(first.rate, 'series')}`,
    ...(picked ? numbers(pick.rate!, 'series') : numbers(played, 'maps')),
    test: picked && <HoldsUp row={row(AccuracyKind.veto_pick)} unit="picks" />,
  }
  return { pending, map, call, first: first?.map, does: picked ? 'picks' : 'plays' }
}

type PlanProps = { them: string; us: string; window: string }

function Plan({ them, us, window }: PlanProps) {
  const { name } = useTeamList()
  const next = useNextMap(them, us, window)
  const { map, call, first, does } = next
  const { pending, operator, forward, spot, trap } = useWaiting(them, map, window)
  if (next.pending || pending)
    return <Skeleton role="status" aria-label="Loading" className="mt-(--g) h-272 md:h-130" />
  if (!map || !call) return null
  const calls = [{ name: 'Get ready', calls: [call] }]
  if (operator) calls.push({ name: 'Expect', calls: [operator] })
  if (trap) calls.push({ name: 'Clear', calls: [trap] })
  return (
    <div className="mt-(--g)">
      <AnswerBlock
        mark="crosshair"
        title={`How should ${name(us)} prepare for ${name(them)}?`}
        lead={`The map to get ready${operator || trap ? ', and what waits when you attack there' : ''}.`}
        sub="What to expect, not a promise: the badge on a card opens its test on later games."
        calls={calls}
        plan={{
          label: `Plan the maps against ${name(them)}`,
          to: teamTarget(them, 'veto', { vs: us }),
        }}
        forecast={teamTarget(them, 'forecast', { vs: us, map })}
      >
        Get {mapTitle(map)} ready: {name(them)} {does} it most{first && `, and bans ${first} first`}
        .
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
      </AnswerBlock>
    </div>
  )
}
