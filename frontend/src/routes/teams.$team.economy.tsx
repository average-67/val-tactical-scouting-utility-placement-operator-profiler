import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useHabits, useOverview } from '@/api/generated'
import type { OverviewOut } from '@/api/generated'
import { HabitKey } from '@/api/generated'
import { BonusBlock } from '@/components/economy/bonus-block'
import { BuyResultsBlock } from '@/components/economy/buy-results'
import { BuySidesBlock } from '@/components/economy/buy-sides'
import { BuyWinsBlock } from '@/components/economy/buy-wins'
import { EconomyVerdict } from '@/components/economy/economy-verdict'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Grid2 } from '@/components/shared/layout'
import { scopeOf } from '@/lib/nav/scope'
import { ok } from '@/lib/query/api'
import { useTeamList } from '@/hooks/use-teams'
import { strongestMap } from '@/lib/stats/totals'

export const Route = createFileRoute('/teams/$team/economy')({
  validateSearch: pageSearch('window'),
  component: Economy,
})

function Economy() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useOverview(team, { window })
  const o = ok(q.data)
  return (
    <>
      <PageHead
        sub="How they spend: which buys they make on each side, which win rounds, and what follows a pistol round."
        artMap={o && strongestMap(o.maps)?.map}
        artWait={q.isPending}
        scope={scopeOf(q.data)}
        filters={[]}
      />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} team={team} window={window} />}
    </>
  )
}

type BodyProps = { o: OverviewOut; team: string; window?: string }

function Body({ o, team, window }: BodyProps) {
  const h = ok(useHabits(team, { window }).data)
  const who = useTeamList().name(team)
  return (
    <>
      <EconomyVerdict mix={o.buy_mix} economy={o.economy} />
      <div className="mt-(--g)">
        <BuySidesBlock mix={o.buy_mix} />
      </div>
      <Grid2>
        <BuyWinsBlock economy={o.economy} />
        <BuyResultsBlock o={o} />
      </Grid2>
      {h && (
        <div className="mt-(--g)">
          <BonusBlock
            h={h}
            who={who}
            lightBuy={h.habits.find((x) => x.key === HabitKey.light_buy)}
          />
        </div>
      )}
    </>
  )
}
