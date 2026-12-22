import { readStored, writeStored } from '@/lib/app/storage'

const TEAM_KEY = 'team'

export const getSavedTeam = () => readStored(TEAM_KEY) ?? null

export function saveTeam(team: string) {
  writeStored(TEAM_KEY, team)
}
