import { ChevronRight } from 'lucide-react'
import { BuyKind } from '@/api/generated'
import type { Habit, HabitsOut } from '@/api/generated'
import { BarList, PairBars } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { BUY } from '@/lib/text/format'

type BonusBlockProps = { h: HabitsOut; who: string; lightBuy?: Habit }

// Records of what happened: no verdict, no "holds up".
export function BonusBlock({ h, who, lightBuy }: BonusBlockProps) {
  const b = h.bonus
  if (!b) return null
  const kinds = [BuyKind.eco, BuyKind.half, BuyKind.full]
  return (
    <Block
      title="What do they buy after a won pistol?"
      sub="Round 2 and round 14 after a pistol win, as a share of those rounds. What happened, not a forecast."
    >
      <BonusChain bonus={b} />
      <PairBars
        names={[who, 'League']}
        items={[
          ...kinds.flatMap((k) => {
            const a = b.buys[k]
            const l = b.league_buys[k]
            return a && l ? [{ key: k, label: BUY[k], a, b: l }] : []
          }),
          { key: 'won', label: 'Round won', a: b.won, b: b.league_won },
        ]}
      />
      {lightBuy && (
        <div className="mt-5 space-y-2">
          <h3 className="text-label text-muted-foreground">After a lost pistol</h3>
          <BarList
            items={[
              {
                key: 'light',
                label: 'Light buy',
                share: lightBuy.rate,
                hint: 'Rounds after a lost pistol bought light, with 4,000 credits or more. ',
              },
            ]}
          />
        </div>
      )}
    </Block>
  )
}

type ChainProps = { bonus: NonNullable<HabitsOut['bonus']> }

// Won pistol, then the buy, then the round: three linked steps, each with its own x of n.
function BonusChain({ bonus: b }: ChainProps) {
  const kinds = [BuyKind.eco, BuyKind.half, BuyKind.full]
  const step = 'min-w-0 flex-1 space-y-1'
  const link = <ChevronRight aria-hidden className="size-4 shrink-0 text-faint" />
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className={step}>
        <h3 className="text-label text-muted-foreground">1. Pistol won</h3>
        <p className="tabular-nums">{b.won.total} rounds followed it</p>
      </div>
      {link}
      <div className={step}>
        <h3 className="text-label text-muted-foreground">2. Buy in the next round</h3>
        <ul className="space-y-0.5">
          {kinds.map((k) => {
            const s = b.buys[k]
            return (
              s && (
                <li key={k}>
                  {BUY[k]}: <Share share={s} unit="rounds" percent />
                </li>
              )
            )
          })}
        </ul>
      </div>
      {link}
      <div className={step}>
        <h3 className="text-label text-muted-foreground">3. Round won</h3>
        <p>
          <Share share={b.won} unit="rounds" percent />
        </p>
      </div>
    </div>
  )
}
