import { type HistorySeries, Side, VetoAction, VetoWho } from '@/api/generated'
import { byEvent } from './trend'

export function mapTrend(matches: HistorySeries[], map: string) {
  const series = matches.toReversed()
  const inVeto = series.flatMap((m) => {
    const step = m.veto?.find((s) => s.map === map)
    if (!step) return []
    return [{ event: m.event, hit: step.kind === VetoAction.pick && step.who === VetoWho.team }]
  })
  return {
    picked: byEvent(inVeto),
    won: byEvent(
      series.flatMap((m) =>
        m.games
          .filter((g) => g.map === map)
          .flatMap((g) => (g.won == null ? [] : [{ event: m.event, hit: g.won }])),
      ),
    ),
  }
}

export function sideTrend(matches: HistorySeries[], map: string) {
  const maps = matches
    .toReversed()
    .flatMap((m) => m.games.filter((g) => g.map === map).map((g) => ({ ...g, event: m.event })))
  const on = (side: Side) => {
    const rounds = maps.flatMap((g) =>
      g.rounds
        .filter((r) => r.side === side)
        .map((r) => ({ event: g.event, hit: r.winner === VetoWho.team })),
    )
    return {
      share: { count: rounds.filter((r) => r.hit).length, total: rounds.length },
      points: byEvent(rounds),
    }
  }
  return { attack: on(Side.attacker), defence: on(Side.defender) }
}
