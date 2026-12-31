import type { BuyChain, BuyVs, Share } from '@/api/generated'
import { type BarItem, BarList } from '@/components/shared/charts/bars'
import { Block } from '@/components/shared/layout/block'
import { LeagueBeside } from '@/components/shared/pictures/league'
import { Legend } from '@/components/shared/charts/legend'
import { Share as ShareText } from '@/components/shared/charts/share'
import { isFaded, live, solid } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BuyCard } from './buy-card'
import { BUY_FILL, BUY_GUN, BUY_LIMIT, BUYS, buyGrid } from '@/components/economy/economy-data'

const NONE: Share = { count: 0, total: 0 }

const lower = (s: string) => s.toLowerCase()

type GroupProps = { title: string; gun: string; tip: string; items: BarItem[] }

const Group = ({ items, ...card }: GroupProps) => (
  <BuyCard {...card}>
    <BarList stacked items={items} />
  </BuyCard>
)

type BuyVsBlockProps = { vs: BuyVs[]; pistol: BuyChain }

export function BuyVsBlock({ vs, pistol }: BuyVsBlockProps) {
  if (vs.length === 0 && !live(pistol.pistol)) return null
  const grid = buyGrid(vs)
  const few = [pistol.pistol, pistol.conversion, pistol.bonus, ...vs.map((c) => c.won)].some(
    isFaded,
  )
  return (
    <Block
      mark="credits"
      title="Win rate vs enemy buy"
      sub="Each row is their buy against the enemy's buy. Overtime is left out."
      lead="The white line is the league. Pistol rows have no league number."
    >
      {few && <Legend items={[]} few="rounds" />}
      <div className="grid gap-3 @md:grid-cols-2 @[54rem]:grid-cols-4">
        <Group
          title="Pistol"
          gun="ghost"
          tip="The first round of each half, and the two rounds after a won one"
          items={[
            {
              key: 'pistol',
              label: 'Pistol',
              name: 'Pistol rounds won',
              share: pistol.pistol ?? NONE,
              fill: 'bg-(--kind-smoke)',
            },
            {
              key: 'conversion',
              label: 'Conversion',
              name: 'Next round won after a won pistol',
              share: pistol.conversion ?? NONE,
              fill: 'bg-(--kind-wall)',
            },
            {
              key: 'bonus',
              label: 'Bonus',
              name: 'Third round won after winning the first two',
              share: pistol.bonus ?? NONE,
              fill: 'bg-(--kind-stall)',
            },
          ]}
        />
        {BUYS.map((b, i) => (
          <Group
            key={b}
            title={BUY[b]}
            gun={BUY_GUN[b]}
            tip={BUY_LIMIT[b]}
            items={BUYS.map((against, j) => {
              const c = grid[i][j]
              return {
                key: against,
                label: `vs ${lower(BUY[against]).replace(' buy', '')}`,
                name: `${BUY[b]} against a ${lower(BUY[against])}: won`,
                fill: BUY_FILL[against],
                share: c?.won ?? NONE,
                ref: solid(c?.league) ? c?.league : undefined,
                text: live(c?.won) ? undefined : (
                  <>
                    <ShareText share={NONE} unit="rounds" compact />
                    <LeagueBeside league={c?.league} />
                  </>
                ),
              }
            })}
          />
        ))}
      </div>
    </Block>
  )
}
