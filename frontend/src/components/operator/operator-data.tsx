import type {
  AgentOperatorRank,
  BuyKind,
  OperatorOut,
  OperatorTimingOut,
  Share as ShareValue,
  WeaponTier,
} from '@/api/generated'
import type { TimelineMark } from '@/components/shared/timeline-strip'
import type { LayerName, LayerWindow } from '@/components/map/map-layers'
import { cellToUv } from '@/lib/map/layer'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { BUY } from '@/lib/text/format'
import { live, percentOf, solid } from '@/lib/stats/shapes'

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
      league: o.league_won_with,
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
      lead: `${gun} holder: ${o.main_holder}`,
      rest: (
        <>
          Held on defence <Share share={o.hold.defender} unit="rounds" percent />, on attack{' '}
          <Share share={o.hold.attacker} unit="rounds" percent />. Every other team: defence{' '}
          <Share share={o.league_hold.defender} unit="rounds" percent />, attack{' '}
          <Share share={o.league_hold.attacker} unit="rounds" percent />.
        </>
      ),
    })
  lines.push(
    {
      lead: `Rounds won with and without the ${gun}`,
      rest: (
        <>
          With it <Share share={o.won_with} unit="rounds" percent />, without{' '}
          <Share share={o.won_without} unit="rounds" percent />. Every other team: with{' '}
          <Share share={o.league_won_with} unit="rounds" percent />, without{' '}
          <Share share={o.league_won_without} unit="rounds" percent />.
        </>
      ),
    },
    {
      lead: `Opening duels won by the ${gun} holder`,
      rest: (
        <>
          <Share share={o.opening_duels} unit="rounds" percent />. Every other team:{' '}
          <Share share={o.league_opening_duels} unit="rounds" percent />.
        </>
      ),
    },
  )
  return lines
}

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

// Cells of one 20 s window as minimap cells; the share's total is the team's defence rounds.
export const windowLayers = (t: OperatorTimingOut): LayerWindow[] =>
  t.windows.map((w) => ({
    label: `${w.start_s}–${w.end_s} s`,
    total: w.no_operator_alive.total,
    cells: w.cells.map((c) => ({
      ...cellToUv(c.cell, t.layer.grid),
      count: c.rounds.count,
      total: c.rounds.total,
    })),
  }))

export const windowNames = (t: OperatorTimingOut): LayerName[] =>
  t.windows.flatMap((w) =>
    w.cells.map((c) => ({ ...cellToUv(c.cell, t.layer.grid), callout: c.callout })),
  )

// One catalog weapon stands for each tier in the buy rows.
export const TIER_WEAPON: Record<WeaponTier, string> = {
  sidearm: 'classic',
  smg: 'spectre',
  shotgun: 'judge',
  rifle: 'vandal',
  sniper: 'operator',
  heavy: 'odin',
}

// One mark per time window, at its middle second; a window with 8+ rounds names its stance.
export const forwardMarks = (t: OperatorTimingOut, fwd: string): TimelineMark[] =>
  t.windows.map((w) => ({
    label: `${w.start_s}–${w.end_s} s${w.rate.total >= 8 && w.stance !== 'none' ? `, ${w.stance === 'forward' ? fwd : 'held back'}` : ''}`,
    seconds: (w.start_s + w.end_s) / 2,
    sample: w.rate,
  }))

// The ticked agents in the league's holder order.
export const holderOrder = (ranks: AgentOperatorRank[], ticked: string[]) =>
  ranks.filter((r) => ticked.includes(r.agent)).map((r) => r.agent)

// The spec sentence for a chosen map: where the holder stands in the first 20 s, and the 20 to 40 s after.
export function timingLine(
  t: OperatorTimingOut,
  holder: string | null | undefined,
  gun: string,
): Line | undefined {
  const [first, second] = t.windows
  const at = first?.cells[0]
  if (!holder || !at || !solid(at.rounds)) return undefined
  const text = (s: ShareValue) => `${s.count} of ${s.total} defence rounds (${percentOf(s)}%)`
  const same = second?.cells.find((c) => c.callout === at.callout)
  const next = second?.cells[0]
  return {
    lead: `${holder}, their main ${gun} player, holds ${at.callout} in ${text(at.rounds)} between 0 and 20 s.`,
    rest: same
      ? `Between 20 and 40 s: ${percentOf(same.rounds)}% there, ${same.rounds.count} of ${same.rounds.total} defence rounds.`
      : next
        ? `Between 20 and 40 s: ${next.callout}, ${text(next.rounds)}.`
        : 'Fewer than five of their places reach 8 rounds between 20 and 40 s.',
  }
}
