from alembic import op

revision = "0002"
down_revision = "0001"


def upgrade() -> None:
    op.execute("alter type load_kind rename value 'night' to 'only_new'")
