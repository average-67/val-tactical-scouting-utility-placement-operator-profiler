import type { ReactNode } from 'react'
import type { BuyKind, BuyRecord, BuyShare, HabitsOut, Share } from '@/api/generated'
import { HabitKey } from '@/api/generated'
import { Hero, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { splash } from '@/lib/game/head-art'
import { weaponImage } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { live, percentOf, percentText, rankOf, solid, xOfN } from '@/lib/stats/shapes'
import { BUY, sideWord } from '@/lib/text/format'
import { biggestGap, BUYS, BUY_GUN, BUY_LIMIT, BUY_VERB, moreThanLeague } from './economy-data'

const GunArt = ({ gun }: { gun: string }) => (
  <img
    src={weaponImage(gun)}
    alt=""
    className="absolute inset-0 m-auto w-11/12 max-w-[30rem] -rotate-12 drop-shadow-[0_18px_24px_rgb(0_0_0/0.6)]"
  />
)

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
                value: percentText(gap.rounds),
                sample: xOfN(gap.rounds, 'rounds'),
              },
              {
                label: 'The league',
                value: percentText(gap.league),
                sample: xOfN(gap.league, 'rounds'),
              },
            ]
          : []),
        ...(solid(won)
          ? [{ label: 'Won with it', value: percentText(won), sample: xOfN(won, 'rounds') }]
          : []),
      ]}
    >
      {gap
        ? `They ${BUY_VERB[gap.buy]} ${moreThanLeague(gap) ? 'more' : 'less'} than the league on ${sideWord(gap.side)}.`
        : 'Every buy is within 5 points of the league, or has too few rounds.'}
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
  team: string
  test?: ReactNode
}

const AfterPistol = ({ name, buy, gun, share, league, other, team, test }: AfterPistolProps) => (
  <PictureTile
    name={name}
    call={{
      page: teamTarget(team, 'operator', { weapon: gun }),
      title: buy,
      value: percentText(share),
      sample: `${xOfN(share, 'rounds')}${solid(league) ? `, league ${percentOf(league)}%` : ''}`,
      league: other,
      art: <GunArt gun={gun} />,
      test,
    }}
  />
)

type AfterPistolsProps = { h: HabitsOut; team: string }

/** What they buy after a won and after a lost pistol round, as far as it is known. */
export function useAfterPistols(h: HabitsOut | undefined, team: string) {
  const { habitRow } = useAccuracyRows()
  if (!h) return []
  return afterPistols({ h, team }, <HoldsUp row={habitRow(HabitKey.light_buy)} />)
}

function afterPistols({ h, team }: AfterPistolsProps, test: ReactNode) {
  const buys = BUYS.flatMap((k) => {
    const share = h.bonus?.buys[k]
    return live(share) ? [{ k, share }] : []
  }).toSorted((a, b) => rankOf(b.share) - rankOf(a.share))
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
            other={next?.share.count ? `Else ${BUY[next.k].toLowerCase()}` : undefined}
            team={team}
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
            team={team}
            test={test}
          />,
        ]
      : []),
  ]
}
