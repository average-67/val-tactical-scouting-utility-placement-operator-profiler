-- The tables of Vantage (VALORANT), as they were designed on 2026-12-30. This file ran: never edit it, add a new change with Alembic (see README.md).
--   public    lists, games and the numbers per game: what pages normally read
--   events    one row per thing that happened: the smallest facts, so any new metric can be worked out
--   raw       every other number GRID gives, as it came: nothing is lost, even before it has a column
--   pipeline  what the updates did
-- "timeline only" in a note: known only for the hackathon games. An empty value means "not known", never 0. No GRID ID is stored anywhere.
-- A round is what a minute is in League: happened_at = seconds after the buy phase of the round, negative during it.
create schema events;
create schema raw;

create type region as enum ('North America','Europe','Korea','China','Brazil','Latin America','Japan','Southeast Asia','South Asia','Asia-Pacific','Oceania','Middle East');
create type tier as enum ('S','A','B','C','D');
create type tier_type as enum ('main','qualifier','showmatch');
create type data_source as enum ('hackathon','open access');
create type match_status as enum ('planned','played','excluded');
create type excluded_reason as enum ('marked as wrong by GRID','not finished','no game data','missing here');
create type load_status as enum ('running','completed','failed','refused');
create type match_change as enum ('added','changed','removed');
create type side as enum ('attacker','defender');
create type agent_role as enum ('duelist','initiator','controller','sentinel');
create type ability_slot as enum ('grenade','ability 1','ability 2','ultimate','passive');
create type ability_kind as enum ('placeable','recon','smoke','wall','stall','flash','ultimate','other');
create type weapon_kind as enum ('sidearm','smg','shotgun','rifle','sniper','heavy','melee');
create type veto_kind as enum ('ban','pick','decider');
create type win_type as enum ('elimination','defuse','explosion','time');
create type buy_type as enum ('pistol','eco','half','full');
create type operator_origin as enum ('bought','kept','passed','dropped','unclear');
create type body_part as enum ('head','body','leg','other');
create type spike_kind as enum ('pickup','drop','plant','defuse start','defuse checkpoint','defuse stop','defuse');
create type life_event_kind as enum ('spike','own death','team kill','revived','self revived');

-- One row per team: the hackathon teams and everyone they played.
create table teams (
  id int primary key, -- our own number
  slug text not null check (slug ~ '^[a-z0-9-]+$'), -- page address and logo file name
  name text not null,
  short_name text not null, -- C9
  country_code char(2) check (country_code ~ '^[a-z]{2}$'), -- flag
  region region, -- filter
  main_colour text check (main_colour ~ '^#[0-9a-f]{6}$'), -- the team's colour, for a badge when there is no logo
  is_hackathon_team boolean not null default false, -- one of the teams in the hackathon files
  unique (slug) deferrable initially deferred -- two teams may swap addresses in one update
);

-- One row per player. Team and role are not here: they are in player_games, game by game.
create table players (
  id int primary key, -- our own number
  slug text not null check (slug <> ''), -- page address
  name text not null, -- name in the game
  country_code char(2) check (country_code ~ '^[a-z]{2}$'), -- flag
  region region, -- filter
  unique (slug) deferrable initially deferred
);

-- One competition: VCT Americas, Masters, Champions.
create table leagues (
  id int primary key,
  slug text not null unique,
  name text not null unique,
  region region, -- empty when it covers several regions
  is_international boolean not null default false
);

-- One event of a league: a stage, one Masters.
create table tournaments (
  id int primary key,
  league_id int not null references leagues,
  slug text not null unique, -- page address and filter
  name text not null, -- Stage 2
  year smallint not null check (year between 2011 and 2100), -- the season, not always the calendar year: qualifiers for 2027 start in November 2026
  tier tier, -- importance, as on Liquipedia; empty: a new league that is not in our list yet
  tier_type tier_type not null default 'main',
  unique (league_id, year, name)
);

-- One row per game version.
create table patches (
  id smallint primary key, -- 1204, so patches sort and filter as numbers
  major smallint not null, -- first part of game_version, as a number: the 12 of 12.04
  minor smallint not null check (minor between 0 and 99), -- second part of game_version, as a number, so 12.9 sorts before 12.10
  name text not null unique, -- shown on the page: 12.04
  game_version text not null unique, -- as GRID writes it
  check (id = major * 100 + minor)
);

-- One row per map.
create table maps (
  id smallint primary key,
  slug text not null unique, -- page address and picture name
  name text not null unique
);

