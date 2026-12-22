import type {
  AgentOperatorRank,
  BuyKind,
  OperatorOut,
  OperatorTimingOut,
  Share as ShareValue,
  WeaponTier,
} from '@/api/generated'
import type { MapPoint } from '@/components/map/map-view'
import { cellToUv } from '@/lib/map/layer'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { BUY } from '@/lib/text/format'
import { percentOf, solid } from '@/lib/stats/shapes'

export const mapsByHold = (o: OperatorOut) =>
  [...o.by_map].sort((a, b) => b.hold.count - a.hold.count)

export const buyRows = (o: OperatorOut) =>
  (Object.keys(BUY) as BuyKind[]).flatMap((b) => {
    const share = o.by_buy[b]
    return share ? [{ key: b, label: BUY[b], share }] : []
  })

// full buys early and late in a series: the gun shows up more or less as it goes on
export const mapNumberRows = ({ by_map_number: n }: OperatorOut) =>
  n
    ? [
        { key: 'early', label: 'Full buy, maps 1 and 2', share: n.early },
        { key: 'late', label: 'Full buy, map 3 on', share: n.late },
      ]
    : []

// maps where more than one player had the gun, of the maps where anyone did
export const handsChanged = (o: OperatorOut): ShareValue =>
  o.by_map.reduce(
    (s, m) => ({ count: s.count + m.changes_hands.count, total: s.total + m.changes_hands.total }),
    { count: 0, total: 0 },
  )

export const holderLine = (o: OperatorOut, gun: string): Line | undefined =>
  o.main_holder
    ? {
        lead: `${o.main_holder} is their ${gun} player.`,
        rest: (
          <>
            The team has one in <Share share={o.hold.defender} unit="defence rounds" percent /> and{' '}
            <Share share={o.hold.attacker} unit="attack rounds" percent />.
          </>
        ),
      }
    : undefined

// The tested rule: of the ticked agents, the one highest in the league's list holds it most.
export function topTicked(ranks: AgentOperatorRank[], ticked: string[]) {
  return ranks.find((r) => ticked.includes(r.agent))
}

export const holderOn = (o: OperatorOut, agent: string) =>
  (o.last_holder ?? []).find((h) => h.agent === agent)

export const TIER_LABEL: Record<WeaponTier, string> = {
  sidearm: 'Sidearm',
  smg: 'SMG',
  shotgun: 'Shotgun',
  rifle: 'Rifle',
  sniper: 'Sniper',
  heavy: 'Heavy',
}

// The cells of each 20 s window as map marks; the share's total is the team's defence rounds.
export const windowLayers = (t: OperatorTimingOut) =>
  t.windows.map((w) => ({
    label: `${w.start_s}–${w.end_s} s`,
    total: w.no_operator_alive.total,
    cells: w.cells.map((c): MapPoint => ({
      id: String(c.cell),
      ...cellToUv(c.cell, t.layer.grid),
      weight: c.rounds.count,
      rate: c.rounds,
      label: c.callout,
    })),
  }))

// One catalog weapon stands for each tier in the buy rows.
export const TIER_WEAPON: Record<WeaponTier, string> = {
  sidearm: 'classic',
  smg: 'spectre',
  shotgun: 'judge',
  rifle: 'vandal',
  sniper: 'operator',
  heavy: 'odin',
}

// The ticked agents in the league's holder order.
export const holderOrder = (ranks: AgentOperatorRank[], ticked: string[]) =>
  ranks.filter((r) => ticked.includes(r.agent)).map((r) => r.agent)

// The spec sentence for a chosen map: how often the holder stands forward (or back) in the first
// 20 s, of the defence rounds with the gun, then the 20 s after and their usual place.
export function timingLine(
  t: OperatorTimingOut,
  holder: string | null | undefined,
  gun: string,
): Line | undefined {
  const [first, second] = t.windows
  if (!holder || !first || !solid(first.rate)) return undefined
  const forward = 2 * first.rate.count > first.rate.total
  const part = (r: ShareValue) => (forward ? r : { count: r.total - r.count, total: r.total })
  const text = (r: ShareValue) => `${r.count} of ${r.total} defence rounds (${percentOf(r)}%)`
  const at = first.cells[0]?.callout
  return {
    lead: `${holder}, their main ${gun} player, ${forward ? 'holds forward' : 'stays back'} in ${text(part(first.rate))} between 0 and 20 s.`,
    rest: [
      second && second.rate.total > 0 && `From 20 to 40 s: ${text(part(second.rate))}.`,
      at && `Most often at ${at}.`,
    ]
      .filter(Boolean)
      .join(' '),
  }
}
