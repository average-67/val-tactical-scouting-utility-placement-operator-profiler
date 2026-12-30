"""The nightly loading is called "only new" in the log"""

from alembic import op

revision = "0002"
down_revision = "0001"


def upgrade() -> None:
    op.execute("""
        alter type load_kind rename value 'night' to 'only_new';
        comment on column teams.is_tracked is 'a team we follow: every match of it is loaded, also by the nightly loading. The others are here because they played one of these. Today: the teams in the hackathon files';
        comment on column data_loading.load_logs.kind is 'full: every match file was compared; only_new: only what GRID changed since the last good run';
        comment on column data_loading.load_logs.grid_checked_at is 'everything GRID changed until this moment is here. The next loading starts at the newest one';
    """)