-- One row per agent.
create table agents (
  id smallint primary key,
  slug text not null unique, -- page address and picture name
  name text not null unique,
  role agent_role not null
);

-- One row per ability.
create table abilities (
  id smallint primary key,
  agent_id smallint references agents,
  slug text not null unique, -- picture name
  name text not null,
  slot ability_slot,
  kind ability_kind not null -- what it is for
);

-- One row per weapon.
create table weapons (
  id smallint primary key,
  slug text not null unique, -- picture name
  name text not null unique,
  kind weapon_kind not null
);

-- Two teams meet: best of 1, 3 or 5. GRID calls this a series.
create table matches (
  id int primary key,
  tournament_id int not null references tournaments,
  stage text, -- part of the tournament: Group Stage, Swiss, Playoffs
  group_name text, -- part of the stage: Group A. Empty when the stage has no groups, or GRID does not say
  best_of smallint check (best_of between 1 and 7),
  started_at timestamptz not null, -- for a planned match: when it should start
  team_1_id int not null references teams,
  team_2_id int not null references teams,
  status match_status not null, -- planned: not played yet; played: its games are here; excluded: played, but its data cannot be used, see excluded_reason
  team_1_score smallint, -- games won by team 1; empty: not played yet, or not known
  team_2_score smallint, -- games won by team 2; empty: as team_1_score
  excluded_reason excluded_reason, -- why an excluded match has no games here; empty for all others
  unique (started_at, team_1_id, team_2_id),
  check (team_1_id < team_2_id),
  check ((status = 'excluded') = (excluded_reason is not null)),
  check (status <> 'planned' or team_1_score is null)
);

-- One step of choosing the maps before a match: the teams ban and pick in turns, the last map left is the decider. The team that did not pick a map chooses its side on it.
create table veto_steps (
  match_id int not null references matches on delete cascade,
  step_number smallint not null check (step_number > 0),
  kind veto_kind not null,
  team_id int references teams, -- who banned or picked; empty for the decider, nobody chose it
  map_id smallint not null references maps,
  side_chosen_by_team_id int references teams, -- the team that chose the side it starts on. Empty for a ban, and for most picks: GRID rarely sends it
  chosen_side side, -- the side that team chose; empty as side_chosen_by_team_id
  primary key (match_id, step_number),
  unique (match_id, map_id),
  check ((kind = 'decider') = (team_id is null)),
  check ((side_chosen_by_team_id is null) = (chosen_side is null))
);
create index on veto_steps (team_id);

-- One game: one map of a match. The centre: every number belongs to one game.
create table games (
  id int primary key,
  match_id int not null references matches on delete cascade,
  game_number smallint not null check (game_number between 1 and 7),
  map_id smallint not null references maps,
  patch_id smallint references patches, -- the game version; empty when GRID does not say it: before the autumn of 2024
  started_at timestamptz not null,
  duration_seconds int check (duration_seconds > 0), -- how long it took, when known
  source data_source not null, -- hackathon: the files of the hackathon, with every event; open access: GRID Open Access, only the final numbers
  has_timeline boolean generated always as (source = 'hackathon') stored, -- we know what happened when, so the event tables have rows. PostgreSQL fills it from source
  unique (match_id, game_number)
);

-- One team in one game: two rows per game. The end result of the game, as on the scoreboard. What happened when is in team_rounds and events.
create table team_games (
  game_id int not null references games on delete cascade,
  team_id int not null references teams,
  opponent_id int not null,
  start_side side, -- the side in the first half; empty in seven games of 2022
  is_winner boolean not null, -- the only place that says who won the game
  rounds_won smallint not null check (rounds_won >= 0), -- the score of the map
  kills smallint, -- as on the scoreboard
  deaths smallint,
  assists smallint,
  head_hits smallint, -- bullets that hit the head
  plants smallint,
  defuses smallint,
  orbs smallint, -- ultimate orbs taken
  damage_dealt int, -- timeline only
  damage_taken int, -- timeline only
  primary key (game_id, team_id),
  check (opponent_id <> team_id),
  foreign key (game_id, opponent_id) references team_games (game_id, team_id) deferrable initially deferred,
  unique (game_id, start_side)
);
create unique index one_winner on team_games (game_id) where is_winner;
create index on team_games (team_id, opponent_id);
create index on team_games (opponent_id);

