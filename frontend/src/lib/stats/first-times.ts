import { type HistorySeries, VetoAction, VetoWho } from '@/api/generated'

const MIN_MAPS = 20
const MIN_PICKS = 10

export type FirstAgent = { map: string; agent: string; player: string; before: number }

const split = (matches: HistorySeries[], key: string) => {
  const at = matches.findIndex((m) => m.key === key)
  return at < 0 ? undefined : { now: matches[at], older: matches.slice(at + 1) }
}

/** A series' agents new to a player with 20+ earlier maps for the team. `matches` is /history, newest first. */
export function firstAgents(matches: HistorySeries[], key: string): FirstAgent[] {
  const cut = split(matches, key)
  if (!cut) return []
  const older = cut.older.flatMap((s) => s.games)
  return cut.now.games.flatMap((g) => {
    const before = [...older, ...cut.now.games.filter((x) => x.game_number < g.game_number)]
    return g.players.flatMap(({ name: player, agent }) => {
      if (!agent) return []
      const theirs = before.filter((x) => x.players.some((p) => p.name === player)).length
      // a map without player detail names only the team's agents: one of them may have been theirs
      const known = before.some((x) =>
        x.players.length > 0
          ? x.players.some((p) => p.name === player && (p.agent ?? agent) === agent)
          : x.agents.includes(agent),
      )
      return theirs >= MIN_MAPS && !known ? [{ map: g.map, agent, player, before: theirs }] : []
    })
  })
}

const picksOf = (s: HistorySeries) =>
  s.veto.filter((v) => v.who === VetoWho.team && v.kind === VetoAction.pick).map((v) => v.map)

/** The maps the team picked in the series and in none of its 10 or more earlier picks. */
export function firstMapPicks(matches: HistorySeries[], key: string): string[] {
  const cut = split(matches, key)
  const before = cut?.older.flatMap(picksOf) ?? []
  if (!cut || before.length < MIN_PICKS) return []
  return picksOf(cut.now).filter((map) => !before.includes(map))
}
