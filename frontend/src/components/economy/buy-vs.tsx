import type { BuyChain, BuyVs, Share } from '@/api/generated'
import { Hint, Tip } from '@/components/shared/hint'
import { Gun } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { isSmall, live, percentOf, solid } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { BUYS, BUY_FILL, BUY_GUN, BUY_LIMIT, MIN_GAP, buyGrid, vsTint } from './economy-data'

const GOOD = `${BUY_FILL.full} text-background in-data-[theme=light]:text-foreground`

const lower = (s: string) => s.toLowerCase()

const textOf = (s: Share) => `${s.count}/${s.total}${isSmall(s) ? '' : ` (${percentOf(s)}%)`}`

const vsTip = (c: BuyVs) =>
  `${BUY[c.buy]} against a ${lower(BUY[c.against])}: won ${textOf(c.won)}${
    solid(c.league) ? `, the league ${textOf(c.league)}` : ''
  }${isSmall(c.won) ? '. Too few rounds to read.' : ''}`

type CellProps = { label: string; won?: Share; tip?: string; tint?: ReturnType<typeof vsTint> }

function Cell({ label, won, tip, tint }: CellProps) {
  const few = !live(won) || isSmall(won)
  const gap = few || !tint || Math.abs(tint.diff) < MIN_GAP ? undefined : tint
  const better = gap?.tone === 'positive'
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end gap-1.5 text-center">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd>
        <Tip tip={live(won) ? tip : undefined}>
          <span
            tabIndex={live(won) ? 0 : undefined}
            className={cn(
              'flex min-h-16 flex-col items-center justify-center rounded-sm tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
              better ? GOOD : 'bg-track',
            )}
            style={
              gap && !better
                ? { background: `color-mix(in oklab, var(--negative) ${gap.mix}%, var(--track))` }
                : undefined
            }
          >
            {live(won) && !few && (
              <span className="font-label text-lg leading-6 font-bold">{percentOf(won)}%</span>
            )}
            <span className={few ? 'text-muted-foreground' : 'text-caption'}>
              {live(won) ? `${won.count}/${won.total}` : '-'}
            </span>
          </span>
        </Tip>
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
          <Gun weapon={gun} width={88} />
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
      lead="Blue: they win at least 5 points more than the league. Red: at least 5 less. Pistol cells have no league number."
    >
      <ul className="grid gap-3 @md:grid-cols-2 @[54rem]:grid-cols-4">
        <Group
          title="Pistol"
          gun="ghost"
          tip="The first round of each half, and the two rounds after a won one"
          cells={[
            {
              label: 'Pistol',
              won: pistol.pistol,
              tip: `Pistol rounds won: ${textOf(pistol.pistol)}`,
            },
            {
              label: 'Conversion',
              won: pistol.conversion,
              tip: `Next round won after a won pistol: ${textOf(pistol.conversion)}`,
            },
            {
              label: 'Bonus',
              won: pistol.bonus,
              tip: `Third round won after winning the first two: ${textOf(pistol.bonus)}`,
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
