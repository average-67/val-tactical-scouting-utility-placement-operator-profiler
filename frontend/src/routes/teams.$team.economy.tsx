import { Bento, Tile } from '@/components/shared/bento'
import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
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

export const Route = createFileRoute('/teams/$team/economy')({
  validateSearch: pageSearch(...PAGE_KEYS.economy),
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
        sub="What they buy, and which buys win them rounds."
        scope={scopeOf(q.data)}
        filters={[]}
        detail
      />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} team={team} window={window} />}
    </>
  )
}

type BodyProps = { o: OverviewOut; team: string; window?: string }

function Body({ o, team, window }: BodyProps) {
  const h = ok(useHabits(team, { window }).data)
  return (
    <>
      <EconomyVerdict mix={o.buy_mix} economy={o.economy} />
      <Bento page="economy">
        <Tile id="sides" span={12}>
          <BuySidesBlock mix={o.buy_mix} />
        </Tile>
        <Tile id="style" span={12}>
          <BuyStyleBlock style={o.buy_style} />
        </Tile>
        <Tile id="versus" span={7}>
          <BuyVsBlock vs={o.buy_vs} pistol={o.pistol} />
        </Tile>
        {h && (
          <Tile id="pistols" span={5}>
            <BonusBlock h={h} lightBuy={h.habits.find((x) => x.key === HabitKey.light_buy)} />
          </Tile>
        )}
      </Bento>
    </>
  )
}
