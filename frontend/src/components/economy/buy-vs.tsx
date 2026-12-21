import type { BuyChain, Share as ShareValue } from '@/api/generated'
import type { BuyVs } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'
import { BUYS, buyGrid, vsTint } from './economy-data'

type BuyVsBlockProps = { vs: BuyVs[]; pistol?: BuyChain | null }

const lower = (s: string) => s.toLowerCase()

function Cell({ c }: { c?: BuyVs }) {
  if (!c || !live(c.won)) return <td className="h-16 rounded-sm bg-track text-faint">—</td>
  const tint = vsTint(c)
  const few = isSmall(c.won)
  const tip = `${BUY[c.buy]} against a ${lower(BUY[c.against])}: won ${c.won.count} of ${c.won.total} (${percentOf(c.won)}%)${
    live(c.league)
      ? `, the league ${percentOf(c.league)}% (${c.league.count} of ${c.league.total})`
      : ''
  }${few ? '. Too few rounds to read.' : ''}`
  return (
    <Tip tip={tip}>
      <td
        tabIndex={0}
        className={`h-16 min-w-24 rounded-sm px-1 tabular-nums focus-visible:outline-2 focus-visible:outline-ring ${few ? 'text-muted-foreground opacity-60' : ''}`}
        style={{
          background: `color-mix(in oklab, var(--${tint?.tone ?? 'positive'}) ${few ? 0 : (tint?.mix ?? 0)}%, var(--track))`,
        }}
      >
        <span className="block text-section font-semibold">{percentOf(c.won)}%</span>
        <span className="block text-caption text-muted-foreground">
          {few ? 'too few: ' : 'won '}
          {c.won.count} of {c.won.total}
        </span>
      </td>
    </Tip>
  )
}

type StepProps = { label: string; share: ShareValue; first?: boolean }

function Step({ label, share, first }: StepProps) {
  return (
    <li className="flex items-center gap-3 max-lg:flex-1">
      <span aria-hidden className="w-3 text-center text-faint">
        {first ? '' : '→'}
      </span>
      <Tip
        tip={`${label}: ${share.count} of ${share.total} (${live(share) ? percentOf(share) : 0}%)`}
      >
        <span
          tabIndex={0}
          className="block rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="block text-label text-muted-foreground">{label}</span>
          <span className="block text-section font-semibold tabular-nums">
            {live(share) ? `${percentOf(share)}%` : '—'}
          </span>
          <Share share={share} unit="rounds" compact className="text-caption text-faint" />
        </span>
      </Tip>
    </li>
  )
}

// Buy against buy as a 3x3, with the pistol chain to its left so the block reads from the first round on.
export function BuyVsBlock({ vs, pistol }: BuyVsBlockProps) {
  const grid = buyGrid(vs)
  if (grid.every((r) => r.every((c) => !c))) return null
  return (
    <Block
      title="What wins against what?"
      sub="Each cell: rounds won with the buy in the row against the buy in the column. Green is better than the league, red is worse, deeper is further away. Pistol: the first round of each half. Overtime is left out."
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {pistol && (
          <div className="lg:w-44 lg:shrink-0">
            <h3 className="mb-2 text-label text-muted-foreground">After a pistol round</h3>
            <ol className="flex flex-wrap gap-x-4 gap-y-3 lg:flex-col lg:gap-y-3">
              <Step first label="Pistol won" share={pistol.pistol} />
              <Step label="Next round won" share={pistol.conversion} />
              <Step label="Round after won" share={pistol.bonus} />
            </ol>
          </div>
        )}
        <div className="min-w-0 flex-1 overflow-x-auto">
          <table className="w-full min-w-[420px] border-separate border-spacing-1 text-center">
            <caption className="sr-only">Rounds won by their buy and the opponent's buy</caption>
            <thead>
              <tr>
                <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                  Their buy / opponent's
                </th>
                {BUYS.map((b) => (
                  <th key={b} scope="col" className="text-label font-medium">
                    vs {lower(BUY[b])}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BUYS.map((b, i) => (
                <tr key={b}>
                  <th scope="row" className="pr-2 text-left font-medium">
                    {BUY[b]}
                  </th>
                  {grid[i].map((c, j) => (
                    <Cell key={BUYS[j]} c={c} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-caption text-faint">
            Tint: the gap to the league. Green is above it, red below.
          </p>
        </div>
      </div>
    </Block>
  )
}
