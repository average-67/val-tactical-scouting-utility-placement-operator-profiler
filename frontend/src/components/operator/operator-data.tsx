import type { BuyKind, OperatorOut, Rate } from '@/api/generated'
import type { Line } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { BUY } from '@/lib/text/format'
import { apart } from '@/lib/stats/habits'
import { live } from '@/lib/stats/rate'

export type OperatorKpi = {
  label: string
  rate: Rate
  league?: Rate
  against?: string
  note?: string
}

export const holderAgentOf = (o: OperatorOut) =>
  (o.by_agent ?? []).filter((a) => live(a.held)).sort((a, b) => b.held.x - a.held.x)[0]

export const mapsByHold = (o: OperatorOut) => [...o.by_map].sort((a, b) => b.hold.x - a.hold.x)

export const buyRows = (o: OperatorOut) =>
  (Object.keys(BUY) as BuyKind[]).flatMap((b) => {
    const rate = o.by_buy[b]
    return rate ? [{ key: b, label: BUY[b], rate }] : []
  })

export function operatorKpis(o: OperatorOut, gun: string): OperatorKpi[] {
  const precise = o.pickups_precise
  return [
    {
      label: `Rounds won with the ${gun}`,
      rate: o.won_with,
      league: o.won_without,
      against: 'rounds without',
    },
    {
      label: 'Opening duels won by the holder',
      rate: o.opening_duels,
      league: o.league_opening_duels,
    },
    { label: 'Maps where it changed hands', rate: o.changes_hands },
    {
      label: 'Rounds with a mid-round pickup',
      rate: o.pickups,
      note:
        !precise || precise.hidden
          ? undefined
          : `${precise.x}/${precise.n} ${precise.unit} with a known pickup spot`,
    },
  ].flatMap((k) => (k.rate ? [{ ...k, rate: k.rate }] : []))
}

export function operatorLines(o: OperatorOut, gun: string): Line[] {
  const lines: Line[] = []
  if (o.main_holder && o.hold.attacker.x + o.hold.defender.x > 0)
    lines.push({
      lead: `${o.main_holder} is their main ${gun} holder.`,
      rest: (
        <>
          On defence <RateText rate={o.hold.defender} />, on attack{' '}
          <RateText rate={o.hold.attacker} />.
        </>
      ),
    })
  const w = apart(o.won_with, o.won_without)
  if (w !== 0)
    lines.push({
      lead: w > 0 ? `They win more with the ${gun}.` : `They win less with the ${gun}.`,
      rest: (
        <>
          With <RateText rate={o.won_with} />, without <RateText rate={o.won_without} />.
        </>
      ),
    })
  const d = apart(o.opening_duels, o.league_opening_duels)
  if (d !== 0)
    lines.push({
      lead:
        d > 0
          ? `Their ${gun} wins more opening duels than the league.`
          : `Their ${gun} wins fewer opening duels than the league.`,
      rest: (
        <>
          <RateText rate={o.opening_duels} /> against <RateText rate={o.league_opening_duels} />.
        </>
      ),
    })
  return lines
}
