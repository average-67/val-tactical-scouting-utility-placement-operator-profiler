import type { Habit, HabitsOut } from '@/api/generated'
import { HoldsUp } from '@/components/shared/holds-up'
import { Gun } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { Stat, Stats } from '@/components/shared/stat'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { live, percentOf } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BUYS, BUY_GUN } from './economy-data'

const Art = ({ gun }: { gun: string }) => (
  <span aria-hidden className="opacity-60 max-sm:[&_img]:w-16">
    <Gun weapon={gun} width={88} />
  </span>
)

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
      <Stats>
        {BUYS.flatMap((k) => {
          const [share, league] = [b.buys[k], b.league_buys[k]]
          if (!live(share) || (share.count === 0 && !(live(league) && percentOf(league) > 0)))
            return []
          return (
            <Stat
              key={k}
              label={`${BUY[k]} after a won pistol`}
              share={share}
              league={league}
              unit="rounds"
              art={<Art gun={BUY_GUN[k]} />}
            />
          )
        })}
        {lightBuy && live(lightBuy.rate) && (
          <Stat
            label={
              <>
                Light buy after a lost pistol <HoldsUp row={habitRow(lightBuy.key)} />
              </>
            }
            title="Light buy after a lost pistol"
            share={lightBuy.rate}
            unit="rounds"
            art={<Art gun="sheriff" />}
          />
        )}
      </Stats>
    </Block>
  )
}
