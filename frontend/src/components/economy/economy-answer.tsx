import type { ReactNode } from 'react'
import type { BuyKind, BuyRecord, BuyShare, HabitsOut, Share } from '@/api/generated'
import { HabitKey } from '@/api/generated'
import { Hero, PictureTile } from '@/components/shared/hero'
import { GunArt } from '@/components/shared/icons'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { splash } from '@/lib/game/head-art'
import { live, numberOf, pct, percentOf, percentText, solid, xOfN } from '@/lib/stats/shapes'
import { sampleOf, shareCard } from '@/lib/stats/tip-cards'
import { BUY, sideWord } from '@/lib/text/format'
import { biggestGap, BUYS, BUY_GUN, BUY_LIMIT, BUY_VERB, moreThanLeague } from './economy-data'

type EconomyHeroProps = { mix: BuyShare[]; economy: BuyRecord[]; map?: string }

/** The buy that sets them apart from the league. */
export function EconomyHero({ mix, economy, map }: EconomyHeroProps) {
  const gap = biggestGap(mix)
  const buy: BuyKind = gap?.buy ?? 'full'
  const won = economy.find((b) => b.buy === buy)?.won
  return (
    <Hero
      mark="credits"
      title="What stands out in their buys?"
      sub={buy === 'pistol' ? undefined : BUY_LIMIT[buy]}
      name={
        gap ? `${moreThanLeague(gap) ? 'More' : 'Fewer'} ${BUY[buy].toLowerCase()}s` : 'By the book'
      }
      ground={map && splash(map)}
      art={<GunArt gun={buy === 'pistol' ? 'ghost' : BUY_GUN[buy]} />}
      stats={[
        ...(gap
          ? [
              {
                label: `On ${sideWord(gap.side)}`,
                ...numberOf(gap.rounds, 'rounds'),
                league: `league ${percentText(gap.league)}`,
                tip: shareCard(`On ${sideWord(gap.side)}`, gap.rounds, {
                  unit: 'rounds',
                  sub: `${BUY[gap.buy]} rounds`,
                  league: gap.league,
                }),
              },
            ]
          : []),
        ...(solid(won)
          ? [{ label: 'Rounds won', value: percentText(won), sample: xOfN(won, 'rounds') }]
          : []),
      ]}
    >
      {gap
        ? `They ${BUY_VERB[gap.buy]} ${moreThanLeague(gap) ? 'more' : 'less'} than the league on ${sideWord(gap.side)}.`
        : 'Every buy is close to the league, or has too few rounds.'}
    </Hero>
  )
}

type AfterPistolProps = {
  name: string
  buy: string
  gun: string
  share: Share
  league?: Share | null
  other?: string
  test?: ReactNode
}

const AfterPistol = ({ name, buy, gun, share, league, other, test }: AfterPistolProps) => {
  const { value, sample, few } = numberOf(share, 'rounds')
  return (
    <PictureTile
      name={name}
      call={{
        title: buy,
        value,
        word: 'bought',
        few,
        sample: [sample, other].filter(Boolean).join(', '),
        league: solid(league) ? `league ${percentOf(league)}%` : undefined,
        leagueCount: sampleOf(league, 'rounds'),
        art: <GunArt gun={gun} />,
        test,
      }}
    />
  )
}

/** What they buy after a won and after a lost pistol round, as far as it is known. */
export function useAfterPistols(h?: HabitsOut) {
  const { habitRow } = useAccuracyRows()
  if (!h) return []
  return afterPistols(h, <HoldsUp row={habitRow(HabitKey.light_buy)} />)
}

function afterPistols(h: HabitsOut, test: ReactNode) {
  const buys = BUYS.flatMap((k) => {
    const share = h.bonus?.buys[k]
    return live(share) ? [{ k, share }] : []
  }).toSorted(
    (a, b) => Number(solid(b.share)) - Number(solid(a.share)) || pct(b.share) - pct(a.share),
  )
  const [most, next] = buys
  const light = h.habits.find((x) => x.key === HabitKey.light_buy)
  return [
    ...(most
      ? [
          <AfterPistol
            key="won"
            name="After a won pistol"
            buy={BUY[most.k]}
            gun={BUY_GUN[most.k]}
            share={most.share}
            league={h.bonus!.league_buys[most.k]}
            other={
              next?.share.count ? `${BUY[next.k].toLowerCase()} in ${next.share.count}` : undefined
            }
          />,
        ]
      : []),
    ...(light && live(light.rate)
      ? [
          <AfterPistol
            key="lost"
            name="After a lost pistol"
            buy="Light buy"
            gun="sheriff"
            share={light.rate}
            league={light.league}
            test={test}
          />,
        ]
      : []),
  ]
}
