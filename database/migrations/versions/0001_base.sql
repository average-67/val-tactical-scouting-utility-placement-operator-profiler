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
create type buy_type as enum ('pistol','eco','half','full');
create type weapon_origin as enum ('bought','kept','passed','dropped','unclear');
create type shield as enum ('light','heavy');
create type body_part as enum ('head','body','leg','other');
create type spike_action as enum ('picked up','dropped','planted','defuse started','defuse checkpoint','defuse stopped','defused');
create type death_cause as enum ('spike','self','teammate');

create table teams (
  id int primary key,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  short_name text not null,
  country_code char(2) check (country_code ~ '^[a-z]{2}$'),
  region region,
  main_colour text check (main_colour ~ '^#[0-9a-f]{6}$'),
  is_tracked boolean not null default false,
  unique (slug) deferrable initially deferred
);

create table players (
  id int primary key,
  slug text not null check (slug <> ''),
  name text not null,
  country_code char(2) check (country_code ~ '^[a-z]{2}$'),
  region region,
  unique (slug) deferrable initially deferred
);

create table leagues (
  id int primary key,
  slug text not null unique,
  name text not null unique,
  region region,
  is_international boolean not null default false
);

create table tournaments (
  id int primary key,
  league_id int not null references leagues,
  slug text not null unique,
  name text not null,
  year smallint not null check (year between 2011 and 2100),
  tier tier,
  tier_type tier_type not null default 'main',
  unique (league_id, year, name)
);

create table patches (
  id smallint primary key,
  major smallint not null,
  minor smallint not null check (minor between 0 and 99),
  name text not null unique,
  game_version text not null unique,
  check (id = major * 100 + minor)
);

create table maps (
  id smallint primary key,
  slug text not null unique,
  name text not null unique,
  metres_wide real not null check (metres_wide > 0)
);

create table agents (
  id smallint primary key,
  slug text not null unique,
  name text not null unique,
  role agent_role not null
);

create table abilities (
  id smallint primary key,
  agent_id smallint references agents,
  slug text not null unique,
  name text not null,
  slot ability_slot,
  kind ability_kind not null
);

create table weapons (
  id smallint primary key,
  slug text not null unique,
  name text not null unique,
  kind weapon_kind not null,
  price smallint not null check (price >= 0)
);

create table matches (
  id int primary key,
  tournament_id int not null references tournaments,
  stage text,
  group_name text,
  best_of smallint check (best_of between 1 and 7),
  started_at timestamptz not null,
  team_1_id int not null references teams,
  team_2_id int not null references teams,
  status match_status not null,
  team_1_score smallint,
  team_2_score smallint,
  excluded_reason excluded_reason,
  unique (started_at, team_1_id, team_2_id),
  check (team_1_id < team_2_id),
  check ((status = 'excluded') = (excluded_reason is not null)),
  check (status <> 'planned' or team_1_score is null)
);

create table veto_steps (
  match_id int not null references matches on delete cascade,
  step_number smallint not null check (step_number > 0),
  action veto_action not null,
  team_id int references teams,
  map_id smallint not null references maps,
  primary key (match_id, step_number),
  unique (match_id, map_id),
  check ((action = 'decider') = (team_id is null))
);
create index on veto_steps (team_id);

create table games (
  id int primary key,
  match_id int not null references matches on delete cascade,
  game_number smallint not null check (game_number between 1 and 7),
  map_id smallint not null references maps,
  patch_id smallint references patches,
  started_at timestamptz not null,
  duration_seconds int check (duration_seconds > 0),
  source data_source not null,
  has_timeline boolean generated always as (source = 'hackathon') stored,
  unique (match_id, game_number)
);

create table team_games (
  game_id int not null references games on delete cascade,
  team_id int not null references teams,
  opponent_id int not null,
  start_side side,
  is_winner boolean not null,
  rounds_won smallint not null check (rounds_won >= 0),
  plants smallint,
  defuses smallint,
  orbs smallint,
  primary key (game_id, team_id),
  check (opponent_id <> team_id),
  foreign key (game_id, opponent_id) references team_games (game_id, team_id) deferrable initially deferred,
  unique (game_id, start_side)
);
create unique index one_winner on team_games (game_id) where is_winner;
create index on team_games (team_id, opponent_id);
create index on team_games (opponent_id);

create table player_games (
  game_id int not null,
  player_id int not null references players,
  team_id int not null,
  agent_id smallint references agents,
  kills smallint,
  deaths smallint,
  assists smallint,
  damage_dealt int,
  damage_taken int,
  head_hits smallint,
  plants smallint,
  defuses smallint,
  orbs smallint,
  primary key (game_id, player_id),
  foreign key (game_id, team_id) references team_games on delete cascade,
  unique (game_id, team_id, agent_id)
);
create index on player_games (player_id);
create index on player_games (team_id);

create table assist_pairs (
  game_id int not null,
  killer_id int not null,
  assister_id int not null,
  kills smallint not null check (kills > 0),
  primary key (game_id, killer_id, assister_id),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, assister_id) references player_games on delete cascade
);

create table rounds (
  game_id int not null references games on delete cascade,
  round_number smallint not null check (round_number > 0),
  win_type win_type,
  is_after_timeout boolean,
  decided_at real,
  ended_at real,
  primary key (game_id, round_number)
);

