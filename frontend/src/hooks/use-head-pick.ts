import { useSearch } from '@tanstack/react-router'
import { useCarry } from '@/lib/nav/carry'
import { agentKey, splitCsv } from '@/lib/text/format'
import { AGENTS, MAPS } from '@/lib/game/val-assets'

/** What the banner is about: the map and the agent chosen on the page, else the map the page draws (`shown`). */
export function useHeadPick(shown?: string) {
  const search = useSearch({ strict: false }) as { map?: unknown; agent?: unknown }
  const carried = useCarry((s) => s.map)
  const map = [search.map, carried, shown].find((m) => typeof m === 'string' && MAPS.has(m))
  const agent = typeof search.agent === 'string' ? agentKey(splitCsv(search.agent)[0] ?? '') : ''
  const known = agent && AGENTS.has(agent) ? agent : ''
  return map || known ? `${map ?? ''}|${known}` : undefined
}
