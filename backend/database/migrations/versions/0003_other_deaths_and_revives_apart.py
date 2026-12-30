"""A death and coming back are two things: two tables instead of one"""

from alembic import op

revision = "0003"
down_revision = "0002"


def upgrade() -> None:
    op.get_context().opts["run"]("""
create type death_cause as enum ('spike', 'self', 'teammate');

-- Deaths without an enemy killer. Kills by enemies are in events.kills.
create table events.other_deaths (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  victim_id int not null,
  killer_id int, -- the teammate who did it; empty for the other causes
  cause death_cause not null, -- spike: caught in the explosion; self: by their own doing, GRID does not say how; teammate. GRID counts a death only until rounds.decided_at, so spike is almost never in player_games.deaths
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, killer_id) references player_games on delete cascade,
  check ((cause = 'teammate') = (killer_id is not null))
);

-- Players who died and came back in the same round.
create table events.revives (
  game_id int not null,
  event_number smallint not null, -- order in the game
  round_number smallint not null,
  happened_at real not null,
  player_id int not null, -- who came back
  reviver_id int not null, -- who did it: a Sage, or the same player (Clove)
  primary key (game_id, event_number),
  foreign key (game_id, round_number) references rounds on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, reviver_id) references player_games on delete cascade
);

insert into events.other_deaths (game_id, event_number, round_number, happened_at, victim_id, killer_id, cause)
select game_id, row_number() over (partition by game_id order by event_number), round_number, happened_at, player_id, other_player_id,
  (case kind when 'own death' then 'self' when 'team kill' then 'teammate' else 'spike' end)::death_cause
from events.other_deaths_and_revives where kind in ('spike', 'own death', 'team kill');

insert into events.revives (game_id, event_number, round_number, happened_at, player_id, reviver_id)
select game_id, row_number() over (partition by game_id order by event_number), round_number, happened_at, player_id, coalesce(other_player_id, player_id)
from events.other_deaths_and_revives where kind in ('revived', 'self revived');

drop table events.other_deaths_and_revives;
drop type life_event_kind;
""")
