import { Bento, Tile } from '@/components/shared/layout/bento'
import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { withoutMap } from '@/lib/nav/without-map'
import { useHabits, useOverview } from '@/api/generated'
import type { OverviewOut } from '@/api/generated'
import { BuyStyleBlock } from '@/components/economy/buys/buy-style'
import { BuyVsBlock } from '@/components/economy/buys/buy-vs'
import { BuySidesBlock } from '@/components/economy/buys/buy-sides'
import { EconomyHero, useAfterPistols } from '@/components/economy/economy-answer'
import { GunSourcesBlock } from '@/components/economy/gun-sources'
import { MoneyBlock } from '@/components/economy/money-block'
import { RoundByRound } from '@/components/economy/round-by-round'
import { RoundEndsBlock } from '@/components/economy/round-ends'
import { ErrorNotice } from '@/components/errors/error-notice'
import { PageHead, Status } from '@/components/page-head/page-head'
import { ok } from '@/lib/query/api'
import { mapWithMost } from '@/lib/stats/totals'

export const Route = createFileRoute('/teams/$team/economy')({
  validateSearch: pageSearch(...PAGE_KEYS.economy),
  search: withoutMap,
  component: Economy,
})

function Economy() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useOverview(team, { window })
  const o = ok(q.data)
  return (
    <>
      <PageHead sub="What they buy, and which buys win them rounds." filters={[]} detail />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} team={team} window={window} />}
    </>
  )
}

type BodyProps = { o: OverviewOut; team: string; window?: string }

function Body({ o, team, window }: BodyProps) {
  const after = useAfterPistols(ok(useHabits(team, { window }).data))
  const detail = o.maps.some((m) => m.detail > 0)
  return (
    <>
      {!detail && <ErrorNotice code="no_round_detail" />}
      <Bento page="economy">
        {detail && (
          <Tile id="answer" span={after.length ? 8 : 12} tall narrow="row">
            <EconomyHero
              mix={o.buy_mix}
              economy={o.economy}
              map={mapWithMost(o.maps, (m) => m.maps.total)}
            />
          </Tile>
        )}
        {after.map((tile) => (
          <Tile key={tile.key} id={`after-${tile.key}`} span={4} tall={after.length === 1}>
            {tile}
          </Tile>
        ))}
        <Tile id="rounds" span={12}>
          <RoundByRound team={team} window={window} />
        </Tile>
        <Tile id="money" span={12}>
          <MoneyBlock key={team} team={team} window={window} maps={o.maps} />
        </Tile>
        {detail && (
          <Tile id="sides" span={12}>
            <BuySidesBlock mix={o.buy_mix} />
          </Tile>
        )}
        <Tile id="ends" span={12}>
          <RoundEndsBlock endings={o.endings} overtime={o.overtime} />
        </Tile>
        <Tile id="sources" span={12}>
          <GunSourcesBlock guns={o.guns_from} />
        </Tile>
        {detail && (
          <Tile id="style" span={12}>
            <BuyStyleBlock style={o.buy_style} />
          </Tile>
        )}
        {detail && (
          <Tile id="versus" span={12}>
            <BuyVsBlock vs={o.buy_vs} pistol={o.pistol} />
          </Tile>
        )}
      </Bento>
    </>
  )
}
