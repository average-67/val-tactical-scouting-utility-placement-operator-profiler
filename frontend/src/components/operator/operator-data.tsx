import {
  BuyKind,
  type OperatorOut,
  type OperatorTimingOut,
  type Share as ShareValue,
  type WeaponTier,
} from '@/api/generated'
import type { MapPoint } from '@/components/map/map-view'
import { cellToUv } from '@/lib/map/layer'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { BUY, capitalise } from '@/lib/text/format'
import { numberOf, shareText, solid } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'

export const buyRows = (o: OperatorOut) =>
  (Object.keys(BUY) as BuyKind[]).flatMap((b) => {
    const share = o.by_buy[b]
    return share && b !== BuyKind.pistol ? [{ key: b, label: BUY[b], share }] : []
  })

export const mapNumberRows = ({ by_map_number: n }: OperatorOut) =>
  n
    ? [
        { key: 'early', label: 'Full buy, maps 1 and 2', share: n.early },
        { key: 'late', label: 'Full buy, map 3+', share: n.late },
      ]
    : []

export const handsChanged = (o: OperatorOut): ShareValue =>
  o.by_map.reduce(
    (s, m) => ({ count: s.count + m.changes_hands.count, total: s.total + m.changes_hands.total }),
    { count: 0, total: 0 },
  )

export const stat = (
  label: string,
  share: ShareValue,
  unit: string,
  league?: ShareValue | null,
) => ({
  label,
  ...numberOf(share, unit),
  tip: tip(label, gamesLine(share, unit), againstLine(share, league, 'the league', unit)),
})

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
    label: `${w.start_s} → ${w.end_s}\u00a0s`,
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

export function timingLine(
  t: OperatorTimingOut,
  holder: string | null | undefined,
  gun: string,
): Line | undefined {
  const [first, second] = t.windows
  if (!first || !solid(first.rate)) return undefined
  const forward = 2 * first.rate.count > first.rate.total
  const part = (r: ShareValue) => (forward ? r : { count: r.total - r.count, total: r.total })
  const text = (r: ShareValue) => shareText(r, 'defence rounds')
  const at = first.cells[0]?.callout
  return {
    lead: `Their ${gun} ${forward ? 'holds forward' : 'stays back'} in ${text(part(first.rate))}, 0 to 20\u00a0s.`,
    rest: [
      second && second.rate.total > 0 && `20 to 40\u00a0s: ${text(part(second.rate))}.`,
      at && `Most often at ${at}.`,
      holder && `${holder} is their ${gun} player.`,
    ]
      .filter(Boolean)
      .join(' '),
  }
}
