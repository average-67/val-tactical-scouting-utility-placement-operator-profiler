"""All tables as they were designed on 2026-12-30"""

from pathlib import Path

from alembic import op

revision = "0001"
down_revision = None


def upgrade() -> None:
    op.get_context().opts["run"](Path(__file__).with_suffix(".sql").read_text(encoding="utf-8"))
