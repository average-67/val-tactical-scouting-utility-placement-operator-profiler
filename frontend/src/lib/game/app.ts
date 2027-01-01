import { Map as MapIcon } from 'lucide-react'

export const APP = {
  name: 'Vantage',
  letter: 'v',
  capitals: /^(br|na|latam|emea|vct|gc)$/,
  unit: 'maps',
  unitIcon: MapIcon,
  cases: 'cases',
  resultsOnly: 'Results and agents only',
  noDetail: 'buys, utility or positions',
  rival: 'g2-esports',
  tagline: 'VALORANT scouting for esports coaches.',
  darkPage: { paper: '#0b0b0d', text: '#a3aab4', line: '#3a3f48' },
  sibling: {
    name: 'Lookout',
    label: 'Lookout, for League of Legends',
    about:
      'Lookout is our draft scouting tool for League of Legends coaches: picks, bans, objectives and the draft habits of a team, each with the games behind it.',
    letter: 'l',
    site: 'https://lookout67.up.railway.app',
    repo: 'https://github.com/average-67/lookout',
  },
} as const
