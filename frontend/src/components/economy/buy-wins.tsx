import type { BuyRecord } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { BUY } from '@/lib/text/format'
import { BuyMix } from './buy-mix'
import { BUY_FILL } from './economy-data'

type BuyWinsBlockProps = { economy: BuyRecord[] }

export function BuyWinsBlock({ economy }: BuyWinsBlockProps) {
  return (
    <Block
      title="Which buys win rounds?"
      sub="Buy decided by loadout value at the end of the buy phase; the tick marks an even split (50%)."
    >
      <BuyMix economy={economy} />
      <BarList
        refName="even split"
        items={economy.map((b) => ({
          key: b.buy,
          icon: <span aria-hidden className={`size-2 shrink-0 rounded-full ${BUY_FILL[b.buy]}`} />,
          label: BUY[b.buy] ?? b.buy,
          share: b.won,
          ref: 50,
        }))}
      />
    </Block>
  )
}
