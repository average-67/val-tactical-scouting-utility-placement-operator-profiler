import type { BuyShare } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { SplitRing } from '@/components/shared/plots'
import { BUY, SIDE_LABEL } from '@/lib/text/format'
import { BUY_LIMIT, BUY_LOOK, sideMix } from './economy-data'

type BuySidesBlockProps = { mix: BuyShare[] }

export function BuySidesBlock({ mix }: BuySidesBlockProps) {
  const sides = (['attacker', 'defender'] as const).flatMap((side) => {
    const parts = sideMix(mix, side)
    return parts.length ? [{ side, parts }] : []
  })
  if (sides.length === 0) return null
  return (
    <Block
      mark="credits"
      title="Buys by side"
      lead="One ring for each side, one colour for each buy."
      sub="Pistol rounds are not counted. The long ticks are where the parts of the league end."
      few="rounds"
    >
      <div className="grid gap-8 @2xl:grid-cols-2">
        {sides.map(({ side, parts }) => (
          <SplitRing
            key={side}
            label={SIDE_LABEL[side]}
            unit="rounds"
            parts={parts.map(({ buy, rounds, league }) => ({
              key: buy,
              name: BUY[buy],
              share: rounds,
              league,
              look: BUY_LOOK[buy],
              hint: BUY_LIMIT[buy],
            }))}
          />
        ))}
      </div>
    </Block>
  )
}