create table team_rounds (
  game_id int not null,
  round_number smallint not null,
  team_id int not null,
  side side,
  is_winner boolean,
  primary key (game_id, round_number, team_id),
  unique (game_id, round_number, side),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create unique index one_round_winner on team_rounds (game_id, round_number) where is_winner;
create index on team_rounds (team_id, game_id) include (round_number, side, is_winner);

create table player_rounds (
  game_id int not null,
  round_number smallint not null,
  player_id int not null,
  team_id int not null,
  kills smallint not null,
  deaths smallint not null,
  assists smallint not null,
  head_hits smallint not null,
  damage_dealt smallint,
  damage_taken smallint,
  orbs smallint not null,
  has_first_kill boolean,
  has_planted boolean not null,
  has_defused boolean not null,
  has_survived boolean,
  has_used_ultimate boolean,
  primary_weapon_id smallint references weapons,
  sidearm_id smallint references weapons,
  kept_weapon_id smallint references weapons,
  shield shield,
  credits_before_buy int,
  credits_after_buy int,
  loadout_value int,
  primary key (game_id, round_number, player_id),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on player_rounds (player_id, game_id);
create index team_loadout on player_rounds (game_id, round_number, team_id) include (loadout_value) where loadout_value is not null;

create table player_round_weapons (
  game_id int not null,
  round_number smallint not null,
  player_id int not null,
  weapon_id smallint not null references weapons,
  kills smallint not null check (kills > 0),
  primary key (game_id, round_number, player_id, weapon_id),
  foreign key (game_id, round_number, player_id) references player_rounds on delete cascade
);

create table player_round_abilities (
  game_id int not null,
  round_number smallint not null,
  player_id int not null,
  ability_id smallint not null references abilities,
  unused smallint not null check (unused > 0),
  primary key (game_id, round_number, player_id, ability_id),
  foreign key (game_id, round_number, player_id) references player_rounds on delete cascade
);

create table events.kills (
  game_id int not null,
  event_number smallint not null,
  round_number smallint not null,
  happened_at real not null,
  killer_id int not null,
  victim_id int not null,
  killer_team_id int not null,
  victim_team_id int not null,
  assister_ids int[] not null,
  killer_x real,
  killer_y real,
  victim_x real,
  victim_y real,
  weapon_id smallint references weapons,
  ability_id smallint references abilities,
  is_headshot boolean,
  primary key (game_id, event_number),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, killer_team_id) references team_games on delete cascade,
  foreign key (game_id, victim_team_id) references team_games on delete cascade,
  foreign key (game_id, round_number) references rounds on delete cascade
);

create table events.damage (
  game_id int not null,
  event_number smallint not null,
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

create table events.casts (
  game_id int not null,
  event_number smallint not null,
  round_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  ability_id smallint not null references abilities,
  x real,
  y real,
  look_x real,
  look_y real,
  look_z real,
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table events.spike (
  game_id int not null,
  event_number smallint not null,
  round_number smallint not null,
  happened_at real not null,
  player_id int,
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

create table events.orbs (
  game_id int not null,
  event_number smallint not null,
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

create table events.other_deaths (
  game_id int not null,
  event_number smallint not null,
  round_number smallint not null,
  happened_at real not null,
  victim_id int not null,
  victim_team_id int not null,
  killer_id int,
  cause death_cause not null,
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, victim_team_id) references team_games on delete cascade,
  check ((cause = 'teammate') = (killer_id is not null))
);

create table events.revives (
  game_id int not null,
  event_number smallint not null,
  round_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  reviver_id int not null,
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, reviver_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table events.movement (
  game_id int not null,
  player_id int not null,
  round_number smallint not null,
  team_id int not null,
  xs real[] not null,
  ys real[] not null,
  primary key (game_id, round_number, player_id),
  check (cardinality(xs) = cardinality(ys) and cardinality(xs) > 0),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on events.movement (team_id, game_id);

create table raw.team_games (
  game_id int not null,
  team_id int not null,
  stats jsonb not null,
  primary key (game_id, team_id),
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table raw.player_games (
  game_id int not null,
  player_id int not null,
  stats jsonb not null,
  primary key (game_id, player_id),
  foreign key (game_id, player_id) references player_games on delete cascade
);

create table data_loading.load_logs (
  id int generated always as identity primary key,
  kind load_kind not null default 'full',
  status load_status not null default 'running',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_seconds real generated always as (extract(epoch from finished_at - started_at)) stored,
  code_version text not null,
  matches_added int,
  matches_changed int,
  matches_removed int,
  matches_unchanged int,
  grid_checked_at timestamptz,
  message text,
  check ((status = 'running') = (finished_at is null)),
  check (status not in ('failed', 'refused') or message is not null)
);

create table data_loading.load_log_matches (
  load_log_id int not null references data_loading.load_logs on delete cascade,
  match_id int not null,
  change match_change not null,
  primary key (load_log_id, match_id)
);

create table data_loading.match_hashes (
  match_id int primary key references matches on delete cascade,
  content_hash text not null,
  load_log_id int not null references data_loading.load_logs
);

create table data_loading.grid_ids (
  kind text not null,
  grid_id text not null,
  id int not null,
  primary key (kind, grid_id)
);

create table data_loading.grid_fields (
  name text primary key,
  fields text not null
);
