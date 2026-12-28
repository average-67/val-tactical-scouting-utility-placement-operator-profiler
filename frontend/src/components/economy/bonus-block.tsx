import type { ReactNode } from 'react'
import type { Habit, HabitsOut, Share as ShareValue } from '@/api/generated'
import { LeagueLine } from '@/components/shared/bars'
import { Hint } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { Gun } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { isSmall, live, percent, percentOf, solid, xOfN } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BUYS, BUY_GUN } from './economy-data'

const textOf = (s: ShareValue) => `${xOfN(s, 'rounds')}${isSmall(s) ? '' : ` (${percentOf(s)}%)`}`

type BuyCardProps = {
  when: string
  title: string
  gun: string
  share: ShareValue
  league?: ShareValue
  test?: ReactNode
}

function BuyCard({ when, title, gun, share, league, test }: BuyCardProps) {
  const few = isSmall(share)
  const tip = `${title}: ${textOf(share)}${solid(league) ? `, the league ${textOf(league)}` : ''}`
  return (
    <li className="rounded-md bg-raised p-3">
      <div className="flex h-10 items-start justify-between gap-2">
        <span className="text-label text-muted-foreground">
          {when} {test}
        </span>
        <span aria-hidden className="opacity-60">
          <Gun weapon={gun} width={88} />
        </span>
      </div>
      <Hint wide tip={tip}>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <h3 className="text-section font-semibold">{title}</h3>
          <span className="font-label text-kpi leading-7 font-bold tabular-nums">
            {few ? '-' : `${percentOf(share)}%`}
          </span>
        </div>
        <div className="relative mt-3 h-2 rounded-full bg-track">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-bar"
            style={{ width: `${percent(share)}%`, opacity: few ? 0.5 : 1 }}
          />
          {solid(league) && <LeagueLine at={percentOf(league)} />}
        </div>
      </Hint>
    </li>
  )
}

type BonusBlockProps = { h: HabitsOut; lightBuy?: Habit }

export function BonusBlock({ h, lightBuy }: BonusBlockProps) {
  const { habitRow } = useAccuracyRows()
  const b = h.bonus
  if (!b) return null
  return (
    <Block
      mark="credits"
      title="Buys after pistol rounds"
      sub="Pistol: the first round of each half, so the next round is 2 or 14. Light buy: 4,000 credits or more after a lost pistol. A buy nobody makes there is left out."
      lead="The white line is the league."
    >
      <ul className="grid gap-3 @xl:auto-cols-fr @xl:grid-flow-col">
        {BUYS.flatMap((k) => {
          const [share, league] = [b.buys[k], b.league_buys[k]]
          if (!live(share) || (share.count === 0 && !(live(league) && percentOf(league) > 0)))
            return []
          return (
            <BuyCard
              key={k}
              when="After a won pistol"
              title={BUY[k]}
              gun={BUY_GUN[k]}
              share={share}
              league={league}
            />
          )
        })}
        {lightBuy && live(lightBuy.rate) && (
          <BuyCard
            when="After a lost pistol"
            title="Light buy"
            gun="sheriff"
            share={lightBuy.rate}
            test={<HoldsUp row={habitRow(lightBuy.key)} />}
          />
        )}
      </ul>
    </Block>
  )
}
