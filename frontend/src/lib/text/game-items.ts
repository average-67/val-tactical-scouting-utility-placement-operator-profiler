import type { GameRef, HistorySeries } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'

/** One map behind a number; `label` is what a screen reader and the hover say. */
export type GameItem = {
  id: string
  date: string
  opponent: string
  won?: boolean | null
  label: string
  map?: string
  score?: string
}

export const gameItems = (series: HistorySeries[]): GameItem[] =>
  series.flatMap((s) =>
    s.games.map((m) => {
      const score = `${m.score.count}:${m.score.total - m.score.count}`
      return {
        id: `${s.key}-${m.game_number}-${m.map}`,
        date: s.date,
        opponent: s.opponent,
        won: m.won,
        label: `${mapTitle(m.map)}, ${score}, ${m.won === null ? 'result unknown' : m.won ? 'won' : 'lost'}`,
        map: m.map,
        score,
      }
    }),
  )

export const refItems = (refs: GameRef[]): GameItem[] =>
  refs.map((g, i) => ({
    id: `${g.date}|${g.opponent}|${g.game_number}|${i}`,
    date: g.date,
    opponent: g.opponent,
    label: g.game_number ? `Map ${g.game_number}` : 'Map',
  }))