-- One player in one game: ten rows per game.
create table player_games (
  game_id int not null,
  player_id int not null references players,
  team_id int not null, -- the team the player had in this game
  agent_id smallint references agents, -- the agent played; empty in some games before 2024, GRID did not send it
  kills smallint,
  deaths smallint,
  assists smallint, -- kills of teammates this player helped with. Who helped whom is in assist_pairs
  damage_dealt int, -- timeline only
  damage_taken int, -- timeline only
  head_hits smallint, -- bullets that hit the head
  plants smallint,
  defuses smallint,
  orbs smallint, -- ultimate orbs taken
  primary key (game_id, player_id),
  foreign key (game_id, team_id) references team_games on delete cascade,
  unique (game_id, team_id, agent_id)
);
create index on player_games (player_id);
create index on player_games (team_id);

-- Which two players work together: how many kills of the first the second helped with, in one game. Only the pair is new here, the total per player is player_games.assists. It is a table because GRID gives the pairs also for games without events.
create table assist_pairs (
  game_id int not null,
  killer_id int not null, -- who made the kills
  assister_id int not null, -- who helped
  kills smallint not null check (kills > 0), -- kills they made together
  primary key (game_id, killer_id, assister_id),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, assister_id) references player_games on delete cascade
);

-- One round.
create table rounds (
  game_id int not null references games on delete cascade,
  round_number smallint not null check (round_number > 0),
  win_type win_type, -- how it was won, when known
  is_after_timeout boolean, -- timeline only; a timeout of 60 seconds was taken just before this round. GRID does not say by which team
  buy_phase_seconds real, -- timeline only; length of the buy phase
  decided_at real, -- timeline only; the second the winner was clear: the last enemy died, the spike went off or was defused, or the time was over
  ended_at real, -- timeline only; the second the next round began: a few seconds after decided_at, players can still shoot and die until then
  primary key (game_id, round_number)
);

-- One team in one round: two rows per round.
create table team_rounds (
  game_id int not null,
  round_number smallint not null,
  team_id int not null,
  side side, -- the side the team was on; empty in seven games of 2022
  is_winner boolean, -- empty when GRID does not say who won
  buy_type buy_type, -- timeline only; how much the team spent
  loadout_value int, -- timeline only; credits: worth of all weapons, shields and abilities
  weapons text[], -- timeline only; the main weapons of the five players: 'operator' = any(weapons)
  primary key (game_id, round_number, team_id),
  unique (game_id, round_number, side),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create unique index one_round_winner on team_rounds (game_id, round_number) where is_winner;
create index on team_rounds (team_id, game_id) include (round_number, side, is_winner, buy_type);

-- One player in one round.
create table player_rounds (
  game_id int not null,
  round_number smallint not null,
  player_id int not null,
  team_id int not null,
  kills smallint not null,
  deaths smallint not null,
  assists smallint not null,
  head_hits smallint not null, -- bullets that hit the head
  damage_dealt smallint, -- timeline only
  damage_taken smallint, -- timeline only
  orbs smallint not null, -- ultimate orbs taken
  has_first_kill boolean, -- made the first kill of the round
  has_planted boolean not null,
  has_defused boolean not null,
  has_survived boolean, -- alive when the round was completely over: false also after a death in the spike explosion, which is not in deaths
  weapon_id smallint references weapons, -- timeline only; the gun the player started the round with: the bought one, else the pistol. A gun picked up later is in events.kills
  loadout_items text[], -- timeline only; all weapons and shields carried at the start of the round
  loadout_value int, -- timeline only; credits: worth of weapons, shields and abilities
  credits_left int, -- timeline only; money left after buying
  operator_origin operator_origin, -- timeline only; only with an Operator, the 4,700 credit sniper rifle. bought; kept: saved from the round before; passed: a teammate who had it gave it; dropped: a teammate bought it for this player; unclear
  has_used_ultimate boolean, -- timeline only; used the ultimate in this round, seen from the ultimate points going down
  unused_abilities text[], -- timeline only; abilities left at the end of the round, with how many: recon-bolt:1
  weapon_kills jsonb, -- kills with each weapon, empty without a kill; read it through the view player_weapons
  primary key (game_id, round_number, player_id),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on player_rounds (player_id, game_id);

-- One kill. Places run from 0 to 1 on the minimap, from the top left.
create table events.kills (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  killer_id int not null,
  victim_id int not null,
  killer_team_id int not null,
  victim_team_id int not null,
  assister_ids int[] not null, -- players who helped
  killer_x real,
  killer_y real,
  victim_x real,
  victim_y real,
  weapon_id smallint references weapons, -- empty: an ability or the spike
  ability_id smallint references abilities, -- the ability that killed, when it was not a weapon
  is_headshot boolean, -- the last bullet hit the head; empty: killed by an ability
  primary key (game_id, event_number),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, killer_team_id) references team_games on delete cascade,
  foreign key (game_id, victim_team_id) references team_games on delete cascade,
  foreign key (game_id, round_number) references rounds on delete cascade
);

-- One hit.
create table events.damage (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  attacker_id int not null,
  victim_id int not null,
  attacker_team_id int not null,
  weapon_id smallint references weapons,
  ability_id smallint references abilities,
  amount smallint not null,
  body_part body_part,
  attacker_x real,
  attacker_y real,
  victim_x real,
  victim_y real,
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, attacker_id) references player_games on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, attacker_team_id) references team_games on delete cascade
);

