import { type AccuracyKind, HabitKey } from '@/api/generated'
import { LABEL } from '@/lib/stats/habits'

export type Test = {
  name: string
  right: string
  on?: string
  guess?: string
}

export const GAMES = [
  {
    title: 'Plain counts',
    size: 'About 7,900 maps',
    text: 'Checked on every map the app shows: agents, agent comps, map vetoes and bans, pistol rounds, map records and who holds the Operator.',
  },
  {
    title: 'Everything else',
    size: 'About 2,000 maps',
    text: 'Checked on the hackathon maps only: VCT Americas, Masters and Game Changers. These need round by round data, which only they have, or a rule that learned from those maps.',
  },
]

const ALL_TEAMS = 'what all teams do'

const overTime = (name: string, what: string): Test => ({
  name,
  right: `Right when a team above or below all teams ${what} was so again in its next series.`,
  guess: ALL_TEAMS,
})
const combo = (name: string): Test => ({
  ...overTime(name, 'in how often it does this'),
  on: 'rounds',
  guess: 'what all teams do on the same maps and sides',
})

const TESTS: Record<AccuracyKind, Test> = {
  veto_first_ban: {
    name: 'First ban of the veto',
    right:
      'Right when they banned the first map we named: the one they ban first most often lately.',
    on: 'first bans',
    guess: 'the map all teams banned first most often in the last ten series',
  },
  veto_pick: {
    name: 'Map pick',
    right: 'Right when they picked the first map we named: the one they picked most often lately.',
    on: 'picks',
    guess: 'the map all teams picked most often in the last ten series',
  },
  veto_decider: {
    name: 'Decider',
    right: 'Right when the first map we named was the decider.',
    on: 'deciders',
    guess: 'the map most often the decider in the last ten series',
  },
  first_ban_in_event: {
    name: 'First ban, later in the same event',
    right: 'Right when they banned the map they had banned first most often at that event.',
    on: 'first bans',
    guess: 'the map all teams there ban first most often',
  },
  comp: {
    name: 'Agent comp on a map',
    right: 'Right when they played their most used five agents again.',
    on: 'maps',
    guess: 'the five agents all teams play most on that map',
  },
  agent_pool_last20_on_map: {
    name: 'Agent of a player on a map',
    right: 'Right when the player took the agent we listed first.',
    on: 'picks',
    guess: "the player's most played agent on any map",
  },
  next_agent: {
    name: 'Agent of each player, from their last time on the map',
    right: 'Right when the player took the agent we called.',
    on: 'agents',
    guess: 'the agent the player took most on that map',
  },
  next_five: {
    name: 'All five agents, from their last time on the map',
    right: 'Right when all five players took the agents we called.',
    on: 'maps',
    guess: 'the five agents they played most on that map',
  },
  protect_best_win_rate: {
    name: 'The ban on their best map',
    right: "Right when the opponent's first ban took the map this team wins most.",
    on: 'first bans',
    guess: 'how often all teams ban that map first',
  },
  protect_most_played: {
    name: 'The ban on their most played map',
    right: "Right when the opponent's first ban took the map this team plays most.",
    on: 'first bans',
    guess: 'how often all teams ban that map first',
  },
  trait_survived_per_round: {
    name: 'Who survives rounds',
    right: 'Held when a player who survived more than others did so again at the next event.',
    guess: 'an average player on the same agent',
  },
  win_estimate: {
    name: 'Who wins the map',
    right: 'Right when the team we gave the better chance won.',
    on: 'maps',
    guess: 'the team that has won more of its maps wins',
  },
  win_estimate_under_ready: {
    name: 'Who wins the map, for a team with few maps',
    right: 'The same call while a team has under 10 earlier maps.',
    on: 'maps',
    guess: 'the team that has won more of its maps wins',
  },
  round_chance: {
    name: 'Chance to win the round',
    right: 'Right when the side of 50% we gave it came true.',
    on: 'rounds',
    guess: 'the side that wins more rounds',
  },
  review_lines: {
    name: 'Utility spots on the match report',
    right: 'Right when they used the spot in the next series.',
    on: 'spots',
    guess: 'how often other teams use that spot',
  },
  counter_still_holds: {
    name: 'Habits still seen at the newest event',
    right: 'Held when they were seen again at the event after it.',
    guess: 'habits the newest event no longer showed',
  },
  habit_light_buy_recent: {
    name: 'Light buy after a lost pistol, last three series',
    right: 'Held when the last three series told more than the whole record.',
    guess: "the team's whole record",
  },
  spots_own: {
    name: 'Utility spots a team repeats',
    right: 'Held when spots seen on most earlier maps came back on later ones.',
    on: 'spots',
    guess: 'how often other teams use the same spots',
  },
  spots_standard: {
    name: 'Utility spots they use now and then',
    right: 'Held when spots seen on few earlier maps came back on later ones.',
    on: 'spots',
    guess: 'how often other teams use the same spots',
  },
  spots_player: {
    name: 'Utility spots of one player',
    right: 'Held when the player used the spot again later in the event.',
    on: 'spots',
    guess: 'how often others on that agent use the spot',
  },
  spots_player_placeable: {
    name: 'Traps and turrets of one player',
    right: 'Held when the player placed it there again later in the event.',
    on: 'spots',
    guess: 'how often others on that agent use the spot',
  },
  spots_concentration: {
    name: 'Spots seen in several series',
    right: 'Held when they came back more than spots seen in one series only.',
    guess: 'spots seen in one series only',
  },
  aim_direction: {
    name: 'Which way a player throws',
    right: 'Right when a throw from the same place went the same way.',
    on: 'throws',
    guess: 'the way other teams throw from there',
  },
  utility_hit_cells: {
    name: 'Where their utility hits',
    right: 'Right when it hit in one of their three usual places.',
    on: 'rounds',
    guess: 'the three places all other teams hit most',
  },
  stacked_placeables: combo('Three or more traps in one area'),
  smoke_by_window: combo('How early the first smoke goes out'),
  wall_flash_combo: combo('A flash with a wall'),
  flash_combos: combo('A flash with a wall or a smoke'),
  flash_chain: combo('Two flashes in a row'),
  operator_hold: {
    name: 'A team that often has an Operator',
    right: 'Right in each later round where it had one on that side.',
    on: 'rounds',
    guess: 'how often all teams have one',
  },
  operator_agent: {
    name: 'The agent with the Operator',
    right: 'Right in each later Operator round where the usual agent had it.',
    on: 'Operator rounds',
    guess: "that agent's part of all teams' rates for the agents the team picked",
  },
  operator_holder_at_agent_select: {
    name: 'Who has the Operator, once agents are picked',
    right: 'Right when the player on the usual Operator agent had it most.',
    on: 'maps',
    guess: 'the player who had it most before',
  },
  operator_holder_agent: {
    name: 'Who has the Operator, before agents are picked',
    right: 'Right when the player we named had it most.',
    on: 'maps',
    guess: 'the player who had it most on this map before',
  },
  outlaw_holder_agent: {
    name: 'Who has the Outlaw, before agents are picked',
    right: 'Right when the player we named had it most.',
    on: 'maps',
    guess: 'the player with the biggest share of it lately',
  },
  operator_setup_cell: {
    name: 'Where the Operator stands on defence',
    right: 'Right when it stood at their usual place on later maps.',
    on: 'maps',
    guess: 'the place all teams stand in most',
  },
  operator_timing_windows: {
    name: 'How far forward the Operator plays, by time in the round',
    right: 'Held when teams far forward or far back stayed so at the next event.',
    guess: ALL_TEAMS,
  },
  operator_hold_by_buy: {
    name: 'How often a team holds an Operator, by buy',
    right:
      'Held when the rate of the team told more about its next series than the rate of all teams.',
    on: 'rounds',
    guess: 'what all teams do on that buy',
  },
  operator_possession_shift: {
    name: 'Maps where the Operator changes hands',
    right:
      'Held when the rate of the team told more about its next maps than the rate of all teams.',
    on: 'maps',
    guess: 'what all teams do',
  },
  operator_kill_angle: {
    name: 'Operator kill angles',
    right: 'Right when a kill came from the usual angle.',
    on: 'kills',
    guess: 'the angle all teams kill from most',
  },
  spots_seen: {
    name: 'Utility spots a team has shown',
    right: 'Right when a spot they had used came back in a later event.',
    on: 'spots',
    guess: 'how often other teams used those spots before',
  },
  overview_record: {
    name: 'Record on a map',
    right: 'Right when the team with the better record on the map won it.',
    on: 'maps',
    guess: 'the team with the better record over all maps wins',
  },
  overview_duels: {
    name: 'First duels with a flash',
    right: 'Right when a first duel with a teammate’s flash was won.',
    on: 'first duels',
    guess: 'first duels without a flash',
  },
  overview_economy: {
    name: 'Rounds won by buy',
    right:
      'Right when a team won a buy more often than all teams, or less, and did so again in its next series.',
    on: 'rounds',
    guess: 'what all teams do on that buy',
  },
  maps_utility: {
    name: 'Where they throw utility from',
    right: 'Right when a later round cast it from the area they throw it from most.',
    on: 'rounds',
    guess: "other teams' most used area",
  },
  match_history: {
    name: 'Match history',
    right: "Our rounds won on each map against GRID's own map score.",
    on: 'team maps',
  },
  replay: {
    name: 'Veto replay',
    right: 'The maps in each recorded veto against the maps the series played.',
    on: 'series',
  },
  operator_hold_by_map: {
    name: 'How often a team holds an Operator, by map and side',
    right: 'Right in a later round when a team above or below all teams there was so again.',
    on: 'rounds',
    guess: 'what all teams do there',
  },
  operator_win: {
    name: 'Rounds won with an Operator',
    right: 'Right when a team above or below all teams was so again in its next series.',
    on: 'rounds',
    guess: 'what all teams do',
  },
  operator_opening_duel: {
    name: 'First duels of the Operator holder',
    right: 'Right when a team above or below all teams was so again in its next series.',
    on: 'duels',
    guess: 'what all teams do',
  },
  operator_late_buys: {
    name: 'More Operators late in a series',
    right: "Held when full buys held one more often from a series' third map on.",
    on: 'rounds',
    guess: "the series' first two maps",
  },
}

const SIDE = { attacker: ', attack', defender: ', defence' }

const HABIT_UNITS: Partial<Record<HabitKey, string>> = {
  comp: 'maps',
  trade: 'deaths',
  utility_5: 'casts',
}

export function testOf(kind: string): Test {
  const [, habit, side] = kind.split('.')
  if (!habit) return TESTS[kind as AccuracyKind]
  const key = habit as HabitKey
  return {
    name: LABEL[key] + (SIDE[side as keyof typeof SIDE] ?? ''),
    right:
      key === HabitKey.comp
        ? TESTS.comp.right
        : 'Right in a later series when a team above or below all teams was so again.',
    on: HABIT_UNITS[key] ?? 'rounds',
    guess:
      key === HabitKey.comp ? TESTS.comp.guess : 'what all teams do on the same maps and sides',
  }
}
