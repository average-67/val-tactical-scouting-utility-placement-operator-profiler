from alembic import op

revision = "0003"
down_revision = "0002"


def upgrade() -> None:
    op.execute("""
        create table data_loading.evaluations (
          id int generated always as identity primary key,
          evaluated_at timestamptz not null default now(),
          result jsonb not null
        );
    """)
