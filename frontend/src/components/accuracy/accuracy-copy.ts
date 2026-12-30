import { type AccuracyKind, HabitKey, type HistoryKind } from '@/api/generated'
import { LABEL } from '@/lib/stats/habits'

/** One test in plain words: what was called, when it counts, on what, and the guess to beat. */
export type Test = {
  name: string
  right: string
  on?: string
  guess?: string
  note?: string
  family?: 'habit' | 'operator'
}

/** The games behind the tests. Round numbers: the count of each test comes with its row. */
export const GAMES = [
  {
    title: 'Results, vetoes and agents',
    size: 'About 11,000 maps',
    text: 'VCT, Masters, Champions, Challengers and Game Changers.',
  },
  {
    title: 'Utility, positions, weapons and buys',
    size: 'About 2,000 maps',
    text: 'VCT Americas, Masters and Game Changers. The data has this detail for no other league.',
  },
]

const ALL_TEAMS = 'what all teams do'
const RECENT_MIX = 'the favourites of all teams and of the last ten maps'

/** Tests that ask the same question of many numbers share one row. */
export const FAMILIES: Record<NonNullable<Test['family']>, Test> = {
  habit: {
    name: 'Team habits',
    right: 'Held when a team above or below the league in earlier maps stayed so in later ones.',
    guess: ALL_TEAMS,
  },
  operator: {
    name: 'How a team uses the Operator',
    right: 'Held when what a team did more than others came back on later maps.',
    guess: ALL_TEAMS,
  },
}

const operator = (name: string): Test => ({ ...FAMILIES.operator, name, family: 'operator' })

const TESTS: Record<AccuracyKind, Test> = {
  veto_first_ban: {
    name: 'First ban of the veto',
    right: 'Right when they banned the first map we named.',
    on: 'first bans',
    guess: 'the map all teams ban first most often',
  },
  veto_pick: {
    name: 'Map pick',
    right: 'Right when they picked the first map we named.',
    on: 'picks',
    guess: 'the map all teams pick most often',
  },
  veto_decider: {
    name: 'Decider',
    right: 'Right when the first map we named was the decider.',
    on: 'deciders',
    guess: 'the map most often the decider',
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
  map_record_vs_overall: {
    name: 'Better on one map than overall',
    right: 'Held when a good or bad record on one map came back there.',
    guess: "the team's record on all maps",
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
    guess: 'the team that has won more of its maps wins again',
  },
  win_estimate_under_ready: {
    name: 'Who wins the map, for a team with few maps',
    right: 'The same call while a team has under 10 earlier maps.',
    on: 'maps',
    guess: 'the team that has won more of its maps wins again',
  },
  round_chance: {
    name: 'Chance to win the round',
    right: 'A percent, not a yes or no.',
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
  habit_pace_attacker_across_events: {
    name: 'How fast they attack, event to event',
    right: 'Held when a fast or slow team stayed so at its next event.',
    guess: ALL_TEAMS,
  },
  overview_economy_across_events: {
    name: 'Rounds won by buy, event to event',
    right: 'Held when a team good or bad on a buy stayed so at its next event.',
    guess: ALL_TEAMS,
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
  spots_own_across_events: {
    name: 'Utility spots, event to event',
    right: 'Held when spots from earlier events came back at the newest one.',
    on: 'spots',
    guess: 'how often other teams use the same spots',
  },
  spots_standard_across_events: {
    name: 'Common utility spots, event to event',
    right: 'Held when spots most teams use came back at the newest event.',
    on: 'spots',
    guess: 'how often other teams use the same spots',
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
    guess: 'the three places all teams hit most',
  },
  utility_next_spot: {
    name: 'Next spot of a trap or turret',
    right: 'Right when it stood at their usual spot on the next map.',
    guess: 'the spot used last',
  },
  sentinel_utility_next_spot: {
    name: 'Next spot of a sentinel',
    right: 'Right when the sentinel used the usual spot on the next map.',
    guess: 'the spot used last',
  },
  stacked_placeables: {
    name: 'Three or more traps on one site',
    right: 'Held when teams that stack traps kept doing so on later maps.',
    guess: "the team's plain average",
  },
  smoke_by_window: {
    name: 'How early the first smoke goes out',
    right: 'Held when early or late teams stayed so on later maps.',
    guess: 'the average of the team and the league',
  },
  wall_flash_combo: {
    name: 'A flash with a wall',
    right: 'Held when teams that pair them kept doing so on later maps.',
    guess: "the team's plain average",
  },
  flash_combos: {
    name: 'A flash with a wall or a smoke',
    right: 'Held when teams that pair them kept doing so on later maps.',
    guess: "the team's plain average",
  },
  flash_chain: {
    name: 'Two flashes in a row',
    right: 'Held when teams that do it kept doing so on later maps.',
  },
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
    guess: 'how often that agent has it for all teams',
  },
  operator_holder_at_agent_select: {
    name: 'Who has the Operator, once agents are picked',
    right: 'Right when the player we named had it most.',
    on: 'maps',
    guess: 'the player who had it last',
  },
  operator_holder_agent: {
    name: 'Who has the Operator, by agent alone',
    right: 'Right when the player on the usual Operator agent had it most.',
    on: 'maps',
    guess: 'the player who had it most before',
  },
  outlaw_holder_agent: {
    name: 'Who has the Outlaw, by agent alone',
    right: 'Right when the player on the usual Outlaw agent had it most.',
    on: 'maps',
    guess: 'the player who had it most before',
  },
  operator_setup_cell: {
    name: 'Where the Operator stands on defence',
    right: 'Right when it stood at their usual place on the next map.',
    guess: RECENT_MIX,
  },
  operator_timing_windows: {
    name: 'How far forward the Operator plays, by time in the round',
    right: 'Held when teams far forward or far back stayed so at the next event.',
    guess: ALL_TEAMS,
  },
  operator_hold_by_buy: operator('How often, by buy'),
  operator_forward_share: operator('How far forward'),
  operator_holder_forward_share: operator('How far forward, by player'),
  operator_possession_shift: operator('Changing hands'),
  operator_kill_angle: {
    name: 'Operator kill angles',
    right: 'Right when a kill came from the usual angle.',
    on: 'kills',
    guess: 'the angle all teams kill from most',
  },
  self_scout_utility: {
    name: 'Own utility, read by an opponent',
    right: 'Right when it was thrown at the usual spot.',
    on: 'throws',
  },
}

const SIDE = { attacker: ', attack', defender: ', defence' }

/** A kind of /accuracy, or a habit row as `habitRows` names it: `habit.pace.attacker`. */
export function testOf(kind: string): Test {
  const [, habit, side] = kind.split('.')
  if (!habit) return TESTS[kind as AccuracyKind]
  const name = LABEL[habit as HabitKey] + (SIDE[side as keyof typeof SIDE] ?? '')
  return { ...FAMILIES.habit, name, family: 'habit' }
}

export const HISTORY: Record<HistoryKind, string> = {
  overview_record: 'Record, maps and sides',
  overview_economy: 'Rounds by buy',
  match_history: 'Match history',
  replay: 'Veto replay',
  maps_utility: 'Utility on the map',
  players_agents: 'Agents by player',
  operator_counts: 'Operator counts',
  spots_seen: 'Spots seen',
  overview_duels: 'First kills with and without a flash',
}
