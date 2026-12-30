import { Map as MapIcon } from 'lucide-react'

export const APP = {
  name: 'Vantage',
  letter: 'v',
  /** The opponent Cloud9 met most: the pair the app opens on. */
  rival: 'g2-esports',
  /** Words of an event's name written in capitals. */
  capitals: /^(br|na|latam|emea|vct|gc)$/,
  /** What one played game is called. */
  unit: 'maps',
  unitIcon: MapIcon,
  cases: 'cases',
  /** A team whose games came without detail. */
  resultsOnly: 'Results and agents only',
  noDetail: 'buys, utility or positions',
  tagline: 'VALORANT scouting for esports coaches.',
  darkPage: { paper: '#0b0b0d', text: '#a3aab4', line: '#3a3f48' },
  sibling: {
    name: 'Lookout',
    label: 'Lookout, for League of Legends',
    about:
      'Lookout is our draft scouting tool for League of Legends coaches: picks, bans, objectives and the draft habits of a team, each with the games behind it.',
    letter: 'l',
    repo: 'https://github.com/average-67/lookout',
  },
} as const
