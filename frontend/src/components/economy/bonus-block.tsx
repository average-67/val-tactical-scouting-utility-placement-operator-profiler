import { BuyKind } from '@/api/generated'
import type { BuyChain, Habit, HabitsOut, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Tip } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block } from '@/components/shared/layout'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { Share } from '@/components/shared/share'
import { percentOf, solid } from '@/lib/stats/shapes'
import { BUY } from '@/lib/text/format'

type StepProps = { label: string; share: ShareValue; first?: boolean }

function Step({ label, share, first }: StepProps) {
  return (
    <li className="flex items-center gap-3 max-lg:flex-1">
      <span aria-hidden className="w-3 text-center text-faint">
        {first ? '' : '→'}
      </span>
      <Tip
        tip={`${label}: ${share.count} of ${share.total}${solid(share) ? ` (${percentOf(share)}%)` : ''}`}
      >
        <span
          tabIndex={0}
          className="block rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="block text-label text-muted-foreground">{label}</span>
          <span className="block text-section font-semibold tabular-nums">
            {solid(share) ? `${percentOf(share)}%` : '—'}
          </span>
          <Share share={share} unit="rounds" compact className="text-caption text-faint" />
        </span>
      </Tip>
    </li>
  )
}

type BonusBlockProps = { h: HabitsOut; pistol?: BuyChain | null; lightBuy?: Habit }

export function BonusBlock({ h, pistol, lightBuy }: BonusBlockProps) {
  const { habitRow } = useAccuracyRows()
  const b = h.bonus
  if (!b) return null
  return (
    <Block
      mark="credits"
      title="What happens after a pistol round?"
      lead="From a won pistol to the third round, then what they buy."
      sub="Pistol: the first round of each half, so the next rounds are 2 and 14, then 3 and 15."
    >
      {pistol && (
        <ol className="mb-6 flex flex-wrap gap-x-8 gap-y-3">
          <Step first label="Pistol won" share={pistol.pistol} />
          <Step label="Next round won" share={pistol.conversion} />
          <Step label="Round after won" share={pistol.bonus} />
        </ol>
      )}
      <h3 className="mb-2 text-label text-muted-foreground">What they buy after a won pistol</h3>
      <BarList
        items={[BuyKind.eco, BuyKind.half, BuyKind.full].flatMap((k) => {
          const share = b.buys[k]
          return share ? [{ key: k, label: BUY[k], share, ref: b.league_buys[k] }] : []
        })}
      />
      {lightBuy && (
        <>
          <h3 className="mt-5 mb-2 text-label text-muted-foreground">
            After a lost pistol <HoldsUp row={habitRow(lightBuy.key)} />
          </h3>
          <BarList
            items={[
              {
                key: 'light',
                label: 'Light buy',
                share: lightBuy.rate,
                hint: 'Rounds after a lost pistol bought light, with 4,000 credits or more',
              },
            ]}
          />
        </>
      )}
    </Block>
  )
}
