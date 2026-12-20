import { agentKey } from '@/lib/text/format'

export const matchesAgent = (rowAgent: string, picked: string[]) =>
  !picked.length || picked.some((a) => agentKey(rowAgent) === agentKey(a))

export const AGENT_ROLE: Record<string, string> = Object.fromEntries(
  Object.entries({
    duelist: 'iso jett neon phoenix raze reyna waylay yoru',
    initiator: 'breach fade gekko kayo skye sova tejo',
    controller: 'astra brimstone clove harbor omen viper',
    sentinel: 'chamber cypher deadlock killjoy sage vyse',
  }).flatMap(([role, names]) => names.split(' ').map((a) => [a, role])),
)
