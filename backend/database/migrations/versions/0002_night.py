"""What the night job needs to know, kept in the database"""

from alembic import op

revision = "0002"
down_revision = "0001"


def upgrade() -> None:
    op.get_context().opts["run"]("""
create type load_kind as enum ('full', 'night');

alter table pipeline.load_logs
  add column kind load_kind not null default 'full', -- full: every match file was compared; night: only what GRID changed since the last good run
  add column grid_checked_at timestamptz; -- everything GRID changed until this moment is here. The next night starts at the newest one

-- Which of our numbers belongs to which GRID ID. Only the update reads it: no page and no API may show it.
create table pipeline.grid_ids (
  kind text not null, -- what the number is of: team, player, match, game...
  grid_id text not null, -- GRID's ID; its name for things without an ID, such as a league
  id int not null, -- our number: the id in the table of that kind
  primary key (kind, grid_id)
);

-- The fields GRID lets our key read. Finding them takes minutes, so they are kept.
create table pipeline.grid_fields (
  name text primary key, -- the part of GRID and its version
  fields text not null -- the names, as a query needs them
);
""")
