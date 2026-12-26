import type { HealthOut } from '@/api/generated'

export const GRID_LINE = 'Official Riot Esports Data powered by GRID'
export const gridNotice = (app: string) =>
  `${app} and any product on it are not endorsed or sponsored by Riot Games or GRID.`
export const riotNotice = (app: string) =>
  `${app} isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.`
export const TEAM_MARKS =
  'Team names are trademarks of their owners, shown only to identify the teams.'
export const LICENCE =
  'Match data by GRID (© GRID eSports GmbH, Riot Games; © 2026 Cloud9 Esports), for this hackathon only, results and statistics only.'
export const REPO =
  'https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler'

const eventName = (event: string) => {
  const [first = '', ...rest] = event.split(' - ')
  const last = rest.join(' ')
  return last.startsWith(first) ? last : `${first} ${last}`
}

export const CONTACTS = [
  { name: 'Artem Nizhyvenko', email: 'artem_nizhyvenko@proton.me' },
  { name: 'Vladyslav Chelyk', email: 'vlad.texus.chelik@gmail.com' },
]

export const dataCut = (cut: HealthOut) =>
  cut.status === 'ok'
    ? `Data up to ${eventName(cut.data_cut)}: ${cut.played.toLocaleString('en-US')} maps, ${cut.teams.toLocaleString('en-US')} teams.`
    : 'No data loaded.'
