import { type HistorySeries, VetoAction, VetoWho } from '@/api/generated'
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
