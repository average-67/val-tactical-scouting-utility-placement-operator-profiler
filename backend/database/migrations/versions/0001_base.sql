-- The tables of Vantage (VALORANT). After the first release this file never changes: add a new version with Alembic (see README.md).
--   public    lists, games and the numbers per game: what pages normally read
--   events    one row per thing that happened: the smallest facts, so any new metric can be worked out
--   raw       every other number GRID gives, as it came: nothing is lost, even before it has a column
--   data_loading  what the updates did, and which of our numbers is which GRID ID
-- A table holds what GRID sends, once. What we count ourselves from it (leads, buys, tactics) is a view in views.sql, so two numbers can never disagree.
-- Every table in events starts the same: game, number in the game, when, who, for which team. "action" is what was done, "kind" is what sort of thing it is.
-- "timeline only" in a note: known only for the hackathon games. An empty value means "not known", never 0. GRID IDs are only in data_loading.grid_ids.
-- A round is what a minute is in League: happened_at = seconds after the buy phase of the round, negative during it.
create schema events;
create schema raw;

create type region as enum ('North America','Europe','Korea','China','Brazil','Latin America','Japan','Southeast Asia','South Asia','Asia-Pacific','Oceania','Middle East');
create type tier as enum ('S','A','B','C','D');
create type tier_type as enum ('main','qualifier','showmatch');
create type data_source as enum ('hackathon','open access');
create type match_status as enum ('planned','played','excluded');
create type excluded_reason as enum ('marked as wrong by GRID','not finished','no game data','missing here');
create type load_kind as enum ('full','night');
create type load_status as enum ('running','completed','failed','refused');
create type match_change as enum ('added','changed','removed');
create type side as enum ('attacker','defender');
create type agent_role as enum ('duelist','initiator','controller','sentinel');
create type ability_slot as enum ('grenade','ability 1','ability 2','ultimate','passive');
create type ability_kind as enum ('placeable','recon','smoke','wall','stall','flash','ultimate','other');
create type weapon_kind as enum ('sidearm','smg','shotgun','rifle','sniper','heavy','melee');
create type veto_action as enum ('ban','pick','decider');
create type win_type as enum ('elimination','defuse','explosion','time');
create type buy_type as enum ('pistol','eco','half','full'); -- made by the view team_round_facts
create type weapon_origin as enum ('bought','kept','passed','dropped','unclear'); -- made by the view player_round_facts
create type shield as enum ('light','heavy');
create type body_part as enum ('head','body','leg','other');
create type spike_action as enum ('picked up','dropped','planted','defuse started','defuse checkpoint','defuse stopped','defused');
create type death_cause as enum ('spike','self','teammate');

