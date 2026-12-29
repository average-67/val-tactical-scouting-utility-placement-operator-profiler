import { useMapsOperator, useOperator, useOverview, useSpots } from '@/api/generated'
import { CallCards } from '@/components/shared/call-cards'
import { Block } from '@/components/shared/layout'
import { operatorCalls, utilityCalls } from '@/components/start/answer-calls'
import { noMapWhy } from '@/components/start/no-map'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { errorOf, ok } from '@/lib/query/api'
import { mapWithMost } from '@/lib/stats/totals'
import { mapTitle, sideWord } from '@/lib/text/format'
import { useGap } from './start-blocks'

type Answer = { isError: boolean; data?: { status: number; data: unknown } }

const broke = ({ isError, data }: Answer) =>
  isError || (!!data && data.status !== 200 && data.status !== 404)

const noGames = ({ data }: Answer) =>
  data?.status === 404 && errorOf(data)?.code === 'no_games_in_window'

const whyEmpty = (what: string, answers: Answer[]) => {
  if (answers.some(broke)) return `${what} could not load. Try again in a moment.`
  if (answers.some(noGames)) return `${what}: no games for this filter.`
  return `${what}: too few rounds to show.`
}

type AnswersProps = { window?: string }

export function Answers({ window: shown }: AnswersProps = {}) {
  const team = useRouteTeam() ?? ''
  const { window: asked, map: mapParam, side, vs } = usePageSearch()
  const window = asked ?? shown
  const overview = useOverview(team, { window })
  const allMaps = useOperator(team, { window })
  const settled = !!mapParam || !(allMaps.isPending || overview.isPending)
  const map = settled
    ? (mapParam ??
      mapWithMost(ok(allMaps.data)?.by_map, (m) => m.hold.count) ??
      mapWithMost(ok(overview.data)?.maps, (m) => m.rounds.total))
    : undefined
  const onMap = { map: map ?? '', window }
  const query = { enabled: !!team && !!map }
  const spots = useSpots(team, onMap, { query })
  const held = useOperator(team, onMap, { query })
  const timing = useMapsOperator(team, onMap, { query })
  const { row, pending } = useAccuracyRows()
  const search = { window, map, side, vs }
  const found = ok(spots.data)
  const utility =
    map && found
      ? utilityCalls(found, map, side, (ability) =>
          teamTarget(team, 'utility', { ...search, ability }),
        )
      : []
  const operator = map
    ? operatorCalls(
        { map, held: ok(held.data), timing: ok(timing.data), test: row('operator_timing_windows') },
        side,
        teamTarget(team, 'operator', search),
      )
    : []
  const waiting =
    !settled || (!!map && (spots.isPending || held.isPending || timing.isPending || pending))
  const on = `${map ? mapTitle(map) : 'any map'}${side ? ` on ${sideWord(side)}` : ''}`
  const gap = (title: string, count: number, what: string, answers: Answer[]) =>
    waiting || count > 0
      ? undefined
      : { title, reason: map ? whyEmpty(`${what} on ${on}`, answers) : noMapWhy(overview) }
  useGap(
    'utility-answer',
    gap('Where their utility goes', utility.length, 'Their utility spots', [spots]),
  )
  useGap(
    'operator-answer',
    gap('How they hold the Operator', operator.length, 'Their Operator rounds', [held, timing]),
  )
  if (waiting)
    return <Skeleton role="status" aria-label="Loading" className="mt-(--g) h-263 md:h-140" />
  if (!map || utility.length + operator.length === 0) return null
  return (
    <div className="mt-(--g)">
      <Block
        mark="smoke"
        title={`What do they do most on ${mapTitle(map)}?`}
        lead={`Where their utility goes and how they hold the Operator, most used first${side ? `, on ${sideWord(side)}` : ''}.`}
        sub={`${mapParam ? '' : 'This is their most played Operator map, or their most played map if they never hold one. '}A utility spot counts rounds where the caster stood within 3.5 m of it.`}
      >
        <CallCards
          tall
          cards={2}
          groups={[
            { name: 'Utility', calls: utility },
            { name: 'Operator', calls: operator },
          ]}
        />
      </Block>
    </div>
  )
}
