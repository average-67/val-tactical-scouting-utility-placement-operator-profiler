import { norm } from './format'

export const matchesAgent = (rowAgent: string, picked: string[]) => !picked.length || picked.some((a) => norm(rowAgent) === norm(a))