-- One row per team: the teams we follow and everyone they played.
create table teams (
  id int primary key, -- our own number
  slug text not null check (slug ~ '^[a-z0-9-]+$'), -- page address and logo file name
  name text not null,
  short_name text not null, -- C9
  country_code char(2) check (country_code ~ '^[a-z]{2}$'), -- flag
  region region, -- filter
  main_colour text check (main_colour ~ '^#[0-9a-f]{6}$'), -- the team's colour, for a badge when there is no logo
  is_tracked boolean not null default false, -- a team we follow: every match of it is loaded, also by the night job. The others are here because they played one of these. Today: the teams in the hackathon files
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
  name text not null unique,
  metres_wide real not null check (metres_wide > 0) -- how wide the minimap picture is in the game: places run from 0 to 1, so this turns them into metres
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
  kind weapon_kind not null,
  price smallint not null check (price >= 0) -- credits in the shop, today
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

-- One step of choosing the maps before a match: the teams ban and pick in turns, the last map left is the decider. The team that did not pick a map chooses its side on it: the view veto_facts shows that.
create table veto_steps (
  match_id int not null references matches on delete cascade,
  step_number smallint not null check (step_number > 0),
  action veto_action not null,
  team_id int references teams, -- who banned or picked; empty for the decider, nobody chose it
  map_id smallint not null references maps,
  primary key (match_id, step_number),
  unique (match_id, map_id),
  check ((action = 'decider') = (team_id is null))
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
  duration_seconds int check (duration_seconds > 0), -- how long it was played, without pauses, when known. GRID sends the start and the length, never the end
  source data_source not null, -- hackathon: the files of the hackathon, with every event; open access: GRID Open Access, only the final numbers
  has_timeline boolean generated always as (source = 'hackathon') stored, -- we know what happened when, so the event tables have rows. PostgreSQL fills it from source
  unique (match_id, game_number)
);

-- One team in one game: two rows per game. Kills, deaths and damage of the team are the sum of its players: the view team_game_facts has them.
create table team_games (
  game_id int not null references games on delete cascade,
  team_id int not null references teams,
  opponent_id int not null,
  start_side side, -- the side in the first half; empty in seven games of 2022
  is_winner boolean not null, -- the only place that says who won the game
  rounds_won smallint not null check (rounds_won >= 0), -- the score of the map
  plants smallint, -- spikes planted. Not the sum of the players: GRID misses some of theirs
  defuses smallint, -- as plants
  orbs smallint, -- ultimate orbs taken; as plants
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
  damage_dealt int, -- empty in Open Access games before December 17, 2026: GRID did not send it
  damage_taken int, -- empty in Open Access games before December 17, 2026: GRID did not send it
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
  decided_at real, -- timeline only; the second the winner was clear: the last enemy died, the spike went off or was defused, or the time was over
  ended_at real, -- timeline only; the second the next round began: a few seconds after decided_at, players can still shoot and die until then
  primary key (game_id, round_number)
);

-- One team in one round: two rows per round. What the team spent and carried is the sum of its players: the view team_round_facts has it.
create table team_rounds (
  game_id int not null,
  round_number smallint not null,
  team_id int not null,
  side side, -- the side the team was on; empty in seven games of 2022
  is_winner boolean, -- empty when GRID does not say who won
  primary key (game_id, round_number, team_id),
  unique (game_id, round_number, side),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create unique index one_round_winner on team_rounds (game_id, round_number) where is_winner;
create index on team_rounds (team_id, game_id) include (round_number, side, is_winner);

-- One player in one round. Where a gun came from is in the view player_round_facts.
create table player_rounds (
  game_id int not null,
  round_number smallint not null,
  player_id int not null,
  team_id int not null,
  kills smallint not null,
  deaths smallint not null,
  assists smallint not null,
  head_hits smallint not null, -- bullets that hit the head
  damage_dealt smallint, -- empty in Open Access games before December 17, 2026: GRID did not send it
  damage_taken smallint, -- empty in Open Access games before December 17, 2026: GRID did not send it
  orbs smallint not null, -- ultimate orbs taken
  has_first_kill boolean, -- made the first kill of the round, as GRID says. It is here because Open Access games have no list of kills; empty in Open Access games before December 17, 2026: GRID did not send it
  has_planted boolean not null,
  has_defused boolean not null,
  has_survived boolean, -- alive when the round was completely over: false also after a death in the spike explosion, which is not in deaths
  has_used_ultimate boolean, -- timeline only; used the ultimate in this round, seen from the ultimate points going down
  primary_weapon_id smallint references weapons, -- timeline only; the big gun at the end of the buy phase; empty: only a pistol. A gun picked up later is in events.kills
  sidearm_id smallint references weapons, -- timeline only; the pistol at the end of the buy phase
  kept_weapon_id smallint references weapons, -- timeline only; the big gun the player still had from the round before, when the buy phase began
  shield shield, -- timeline only; empty: none
  credits_before_buy int, -- timeline only; money when the buy phase began
  credits_after_buy int, -- timeline only; money left when it ended
  loadout_value int, -- timeline only; credits: worth of weapons, shields and abilities at the end of the buy phase
  primary key (game_id, round_number, player_id),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on player_rounds (player_id, game_id);
create index team_loadout on player_rounds (game_id, round_number, team_id) include (loadout_value) where loadout_value is not null; -- the view team_round_facts adds them up

-- Kills of one player with one weapon in one round. It is a table because GRID gives it also for games without events.
create table player_round_weapons (
  game_id int not null,
  round_number smallint not null,
  player_id int not null,
  weapon_id smallint not null references weapons,
  kills smallint not null check (kills > 0),
  primary key (game_id, round_number, player_id, weapon_id),
  foreign key (game_id, round_number, player_id) references player_rounds on delete cascade
);

-- Abilities a player still had when the round ended. Timeline only.
create table player_round_abilities (
  game_id int not null,
  round_number smallint not null,
  player_id int not null,
  ability_id smallint not null references abilities,
  unused smallint not null check (unused > 0), -- how many were left
  primary key (game_id, round_number, player_id, ability_id),
  foreign key (game_id, round_number, player_id) references player_rounds on delete cascade
);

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
  victim_team_id int not null,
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
  foreign key (game_id, attacker_team_id) references team_games on delete cascade,
  foreign key (game_id, victim_team_id) references team_games on delete cascade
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

-- One thing that happened to the spike: picked up, dropped, planted, a step of a defuse. The view plant_facts says more about each plant.
create table events.spike (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  player_id int, -- empty for a few plants
  team_id int not null,
  action spike_action not null,
  x real,
  y real,
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create unique index one_plant on events.spike (game_id, round_number) where action = 'planted';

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

-- Deaths without an enemy killer. Kills by enemies are in events.kills.
create table events.other_deaths (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  victim_id int not null,
  victim_team_id int not null,
  killer_id int, -- the teammate who did it; empty for the other causes
  cause death_cause not null, -- spike: caught in the explosion; self: by their own doing, GRID does not say how; teammate. GRID counts a death only until rounds.decided_at, so spike is almost never in player_games.deaths
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, victim_team_id) references team_games on delete cascade,
  check ((cause = 'teammate') = (killer_id is not null))
);

-- Players who died and came back in the same round.
create table events.revives (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  player_id int not null, -- who came back
  team_id int not null,
  reviver_id int not null, -- who did it: a Sage, or the same player (Clove)
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, reviver_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- Where every player was, every 2 seconds: one row per player and round. Read it through the view movement_points.
create table events.movement (
  game_id int not null,
  player_id int not null,
  round_number smallint not null,
  team_id int not null,
  xs real[] not null, -- 0 to 1 on the minimap, from the left. The first is the end of the buy phase, then 2, 4 seconds later. Empty: dead or not known
  ys real[] not null, -- as xs, from the top
  primary key (game_id, round_number, player_id),
  check (cardinality(xs) = cardinality(ys) and cardinality(xs) > 0),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on events.movement (team_id, game_id);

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
create table data_loading.load_logs (
  id int generated always as identity primary key,
  kind load_kind not null default 'full', -- full: every match file was compared; night: only what GRID changed since the last good run
  status load_status not null default 'running', -- running; completed: saved; failed: an error, nothing was saved; refused: too much would change, nothing was saved until a person says yes
  started_at timestamptz not null default now(),
  finished_at timestamptz, -- empty while it runs
  duration_seconds real generated always as (extract(epoch from finished_at - started_at)) stored, -- how long it took
  code_version text not null, -- fingerprint of our loading code: when it differs from the run before, it is normal that many matches change
  matches_added int, -- matches that were not here before
  matches_changed int, -- matches with a different number
  matches_removed int, -- matches no longer in the files
  matches_unchanged int, -- checked and left alone
  grid_checked_at timestamptz, -- everything GRID changed until this moment is here. The next night starts at the newest one
  message text, -- the error, or the reason a person gave for a large change
  check ((status = 'running') = (finished_at is null)),
  check (status not in ('failed', 'refused') or message is not null)
);

-- What each update did to each match.
create table data_loading.load_log_matches (
  load_log_id int not null references data_loading.load_logs on delete cascade,
  match_id int not null, -- no link: a removed match stays in the log
  change match_change not null,
  primary key (load_log_id, match_id)
);

-- One fingerprint of all rows of a match. The next update compares it: the same fingerprint means nothing to do.
create table data_loading.match_hashes (
  match_id int primary key references matches on delete cascade,
  content_hash text not null, -- md5 of every row of the match
  load_log_id int not null references data_loading.load_logs -- the update that last wrote the match
);

-- Which of our numbers belongs to which GRID ID. Only the update reads it: no page and no API may show it.
create table data_loading.grid_ids (
  kind text not null, -- what the number is of: team, player, match, game...
  grid_id text not null, -- GRID's ID; its name for things without an ID, such as a league
  id int not null, -- our number: the id in the table of that kind
  primary key (kind, grid_id)
);

-- The fields GRID lets our key read. Finding them takes minutes, so they are kept.
create table data_loading.grid_fields (
  name text primary key, -- the part of GRID and its version
  fields text not null -- the names, as a query needs them
);
