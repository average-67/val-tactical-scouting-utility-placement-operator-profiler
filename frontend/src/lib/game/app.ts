export const APP = {
  name: 'Vantage',
  letter: 'v',
  /** Words of an event's name written in capitals. */
  capitals: /^(br|na|latam|emea|vct|gc)$/,
  /** What one played game is called. */
  unit: 'maps',
  tagline: 'VALORANT scouting for esports coaches.',
  sibling: {
    name: 'Lookout',
    label: 'Lookout, for League of Legends',
    about:
      'Lookout is our draft scouting tool for League of Legends coaches: picks, bans, objectives and the draft habits of a team, each with the games behind it.',
    letter: 'l',
    repo: 'https://github.com/average-67/lol-macro-scouting-draft-management-system',
  },
} as const
