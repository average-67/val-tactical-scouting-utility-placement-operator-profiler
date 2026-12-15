import { agentKey } from './format'

export const matchesAgent = (rowAgent: string, picked: string[]) =>
  !picked.length || picked.some((a) => agentKey(rowAgent) === agentKey(a))
