import type { BuyKind, OperatorOut, Share as ShareValue } from '@/api/generated'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { BUY } from '@/lib/text/format'
import { apart } from '@/lib/stats/habits'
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
  const precise = o.pickups_precise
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
      note: precise
        ? `${precise.count}/${precise.total} rounds with a known pickup spot`
        : undefined,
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
  const w = apart(o.won_with, o.won_without)
  if (w !== 0)
    lines.push({
      lead: w > 0 ? `They win more with the ${gun}.` : `They win less with the ${gun}.`,
      rest: (
        <>
          With <Share share={o.won_with} unit="rounds" percent />, without{' '}
          <Share share={o.won_without} unit="rounds" percent />.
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
          <Share share={o.opening_duels} unit="rounds" percent /> against{' '}
          <Share share={o.league_opening_duels} unit="rounds" percent />.
        </>
      ),
    })
  return lines
}
