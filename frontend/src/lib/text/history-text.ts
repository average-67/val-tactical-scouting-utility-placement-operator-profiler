import type { GameRef, HistorySeries, Share } from '@/api/generated'

const refKey = (g: GameRef) => `${g.date}|${g.opponent}|${g.game_number}`

export const onlyGames = (matches: HistorySeries[], games: GameRef[]) => {
  const kept = new Set(games.map(refKey))
  return matches.flatMap((s) => {
    const found = s.games.filter((m) => kept.has(refKey({ ...m, opponent: s.opponent })))
    return found.length ? [{ ...s, games: found }] : []
  })
}

export const seriesRecord = (matches: HistorySeries[]): Share => ({
  count: matches.filter((s) => s.won).length,
  total: matches.filter((s) => s.won !== null).length,
})

type Counted = { value: string; count: number }[]

const mostFirst = (names: string[]): Counted => {
  const found = new Map<string, number>()
  names.forEach((name) => found.set(name, (found.get(name) ?? 0) + 1))
  return [...found]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
}

export type HistoryOptions = { opponents: Counted; maps: Counted; agents: Counted }

export const historyOptions = (matches: HistorySeries[]): HistoryOptions => {
  const games = matches.flatMap((s) => s.games)
  return {
    opponents: mostFirst(matches.map((s) => s.opponent)),
    maps: mostFirst(games.map((g) => g.map)),
    agents: mostFirst(games.flatMap((g) => [...new Set([...g.agents, ...g.their_agents])])),
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const partsOf = (iso: string) => iso.split('-').map(Number)

export const shortDate = (iso: string) => {
  const [year, month, day] = partsOf(iso)
  return `${day}/${month}/${year}`
}

export const dateTip = (iso: string) => {
  const [year, month, day] = partsOf(iso)
  return `${day} ${MONTHS[month - 1]} ${year}`
}
