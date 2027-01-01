from pathlib import Path

from alembic import command
from alembic.config import Config

HOME = Path(__file__).resolve().parents[2]
MIGRATIONS = HOME / "migrations/versions"
CHECKS = HOME / "sql/checks.sql"


def migrate(url: str) -> None:
    config = Config(HOME / "alembic.ini")
    config.attributes["url"] = url
    command.upgrade(config, "head")
