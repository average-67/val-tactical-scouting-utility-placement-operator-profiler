import type { BuyRecord, BuyShare } from '@/api/generated'
import { BuyKind } from '@/api/generated'
import { Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { percentOf, percentText, solid } from '@/lib/stats/shapes'
import { sideWord } from '@/lib/text/format'
import { BUY_VERB, biggestGap, moreThanLeague } from './economy-data'

type EconomyVerdictProps = { mix: BuyShare[]; economy: BuyRecord[] }

export function EconomyVerdict({ mix, economy }: EconomyVerdictProps) {
  const gap = biggestGap(mix)
  const eco = economy.find((b) => b.buy === BuyKind.eco)
  const lines: Line[] = []
  if (gap)
    lines.push({
      lead: `They ${BUY_VERB[gap.buy]} ${moreThanLeague(gap) ? 'more' : 'less'} than the league on ${sideWord(gap.side)}.`,
      rest: (
        <>
          <Share share={gap.rounds} unit="rounds" percent />, the league {percentText(gap.league)}.
        </>
      ),
    })
  if (eco && solid(eco.won) && percentOf(eco.won) >= 35)
    lines.push({
      lead: 'Dangerous when they save.',
      rest: (
        <>
          <Share share={eco.won} unit="rounds" percent /> won on a save round.
        </>
      ),
    })
  return (
    <Verdict
      line={lines[0]}
      empty="No buy stands out: every buy is within 5 points of the league, or has too few rounds."
    />
  )
}
