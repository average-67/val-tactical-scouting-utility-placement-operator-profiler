const TEAM_KEY = 'team'
export const DEFAULT_TEAM = 'cloud9'

export function getSavedTeam() {
  try {
    return localStorage.getItem(TEAM_KEY) || DEFAULT_TEAM
  } catch {
    return DEFAULT_TEAM
  }
}

export function saveTeam(team: string) {
  try {
    localStorage.setItem(TEAM_KEY, team)
  } catch {
    return
  }
}
