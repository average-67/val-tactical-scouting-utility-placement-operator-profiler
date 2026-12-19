import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { HabitKey, WindowKind, useOperator, useOverview, useReference } from '@/api/generated'
import { Answers } from '@/components/start/answers'
import { PageFilters } from '@/components/filters/page-filters'
import { usePageMap } from '@/hooks/page-scope'
import { GapList, SureCards, useGap } from '@/components/start/start-blocks'
import { PageHead, scopeOf } from '@/components/page-head/page-head'
import {
  useBanCard,
  useCompCard,
  useOperatorCard,
  useSpotCard,
  withCard,
} from '@/components/start/start-cards'
import { HeldSection, ToolTiles } from '@/components/start/start-sections'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { tested } from '@/lib/stats/start-cards'
import { useStart } from '@/hooks/use-start'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch('window', 'map', 'side', 'vs'),
  component: Start,
})

function Start() {
  const { team, window } = useStart()
  const ovq = useOverview(team, { window })
  const op = useOperator(team, { window })
  const o = ok(op.data)
  const ref = useReference()
  const r = ok(ref.data)
  const { map } = usePageMap(undefined, true, window)
  const comp = useCompCard(team, window, map ?? undefined, r)
  const operator = useOperatorCard(team, window, o, tested(r?.tests, HabitKey.operator_gun_buys))
  const ban = useBanCard(team, window, r)
  const spot = useSpotCard(team, window, map ?? undefined, r)
  const results = [comp, operator, ban, spot]
  const cards = withCard(results)
  const name = useTeamList().name(team)
  const pending = ovq.isPending || op.isPending || ref.isPending || results.some((c) => c.pending)
  return (
    <>
      <PageHead title={`Scouting ${name}`} scope={scopeOf(ovq.data)} />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} defaultWindow="all" />
      <GapList>
        <SureCards cards={cards} pending={pending} />
        <NoCards empty={!pending && cards.length === 0} />
        <Answers window={window} />
        <h2 className="mt-8 text-section font-semibold">Tools</h2>
        <ToolTiles />
        {r && <HeldSection r={r} />}
      </GapList>
    </>
  )
}

type NoCardsProps = { empty: boolean }

function NoCards({ empty }: NoCardsProps) {
  const { window } = Route.useSearch()
  const navigate = Route.useNavigate()
  useGap(
    'sure',
    empty
      ? {
          title: "What we're sure of",
          reason: 'None of their habits repeat often enough in this window to show.',
          fix:
            window && window !== WindowKind.all
              ? {
                  label: 'Try all maps',
                  run: () => navigate({ search: (s) => ({ ...s, window: undefined }) }),
                }
              : undefined,
        }
      : undefined,
  )
  return null
}