-- One use of an ability: every ability of every agent. The place is where the player stood.
create table events.casts (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  ability_id smallint not null references abilities,
  x real,
  y real,
  look_x real, -- where the player looked, as an arrow of length 1 on the minimap
  look_y real,
  look_z real,
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- One thing that happened to the spike: picked up, dropped, planted, a step of a defuse. Filter by kind.
create table events.spike (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  player_id int, -- empty for a few plants
  team_id int not null,
  kind spike_kind not null, -- defuse: the finished one
  x real,
  y real,
  attackers_far_away smallint, -- only for a plant: attackers alive and more than 15 metres from the spike, who can come back from another side. The after-plant page shows it
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create unique index one_plant on events.spike (game_id, round_number) where kind = 'plant';

-- One ultimate orb taken.
create table events.orbs (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  x real,
  y real,
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- Deaths that are not a kill by an enemy, and players who came back in the same round.
create table events.other_deaths_and_revives (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  player_id int not null, -- who died or came back
  other_player_id int, -- who killed or revived this player, when there was one
  kind life_event_kind not null, -- spike (caught in the explosion), own death, team kill, revived (by a teammate), self revived. GRID counts a death only until rounds.decided_at, so spike is almost never in player_games.deaths
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, other_player_id) references player_games on delete cascade
);

-- Where every player was, every 2 seconds: one row per player and round. Read it through the view movement_points.
create table events.movement (
  game_id int not null,
  player_id int not null,
  round_number smallint not null,
  team_id int not null,
  side side, -- beside the places, so a question reads one table
  weapon_id smallint references weapons, -- as in player_rounds, here for the same reason as the side
  xs real[] not null, -- 0 to 1 on the minimap, from the left. The first is the end of the buy phase, then 2, 4 seconds later. Empty: dead or not known
  ys real[] not null, -- as xs, from the top
  primary key (game_id, round_number, player_id),
  check (cardinality(xs) = cardinality(ys) and cardinality(xs) > 0),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on events.movement (team_id, game_id, weapon_id);

-- Every number GRID gives for a team at the end of a game.
create table raw.team_games (
  game_id int not null,
  team_id int not null,
  stats jsonb not null,
  primary key (game_id, team_id),
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- Every number GRID gives for a player at the end of a game.
create table raw.player_games (
  game_id int not null,
  player_id int not null,
  stats jsonb not null,
  primary key (game_id, player_id),
  foreign key (game_id, player_id) references player_games on delete cascade
);

-- One row per update, also for one that failed.
create table pipeline.load_logs (
  id int generated always as identity primary key,
  status load_status not null default 'running', -- running; completed: saved; failed: an error, nothing was saved; refused: too much would change, nothing was saved until a person says yes
  started_at timestamptz not null default now(),
  finished_at timestamptz, -- empty while it runs
  duration_seconds real generated always as (extract(epoch from finished_at - started_at)) stored, -- how long it took
  code_version text not null, -- fingerprint of our loading code: when it differs from the run before, it is normal that many matches change
  matches_added int, -- matches that were not here before
  matches_changed int, -- matches with a different number
  matches_removed int, -- matches no longer in the files
  matches_unchanged int, -- checked and left alone
  message text, -- the error, or the reason a person gave for a large change
  check ((status = 'running') = (finished_at is null)),
  check (status not in ('failed', 'refused') or message is not null)
);

-- What each update did to each match.
create table pipeline.load_log_matches (
  load_log_id int not null references pipeline.load_logs on delete cascade,
  match_id int not null, -- no link: a removed match stays in the log
  change match_change not null,
  primary key (load_log_id, match_id)
);

-- One fingerprint of all rows of a match. The next update compares it: the same fingerprint means nothing to do.
create table pipeline.match_hashes (
  match_id int primary key references matches on delete cascade,
  content_hash text not null, -- md5 of every row of the match
  load_log_id int not null references pipeline.load_logs -- the update that last wrote the match
);
