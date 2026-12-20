const TEAM_KEY = 'team'

export function getSavedTeam() {
  try {
    return localStorage.getItem(TEAM_KEY)
  } catch {
    return null
  }
}

export function saveTeam(team: string) {
  try {
    localStorage.setItem(TEAM_KEY, team)
  } catch {
    return
  }
}
