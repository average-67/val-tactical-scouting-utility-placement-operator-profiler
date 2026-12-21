import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useHabits, useOverview } from '@/api/generated'
import type { OverviewOut } from '@/api/generated'
import { HabitKey } from '@/api/generated'
import { BonusBlock } from '@/components/economy/bonus-block'
import { BuyStyleBlock } from '@/components/economy/buy-style'
import { BuyVsBlock } from '@/components/economy/buy-vs'
import { BuySidesBlock } from '@/components/economy/buy-sides'
import { EconomyVerdict } from '@/components/economy/economy-verdict'
import { PageHead, Status } from '@/components/page-head/page-head'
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
        sub="How they spend: which buys they make on each side, what wins against what, how they play each buy, and what follows a pistol round."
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
      <div className="mt-(--g)">
        <BuyVsBlock vs={o.buy_vs} pistol={o.pistol} />
      </div>
      <div className="mt-(--g)">
        <BuyStyleBlock style={o.buy_style} />
      </div>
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
