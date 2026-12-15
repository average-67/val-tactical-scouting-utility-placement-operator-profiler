import { agentKey } from '@/lib/text/format'

export const matchesAgent = (rowAgent: string, picked: string[]) =>
  !picked.length || picked.some((a) => agentKey(rowAgent) === agentKey(a))
