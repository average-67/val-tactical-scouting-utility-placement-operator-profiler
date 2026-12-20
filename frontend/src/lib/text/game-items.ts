import type { HistorySeries } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'
import { shortDate } from '@/lib/text/history-text'

export type GameItem = { id: string; label: string; date?: string; divider?: boolean }

// One row per map: "13/03/2025, vs C9, Ascent 13-7, won". Rounds are the map score, never per-round rows.
export const gameItemsFromHistory = (
  series: HistorySeries[],
  tagOf: (opponent: string) => string = (o) => o,
): GameItem[] =>
  series.flatMap((s) =>
    s.maps.map((m) => {
      const date = m.date || s.date
      const score = `${m.score.count}-${m.score.total - m.score.count}`
      return {
        id: `${s.key}-${m.number}-${m.map}`,
        date,
        label: `${shortDate(date)}, vs ${tagOf(s.opponent)}, ${mapTitle(m.map)} ${score}, ${m.won ? 'won' : 'lost'}`,
      }
    }),
  )
