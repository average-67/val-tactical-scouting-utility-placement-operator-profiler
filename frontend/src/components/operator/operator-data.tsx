import type { BuyKind, OperatorOut, Share as ShareValue } from '@/api/generated'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { BUY } from '@/lib/text/format'
import { live } from '@/lib/stats/shapes'

export type OperatorKpi = {
  label: string
  share: ShareValue
  unit: string
  league?: ShareValue
  against?: string
  note?: string
}

export const holderAgentOf = (o: OperatorOut) =>
  (o.by_agent ?? []).filter((a) => live(a.held)).sort((a, b) => b.held.count - a.held.count)[0]

export const mapsByHold = (o: OperatorOut) =>
  [...o.by_map].sort((a, b) => b.hold.count - a.hold.count)

export const buyRows = (o: OperatorOut) =>
  (Object.keys(BUY) as BuyKind[]).flatMap((b) => {
    const share = o.by_buy[b]
    return share ? [{ key: b, label: BUY[b], share }] : []
  })

export function operatorKpis(o: OperatorOut, gun: string): OperatorKpi[] {
  return [
    {
      label: `Rounds won with the ${gun}`,
      share: o.won_with,
      unit: 'rounds',
      league: o.won_without,
      against: 'rounds without',
    },
    {
      label: 'Opening duels won by the holder',
      share: o.opening_duels,
      unit: 'rounds',
      league: o.league_opening_duels,
    },
    { label: 'Maps where it changed hands', share: o.changes_hands, unit: 'maps' },
    {
      label: 'Rounds with a mid-round pickup',
      share: o.pickups,
      unit: 'rounds',
    },
  ].flatMap((k) => (k.share ? [{ ...k, share: k.share }] : []))
}

export function operatorLines(o: OperatorOut, gun: string): Line[] {
  const lines: Line[] = []
  if (o.main_holder && o.hold.attacker.count + o.hold.defender.count > 0)
    lines.push({
      lead: `${o.main_holder} is their main ${gun} holder.`,
      rest: (
        <>
          On defence <Share share={o.hold.defender} unit="rounds" percent />, on attack{' '}
          <Share share={o.hold.attacker} unit="rounds" percent />.
        </>
      ),
    })
  lines.push(
    {
      lead: `Rounds won with and without the ${gun}.`,
      rest: (
        <>
          With <Share share={o.won_with} unit="rounds" percent />, without{' '}
          <Share share={o.won_without} unit="rounds" percent />.
        </>
      ),
    },
    {
      lead: `Opening duels won by the ${gun} holder, and by the league.`,
      rest: (
        <>
          <Share share={o.opening_duels} unit="rounds" percent /> against{' '}
          <Share share={o.league_opening_duels} unit="rounds" percent />.
        </>
      ),
    },
  )
  return lines
}
