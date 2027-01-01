import os
from dataclasses import dataclass
from pathlib import Path

RATE = 1200
SOURCE = Path(__file__).resolve().parents[1]
REPO = SOURCE.parents[2]
DATA = SOURCE / "data"
CONTRACT = REPO / "contract/openapi.json"
EVALUATION_MD = REPO / "docs/evaluation.md"
DATABASE_URL = "postgresql://vantage@127.0.0.1:5434/vantage-db"


@dataclass(frozen=True, slots=True)
class Settings:
    database_url: str = DATABASE_URL
    assets_url: str | None = None
    rate_limit: int = RATE
    client_ip_header: str | None = None

    @classmethod
    def from_env(cls) -> Settings:
        env = os.environ
        return cls(
            database_url=env.get("DATABASE_URL") or DATABASE_URL,
            assets_url=env.get("ASSETS_URL") or None,
            rate_limit=int(env.get("RATE_LIMIT") or RATE),
            client_ip_header=env.get("CLIENT_IP_HEADER", "").lower() or None,
        )
