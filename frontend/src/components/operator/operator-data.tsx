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
import { BUY, capitalise } from '@/lib/text/format'
import { percentOf, solid } from '@/lib/stats/shapes'

export const mapsByHold = (o: OperatorOut) =>
  [...o.by_map].sort((a, b) => b.hold.count - a.hold.count)

export const buyRows = (o: OperatorOut) =>
  (Object.keys(BUY) as BuyKind[]).flatMap((b) => {
    const share = o.by_buy[b]
    return share ? [{ key: b, label: BUY[b], share }] : []
  })

export const mapNumberRows = ({ by_map_number: n }: OperatorOut) =>
  n
    ? [
        { key: 'early', label: 'Full buy, maps 1 and 2', share: n.early },
        { key: 'late', label: 'Full buy, map 3 on', share: n.late },
      ]
    : []

export const handsChanged = (o: OperatorOut): ShareValue =>
  o.by_map.reduce(
    (s, m) => ({ count: s.count + m.changes_hands.count, total: s.total + m.changes_hands.total }),
    { count: 0, total: 0 },
  )

type HolderCut = { agent?: string; player?: string }

export function holderLine(o: OperatorOut, gun: string, cut: HolderCut = {}): Line | undefined {
  const { attacker, defender } = o.hold
  if (attacker.count + defender.count === 0) return undefined
  const rounds = (
    <>
      <Share share={defender} unit="defence rounds" percent /> and{' '}
      <Share share={attacker} unit="attack rounds" percent />.
    </>
  )
  if (cut.player) return { lead: `${cut.player} has held the ${gun}.`, rest: <>In {rounds}</> }
  if (cut.agent)
    return { lead: `${capitalise(cut.agent)} has held the ${gun}.`, rest: <>In {rounds}</> }
  return {
    lead: o.main_holder ? `${o.main_holder} is their ${gun} player.` : `They have held the ${gun}.`,
    rest: <>The team has one in {rounds}</>,
  }
}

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

// the share's total is the team's defence rounds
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

export const TIER_WEAPON: Record<WeaponTier, string> = {
  sidearm: 'classic',
  smg: 'spectre',
  shotgun: 'judge',
  rifle: 'vandal',
  sniper: 'operator',
  heavy: 'odin',
}

export const holderOrder = (ranks: AgentOperatorRank[], ticked: string[]) =>
  ranks.filter((r) => ticked.includes(r.agent)).map((r) => r.agent)

export function timingLine(
  t: OperatorTimingOut,
  holder: string | null | undefined,
  gun: string,
): Line | undefined {
  const [first, second] = t.windows
  if (!first || !solid(first.rate)) return undefined
  const forward = 2 * first.rate.count > first.rate.total
  const part = (r: ShareValue) => (forward ? r : { count: r.total - r.count, total: r.total })
  const text = (r: ShareValue) =>
    `${r.count} of ${r.total} defence rounds${solid(r) ? ` (${percentOf(r)}%)` : ''}`
  const at = first.cells[0]?.callout
  return {
    lead: `Their ${gun} ${forward ? 'holds forward' : 'stays back'} in ${text(part(first.rate))} between 0 and 20 s.`,
    rest: [
      second && second.rate.total > 0 && `From 20 to 40 s: ${text(part(second.rate))}.`,
      at && `Most often at ${at}.`,
      holder && `${holder} is their ${gun} player.`,
    ]
      .filter(Boolean)
      .join(' '),
  }
}
