import { usePlayers } from '@/api/generated'
import { ABILITIES, AGENTS, hasWeaponImage, MAPS } from '@/lib/game/val-assets'
import { useCarry } from '@/lib/nav/carry'
import { ok } from '@/lib/query/api'
import { agentKey, splitCsv } from '@/lib/text/format'
import { useMatchPage } from './use-match-page'
import { useScouting, useTab } from './use-teams'

/** What the page is about: the map, agent, ability and gun picked on it. A picked player stands for the agent they play most. */
export function useHeadPick() {
  const { slug = '', window, search } = useScouting()
  const carried = useCarry((s) => s.map)
  const player = splitCsv(search.player)[0]
  const roster = usePlayers(
    slug,
    { window, map: search.map },
    { query: { enabled: !!slug && !!player } },
  )
  const own = ok(roster.data)?.players.find((p) => p.name === player)?.agents[0]?.agent
  const agent = agentKey(splitCsv(search.agent)[0] ?? own ?? '')
  const [ability] = splitCsv(search.ability)
  const { weapon } = search
  const { game } = useMatchPage()
  const maps = useTab() === 'match' ? [game?.map] : [search.map, carried]
  return {
    map: maps.find((m) => !!m && MAPS.has(m)),
    agent: AGENTS.has(agent) ? agent : undefined,
    ability: ability && ABILITIES.has(ability) ? ability : undefined,
    weapon: weapon && hasWeaponImage(weapon) ? weapon : undefined,
  }
}
