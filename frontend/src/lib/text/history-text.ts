import type { GameRef, HistorySeries, HistoryVeto, Share } from '@/api/generated'
import { VetoAction, VetoWho } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'

export const pickedWord = (by: VetoWho | null | undefined, team: string, opponent: string) =>
  by === VetoWho.team
    ? `picked by ${team}`
    : by === VetoWho.opponent
      ? `picked by ${opponent}`
      : by
        ? VetoAction.decider
        : ''

export const vetoSentence = (step: HistoryVeto, team: string, opponent: string) => {
  const map = mapTitle(step.map)
  if (step.kind === VetoAction.decider) return `${map} left over`
  const who = step.who === VetoWho.team ? team : opponent
  return `${who} ${step.kind === VetoAction.ban ? 'banned' : 'picked'} ${map}`
}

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

type HistoryOptions = { opponents: string[]; maps: string[]; agents: string[] }

const sorted = (set: Set<string>) => [...set].sort((a, b) => a.localeCompare(b))

export const historyOptions = (matches: HistorySeries[]): HistoryOptions => {
  const opponents = new Set<string>()
  const maps = new Set<string>()
  const agents = new Set<string>()
  for (const s of matches) {
    opponents.add(s.opponent)
    for (const m of s.games) {
      maps.add(m.map)
      m.agents.forEach((a) => agents.add(a))
      m.their_agents.forEach((a) => agents.add(a))
    }
  }
  return { opponents: sorted(opponents), maps: sorted(maps), agents: sorted(agents) }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const shortDate = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

export const byEvent = (rows: HistorySeries[]) => {
  const groups = new Map<string, HistorySeries[]>()
  for (const s of rows) groups.set(s.event, [...(groups.get(s.event) ?? []), s])
  return [...groups]
}
