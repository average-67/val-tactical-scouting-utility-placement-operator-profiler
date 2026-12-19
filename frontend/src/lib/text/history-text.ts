import type { HistorySeries, HistoryVeto } from '@/api/generated'
import { VetoAction, VetoWho } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'

export const bandLabel = (band: string) => {
  const [low, high] = band.split('_')
  return `${low}% to ${high}%`
}

export const bandKey = (band: string) => `band_${band}`

export const chancePercent = (chance: number) => `${Math.round(chance * 100)}%`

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
  if (step.action === VetoAction.decider) return `${map} left over`
  const who = step.who === VetoWho.team ? team : opponent
  return `${who} ${step.action === VetoAction.ban ? 'banned' : 'picked'} ${map}`
}

export type HistoryOptions = { opponents: string[]; maps: string[]; agents: string[] }

const sorted = (set: Set<string>) => [...set].sort((a, b) => a.localeCompare(b))

export const historyOptions = (matches: HistorySeries[]): HistoryOptions => {
  const opponents = new Set<string>()
  const maps = new Set<string>()
  const agents = new Set<string>()
  for (const s of matches) {
    opponents.add(s.opponent)
    for (const m of s.maps) {
      maps.add(m.map)
      m.agents.forEach((a) => agents.add(a))
      m.their_agents.forEach((a) => agents.add(a))
    }
  }
  return { opponents: sorted(opponents), maps: sorted(maps), agents: sorted(agents) }
}

export const shortDate = (iso: string) => iso.split('-').reverse().join('/')

export const byEvent = (rows: HistorySeries[]) => {
  const groups = new Map<string, HistorySeries[]>()
  for (const s of rows) groups.set(s.event, [...(groups.get(s.event) ?? []), s])
  return [...groups]
}
