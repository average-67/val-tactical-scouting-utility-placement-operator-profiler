import type { BuyChain, BuyVs, Share } from '@/api/generated'
import { Heat, HeatCell } from '@/components/shared/heat-cell'
import { Hint } from '@/components/shared/hint'
import { Gun } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { live } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { BUY } from '@/lib/text/format'
import { BUYS, BUY_GUN, BUY_LIMIT, MIN_GAP, TINT_MAX, buyGrid, vsTint } from './economy-data'

const lower = (s: string) => s.toLowerCase()

const wonTip = (title: string, won: Share, league?: Share) =>
  tip(title, gamesLine(won, 'rounds'), againstLine(won, league, undefined, 'rounds'))

const vsTip = (c: BuyVs) =>
  wonTip(`${BUY[c.buy]} against a ${lower(BUY[c.against])}: won`, c.won, c.league)

type CellProps = { label: string; won?: Share; tip?: string; tint?: ReturnType<typeof vsTint> }

function Cell({ label, won, tip: text, tint }: CellProps) {
  const gap = tint && Math.abs(tint.diff) >= MIN_GAP ? tint : undefined
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end gap-1.5 text-center">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="grid">
        <HeatCell
          share={won}
          tip={text}
          heat={gap?.tone === 'positive' ? Heat.better : Heat.worse}
          depth={gap ? gap.mix / TINT_MAX : 0}
        />
      </dd>
    </div>
  )
}

type GroupProps = { title: string; gun: string; tip: string; cells: CellProps[] }

function Group({ title, gun, tip, cells }: GroupProps) {
  return (
    <li className="rounded-md bg-raised p-3">
      <div className="flex h-10 items-start justify-between gap-2">
        <h3 className="text-section font-semibold">
          <Hint tip={tip}>{title}</Hint>
        </h3>
        <span aria-hidden className="opacity-60">
          <Gun weapon={gun} name={title} width={88} />
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-1">
        {cells.map((c) => (
          <Cell key={c.label} {...c} />
        ))}
      </dl>
    </li>
  )
}

type BuyVsBlockProps = { vs: BuyVs[]; pistol: BuyChain }

export function BuyVsBlock({ vs, pistol }: BuyVsBlockProps) {
  if (vs.length === 0 && !live(pistol.pistol)) return null
  const grid = buyGrid(vs)
  return (
    <Block
      mark="credits"
      title="Win rate vs enemy buy"
      sub="Each cell is their buy against the enemy's buy. Overtime is left out."
      lead="A coloured cell is at least 5 points away from the league. Pistol cells have no league number."
    >
      <Legend
        items={[
          { name: 'Better than the league', look: 'bg-positive/50' },
          { name: 'Worse than the league', look: 'bg-negative/50' },
        ]}
      />
      <ul className="grid gap-3 @md:grid-cols-2 @[54rem]:grid-cols-4">
        <Group
          title="Pistol"
          gun="ghost"
          tip="The first round of each half, and the two rounds after a won one"
          cells={[
            {
              label: 'Pistol',
              won: pistol.pistol,
              tip: wonTip('Pistol rounds won', pistol.pistol),
            },
            {
              label: 'Conversion',
              won: pistol.conversion,
              tip: wonTip('Next round won after a won pistol', pistol.conversion),
            },
            {
              label: 'Bonus',
              won: pistol.bonus,
              tip: wonTip('Third round won after winning the first two', pistol.bonus),
            },
          ]}
        />
        {BUYS.map((b, i) => (
          <Group
            key={b}
            title={BUY[b]}
            gun={BUY_GUN[b]}
            tip={BUY_LIMIT[b]}
            cells={BUYS.map((against, j) => {
              const c = grid[i][j]
              return {
                label: `vs ${lower(BUY[against]).replace(' buy', '')}`,
                won: c?.won,
                tip: c && vsTip(c),
                tint: c && vsTint(c),
              }
            })}
          />
        ))}
      </ul>
    </Block>
  )
}
