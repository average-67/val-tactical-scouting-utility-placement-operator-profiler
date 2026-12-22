import type { HistorySeries } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'
import { shortDate } from '@/lib/text/history-text'

export type GameItem = { id: string; label: string; date?: string; divider?: boolean }

export const gameItemsFromHistory = (
  series: HistorySeries[],
  tagOf: (opponent: string) => string = (o) => o,
): GameItem[] =>
  series.flatMap((s) =>
    s.games.map((m) => {
      const date = m.date || s.date
      const score = `${m.score.count}-${m.score.total - m.score.count}`
      return {
        id: `${s.key}-${m.game_number}-${m.map}`,
        date,
        label: `${shortDate(date)}, vs ${tagOf(s.opponent)}, ${mapTitle(m.map)} ${score}, ${m.won === null ? 'result unknown' : m.won ? 'won' : 'lost'}`,
      }
    }),
  )
